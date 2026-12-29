import { useEffect, useRef, useState } from "preact/hooks";
import { LOOKI } from "../dane/looki";
import { LEKCJE, PLAN, TRENDY, TRENDY_DATA, type Trend } from "../dane/tresci";
import { I } from "../grafika/ikony";
import { Lakier } from "../grafika/lakier";
import { PodgladLooku, twarz } from "../grafika/podglad";
import { api, lacze } from "../lib/api";
import { lokalne } from "../lib/magazyn";
import { dzien, doLustra, ileDni, koniecPao, nauka, odmiana, pelna, plan, produkty, rolki, ust } from "../lib/stan";
import { idz } from "../ui";
import { DodajRolke } from "./Rolki";
import { TrendWiersz } from "./Trendy";
import { ustawPrzypomnienia } from "./WielkiDzien";
const dniRoku = () => Math.floor(Date.now() / 864e5);
export function Dzis() {
  const d = dzien(), ile = d.wesele ? ileDni(d.wesele) : null, ls = LOOKI[dniRoku() % LOOKI.length], [trendy, setTrendy] = useState<Trend[]>(TRENDY), [dataT, setDataT] = useState(TRENDY_DATA), [arkusz, setArkusz] = useState(false), [list, setList] = useState(false), trzym = useRef(0);
  useEffect(() => { (async () => { const m = await lokalne.czytaj<any>("trendy"); if (m?.lista?.length) { setTrendy(m.lista); setDataT(m.data); } if (lacze.value === "ok") { const [t, l] = await Promise.all([api("/trendy").catch(() => null), api("/listy").catch(() => null)]); if (t?.lista?.length >= 3) { setTrendy(t.lista); setDataT(t.data); lokalne.zapisz("trendy", t); } setList(!!l?.listy.some((x: any) => !x.zamkniety && !x.przeczytany)); } })(); }, [lacze.value]);
  const nast = d.wesele && ile! >= 0 ? PLAN.find((p) => !plan.wez(p.id)?.zrobione) : null, konczy = produkty.lista.map((p) => ({ p, k: koniecPao(p) })).filter((x) => x.k && ileDni(x.k) <= 21).sort((a, b) => a.k!.localeCompare(b.k!))[0], lekcja = LEKCJE.find((l) => !nauka.wez(l.id)?.zrobione), swieze = rolki.lista.filter((r) => r.stan === "gotowe" && !r.wyprobowane).sort((a, b) => b.dodano - a.dodano)[0], osob = trendy.slice((dniRoku() * 3) % Math.max(1, trendy.length - 2)).slice(0, 3);
  useEffect(() => { ustawPrzypomnienia(); }, [lacze.value]);
  const kulisy = { onPointerDown: () => { trzym.current = window.setTimeout(() => idz("/kulisy"), 1200); }, onPointerUp: () => clearTimeout(trzym.current), onPointerLeave: () => clearTimeout(trzym.current), onContextMenu: (e: Event) => e.preventDefault() };
  return <main class="dzis">
    <section class="hero"><Lakier kolor={ls.look.lipstick.color === "#B0121F" ? "#8E0F22" : "#7A1130"} />
      <div class="hero-g"><button class="hero-imie" {...kulisy} aria-label="Atelier">{ust.value.imie || "Atelier"}</button><button class="kolko szklane" onClick={() => idz("/ustawienia")} aria-label="Ustawienia"><I n="ust" /></button></div>
      {ile !== null && ile >= 0 ? <button class="odliczanie" onClick={() => idz("/wielki-dzien")}><strong>{ile === 0 ? "Dziś" : ile}</strong><span>{ile === 0 ? "To Twój wieczór. Plan godzina po godzinie czeka." : `${odmiana(ile, "dzień", "dni", "dni")} do wesela`}</span></button> : <button class="odliczanie bez" onClick={() => idz("/wielki-dzien")}><strong>{ile === null ? "Kiedy wesele?" : "Po weselu"}</strong><span>{ile === null ? "Ustaw datę, a ułożę Ci plan przygotowań." : "Ustaw datę następnego wyjścia."}</span></button>}
      <button class="wklej" onClick={() => setArkusz(true)}><I n="link" r={22} /><span>Prześwietl rolkę</span></button>
    </section>
    {list && <button class="list-czeka" onClick={() => idz("/listy")}><I n="list" /><span><b>Czeka na Ciebie list</b>Otwórz, kiedy będziesz mieć chwilę.</span><I n="dalej" r={18} /></button>}
    <section class="blok"><nav class="siatka">{([["/sledztwo", "szukaj", "Znajdź zamiennik"], ["/nauka", "nauka", "Nauka"], ["/makijaze", "gwiazda", "Makijaże"], ["/rozmowa", "rozmowa", "Zapytaj"], ["/zakupy", "zakupy", "Zakupy"], ["/listy", "list", "Listy"]] as const).map(([h, i, n]) => <button onClick={() => idz(h)}><I n={i} r={26} />{n}</button>)}</nav></section>
    <section class="blok look-dnia"><button onClick={() => idz("/makijaz/" + ls.id)}><PodgladLooku look={ls.look} proporcja={0.86} px={760} /><div class="ld-opis"><h2>{ls.nazwa}</h2><p>{ls.opis}</p><span class="meta">{ls.minuty} minut, {ls.okazja}</span></div></button>{twarz.value && !twarz.value.moja && <button class="tekstowy" onClick={() => { doLustra.value = { look: ls.look, nazwa: ls.nazwa }; idz("/lustro"); }}>Pokaż go na mojej twarzy</button>}</section>
    {(nast || konczy || swieze || lekcja) && <section class="blok"><h2>Na dziś</h2><div class="lista">
      {nast && <button class="wiersz" onClick={() => idz("/wielki-dzien")}><I n="wielki" /><span><b>{nast.tekst}</b><small>{nast.szczegol}</small></span><I n="dalej" r={18} /></button>}
      {konczy && <button class="wiersz" onClick={() => idz("/kosmetyki/" + konczy.p.id)}><I n="dzwonek" /><span><b>{pelna(konczy.p)}</b><small>{ileDni(konczy.k!) < 0 ? "Termin po otwarciu już minął" : ileDni(konczy.k!) === 0 ? "Termin po otwarciu mija dziś" : `Termin po otwarciu mija za ${ileDni(konczy.k!)} ${odmiana(ileDni(konczy.k!), "dzień", "dni", "dni")}`}</small></span><I n="dalej" r={18} /></button>}
      {swieze && <button class="wiersz" onClick={() => idz("/rolki/" + swieze.id)}><I n="rolki" /><span><b>{swieze.tytul}</b><small>Rolka czeka na wypróbowanie</small></span><I n="dalej" r={18} /></button>}
      {lekcja && <button class="wiersz" onClick={() => idz("/nauka/" + lekcja.id)}><I n="nauka" /><span><b>{lekcja.nazwa}</b><small>Lekcja, {lekcja.minuty} {odmiana(lekcja.minuty, "minuta", "minuty", "minut")}</small></span><I n="dalej" r={18} /></button>}</div></section>}
    <section class="blok"><div class="blok-g"><h2>Co się teraz nosi</h2><button class="tekstowy" onClick={() => idz("/trendy")}>Wszystkie</button></div><div class="trendy-l">{osob.map((t) => <TrendWiersz t={t} />)}</div></section>
    <DodajRolke otwarty={arkusz} zamknij={() => setArkusz(false)} />
  </main>;
}
