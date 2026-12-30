/** Wspolny wykrywacz twarzy: jeden na cala aplikacje, ladowany raz. */
import { createLandmarker, type Landmarker } from "./landmarks";
let obietnica: Promise<Landmarker> | null = null;
export function wykrywacz(): Promise<Landmarker> {
  if (!obietnica) {
    const p = createLandmarker("./models/face_landmarker.task").catch((e) => { if (obietnica === p) obietnica = null; throw e; });
    obietnica = p;
  }
  return obietnica;
}
/** Punkty twarzy na zdjeciu. Kilka przebiegow, bo wykrywacz w trybie wideo stabilizuje sie po pierwszej klatce. */
export async function twarzNaZdjeciu(zr: HTMLCanvasElement): Promise<Float32Array | null> {
  const w = await wykrywacz();
  let r: Float32Array | null = null;
  for (let i = 0; i < 3; i++) { w.przerwa(); r = w.detect(zr, performance.now()) ?? r; }
  w.przerwa();
  return r;
}
export function naPlotno(zr: CanvasImageSource, w: number, h: number, maks = 1600): HTMLCanvasElement {
  const s = Math.min(1, maks / Math.max(w, h));
  const c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
  c.getContext("2d", { willReadFrequently: true })!.drawImage(zr, 0, 0, c.width, c.height);
  return c;
}
export async function plikNaPlotno(f: Blob, maks = 1600): Promise<HTMLCanvasElement> {
  const u = URL.createObjectURL(f);
  try {
    const i = new Image(); i.src = u; await i.decode();
    return naPlotno(i, i.naturalWidth, i.naturalHeight, maks);
  } finally { URL.revokeObjectURL(u); }
}
export const naBlob = (c: HTMLCanvasElement, typ = "image/jpeg", q = 0.9) =>
  new Promise<Blob>((ok, zle) => c.toBlob((b) => (b ? ok(b) : zle(new Error("Nie udało się zapisać zdjęcia."))), typ, q));

export interface Poza { iod: number; roll: number; yaw: number; srodek: [number, number] }
/** Przechyl i obrot glowy z proporcji twarzy. yaw = 0 na wprost, +-1 to profil. */
export function poza(p: ArrayLike<number>): Poza {
  const q = (i: number): [number, number] => [p[i * 2], p[i * 2 + 1]];
  const a = q(33), b = q(263), n = q(1), l = q(234), r = q(454);
  const iod = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const roll = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const rzut = (z: [number, number]) => (z[0] - n[0]) * Math.cos(roll) + (z[1] - n[1]) * Math.sin(roll);
  const dl = -rzut(l), dp = rzut(r);
  return { iod, roll, yaw: (dl - dp) / Math.max(1e-6, dl + dp), srodek: [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2] };
}
