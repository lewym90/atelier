/**
 * Odcienie kreatora i dobor kosmetykow. Kazda pozycja listy to srodek trzech prawdziwych odcieni
 * z roznych produktow, glownie z Rossmanna (narzedzia/listy.py), wiec do kazdego koloru z listy sa gotowe kosmetyki.
 */
import { signal } from "@preact/signals";
import { PRODUCT_ORDER, type Finish, type LookConfig, type ProductName } from "../engine/look";
import LISTY from "../gen/odcienie.json";
import { deltaE, hexNaLab } from "./analiza";
import { zadanie } from "./api";
import type { Rodzaj } from "./stan";
export type Grupa = [nazwa: string, odcienie: [nazwa: string, kolor: string][]];
export const ODCIENIE = LISTY as unknown as Record<ProductName, Grupa[]>;
export const ELEMENT: Record<ProductName, string> = { lipstick: "Pomadka", lipliner: "Konturówka", eyeshadow: "Cień do powiek", shimmer: "Błyszczący cień", eyeliner: "Eyeliner", lashes: "Tusz do rzęs", brows: "Brwi", blush: "Róż", contour: "Bronzer", highlighter: "Rozświetlacz", base: "Podkład" };
/** Kolejnosc w kreatorze: od tego, czym bawi sie najchetniej. */
export const KOLEJ: ProductName[] = ["lipstick", "lipliner", "eyeshadow", "shimmer", "eyeliner", "lashes", "brows", "blush", "contour", "highlighter", "base"];
export const RODZ: Record<ProductName, Rodzaj[]> = { base: ["podklad"], lipstick: ["pomadka", "blyszczyk"], lipliner: ["konturowka"], eyeshadow: ["cienie"], shimmer: ["cienie"], eyeliner: ["eyeliner", "kredka"], lashes: ["tusz"], brows: ["brwi"], blush: ["roz"], contour: ["bronzer"], highlighter: ["rozswietlacz"] };
/** Moc, z jaka kolor pojawia sie na twarzy po pierwszym wybraniu. */
export const MOC: Record<ProductName, number> = { lipstick: 0.8, lipliner: 0.65, eyeshadow: 0.6, shimmer: 0.7, eyeliner: 0.9, lashes: 0.9, brows: 0.4, blush: 0.45, contour: 0.42, highlighter: 0.55, base: 0.6 };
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
export const podpis = (o: string) => (/^[\d\s().]+$/.test(o) ? "Odcień " + o : o);
export const pelnaNazwa = (x: Kosmetyk) => [x.marka, x.linia, x.odcien].join(" ");
/** Najblizsze kosmetyki w danym kolorze: przede wszystkim odcien, potem drogeria przed sklepami marek, rozne marki, sprawdzone przez wiele osob oraz takie wykonczenie, jakie widac w lustrze.
 * Blyszczyk i olejek sa przejrzyste, wiec trafiaja na liste tylko przy polysku. */
export function dobierz(lista: Kosmetyk[], k: ProductName, kolor: string, wyk: Finish, ile: number, bez: (x: Kosmetyk) => boolean = () => false): Dobrany[] {
  const cel = hexNaLab(kolor), kand = lista.filter((x) => RODZ[k].includes(x.rodzaj) && (k === "eyeshadow" ? !x.blask : k === "shimmer" ? x.blask : k === "lipstick" ? wyk === "gloss" || x.rodzaj === "pomadka" : true) && !bez(x)).map((x) => ({ ...x, d: deltaE(cel, hexNaLab(x.kolor)) })).sort((a, b) => a.d - b.d).slice(0, 160), w: Dobrany[] = [];
  while (w.length < ile && kand.length) {
    // w kazdej trojce trzy rozne produkty, w miare mozliwosci trzech marek
    const trojka = w.slice(w.length - (w.length % 3)), ocena = (x: Dobrany) => x.d + Math.max(0, x.d - 3) * 3 + trojka.filter((y) => y.marka === x.marka).length * 1.2 + (k === "lipstick" && x.wyk && x.wyk !== wyk ? (wyk === "gloss" ? 3 : x.wyk === "gloss" ? 1.6 : 0.4) : 0) + (x.sklep === "Rossmann" ? 0 : 2) - Math.min(0.9, Math.log10(1 + x.opinie) * 0.35) * (x.ocena >= 4.3 ? 1 : 0);
    let naj = -1, o = 1e9; kand.forEach((x, i) => { if (w.some((y) => y.marka === x.marka && (y.linia === x.linia || y.odcien === x.odcien))) return; const c = ocena(x); if (c < o) { o = c; naj = i; } });
    if (naj < 0) break; w.push(kand.splice(naj, 1)[0]);
  }
  return w;
}
/** Roznica CIEDE2000 przelozona na ludzkie slowa. Prog jest ostrzejszy niz podrecznikowe 2,3, bo przy czerwieniach obok siebie taka roznice juz widac. */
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
