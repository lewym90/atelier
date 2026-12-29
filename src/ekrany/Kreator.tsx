import { useEffect, useRef, useState } from "preact/hooks";
import type { LookConfig, ProductName, Finish, Shape } from "../engine/look";
import { I } from "../grafika/ikony";
import { ELEMENT, KOLEJ, MOC, nazwaKoloru, ODCIENIE, RODZ } from "../lib/odcienie";
import { produkty } from "../lib/stan";
import { Guzik, Wybor } from "../ui";
const BLASK: ProductName[] = ["shimmer", "highlighter"];
/** Probka koloru. Blyszczace elementy dostaja polysk, zeby nie udawaly matu. */
export const Probka = ({ kolor, blask, klasa = "" }: { kolor: string | null; blask?: boolean; klasa?: string }) => <i class={`probka ${blask ? "blask" : ""} ${kolor ? "" : "bez"} ${klasa}`} style={kolor ? { backgroundColor: kolor } : undefined} />;
export const blyszczy = (k: ProductName, f?: Finish) => BLASK.includes(k) || (k === "lipstick" && f === "gloss");
/** Kazdy element makijazu z rozwijana lista odcieni. Zmiana od razu widac na twarzy. */
export function Kreator({ look, zmien, zapisz }: { look: LookConfig; zmien: (f: (l: LookConfig) => void) => void; zapisz: () => void }) {
  const [otw, setOtw] = useState<ProductName | null>(null), lista = useRef<HTMLDivElement>(null), cos = KOLEJ.some((k) => look[k].intensity > 0);
  useEffect(() => { if (!otw) return; const l = lista.current!, e = l.querySelector<HTMLElement>(".kr.otw"); if (e) l.scrollTo({ top: e.offsetTop, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }, [otw]);
  const ustaw = (k: ProductName, kolor: string | null, f?: Finish) => zmien((l) => { if (!kolor) { l[k].intensity = 0; return; } l[k].color = kolor; if (f) l[k].finish = f; if (!l[k].intensity) l[k].intensity = MOC[k]; });
  return <><div class="kreator" ref={lista}>{KOLEJ.map((k) => { const p = look[k], jest = p.intensity > 0, o = otw === k, moje = o ? produkty.lista.filter((x) => RODZ[k].includes(x.rodzaj) && x.kolor) : [];
    const Odc = ({ n, h, f }: { n: string; h: string; f?: Finish }) => { const w = jest && p.color === h; return <button role="radio" aria-checked={w} class={"kr-o" + (w ? " wybrany" : "")} onClick={() => ustaw(k, h, f)}><Probka kolor={h} blask={blyszczy(k, p.finish)} /><span>{n}</span></button>; };
    return <section class={"kr" + (o ? " otw" : "")}><button class="kr-w" aria-expanded={o} onClick={() => setOtw(o ? null : k)}><Probka kolor={jest ? p.color : null} blask={blyszczy(k, p.finish)} /><b>{ELEMENT[k]}</b><small>{jest ? nazwaKoloru(k, p.color) : "bez"}</small><I n="dalej" r={18} /></button>
      {o && <div class="kr-r">
        {jest && <div class="kr-u"><label class="kr-moc"><span>Moc</span><input class="suwak" type="range" min="5" max="100" value={Math.round(p.intensity * 100)} aria-label={"Moc koloru: " + ELEMENT[k]} onInput={(e) => { const v = +e.currentTarget.value / 100; zmien((l) => { l[k].intensity = v; }); }} /></label>
          {k === "lipstick" && <Wybor etykieta="Wykończenie" opcje={[["matte", "Mat"], ["satin", "Satyna"], ["gloss", "Połysk"]] as const} wartosc={p.finish} zmien={(v: Finish) => zmien((l) => { l.lipstick.finish = v; })} />}
          {k === "eyeliner" && <Wybor etykieta="Kształt kreski" opcje={[["delikatna", "Delikatna"], ["klasyczna", "Klasyczna"], ["kocia", "Kocia"]] as const} wartosc={look.shape.kreska} zmien={(v: Shape["kreska"]) => zmien((l) => { l.shape.kreska = v; })} />}
          {k === "eyeshadow" && <Wybor etykieta="Układ cienia" opcje={[["miekki", "Miękki"], ["zewnetrzny", "Zewnętrzny kącik"], ["smoky", "Smoky"]] as const} wartosc={look.shape.cien} zmien={(v: Shape["cien"]) => zmien((l) => { l.shape.cien = v; })} />}
          {k === "blush" && <Wybor etykieta="Miejsce różu" opcje={[["jablka", "Policzki"], ["uniesiony", "Ku skroniom"], ["slonce", "Muśnięta słońcem"]] as const} wartosc={look.shape.roz} zmien={(v: Shape["roz"]) => zmien((l) => { l.shape.roz = v; })} />}</div>}
        <div role="radiogroup" aria-label={"Odcień: " + ELEMENT[k]}><div class="kr-s"><button role="radio" aria-checked={!jest} class={"kr-o" + (jest ? "" : " wybrany")} onClick={() => ustaw(k, null)}><Probka kolor={null} /><span>Bez</span></button></div>
          {moje.length > 0 && <><h3>Z Twojej kosmetyczki</h3><div class="kr-s">{moje.map((x) => <Odc n={x.odcien || x.nazwa} h={x.kolor!} f={k === "lipstick" ? (x.finisz as Finish) : undefined} />)}</div></>}
          {ODCIENIE[k].map(([g, l]) => <>{g && <h3>{g}</h3>}<div class="kr-s">{l.map(([n, h]) => <Odc n={n} h={h} />)}</div></>)}</div></div>}</section>; })}</div>
    <Guzik rodzaj="jasny" klasa="kr-dalej" wylaczony={!cos} onClick={zapisz}>{cos ? "Zapisz i dobierz kosmetyki" : "Wybierz pierwszy kolor"}</Guzik></>;
}
