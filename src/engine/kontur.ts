/**
 * Dopasowanie makijazu do prawdziwej twarzy w obrazie.
 *
 * Punkty z wykrywacza twarzy myla sie o kilka pikseli, a na ustach i przy rzesach
 * kilka pikseli to roznica miedzy pomadka a naklejka. Dlatego kontur ust jest
 * dociagany do miejsca, w ktorym kolor naprawde przechodzi z wargi w skore,
 * kaciki do konca linii ust, a linia powieki do najciemniejszego sladu rzes.
 */
import constants from "../gen/constants.json";
import type { Shape } from "./look";
import { obrysKreskiPkt, type OkoGeo, type P } from "./fine";
import { rgbToLab } from "./color";
const R = constants.regions;
export const N_USTA = 36, N_WEW = 20, N_OKO = 28, N_KRESKA = 64, N_BREW = 14;
const GORA_Z = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291], DOL_Z = [291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61];
const GORA_W = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308], DOL_W = [308, 324, 318, 402, 317, 14, 87, 178, 88, 95, 78];
const OKO_D = [[133, 155, 154, 153, 145, 144, 163, 7, 33], [362, 382, 381, 380, 374, 373, 390, 249, 263]];
const SKORA = [50, 101, 118, 205, 36, 280, 330, 347, 425, 266, 151, 108, 337, 9, 117, 346];

export interface Oko { gora: P[]; dol: P[]; brew: P[]; brewObrys: P[]; kreska: P[]; os: P; wgore: P; dl: number; otwarcie: number; geo: OkoGeo }
export interface Kontury {
  iod: number; os: P; dol: P; srodekUst: P; polUst: number; otwarte: number;
  /** Zamkniety obrys: gorna warga od prawego kacika do lewego, potem dolna z powrotem. */
  usta: P[]; wew: P[]; oczy: [Oko, Oko];
  /** Liniowe RGB: skora w swietle tej klatki oraz naga warga. */
  skora: number[]; warga: number[]; wargaP: number;
}
/** Poprawki z poprzednich klatek. Sa liczone wzgledem punktow twarzy, wiec wygladzanie ich nie opoznia ruchu. */
export interface Pamiec { usta?: number[]; wew?: number[]; kat?: number[]; powieki?: number[][]; skora?: number[]; warga?: number[]; wargaP?: number; nr?: number }

export interface Wycinek { d: Uint8ClampedArray; w: number; h: number; x: number; y: number; s: number }
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
let ostatni: Wycinek | null = null;
const plotnoW = typeof document === "undefined" ? null : document.createElement("canvas");
/** Mala kopia samej twarzy do pomiarow. */
export function wytnij(zr: CanvasImageSource, pts: ArrayLike<number>, W: number, H: number, iod: number, cel: number): Wycinek {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const i of R.FACE_OVAL) { const x = pts[i * 2], y = pts[i * 2 + 1]; a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  a = Math.max(0, Math.floor(a)); b = Math.max(0, Math.floor(b)); c = Math.min(W, Math.ceil(c)); d = Math.min(H, Math.ceil(d));
  const s = Math.min(1, cel / iod), w = Math.max(8, Math.round((c - a) * s)), h = Math.max(8, Math.round((d - b) * s)), p = plotnoW!;
  if (p.width !== w || p.height !== h) { p.width = w; p.height = h; }
  const x = p.getContext("2d", { willReadFrequently: true })!; x.drawImage(zr, a, b, Math.max(1, c - a), Math.max(1, d - b), 0, 0, w, h);
  return { d: x.getImageData(0, 0, w, h).data, w, h, x: a, y: b, s };
}
function probka(z: Wycinek, x: number, y: number, o: number[]) {
  const u = Math.max(0, Math.min(z.w - 1.001, (x - z.x) * z.s - 0.5)), v = Math.max(0, Math.min(z.h - 1.001, (y - z.y) * z.s - 0.5)), i = u | 0, j = v | 0, f = u - i, g = v - j, p = (j * z.w + i) * 4, q = p + z.w * 4, d = z.d;
  for (let k = 0; k < 3; k++) o[k] = (d[p + k] * (1 - f) + d[p + 4 + k] * f) * (1 - g) + (d[q + k] * (1 - f) + d[q + 4 + k] * f) * g;
  return o;
}
const tmp = [0, 0, 0];
/** Kolor w ukladzie, w ktorym cien na twarzy liczy sie slabiej niz zmiana barwy. */
function cecha(z: Wycinek, x: number, y: number, wagaL: number): number[] { probka(z, x, y, tmp); const l = rgbToLab([tmp[0], tmp[1], tmp[2]])[0], r = LIN[Math.round(tmp[0])] + 0.012, g = LIN[Math.round(tmp[1])] + 0.012, b = LIN[Math.round(tmp[2])] + 0.012; return [l * wagaL, 34 * Math.log(r / g), 34 * Math.log(g / b)]; }

/** Gladka krzywa przez punkty, rowno podzielona na n punktow. */
export function krzywa(p: P[], n: number): P[] {
  const g: P[] = [], m = 6;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); g.push([f(0), f(1)]); }
  }
  g.push(p[p.length - 1]);
  const dl = [0]; for (let i = 1; i < g.length; i++) dl.push(dl[i - 1] + Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]));
  const L = dl[dl.length - 1] || 1, o: P[] = []; let j = 0;
  for (let i = 0; i < n; i++) { const t = (L * i) / (n - 1); while (j < dl.length - 2 && dl[j + 1] < t) j++; const f = (t - dl[j]) / Math.max(1e-6, dl[j + 1] - dl[j]); o.push([g[j][0] + (g[j + 1][0] - g[j][0]) * f, g[j][1] + (g[j + 1][1] - g[j][1]) * f]); }
  return o;
}
function normalne(p: P[]): P[] { return p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1; return [y / d, -x / d]; }); }
/** Najlepsza sciezka przesuniec: duza ocena w kazdym punkcie i brak skokow miedzy sasiadami. */
function sciezka(oc: number[][], gladkosc: number, konce: boolean): number[] {
  const n = oc.length, m = oc[0].length, sr = (m - 1) / 2, s: Float64Array[] = [], sk: Int8Array[] = [];
  for (let i = 0; i < n; i++) {
    s.push(new Float64Array(m)); sk.push(new Int8Array(m));
    for (let k = 0; k < m; k++) {
      if (i === 0) { s[0][k] = konce && k !== sr ? -1e6 : oc[0][k]; continue; }
      let b = -1e9, bj = k; for (let j = Math.max(0, k - 2); j <= Math.min(m - 1, k + 2); j++) { const v = s[i - 1][j] - gladkosc * (j - k) * (j - k); if (v > b) { b = v; bj = j; } }
      s[i][k] = b + oc[i][k]; sk[i][k] = bj;
    }
  }
  let k = sr; if (!konce) for (let j = 0; j < m; j++) if (s[n - 1][j] > s[n - 1][k]) k = j;
  const o = new Array<number>(n); for (let i = n - 1; i >= 0; i--) { o[i] = k - sr; k = sk[i][k]; }
  for (let t = 0; t < 5; t++) { const c = o.slice(); for (let i = 1; i < n - 1; i++) o[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; }
  return o;
}
const mieszaj = (st: number[] | undefined, nowe: number[], a: number) => (st && st.length === nowe.length ? nowe.map((v, i) => st[i] + (v - st[i]) * a) : nowe);
const srednia = (l: number[][]) => { const o = [0, 0, 0]; for (const v of l) for (let k = 0; k < 3; k++) o[k] += v[k] / l.length; return o; };
const wPoly = (p: P[], x: number, y: number) => { let w = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) w = !w; return w; };
const jasn = (c: ArrayLike<number>) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Te same kontury z inna kreska: do porownania dwoch makijazy na jednej twarzy. */
export const zKreska = (k: Kontury, s: Shape): Kontury => ({ ...k, oczy: k.oczy.map((e) => ({ ...e, kreska: obrysKreskiPkt(e.geo, k.iod, s, N_KRESKA) })) as [Oko, Oko] });
/** Kacik ust to koniec ciemnej linii miedzy wargami, a nie punkt z modelu. */
function kacik(z: Wycinek, wewn: P, zewn: P, os: P, dol: P, iod: number): P {
  const L = (x: number, y: number) => { probka(z, x, y, tmp); return 0.3 * tmp[0] + 0.6 * tmp[1] + 0.1 * tmp[2]; }, krok = iod * 0.007, bok = iod * 0.006, sz = iod * 0.022;
  let x = wewn[0], y = wewn[1], ost: P | null = null, poc = 0; const max = Math.hypot(zewn[0] - wewn[0], zewn[1] - wewn[1]) + iod * 0.05;
  for (let i = 0; i * krok < max; i++) {
    let b = 1e9, bk = 0; for (let k = -2; k <= 2; k++) { const l = L(x + dol[0] * bok * k, y + dol[1] * bok * k) + Math.abs(k) * 0.6; if (l < b) { b = l; bk = k; } }
    x += dol[0] * bok * bk; y += dol[1] * bok * bk;
    const g = (L(x + dol[0] * sz, y + dol[1] * sz) + L(x - dol[0] * sz, y - dol[1] * sz)) / 2 - b, wzgl = g / (b + g + 12);
    if (i < 3) poc = Math.max(poc, wzgl); if (wzgl > Math.max(0.06, poc * 0.3)) ost = [x, y]; else if (ost && i * krok > iod * 0.02) break;
    x += os[0] * krok; y += os[1] * krok;
  }
  if (!ost || poc < 0.08) return zewn;
  const wz = (ost[0] - zewn[0]) * os[0] + (ost[1] - zewn[1]) * os[1], w = Math.max(-0.03 * iod, Math.min(0.045 * iod, wz)), pr = (ost[0] - zewn[0]) * dol[0] + (ost[1] - zewn[1]) * dol[1], q = Math.max(-0.03 * iod, Math.min(0.03 * iod, pr));
  return [zewn[0] + os[0] * w + dol[0] * q, zewn[1] + os[1] * w + dol[1] * q];
}

export function konturyTwarzy(zr: CanvasImageSource, pts: ArrayLike<number>, W: number, H: number, ksztalt: Shape, pam: Pamiec, zywo: boolean): Kontury {
  const q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], a = q(33), b = q(263), iod = Math.max(4, Math.hypot(b[0] - a[0], b[1] - a[1])), os: P = [(b[0] - a[0]) / iod, (b[1] - a[1]) / iod], dol: P = [-os[1], os[0]], al = zywo ? 0.22 : 1;
  // na zywo obraz mierzymy co druga klatke; poprawki sa wzgledem twarzy, wiec miedzy pomiarami jada razem z nia
  const mierz = !zywo || !pam.usta || !pam.powieki || (pam.nr = (pam.nr ?? 0) + 1) % 2 === 0, pop = zywo ? pam : {}; if (mierz || !ostatni) ostatni = wytnij(zr, pts, W, H, iod, zywo ? 170 : 420); const z = ostatni;
  // skora: mediana kilkunastu miejsc, wiec wlos albo cien nie psuje pomiaru
  const pl = !mierz ? [] : SKORA.map((i) => { const [x, y] = q(i), o = [0, 0, 0], r = iod * 0.015; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { probka(z, x + u * r, y + v * r, tmp); for (let k = 0; k < 3; k++) o[k] += LIN[Math.round(tmp[k])] / 9; } return o; }).sort((x, y) => jasn(x) - jasn(y));
  const skora = !mierz ? pam.skora! : mieszaj(pop.skora, srednia(pl.slice(5, 13)), zywo ? 0.12 : 1);

  // usta
  const osU = (() => { const l = q(61), p = q(291), d = Math.hypot(p[0] - l[0], p[1] - l[1]) || 1; return [(p[0] - l[0]) / d, (p[1] - l[1]) / d] as P; })(), dolU: P = [-osU[1], osU[0]];
  const wzg = (n: P, s: P) => [(n[0] - s[0]) * osU[0] + (n[1] - s[1]) * osU[1], (n[0] - s[0]) * dolU[0] + (n[1] - s[1]) * dolU[1]].map((v) => v / iod);
  const k1 = q(61), k2 = q(291), n1 = mierz ? kacik(z, q(78), k1, [-osU[0], -osU[1]], dolU, iod) : k1, n2 = mierz ? kacik(z, q(308), k2, osU, dolU, iod) : k2, kat = !mierz ? pam.kat! : mieszaj(pop.kat, [...wzg(n1, k1), ...wzg(n2, k2)], al), przes = (p: P, i: number): P => [p[0] + (osU[0] * kat[i] + dolU[0] * kat[i + 1]) * iod, p[1] + (osU[1] * kat[i] + dolU[1] * kat[i + 1]) * iod];
  const zK = (l: number[]) => { const p = l.map(q), n = p.length - 1, A = l[0] === 61 || l[0] === 78 ? 0 : 2, B = 2 - A; const P0 = przes(p[0], A), P1 = przes(p[n], B); const d0 = [P0[0] - p[0][0], P0[1] - p[0][1]], d1 = [P1[0] - p[n][0], P1[1] - p[n][1]]; return p.map((v, i): P => { const s = Math.max(0, 1 - i / 2.2), e = Math.max(0, 1 - (n - i) / 2.2); return [v[0] + d0[0] * s + d1[0] * e, v[1] + d0[1] * s + d1[1] * e]; }); };
  let gz = krzywa(zK(GORA_Z), N_USTA), dz = krzywa(zK(DOL_Z), N_USTA); const obrys0 = [...gz, ...dz.slice(1, -1)], wew0 = [...krzywa(GORA_W.map(q), N_WEW), ...krzywa(DOL_W.map(q), N_WEW).slice(1, -1)], otwarte = Math.hypot(q(13)[0] - q(14)[0], q(13)[1] - q(14)[1]) / iod;
  // wzorzec wargi i skory tuz obok niej
  const wl: number[][] = [], wlin: number[][] = [], sl: number[][] = [], wn = [...normalne(gz), ...normalne(dz).slice(1, -1)];
  if (mierz) for (let i = 0; i < obrys0.length; i += 2) { const p = obrys0[i], n = wn[i]; if (i > 3 && i < obrys0.length - 3 && Math.abs(i - N_USTA) > 3) for (const f of [0.035, 0.055, 0.075]) { const x = p[0] - n[0] * f * iod, y = p[1] - n[1] * f * iod; if (wPoly(obrys0, x, y) && !(otwarte > 0.012 && wPoly(wew0, x, y))) { wl.push(cecha(z, x, y, 0.22)); wlin.push([LIN[Math.round(tmp[0])], LIN[Math.round(tmp[1])], LIN[Math.round(tmp[2])]]); } } for (const f of [0.065, 0.09]) sl.push(cecha(z, p[0] + n[0] * f * iod, p[1] + n[1] * f * iod, 0.22)); }
  const mw = srednia(wl.length ? wl : [[0, 0, 0]]), ms = srednia(sl.length ? sl : [[0, 0, 0]]), rozn = mw.map((v, k) => v - ms[k]), r2 = rozn.reduce((s, v) => s + v * v, 0), rozrzut = Math.sqrt(sl.reduce((s, v) => s + v.reduce((t, c, k) => t + (c - ms[k]) ** 2, 0), 0) / Math.max(1, sl.length)), pewnosc = Math.max(0, Math.min(1, (Math.sqrt(r2) - 2) / (2.2 + rozrzut * 0.3)));
  const M = 10, krok = iod * 0.0055, dociagnij = (lin: P[], naZewn: 1 | -1, podob: (x: number, y: number) => number, zakres: number, waga: number): number[] => {
    const nn = normalne(lin), n = lin.length;
    return sciezka(lin.map((p, i) => { const S: number[] = []; for (let k = -M - 5; k <= M + 5; k++) S.push(podob(p[0] + nn[i][0] * krok * k, p[1] + nn[i][1] * krok * k)); const kon = Math.min(i, n - 1 - i) / 4, zas = Math.max(1, Math.min(M, zakres * Math.min(1, kon + 0.15))); return Array.from({ length: 2 * M + 1 }, (_, j) => { let we = 0, na = 0; const c = j + 5; for (let t = 1; t <= 5; t++) { we += S[c - t]; na += S[c + t]; } const k = j - M; return Math.abs(k) > zas ? -50 : waga * (naZewn * (we - na)) / 5 - 0.35 * (k / M) ** 2; }); }), 0.05, true);
  };
  const jakWarga = (x: number, y: number) => { const c = cecha(z, x, y, 0.22); let s = 0; for (let k = 0; k < 3; k++) s += (c[k] - ms[k]) * rozn[k]; return Math.max(-0.4, Math.min(1.3, s / Math.max(1, r2))); };
  const pu = !mierz ? pam.usta! : mieszaj(pop.usta, [...dociagnij(gz, 1, jakWarga, M, 1 + pewnosc), ...dociagnij(dz, 1, jakWarga, M, 1 + pewnosc)].map((v) => v * pewnosc), al), ng = normalne(gz), nd = normalne(dz), ru = (p: P, n: P, v: number): P => [p[0] + n[0] * krok * v, p[1] + n[1] * krok * v];
  gz = gz.map((p, i) => ru(p, ng[i], pu[i])); dz = dz.map((p, i) => ru(p, nd[i], pu[N_USTA + i]));
  // wnetrze ust: zeby i jezyk zostaja bez pomadki
  let gw = krzywa(zK(GORA_W), N_WEW), dw = krzywa(zK(DOL_W), N_WEW), pw = new Array(N_WEW * 2).fill(0);
  if (mierz && otwarte > 0.03) {
    const wn2: number[][] = []; for (let i = 3; i < N_WEW - 3; i++) for (const f of [0.3, 0.5, 0.7]) { const g = gw[i], d = dw[N_WEW - 1 - i]; wn2.push(cecha(z, g[0] + (d[0] - g[0]) * f, g[1] + (d[1] - g[1]) * f, 0.55)); }
    const wl2 = wl.map((v) => [(v[0] / 0.22) * 0.55, v[1], v[2]]), A = srednia(wl2), jak = (x: number, y: number) => { const c = cecha(z, x, y, 0.55); const dA = Math.hypot(c[0] - A[0], c[1] - A[1], c[2] - A[2]); let dB = 1e9; for (const v of wn2) dB = Math.min(dB, Math.hypot(c[0] - v[0], c[1] - v[1], c[2] - v[2])); return dA / (dA + dB + 1e-3); };
    pw = [...dociagnij(gw, 1, jak, 5, 1), ...dociagnij(dw, 1, jak, 5, 1)].map((v) => v * 0.8);
  }
  pw = !mierz ? pam.wew! : mieszaj(pop.wew, pw, al); const nwg = normalne(gw), nwd = normalne(dw); gw = gw.map((p, i) => ru(p, nwg[i], pw[i])); dw = dw.map((p, i) => ru(p, nwd[i], pw[N_WEW + i]));
  wlin.sort((x, y) => jasn(x) - jasn(y)); const sw = wlin.slice(Math.floor(wlin.length * 0.2), Math.max(1, Math.ceil(wlin.length * 0.85))), warga = !mierz ? pam.warga! : mieszaj(pop.warga, sw.length ? srednia(sw) : skora, zywo ? 0.15 : 1), wargaP = !mierz ? pam.wargaP! : mieszaj(pop.wargaP !== undefined ? [pop.wargaP] : undefined, [wlin.length ? jasn(wlin[Math.floor(wlin.length * 0.93)]) : 1], zywo ? 0.15 : 1)[0];

  // oczy
  const powieki: number[][] = [], oczy = ([true, false] as const).map((pr, k): Oko => {
    let gora = krzywa((pr ? R.RIGHT_EYE_UPPER : R.LEFT_EYE_UPPER).map(q), N_OKO); const dl2 = krzywa(OKO_D[k].map(q), N_OKO), wew = gora[0], zew = gora[N_OKO - 1], dl = Math.hypot(zew[0] - wew[0], zew[1] - wew[1]) || 1, o: P = [(zew[0] - wew[0]) / dl, (zew[1] - wew[1]) / dl], bw = q(pr ? 52 : 282); let g: P = [-o[1], o[0]]; if ((bw[0] - wew[0]) * g[0] + (bw[1] - wew[1]) * g[1] < 0) g = [-g[0], -g[1]];
    const sr = gora[N_OKO >> 1], sd = dl2[N_OKO >> 1], otw = Math.hypot(sr[0] - sd[0], sr[1] - sd[1]) / dl, kr = iod * 0.004;
    const oc = () => gora.map((p, i) => Array.from({ length: 13 }, (_, j) => { let l = 0; for (const t of [-0.6, 0, 0.6]) { probka(z, p[0] + g[0] * kr * (j - 6 + t) + o[0] * kr * t, p[1] + g[1] * kr * (j - 6 + t) + o[1] * kr * t, tmp); l += 0.3 * tmp[0] + 0.6 * tmp[1] + 0.1 * tmp[2]; } const kon = Math.min(i, N_OKO - 1 - i) < 2 ? 3 : 0.6; return -l / 3 / 60 - kon * ((j - 6) / 6) ** 2; }));
    const po = !mierz ? pam.powieki![k] : mieszaj(pop.powieki?.[k], sciezka(oc(), 0.25, false), al); powieki.push(po); gora = gora.map((p, i): P => [p[0] + g[0] * kr * po[i], p[1] + g[1] * kr * po[i]]);
    const bd = (pr ? R.RIGHT_BROW_LOWER : R.LEFT_BROW_LOWER).map(q), bg = (pr ? R.RIGHT_BROW_UPPER : R.LEFT_BROW_UPPER).map(q), geo: OkoGeo = { luk: gora, wew: gora[0], zew: gora[N_OKO - 1], os: o, gora: g, dl };
    return { gora, dol: dl2, brew: krzywa(bd, N_OKO), brewObrys: [...krzywa(bd, N_BREW), ...krzywa(bg, N_BREW).reverse()], kreska: obrysKreskiPkt(geo, iod, ksztalt, N_KRESKA), os: o, wgore: g, dl, otwarcie: otw, geo };
  }) as [Oko, Oko];
  if (zywo) { pam.usta = pu; pam.wew = pw; pam.kat = kat; pam.powieki = powieki; pam.skora = skora; pam.warga = warga; pam.wargaP = wargaP; }
  const ka = gz[0], kb = gz[N_USTA - 1];
  return { iod, os: osU, dol: dolU, srodekUst: [(ka[0] + kb[0]) / 2, (ka[1] + kb[1]) / 2], polUst: Math.hypot(kb[0] - ka[0], kb[1] - ka[1]) / 2, otwarte, usta: [...gz, ...dz.slice(1, -1)], wew: [...gw, ...dw.slice(1, -1)], oczy, skora, warga, wargaP };
}
