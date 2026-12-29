import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/hanken-grotesk";
import "./style.css";
import "./lib/typografia";
import { render } from "preact";
import { useEffect, useErrorBoundary } from "preact/hooks";
import { Dzis } from "./ekrany/Dzis";
import { Kulisy, Listy, Otwarcie, Rozmowa, Ustawienia } from "./ekrany/Inne";
import { Kosmetyk, Kosmetyki, Zakupy } from "./ekrany/Kosmetyki";
import { Lustro } from "./ekrany/Lustro";
import { Lekcja, Makijaz, Makijaze, Nauka } from "./ekrany/Nauka";
import { RolkaE, Rolki, wznowRolki } from "./ekrany/Rolki";
import { SledztwoE } from "./ekrany/Sledztwo";
import { ProjektE, Przejscie, Studio } from "./ekrany/Studio";
import { Trendy } from "./ekrany/Trendy";
import { WielkiDzien } from "./ekrany/WielkiDzien";
import { I } from "./grafika/ikony";
import { start } from "./lib/api";
import { wczytaj } from "./lib/magazyn";
import { komunikat, powiedz, ust } from "./lib/stan";
import { Guzik, idz, trasa } from "./ui";
import { CenyE } from "./ekrany/Ceny";
const MENU = [["/", "dzis", "Dziś"], ["/rolki", "rolki", "Rolki"], ["/lustro", "lustro", "Lustro"], ["/kosmetyki", "kosmetyki", "Kosmetyki"], ["/studio", "studio", "Studio"]] as const;
function Trasa() {
  const [s, q] = trasa.value.split("?"), [, a = "", b = ""] = s.split("/"), p = new URLSearchParams(q);
  switch (a) {
    case "": return <Dzis />; case "rolki": return b ? <RolkaE key={b} id={b} /> : <Rolki />; case "lustro": return <Lustro key={b} start={b} />; case "kosmetyki": return b ? <Kosmetyk key={b} id={b} /> : <Kosmetyki />; case "studio": return b ? <ProjektE key={b} id={b} /> : <Studio />; case "przejscie": return <Przejscie />;
    case "sledztwo": return <SledztwoE key={q} q={p.get("q") ?? undefined} r={p.get("r") ?? undefined} />; case "trendy": return <Trendy />; case "wielki-dzien": return <WielkiDzien />; case "nauka": return b ? <Lekcja key={b} id={b} /> : <Nauka />; case "makijaze": return <Makijaze />; case "makijaz": return <Makijaz key={b} id={b} />; case "zakupy": return <Zakupy />; case "ceny": return <CenyE key={q} q={p.get("q") ?? undefined} e={p.get("e") ?? undefined} r={p.get("r") ?? undefined} />; case "rozmowa": return <Rozmowa />; case "listy": return <Listy />; case "kulisy": return <Kulisy />; case "ustawienia": return <Ustawienia />; default: return <Dzis />;
  }
}
function App() {
  const [blad, wyczysc] = useErrorBoundary((e) => console.error(e)); useEffect(() => { document.title = "Atelier"; }, []); const t = trasa.value.split("?")[0], gl = MENU.some(([h]) => h === t && h !== "/lustro");
  if (blad) return <main class="ekran"><h1 class="tytul">Coś się zacięło</h1><p class="wstep">Twoje dane są bezpieczne. Wróć na początek i spróbuj jeszcze raz.</p><Guzik onClick={() => { idz("/", true); wyczysc(); }}>Wróć na początek</Guzik></main>;
  const k = komunikat.value; return <>{!ust.value.otwarte ? <Otwarcie /> : <><Trasa />{gl && <nav class="menu" aria-label="Główne">{MENU.map(([h, i, n]) => <button class={(h === t ? "tu " : "") + (h === "/lustro" ? "srodek" : "")} aria-current={h === t ? "page" : undefined} onClick={() => (h === "/lustro" ? idz(h) : idz(h, true))}><I n={i} r={h === "/lustro" ? 28 : 24} /><span>{n}</span></button>)}</nav>}</>}<div class={"komunikat " + (k ? "jest" : "")} role="status">{k && <><span>{k.tekst}</span>{[k.akcja, k.druga].map((a) => a && <button onClick={() => { komunikat.value = null; a.f(); }}>{a.nazwa}</button>)}</>}</div></>;
}
(async () => {
  try { await wczytaj(); } catch { powiedz("Telefon nie pozwala zapisywać danych. Wyłącz tryb prywatny."); }
  render(<App />, document.getElementById("app")!); document.documentElement.classList.add("gotowe"); await start(); wznowRolki(); navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator && import.meta.env.PROD) { const mial = !!navigator.serviceWorker.controller; const r = await navigator.serviceWorker.register("./sw.js").catch(() => null); navigator.serviceWorker.addEventListener("message", (e) => { if (e.data?.adres) location.hash = e.data.adres; }); r?.addEventListener("updatefound", () => { const n = r.installing; n?.addEventListener("statechange", () => { if (n.state === "installed" && mial) powiedz("Jest nowa wersja Atelier.", { nazwa: "Odśwież", f: () => { n.postMessage("teraz"); navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true }); } }); }); }); }
})();
