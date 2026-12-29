/** Podglad makijazu na zdjeciu: jej wlasnym, gdy je ustawi, albo na modelce. */
import { signal } from "@preact/signals";
import { useEffect, useRef, useState } from "preact/hooks";
import type { LookConfig } from "../engine/look";
import probka from "../gen/sample_landmarks.json";
import { lokalne, pliki } from "../lib/magazyn";
import { pomaluj } from "../lib/malarz";
import { naPlotno, plikNaPlotno, poza } from "../lib/twarz";
export interface Twarz { plotno: HTMLCanvasElement; pts: ArrayLike<number>; moja: boolean }
export const twarz = signal<Twarz | null>(null);
let laduje: Promise<void> | null = null;
export async function modelka(): Promise<Twarz> { const i = new Image(); i.src = "./demo/modelka.jpg"; await i.decode(); return { plotno: naPlotno(i, i.naturalWidth, i.naturalHeight, 1600), pts: probka.points.flatMap((p) => [p[0], p[1]]), moja: false }; }
export function wczytajTwarz() {
  return (laduje ??= (async () => {
    try { const b = await pliki.czytaj("moja-twarz"), p = await lokalne.czytaj<number[]>("moja-twarz-pts"); if (b && p) { twarz.value = { plotno: await plikNaPlotno(b, 1600), pts: p, moja: true }; return; } } catch { /* zostaje modelka */ }
    twarz.value = await modelka();
  })());
}
export async function ustawTwarz(c: HTMLCanvasElement, pts: ArrayLike<number>) { await pliki.zapisz("moja-twarz", await new Promise<Blob>((ok, z) => c.toBlob((b) => (b ? ok(b) : z(new Error("zapis"))), "image/jpeg", 0.92))); await lokalne.zapisz("moja-twarz-pts", Array.from(pts)); wyczysc(); twarz.value = { plotno: c, pts, moja: true }; }
export async function zapomnijTwarz() { await pliki.usun("moja-twarz"); await lokalne.usun("moja-twarz-pts"); wyczysc(); twarz.value = await modelka(); }
const cache = new Map<string, HTMLCanvasElement>(); const wyczysc = () => cache.clear();
// malowanie po jednym na klatke, zeby lista przewijala sie plynnie
const kolejka: (() => void)[] = []; let idzie = false;
function nastepny() { const f = kolejka.shift(); if (!f) { idzie = false; return; } requestAnimationFrame(() => { try { f(); } finally { nastepny(); } }); }
const dodaj = (f: () => void) => { kolejka.push(f); if (!idzie) { idzie = true; nastepny(); } };
export type Kadr = "twarz" | "oko" | "usta";
export function PodgladLooku({ look, kadr = "twarz", proporcja = 1, klasa = "", px = 420 }: { look: LookConfig | null; kadr?: Kadr; proporcja?: number; klasa?: string; px?: number }) {
  const r = useRef<HTMLCanvasElement>(null), [jest, setJest] = useState(false), t = twarz.value; useEffect(() => { wczytajTwarz(); }, []);
  const klucz = JSON.stringify(look) + kadr + proporcja + px;
  useEffect(() => {
    if (!t) return; let zyje = true; const c = r.current!; let io: IntersectionObserver;
    const rob = () => dodaj(() => {
      if (!zyje) return; let g = cache.get(klucz);
      if (!g) {
        const z = poza(t.pts), q = (i: number) => [t.pts[i * 2], t.pts[i * 2 + 1]], sr = kadr === "usta" ? q(13) : kadr === "oko" ? [(q(33)[0] + q(133)[0]) / 2, (q(159)[1] + q(52)[1]) / 2] : [z.srodek[0], (q(10)[1] + q(152)[1]) / 2];
        const sz = z.iod * (kadr === "usta" ? 1.05 : kadr === "oko" ? 0.95 : 2.05), w0 = proporcja >= 1 ? sz : sz * Math.max(proporcja, 0.7);
        // powiekszony wycinek zamiast calego zdjecia: ostrzejsza kreska i mniej pracy
        const m = 1.15, w = Math.min(w0, t.plotno.width / m, (t.plotno.height * proporcja) / m), h = w / proporcja, wram = (a: number, max: number) => Math.min(Math.max(a, 0), Math.max(0, max)), W = Math.round(px * m), H = Math.round((px / proporcja) * m), sk = W / (w * m), x0 = wram(sr[0] - (w * m) / 2, t.plotno.width - w * m), y0 = wram(sr[1] - (h * m) / 2, t.plotno.height - h * m), wyc = document.createElement("canvas"); wyc.width = W; wyc.height = H;
        const x = wyc.getContext("2d")!; x.drawImage(t.plotno, -x0 * sk, -y0 * sk, t.plotno.width * sk, t.plotno.height * sk);
        const got = look ? pomaluj(wyc, Array.from(t.pts, (v, i) => (v - (i % 2 ? y0 : x0)) * sk), look, 2000) : wyc; g = document.createElement("canvas"); g.width = px; g.height = Math.round(px / proporcja); g.getContext("2d")!.drawImage(got, -(W - g.width) / 2, -(H - g.height) / 2);
        if (cache.size > 60) cache.delete(cache.keys().next().value!); cache.set(klucz, g);
      }
      c.width = g.width; c.height = g.height; c.getContext("2d")!.drawImage(g, 0, 0); setJest(true);
    });
    if (cache.has(klucz)) rob(); else { io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); rob(); } }, { rootMargin: "300px" }); io.observe(c); }
    return () => { zyje = false; io?.disconnect(); };
  }, [klucz, t]);
  return <canvas ref={r} class={`podglad ${jest ? "jest" : ""} ${klasa}`} style={{ aspectRatio: String(proporcja) }} aria-hidden="true" />;
}
