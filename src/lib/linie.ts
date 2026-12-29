/** Linie prowadzace na twarzy. Kolejnosc i nazwy odpowiadaja lekcjom. */
import constants from "../gen/constants.json";
import { gladko, koniecKreski, obrysKreski, oko, type P } from "../engine/fine";
import type { LookConfig } from "../engine/look";
const R = constants.regions;
export type Linia = "kreska" | "roz" | "bronzer" | "brwi" | "usta" | "cien";
export const LINIE: [Linia, string][] = [["kreska", "Kreska"], ["cien", "Cień"], ["brwi", "Brwi"], ["roz", "Róż"], ["bronzer", "Bronzer"], ["usta", "Usta"]];
export const PODPOWIEDZ: Record<Linia, string> = { kreska: "Postaw kropkę na końcu linii po obu stronach. Dopiero potem łącz ją z kącikiem oka.", cien: "Ciemny kolor trzymaj wewnątrz pola przy zewnętrznym kąciku. Rozcieraj do przerywanej linii.", brwi: "Trzy linie pokazują początek, łuk oraz koniec brwi.", roz: "Wklep kolor wewnątrz pola i rozetrzyj go w stronę skroni.", bronzer: "Prowadź pędzel wzdłuż linii i zatrzymaj się w połowie policzka.", usta: "Zacznij od łuku kupidyna, potem zaznacz środek dolnej wargi." };
export function rysujLinie(c: CanvasRenderingContext2D, pts: ArrayLike<number>, W: number, co: Linia, look: LookConfig, lustro: boolean, t = 0) {
  const q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], a = q(33), b = q(263), iod = Math.hypot(b[0] - a[0], b[1] - a[1]), g = Math.max(1.6, iod * 0.008);
  c.save(); if (lustro) { c.translate(W, 0); c.scale(-1, 1); } c.lineCap = "round"; c.lineJoin = "round";
  const kres = (f: () => void, pr = false, kolor = "#fff") => { c.setLineDash(pr ? [g * 3, g * 3] : []); c.lineDashOffset = -t * g * 6; c.beginPath(); f(); c.strokeStyle = "rgba(30,4,12,.55)"; c.lineWidth = g * 2.4; c.stroke(); c.strokeStyle = kolor; c.lineWidth = g; c.stroke(); };
  const kropka = (p: P, r = 2.6) => { c.setLineDash([]); c.beginPath(); c.arc(p[0], p[1], g * r, 0, 7); c.fillStyle = "#fff"; c.fill(); c.lineWidth = g; c.strokeStyle = "rgba(30,4,12,.6)"; c.stroke(); };
  for (const pr of [true, false]) {
    const o = oko(q, pr);
    if (co === "kreska") { const s = obrysKreski(o, iod, look.shape.kreska), k = koniecKreski(o, iod, look.shape.kreska), br = q(pr ? 70 : 300); c.setLineDash([]); c.lineWidth = g * 2; c.strokeStyle = "rgba(30,4,12,.45)"; c.stroke(s); c.lineWidth = g * 0.8; c.strokeStyle = "#fff"; c.stroke(s); kres(() => { c.moveTo(k[0], k[1]); c.lineTo(k[0] + (br[0] - k[0]) * 0.75, k[1] + (br[1] - k[1]) * 0.75); }, true); kropka(k); }
    if (co === "cien") { const l = o.luk, br = (pr ? R.RIGHT_BROW_LOWER : R.LEFT_BROW_LOWER).map(q), n = l.length - 1, up = (f: number, i: number): P => { const x = (i / n) * (br.length - 1), j = Math.min(br.length - 2, Math.floor(x)), r = x - j; const w: P = [br[j][0] + (br[j + 1][0] - br[j][0]) * r, br[j][1] + (br[j + 1][1] - br[j][1]) * r]; return [l[i][0] + (w[0] - l[i][0]) * f, l[i][1] + (w[1] - l[i][1]) * f]; }; const od = Math.round(n * 0.6), kr = l.slice(od).concat(l.map((_, i) => up(0.36, i)).slice(od).reverse()); kres(() => { gladko(c, [...kr, kr[0]]); }); c.setLineDash([]); c.fillStyle = "rgba(255,255,255,.2)"; c.beginPath(); gladko(c, [...kr, kr[0]]); c.fill(); kres(() => gladko(c, l.map((_, i) => up(0.52, i))), true); }
    if (co === "brwi") { const nos = q(pr ? 129 : 358), osX = o.gora, tecz = q(pr ? 471 : 476), kon = o.zew, L = iod * 0.95; const dl = (k: P): P => { const d = Math.hypot(k[0] - nos[0], k[1] - nos[1]) || 1; return [nos[0] + ((k[0] - nos[0]) / d) * L, nos[1] + ((k[1] - nos[1]) / d) * L]; }; for (const e of [[nos[0] + osX[0] * L, nos[1] + osX[1] * L] as P, dl(tecz), dl(kon)]) kres(() => { c.moveTo(nos[0], nos[1]); c.lineTo(e[0], e[1]); }, true); kropka(nos, 1.8); }
    if (co === "roz") { const s = q(pr ? 50 : 280), sk = q(pr ? 116 : 345), u = look.shape.roz === "uniesiony" ? 0.32 : 0, x = s[0] + (sk[0] - s[0]) * u, y = s[1] + (sk[1] - s[1]) * u, k = Math.atan2(sk[1] - s[1], sk[0] - s[0]); kres(() => c.ellipse(x, y, iod * 0.21, iod * 0.135, k, 0, 7)); c.setLineDash([]); c.fillStyle = "rgba(255,255,255,.14)"; c.fill(); const w = q(pr ? 127 : 356); kres(() => { c.moveTo(x + Math.cos(k) * iod * 0.23, y + Math.sin(k) * iod * 0.23); c.lineTo(w[0] + (x - w[0]) * 0.2, w[1] + (y - w[1]) * 0.2); }, true); }
    if (co === "bronzer") { const e = q(pr ? 234 : 454), m = q(pr ? 123 : 352), z = q(pr ? 207 : 427), s: P = [e[0] + (m[0] - e[0]) * 0.35, e[1] + (m[1] - e[1]) * 0.35 + iod * 0.06], m2: P = [m[0], m[1] + iod * 0.04], k: P = [m[0] + (z[0] - m[0]) * 0.45, m[1] + (z[1] - m[1]) * 0.45]; kres(() => { c.moveTo(s[0], s[1]); c.quadraticCurveTo(m2[0], m2[1], k[0], k[1]); }); kropka(k); }
  }
  if (co === "usta") { const u = R.LIPS_OUTER.map(q); kres(() => gladko(c, [...u, u[0], u[1]])); for (const i of [37, 0, 267, 17, 61, 291]) kropka(q(i), 1.7); }
  c.restore();
}
