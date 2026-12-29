import { signal } from "@preact/signals";
import { lokalne, naZmiane, niewyslane, przyjmij, type Rekord } from "./magazyn";
import { ust } from "./stan";
const DOMYSLNY = "https://188-68-247-201.sslip.io/atelier-api";
export const adres = () => localStorage.getItem("atelier-api") || DOMYSLNY;
export interface Ja { imie: string; wersja: string; ai: boolean; vapid: string; push: boolean; wydane: number; limit: number }
export const ja = signal<Ja | null>(null);
/** brak = nie polaczono haslem, offline = haslo jest, serwer nie odpowiada */
export const lacze = signal<"brak" | "laczy" | "ok" | "offline">("brak");
export class BladApi extends Error { constructor(t: string, readonly kod: number) { super(t); } }
let token = "";
export async function api<T = any>(p: string, o: { json?: unknown; metoda?: string; naglowki?: Record<string, string>; czas?: number } = {}): Promise<T> {
  let r: Response;
  try { r = await fetch(adres() + p, { method: o.metoda ?? (o.json !== undefined ? "POST" : "GET"), headers: { ...(token ? { Authorization: "Bearer " + token } : {}), ...(o.json !== undefined ? { "Content-Type": "application/json" } : {}), ...o.naglowki }, body: o.json !== undefined ? JSON.stringify(o.json) : undefined, signal: AbortSignal.timeout(o.czas ?? 25000) }); }
  catch { if (token) lacze.value = "offline"; throw new BladApi(navigator.onLine ? "Serwer nie odpowiada. Spróbuj za chwilę." : "Nie masz teraz internetu.", 0); }
  const d = await r.json().catch(() => null);
  if (r.status === 401 && token && p !== "/polacz") { token = ""; await lokalne.usun("token"); lacze.value = "brak"; ja.value = null; }
  if (!r.ok) throw new BladApi(d?.blad ?? "Serwer zwrócił błąd.", r.status);
  if (token) lacze.value = "ok"; return d as T;
}
export async function start() {
  token = (await lokalne.czytaj<string>("token")) ?? ""; if (!token) return;
  lacze.value = "laczy"; try { ja.value = await api<Ja>("/ja"); if (ja.value.imie && !ust.value.imie) ust.value = { ...ust.value, imie: ja.value.imie }; synchro(); } catch { /* stan juz ustawiony */ }
}
export async function polacz(haslo: string) {
  const n = /iPhone/.test(navigator.userAgent) ? "iPhone" : /iPad/.test(navigator.userAgent) ? "iPad" : /Android/.test(navigator.userAgent) ? "Android" : "Komputer";
  const d = await api<{ token: string; imie: string }>("/polacz", { json: { haslo, nazwa: n } });
  token = d.token; await lokalne.zapisz("token", token); await lokalne.zapisz("nr", 0); await start(); return d.imie;
}
export async function rozlacz() { token = ""; await lokalne.usun("token"); ja.value = null; lacze.value = "brak"; }
let trwa = false, znowu = false, zegar = 0;
export async function synchro() {
  if (!token) return; if (trwa) { znowu = true; return; } trwa = true;
  try {
    const moje = await niewyslane(), od = (await lokalne.czytaj<number>("nr")) ?? 0;
    const d = await api<{ nr: number; rekordy: Rekord[] }>("/synchro", { json: { od, rekordy: moje.map(({ wyslane: _, ...r }) => r) } });
    await przyjmij(d.rekordy, moje); await lokalne.zapisz("nr", d.nr);
  } catch { /* nastepnym razem */ } finally { trwa = false; if (znowu) { znowu = false; synchro(); } }
}
naZmiane(() => { clearTimeout(zegar); zegar = window.setTimeout(synchro, 1500); });
addEventListener("online", () => start()); document.addEventListener("visibilitychange", () => { if (!document.hidden && token) start(); });
const spij = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function dopilnuj<T>(id: string, naEtap?: (e: string) => void): Promise<T> {
  let bledy = 0;
  for (;;) {
    try {
      const z = await api<{ stan: string; etap: string; wynik: T; blad: string }>("/zadania/" + id); bledy = 0;
      if (z.stan === "gotowe") return z.wynik; if (z.stan === "blad") throw new BladApi(z.blad, 422); naEtap?.(z.etap);
    } catch (e) { if (e instanceof BladApi && e.kod === 0 && ++bledy < 20) { await spij(3000); continue; } throw e; }
    await spij(1400);
  }
}
export async function zlec(typ: string, dane: unknown) {
  if (!token) throw new BladApi("Najpierw połącz aplikację hasłem w Ustawieniach.", 401);
  return (await api<{ id: string }>("/zadania", { json: { typ, dane }, czas: 60000 })).id;
}
export const zadanie = async <T,>(typ: string, dane: unknown, naEtap?: (e: string) => void) => dopilnuj<T>(await zlec(typ, dane), naEtap);
export async function wlaczPush(): Promise<void> {
  const zainst = matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone;
  if (!("PushManager" in window) || !("Notification" in window)) throw new BladApi(zainst ? "Ten telefon nie obsługuje powiadomień." : "Najpierw dodaj Atelier do ekranu początkowego.", 0);
  if ((await Notification.requestPermission()) !== "granted") throw new BladApi("Powiadomienia są zablokowane w ustawieniach telefonu.", 0);
  const reg = await navigator.serviceWorker.ready, k = ja.value!.vapid, b = atob(k.replace(/-/g, "+").replace(/_/g, "/"));
  const s = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(b, (c) => c.charCodeAt(0)) }));
  await api("/push", { json: { subskrypcja: s.toJSON() } }); ja.value = { ...ja.value!, push: true };
}
