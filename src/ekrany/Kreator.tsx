import { useEffect, useRef } from "preact/hooks";
import type { LookConfig, ProductName, Finish, Shape } from "../engine/look";
import { I } from "../grafika/ikony";
import { cera, ELEMENT, KOLEJ, MOC, nazwaKoloru, ODCIENIE, opisCery, podpowiedzi, RODZ } from "../lib/odcienie";
import { produkty } from "../lib/stan";
import { Guzik, Wybor } from "../ui";
const BLASK: ProductName[] = ["shimmer", "highlighter"];
/** Probka koloru. Blyszczace elementy dostaja polysk, zeby nie udawaly matu. */
export const Probka = ({ kolor, blask, klasa = "" }: { kolor: string | null; blask?: boolean; klasa?: string }) => <i class={`probka ${blask ? "blask" : ""} ${kolor ? "" : "bez"} ${klasa}`} style={kolor ? { backgroundColor: kolor } : undefined} />;
export const blyszczy = (k: ProductName, f?: Finish) => BLASK.includes(k) || (k === "lipstick" && f === "gloss");
const PARTIE: [string, ProductName[]][] = [["Usta", ["lipstick", "lipliner"]], ["Oczy", ["eyeshadow", "corner", "shimmer", "eyeliner", "lashes", "brows"]], ["Twarz", ["base", "blush", "contour", "highlighter"]]];
type Liczba = { [K in keyof Shape]: Shape[K] extends number ? K : never }[keyof Shape];
/** Suwaki dla tych, ktore wiedza, czego chca. 0 posrodku znaczy tyle, co w wybranym ksztalcie. */
const DOKLADNE: Partial<Record<ProductName, [Liczba, string, number, number][]>> = {
  eyeliner: [["grubosc", "Grubość", 0.5, 1.9], ["dlugosc", "Długość", 0.5, 1.7], ["unies", "Uniesienie", -12, 12]], eyeshadow: [["wysCienia", "Wysokość", 0.6, 1.5]], corner: [["wysCienia", "Wysokość", 0.6, 1.5]],
  lipstick: [["powiekszenie", "Powiększenie ust", 0, 1], ["ombre", "Ombre", 0, 1]], lashes: [["dlRzes", "Długość", 0.7, 1.6]],
};
const BEZ: Record<ProductName, string> = { lipstick: "Bez pomadki", lipliner: "Bez konturówki", eyeshadow: "Bez cienia", corner: "Bez cienia w kąciku", shimmer: "Bez błysku", eyeliner: "Bez eyelinera", lashes: "Bez tuszu", brows: "Bez podkreślania brwi", base: "Bez podkładu", blush: "Bez różu", contour: "Bez bronzera", highlighter: "Bez rozświetlacza" };
export type Ruch = (f: (l: LookConfig) => void, co?: string) => void;
/** Kazdy element makijazu z rozwijana lista odcieni. Zmiana od razu widac na twarzy. */
export function Kreator({ look, zmien, zapisz, otw, setOtw, cofnij, ponow, czysc, mierzCere }: { look: LookConfig; zmien: Ruch; zapisz: () => void; otw: ProductName | null; setOtw: (k: ProductName | null) => void; cofnij?: () => void; ponow?: () => void; czysc: () => void; mierzCere: () => void }) {
  const lista = useRef<HTMLDivElement>(null), cos = KOLEJ.some((k) => look[k].intensity > 0), c = cera.value;
  useEffect(() => { if (!otw) return; const l = lista.current!, e = l.querySelector<HTMLElement>(".kr.otw"); if (e) l.scrollTo({ top: e.offsetTop, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }, [otw]);
  const ustaw = (k: ProductName, kolor: string | null, f?: Finish) => zmien((l) => { delete l[k].nazwa; if (!kolor) { l[k].intensity = 0; return; } l[k].color = kolor; if (f) l[k].finish = f; if (!l[k].intensity) l[k].intensity = MOC[k]; });
  const element = (k: ProductName) => { const p = look[k], jest = p.intensity > 0, o = otw === k, moje = o ? produkty.lista.filter((x) => RODZ[k].includes(x.rodzaj) && x.kolor) : [], pod = o ? podpowiedzi(k, look) : null;
    const odc = (n: string, h: string, f?: Finish) => { const w = jest && p.color === h; return <button role="radio" aria-checked={w} class={"kr-o" + (w ? " wybrany" : "")} onClick={() => ustaw(k, h, f)}><Probka kolor={h} blask={blyszczy(k, p.finish)} /><span>{n}</span></button>; };
    const wybor = jest && (k === "lipstick" ? <Wybor etykieta="Wykończenie" opcje={[["matte", "Mat"], ["satin", "Satyna"], ["gloss", "Połysk"]] as const} wartosc={p.finish} zmien={(v: Finish) => zmien((l) => { l.lipstick.finish = v; })} />
      : k === "eyeliner" ? <Wybor etykieta="Kształt kreski" opcje={[["delikatna", "Delikatna"], ["klasyczna", "Klasyczna"], ["kocia", "Kocia"]] as const} wartosc={look.shape.kreska} zmien={(v: Shape["kreska"]) => zmien((l) => { l.shape.kreska = v; })} />
      : k === "eyeshadow" ? <Wybor etykieta="Układ cienia" opcje={[["miekki", "Miękki"], ["zewnetrzny", "Zewnętrzny"], ["smoky", "Smoky"]] as const} wartosc={look.shape.cien} zmien={(v: Shape["cien"]) => zmien((l) => { l.shape.cien = v; })} />
      : k === "blush" ? <Wybor etykieta="Miejsce różu" opcje={[["jablka", "Policzki"], ["uniesiony", "Ku skroniom"], ["slonce", "Muśnięta słońcem"]] as const} wartosc={look.shape.roz} zmien={(v: Shape["roz"]) => zmien((l) => { l.shape.roz = v; })} /> : null);
    return <section class={"kr" + (o ? " otw" : "")}><button class="kr-w" aria-expanded={o} onClick={() => setOtw(o ? null : k)}><Probka kolor={jest ? p.color : null} blask={blyszczy(k, p.finish)} /><b>{ELEMENT[k]}</b><small>{jest ? p.nazwa ?? nazwaKoloru(k, p.color) : "bez"}</small><I n="dalej" r={18} /></button>
      {o && <div class="kr-r">
        {jest && <div class="kr-u"><label class="kr-moc"><span>Moc</span><input class="suwak" type="range" min="5" max="100" value={Math.round(p.intensity * 100)} aria-label={"Moc koloru: " + ELEMENT[k]} onInput={(e) => { const v = +e.currentTarget.value / 100; zmien((l) => { l[k].intensity = v; }, "moc" + k); }} /></label>{wybor}</div>}
        {jest && DOKLADNE[k] && <details class="kr-d"><summary>Dokładne ustawienia<I n="dalej" r={16} /></summary>{DOKLADNE[k]!.map(([p2, n, a, b]) => <label class="kr-moc"><span>{n}</span><input class="suwak" type="range" min="0" max="100" value={Math.round(((look.shape[p2] - a) / (b - a)) * 100)} aria-label={`${ELEMENT[k]}: ${n.toLowerCase()}`} onInput={(e) => { const v = a + (+e.currentTarget.value / 100) * (b - a); zmien((l) => { l.shape[p2] = v; }, p2); }} /></label>)}</details>}
        {(k === "base" || k === "contour") && <button class="kr-cera" onClick={mierzCere}><I n="aparat" r={22} /><span><b>{c ? `Twoja cera: ${opisCery(c)}` : "Dobierz do mojej cery"}</b><small>{c ? "Zmierz jeszcze raz" : "Potrzebna biała kartka i dzienne światło"}</small></span></button>}
        <div role="radiogroup" aria-label={"Odcień: " + ELEMENT[k]}>{jest && <button role="radio" aria-checked={false} class="kr-o kr-bez" onClick={() => ustaw(k, null)}><Probka kolor={null} /><span>{BEZ[k]}</span></button>}
          {pod && <><h3 class="kr-pod">{pod.tytul}</h3><div class="kr-s">{pod.lista.map(([n, h]) => odc(n, h))}</div></>}
          {moje.length > 0 && <><h3>Z Twojej kosmetyczki</h3><div class="kr-s">{moje.map((x) => odc(x.odcien || x.nazwa, x.kolor!, k === "lipstick" ? (x.finisz as Finish) : undefined))}</div></>}
          {ODCIENIE[k].map(([g, l]) => <><h3>{g || "Wszystkie odcienie"}</h3><div class="kr-s">{l.filter(([, h]) => !pod?.lista.some((x) => x[1] === h)).map(([n, h]) => odc(n, h))}</div></>)}</div></div>}</section>; };
  return <><div class="kreator" ref={lista}>{PARTIE.map(([n, l]) => <div class="kr-p"><h2>{n}</h2>{l.map(element)}</div>)}{cos && <button class="tekstowy kr-czysc" onClick={czysc}>Zacznij od czystej twarzy</button>}</div>
    <div class="kr-dol"><button class="kolko" onClick={cofnij} disabled={!cofnij} aria-label="Cofnij zmianę"><I n="cofnij" r={22} /></button><button class="kolko" onClick={ponow} disabled={!ponow} aria-label="Przywróć zmianę"><I n="ponow" r={22} /></button><Guzik rodzaj="jasny" klasa="kr-dalej" wylaczony={!cos} onClick={zapisz}>{cos ? "Zapisz i dobierz kosmetyki" : "Wybierz pierwszy kolor"}</Guzik></div></>;
}
