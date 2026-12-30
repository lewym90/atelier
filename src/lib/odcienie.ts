/**
 * Odcienie kreatora i dobor kosmetykow. Kazda pozycja listy to srodek trzech prawdziwych odcieni
 * z roznych produktow, glownie z Rossmanna (narzedzia/listy.py), wiec do kazdego koloru z listy sa gotowe kosmetyki.
 */
import { signal } from "@preact/signals";
import { PRODUCT_ORDER, type Finish, type LookConfig, type ProductName } from "../engine/look";
import LISTY from "../gen/odcienie.json";
import type { Lab } from "../engine/color";
import { deltaE, hexNaLab } from "./analiza";
import type { Cera } from "./pomiar";
import { zadanie } from "./api";
import type { Rodzaj } from "./stan";
export type Grupa = [nazwa: string, odcienie: [nazwa: string, kolor: string][]];
export const ODCIENIE = { ...LISTY, corner: LISTY.eyeshadow } as unknown as Record<ProductName, Grupa[]>;
export const ELEMENT: Record<ProductName, string> = { lipstick: "Pomadka", lipliner: "Konturówka", eyeshadow: "Cień do powiek", corner: "Cień w kąciku", shimmer: "Błyszczący cień", eyeliner: "Eyeliner", lashes: "Tusz do rzęs", brows: "Brwi", blush: "Róż", contour: "Bronzer", highlighter: "Rozświetlacz", base: "Podkład" };
/** Kolejnosc w kreatorze: od tego, czym bawi sie najchetniej. */
export const KOLEJ: ProductName[] = ["lipstick", "lipliner", "eyeshadow", "corner", "shimmer", "eyeliner", "lashes", "brows", "blush", "contour", "highlighter", "base"];
export const RODZ: Record<ProductName, Rodzaj[]> = { base: ["podklad"], lipstick: ["pomadka", "blyszczyk"], lipliner: ["konturowka"], eyeshadow: ["cienie"], corner: ["cienie"], shimmer: ["cienie"], eyeliner: ["eyeliner", "kredka"], lashes: ["tusz"], brows: ["brwi"], blush: ["roz"], contour: ["bronzer"], highlighter: ["rozswietlacz"] };
/** Moc, z jaka kolor pojawia sie na twarzy po pierwszym wybraniu. */
export const MOC: Record<ProductName, number> = { lipstick: 0.8, lipliner: 0.65, eyeshadow: 0.6, corner: 0.6, shimmer: 0.7, eyeliner: 0.9, lashes: 0.9, brows: 0.4, blush: 0.45, contour: 0.42, highlighter: 0.55, base: 0.6 };
/** Roznica koloru z pilnowaniem barwy: przy ciemnych i zgaszonych kolorach sam wzor CIEDE2000 potrafi uznac szarosc za granat. */
export function roznicaBarwna(cel: Lab, x: Lab): number {
  const C = Math.hypot(cel[1], cel[2]), c = Math.hypot(x[1], x[2]), d = deltaE(cel, x); if (C < 7) return d + Math.max(0, c - C - 6) * 0.15;
  let h = Math.abs(Math.atan2(cel[2], cel[1]) - Math.atan2(x[2], x[1])) * (180 / Math.PI); if (h > 180) h = 360 - h; return d + Math.max(0, 0.6 - c / C) * 14 + (c > 4 ? Math.max(0, h - 18) * 0.12 : 0);
}
export const roznica = (a: string, b: string) => deltaE(hexNaLab(a), hexNaLab(b));
/** Nazwa koloru z listy. Kolor spoza listy (na przyklad ze zdjecia) dostaje nazwe tylko wtedy, gdy oko nie zobaczy roznicy. */
export function nazwaKoloru(k: ProductName, kolor: string): string {
  let naj = "", d = 4; for (const [, l] of ODCIENIE[k]) for (const [n, h] of l) { if (h === kolor) return n; const x = roznica(h, kolor); if (x < d) { d = x; naj = n; } }
  return naj || "Własny kolor";
}
export interface Kosmetyk { id: number; marka: string; linia: string; odcien: string; kolor: string; rodzaj: Rodzaj; cena: number | null; url: string; sklep: string; ocena: number; opinie: number; blask: boolean; wyk: Finish | null; ean: string }
export interface Dobrany extends Kosmetyk { d: number }
interface Surowe { data: string; marki: string[]; sklepy: string[]; rodzaje: Rodzaj[]; linie: [number, string][]; adresy: string[]; p: [number, string, string, number, number, number, string, number, string, number, number, number][] }
export const katalog = signal<{ data: string; lista: Kosmetyk[] } | null>(null);
let wTrakcie: Promise<void> | null = null;
/** Katalog wazy tyle co zdjecie, dlatego wczytuje sie dopiero, gdy jest potrzebny. */
export const wczytajKatalog = () => (wTrakcie ??= import("../gen/kosmetyki.json").then((m) => {
  const s = m.default as unknown as Surowe; katalog.value = { data: s.data, lista: s.p.map(([l, odcien, h, r, cena, a, reszta, f, ean, sk, ocena, opinie], id) => ({ id, marka: s.marki[s.linie[l][0]], linia: s.linie[l][1], odcien, kolor: "#" + h, rodzaj: s.rodzaje[r], cena: cena || null, url: s.adresy[a] + reszta, sklep: s.sklepy[sk], ocena, opinie, blask: !!(f & 1), wyk: f & 2 ? "matte" : f & 8 ? "gloss" : f & 4 ? "satin" : null, ean })) };
}).catch((e) => { wTrakcie = null; throw e; }));
/** Sam numer niewiele mowi, wiec dostaje podpis. */
export const podpis = (o: string) => (/^[\d\s().]+$/.test(o) ? "Odcień " + o : /[A-ZŻŹĆŁŚÓ]{4}/.test(o) && !/[a-ząćęłńóśźż]/.test(o) ? o.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, p, l) => p + l.toUpperCase()) : o);
export const pelnaNazwa = (x: Kosmetyk) => [x.marka, x.linia, x.odcien].join(" ");
/** Najblizsze kosmetyki w danym kolorze: przede wszystkim odcien, potem drogeria przed sklepami marek, rozne marki, sprawdzone przez wiele osob oraz takie wykonczenie, jakie widac w lustrze.
 * Blyszczyk i olejek sa przejrzyste, wiec trafiaja na liste tylko przy polysku. */
export function dobierz(lista: Kosmetyk[], k: ProductName, kolor: string, wyk: Finish, ile: number, bez: (x: Kosmetyk) => boolean = () => false, doCeny = 0): Dobrany[] {
  const cel = hexNaLab(kolor), kand = lista.filter((x) => RODZ[k].includes(x.rodzaj) && (k === "shimmer" ? x.blask : k === "lipstick" ? wyk === "gloss" || x.rodzaj === "pomadka" : true) && (!doCeny || (x.cena !== null && x.cena <= doCeny)) && !bez(x)).map((x) => ({ ...x, d: roznicaBarwna(cel, hexNaLab(x.kolor)) })).sort((a, b) => a.d - b.d).slice(0, 160), w: Dobrany[] = [];
  while (w.length < ile && kand.length) {
    // w kazdej trojce trzy rozne produkty, w miare mozliwosci trzech marek
    const trojka = w.slice(w.length - (w.length % 3)), ocena = (x: Dobrany) => x.d + Math.max(0, x.d - 3) * 3 + trojka.filter((y) => y.marka === x.marka).length * 1.2 + (k === "lipstick" && x.wyk && x.wyk !== wyk ? (wyk === "gloss" ? 3 : x.wyk === "gloss" ? 1.6 : 0.4) : 0) + (x.blask && (k === "eyeshadow" || k === "corner") ? 3 : 0) + (x.sklep === "Rossmann" ? 0 : 2) - Math.min(0.9, Math.log10(1 + x.opinie) * 0.35) * (x.ocena >= 4.3 ? 1 : 0);
    let naj = -1, o = 1e9; kand.forEach((x, i) => { if (w.some((y) => y.marka === x.marka && (y.linia === x.linia || y.odcien === x.odcien))) return; const c = ocena(x); if (c < o) { o = c; naj = i; } });
    if (naj < 0) break; w.push(kand.splice(naj, 1)[0]);
  }
  return w;
}
/** Roznica CIEDE2000 przelozona na ludzkie slowa. Prog jest ostrzejszy niz podrecznikowe 2,3, bo przy czerwieniach obok siebie taka roznice juz widac. */
/** Na skorze nawet mala roznica rzuca sie w oczy, wiec przy podkladzie i bronzerze jestem surowsza. */
export const zgodnoscDla = (k: ProductName, d: number) => zgodnosc(k === "base" || k === "contour" ? d * 1.6 : d);
export const zgodnosc = (d: number) => (d <= 1.6 ? "Ten sam odcień" : d <= 4.6 ? "Prawie ten sam odcień" : d <= 9 ? "Podobny odcień" : "Najbliższy, jaki znalazłam");
export const uzyte = (l: LookConfig) => PRODUCT_ORDER.filter((k) => l[k].intensity > 0).sort((a, b) => KOLEJ.indexOf(a) - KOLEJ.indexOf(b));
/** Czy kosmetyk nadal jest w sprzedazy. Pyta strony marek przez jej serwer, bez AI. */
export const sprzedaz = signal<Record<string, { s: "jest" | "brak"; c: number | null }>>({});
export const kluczSp = (x: Kosmetyk) => x.url + "|" + x.kolor.slice(1).toLowerCase();
const pytane = new Set<string>(); export const pytam = signal(0);
export async function sprawdzSprzedaz(l: Kosmetyk[]) {
  const n = l.filter((x) => !pytane.has(kluczSp(x))).slice(0, 60); if (!n.length) return; n.forEach((x) => pytane.add(kluczSp(x))); pytam.value++;
  try { const r = await zadanie<typeof sprzedaz.value>("odcienie", { lista: n.map((x) => ({ u: x.url, h: x.kolor.slice(1).toLowerCase() })) }); sprzedaz.value = { ...sprzedaz.value, ...r }; } catch { n.forEach((x) => pytane.delete(kluczSp(x))); } finally { pytam.value--; }
}

/** Zmierzona cera zostaje w telefonie. */
export const cera = signal<Cera | null>((() => { try { return JSON.parse(localStorage.getItem("atelier-cera") || "null"); } catch { return null; } })());
export const zapiszCere = (c: Cera | null) => { cera.value = c; try { c ? localStorage.setItem("atelier-cera", JSON.stringify(c)) : localStorage.removeItem("atelier-cera"); } catch { /* prywatne okno */ } };
type Poz = [nazwa: string, kolor: string];
const wszystkie = (k: ProductName): Poz[] => ODCIENIE[k].flatMap(([, l]) => l), LAB = new Map<string, Lab>(), lab = (h: string) => { let v = LAB.get(h); if (!v) LAB.set(h, (v = hexNaLab(h))); return v; };
const najblizsze = (k: ProductName, cele: Lab[], ile: number): Poz[] => { const w: Poz[] = []; for (const c of cele) { const l = wszystkie(k).filter((p) => !w.includes(p) && roznicaBarwna(c, lab(p[1])) < 22).sort((a, b) => roznicaBarwna(c, lab(a[1])) - roznicaBarwna(c, lab(b[1]))); w.push(...l.slice(0, Math.ceil(ile / cele.length))); } return w.slice(0, ile); };
/** Probki podkladow sa jasniejsze niz skora, do ktorej pasuja. Punkty: jasnosc skory zmierzona, jasnosc typowej probki. */
const NA_PROBKE = [[30, 28], [45, 50], [56, 66], [61, 72], [65, 76], [68, 80], [71, 84], [78, 90]];
export const probkaDlaCery = (c: Cera): Lab => { const L = Math.max(30, Math.min(78, c.lab[0])), i = Math.max(1, NA_PROBKE.findIndex(([x]) => x >= L)), [a, b] = [NA_PROBKE[i - 1], NA_PROBKE[i]], Lp = a[1] + ((b[1] - a[1]) * (L - a[0])) / (b[0] - a[0]), h = Math.atan2(c.lab[2], c.lab[1]) + 0.16, C = 17 + (84 - Lp) * 0.45; return [Lp, Math.cos(h) * C, Math.sin(h) * C]; };
/** Najblizszy podklad oraz sasiedzi: jeden wyraznie jasniejszy i jeden wyraznie ciemniejszy. */
export function podklady(c: Cera): { nazwa: string; kolor: string; opis: string }[] {
  const p = probkaDlaCery(c), l = wszystkie("base"), blisko = (cel: Lab, z: Poz[]) => [...z].sort((a, b) => deltaE(cel, lab(a[1])) - deltaE(cel, lab(b[1])))[0], s = blisko(p, l), Ls = lab(s[1])[0], prz = (d: number): Lab => [Ls + d, p[1] - d * 0.1, p[2] - d * 0.15];
  return [[blisko(prz(4), l.filter((x) => { const d = lab(x[1])[0] - Ls; return d > 2 && d < 9; })), "o ton jaśniejszy"], [s, "najbliższy"], [blisko(prz(-4), l.filter((x) => { const d = Ls - lab(x[1])[0]; return d > 2 && d < 9; })), "o ton ciemniejszy"]].filter((x): x is [Poz, string] => !!x[0]).map(([x, opis]) => ({ nazwa: x[0], kolor: x[1], opis }));
}
/** Krotka lista na gorze: co pasuje do tego, co juz wybrala, albo do jej zmierzonej cery. */
export function podpowiedzi(k: ProductName, l: LookConfig) { const w = pasujace(k, l); return w && w.lista.length > 1 ? w : null; }
function pasujace(k: ProductName, l: LookConfig): { tytul: string; lista: Poz[] } | null {
  const c = cera.value; if (c && (k === "base" || k === "contour")) { const p = probkaDlaCery(c), z = (d: number): Lab => [p[0] - d, p[1] + d * 0.1, p[2] + d * 0.15]; return { tytul: "Dobrane do Twojej cery", lista: k === "base" ? podklady(c).map((x): Poz => [x.nazwa, x.kolor]) : najblizsze(k, [z(13), z(20)], 2) }; }
  const na = (x: ProductName) => (l[x].intensity > 0 ? lab(l[x].color) : null), u = na("lipstick"), o = na("eyeshadow"), kon = na("lipliner");
  if (k === "lipliner" && u) return { tytul: "Pasuje do Twojej pomadki", lista: najblizsze(k, [[u[0] - 7, u[1] * 0.95, u[2]]], 4) };
  if (k === "lipstick" && kon && !u) return { tytul: "Pasuje do Twojej konturówki", lista: najblizsze(k, [[kon[0] + 7, kon[1], kon[2]]], 4) };
  if (k === "corner" && o) return { tytul: "Pasuje do Twojego cienia", lista: najblizsze(k, [[Math.max(20, o[0] - 24), o[1] * 1.05, o[2] * 0.9]], 4) };
  if (k === "shimmer" && o) return { tytul: "Pasuje do Twojego cienia", lista: najblizsze(k, [[Math.min(90, o[0] + 22), o[1] * 0.7, o[2] * 0.9]], 4) };
  // roz w tej samej rodzinie barw co usta, ale jasniejszy i spokojniejszy
  if (k === "blush" && u) { const h = Math.atan2(u[2], u[1]); return { tytul: "Pasuje do Twojej pomadki", lista: najblizsze(k, [[Math.max(48, Math.min(72, u[0] + 16)), Math.cos(h) * 33, Math.sin(h) * 33]], 4) }; }
  return null;
}
/** Kolor napisu, ktory da sie czytac na danym tle. */
export const naKolorze = (h: string) => { const l = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), y = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; return 1.05 / (y + 0.05) > (y + 0.05) / 0.0545 ? "#FFFFFF" : "#1D0710"; };
/** Opis cery bierze sie z tej samej skali co podklady, zeby jedno nie przeczylo drugiemu. */
export const opisCery = (c: Cera) => { const s = podklady(c).find((x) => !x.opis.startsWith("o "))!, g = ODCIENIE.base.find(([, l]) => l.some((x) => x[1] === s.kolor))![0].replace(/ cera$/, "").toLowerCase(); return `${g}, ${c.ton}`; };
