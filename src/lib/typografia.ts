/** Polska typografia: pojedyncze litery nie zostaja na koncu wiersza, a zakresy liczb sie nie lamia. */
import { options } from "preact";
export const sklejki = (s: string) => s.replace(/(^|[\s(„])([aiouwzAIOUWZ])\s+(?=\S)/g, "$1$2\u00a0").replace(/(\d)–(\d)/g, "$1\u2060–\u2060$2").replace(/(\d) (?=(?:zł|min|dni|godz|sekund|ml|g|cm|mm)(?![a-ząćęłńóśźż]))/g, "$1\u00a0");
const popraw = (d: unknown): unknown => (typeof d === "string" ? (d.length > 6 ? sklejki(d) : d) : Array.isArray(d) ? d.map(popraw) : d), stare = options.vnode;
options.vnode = (v) => { if (typeof v.type === "string" && v.type !== "textarea" && v.type !== "option" && v.type !== "pre" && v.type !== "code") { const p = v.props as { children?: unknown }; if (p.children != null) p.children = popraw(p.children); } stare?.(v); };
