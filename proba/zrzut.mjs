import { createRequire } from "module"; const require = createRequire("/opt/npm-tools/node_modules/"); const { chromium } = require("playwright");
const [,, url, plik, w=1280, h=1260] = process.argv;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on("console", m => console.log("[k]", m.text().slice(0,300))); p.on("pageerror", e => console.log("[blad]", e.message));
await p.goto(url); await p.waitForFunction(() => document.title === "gotowe", null, { timeout: 240000 }).catch(e=>console.log(e.message)); await p.screenshot({ path: plik }); await b.close();
