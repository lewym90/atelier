import { useEffect, useState } from "preact/hooks";
import { SLEDZTWA } from "../dane/tresci";
import { I } from "../grafika/ikony";
import { lacze, zadanie } from "../lib/api";
import { noweId } from "../lib/magazyn";
import { dataSlownie, odmiana, pelna, powiedz, RODZAJE, sledztwa, zakupy, type Kandydat, type Rodzaj, type Sledztwo, doZakupow, produkty } from "../lib/stan";
import { norm } from "../lib/tekst";
import { Blad, Ekran, Etap, Guzik, idz, SmugaProduktu, Zrodla } from "../ui";
export const WER = { potwierdzony: ["Potwierdzony", "Co najmniej trzy niezależne osoby porównały oba produkty na sobie."], obiecujacy: ["Obiecujący", "Wygląda dobrze, ale testów jest jeszcze za mało."], popularny: ["Tylko popularny", "Ktoś go poleca, ale nikt nie pokazał testu."], odradzany: ["Odradzany", "Testy pokazują wyraźną różnicę."] } as const;
const uruchomione = new Map<string, Promise<string>>(), et = new Map<string, string>();
function KandydatW({ k, do: co }: { k: Kandydat; do: string }) {
  const [o, setO] = useState(false), nk = norm(pelna(k)), mam = produkty.lista.some((p) => { const a = norm(pelna({ nazwa: p.nazwa, marka: p.marka })); return a === nk || (a.length > 8 && nk.includes(a)) || (nk.length > 8 && a.includes(nk)); }), testy = k.testy_za + k.testy_przeciw;
  return <article class={"kandydat " + k.werdykt}><div class="kand-g"><SmugaProduktu p={k as any} w={124} h={78} /><div><h3>{pelna(k)}</h3>{mam && <em class="mam">Już masz</em>}<p class="werd"><b>{WER[k.werdykt][0]}.</b> {k.werdykt === "odradzany" && testy === 1 ? "Jedyny znaleziony test pokazuje różnicę." : WER[k.werdykt][1]}</p></div></div>
    {(k.zgodne.length > 0 || k.rozne.length > 0) && <dl class="roznice">{k.zgodne.length > 0 && <><dt>Zgadza się</dt><dd>{k.zgodne.join(", ")}</dd></>}{k.rozne.length > 0 && <><dt>Różni się</dt><dd>{k.rozne.join(", ")}</dd></>}</dl>}
    <p class="meta">{testy ? `${testy} ${odmiana(testy, "test", "testy", "testów")} na sobie` : "Bez testów na sobie"}, {k.glosy} {odmiana(k.glosy, "niezależny głos", "niezależne głosy", "niezależnych głosów")}{k.reklamy ? `, ${k.reklamy} ${odmiana(k.reklamy, "reklama", "reklamy", "reklam")}` : ""}</p>
    <div class="akcje"><button class="tekstowy" aria-expanded={o} onClick={() => setO(!o)}>{o ? "Ukryj dowody" : "Pokaż dowody"}</button><a class="tekstowy" href={"https://www.ceneo.pl/;szukaj-" + encodeURIComponent(pelna(k).replace(/['’]/g, ""))} target="_blank" rel="noopener noreferrer">Ceny w Polsce</a>{k.werdykt !== "odradzany" && !zakupy.lista.some((z) => z.nazwa === pelna(k)) && <button class="tekstowy" onClick={() => { zakupy.zapisz(noweId(), { nazwa: pelna(k), rodzaj: k.rodzaj, powod: "zamiennik: " + co, dodano: Date.now() }); doZakupow(); }}>Do zakupów</button>}</div>
    {o && <Zrodla lista={k.dowody.map((d) => ({ url: d.url, domena: d.autor || d.domena, tytul: d.cytat ? `„${d.cytat}”` : d.tytul }))} />}</article>;
}
export function SledztwoE({ q, r }: { q?: string; r?: string }) {
  const [t, setT] = useState(q ?? ""), [etap, setEtap] = useState(""), [blad, setBlad] = useState(""), [akt, setAkt] = useState<string | null>(null), wsz = [...sledztwa.lista, ...SLEDZTWA.map((s, i) => ({ ...s, id: "s" + i }))].sort((a, b) => b.dodano - a.dodano), s = wsz.find((x) => x.id === akt) ?? wsz.find((x) => q && norm(x.szukano) === norm(q));
  const szukaj = async (co: string) => {
    const k = norm(co); if (k.length < 3) { setBlad("Wpisz markę i nazwę, na przykład „NARS Orgasm”."); return; } const jest = sledztwa.lista.find((x) => norm(x.szukano) === k); if (jest) { setAkt(jest.id); return; } setBlad(""); setAkt(null); setEtap(et.get(k) || "Zaczynam");
    try { let p = uruchomione.get(k); if (!p) { p = zadanie<Sledztwo>("sledztwo", { nazwa: co, rodzaj: r && r in RODZAJE ? RODZAJE[r as Rodzaj] : undefined }, (e) => { et.set(k, e); setEtap(e); }).then(async (w) => { const id = noweId(); await sledztwa.zapisz(id, { ...w, szukano: co, dodano: Date.now() }); return id; }).finally(() => { uruchomione.delete(k); et.delete(k); }); uruchomione.set(k, p); } setAkt(await p); } catch (e) { setBlad((e as Error).message); } finally { setEtap(""); }
  };
  useEffect(() => { if (q && !s && lacze.value === "ok") szukaj(q); }, [lacze.value]);
  return <Ekran tytul="Znajdź zamiennik" dom="/kosmetyki"><form class="szukaj duzy" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur(); szukaj(t.trim()); }}><I n="szukaj" r={22} /><input type="search" value={t} onInput={(e) => setT(e.currentTarget.value)} placeholder="Marka i nazwa kosmetyku" aria-label="Kosmetyk, którego zamiennika szukasz" enterkeyhint="search" autocomplete="off" /></form>
    {etap ? <><Etap tekst={etap} /><p class="wstep">Czytam recenzje i sprawdzam cytaty, więc to trwa do kilku minut. Możesz wrócić tu później.</p></> : (!s || norm(t) !== norm(s.szukano)) && <Guzik onClick={() => szukaj(t.trim())} wylaczony={t.trim().length < 3}>Szukaj zamiennika</Guzik>}{blad && <Blad tekst={blad} ponow={() => szukaj(t.trim())} />}
    {s && !etap && <section class="blok"><h2>{s.szukano}</h2>{s.kandydaci.length ? s.kandydaci.map((k) => <KandydatW k={k} do={s.szukano} />) : <p class="wstep">Nie znalazłam zamiennika z wiarygodnym dowodem. Wolę to powiedzieć, niż coś zgadywać.</p>}<p class="meta">Przejrzane źródła: {s.przejrzane}. Stan na {dataSlownie(s.data)}.</p>{!("startowe" in s && s.startowe) && <button class="tekstowy" onClick={() => { const { id, ...k } = s; sledztwa.usun(id); setAkt(null); setT(""); powiedz("Wynik usunięty.", { nazwa: "Cofnij", f: () => sledztwa.zapisz(id, k as Sledztwo) }); }}>Usuń ten wynik</button>}</section>}
    {!etap && wsz.length > (s ? 1 : 0) && <section class="blok"><h2>{s ? "Inne sprawdzone" : "Już sprawdzone"}</h2><div class="lista">{wsz.filter((x) => x.id !== s?.id).slice(0, 20).map((x) => <button class="wiersz" onClick={() => { setAkt(x.id); setT(x.szukano); scrollTo({ top: 0, behavior: "smooth" }); }}><span><b>{x.szukano}</b><small>{x.kandydaci[0] ? `${pelna(x.kandydaci[0])}: ${WER[x.kandydaci[0].werdykt][0].toLowerCase()}` : "bez wiarygodnego zamiennika"}</small></span><I n="dalej" r={18} /></button>)}</div></section>}
  </Ekran>;
}
