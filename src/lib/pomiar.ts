/**
 * Pomiary na twarzy w milimetrach. Miarka jest teczowka: u doroslych ma prawie zawsze 11,7 mm srednicy,
 * wiec z jej wielkosci w obrazie wiadomo, ile pikseli ma milimetr.
 */
import constants from "../gen/constants.json";
import { rgbToLab, type Lab } from "../engine/color";
import { oko, type P } from "../engine/fine";
import { wytnij } from "../engine/kontur";
import { ocenKolory, zmierzKreske, warunki, type Wynik } from "./analiza";
import { poza } from "./twarz";
const R = constants.regions;
const od = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]), med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
export const pxNaMm = (pts: ArrayLike<number>) => { const q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]]; return (od(q(469), q(471)) + od(q(474), q(476))) / 2 / 11.7; };
export interface Kreska { kat: number; mm: number; wys: number; od: P; do: P }
export interface Brew { poczatek: number; luk: number; koniec: number; pkt: [P, P, P] }
export interface Klatka { c: HTMLCanvasElement; pts: ArrayLike<number> }
interface Pomiar { mm: number; kreska: [Kreska | null, Kreska | null]; brwi: [Brew, Brew]; yaw: number }
/** Gorna krawedz brwi szukana w obrazie; punkt z modelu jest tylko miejscem startu. */
function krawedzBrwi(d: ImageData, p: P, gora: P, iod: number): P {
  const L = (t: number) => { const x = Math.round(p[0] + gora[0] * t * iod), y = Math.round(p[1] + gora[1] * t * iod); let s = 0, n = 0; for (let k = -1; k <= 1; k++) { const X = Math.max(0, Math.min(d.width - 1, x + k)), i = (Math.max(0, Math.min(d.height - 1, y)) * d.width + X) * 4; s += 0.3 * d.data[i] + 0.6 * d.data[i + 1] + 0.1 * d.data[i + 2]; n++; } return s / n; };
  const T = Array.from({ length: 61 }, (_, i) => -0.09 + i * 0.0025), v = T.map(L); let ci = 0; for (let i = 0; i < 46; i++) if (v[i] < v[ci]) ci = i; const jasno = med(v.slice(50)), prog = (v[ci] + jasno) / 2; if (jasno - v[ci] < 22) return p;
  for (let i = ci; i < T.length; i++) if (v[i] > prog) { const t = T[i]; return Math.abs(t) > 0.075 ? p : [p[0] + gora[0] * t * iod, p[1] + gora[1] * t * iod]; } return p;
}
function pomiar({ c, pts }: Klatka): Pomiar {
  const q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], mm = pxNaMm(pts), z = poza(pts), a = q(133), b = q(362), s: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], os: P = [Math.cos(z.roll), Math.sin(z.roll)], gora: P = [os[1], -os[0]], wys = (p: P) => ((p[0] - s[0]) * gora[0] + (p[1] - s[1]) * gora[1]) / mm;
  const d = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
  // przy lekkim obrocie glowy dalsze oko skraca sie razem ze swoja kreska, wiec szerokosc oka to wyrownuje
  const so = [od(q(33), q(133)), od(q(263), q(362))], sre = (so[0] + so[1]) / 2; const kreska = [true, false].map((pr): Kreska | null => { const k = zmierzKreske(c, pts, pr); if (!k) return null; const o = oko(q, pr), r = (k.kat * Math.PI) / 180, L = k.dlugosc * z.iod, kon: P = [o.zew[0] + (o.os[0] * Math.cos(r) + o.gora[0] * Math.sin(r)) * L, o.zew[1] + (o.os[1] * Math.cos(r) + o.gora[1] * Math.sin(r)) * L]; return { kat: k.kat, mm: (L / mm) * Math.max(0.85, Math.min(1.18, sre / so[pr ? 0 : 1])), wys: wys(kon), od: o.zew, do: kon }; }) as [Kreska | null, Kreska | null];
  const brwi = ([[107, [105, 63], 70], [336, [334, 293], 300]] as [number, number[], number][]).map(([p, l, k]): Brew => { const x = krawedzBrwi(d, q(p), gora, z.iod), ls = l.map((i) => krawedzBrwi(d, q(i), gora, z.iod)), y = wys(ls[0]) > wys(ls[1]) ? ls[0] : ls[1], w = q(k); return { poczatek: wys(x), luk: wys(y), koniec: wys(w), pkt: [x, y, w] }; }) as [Brew, Brew];
  return { mm, kreska, brwi, yaw: z.yaw };
}
const l1 = (v: number) => v.toLocaleString("pl", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export interface Ocena { powod?: string; wyniki: Wynik[]; obraz?: HTMLCanvasElement }
/** Ocena z kilku klatek naraz: mediana usuwa drgania reki i pojedyncze pomylki. Lewa i prawa strona jak u osoby na zdjeciu. */
export function ocen(kl: Klatka[], lustro: boolean): Ocena {
  const dobre = kl.filter((k) => Math.abs(poza(k.pts).yaw) < 0.14), sr = dobre[dobre.length >> 1] ?? kl[kl.length >> 1], w = warunki(sr.c, sr.pts); if (!w.ok) return { powod: w.powod, wyniki: [] };
  if (!dobre.length) return { powod: "Twarz jest odwrócona bokiem. Spójrz prosto w obiektyw.", wyniki: [] };
  const P = dobre.map(pomiar), wyn: Wynik[] = [], wez = (f: (p: Pomiar) => number | null | undefined) => P.map(f).filter((v): v is number => v != null && isFinite(v)), wiecej = P.length / 2;
  const kp = P.filter((p) => p.kreska[0]).length > wiecej, kq = P.filter((p) => p.kreska[1]).length > wiecej, strona = (v: number) => (v < 0 ? "Prawa" : "Lewa");
  if (kp && kq) {
    const ka = [0, 1].map((i) => med(wez((p) => p.kreska[i]?.kat))), dl = [0, 1].map((i) => med(wez((p) => p.kreska[i]?.mm))), hh = med(wez((p) => (p.kreska[0] && p.kreska[1] ? p.kreska[0].wys - p.kreska[1].wys : null))), dk = ka[0] - ka[1], dd = dl[0] - dl[1], uw: string[] = [];
    if (Math.abs(hh) > 1 && Math.abs(dk) > 3) uw.push(`${strona(hh)} kończy się o ${l1(Math.abs(hh))} mm niżej. Unieś jej koniec w stronę końca brwi.`);
    else if (Math.abs(dk) > 6) uw.push(`${strona(dk)} idzie niżej o ${Math.round(Math.abs(dk))}°. Unieś jej koniec w stronę końca brwi.`);
    if (Math.abs(dd) > 1.1) uw.push(`${strona(dd)} jest o ${l1(Math.abs(dd))} mm krótsza. Dołóż jej długości małymi kreskami.`);
    wyn.push({ co: "Kreska", stan: uw.length ? "popraw" : "rowno", tekst: uw.length ? uw.join(" ") : `Prawa ${l1(dl[0])} mm, lewa ${l1(dl[1])} mm. Kąt też się zgadza.` });
  } else if ((kp || kq) && med(wez((p) => p.kreska[kp ? 0 : 1]?.mm)) >= 5) wyn.push({ co: "Kreska", stan: "popraw", tekst: `Skrzydełko widać tylko po ${kp ? "prawej" : "lewej"} stronie.` });
  else wyn.push({ co: "Kreska", stan: "brak", tekst: "Nie widzę skrzydełka. Narysuj je po obu stronach i sprawdź jeszcze raz." });
  const br = (f: "poczatek" | "luk" | "koniec") => med(wez((p) => p.brwi[0][f] - p.brwi[1][f])), roz = [["poczatek", "zaczyna się", br("poczatek")], ["luk", "ma łuk", br("luk")]] as const, zle = roz.filter(([, , v]) => Math.abs(v) > 2);
  wyn.push(zle.length ? { co: "Brwi", stan: "popraw", tekst: zle.map(([, n, v]) => `${strona(v)} ${n} o ${l1(Math.abs(v))} mm niżej.`).join(" ") + " Wyrównaj górną krawędź cieniem albo kredką." } : { co: "Brwi", stan: "rowno", tekst: ((v) => (v < 1.2 ? "Obie są na tej samej wysokości." : `Różnica to około ${Math.round(v)} mm. Tego nikt nie zobaczy.`))(Math.max(...roz.map(([, , v]) => Math.abs(v)))) });
  wyn.push(...ocenKolory(sr.c, sr.pts));
  return { wyniki: wyn, obraz: narysuj(sr, pomiar(sr), kp && kq, wyn, lustro) };
}
/** Zblizenie oczu i brwi z zaznaczonym pomiarem. Obraz stoi tak samo jak w lustrze. */
function narysuj({ c, pts }: Klatka, p: Pomiar, kreski: boolean, wyn: Wynik[], lustro: boolean): HTMLCanvasElement {
  const q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], z = poza(pts), s: P = [(q(33)[0] + q(263)[0]) / 2, (q(33)[1] + q(263)[1]) / 2 - z.iod * 0.08], w = z.iod * 1.75, h = z.iod * 0.78, W = 1000, sk = W / w, o = document.createElement("canvas"); o.width = W; o.height = Math.round(h * sk);
  const x = o.getContext("2d")!, ok = (n: string) => wyn.find((v) => v.co === n)?.stan !== "popraw", T = (v: P): P => { const dx = v[0] - s[0], dy = v[1] - s[1], cs = Math.cos(-z.roll), sn = Math.sin(-z.roll), X = (dx * cs - dy * sn) * sk * (lustro ? -1 : 1); return [W / 2 + X, o.height / 2 + (dx * sn + dy * cs) * sk]; };
  x.imageSmoothingQuality = "high"; x.save(); x.translate(W / 2, o.height / 2); if (lustro) x.scale(-1, 1); x.scale(sk, sk); x.rotate(-z.roll); x.translate(-s[0], -s[1]); x.drawImage(c, 0, 0); x.restore();
  const kol = (d: boolean) => (d ? "#9FE8C2" : "#FF9DB6"), lin = (a: P, b: P, k: string, pr = false) => { x.setLineDash(pr ? [12, 12] : []); x.lineCap = "round"; for (const [g, f] of [[9, "rgba(20,4,10,.6)"], [4, k]] as const) { x.lineWidth = g; x.strokeStyle = f; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } }, kr = (a: P, k: string) => { x.setLineDash([]); x.beginPath(); x.arc(a[0], a[1], 9, 0, 7); x.fillStyle = k; x.fill(); x.lineWidth = 3; x.strokeStyle = "rgba(20,4,10,.7)"; x.stroke(); }, txt = (t: string, a: P, k: string) => { x.setLineDash([]); x.font = "600 30px 'Hanken Grotesk Variable', sans-serif"; const m = x.measureText(t).width, X = Math.max(m / 2 + 14, Math.min(W - m / 2 - 14, a[0])), Y = Math.max(28, Math.min(o.height - 28, a[1])); x.fillStyle = "rgba(20,4,10,.72)"; x.beginPath(); x.roundRect(X - m / 2 - 12, Y - 23, m + 24, 46, 23); x.fill(); x.fillStyle = k; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, X, Y + 1); };
  const kb = kol(ok("Brwi")), g = p.brwi.map((b) => T(b.pkt[1])), wyzej = Math.min(g[0][1], g[1][1]); lin([g[0][0], wyzej], [g[1][0], wyzej], kb, true); g.forEach((v) => kr(v, kb));
  if (kreski) p.kreska.forEach((k) => { if (!k) return; const f = kol(ok("Kreska")), a = T(k.od), b = T(k.do), na = b[0] > W / 2; lin(a, b, f); kr(b, f); txt(`${l1(k.mm)} mm, ${Math.round(k.kat)}°`, [b[0] + (na ? -30 : 30), Math.max(a[1], b[1]) + 74], f); });
  return o;
}
export interface Swiatlo { tekst: string; zle: boolean }
const probka = (w: ReturnType<typeof wytnij>, p: P, r: number): Lab => { const l: number[][] = [[], [], []]; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const X = Math.max(0, Math.min(w.w - 1, Math.round((p[0] - w.x) * w.s) + x)), Y = Math.max(0, Math.min(w.h - 1, Math.round((p[1] - w.y) * w.s) + y)), i = (Y * w.w + X) * 4; for (let k = 0; k < 3; k++) l[k].push(w.d[i + k]); } return rgbToLab([med(l[0]), med(l[1]), med(l[2])]); };
/** Czy w tym swietle kolorom mozna wierzyc. Barwe swiatla zdradza bialko oka. */
export function sprawdzSwiatlo(zr: CanvasImageSource, W: number, H: number, pts: ArrayLike<number>): Swiatlo | null {
  const q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], z = poza(pts); if (z.iod < 40) return null; const w = wytnij(zr, pts, W, H, z.iod, 130), pr = probka(w, q(205), 3), le = probka(w, q(425), 3), cz = probka(w, q(151), 3), L = med([pr[0], le[0], cz[0]]);
  if (L < 44) return { zle: true, tekst: "Za ciemno. Stań przodem do okna." };
  if (L > 93) return { zle: true, tekst: "Za jasno. Odsuń się od lampy." };
  if (Math.abs(z.yaw) < 0.25 && Math.abs(pr[0] - le[0]) > 18) return { zle: true, tekst: "Światło pada z boku. Obróć się do niego twarzą." };
  const oczy: [number, number][] = [[471, 133], [469, 33], [476, 362], [474, 263]], bial = oczy.flatMap(([i, k]) => [0.25, 0.4, 0.55, 0.7].map((t) => { const a = q(i), b = q(k); return probka(w, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], 0); })).filter((v) => v[1] < 15 && v[0] > L * 0.6).sort((a, b) => b[0] - a[0]).slice(0, 4), bb = bial.length > 1 ? med(bial.map((v) => v[2])) : 0;
  if (bb > 13 || cz[2] > 34) return { zle: true, tekst: "Ciepłe światło: kolory wyjdą żółtsze niż w dzień." };
  if (bb < -14) return { zle: true, tekst: "Zimne światło: kolory wyjdą bledsze niż w dzień." };
  return { zle: false, tekst: "" };
}
/** Skora bez wplywu swiatla: biala kartka obok twarzy mowi, jak wyglada biel w tym samym swietle. */
export interface Cera { lab: Lab; ita: number; ton: "chłodna" | "neutralna" | "ciepła"; opis: string; kolor: string; data: string }
export function zmierzCere(c: HTMLCanvasElement, pts: ArrayLike<number>, kartka: P): { cera?: Omit<Cera, "data">; powod?: string } {
  const z = poza(pts), q = (i: number): P => [pts[i * 2], pts[i * 2 + 1]], d = c.getContext("2d", { willReadFrequently: true })!, li = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }, sr = (v: number) => { const x = Math.max(0, Math.min(1, v)); return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055); };
  const plama = (p: P, r: number) => { const R2 = Math.max(2, Math.round(r)), x0 = Math.max(0, Math.round(p[0] - R2)), y0 = Math.max(0, Math.round(p[1] - R2)), g = d.getImageData(x0, y0, Math.min(2 * R2, c.width - x0), Math.min(2 * R2, c.height - y0)).data, l: number[][] = [[], [], []]; for (let i = 0; i < g.length; i += 4) for (let k = 0; k < 3; k++) l[k].push(g[i + k]); return { m: l.map(med), rozrzut: med(l[1].map((v) => Math.abs(v - med(l[1])))) }; };
  const k = plama(kartka, z.iod * 0.05), kl = rgbToLab(k.m as [number, number, number]);
  if (Math.min(...k.m) > 251) return { powod: "Kartka jest prześwietlona. Odsuń się trochę od okna i zrób zdjęcie jeszcze raz." };
  if (kl[0] < 58 || Math.hypot(kl[1], kl[2]) > 32 || k.rozrzut > 9) return { powod: "To nie wygląda na białą kartkę. Dotknij jej środka albo zrób zdjęcie jeszcze raz." };
  // dotkniety policzek jest prawie tego samego koloru co reszta skory
  const sk = rgbToLab(plama(q(205), z.iod * 0.05).m as [number, number, number]), sk2 = rgbToLab(plama(q(425), z.iod * 0.05).m as [number, number, number]), ck = Math.hypot(kl[1], kl[2]); if ((ck > Math.max(...[sk, sk2].map((x) => Math.hypot(x[1], x[2]))) * 0.75 && kl[0] < Math.max(sk[0], sk2[0]) + 8) || [sk, sk2].some((x) => Math.hypot(x[0] - kl[0], x[1] - kl[1], x[2] - kl[2]) < 7)) return { powod: "To nie wygląda na białą kartkę. Dotknij jej środka albo zrób zdjęcie jeszcze raz." };
  const pl = [205, 425, 50, 280, 151, 207, 427].map((i) => plama(q(i), z.iod * 0.03).m).map((m) => m.map(li)).sort((a, b) => a[1] - b[1]).slice(2, 6), s = [0, 1, 2].map((i) => med(pl.map((x) => x[i])) * (0.86 / li(k.m[i]))), lab = rgbToLab(s.map(sr) as [number, number, number]);
  if (lab[0] < 18 || lab[0] > 88 || lab[2] < 2) return { powod: "Pomiar wyszedł dziwnie. Stań przodem do okna, z kartką tuż przy policzku, i spróbuj jeszcze raz." };
  const ita = (Math.atan2(lab[0] - 50, lab[2]) * 180) / Math.PI, h = (Math.atan2(lab[2], lab[1]) * 180) / Math.PI, ton = h > 63 ? "ciepła" : h < 53 ? "chłodna" : "neutralna";
  return { cera: { lab, ita, ton, opis: ita > 55 ? "bardzo jasna" : ita > 41 ? "jasna" : ita > 28 ? "średnia" : ita > 10 ? "opalona" : ita > -30 ? "śniada" : "ciemna", kolor: "#" + s.map((v) => Math.round(sr(v)).toString(16).padStart(2, "0")).join("").toUpperCase() } };
}
