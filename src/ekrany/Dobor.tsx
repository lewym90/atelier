import { useEffect, useState } from "preact/hooks";
import type { LookConfig, ProductName } from "../engine/look";
import { I } from "../grafika/ikony";
import { lacze } from "../lib/api";
import { noweId } from "../lib/magazyn";
import { dobierz, ELEMENT, katalog, kluczSp, nazwaKoloru, pelnaNazwa, podpis, pytam, sprawdzSprzedaz, sprzedaz, uzyte, wczytajKatalog, zgodnosc, type Dobrany } from "../lib/odcienie";
import { dataSlownie, doZakupow, odmiana, zakupy, type Rodzaj } from "../lib/stan";
import { Arkusz, Blad, Etap, Guzik } from "../ui";
import { doCen, zl } from "./Ceny";
import { blyszczy, Probka } from "./Kreator";
interface Wybrany { nazwa: string; rodzaj: Rodzaj; cena: number | null; sklep?: string; link?: string }
/** Po trzy prawdziwe kosmetyki w odcieniu kazdego elementu makijazu, do wyboru i na liste zakupow. */
export function Dobor({ look, nazwa, ma, inne }: { look: LookConfig; nazwa: string; ma: Set<ProductName>; inne: { n: string; r: Rodzaj }[] }) {
  const [strona, setStrona] = useState<Partial<Record<ProductName, number>>>({}), [wyb, setWyb] = useState<Record<string, Wybrany>>({}), [blad, setBlad] = useState(false), [szcz, setSzcz] = useState<{ x: Dobrany; k: ProductName } | null>(null);
  const wczytaj = () => { setBlad(false); wczytajKatalog().catch(() => setBlad(true)); }; useEffect(wczytaj, []);
  const el = uzyte(look).filter((k) => !ma.has(k)), sp = sprzedaz.value, cena = (x: Dobrany) => sp[kluczSp(x)]?.c ?? x.cena;
  const grupy = !katalog.value ? [] : el.map((k) => { const l = dobierz(katalog.value!.lista, k, look[k].color, look[k].finish, 15, (x) => sp[kluczSp(x)]?.s === "brak"), ile = Math.max(1, Math.ceil(l.filter((x, i) => i < 3 || x.d <= 4.6).length / 3)), s = (strona[k] ?? 0) % ile; return { k, l: l.slice(s * 3, s * 3 + 3), zapas: l.slice(s * 3 + 3, s * 3 + 4), ile, s }; });
  const widoczne = grupy.flatMap((g) => [...g.l, ...g.zapas]), slad = widoczne.map(kluczSp).join();
  useEffect(() => { if (lacze.value === "ok" && widoczne.length) sprawdzSprzedaz(widoczne); }, [slad, lacze.value]);
  const naLiscie = (n: string) => zakupy.lista.some((z) => !z.kupione && z.nazwa === n), zmien = (w: Wybrany) => setWyb((s) => { const n = { ...s }; if (n[w.nazwa]) delete n[w.nazwa]; else n[w.nazwa] = w; return n; });
  const zProduktu = (x: Dobrany): Wybrany => ({ nazwa: pelnaNazwa(x), rodzaj: x.rodzaj, cena: cena(x), sklep: x.sklep, link: x.url }), l = Object.values(wyb), suma = l.reduce((a, x) => a + (x.cena ?? 0), 0), bezCeny = l.filter((x) => !x.cena).length;
  const dopisz = (x: Wybrany) => zakupy.zapisz(noweId(), { nazwa: x.nazwa, rodzaj: x.rodzaj, powod: "do makijażu: " + nazwa, ...(x.cena ? { cena: x.cena, sklep: x.sklep } : {}), ...(x.link ? { link: x.link } : {}), dodano: Date.now() }), dodaj = () => { l.forEach(dopisz); setWyb({}); doZakupow(); };
  // o innym wykonczeniu mowie tylko wtedy, gdy marka sama ma je w nazwie
  const inneWyk = (x: Dobrany, k: ProductName) => k !== "lipstick" || !x.wyk || x.wyk === "satin" || x.wyk === look[k].finish ? "" : x.wyk === "matte" ? "Wykończenie matowe" : "Wykończenie z połyskiem";
  const Znak = ({ w }: { w: Wybrany }) => naLiscie(w.nazwa) ? <span class="ptaszek na-liscie" role="img" aria-label="Na liście zakupów"><I n="ok" r={16} /></span> : <button class="ptaszek" role="checkbox" aria-checked={!!wyb[w.nazwa]} aria-label={"Wybierz: " + w.nazwa} onClick={() => zmien(w)}><I n="ok" r={16} /></button>;
  if (!el.length && !inne.length) return null; const pokaz = inne.filter((x) => !naLiscie(x.n));
  return <section class="blok dobor" id="kosmetyki">{el.length > 0 && <><h2>Kosmetyki w tych odcieniach</h2>{!katalog.value && !blad && <Etap tekst="Szukam odcieni" />}{blad && <Blad tekst="Nie udało się wczytać kosmetyków." ponow={wczytaj} />}</>}
    {grupy.map(({ k, l, ile, s }) => <div class="dob"><header><Probka kolor={look[k].color} blask={blyszczy(k, look[k].finish)} /><h3>{ELEMENT[k]}</h3><span>{nazwaKoloru(k, look[k].color)}</span></header>
      <ul>{l.map((x) => { const w = zProduktu(x); return <li><button class="dob-w" onClick={() => setSzcz({ x, k })}><Probka kolor={x.kolor} blask={blyszczy(k, x.wyk ?? undefined)} /><span><b>{x.marka} {x.linia}</b><small>{podpis(x.odcien)}</small>{x.d > 1.6 && <small>{zgodnosc(x.d)}</small>}{inneWyk(x, k) && <small>{inneWyk(x, k)}</small>}{naLiscie(w.nazwa) && <small class="juz">Na liście zakupów</small>}</span><em>{w.cena ? zl(w.cena) : <i>bez ceny</i>}<small>{x.sklep}</small></em></button><Znak w={w} /></li>; })}</ul>
      {ile > 1 && <button class="tekstowy" onClick={() => setStrona({ ...strona, [k]: s + 1 })}>{s + 1 < ile ? "Pokaż inne" : "Wróć do najbliższych"}</button>}</div>)}
    {inne.length > 0 && pokaz.length > 0 && <div class="dob"><header><h3>{el.length ? "Przyda się też" : "Co się przyda"}</h3></header><ul>{pokaz.map((x) => <li><button class="dob-w" onClick={() => zmien({ nazwa: x.n, rodzaj: x.r, cena: null })}><span><b>{x.n}</b></span></button><Znak w={{ nazwa: x.n, rodzaj: x.r, cena: null }} /></li>)}</ul></div>}
    {katalog.value && el.length > 0 && <p class="drobne" role="status">{pytam.value > 0 ? "Sprawdzam, czy wszystko jest jeszcze w sprzedaży." : `Kolory i ceny pochodzą z Rossmanna oraz stron marek, stan na ${dataSlownie(katalog.value.data)}. Na skórze i ustach odcień może wyglądać trochę inaczej.`}</p>}
    {l.length > 0 && <div class="dob-suma"><p><b>{suma ? zl(suma) : `Wybrane: ${l.length}`}</b>{suma > 0 && <small>{bezCeny ? `bez ${bezCeny} z ${l.length}, których ceny nie znam` : `wybrane: ${l.length}`}</small>}</p><Guzik n="zakupy" onClick={dodaj}>Dodaj do zakupów</Guzik></div>}
    <Arkusz otwarty={!!szcz} zamknij={() => setSzcz(null)} tytul={szcz ? `${szcz.x.marka} ${szcz.x.linia}` : ""}>{szcz && (() => { const { x, k } = szcz, w = zProduktu(x); return <><div class="porownanie"><span style={{ backgroundColor: look[k].color }} /><span style={{ backgroundColor: x.kolor }} /><small>Twój makijaż</small><small>Ten kosmetyk</small></div><dl class="fakty"><dt>Odcień</dt><dd>{x.odcien}</dd><dt>Zgodność</dt><dd>{zgodnosc(x.d)}</dd>{inneWyk(x, k) && <><dt>Uwaga</dt><dd>{inneWyk(x, k)}</dd></>}{x.opinie > 0 && <><dt>Ocena</dt><dd>{x.ocena.toLocaleString("pl")} na 5, {x.opinie} {odmiana(x.opinie, "opinia", "opinie", "opinii")}</dd></>}{w.cena && <><dt>Cena</dt><dd>{zl(w.cena)}, {x.sklep}</dd></>}</dl>
      {naLiscie(w.nazwa) ? <p class="juz"><I n="ok" r={18} />Na liście zakupów</p> : <Guzik n="zakupy" onClick={() => { dopisz(w); setWyb((s) => { const n = { ...s }; delete n[w.nazwa]; return n; }); setSzcz(null); doZakupow(); }}>Dodaj do zakupów</Guzik>}<Guzik rodzaj="drugi" n="szukaj" onClick={() => { setSzcz(null); doCen(w.nazwa, { ean: x.ean || undefined, rodzaj: x.rodzaj }); }}>Znajdź najlepszą cenę</Guzik><a class="tekstowy" href={x.url} target="_blank" rel="noopener noreferrer">{x.sklep === "Rossmann" ? "Zobacz w Rossmannie" : "Zobacz na stronie marki"}</a></>; })()}</Arkusz></section>;
}
