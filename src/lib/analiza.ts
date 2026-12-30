/**
 * Pomiary na zdjeciu: kolory makijazu z cudzego zdjecia oraz ocena wlasnego.
 * Zasada: gdy warunki sa zle (bok twarzy, swiatlo z jednej strony), mowimy to
 * zamiast zgadywac.
 */
import { hexToRgb, labToRgb, rgbToLab, swiatloNa, type Lab } from "../engine/color";
import { konturyTwarzy } from "../engine/kontur";
import { KRESKI, oko, koniecKreski, type P } from "../engine/fine";
import { pusty, type LookConfig, type ProductName } from "../engine/look";
import type { Shape } from "../engine/look";
import constants from "../gen/constants.json";
import LISTY from "../gen/odcienie.json";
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
  /** Sama jasnosc, z wygladzeniem miedzy pikselami. */
  jasnosc(x: number, y: number): number { const X = Math.max(0, Math.min(this.w - 1.001, x)), Y = Math.max(0, Math.min(this.h - 1.001, y)), i = X | 0, j = Y | 0, f = X - i, g = Y - j, k = (j * this.w + i) * 4, d = this.d, v = (n: number) => 0.3 * d[n] + 0.6 * d[n + 1] + 0.1 * d[n + 2]; return (v(k) * (1 - f) + v(k + 4) * f) * (1 - g) + (v(k + this.w * 4) * (1 - f) + v(k + this.w * 4 + 4) * f) * g; }
  kolo(s: P, r: number, n = 90): Lab[] {
    const o: Lab[] = [];
    for (let i = 0; i < n; i++) { const a = i * 2.39996, q = r * Math.sqrt((i + 0.5) / n); o.push(this.lab(s[0] + Math.cos(a) * q, s[1] + Math.sin(a) * q)); }
    return o;
  }
  wielokat(p: P[], n = 26, bez?: P[]): Lab[] {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), o: Lab[] = [];
    for (let i = 0; i < n * 2; i++) for (let j = 0; j < n; j++) {
      const x = x0 + ((i + 0.5) / (n * 2)) * (x1 - x0), y = y0 + ((j + 0.5) / n) * (y1 - y0);
      let w = false;
      for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (p[a][1] > y !== p[b][1] > y && x < ((p[b][0] - p[a][0]) * (y - p[a][1])) / (p[b][1] - p[a][1]) + p[a][0]) w = !w;
      if (w && bez) for (let a = 0, b = bez.length - 1; a < bez.length; b = a++) if (bez[a][1] > y !== bez[b][1] > y && x < ((bez[b][0] - bez[a][0]) * (y - bez[a][1])) / (bez[b][1] - bez[a][1]) + bez[a][0]) w = !w;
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

export interface Odczyt { look: LookConfig; znalezione: ProductName[]; uwaga?: string }
type Rgb3 = [number, number, number];
const lin1 = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }, srgb1 = (v: number) => { const c = Math.max(0, Math.min(1, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); };
const linLab = (l: Lab): Rgb3 => labToRgb(l).map((v) => lin1(Math.max(0, Math.min(255, v)))) as Rgb3, linHex = (h: string) => hexToRgb(h).map(lin1) as Rgb3, hexLin = (c: number[]) => "#" + c.map((v) => srgb1(v).toString(16).padStart(2, "0")).join("").toUpperCase();
const jasn = (c: ArrayLike<number>) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], st01 = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Ile cienia i glebi kladzie silnik w miejscu (u, v) powieki. Te same wzory co w shaderze OKO. */
function maskaCienia(typ: Shape["cien"], u: number, v: number): [number, number] {
  const p = st01(0.03, 0.34, u);
  if (typ === "smoky") return [(1 - st01(0.34, 0.92, v)) * p, (1 - st01(0.03, 0.52, v)) * (0.72 + 0.28 * st01(0.2, 0.8, u)) * p];
  if (typ === "zewnetrzny") return [(1 - st01(0.26, 0.78, v)) * (0.55 + 0.45 * st01(0.2, 0.75, u)) * p, Math.max(0.8 * Math.exp(-(((v - 0.4) / 0.2) ** 2)) * st01(0.18, 0.62, u), st01(0.55, 1, u) * (1 - st01(0.12, 0.62, v))) * p];
  return [(1 - st01(0.2, 0.8, v)) * p, (0.38 * Math.exp(-(((v - 0.4) / 0.18) ** 2)) * st01(0.1, 0.6, u) + 0.3 * (1 - st01(0, 0.16, v))) * p];
}
/**
 * Rozbiera makijaz ze zdjecia na kolory i uklad. Odwraca dokladnie to, co robi silnik przy malowaniu:
 * najpierw zdejmuje swiatlo odczytane ze skory, potem liczy, jaki pigment dalby taki kolor na tej skorze.
 */
export function odczytajMakijaz(c: HTMLCanvasElement, pts: ArrayLike<number>): Odczyt {
  const o = new Obraz(c), z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], l = pusty(), zn: ProductName[] = [], k = konturyTwarzy(c, pts, c.width, c.height, l.shape, {}, false);
  const sw = swiatloNa(k.skora), B = sw.barwa.map((v) => v * sw.eks) as Rgb3, cera = k.skora as Rgb3, labCery = rgbToLab(cera.map(srgb1) as [number, number, number]), naHex = (v: number[]) => hexLin(v.map((x, i) => x / B[i]));
  // USTA: sama czerwien warg z dociagnietego konturu, bez brzegu i bez wnetrza
  const sr = k.srodekUst, obw = k.usta.map((p) => mieszaj(p, sr, 0.14)), czyste = o.wielokat(obw, 34, k.otwarte > 0.02 ? k.wew.map((p): P => { const d = Math.hypot(p[0] - sr[0], p[1] - sr[1]) || 1, w = 0.012 * k.iod; return [p[0] + ((p[0] - sr[0]) / d) * w * 0.3, p[1] + Math.sign((p[0] - sr[0]) * k.dol[0] + (p[1] - sr[1]) * k.dol[1]) * w]; }) : undefined), Ls = czyste.map((x) => x[0]);
  const zakres = czyste.filter((x) => x[0] > kwantyl(Ls, 0.18) && x[0] < kwantyl(Ls, 0.8)), mu = mediana(zakres.length ? zakres : czyste), usta = linLab(mu), blysk = (jasn(linLab([kwantyl(Ls, 0.985), 0, 0])) + 0.01) / (jasn(linLab([kwantyl(Ls, 0.5), 0, 0])) + 0.01);
  l.lipstick = { color: naHex(usta.map((v) => v / 0.95)), intensity: 0.92, finish: blysk > 3.1 ? "gloss" : blysk < 1.75 ? "matte" : "satin" }; zn.push("lipstick");
  const obrys = mediana(k.usta.filter((_, i) => i % 2 === 0).map((p) => mieszaj(p, sr, 0.055)).map((x) => o.lab(x[0], x[1])));
  if (mu[0] - obrys[0] > 6 && deltaE(obrys, mu) > 6) { l.lipliner = { color: naHex(linLab(obrys)), intensity: 0.7, finish: "satin" }; zn.push("lipliner"); }
  // POWIEKI. Sama powieka lezy w cieniu oczodolu i bywa dwa razy ciemniejsza od policzka, wiec ciemnosc
  // licze jako cien do powiek dopiero ponad ten naturalny cien, a barwe porownuje wprost ze skora.
  const wez = (e: (typeof k.oczy)[number]) => { const r: { u: number; v: number; c: Lab }[] = [], n = e.gora.length; for (let i = 3; i < n - 1; i++) for (const v of [0.14, 0.2, 0.26, 0.32, 0.38, 0.44, 0.82, 0.88]) { const x = mieszaj(e.gora[i], e.brew[i], v); for (const d of [-0.004, 0, 0.004]) r.push({ u: i / (n - 1), v, c: o.lab(x[0] + e.os[0] * d * k.iod, x[1] + e.os[1] * d * k.iod) }); } return r; };
  const zakr = (l2: { u: number; v: number; c: Lab }[], u0: number, u1: number, v0: number, v1: number) => l2.filter((p) => p.u >= u0 && p.u <= u1 && p.v >= v0 && p.v <= v1), kol = (p: { c: Lab }[]) => mediana(p.map((x) => x.c));
  // z dwojga oczu biore to lepiej oswietlone: wlosy i cien nosa klamia
  const dwa = k.oczy.map(wez), jO = dwa.map((d) => kol(zakr(d, 0.3, 0.95, 0.19, 0.45))[0]), probki = Math.abs(jO[0] - jO[1]) < 5 ? dwa.flat() : dwa[jO[0] > jO[1] ? 0 : 1], w = (u0: number, u1: number, v0: number, v1: number) => zakr(probki, u0, u1, v0, v1);
  const CIEN_OKA = 0.68, ZAPAS = 0.34, pig = (obs: Lab, natY: number) => { const a = linLab(obs).map((v) => Math.log(v + 0.004)), b = cera.map((v) => Math.log(v + 0.004)), ya = Math.log(jasn(linLab(obs)) + 0.004), yb = Math.log(jasn(cera) + 0.004), dy = ya - yb + natY, y = Math.sign(dy) * Math.max(0, Math.abs(dy) - ZAPAS), sc = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.05); return { y, rg: sc(a[0] - a[1] - b[0] + b[1]), bg: sc(a[2] - a[1] - b[2] + b[1]) }; };
  const naLog = (g: { y: number; rg: number; bg: number }) => { const f = [Math.exp(g.rg), 1, Math.exp(g.bg)], n = jasn(f.map((v, i) => v * cera[i])) / jasn(cera); return f.map((v) => Math.log(v / n) + Math.min(0.12, g.y)); }, moc = (g: { y: number; rg: number; bg: number }) => Math.hypot(g.rg * 1.5, g.bg * 1.1, Math.min(0, g.y) * 0.9);
  const srodekP = w(0.34, 0.64, 0.19, 0.33), gS = pig(kol(srodekP), CIEN_OKA), gZ = pig(kol(w(0.74, 0.95, 0.19, 0.39)), CIEN_OKA), gG = pig(kol(w(0.4, 0.75, 0.42, 0.45)), 0.45), sila = moc(gS), silaZ = moc(gZ);
  const typ: Shape["cien"] = gG.y < -0.35 && gS.y < -0.45 ? "smoky" : "miekki", maska = (l2: { u: number; v: number }[]) => { let a = 0, b = 0; for (const p of l2) { const m = maskaCienia(typ, p.u, p.v); a += m[0] / l2.length; b += m[1] / l2.length; } return [a, b]; };
  let stS = [0, 0, 0], mocS = 0;
  if (sila > 0.16) {
    // sama roznica nie mowi, czy to mocny jasny cien, czy slaby ciemny, wiec moc rosnie razem z roznica
    mocS = Math.max(0.42, Math.min(0.85, 0.42 + sila * 0.32)); const [mc, mg] = maska(srodekP), wg = mc * mocS * 0.82 + mg * mocS * 0.36; stS = naLog(gS).map((v) => (v - Math.log(0.7) * mg * mocS * 0.36 * (gS.y < 0 ? 1 : 0)) / wg);
    l.shape.cien = typ; l.eyeshadow = { color: naHex(stS.map((v, i) => Math.exp(Math.max(-3.4, Math.min(0.4, v))) * cera[i])), intensity: mocS, finish: "matte" }; zn.push("eyeshadow");
  }
  // KACIK: osobny kolor dopiero wtedy, gdy na zewnatrz jest wyraznie ciemniej albo w innej barwie niz na srodku
  if (silaZ > 0.3 && (gZ.y < gS.y - 0.22 || Math.hypot(gZ.rg - gS.rg, gZ.bg - gS.bg) > 0.2) && gZ.y <= gS.y) {
    const [zc] = maska(w(0.74, 0.95, 0.19, 0.39)), Ik = Math.max(0.5, Math.min(0.85, 0.45 + silaZ * 0.25)), lz = naLog(gZ).map((v, i) => (v - stS[i] * zc * mocS * 0.82) / (0.74 * Ik * 0.86)); l.corner = { color: naHex(lz.map((v, i) => Math.exp(Math.max(-3.4, Math.min(0.3, v))) * cera[i])), intensity: Ik, finish: "matte" }; zn.push("corner");
  }
  const perla = w(0.4, 0.58, 0.12, 0.28).map((x) => x.c[0]), jasna = kwantyl(perla, 0.9), jCery = labCery[0], lam = 0.8;
  if (jasna > jCery - 4 && jasna - kol(w(0.74, 0.95, 0.19, 0.39))[0] > 9) { const ch = kol(w(0.4, 0.58, 0.12, 0.28)), pe = linLab([Math.min(97, jasna), ch[1], ch[2]]), n = 1.25 * jasn(cera) * lam; l.shimmer = { color: hexLin(pe.map((v, i) => Math.min(1, v / sw.barwa[i] / n))), intensity: 0.75, finish: "satin" }; zn.push("shimmer"); }
  // KRESKA: kat i dlugosc prawdziwego skrzydelka, a nie najblizszy szablon
  const kr = [zmierzKreske(c, pts, true), zmierzKreske(c, pts, false)].filter((x): x is PomiarKreski => !!x);
  if (kr.length) {
    const kat = kr.reduce((s, x) => s + x.kat, 0) / kr.length, dl = kr.reduce((s, x) => s + x.dlugosc, 0) / kr.length, styl = (["delikatna", "klasyczna", "kocia"] as const).reduce((a, b) => (Math.abs(KRESKI[b].dlugosc - dl) < Math.abs(KRESKI[a].dlugosc - dl) ? b : a)), kons = k.oczy.map((e) => koniecKreski(e.geo, k.iod, { ...l.shape, kreska: styl, dlugosc: dl / KRESKI[styl].dlugosc, unies: kat - KRESKI[styl].kat }));
    const cie = mediana(kons.flatMap((x, i) => o.kolo(mieszaj(k.oczy[i].geo.zew, x, 0.45), k.iod * 0.006, 14)));
    l.shape.kreska = styl; l.shape.dlugosc = Math.max(0.6, Math.min(1.6, dl / KRESKI[styl].dlugosc)); l.shape.unies = Math.max(-12, Math.min(12, kat - KRESKI[styl].kat)); l.eyeliner = { color: naHex(linLab([Math.min(cie[0], 30), cie[1], cie[2]]).map((v) => Math.max(0, v - 0.0012) / 0.9)), intensity: 0.92, finish: "satin" }; zn.push("eyeliner");
  }
  l.base.intensity = 0.45; l.lashes.intensity = 0.8; zn.push("lashes");
  // ROZ: szukam prawdziwego odcienia i mocy, ktore najlepiej tlumacza zmiane barwy policzka
  const r = k.iod, pol = mediana([...o.kolo(q(50), r * 0.06), ...o.kolo(q(280), r * 0.06)]), wys = mediana([...o.kolo(q(117), r * 0.04), ...o.kolo(q(346), r * 0.04)]), odn = mediana([...o.kolo(q(210), r * 0.04), ...o.kolo(q(430), r * 0.04), ...o.kolo(q(151), r * 0.05)]), gora = wys[1] - odn[1] > pol[1] - odn[1] + 1.5, ps = gora ? wys : pol;
  if (Math.max(pol[1], wys[1]) - odn[1] > 2.4) {
    const a = linLab(ps), b = linLab(odn), lr = [Math.log(a[0] / a[1]) - Math.log(b[0] / b[1]), Math.log(a[2] / a[1]) - Math.log(b[2] / b[1])]; let naj = 1e9;
    for (const [, g] of LISTY.blush as [string, [string, string][]][]) for (const [, h] of g) { const s = linHex(h).map((v, i) => Math.min(0.97, (v * B[i]) / cera[i])); s[2] = s[1] + (Math.min(s[2], s[1] * 1.5) - s[1]) * 0.45; const d = [Math.log(s[0] / s[1]), Math.log(Math.max(0.01, s[2]) / s[1])].map((v) => v * 0.5 * 0.85), I = Math.max(0.12, Math.min(0.85, (lr[0] * d[0] + lr[1] * d[1]) / Math.max(1e-5, d[0] ** 2 + d[1] ** 2))), e = (lr[0] - d[0] * I) ** 2 + (lr[1] - d[1] * I) ** 2 + 0.0012 * (I - 0.45) ** 2; if (e < naj) { naj = e; l.blush = { color: h, intensity: I, finish: "satin" }; } }
    l.shape.roz = gora ? "uniesiony" : "jablka"; zn.push("blush");
  }
  const brw = mediana([true, false].flatMap((p) => o.wielokat([...(p ? R.RIGHT_BROW_LOWER : R.LEFT_BROW_LOWER).map(q), ...[...(p ? R.RIGHT_BROW_UPPER : R.LEFT_BROW_UPPER)].reverse().map(q)], 12)));
  l.brows = { color: naHex(linLab([Math.min(brw[0], 45), brw[1], brw[2]])), intensity: 0.35, finish: "satin" }; zn.push("brows");
  const wa = warunki(c, pts);
  return { look: l, znalezione: zn, uwaga: wa.ok ? undefined : "Na tym zdjęciu światło albo ustawienie twarzy zmienia kolory, więc popraw je na oko." };
}

export type Stan = "rowno" | "popraw" | "brak";
export interface Wynik { co: string; stan: Stan; tekst: string }
export interface PomiarKreski { kat: number; dlugosc: number }
/**
 * Szuka skrzydelka kreski przy zewnetrznym kaciku. Idzie od kacika na zewnatrz po najciemniejszym sladzie,
 * dopoki odcina sie od skory nad nim oraz pod nim. Rzesy odpadaja, bo sa ciensze i bledna szybciej.
 */
export function zmierzKreske(c: HTMLCanvasElement, pts: ArrayLike<number>, prawe: boolean): PomiarKreski | null {
  const o = new Obraz(c), z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], ok = oko(q, prawe), I = z.iod, kr = 0.0025;
  const J = (u: number, v: number) => { let l = 0; for (const t of [-0.5, 0.5]) l += o.jasnosc(ok.zew[0] + (ok.os[0] * (u + t * kr) + ok.gora[0] * v) * I, ok.zew[1] + (ok.os[1] * (u + t * kr) + ok.gora[1] * v) * I); return l / 2; };
  let naj: PomiarKreski | null = null, wynik = 0;
  // kilka poczatkow i kierunkow; wygrywa najdluzszy wyrazny slad
  for (let k0 = 8; k0 <= 60; k0 += 4) for (const v0 of [-0.008, 0, 0.008, 0.016]) {
    const t = (k0 * Math.PI) / 180; let u = 0.006, v = v0, kier = t, d = 0, kon: P | null = null, dziura = 0, suma = 0, ile = 0, szer = 0, nsz = 0;
    while (d < 0.24) {
      u += Math.cos(kier) * kr; v += Math.sin(kier) * kr; d += kr; const nu = -Math.sin(kier), nv = Math.cos(kier);
      let b = 1e9, bk = 0; for (let k = -2; k <= 2; k++) { const l = J(u + nu * k * kr * 0.6, v + nv * k * kr * 0.6) + Math.abs(k) * 1.2; if (l < b) { b = l; bk = k; } }
      u += nu * bk * kr * 0.6; v += nv * bk * kr * 0.6; kier += Math.max(-0.05, Math.min(0.05, bk * 0.03)); kier = Math.max(t - 0.4, Math.min(t + 0.4, kier));
      const nad = (J(u + nu * 0.026, v + nv * 0.026) + J(u + nu * 0.034, v + nv * 0.034)) / 2, pod = (J(u - nu * 0.026, v - nv * 0.026) + J(u - nu * 0.034, v - nv * 0.034)) / 2, tlo = Math.min(nad, pod) * 0.35 + Math.max(nad, pod) * 0.65, kontrast = (tlo - b) / (tlo + 6);
      if (kontrast > 0.36) { let w = 0; for (let k = -8; k <= 8; k++) if (J(u + nu * k * 0.0015, v + nv * k * 0.0015) < (b + tlo) / 2) w++; if (d < 0.09) { szer += w * 0.0015; nsz++; } suma += kontrast; ile++; dziura = 0; kon = [u, v]; } else { dziura += kr; if (dziura > 0.0125) break; }
    }
    if (!kon || !ile) continue; const dl = Math.hypot(kon[0], kon[1]), kat = (Math.atan2(kon[1], kon[0]) * 180) / Math.PI, sr = suma / ile, gr = szer / Math.max(1, nsz), oc = dl * sr * Math.min(1, gr / 0.006);
    if (dl > 0.04 && kat > 6 && kat < 62 && gr > 0.0052 && sr > 0.5 && oc > wynik) { wynik = oc; naj = { kat, dlugosc: dl }; }
  }
  return naj;
}
/** Rownosc koloru na policzkach i ustach. */
export function ocenKolory(c: HTMLCanvasElement, pts: ArrayLike<number>): Wynik[] {
  const o = new Obraz(c), z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], wyn: Wynik[] = [];
  const r = z.iod * 0.06, nierowne = deltaE(mediana(o.kolo(q(210), r * 0.7)), mediana(o.kolo(q(430), r * 0.7))) > 7, dp = mediana(o.kolo(q(50), r))[1] - mediana(o.kolo(q(210), r * 0.7))[1], dl = mediana(o.kolo(q(280), r))[1] - mediana(o.kolo(q(430), r * 0.7))[1];
  if (Math.max(dp, dl) < 2.2) wyn.push({ co: "Róż", stan: "brak", tekst: "Nie widzę wyraźnego różu na policzkach." });
  else if (nierowne) wyn.push({ co: "Róż", stan: "brak", tekst: "Jeden policzek jest mocniej oświetlony, więc różu nie oceniam." });
  else if (Math.abs(dp - dl) > 3.2) wyn.push({ co: "Róż", stan: "popraw", tekst: `${dp < dl ? "Prawy" : "Lewy"} policzek ma mniej koloru. Dołóż tam cienką warstwę.` });
  else wyn.push({ co: "Róż", stan: "rowno", tekst: "Policzki mają podobną ilość koloru." });
  const up = mediana(o.wielokat([61, 40, 37, 0, 17, 84, 91].map(q))), ul = mediana(o.wielokat([291, 270, 267, 0, 17, 314, 321].map(q)));
  // naturalne usta maja kolor blisko skory: bez pomadki nie ma czego oceniac
  const sk = mediana([...o.kolo(q(210), r * 0.7), ...o.kolo(q(430), r * 0.7)]), nas = Math.max(Math.hypot(up[1], up[2]), Math.hypot(ul[1], ul[2])) - Math.hypot(sk[1], sk[2]), ciemn = sk[0] - (up[0] + ul[0]) / 2;
  if (Math.max(up[1], ul[1]) - sk[1] < 12 && nas < 10 && ciemn < 26) wyn.push({ co: "Usta", stan: "brak", tekst: "Nie widzę pomadki, więc ust nie oceniam." });
  else wyn.push(deltaE(up, ul) > 7 ? nierowne ? { co: "Usta", stan: "brak", tekst: "Światło pada z boku, więc koloru ust nie oceniam." } : { co: "Usta", stan: "popraw", tekst: `Kolor po ${up[0] > ul[0] ? "prawej" : "lewej"} stronie ust jest słabszy.` } : { co: "Usta", stan: "rowno", tekst: "Kolor na ustach jest równy." });
  return wyn;
}
/** Trwalosc: ile koloru zostalo wzgledem pierwszego zdjecia. Liczone wzgledem skory, zeby zmiana swiatla mniej przeszkadzala. */
export function sladMakijazu(c: HTMLCanvasElement, pts: ArrayLike<number>): { usta: number; policzki: number; blyszczenie: number } {
  const o = new Obraz(c), z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]];
  const sk = mediana([...o.kolo(q(151), z.iod * 0.06), ...o.kolo(q(210), z.iod * 0.04), ...o.kolo(q(430), z.iod * 0.04)]);
  const cz = o.kolo(q(9), z.iod * 0.1, 160).map((x) => x[0]);
  return { usta: deltaE(mediana(o.wielokat(R.LIPS_OUTER.map(q))), sk), policzki: mediana([...o.kolo(q(50), z.iod * 0.06), ...o.kolo(q(280), z.iod * 0.06)])[1] - sk[1], blyszczenie: kwantyl(cz, 0.97) - kwantyl(cz, 0.5) };
}
