/**
 * Ostre ksztalty: kreska, konturowka i rzesy. Rysowane sciezkami na plotnie
 * w wiekszej rozdzielczosci niz miekkie maski, z wygladzaniem krawedzi.
 * Kanaly: R kreska, G konturowka, B rzesy.
 */
import constants from "../gen/constants.json";
import type { LookConfig } from "./look";
import type { Shape } from "./masks";
const R = constants.regions;
export type P = [number, number];

export const KRESKI: Record<Shape["kreska"], { kat: number; dlugosc: number; grubosc: number }> = {
  delikatna: { kat: 20, dlugosc: 0.055, grubosc: 0.011 },
  klasyczna: { kat: 27, dlugosc: 0.115, grubosc: 0.019 },
  kocia: { kat: 34, dlugosc: 0.175, grubosc: 0.027 },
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
/** Zamkniety obrys kreski na jednym oku. */
export function obrysKreski(o: OkoGeo, iod: number, styl: Shape["kreska"]): Path2D {
  const k = KRESKI[styl], g = iod * k.grubosc, n = o.luk.length - 1, koniec = koniecKreski(o, iod, styl);
  const wierzch: P[] = o.luk.map((q, i) => {
    const t = i / n, w = g * (0.18 + 0.82 * Math.pow(t, 1.25));
    return [q[0] + o.gora[0] * w, q[1] + o.gora[1] * w];
  });
  const s = new Path2D();
  gladko(s, o.luk);
  // dol skrzydelka przedluza dolna powieke, gora schodzi lagodnie do srodka powieki
  s.quadraticCurveTo(o.zew[0] + (koniec[0] - o.zew[0]) * 0.55 + o.os[0] * g * 0.5, o.zew[1] + (koniec[1] - o.zew[1]) * 0.42 + o.os[1] * g * 0.5, koniec[0], koniec[1]);
  const m = Math.max(2, Math.round(n * (styl === "delikatna" ? 0.88 : styl === "klasyczna" ? 0.8 : 0.7))), w = wierzch[m], wp = wierzch[m - 1];
  const styczna: P = [w[0] - wp[0], w[1] - wp[1]], st = Math.hypot(styczna[0], styczna[1]) || 1, d = Math.hypot(koniec[0] - w[0], koniec[1] - w[1]) * 0.42;
  s.quadraticCurveTo(w[0] + (styczna[0] / st) * d, w[1] + (styczna[1] / st) * d, w[0], w[1]);
  gladko(s, wierzch.slice(0, m + 1).reverse(), false);
  s.closePath();
  return s;
}

const DLUGI_BOK = 1100;
export function rysujFine(plotno: HTMLCanvasElement, pts: ArrayLike<number>, szer: number, wys: number, look: LookConfig) {
  const sk = Math.min(1, DLUGI_BOK / Math.max(szer, wys));
  const w = Math.round(szer * sk), h = Math.round(wys * sk);
  if (plotno.width !== w || plotno.height !== h) { plotno.width = w; plotno.height = h; }
  const c = plotno.getContext("2d", { alpha: false })!;
  c.globalCompositeOperation = "source-over"; c.fillStyle = "#000"; c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "lighter"; c.lineCap = "round"; c.lineJoin = "round";
  const pkt = (i: number): P => [pts[i * 2] * sk, pts[i * 2 + 1] * sk];
  const a = pkt(33), b = pkt(263), iod = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const prawe of [true, false]) {
    const o = oko(pkt, prawe);
    if (look.eyeliner.intensity > 0) {
      const s = obrysKreski(o, iod, look.shape.kreska);
      c.fillStyle = "rgba(255,0,0,.93)"; c.fill(s);
      c.strokeStyle = "rgba(255,0,0,.28)"; c.lineWidth = Math.max(0.6, iod * 0.004); c.stroke(s);
    }
    if (look.lashes.intensity > 0) {
      // rzesy wychodza z linii powieki i wywijaja sie ku skroni
      const n = 22;
      for (let i = 0; i < n; i++) {
        const t = 0.1 + (0.9 * i) / (n - 1), f = t * (o.luk.length - 1), k = Math.min(o.luk.length - 2, Math.floor(f)), r = f - k;
        const q: P = [o.luk[k][0] + (o.luk[k + 1][0] - o.luk[k][0]) * r, o.luk[k][1] + (o.luk[k + 1][1] - o.luk[k][1]) * r];
        const drg = Math.sin(i * 7.13) * 0.5 + Math.sin(i * 3.7) * 0.5;
        const L = iod * (0.035 + 0.045 * Math.pow(t, 1.4)) * (1 + drg * 0.24);
        const bok = -0.32 + 1.15 * t + drg * 0.16;
        const k1: P = [q[0] + (o.os[0] * bok * 0.75 + o.gora[0] * 0.25) * L, q[1] + (o.os[1] * bok * 0.75 + o.gora[1] * 0.25) * L];
        const k2: P = [q[0] + (o.os[0] * bok * 0.95 + o.gora[0] * 0.95) * L, q[1] + (o.os[1] * bok * 0.95 + o.gora[1] * 0.95) * L];
        const gr = Math.max(0.7, iod * 0.0052);
        c.fillStyle = "rgba(0,0,255,.8)"; c.beginPath();
        c.moveTo(q[0] - o.os[0] * gr, q[1] - o.os[1] * gr);
        c.quadraticCurveTo(k1[0], k1[1], k2[0], k2[1]);
        c.quadraticCurveTo(k1[0] + o.os[0] * gr, k1[1] + o.os[1] * gr, q[0] + o.os[0] * gr, q[1] + o.os[1] * gr);
        c.fill();
      }
    }
  }
  if (look.lipliner.intensity > 0) {
    const ob = R.LIPS_OUTER.map(pkt);
    c.beginPath(); gladko(c, [...ob, ob[0], ob[1]]);
    // kredka lezy na brzegu ust od srodka, na zewnatrz wychodzi tylko wlos
    c.strokeStyle = "rgba(0,255,0,.3)"; c.lineWidth = iod * 0.011; c.stroke();
    c.save(); c.clip();
    c.strokeStyle = "rgba(0,255,0,.34)"; c.lineWidth = iod * 0.06; c.stroke();
    c.strokeStyle = "rgba(0,255,0,.55)"; c.lineWidth = iod * 0.03; c.stroke(); c.restore();
  }
}
