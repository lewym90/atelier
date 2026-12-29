import { signal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { I } from "./grafika/ikony";
import { Smuga, type Finisz } from "./grafika/smuga";
import type { Produkt, Rodzaj, Zrodlo } from "./lib/stan";
import { powiedz } from "./lib/stan";
export const trasa = signal(location.hash.slice(1) || "/"); let glebokosc = 0;
addEventListener("hashchange", () => { trasa.value = location.hash.slice(1) || "/"; scrollTo(0, 0); });
export const idz = (p: string, zamien = false) => { if (zamien) { history.replaceState(null, "", "#" + p); trasa.value = p; scrollTo(0, 0); } else { glebokosc++; location.hash = p; } };
export const wroc = (dom = "/") => { if (glebokosc > 0) { glebokosc--; history.back(); } else idz(dom, true); };
export function Ekran({ tytul, dzieci, children, dom = "/", akcja, klasa = "" }: { tytul: string; dzieci?: ComponentChildren; children?: ComponentChildren; dom?: string; akcja?: ComponentChildren; klasa?: string }) {
  return <main class={"ekran " + klasa}><header class="pasek"><button class="kolko" onClick={() => wroc(dom)} aria-label="Wstecz"><I n="wstecz" /></button><div class="pasek-akcje">{akcja}</div></header><h1 class="tytul">{tytul}</h1>{dzieci}{children}</main>;
}
export function Arkusz({ otwarty, zamknij, tytul, children, ciemny }: { otwarty: boolean; zamknij: () => void; tytul?: string; children: ComponentChildren; ciemny?: boolean }) {
  const r = useRef<HTMLDialogElement>(null), [zyje, setZyje] = useState(otwarty), z = useRef(zamknij); z.current = zamknij;
  useEffect(() => { const d = r.current; if (otwarty) { setZyje(true); requestAnimationFrame(() => { if (r.current && !r.current.open) r.current.showModal(); }); } else if (d?.open) { d.classList.add("znika"); const t = setTimeout(() => { d.close(); d.classList.remove("znika"); setZyje(false); }, 220); return () => clearTimeout(t); } }, [otwarty, zyje]);
  const st = useRef<{ y: number; dy: number } | null>(null); if (!otwarty && !zyje) return null;
  const chwyt = { onPointerDown: (e: PointerEvent) => { st.current = { y: e.clientY, dy: 0 }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }, onPointerMove: (e: PointerEvent) => { if (!st.current) return; st.current.dy = Math.max(0, e.clientY - st.current.y); r.current!.style.transform = `translateY(${st.current.dy}px)`; r.current!.style.transition = "none"; }, onPointerUp: () => { const d = st.current?.dy ?? 0; st.current = null; r.current!.style.transition = ""; r.current!.style.transform = ""; if (d > 90) z.current(); }, onPointerCancel: () => { st.current = null; r.current!.style.transform = ""; } };
  return <dialog ref={r} class={"arkusz" + (ciemny ? " ciemny" : "")} onCancel={(e) => { e.preventDefault(); zamknij(); }} onClick={(e) => { if (e.target === r.current) zamknij(); }}><div class="arkusz-w"><div class="uchwyt" {...chwyt}><i /></div>{tytul && <div class="arkusz-tytul"><h2>{tytul}</h2><button class="kolko" onClick={zamknij} aria-label="Zamknij"><I n="x" r={20} /></button></div>}{children}</div></dialog>;
}
export const Guzik = ({ children, onClick, rodzaj = "glowny", n, zajety, wylaczony, klasa = "", typ = "button" }: { children: ComponentChildren; onClick?: (e: MouseEvent) => void; rodzaj?: "glowny" | "drugi" | "cichy" | "jasny"; n?: string; zajety?: boolean; wylaczony?: boolean; klasa?: string; typ?: "button" | "submit" }) => <button type={typ} class={`guzik ${rodzaj} ${klasa}`} onClick={onClick} disabled={zajety || wylaczony}>{zajety ? <span class="kreci" /> : n ? <I n={n} r={20} /> : null}<span>{children}</span></button>;
export const Pole = ({ etykieta, podp, ...r }: { etykieta: string; podp?: string } & Record<string, any>) => { const id = useRef("p" + Math.random().toString(36).slice(2, 8)).current; return <div class="pole"><label for={id}>{etykieta}</label>{r.wiersze ? <textarea id={id} rows={r.wiersze} {...{ ...r, wiersze: undefined }} /> : <input id={id} {...r} />}{podp && <small>{podp}</small>}</div>; };
export const Wybor = <T extends string>({ opcje, wartosc, zmien, etykieta, podpis }: { podpis?: boolean; opcje: readonly (readonly [T, string])[]; wartosc: T | undefined; zmien: (v: T) => void; etykieta: string }) => <>{podpis && <span class="etyk">{etykieta}</span>}<div class="wybor" role="radiogroup" aria-label={etykieta}>{opcje.map(([v, t]) => <button type="button" role="radio" aria-checked={wartosc === v} class={wartosc === v ? "wybrany" : ""} onClick={() => zmien(v)}>{t}</button>)}</div></>;
export const Pusto = ({ tekst, children }: { tekst: string; children?: ComponentChildren }) => <div class="pusto"><div class="pusto-s" aria-hidden="true"><Smuga kolor="#6B0F2A" finisz="gloss" w={210} h={92} /><Smuga kolor="#D4667F" finisz="satin" w={210} h={92} /><Smuga kolor="#E7B79F" finisz="blask" w={210} h={92} /></div><p>{tekst}</p>{children}</div>;
export const Etap = ({ tekst }: { tekst: string }) => <div class="etap" role="status"><span class="smuga-ladowania" /><p>{tekst || "Chwila…"}</p></div>;
export const Blad = ({ tekst, ponow }: { tekst: string; ponow?: () => void }) => <div class="blad" role="alert"><p>{tekst}</p>{ponow && <button class="tekstowy" onClick={ponow}>Spróbuj ponownie</button>}</div>;
export const Zrodla = ({ lista }: { lista: Zrodlo[] }) => <ul class="zrodla">{lista.map((z) => <li><a href={z.url} target="_blank" rel="noopener noreferrer"><b>{z.domena}</b><span>{z.tytul}</span></a></li>)}</ul>;
// bez podanego koloru smuga jest przygaszona, zeby nie udawala prawdziwego odcienia
const KOL: Partial<Record<Rodzaj, string>> = { podklad: "#D9B08F", korektor: "#E3C1A2", puder: "#EAD0B8", bronzer: "#A87552", roz: "#CF9C9E", rozswietlacz: "#F2DCC6", cienie: "#A98F87", eyeliner: "#1D1114", kredka: "#3A2A2A", tusz: "#17100F", brwi: "#5A4235", pomadka: "#BC9094", konturowka: "#A2797A", blyszczyk: "#D6B4B8", baza: "#E9DCD6", utrwalacz: "#DCE3EA", pielegnacja: "#EFE7DF", pedzel: "#B59A8C", inne: "#CDBFC2" };
export const kolorProduktu = (p: { kolor?: string; rodzaj: Rodzaj }) => p.kolor || KOL[p.rodzaj] || "#CDBFC2";
export const finiszProduktu = (p: { finisz?: string; rodzaj: Rodzaj }): Finisz => (["puder", "bronzer", "roz", "cienie"].includes(p.rodzaj) ? "puder" : ["rozswietlacz", "baza", "utrwalacz", "pielegnacja"].includes(p.rodzaj) ? "blask" : (p.finisz as Finisz) || (p.rodzaj === "blyszczyk" ? "gloss" : p.rodzaj === "eyeliner" || p.rodzaj === "kredka" ? "matte" : "satin"));
export const SmugaProduktu = ({ p, w, h }: { p: Pick<Produkt, "nazwa" | "kolor" | "finisz" | "rodzaj">; w?: number; h?: number }) => <Smuga kolor={kolorProduktu(p)} finisz={finiszProduktu(p)} nasiono={p.nazwa} w={w} h={h} />;
export const Lista = ({ children }: { children: ComponentChildren }) => <div class="lista">{children}</div>;
export function wybierzPlik(accept: string, wiele = false): Promise<File[]> { return new Promise((ok) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = wiele; i.style.display = "none"; document.body.append(i); i.onchange = () => { ok([...(i.files ?? [])]); i.remove(); }; i.addEventListener("cancel", () => { ok([]); i.remove(); }); i.click(); }); }
export async function podziel(b: Blob, nazwa: string): Promise<boolean> {
  const f = new File([b], nazwa, { type: b.type });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { const n = (e as Error).name; if (n === "AbortError") return false;
    // iPhone pozwala otworzyc udostepnianie tylko tuz po dotknieciu, wiec po dlugiej pracy prosimy o drugie
    if (n === "NotAllowedError") { powiedz("Gotowe.", { nazwa: "Zapisz albo wyślij", f: () => { navigator.share({ files: [f] }).catch(() => {}); } }, 60000); return true; } } }
  const a = document.createElement("a"), u = URL.createObjectURL(b); a.href = u; a.download = nazwa; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30000); return true;
}
export function useNieGasnie(wl = true) { useEffect(() => { if (!wl) return; let l: any, zyje = true; const w = async () => { try { l = await (navigator as any).wakeLock?.request("screen"); if (!zyje) l?.release(); } catch { /* niedostepne */ } }; const v = () => { if (!document.hidden) w(); }; w(); document.addEventListener("visibilitychange", v); return () => { zyje = false; l?.release?.(); document.removeEventListener("visibilitychange", v); }; }, [wl]); }
