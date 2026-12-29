/** Pamiec aplikacji: IndexedDB + sygnaly. Wpisy z tabel synchronizuja sie z serwerem, zdjecia i filmy nigdy. */
import { signal, type Signal } from "@preact/signals";
export interface Rekord { tab: string; klucz: string; wartosc: unknown; zmieniono: number; wyslane?: boolean }
let otwarta: Promise<IDBDatabase> | null = null;
function baza() {
  return (otwarta ??= new Promise<IDBDatabase>((ok, zle) => {
    const r = indexedDB.open("atelier", 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("rekordy", { keyPath: ["tab", "klucz"] }); d.createObjectStore("lokalne"); d.createObjectStore("pliki"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => { otwarta = null; zle(r.error); };
  }));
}
async function tr<T>(sklep: string, tryb: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const d = await baza();
  return new Promise((ok, zle) => { const t = d.transaction(sklep, tryb), r = f(t.objectStore(sklep)); t.oncomplete = () => ok(r ? r.result : (undefined as T)); t.onerror = () => zle(t.error); t.onabort = () => zle(t.error); });
}
export const lokalne = {
  czytaj: <T,>(k: string) => tr<T | undefined>("lokalne", "readonly", (s) => s.get(k)),
  zapisz: (k: string, v: unknown) => tr("lokalne", "readwrite", (s) => s.put(v, k)),
  usun: (k: string) => tr("lokalne", "readwrite", (s) => s.delete(k) as IDBRequest<undefined>),
};
export const pliki = {
  czytaj: (k: string) => tr<Blob | undefined>("pliki", "readonly", (s) => s.get(k)),
  zapisz: (k: string, v: Blob) => tr("pliki", "readwrite", (s) => s.put(v, k)),
  usun: (k: string) => tr("pliki", "readwrite", (s) => s.delete(k) as IDBRequest<undefined>),
};
export const noweId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const tabele = new Map<string, Tabela<any>>();
let poZmianie: () => void = () => {};
export const naZmiane = (f: () => void) => { poZmianie = f; };
export class Tabela<T extends object> {
  readonly dane: Signal<Record<string, T>> = signal({});
  constructor(readonly nazwa: string) { tabele.set(nazwa, this); }
  get lista(): Array<T & { id: string }> { return Object.entries(this.dane.value).map(([id, v]) => ({ ...v, id })); }
  wez(id: string): T | undefined { return this.dane.value[id]; }
  async zapisz(id: string, v: T): Promise<void> {
    this.dane.value = { ...this.dane.value, [id]: v };
    await tr("rekordy", "readwrite", (s) => s.put({ tab: this.nazwa, klucz: id, wartosc: v, zmieniono: Date.now(), wyslane: false } satisfies Rekord)); poZmianie();
  }
  async zmien(id: string, cz: Partial<T>) { const s = this.dane.value[id]; if (s) await this.zapisz(id, { ...s, ...cz }); }
  async usun(id: string) {
    const { [id]: _, ...r } = this.dane.value; this.dane.value = r;
    await tr("rekordy", "readwrite", (s) => s.put({ tab: this.nazwa, klucz: id, wartosc: null, zmieniono: Date.now(), wyslane: false } satisfies Rekord)); poZmianie();
  }
}
export async function wczytaj() {
  const w = await tr<Rekord[]>("rekordy", "readonly", (s) => s.getAll()), g: Record<string, Record<string, any>> = {};
  for (const r of w) if (r.wartosc != null) (g[r.tab] ??= {})[r.klucz] = r.wartosc;
  for (const [n, t] of tabele) t.dane.value = g[n] ?? {};
}
export const niewyslane = async () => (await tr<Rekord[]>("rekordy", "readonly", (s) => s.getAll())).filter((r) => !r.wyslane);
export async function przyjmij(rek: Rekord[], wyslane: Rekord[]) {
  const d = await baza();
  await new Promise<void>((ok, zle) => {
    const t = d.transaction("rekordy", "readwrite"), s = t.objectStore("rekordy");
    const wstaw = (r: Rekord, tylkoTen: boolean) => { const q = s.get([r.tab, r.klucz]); q.onsuccess = () => { const l = q.result as Rekord | undefined; if (tylkoTen ? l?.zmieniono === r.zmieniono : !l || l.zmieniono < r.zmieniono) s.put({ ...r, wyslane: true }); }; };
    for (const r of wyslane) wstaw(r, true); for (const r of rek) wstaw(r, false);
    t.oncomplete = () => ok(); t.onerror = () => zle(t.error);
  });
  if (rek.length) await wczytaj();
}
