/**
 * Stabilizacja bez opoznienia. Zwykly filtr wygladza polozenie punktow, wiec przy ruchu glowy
 * makijaz zostaje w tyle i "plywa". Tutaj ruch calej glowy (przesuniecie, obrot, odleglosc)
 * przechodzi od razu, bo liczy sie z kilkudziesieciu punktow naraz, a wygladzany jest tylko
 * sam ksztalt twarzy: drgania powiek, ust i policzkow.
 */
import { OneEuroFilter } from "./oneEuro";
const SZTYWNE = [33, 133, 263, 362, 168, 6, 197, 195, 5, 4, 1, 9, 151, 10, 108, 337, 127, 356, 234, 454, 93, 323, 116, 345, 50, 280, 101, 330, 129, 358, 70, 300, 105, 334];
export class Ruch {
  private f = new OneEuroFilter({ minCutoff: 1.1, beta: 42, dCutoff: 1.4 }); private wz: Float64Array | null = null;
  reset() { this.f.reset(); this.wz = null; }
  krok(p: ArrayLike<number>, t: number): Float64Array {
    const n = p.length;
    if (!this.wz || this.wz.length !== n) {
      const dx = p[526] - p[66], dy = p[527] - p[67], d = Math.hypot(dx, dy) || 1, c = dx / d, s = dy / d, x0 = p[336], y0 = p[337]; const w = new Float64Array(n);
      for (let i = 0; i < n; i += 2) { const x = (p[i] - x0) / d, y = (p[i + 1] - y0) / d; w[i] = x * c + y * s; w[i + 1] = -x * s + y * c; }
      this.f.reset(); this.wz = this.f.filter(w, t); return Float64Array.from(p);
    }
    // podobienstwo najlepiej kladace poprzedni ksztalt na obecnej klatce
    const w = this.wz, m = SZTYWNE.length; let ax = 0, ay = 0, bx = 0, by = 0; for (const i of SZTYWNE) { ax += w[i * 2] / m; ay += w[i * 2 + 1] / m; bx += p[i * 2] / m; by += p[i * 2 + 1] / m; }
    let re = 0, im = 0, nn = 0; for (const i of SZTYWNE) { const x = w[i * 2] - ax, y = w[i * 2 + 1] - ay, u = p[i * 2] - bx, v = p[i * 2 + 1] - by; re += x * u + y * v; im += x * v - y * u; nn += x * x + y * y; }
    re /= nn; im /= nn; const q = re * re + im * im || 1, tx = bx - (re * ax - im * ay), ty = by - (im * ax + re * ay), l = new Float64Array(n);
    for (let i = 0; i < n; i += 2) { const x = p[i] - tx, y = p[i + 1] - ty; l[i] = (x * re + y * im) / q; l[i + 1] = (-x * im + y * re) / q; }
    const g = this.f.filter(l, t), o = new Float64Array(n); this.wz = g; for (let i = 0; i < n; i += 2) { o[i] = re * g[i] - im * g[i + 1] + tx; o[i + 1] = im * g[i] + re * g[i + 1] + ty; }
    return o;
  }
}
