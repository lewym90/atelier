/** Montaz rolki w telefonie: sklejenie ujec 9:16, przyciecie ciszy, napisy. Nic nie trafia na serwer poza samym dzwiekiem do napisow. */
import type { AudioCodec, VideoCodec } from "mediabunny";
export const SZ = 1080, WY = 1920;
export interface Napis { od: number; do: number; tekst: string }
const mb = () => import("mediabunny");
async function kodeki() {
  const m = await mb(), v = await m.getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "vp8"], { width: SZ, height: WY }), mp4 = v === "avc" || v === "hevc";
  const a = await m.getFirstEncodableAudioCodec(mp4 ? ["aac", "opus"] : ["opus"]); if (!v) throw new Error("Ten telefon nie potrafi zapisać filmu w przeglądarce. Zaktualizuj system i spróbuj ponownie.");
  return { v: v as VideoCodec, a: a as AudioCodec | null, mp4 };
}
export function rysujNapis(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, t: string, W = SZ, H = WY) {
  const r = Math.round(W * 0.067); c.font = `700 ${r}px "Hanken Grotesk Variable", sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
  const lin: string[] = []; let l = ""; for (const s of t.split(/\s+/)) { const n = l ? l + " " + s : s; if (c.measureText(n).width > W * 0.78 && l) { lin.push(l); l = s; } else l = n; } if (l) lin.push(l);
  const y0 = H * 0.7 - ((lin.length - 1) * r * 1.22) / 2; lin.forEach((x, i) => { const y = y0 + i * r * 1.22; c.lineJoin = "round"; c.lineWidth = r * 0.2; c.strokeStyle = "rgba(24,4,10,.82)"; c.strokeText(x, W / 2, y); c.fillStyle = "#fff"; c.fillText(x, W / 2, y); });
}
async function dekoduj(b: Blob): Promise<AudioBuffer | null> { const A = new OfflineAudioContext(1, 1, 48000); try { return await A.decodeAudioData(await b.arrayBuffer()); } catch { return null; } }
/** Poczatek i koniec mowy w ujeciu, z malym zapasem. */
export function granice(k: AudioBuffer | null, dl: number): [number, number] {
  if (!k) return [0, dl]; const d = k.getChannelData(0), n = Math.round(k.sampleRate * 0.03), e: number[] = []; for (let i = 0; i + n < d.length; i += n) { let s = 0; for (let j = 0; j < n; j++) s += d[i + j] ** 2; e.push(Math.sqrt(s / n)); }
  if (!e.length) return [0, dl]; const mx = Math.max(...e), sz = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.15)], pr = Math.max(sz * 2.6, mx * 0.09); if (mx < 0.012 || mx < sz * 3) return [0, dl];
  const a = e.findIndex((x) => x > pr), b = e.length - 1 - [...e].reverse().findIndex((x) => x > pr); return [Math.max(0, a * 0.03 - 0.18), Math.min(dl, (b + 1) * 0.03 + 0.28)];
}
export interface Skladka { blob: Blob; trwa: number; typ: "mp4" | "webm" }
export async function sklej(klipy: Blob[], o: { napisy?: Napis[]; cisza?: boolean; postep?: (p: number) => void; stop?: AbortSignal } = {}): Promise<Skladka> {
  const m = await mb(), k = await kodeki(); await document.fonts.load('700 70px "Hanken Grotesk Variable"').catch(() => {});
  const wy = new m.Output({ format: k.mp4 ? new m.Mp4OutputFormat({ fastStart: "in-memory" }) : new m.WebMOutputFormat(), target: new m.BufferTarget() }), pl = document.createElement("canvas"); pl.width = SZ; pl.height = WY; const c = pl.getContext("2d", { alpha: false })!;
  const vs = new m.CanvasSource(pl, { codec: k.v, bitrate: 9e6, keyFrameInterval: 2 }); wy.addVideoTrack(vs, { frameRate: 30 });
  const as = k.a ? new m.AudioBufferSource({ codec: k.a, bitrate: 160e3 }) : null; if (as) wy.addAudioTrack(as);
  const cz: { we: any; tor: any; a: number; b: number; dz: AudioBuffer | null }[] = [];
  for (const kl of klipy) { const we = new m.Input({ source: new m.BlobSource(kl), formats: m.ALL_FORMATS }), tor = await we.getPrimaryVideoTrack(); if (!tor) throw new Error("Jedno z ujęć jest uszkodzone. Nagraj je jeszcze raz."); const dl = await we.computeDuration(), dz = await dekoduj(kl), [a, b] = o.cisza === false ? [0, dl] : granice(dz, dl); cz.push({ we, tor, a, b, dz }); }
  const razem = cz.reduce((s, x) => s + x.b - x.a, 0); await wy.start(); let t0 = 0;
  for (const x of cz) {
    o.stop?.throwIfAborted(); const sink = new m.CanvasSink(x.tor, { width: SZ, height: WY, fit: "cover", poolSize: 2 }), dl = x.b - x.a, kl = Math.max(1, Math.round(dl * 30));
    const czasy = Array.from({ length: kl }, (_, i) => x.a + i / 30); let i = 0;
    for await (const r of sink.canvasesAtTimestamps(czasy)) { o.stop?.throwIfAborted(); const t = t0 + i / 30; if (r) c.drawImage(r.canvas as CanvasImageSource, 0, 0, SZ, WY); const n = o.napisy?.find((q) => t >= q.od && t < q.do); if (n) rysujNapis(c, n.tekst); await vs.add(t, 1 / 30); i++; if (i % 6 === 0) o.postep?.((t0 + i / 30) / razem); }
    if (as) { const fs = 48000, ile = Math.round((kl / 30) * fs), buf = new AudioBuffer({ length: ile, sampleRate: fs, numberOfChannels: 1 }); if (x.dz) { const d = x.dz.getChannelData(0), cel = buf.getChannelData(0), pr = x.dz.sampleRate / fs, st = x.a * x.dz.sampleRate; for (let j = 0; j < ile; j++) { const p = st + j * pr, q = Math.floor(p), r = p - q; cel[j] = (d[q] ?? 0) * (1 - r) + (d[q + 1] ?? 0) * r; } const f = Math.min(480, ile / 2); for (let j = 0; j < f; j++) { cel[j] *= j / f; cel[ile - 1 - j] *= j / f; } } await as.add(buf); }
    t0 += kl / 30; x.we.dispose?.();
  }
  await wy.finalize(); const typ = k.mp4 ? "mp4" : "webm"; return { blob: new Blob([(wy.target as InstanceType<typeof m.BufferTarget>).buffer!], { type: "video/" + typ }), trwa: t0, typ };
}
/** Dzwiek sklejki jako maly WAV 16 kHz do napisow. */
export async function dzwiekDoNapisow(b: Blob): Promise<string> {
  const k = await dekoduj(b); if (!k) throw new Error("W tym filmie nie ma dźwięku."); const A = new OfflineAudioContext(1, Math.ceil(k.duration * 16000), 16000), s = A.createBufferSource(); s.buffer = k; s.connect(A.destination); s.start(); const d = (await A.startRendering()).getChannelData(0), w = new DataView(new ArrayBuffer(44 + d.length * 2)), t = (o: number, x: string) => [...x].forEach((q, i) => w.setUint8(o + i, q.charCodeAt(0)));
  t(0, "RIFF"); w.setUint32(4, 36 + d.length * 2, true); t(8, "WAVEfmt "); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 1, true); w.setUint32(24, 16000, true); w.setUint32(28, 32000, true); w.setUint16(32, 2, true); w.setUint16(34, 16, true); t(36, "data"); w.setUint32(40, d.length * 2, true); for (let i = 0; i < d.length; i++) w.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return naDataURL(new Blob([w.buffer], { type: "audio/wav" }));
}
export const naDataURL = (b: Blob) => new Promise<string>((ok, z) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => z(r.error); r.readAsDataURL(b); });
/** Przejscie przed i po: obie twarze ustawione w tym samym miejscu, skali oraz pochyleniu. */
export async function przejscie(przed: { c: HTMLCanvasElement; p: ArrayLike<number> }, po: { c: HTMLCanvasElement; p: ArrayLike<number> }, o: { styl: "kurtyna" | "blysk"; postep?: (p: number) => void }): Promise<Skladka> {
  const m = await mb(), k = await kodeki(), wy = new m.Output({ format: k.mp4 ? new m.Mp4OutputFormat({ fastStart: "in-memory" }) : new m.WebMOutputFormat(), target: new m.BufferTarget() }), pl = document.createElement("canvas"); pl.width = SZ; pl.height = WY; const c = pl.getContext("2d", { alpha: false })!, vs = new m.CanvasSource(pl, { codec: k.v, bitrate: 9e6, keyFrameInterval: 1 }); wy.addVideoTrack(vs, { frameRate: 30 }); await wy.start();
  const kd = wspolnyKadr(przed, po), A = wyrownaj(przed, kd), B = wyrownaj(po, kd), N = 150; for (let i = 0; i < N; i++) { const t = i / 30; rysujPrzejscie(c, A, B, t, o.styl); await vs.add(t, 1 / 30); if (i % 5 === 0) o.postep?.(i / N); } await wy.finalize(); const typ = k.mp4 ? "mp4" : "webm"; return { blob: new Blob([(wy.target as InstanceType<typeof m.BufferTarget>).buffer!], { type: "video/" + typ }), trwa: N / 30, typ };
}
type Zdj = { c: HTMLCanvasElement; p: ArrayLike<number> };
const oczy = (p: ArrayLike<number>) => { const a = [p[66], p[67]], b = [p[526], p[527]]; return { iod: Math.hypot(b[0] - a[0], b[1] - a[1]), kat: Math.atan2(b[1] - a[1], b[0] - a[0]), sx: (a[0] + b[0]) / 2, sy: (a[1] + b[1]) / 2 }; };
/** Czy zdjecie przy tym powiekszeniu zakrywa caly kadr, razem z rogami. */
const zakrywa = ({ c, p }: Zdj, sz: number, y: number) => { const o = oczy(p), s = (SZ * sz) / o.iod, k = Math.cos(o.kat), q = Math.sin(o.kat); return [[0, 0], [SZ, 0], [0, WY], [SZ, WY]].every(([X, Y]) => { const u = (X - SZ / 2) / s, v = (Y - WY * y) / s, ix = o.sx + u * k - v * q, iy = o.sy + u * q + v * k; return ix >= 0 && iy >= 0 && ix <= c.width && iy <= c.height; }); };
/** Najszerszy wspolny kadr, w ktorym oba zdjecia siegaja brzegow. Gdy takiego nie ma, brzegi rozplywaja sie w tle. */
export function wspolnyKadr(a: Zdj, b: Zdj) { for (let sz = 0.27; sz <= 0.47; sz += 0.01) for (const y of [0.42, 0.45, 0.39, 0.48, 0.36, 0.5]) if (zakrywa(a, sz, y) && zakrywa(b, sz, y)) return { sz, y, pelny: true }; return { sz: 0.4, y: 0.42, pelny: false }; }
export function wyrownaj({ c, p }: Zdj, kadr: ReturnType<typeof wspolnyKadr>): HTMLCanvasElement {
  const e = oczy(p), s = (SZ * kadr.sz) / e.iod, o = document.createElement("canvas"); o.width = SZ; o.height = WY; const x = o.getContext("2d")!; x.imageSmoothingQuality = "high"; let zr = c;
  if (!kadr.pelny && !zakrywa({ c, p }, kadr.sz, kadr.y)) {
    // tlo z rozmytego zdjecia, powiekszane etapami, zeby nie bylo widac kratki
    let t = c; for (const [w, h] of [[9, 16], [36, 64], [144, 256], [540, 960]]) { const n = document.createElement("canvas"); n.width = w; n.height = h; const nx = n.getContext("2d")!, r = Math.max(w / t.width, h / t.height); nx.imageSmoothingQuality = "high"; nx.drawImage(t, (w - t.width * r) / 2, (h - t.height * r) / 2, t.width * r, t.height * r); t = n; }
    x.drawImage(t, 0, 0, SZ, WY); x.fillStyle = "rgba(40,10,20,.34)"; x.fillRect(0, 0, SZ, WY);
    zr = document.createElement("canvas"); zr.width = c.width; zr.height = c.height; const z = zr.getContext("2d")!; z.drawImage(c, 0, 0); z.globalCompositeOperation = "destination-out"; const m = Math.min(c.width, c.height) * 0.16;
    for (const [x0, y0, x1, y1] of [[0, 0, m, 0], [c.width, 0, c.width - m, 0], [0, 0, 0, m], [0, c.height, 0, c.height - m]]) { const g = z.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i <= 8; i++) { const u = i / 8; g.addColorStop(u, `rgba(0,0,0,${1 - u * u * (3 - 2 * u)})`); } z.fillStyle = g; z.fillRect(0, 0, c.width, c.height); }
  }
  x.translate(SZ / 2, WY * kadr.y); x.rotate(-e.kat); x.scale(s, s); x.translate(-e.sx, -e.sy); x.drawImage(zr, 0, 0); return o;
}
export function rysujPrzejscie(c: CanvasRenderingContext2D, A: HTMLCanvasElement, B: HTMLCanvasElement, t: number, styl: "kurtyna" | "blysk") {
  const ob = (z: HTMLCanvasElement, s: number) => c.drawImage(z, (SZ - SZ * s) / 2, (WY - WY * s) * 0.42, SZ * s, WY * s), T = 1.7, d = 0.7, u = Math.max(0, Math.min(1, (t - T) / d)), e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, z = 1 + 0.018 * t;
  if (styl === "kurtyna") { ob(A, z); if (e > 0) { c.save(); c.beginPath(); c.rect(0, 0, SZ * e, WY); c.clip(); ob(B, z); c.restore(); if (e < 1) { const g = c.createLinearGradient(SZ * e - 60, 0, SZ * e + 8, 0); g.addColorStop(0, "rgba(255,240,244,0)"); g.addColorStop(1, "rgba(255,240,244,.95)"); c.fillStyle = g; c.fillRect(SZ * e - 60, 0, 68, WY); } } }
  else { ob(t < T + d / 2 ? A : B, z + Math.sin(u * Math.PI) * 0.08); const b = Math.max(0, 1 - Math.abs(t - T - d / 2) / 0.22); if (b > 0) { c.fillStyle = `rgba(255,244,246,${b})`; c.fillRect(0, 0, SZ, WY); } }
}
