/**
 * Smuga kosmetyku liczona z kodu: relief pociagniecia, swiatlo i wykonczenie.
 * To glowny motyw aplikacji. Kazdy produkt widac w jego prawdziwym kolorze.
 */
import { useEffect, useRef } from "preact/hooks";
import { hexToRgb } from "../engine/color";
const szum = (z: number) => { const x = Math.sin(z * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const gladki = (x: number, z: number) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return szum(i + z * 57.3) * (1 - u) + szum(i + 1 + z * 57.3) * u; };
const ziarnoZ = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h / 13; };
export type Finisz = "matte" | "satin" | "gloss" | "blask" | "puder";
const cache = new Map<string, HTMLCanvasElement>();
export function rysujSmuge(kolor: string, finisz: Finisz, ziarno: number, w: number, h: number): HTMLCanvasElement {
  const k = [kolor, finisz, ziarno.toFixed(2), w, h].join("|"), c0 = cache.get(k); if (c0) return c0;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d")!, im = x.createImageData(w, h), H = new Float32Array(w * h), A = new Float32Array(w * h);
  const [R, G, B] = hexToRgb(kolor), pud = finisz === "puder" || finisz === "blask", kat = (szum(ziarno) - 0.5) * 0.24;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = j / h - 0.5 - kat * (u - 0.5) - 0.045 * Math.sin(u * 3.1 + ziarno);
    const pas = 0.29 + 0.05 * gladki(u * 5, ziarno) + 0.05 * Math.sin(u * 2.4 + ziarno * 2), y = v / pas;
    const pocz = 0.055 + 0.05 * gladki(y * 5 + 9, ziarno + 1), kon = 0.945 - 0.2 * gladki(y * 9 + 3, ziarno + 2) * (0.5 + Math.abs(y) * 0.6);
    const kraw = (d: number, m: number) => Math.max(0, Math.min(1, d / m));
    const mokre = finisz === "gloss" ? 0.38 : finisz === "satin" ? 0.72 : 1, pasmo = (gladki(y * 11 + ziarno, ziarno + 3) * 0.7 + gladki(y * 34, ziarno + 4) * 0.3) * mokre;
    // im dalej od poczatku, tym sucheszy pedzel zostawia przerwy
    const suche = Math.max(0, u - 0.5) * 1.5 * (gladki(y * 24 + 5, ziarno + 5) > 0.55 ? 1 : 0.25) * gladki(u * 22, ziarno + y * 3);
    let a = kraw(1 - Math.abs(y), 0.07) * kraw(u - pocz, 0.012) * kraw(kon - u, 0.02);
    if (pud) a = Math.min(1, kraw(1 - Math.abs(y), 0.45) * kraw(u - pocz, 0.1) * kraw(kon - u, 0.22)) * (0.72 + 0.28 * szum(i * 1.7 + j * 91.3 + ziarno));
    A[j * w + i] = Math.max(0, a - (pud ? suche * 0.35 : suche * 0.95));
    const wal = Math.pow(Math.max(0, 1 - Math.abs(Math.abs(y) - 0.86) / 0.14), 2) * 0.55 + Math.pow(Math.max(0, 1 - Math.abs(u - pocz - 0.035) / 0.05), 2) * 0.7;
    H[j * w + i] = pud ? pasmo * 0.16 + szum(i * 3.1 + j * 17.7) * 0.05 : pasmo * 0.55 + wal + 0.12 * gladki(u * 7 + y * 2, ziarno + 6);
  }
  const moc = finisz === "gloss" ? 11 : finisz === "satin" ? 8 : pud ? 3 : 6, s = w / 260;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const n = j * w + i, a = A[n]; if (a <= 0.004) continue;
    const dx = (H[j * w + Math.min(w - 1, i + 1)] - H[j * w + Math.max(0, i - 1)]) * moc * s, dy = (H[Math.min(h - 1, j + 1) * w + i] - H[Math.max(0, j - 1) * w + i]) * moc * s;
    const l = Math.hypot(dx, dy, 1), nx = -dx / l, ny = -dy / l, nz = 1 / l, dif = Math.max(0, nx * -0.42 + ny * -0.62 + nz * 0.66), hz = Math.max(0, nx * -0.23 + ny * -0.34 + nz * 0.91);
    const sp = finisz === "gloss" ? Math.pow(hz, 46) * 0.95 + Math.pow(hz, 9) * 0.14 : finisz === "satin" ? Math.pow(hz, 22) * 0.4 : finisz === "blask" ? Math.pow(szum(i * 12.9 + j * 78.2 + ziarno), 26) * 1.1 + 0.05 : 0.02;
    const o = 0.5 + dif * 0.72;
    im.data[n * 4] = Math.min(255, R * o + sp * 255); im.data[n * 4 + 1] = Math.min(255, G * o + sp * 250); im.data[n * 4 + 2] = Math.min(255, B * o + sp * 248); im.data[n * 4 + 3] = a * 255;
  }
  x.putImageData(im, 0, 0); if (cache.size > 160) cache.delete(cache.keys().next().value!); cache.set(k, c); return c;
}
export function Smuga({ kolor, finisz = "satin", nasiono = kolor, w = 168, h = 96, klasa = "" }: { kolor: string; finisz?: Finisz; nasiono?: string; w?: number; h?: number; klasa?: string }) {
  const r = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = r.current; if (!c) return; const g = Math.min(2, devicePixelRatio || 1); c.width = w * g; c.height = h * g; c.getContext("2d")!.drawImage(rysujSmuge(kolor, finisz, ziarnoZ(nasiono), w * g, h * g), 0, 0); }, [kolor, finisz, nasiono, w, h]);
  return <canvas ref={r} class={"smuga " + klasa} style={`width:${w}px;height:${h}px`} aria-hidden="true" />;
}
