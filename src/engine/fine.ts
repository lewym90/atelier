/** Geometria oka i kreski, wspolna dla makijazu, linii pomocniczych oraz pomiaru symetrii. */
import constants from "../gen/constants.json";
import type { Shape } from "./look";
const R = constants.regions;
export type P = [number, number];

export const KRESKI: Record<Shape["kreska"], { kat: number; dlugosc: number; grubosc: number }> = {
  delikatna: { kat: 20, dlugosc: 0.055, grubosc: 0.009 },
  klasyczna: { kat: 27, dlugosc: 0.1, grubosc: 0.0145 },
  kocia: { kat: 34, dlugosc: 0.155, grubosc: 0.02 },
};

export interface OkoGeo { luk: P[]; wew: P; zew: P; os: P; gora: P; dl: number }
export function oko(pkt: (i: number) => P, prawe: boolean): OkoGeo {
  const luk = (prawe ? R.RIGHT_EYE_UPPER : R.LEFT_EYE_UPPER).map(pkt);
  const wew = luk[0], zew = luk[luk.length - 1];
  const dl = Math.hypot(zew[0] - wew[0], zew[1] - wew[1]) || 1;
  const os: P = [(zew[0] - wew[0]) / dl, (zew[1] - wew[1]) / dl];
  // prostopadla do osi oka skierowana ku brwi
  const brew = pkt(prawe ? 52 : 282);
  let gora: P = [-os[1], os[0]];
  if ((brew[0] - wew[0]) * gora[0] + (brew[1] - wew[1]) * gora[1] < 0) gora = [-gora[0], -gora[1]];
  return { luk, wew, zew, os, gora, dl };
}
/** Koniec skrzydelka kreski dla danego oka. */
export function koniecKreski(o: OkoGeo, iod: number, styl: Shape["kreska"]): P {
  const k = KRESKI[styl], a = (k.kat * Math.PI) / 180, L = iod * k.dlugosc;
  return [o.zew[0] + (o.os[0] * Math.cos(a) + o.gora[0] * Math.sin(a)) * L, o.zew[1] + (o.os[1] * Math.cos(a) + o.gora[1] * Math.sin(a)) * L];
}
export function gladko(c: CanvasRenderingContext2D | Path2D, pts: P[], start = true) {
  if (start) c.moveTo(pts[0][0], pts[0][1]); else c.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const z = pts[pts.length - 1]; c.lineTo(z[0], z[1]);
}
/** Zamkniety obrys kreski na jednym oku: linia rzes, skrzydelko, z powrotem gora. Zawsze dokladnie `ile` punktow. */
export function obrysKreskiPkt(o: OkoGeo, iod: number, styl: Shape["kreska"], ile = 64): P[] {
  const k = KRESKI[styl], g = iod * k.grubosc, n = o.luk.length - 1, kon = koniecKreski(o, iod, styl);
  const wierzch: P[] = o.luk.map((q, i) => { const t = i / n, w = g * (0.14 + 0.86 * Math.pow(t, 1.35)); return [q[0] + o.gora[0] * w, q[1] + o.gora[1] * w]; });
  const kw = (a: P, b: P, c: P, m: number): P[] => Array.from({ length: m }, (_, i) => { const t = (i + 1) / m, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; });
  const co = <T,>(l: T[], m: number) => Array.from({ length: m }, (_, i) => l[Math.round((i * (l.length - 1)) / (m - 1))]);
  const bok = 10, nDol = Math.floor((ile - 2 * bok) / 2), nGora = ile - 2 * bok - nDol;
  const dolem = kw(o.zew, [o.zew[0] + (kon[0] - o.zew[0]) * 0.55 + o.os[0] * g * 0.4, o.zew[1] + (kon[1] - o.zew[1]) * 0.42 + o.os[1] * g * 0.4], kon, bok);
  const m = Math.max(2, Math.round(n * (styl === "delikatna" ? 0.93 : styl === "klasyczna" ? 0.88 : 0.84))), w = wierzch[m], wp = wierzch[m - 1], sx = w[0] - wp[0], sy = w[1] - wp[1], st = Math.hypot(sx, sy) || 1, d = Math.hypot(kon[0] - w[0], kon[1] - w[1]) * 0.52;
  const gora = kw(kon, [w[0] + (sx / st) * d, w[1] + (sy / st) * d], w, bok);
  // pierwsze milimetry od nosa zostaja bez kreski, dalej linia rosnie od zera
  return [...co(o.luk.slice(2), nDol), ...dolem, ...gora, ...co(wierzch.slice(2, m).reverse(), nGora)];
}
export function obrysKreski(o: OkoGeo, iod: number, styl: Shape["kreska"]): Path2D {
  const s = new Path2D(); obrysKreskiPkt(o, iod, styl, 90).forEach((q, i) => (i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1]))); s.closePath(); return s;
}
