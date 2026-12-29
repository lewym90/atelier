import { useEffect, useState } from "preact/hooks";
import { I } from "../grafika/ikony";
import { ja, lacze, zadanie } from "../lib/api";
import { noweId } from "../lib/magazyn";
import { ceny, dataISO, dataSlownie, doZakupow, powiedz, zakupy, type Ceny, type Oferta, type Rodzaj } from "../lib/stan";
import { norm } from "../lib/tekst";
import { Blad, Ekran, Etap, Guzik, idz } from "../ui";
export const zl = (n: number) => n.toLocaleString("pl", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " zł";
export const doCen = (nazwa: string, d: { ean?: string; rodzaj?: string } = {}) => idz("/ceny?q=" + encodeURIComponent(nazwa) + (d.ean ? "&e=" + d.ean : "") + (d.rodzaj ? "&r=" + d.rodzaj : ""));
const klucz = (t: string) => norm(t).slice(0, 110);
const trwajace = new Map<string, Promise<void>>(), etapy = new Map<string, string>();
const ceneo = (n: string) => "https://www.ceneo.pl/;szukaj-" + encodeURIComponent(n.replace(/['’]/g, ""));
const kiedy = (c: Ceny) => { const d = new Date(c.czas), g = d.toLocaleTimeString("pl", { hour: "2-digit", minute: "2-digit" }); return dataISO(d) === dataISO() ? `dziś, ${g}` : `${dataSlownie(dataISO(d))}, ${g}`; };
const poj = (o: Oferta) => (o.pojemnosc ? `${o.pojemnosc.ile.toLocaleString("pl")} ${o.pojemnosc.jedn}` : "");
function Szczegoly({ o, jedn }: { o: Oferta; jedn: boolean }) {
  const s = [jedn ? poj(o) : "", jedn && o.pojemnosc ? `${zl(o.cena / o.pojemnosc.ile)} za 1 ${o.pojemnosc.jedn}` : "", o.dostawa === 0 ? "dostawa gratis" : o.dostawa ? `dostawa ${zl(o.dostawa)}` : "", o.targowisko ? (o.sprzedawca ? `sprzedaje ${o.sprzedawca}` : "sprawdź, kto sprzedaje") : "", !o.znany ? "nie znam tego sklepu, sprawdź opinie" : ""].filter(Boolean);
  return s.length ? <small>{s.join(", ")}</small> : null;
}
export function CenyE({ q, e: ean, r }: { q?: string; e?: string; r?: string }) {
  const [t, setT] = useState(q ?? ""), [etap, setEtap] = useState(""), [blad, setBlad] = useState(""), [akt, setAkt] = useState(klucz(q ?? "")), c = ceny.wez(akt);
  const szukaj = async (co: string, swieze = false) => {
    const k = klucz(co); if (k.length < 3) { setBlad("Wpisz markę i nazwę, na przykład „Maybelline Sky High”."); return; }
    setBlad(""); setAkt(k); setEtap(etapy.get(k) || "Zaczynam"); const kod = klucz(q ?? "") === k ? ean : ceny.wez(k)?.ean;
    try {
      let p = trwajace.get(k);
      if (!p) { p = zadanie<Ceny>("ceny", { nazwa: co, ean: kod, swieze }, (x) => { etapy.set(k, x); setEtap(x); }).then(async (w) => { const s = ceny.wez(k), naj = w.oferty.find((o) => !o.podejrzana); await ceny.zapisz(k, { ...w, szukano: co, ean: kod, dodano: Date.now(), pilnuj: s?.pilnuj && !!naj, prog: s?.pilnuj ? naj?.cena : undefined }); }).finally(() => { trwajace.delete(k); etapy.delete(k); }); trwajace.set(k, p); }
      await p;
    } catch (x) { setBlad((x as Error).message); } finally { setEtap(""); }
  };
  // stara cena moze byc juz nieprawdziwa, wiec po szesciu godzinach sprawdzam sama
  useEffect(() => { if (q && lacze.value === "ok" && (!c || Date.now() - c.czas > 6 * 36e5)) szukaj(q); }, [lacze.value]);
  const dobre = c?.oferty.filter((o) => !o.podejrzana) ?? [], podejrz = c?.oferty.filter((o) => o.podejrzana) ?? [], naj = dobre[0], max = dobre.at(-1), jedn = new Set(dobre.map(poj).filter(Boolean)).size > 1, naLiscie = c && zakupy.lista.find((z) => !z.kupione && klucz(z.nazwa) === akt), wpisane = !!naLiscie && naLiscie.cena === naj?.cena && naLiscie.sklep === naj?.sklep, inne = ceny.lista.filter((x) => x.id !== akt).sort((a, b) => Number(!!b.pilnuj) - Number(!!a.pilnuj) || b.czas - a.czas).slice(0, 20);
  const doListy = async () => { if (!naj || !c) return; const d = { cena: naj.cena, sklep: naj.sklep, link: naj.url }; if (naLiscie) { await zakupy.zmien(naLiscie.id, d); powiedz("Cena wpisana na listę zakupów."); } else { await zakupy.zapisz(noweId(), { nazwa: c.szukano, rodzaj: (r as Rodzaj) ?? "inne", dodano: Date.now(), ...d }); doZakupow(); } };
  const pilnuj = async () => { if (!c || !naj) return; const wl = !c.pilnuj; await ceny.zmien(akt, { pilnuj: wl, prog: wl ? naj.cena : undefined }); if (wl) ja.value?.push ? powiedz("Będę zaglądać codziennie.") : powiedz("Włącz jeszcze powiadomienia, żebym mogła dać Ci znać.", { nazwa: "Włącz", f: () => idz("/ustawienia") }, 9000); };
  return <Ekran tytul="Najlepsza cena" dom="/zakupy"><form class="szukaj duzy" onSubmit={(x) => { x.preventDefault(); (document.activeElement as HTMLElement)?.blur(); szukaj(t.trim()); }}><I n="szukaj" r={22} /><input type="search" value={t} onInput={(x) => setT(x.currentTarget.value)} placeholder="Marka, nazwa i odcień" aria-label="Kosmetyk, którego ceny szukasz" enterkeyhint="search" autocomplete="off" /></form>
    {etap ? <><Etap tekst={etap} /><p class="wstep">Zaglądam do sklepów i odczytuję aktualne ceny. To zwykle trwa około minuty.</p></> : (!c || klucz(t) !== akt) && <Guzik onClick={() => szukaj(t.trim())} wylaczony={t.trim().length < 3}>Sprawdź ceny</Guzik>}{blad && <Blad tekst={blad} ponow={() => szukaj(t.trim())} />}
    {c && !etap && <section class="blok"><h2>{c.szukano}</h2>
      {naj ? <><div class="najcena"><strong>{naj.od && "od "}{zl(naj.cena)}</strong><b>{naj.sklep}</b><p>{naj.nazwa}</p><Szczegoly o={naj} jedn={jedn} />{max && max.cena - naj.cena >= 1 && <p class="taniej">O {zl(max.cena - naj.cena)} taniej niż w sklepie {max.sklep}</p>}</div>
        <a class="guzik glowny" href={naj.url} target="_blank" rel="noopener noreferrer">Otwórz {naj.porownywarka ? "porównanie" : "w sklepie"}</a>{!wpisane && <Guzik rodzaj="drugi" n="zakupy" onClick={doListy}>{naLiscie ? "Wpisz tę cenę na listę" : "Dodaj do zakupów z tą ceną"}</Guzik>}
        <button class={"przelacznik " + (c.pilnuj ? "wl" : "")} role="switch" aria-checked={!!c.pilnuj} onClick={pilnuj}><i />Daj znać, gdy stanieje</button>
        {dobre.length > 1 && <div class="lista">{dobre.slice(1).map((o) => <a class="wiersz oferta" href={o.url} target="_blank" rel="noopener noreferrer"><span><b>{o.sklep}</b>{norm(o.nazwa) !== norm(naj.nazwa) && <small>{o.nazwa}</small>}<Szczegoly o={o} jedn={jedn} /></span><em>{o.od && "od "}{zl(o.cena)}</em></a>)}</div>}
        {podejrz.length > 0 && <div class="uwaga"><b>Podejrzanie tanio</b>{podejrz.map((o) => <p>{o.sklep}: {zl(o.cena)}. To mniej niż połowa zwykłej ceny. Może to być próbka albo podróbka.</p>)}</div>}</>
        : <p class="wstep">Nie udało mi się odczytać żadnej pewnej ceny. {c.bez_ceny.length ? "Zajrzyj do sklepów poniżej." : "Dopisz markę albo sprawdź pisownię."}</p>}
      <p class="meta">Stan na {kiedy(c)}. {naj ? `Ceny odczytałam prosto ze stron sklepów${dobre.some((o) => o.dostawa != null) ? "" : ", bez dostawy"}. Odcień sprawdź jeszcze przed zakupem.` : ""}</p>{Date.now() - c.czas > 18e5 && <button class="tekstowy" onClick={() => szukaj(c.szukano, true)}>Sprawdź jeszcze raz</button>}
      <h3>Zajrzyj też tutaj</h3><div class="akcje">{c.bez_ceny.map((x) => <a class="tekstowy" href={x.url} target="_blank" rel="noopener noreferrer">{x.sklep}</a>)}{!c.oferty.some((o) => o.porownywarka) && !c.bez_ceny.some((x) => x.sklep === "Ceneo") && <a class="tekstowy" href={ceneo(c.szukano)} target="_blank" rel="noopener noreferrer">Ceneo</a>}</div></section>}
    {!etap && inne.length > 0 && <section class="blok"><h2>Ostatnio sprawdzane</h2><div class="lista">{inne.map((x) => { const n = x.oferty.find((o) => !o.podejrzana); return <button class="wiersz" onClick={() => { setAkt(x.id); setT(x.szukano); setBlad(""); scrollTo({ top: 0, behavior: "smooth" }); }}><span><b>{x.szukano}</b><small>{n ? `${zl(n.cena)}, ${n.sklep}` : "bez pewnej ceny"}{x.pilnuj ? ", pilnuję ceny" : ""}</small></span><I n="dalej" r={18} /></button>; })}</div></section>}
  </Ekran>;
}
