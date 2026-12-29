import { useEffect, useState } from "preact/hooks";
import { LOOKI } from "../dane/looki";
import { kopia, type LookConfig, type ProductName } from "../engine/look";
import { TRENDY, TRENDY_DATA, type Trend } from "../dane/tresci";
import { Smuga, type Finisz } from "../grafika/smuga";
import { api, lacze, zadanie } from "../lib/api";
import { lokalne } from "../lib/magazyn";
import { czas, dataSlownie, doLustra, powiedz } from "../lib/stan";
import { Arkusz, Blad, Ekran, Etap, Guzik, idz, Wybor, Zrodla } from "../ui";
import { nowaRolka } from "./Rolki";
const FT: Record<string, Finisz> = { oczy: "puder", policzki: "puder", cera: "satin", usta: "satin", brwi: "puder", calosc: "satin" }, ST: Record<string, string> = { nowy: "jest świeży", rosnie: "rośnie", trwa: "trzyma się", opada: "słabnie" };
/** Trend z sieci nie ma gotowego makijazu, wiec skladamy go z czesci twarzy i koloru podanego w zrodlach. */
function zTrendu(t: Trend): { nazwa: string; look: LookConfig } | null {
  const k = t.kolor?.toUpperCase(); if (!k) return null; const l = kopia(LOOKI[0].look), ust = (n: ProductName, i: number) => { l[n] = { ...l[n], color: k, intensity: i }; };
  if (t.czesc === "usta") ust("lipstick", 0.8); else if (t.czesc === "oczy") ust(/kresk|liner/i.test(t.nazwa + t.opis) ? "eyeliner" : "eyeshadow", 0.75); else if (t.czesc === "policzki") ust("blush", 0.55); else if (t.czesc === "brwi") ust("brows", 0.6); else return null;
  return { nazwa: t.nazwa, look: l };
}
export function TrendWiersz({ t }: { t: Trend }) {
  const [o, setO] = useState(false), g = LOOKI.find((x) => x.id === (t.look ?? TRENDY.find((x) => x.nazwa === t.nazwa)?.look)), l = g ?? zTrendu(t);
  return <><button class="trend" onClick={() => setO(true)}><Smuga kolor={t.kolor || "#C79AA2"} finisz={/perł|mro|blask|połysk/i.test(t.nazwa + t.opis) ? "blask" : FT[t.czesc] || "satin"} nasiono={t.nazwa} w={136} h={82} /><span><b>{t.nazwa}</b><small>{t.opis}</small></span></button>
    <Arkusz otwarty={o} zamknij={() => setO(false)} tytul={t.nazwa}><Smuga kolor={t.kolor || "#C79AA2"} finisz={FT[t.czesc] || "satin"} nasiono={t.nazwa} w={320} h={120} klasa="duza" /><p class="duzy">{t.opis}</p><h3>Jak to zrobić</h3><p>{t.jak}</p>{t.stan && <p class="meta">Ten trend {ST[t.stan] || "trzyma się"}.</p>}{l && <Guzik n="lustro" onClick={() => { doLustra.value = { look: l.look, nazwa: l.nazwa }; idz("/lustro"); }}>Przymierz</Guzik>}<h3>Kto o tym pisze</h3><Zrodla lista={t.zrodla} /></Arkusz></>;
}
export function Trendy() {
  const [d, setD] = useState<{ lista: Trend[]; filmy: any[]; data: string }>({ lista: TRENDY, filmy: [], data: TRENDY_DATA }), [cz, setCz] = useState<string>("wszystko"), [etap, setEtap] = useState(""), [blad, setBlad] = useState("");
  const przyjmij = (x: any) => { if (x?.lista?.length >= 3) { setD(x); lokalne.zapisz("trendy", x); } };
  useEffect(() => { lokalne.czytaj<any>("trendy").then((x) => x?.lista?.length >= 3 && setD(x)); if (lacze.value === "ok") api("/trendy").then(przyjmij).catch(() => {}); }, [lacze.value]);
  const odswiez = async () => { setBlad(""); setEtap("Zaczynam"); try { const n = await zadanie<any>("trendy", {}, setEtap); if (n.lista.length < 3) powiedz("Znalazłam za mało potwierdzonych trendów, więc zostawiam poprzednie."); else przyjmij(n); } catch (e) { setBlad((e as Error).message); } finally { setEtap(""); } };
  const czesci = [["wszystko", "Wszystko"], ["oczy", "Oczy"], ["usta", "Usta"], ["policzki", "Policzki"], ["cera", "Cera"], ["brwi", "Brwi"]] as const, l = d.lista.filter((t) => cz === "wszystko" || t.czesc === cz || t.czesc === "calosc");
  return <Ekran tytul="Trendy"><p class="wstep">Pokazuję tylko to, o czym piszą co najmniej dwa niezależne źródła. Stan na {dataSlownie(d.data)}.</p><Wybor etykieta="Część twarzy" opcje={czesci} wartosc={cz as any} zmien={(v) => setCz(v)} />
    <div class="trendy-l">{l.map((t) => <TrendWiersz key={t.nazwa} t={t} />)}</div>{!l.length && <p class="wstep">W tej części nic się teraz nie wyróżnia.</p>}
    {d.filmy.length > 0 && <section class="blok"><h2>Popularne na YouTube</h2><div class="lista">{d.filmy.slice(0, 10).map((f) => <button class="wiersz" onClick={async () => idz("/rolki/" + (await nowaRolka(f.url, f.tytul)))}><span><b>{f.tytul}</b><small>{f.autor ? f.autor + ", " : ""}{Intl.NumberFormat("pl", { notation: "compact" }).format(f.wyswietlenia)} wyświetleń{f.czas ? ", " + czas(f.czas) : ""}</small></span><span class="maly-guzik">Prześwietl</span></button>)}</div></section>}
    {etap ? <Etap tekst={etap} /> : blad ? <Blad tekst={blad} ponow={odswiez} /> : lacze.value === "ok" && <Guzik rodzaj="drugi" n="obrot" onClick={odswiez}>Sprawdź najnowsze</Guzik>}</Ekran>;
}
