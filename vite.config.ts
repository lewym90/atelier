import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";
/** Tryb offline: lista plikow i wersja powstaja z gotowego zestawu. */
const offline = (): Plugin => ({ name: "offline", apply: "build", closeBundle() {
  const d = "docs", l: string[] = [], idz = (k: string) => { for (const f of readdirSync(k)) { const p = join(k, f); statSync(p).isDirectory() ? idz(p) : l.push(relative(d, p).replaceAll("\\", "/")); } }; idz(d);
  const zbedne = /(^sw\.js|\.nojekyll|\.map$)|-(cyrillic|greek|vietnamese|math|symbols|extra)/, ciezkie = /\.(wasm|task)$|^wasm\/|^demo\//, lek = l.filter((f) => !zbedne.test(f) && !ciezkie.test(f)), c = l.filter((f) => ciezkie.test(f)), h = createHash("sha256"); for (const f of [...lek, ...c].sort()) h.update(f).update(readFileSync(join(d, f))); const hc = createHash("sha256"); for (const f of c.sort()) hc.update(readFileSync(join(d, f)));
  writeFileSync(join(d, "sw.js"), readFileSync("sw.szablon.js", "utf8").replace("__WERSJA__", h.digest("hex").slice(0, 10)).replace("__CIEZKIE_W__", hc.digest("hex").slice(0, 10)).replace("__LEKKIE__", JSON.stringify(["./", ...lek])).replace("__CIEZKIE__", JSON.stringify(c))); writeFileSync(join(d, ".nojekyll"), ""); } });
export default defineConfig({ base: "./", plugins: [preact(), offline()], build: { outDir: "docs", target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 }, preview: { port: 4199 }, test: { include: ["test/*.spec.ts"] } } as any);
