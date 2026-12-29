/**
 * Pomiary na zdjeciu: kolory makijazu z cudzego zdjecia oraz ocena wlasnego.
 * Zasada: gdy warunki sa zle (bok twarzy, swiatlo z jednej strony), mowimy to
 * zamiast zgadywac.
 */
import { hexToRgb, labToRgb, rgbToLab, type Lab } from "../engine/color";
import { oko, koniecKreski, type P } from "../engine/fine";
import { pusty, type LookConfig } from "../engine/look";
import type { Shape } from "../engine/look";
import constants from "../gen/constants.json";
import { poza } from "./twarz";
const R = constants.regions;

export const labNaHex = (l: Lab) => "#" + labToRgb(l).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
export const hexNaLab = (h: string): Lab => rgbToLab(hexToRgb(h));
/** CIEDE2000: roznica dwoch kolorow tak, jak widzi ja oko. */
export function deltaE(a: Lab, b: Lab): number {
  const [L1, a1, b1] = a, [L2, a2, b2] = b, rad = Math.PI / 180;
  const C = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = 0.5 * (1 - Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)));
  const A1 = a1 * (1 + G), A2 = a2 * (1 + G), C1 = Math.hypot(A1, b1), C2 = Math.hypot(A2, b2);
  const h = (x: number, y: number) => { if (!x && !y) return 0; const t = Math.atan2(y, x) / rad; return t < 0 ? t + 360 : t; };
  const h1 = h(A1, b1), h2 = h(A2, b2), dL = L2 - L1, dC = C2 - C1;
  let dh = C1 * C2 === 0 ? 0 : h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad), L = (L1 + L2) / 2, Cm = (C1 + C2) / 2;
  let H = h1 + h2; if (C1 * C2 !== 0) H = Math.abs(h1 - h2) <= 180 ? H / 2 : H < 360 ? (H + 360) / 2 : (H - 360) / 2;
  const T = 1 - 0.17 * Math.cos((H - 30) * rad) + 0.24 * Math.cos(2 * H * rad) + 0.32 * Math.cos((3 * H + 6) * rad) - 0.2 * Math.cos((4 * H - 63) * rad);
  const SL = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2), SC = 1 + 0.045 * Cm, SH = 1 + 0.015 * Cm * T;
  const RT = -Math.sin(60 * Math.exp(-(((H - 275) / 25) ** 2)) * rad) * 2 * Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7));
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}

class Obraz {
  d: Uint8ClampedArray; w: number; h: number;
  constructor(c: HTMLCanvasElement) { this.w = c.width; this.h = c.height; this.d = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data; }
  lab(x: number, y: number): Lab {
    const i = (Math.max(0, Math.min(this.h - 1, Math.round(y))) * this.w + Math.max(0, Math.min(this.w - 1, Math.round(x)))) * 4;
    return rgbToLab([this.d[i], this.d[i + 1], this.d[i + 2]]);
  }
  kolo(s: P, r: number, n = 90): Lab[] {
    const o: Lab[] = [];
    for (let i = 0; i < n; i++) { const a = i * 2.39996, q = r * Math.sqrt((i + 0.5) / n); o.push(this.lab(s[0] + Math.cos(a) * q, s[1] + Math.sin(a) * q)); }
    return o;
  }
  wielokat(p: P[], n = 26): Lab[] {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), o: Lab[] = [];
    for (let i = 0; i < n * 2; i++) for (let j = 0; j < n; j++) {
      const x = x0 + ((i + 0.5) / (n * 2)) * (x1 - x0), y = y0 + ((j + 0.5) / n) * (y1 - y0);
      let w = false;
      for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (p[a][1] > y !== p[b][1] > y && x < ((p[b][0] - p[a][0]) * (y - p[a][1])) / (p[b][1] - p[a][1]) + p[a][0]) w = !w;
      if (w) o.push(this.lab(x, y));
    }
    return o;
  }
}
const kwantyl = (v: number[], q: number) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const mediana = (l: Lab[]): Lab => [0, 1, 2].map((k) => kwantyl(l.map((x) => x[k]), 0.5)) as Lab;
const mieszaj = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export interface Warunki { ok: boolean; powod?: string }
export function warunki(c: HTMLCanvasElement, pts: ArrayLike<number>): Warunki {
  const z = poza(pts);
  if (z.iod < 90) return { ok: false, powod: "Twarz jest za mała na zdjęciu. Podejdź bliżej." };
  if (Math.abs(z.yaw) > 0.16) return { ok: false, powod: "Twarz jest odwrócona bokiem. Spójrz prosto w obiektyw." };
  const o = new Obraz(c), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], r = z.iod * 0.05;
  const a = mediana(o.kolo(q(205), r)), b = mediana(o.kolo(q(425), r));
  if (Math.min(a[0], b[0]) < 22) return { ok: false, powod: "Jest za ciemno. Stań przodem do okna." };
  if (Math.abs(a[0] - b[0]) > 15) return { ok: false, powod: "Światło pada z jednej strony. Stań przodem do okna i spróbuj jeszcze raz." };
  return { ok: true };
}

export interface Odczyt { look: LookConfig; znalezione: string[]; uwaga?: string }
/** Rozbiera makijaz ze zdjecia na kolory i uklad. */
export function odczytajMakijaz(c: HTMLCanvasElement, pts: ArrayLike<number>): Odczyt {
  const o = new Obraz(c), z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], l = pusty(), zn: string[] = [];
  const skora = mediana([...o.kolo(q(151), z.iod * 0.07), ...o.kolo(q(205), z.iod * 0.04), ...o.kolo(q(425), z.iod * 0.04)]);
  // usta: tylko czerwien warg, bez wnetrza
  const wew = R.LIPS_INNER.map(q), ustSr = q(13), ust = o.wielokat(R.LIPS_OUTER.map((i) => mieszaj(q(i), ustSr, 0.16)));
  const srodek = o.wielokat(wew), usta = Math.abs(srodek.length) > 40 && mediana(srodek)[0] < 25 ? ust.filter((x) => x[0] > 18) : ust;
  const mu = mediana(usta), Ls = usta.map((x) => x[0]), polysk = kwantyl(Ls, 0.985) - kwantyl(Ls, 0.6);
  const naturalne: Lab = [skora[0] - 11, skora[1] + 12, skora[2] - 1], sila = deltaE(mu, naturalne);
  // silnik sam doda jasnosc oswietlonych ust, wiec tu ja odejmujemy
  l.lipstick = { color: labNaHex([Math.max(8, mu[0] - (naturalne[0] - 52) * 0.22), mu[1], mu[2]]), intensity: sila > 8 ? 0.93 : 0.6, finish: polysk > 24 ? "gloss" : polysk < 9 ? "matte" : "satin" };
  zn.push("lipstick");
  const obrys = mediana(R.LIPS_OUTER.map((i) => mieszaj(q(i), q(13), 0.07)).map((x) => o.lab(x[0], x[1])));
  if (mu[0] - obrys[0] > 5 && deltaE(obrys, mu) > 5) { l.lipliner = { color: labNaHex(obrys), intensity: 0.6, finish: "satin" }; zn.push("lipliner"); }
  // powieki
  const strony = [true, false].map((prawe) => {
    const ok = oko(q, prawe), brew = (prawe ? R.RIGHT_BROW_LOWER : R.LEFT_BROW_LOWER).map(q), n = ok.luk.length, pow: Lab[] = [], zewn: Lab[] = [], sr: Lab[] = [];
    for (let i = 1; i < n - 1; i++) { const t = i / (n - 1), b = brew[Math.min(brew.length - 1, Math.round(t * (brew.length - 1)))];
      for (const k of [0.22, 0.3, 0.38]) { const x = mieszaj(ok.luk[i], b, k), v = o.lab(x[0], x[1]); pow.push(v); if (t > 0.65) zewn.push(v); if (t > 0.35 && t < 0.65) sr.push(v); } }
    return { ok, pow, zewn, sr };
  });
  const pow = mediana(strony.flatMap((s) => s.pow)), zew = mediana(strony.flatMap((s) => s.zewn)), sr = mediana(strony.flatMap((s) => s.sr));
  const powR = deltaE(pow, [skora[0] - 5, skora[1], skora[2]]);
  if (powR > 11) {
    l.eyeshadow = { color: labNaHex(zew[0] < pow[0] ? zew : pow), intensity: Math.min(0.9, 0.3 + powR / 30), finish: "matte" }; zn.push("eyeshadow");
    l.shape.cien = pow[0] < skora[0] - 32 ? "smoky" : sr[0] - zew[0] > 8 ? "zewnetrzny" : "miekki";
  }
  const Lp = strony.flatMap((s) => s.sr.map((x) => x[0]));
  if (sr[0] - zew[0] > 6 && kwantyl(Lp, 0.95) > skora[0] + 3) { l.shimmer = { color: labNaHex([Math.min(96, kwantyl(Lp, 0.9)), sr[1], sr[2]]), intensity: 0.7, finish: "satin" }; zn.push("shimmer"); }
  // kreska: najdluzsze skrzydelko, na ktorym jest ciemno
  let styl: Shape["kreska"] | null = null, ciemne: Lab[] = [];
  for (const s of ["delikatna", "klasyczna", "kocia"] as const) {
    const traf = strony.filter(({ ok }) => { const k = koniecKreski(ok, z.iod, s), x = mieszaj(ok.zew, k, 0.72), v = mediana(o.kolo(x, z.iod * 0.009, 14)); if (v[0] < skora[0] - 26) { ciemne.push(v); return true; } return false; }).length;
    if (traf === 2) styl = s;
  }
  if (styl) { l.shape.kreska = styl; const k = mediana(ciemne); l.eyeliner = { color: labNaHex([Math.min(k[0], 26), k[1], k[2]]), intensity: 0.92, finish: "satin" }; zn.push("eyeliner"); }
  l.base.intensity = 0.45; l.lashes.intensity = 0.8; zn.push("lashes");
  // policzki
  const pol = mediana([...o.kolo(q(50), z.iod * 0.06), ...o.kolo(q(280), z.iod * 0.06)]), wys = mediana([...o.kolo(q(117), z.iod * 0.04), ...o.kolo(q(346), z.iod * 0.04)]);
  const odn = mediana([...o.kolo(q(210), z.iod * 0.04), ...o.kolo(q(430), z.iod * 0.04), ...o.kolo(q(151), z.iod * 0.05)]);
  const da = Math.max(pol[1], wys[1]) - odn[1];
  if (da > 2.4) { l.blush = { color: labNaHex([Math.max(45, pol[0] - 12), odn[1] + da * 3.2, pol[2]]), intensity: Math.min(0.7, 0.2 + da / 26), finish: "satin" }; l.shape.roz = wys[1] > pol[1] + 1.5 ? "uniesiony" : "jablka"; zn.push("blush"); }
  const brw = mediana([true, false].flatMap((p) => o.wielokat([...(p ? R.RIGHT_BROW_LOWER : R.LEFT_BROW_LOWER).map(q), ...[...(p ? R.RIGHT_BROW_UPPER : R.LEFT_BROW_UPPER)].reverse().map(q)], 12)));
  l.brows = { color: labNaHex([Math.min(brw[0], 45), brw[1], brw[2]]), intensity: 0.35, finish: "satin" }; zn.push("brows");
  const w = warunki(c, pts);
  return { look: l, znalezione: zn, uwaga: w.ok ? undefined : "Na tym zdjęciu światło albo ustawienie twarzy zmienia kolory, więc popraw je na oko." };
}

export type Stan = "rowno" | "popraw" | "brak";
export interface Wynik { co: string; stan: Stan; tekst: string }
export interface PomiarKreski { kat: number; dlugosc: number }
/** Szuka skrzydelka kreski przy zewnetrznym kaciku. Zwraca null, gdy kreski nie widac. */
export function zmierzKreske(c: HTMLCanvasElement, pts: ArrayLike<number>, prawe: boolean): PomiarKreski | null {
  const o = new Obraz(c), z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], ok = oko(q, prawe);
  const kr = z.iod * 0.004, U0 = -8, U = 62, V0 = -6, V = 56, w = U - U0, h = V - V0, L = new Float32Array(w * h);
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    const du = (u + U0) * kr, dv = (v + V0) * kr;
    L[v * w + u] = o.lab(ok.zew[0] + ok.os[0] * du + ok.gora[0] * dv, ok.zew[1] + ok.os[1] * du + ok.gora[1] * dv)[0];
  }
  const jasne = kwantyl([...L], 0.7), ciemne = kwantyl([...L], 0.02);
  if (jasne - ciemne < 22) return null;
  const prog = ciemne + (jasne - ciemne) * 0.42;
  let m = Uint8Array.from(L, (x) => (x < prog ? 1 : 0));
  // otwarcie morfologiczne: pojedyncze rzesy znikaja, kreska zostaje
  const okno = (a: Uint8Array, ile: number) => { const r = new Uint8Array(a.length); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += a[(y + dy) * w + x + dx]; r[y * w + x] = s >= ile ? 1 : 0; } return r; };
  const er = okno(m, 9); m = okno(er, 1).map((v, i) => (v && m[i] ? 1 : 0)) as Uint8Array<ArrayBuffer>;
  // spojny obszar od kacika
  const kolejka: number[] = [], byl = new Uint8Array(m.length);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (m[y * w + x]) { kolejka.push(y * w + x); byl[y * w + x] = 1; }
  let naj = 0, kon: P | null = null;
  while (kolejka.length) {
    const i = kolejka.pop()!, x = i % w, y = (i - x) / w, u = x + U0, v = y + V0, d = Math.hypot(u, v);
    if (u > 3 && d > naj) { naj = d; kon = [u, v]; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && m[j] && !byl[j]) { byl[j] = 1; kolejka.push(j); } }
  }
  if (!kon || naj * 0.004 < 0.035) return null;
  const kat = (Math.atan2(kon[1], kon[0]) * 180) / Math.PI;
  // geste rzesy opadaja w bok albo w dol; skrzydelko zawsze idzie do gory
  if (kat < 8 || kat > 62) return null;
  return { kat, dlugosc: naj * 0.004 };
}
export function ocenMakijaz(c: HTMLCanvasElement, pts: ArrayLike<number>): { warunki: Warunki; wyniki: Wynik[] } {
  const w = warunki(c, pts);
  if (!w.ok) return { warunki: w, wyniki: [] };
  const o = new Obraz(c), z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], wyn: Wynik[] = [];
  const kp = zmierzKreske(c, pts, true), kl = zmierzKreske(c, pts, false);
  if (kp && kl) {
    const dk = kp.kat - kl.kat, dd = kp.dlugosc / kl.dlugosc, uw: string[] = [];
    if (Math.abs(dk) > 8) uw.push(`${dk < 0 ? "Prawa" : "Lewa"} kreska idzie niżej. Podnieś jej koniec w stronę końca brwi.`);
    if (dd > 1.25 || dd < 0.8) uw.push(`${dd < 1 ? "Prawa" : "Lewa"} kreska jest krótsza. Dołóż jej odrobinę długości.`);
    wyn.push(uw.length ? { co: "Kreska", stan: "popraw", tekst: uw.join(" ") } : { co: "Kreska", stan: "rowno", tekst: "Obie kreski mają podobny kąt i podobną długość." });
  } else if (kp || kl) wyn.push({ co: "Kreska", stan: "popraw", tekst: `Skrzydełko widać tylko po ${kp ? "prawej" : "lewej"} stronie.` });
  else wyn.push({ co: "Kreska", stan: "brak", tekst: "Nie widzę skrzydełka kreski, więc jej nie oceniam." });
  const r = z.iod * 0.06, dp = mediana(o.kolo(q(50), r))[1] - mediana(o.kolo(q(210), r * 0.7))[1], dl = mediana(o.kolo(q(280), r))[1] - mediana(o.kolo(q(430), r * 0.7))[1];
  if (Math.max(dp, dl) < 2.2) wyn.push({ co: "Róż", stan: "brak", tekst: "Nie widzę wyraźnego różu na policzkach." });
  else if (Math.abs(dp - dl) > 3.2) wyn.push({ co: "Róż", stan: "popraw", tekst: `${dp < dl ? "Prawy" : "Lewy"} policzek ma mniej koloru. Dołóż tam cienką warstwę.` });
  else wyn.push({ co: "Róż", stan: "rowno", tekst: "Policzki mają podobną ilość koloru." });
  const up = mediana(o.wielokat([61, 40, 37, 0, 17, 84, 91].map(q))), ul = mediana(o.wielokat([291, 270, 267, 0, 17, 314, 321].map(q)));
  // naturalne usta maja kolor blisko skory: bez pomadki nie ma czego oceniac
  const sk = mediana([...o.kolo(q(210), r * 0.7), ...o.kolo(q(430), r * 0.7)]), nas = Math.max(Math.hypot(up[1], up[2]), Math.hypot(ul[1], ul[2])) - Math.hypot(sk[1], sk[2]), ciemn = sk[0] - (up[0] + ul[0]) / 2;
  if (Math.max(up[1], ul[1]) - sk[1] < 12 && nas < 10 && ciemn < 26) wyn.push({ co: "Usta", stan: "brak", tekst: "Nie widzę pomadki, więc ust nie oceniam." });
  else wyn.push(deltaE(up, ul) > 7 ? { co: "Usta", stan: "popraw", tekst: `Kolor po ${up[0] > ul[0] ? "prawej" : "lewej"} stronie ust jest słabszy.` } : { co: "Usta", stan: "rowno", tekst: "Kolor na ustach jest równy." });
  return { warunki: w, wyniki: wyn };
}
/** Trwalosc: ile koloru zostalo wzgledem pierwszego zdjecia. Liczone wzgledem skory, zeby zmiana swiatla mniej przeszkadzala. */
export function sladMakijazu(c: HTMLCanvasElement, pts: ArrayLike<number>): { usta: number; policzki: number; blyszczenie: number } {
  const o = new Obraz(c), z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]];
  const sk = mediana([...o.kolo(q(151), z.iod * 0.06), ...o.kolo(q(210), z.iod * 0.04), ...o.kolo(q(430), z.iod * 0.04)]);
  const cz = o.kolo(q(9), z.iod * 0.1, 160).map((x) => x[0]);
  return { usta: deltaE(mediana(o.wielokat(R.LIPS_OUTER.map(q))), sk), policzki: mediana([...o.kolo(q(50), z.iod * 0.06), ...o.kolo(q(280), z.iod * 0.06)])[1] - sk[1], blyszczenie: kwantyl(cz, 0.97) - kwantyl(cz, 0.5) };
}
