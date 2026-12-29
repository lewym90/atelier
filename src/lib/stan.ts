import { effect, signal } from "@preact/signals";
import type { LookConfig } from "../engine/look";
import { Tabela } from "./magazyn";
/** Odhacza punkt planu, gdy rzecz zrobila sie sama. */
export const zalicz = (id: string) => { if (!plan.wez(id)?.zrobione) plan.zapisz(id, { zrobione: true }); };
export const RODZAJE = { podklad: "Podkład", korektor: "Korektor", puder: "Puder", bronzer: "Bronzer", roz: "Róż", rozswietlacz: "Rozświetlacz", cienie: "Cienie", eyeliner: "Eyeliner", kredka: "Kredka do oczu", tusz: "Tusz do rzęs", brwi: "Do brwi", pomadka: "Pomadka", konturowka: "Konturówka", blyszczyk: "Błyszczyk", baza: "Baza", utrwalacz: "Utrwalacz", pielegnacja: "Pielęgnacja", pedzel: "Pędzel i gąbka", inne: "Inne" } as const;
export type Rodzaj = keyof typeof RODZAJE;
export type Wykonczenie = "matte" | "satin" | "gloss";
export interface Produkt { nazwa: string; marka?: string; odcien?: string; rodzaj: Rodzaj; kolor?: string; finisz?: Wykonczenie; ean?: string; sklad?: string[]; pao?: number; otwarto?: string; cena?: number; sklep?: string; ocena?: number; notatka?: string; uzycia?: number; dodano: number; zrodlo?: string; zdjecie?: string }
export interface Kosmetyk { nazwa: string; marka?: string | null; odcien?: string | null; rodzaj: Rodzaj; sekunda?: number | null; pewnosc: "widac" | "slychac" | "opis" | "domysl" }
export interface Obietnica { tekst: string; sekunda?: number | null; wynik?: { ocena: "prawda" | "watpliwe" | "nieprawda" | "brak_danych"; uzasadnienie: string; dowody: Zrodlo[]; data: string } }
export interface Zrodlo { url: string; tytul: string; domena: string }
export interface Rolka { stan: "czeka" | "gotowe" | "blad"; zadanie?: string; blad?: string; url: string | null; tytul: string; streszczenie?: string; trudnosc?: string; kosmetyki: Kosmetyk[]; kroki: { sekunda?: number | null; tekst: string }[]; obietnice: Obietnica[]; reklama?: { stan: "oznaczona" | "mozliwa" | "brak_sladow"; slady: string[] }; filtr?: string; serwis?: string; autor?: string | null; czas?: number | null; plik?: string | null; mini?: string | null; wyprobowane?: boolean; kolekcja?: string; notatka?: string; dodano: number }
export type Werdykt = "potwierdzony" | "obiecujacy" | "popularny" | "odradzany";
export interface Kandydat { nazwa: string; marka?: string | null; rodzaj: Rodzaj; zgodne: string[]; rozne: string[]; werdykt: Werdykt; testy_za: number; testy_przeciw: number; glosy: number; reklamy: number; dowody: (Zrodlo & { autor?: string | null; typ: string; ocena: string; cytat?: string })[] }
export interface Sledztwo { szukano: string; kandydaci: Kandydat[]; przejrzane: number; odrzucone?: number; data: string; dodano: number; startowe?: boolean }
export interface Zakup { nazwa: string; marka?: string; rodzaj: Rodzaj; powod?: string; kupione?: boolean; cena?: number; sklep?: string; link?: string; dodano: number }
export interface Oferta { sklep: string; znany: boolean; targowisko: boolean; porownywarka: boolean; domena: string; url: string; nazwa: string; cena: number; od: boolean; sprzedawca: string | null; dostawa: number | null; pojemnosc: { ile: number; jedn: string } | null; podejrzana: boolean }
/** Klucz rekordu to znormalizowana nazwa. Serwer sam odswieza rekordy z pilnuj: true. */
export interface Ceny { szukano: string; ean?: string; oferty: Oferta[]; bez_ceny: { sklep: string; url: string }[]; przejrzane: number; data: string; czas: number; pilnuj?: boolean; prog?: number; adresy?: string[]; dodano: number }
export interface WlasnyLook { nazwa: string; look: LookConfig; dodano: number; zrodlo?: string; notatka?: string }
export interface Ujecie { sekundy: number; obraz: string; tekst: string; klip?: string; trwa?: number }
export interface Projekt { temat: string; format: string; haki: string[]; hak?: number; ujecia: Ujecie[]; opis?: string; hashtagi?: string[]; okladka?: string; napisy?: { od: number; do: number; tekst: string }[]; termin?: string; stan: "pomysl" | "nagrywanie" | "gotowe" | "opublikowane"; reklama?: string; wyniki?: { wyswietlenia?: number; zapisy?: number; komentarze?: number }; dodano: number }
export interface Proba { kiedy: number; etap: "start" | "4h" | "8h" | "swiatlo"; swiatlo?: "dzien" | "sala" | "flesz"; grupa: string; plik: string; slad?: { usta: number; policzki: number; blyszczenie: number }; notatka?: string }
export interface Umiejetnosc { zrobione?: number; ile: number }
export const produkty = new Tabela<Produkt>("produkty"), rolki = new Tabela<Rolka>("rolki"), sledztwa = new Tabela<Sledztwo>("sledztwa"), zakupy = new Tabela<Zakup>("zakupy"), ceny = new Tabela<Ceny>("ceny"), looki = new Tabela<WlasnyLook>("looki"), projekty = new Tabela<Projekt>("projekty"), proby = new Tabela<Proba>("proby"), nauka = new Tabela<Umiejetnosc>("nauka"), plan = new Tabela<{ zrobione: boolean }>("plan"), wspolne = new Tabela<{ wesele?: string; sukienka?: string; rola?: string; budzet?: number; unikam?: string[] }>("wspolne");
export const dzien = () => wspolne.dane.value.dzien ?? {};
export const ustawDzien = (c: Partial<ReturnType<typeof dzien>>) => wspolne.zapisz("dzien", { ...dzien(), ...c });
/** Ustawienia tylko tego urzadzenia. */
export interface Ust { imie: string; otwarte: boolean; motyw: "auto" | "jasny" | "ciemny" }
export const ust = signal<Ust>({ imie: "", otwarte: false, motyw: "auto", ...JSON.parse(localStorage.getItem("atelier-ust") || "{}") });
effect(() => { localStorage.setItem("atelier-ust", JSON.stringify(ust.value)); const m = ust.value.motyw; document.documentElement.dataset.motyw = m === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "ciemny" : "jasny") : m; });
export const komunikat = signal<{ tekst: string; akcja?: Akcja; druga?: Akcja } | null>(null);
let z = 0; type Akcja = { nazwa: string; f: () => void }; export const powiedz = (tekst: string, akcja?: Akcja, ile = akcja ? 6000 : 3200, druga?: Akcja) => { komunikat.value = { tekst, akcja, druga }; clearTimeout(z); z = window.setTimeout(() => (komunikat.value = null), ile); };
export const doZakupow = () => powiedz("Dodane do zakupów.", { nazwa: "Zobacz", f: () => { location.hash = "/zakupy"; } });
/** Look niesiony miedzy ekranami, np. z rolki do lustra. */
export const doLustra = signal<{ look: LookConfig; nazwa: string } | null>(null);
/** Data w formacie RRRR-MM-DD wedlug czasu w telefonie. */
export const dataISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const ileDni = (iso: string, od = new Date()) => { const [r, m, d] = iso.split("-").map(Number); return Math.round((Date.UTC(r, m - 1, d) - Date.UTC(od.getFullYear(), od.getMonth(), od.getDate())) / 864e5); };
export const odmiana = (n: number, a: string, b: string, c: string) => { const x = Math.abs(n); return x === 1 ? a : x % 10 >= 2 && x % 10 <= 4 && (x % 100 < 12 || x % 100 > 14) ? b : c; };
export const dataSlownie = (iso: string) => { const [r, m, d] = iso.split("-").map(Number); return new Intl.DateTimeFormat("pl", { day: "numeric", month: "long", year: "numeric" }).format(new Date(r, m - 1, d)); };
export const koniecPao = (p: Produkt) => { if (!p.pao || !p.otwarto) return null; const [r, m, d] = p.otwarto.split("-").map(Number); const k = new Date(r, m - 1 + p.pao, 1); k.setDate(Math.min(d, new Date(k.getFullYear(), k.getMonth() + 1, 0).getDate())); return dataISO(k); };
export const czas = (s?: number | null) => (s == null ? "" : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`);
export const pelna = (p: { nazwa: string; marka?: string | null; odcien?: string | null }) => [p.marka && !p.nazwa.toLowerCase().includes(p.marka.toLowerCase()) ? p.marka : "", p.nazwa, p.odcien].filter(Boolean).join(" ");
