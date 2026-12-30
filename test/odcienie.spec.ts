import { expect, test, vi } from "vitest";
vi.hoisted(() => { const m = new Map(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) }, addEventListener() {}, location: { hash: "", href: "http://x/", hostname: "x" }, document: { createElement: () => ({}), addEventListener() {}, documentElement: { dataset: {}, style: {} } }, matchMedia: () => ({ matches: false, addEventListener() {} }) }); });
import { LOOKI } from "../src/dane/looki";
import { PRODUCT_ORDER, type Finish } from "../src/engine/look";
import { dobierz, katalog, nazwaKoloru, ODCIENIE, wczytajKatalog, zgodnosc } from "../src/lib/odcienie";
await wczytajKatalog(); const K = katalog.value!.lista;
// klasyki, dla ktorych marki nie maja trojki prawie identycznych odcieni; aplikacja mowi o tym wprost
const LUZNE = ["Oliwkowy", "Khaki", "Szafirowy", "Jasny nude", "Jasny róż"];
test("każda pozycja listy ma trzy różne kosmetyki w tym odcieniu, z co najmniej dwóch marek", () => {
  const zle: string[] = []; for (const k of PRODUCT_ORDER) for (const [, l] of ODCIENIE[k]) for (const [n, h] of l) { const w = dobierz(K, k, h, "satin", 3); if (w.length !== 3 || new Set(w.map((x) => x.marka + x.linia)).size !== 3 || new Set(w.map((x) => x.marka)).size < 2) zle.push(`${k} ${n}: za mało`); const d = Math.max(...w.map((x) => x.d)); if (d > (k === "lashes" ? 9 : 5.5) && !LUZNE.includes(n)) zle.push(`${k} ${n}: ${d.toFixed(1)}`); }
  expect(zle).toEqual([]);
});
test("nazwy się nie powtarzają, a gotowe makijaże używają kolorów z listy", () => {
  for (const k of PRODUCT_ORDER) { const n = ODCIENIE[k].flatMap(([, l]) => l.map(([x]) => x)); expect(new Set(n).size, k).toBe(n.length); }
  for (const l of LOOKI) for (const k of PRODUCT_ORDER) if (l.look[k].intensity > 0) expect(ODCIENIE[k].some(([, o]) => o.some(([, h]) => h === l.look[k].color)), `${l.id} ${k}`).toBe(true);
});
test("wykończenie: błyszczyk tylko przy połysku", () => { for (const [, l] of ODCIENIE.lipstick) for (const [, h] of l) for (const f of ["matte", "satin"] as Finish[]) expect(dobierz(K, "lipstick", h, f, 6).every((x) => x.rodzaj === "pomadka")).toBe(true); expect(dobierz(K, "lipstick", "#F6A5A7", "gloss", 3).some((x) => x.rodzaj === "blyszczyk")).toBe(true); });
test("wycofane znikają, a kolor spoza listy dostaje najbliższe", () => { const a = dobierz(K, "blush", "#D06E76", "satin", 3), b = dobierz(K, "blush", "#D06E76", "satin", 3, (x) => x.id === a[0].id); expect(b.length).toBe(3); expect(b.some((x) => x.id === a[0].id)).toBe(false); expect(nazwaKoloru("lipstick", "#00FF00")).toBe("Własny kolor"); expect(zgodnosc(1)).toBe("Ten sam odcień"); expect(zgodnosc(20)).toMatch(/Najbliższy/); });
test("adresy prowadzą do stron marek", () => { const h = new Set(K.map((x) => new URL(x.url).hostname)); expect([...h].sort()).toEqual(["goldenrose.pl", "inglot.pl", "www.catrice.eu", "www.essence.eu", "www.kikocosmetics.com", "www.rossmann.pl"]); });
test("pierwsze propozycje są przede wszystkim z drogerii", () => { let r = 0, w = 0; for (const k of PRODUCT_ORDER) for (const [, l] of ODCIENIE[k]) for (const [, h] of l) for (const x of dobierz(K, k, h, "matte", 3)) { w++; if (x.sklep === "Rossmann") r++; } console.log("z Rossmanna", r, "z", w, "marek", new Set(K.map((x) => x.marka)).size); expect(r / w).toBeGreaterThan(0.75); });
