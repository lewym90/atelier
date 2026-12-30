/** Nakladanie makijazu na klatke. Wszystko w pelnej rozdzielczosci obrazu, na karcie graficznej. */
import siatka from "../gen/siatka.json";
import { hexToRgb, swiatloNa } from "./color";
import type { Kontury, Oko } from "./kontur";
import type { P } from "./fine";
import { PRODUCT_ORDER, type LookConfig } from "./look";
import * as S from "./shadery";
const T = siatka.t, W3 = siatka.w, NV = W3.length / 3;
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linHex = (h: string) => hexToRgb(h).map((v) => lin(v / 255));
const jas = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// powierzchnia trojkatow wzorcowej twarzy, do policzenia kata, pod jakim widac skore
const POLE = new Float32Array(T.length / 3); for (let i = 0; i < POLE.length; i++) { const [a, b, c] = [T[i * 3], T[i * 3 + 1], T[i * 3 + 2]].map((k) => [W3[k * 3], W3[k * 3 + 1], W3[k * 3 + 2]]), u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]); POLE[i] = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; }
export interface Opcje { lustro?: boolean; podzial?: number | null; /** Zostawia to, co juz jest po lewej stronie podzialu. */ dolozPrawa?: boolean }

export class Pracownia {
  private gl: WebGL2RenderingContext; private pr: Record<string, WebGLProgram> = {}; private lok = new Map<string, WebGLUniformLocation | null>();
  private kl: WebGLTexture; private pkt: WebGLTexture; private tex: Record<string, WebGLTexture> = {}; private fb: Record<string, WebGLFramebuffer> = {};
  private pusty: WebGLVertexArrayObject; private vaS: WebGLVertexArrayObject; private bufP: WebGLBuffer; private vaR: WebGLVertexArrayObject; private bufR: WebGLBuffer;
  private w = 0; private h = 0; private nw = 0; private nh = 0; private pol: boolean; private dane = new Float32Array(128 * 12 * 2); private wierz = new Float32Array(NV * 3);
  constructor(readonly plotno: HTMLCanvasElement) {
    const gl = plotno.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("Lustro nie działa w tej przeglądarce. Otwórz Atelier w Safari.");
    this.gl = gl; this.pol = !!(gl.getExtension("EXT_color_buffer_half_float") || gl.getExtension("EXT_color_buffer_float")); gl.getExtension("OES_texture_float_linear"); gl.getExtension("OES_texture_half_float_linear");
    for (const [n, v, f] of [["skora", S.WIERZCH_SIATKI, S.SKORA], ["usta", S.WIERZCH_PELNY, S.USTA], ["oko", S.WIERZCH_PELNY, S.OKO], ["rzesy", S.WIERZCH_RZES, S.RZESY], ["zbierz", S.WIERZCH_PELNY, S.ZBIERZ], ["rozmyj", S.WIERZCH_PELNY, S.ROZMYJ], ["calosc", S.WIERZCH_PELNY, S.CALOSC]] as const) this.pr[n] = this.program(v, f);
    this.kl = this.nowa(gl.LINEAR); this.pkt = this.nowa(gl.NEAREST); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.pusty = gl.createVertexArray()!; this.vaS = gl.createVertexArray()!; gl.bindVertexArray(this.vaS); this.bufP = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufP); gl.bufferData(gl.ARRAY_BUFFER, this.wierz.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 12, 8);
    const bw = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, bw); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(W3), gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); const bi = gl.createBuffer()!; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(T), gl.STATIC_DRAW);
    this.vaR = gl.createVertexArray()!; gl.bindVertexArray(this.vaR); this.bufR = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufR); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8); gl.bindVertexArray(null);
  }
  private program(v: string, f: string): WebGLProgram {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [t, z] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(t)!; gl.shaderSource(s, z); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { console.error(gl.getShaderInfoLog(s)); throw new Error("Lustro nie uruchomiło się na tym telefonie. Zaktualizuj system i spróbuj ponownie."); } gl.attachShader(p, s); gl.deleteShader(s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { console.error(gl.getProgramInfoLog(p)); throw new Error("Lustro nie uruchomiło się na tym telefonie. Zaktualizuj system i spróbuj ponownie."); }
    return p;
  }
  private nowa(f: number) { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  private cel(n: string, tx: string[], w: number, h: number, pol = false) {
    const gl = this.gl; if (!this.fb[n]) this.fb[n] = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[n]);
    tx.forEach((t, i) => { if (!this.tex[t]) this.tex[t] = this.nowa(gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, this.tex[t]); if (pol && this.pol) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, this.tex[t], 0); });
    gl.drawBuffers(tx.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  }
  private wymiar(w: number, h: number) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.plotno.width = w; this.plotno.height = h; const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0); this.cel("skora", ["skora"], w >> 1, h >> 1); this.cel("usta", ["usta"], w, h); this.cel("oko", ["o1", "o2"], w, h);
    if (!this.fb.rzesy) this.fb.rzesy = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.rzesy); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex.o2, 0);
  }
  private u(p: string, n: string) { const k = p + n; if (!this.lok.has(k)) this.lok.set(k, this.gl.getUniformLocation(this.pr[p], n)); return this.lok.get(k)!; }
  private daj(p: string, t: Record<string, WebGLTexture>) { const gl = this.gl; Object.entries(t).forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(this.u(p, n), i); }); }
  private pelny() { this.gl.bindVertexArray(this.pusty); this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  private okno(p: P[], zapas: number) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } a = Math.max(0, Math.floor(a - zapas)); b = Math.max(0, Math.floor(b - zapas)); c = Math.min(this.w, Math.ceil(c + zapas)); d = Math.min(this.h, Math.ceil(d + zapas)); this.gl.enable(this.gl.SCISSOR_TEST); this.gl.scissor(a, b, Math.max(0, c - a), Math.max(0, d - b)); }

  maluj(zr: TexImageSource, w: number, h: number, pts: ArrayLike<number> | null, k: Kontury | null, look: LookConfig, o: Opcje = {}) {
    const gl = this.gl; if (gl.isContextLost()) return; this.wymiar(w, h);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.kl); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, zr);
    const jest = !!(pts && k && PRODUCT_ORDER.some((n) => look[n].intensity > 0));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, jest ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (jest) gl.generateMipmap(gl.TEXTURE_2D);
    if (jest) this.maski(pts!, k!, look, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(this.pr.calosc); const U = (n: string) => this.u("calosc", n);
    gl.uniform1f(U("uLustro"), o.lustro ? 1 : 0); gl.uniform1f(U("uPodzial"), o.podzial ?? -1); gl.uniform1f(U("uJest"), jest ? 1 : 0); gl.uniform2f(U("uWym"), w, h); gl.uniform1f(U("uOdrzuc"), o.dolozPrawa ? 1 : 0); gl.uniform1f(U("uOmbre"), look.shape.ombre);
    if (jest) {
      const s = this.swiatlo(k!); gl.uniform1f(U("uIod"), k!.iod); gl.uniform3fv(U("uCera"), k!.skora); gl.uniform3fv(U("uWarga"), k!.warga); gl.uniform1f(U("uWargaP"), k!.wargaP); gl.uniform3fv(U("uSwiatlo"), s.barwa); gl.uniform1f(U("uEks"), s.eks);
      gl.uniform3fv(U("uK[0]"), PRODUCT_ORDER.flatMap((n) => linHex(look[n].color))); gl.uniform1fv(U("uI[0]"), PRODUCT_ORDER.map((n) => look[n].intensity)); gl.uniform1i(U("uFin"), { matte: 0, satin: 1, gloss: 2 }[look.lipstick.finish]);
      gl.uniform2fv(U("uSr"), k!.srodekUst); gl.uniform2fv(U("uOs"), k!.os); gl.uniform2fv(U("uDol"), k!.dol); gl.uniform1f(U("uPol"), k!.polUst); gl.uniform4fv(U("uOkoA[0]"), k!.oczy.flatMap((e) => [...e.gora[0], ...e.os]));
    }
    this.daj("calosc", { uKl: this.kl, uSk: this.tex.skora, uUs: this.tex.usta, uO1: this.tex.o1, uO2: this.tex.o2, uNi: this.tex.ni ?? this.tex.skora }); this.pelny();
  }
  /** Jasnosc i barwa swiatla na twarzy: ta sama szminka w cieniu jest ciemniejsza, a przy zarowce cieplejsza. */
  private swiatlo(k: Kontury) { return swiatloNa(k.skora); }

  private maski(pts: ArrayLike<number>, k: Kontury, look: LookConfig, w: number, h: number) {
    const gl = this.gl, d = this.dane, wstaw = (r: number, p: P[]) => p.forEach((q, i) => { d[(r * 128 + i) * 2] = q[0]; d[(r * 128 + i) * 2 + 1] = q[1]; });
    wstaw(0, k.usta); wstaw(1, k.wew); k.oczy.forEach((e, i) => { wstaw(2 + i, e.gora); wstaw(4 + i, e.dol); wstaw(6 + i, e.brew); wstaw(8 + i, e.kreska); wstaw(10 + i, e.brewObrys); });
    gl.bindTexture(gl.TEXTURE_2D, this.pkt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 128, 12, 0, gl.RG, gl.FLOAT, d);
    // kat patrzenia na skore w kazdym punkcie siatki
    const g = this.wierz, suma = new Float32Array(NV), ile = new Float32Array(NV), sk = 8.891718 / k.iod; let znak = 0; const pt = new Float32Array(T.length / 3);
    for (let i = 0; i < pt.length; i++) { const a = T[i * 3] * 2, b = T[i * 3 + 1] * 2, c = T[i * 3 + 2] * 2; pt[i] = ((pts[b] - pts[a]) * (pts[c + 1] - pts[a + 1]) - (pts[b + 1] - pts[a + 1]) * (pts[c] - pts[a])) / 2; znak += pt[i]; }
    for (let i = 0; i < pt.length; i++) { const v = (pt[i] * Math.sign(znak) * sk * sk) / POLE[i]; for (let j = 0; j < 3; j++) { suma[T[i * 3 + j]] += v; ile[T[i * 3 + j]]++; } }
    // wygladzenie kata miedzy sasiadami, zeby brzeg policzka gasl lagodnie, a nie trojkatami
    for (let i = 0; i < NV; i++) suma[i] = Math.max(0, suma[i] / ile[i]); for (let r = 0; r < 3; r++) { const n = new Float32Array(NV), m = new Float32Array(NV); for (let i = 0; i < T.length; i += 3) for (let j = 0; j < 3; j++) { const v = T[i + j]; n[v] += Math.min(suma[T[i + ((j + 1) % 3)]], suma[v] + 0.1) + Math.min(suma[T[i + ((j + 2) % 3)]], suma[v] + 0.1); m[v] += 2; } for (let i = 0; i < NV; i++) suma[i] = 0.4 * suma[i] + (0.6 * n[i]) / m[i]; }
    for (let i = 0; i < NV; i++) { g[i * 3] = pts[i * 2]; g[i * 3 + 1] = pts[i * 2 + 1]; g[i * 3 + 2] = Math.max(0, Math.min(1.2, suma[i])); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g);
    const czysc = (n: string, W: number, H: number) => { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[n]); gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
    czysc("skora", w >> 1, h >> 1); gl.useProgram(this.pr.skora); gl.uniform2f(this.u("skora", "uWym"), w, h); gl.uniform1i(this.u("skora", "uRoz"), { jablka: 0, uniesiony: 1, slonce: 2 }[look.shape.roz]); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(znak > 0 ? gl.CCW : gl.CW); gl.bindVertexArray(this.vaS); gl.drawElements(gl.TRIANGLES, T.length, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE);

    czysc("usta", w, h); gl.useProgram(this.pr.usta); this.daj("usta", { uPkt: this.pkt }); gl.uniform2f(this.u("usta", "uWym"), w, h); gl.uniform1f(this.u("usta", "uIod"), k.iod); gl.uniform1i(this.u("usta", "uNz"), k.usta.length); gl.uniform1i(this.u("usta", "uNw"), k.wew.length); gl.uniform1f(this.u("usta", "uOtw"), k.otwarte); gl.uniform2fv(this.u("usta", "uSr"), k.srodekUst); gl.uniform2fv(this.u("usta", "uDol"), k.dol); gl.uniform2fv(this.u("usta", "uOsU"), k.os); gl.uniform1f(this.u("usta", "uPolU"), k.polUst); gl.uniform1f(this.u("usta", "uPow"), look.shape.powiekszenie);
    this.okno(k.usta, k.iod * 0.06); this.pelny();

    czysc("oko", w, h); gl.useProgram(this.pr.oko); this.daj("oko", { uPkt: this.pkt }); gl.uniform2f(this.u("oko", "uWym"), w, h); gl.uniform1f(this.u("oko", "uIod"), k.iod); gl.uniform1i(this.u("oko", "uCien"), { miekki: 0, smoky: 1, zewnetrzny: 2 }[look.shape.cien]); gl.uniform1f(this.u("oko", "uWysC"), look.shape.wysCienia); gl.uniform1f(this.u("oko", "uKacik"), look.corner.intensity > 0 ? 1 : 0);
    k.oczy.forEach((e, i) => { gl.uniform1i(this.u("oko", "uK"), i); gl.uniform2fv(this.u("oko", "uOs"), e.os); gl.uniform2fv(this.u("oko", "uGora"), e.wgore); gl.uniform1f(this.u("oko", "uDl"), e.dl); this.okno([...e.gora, ...e.dol, ...e.brewObrys, ...e.kreska], k.iod * 0.07); this.pelny(); });
    gl.disable(gl.SCISSOR_TEST);
    if (look.lashes.intensity > 0) {
      const r = rzesy(k, Math.min(1, look.lashes.intensity), look.shape.dlRzes); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.rzesy); gl.useProgram(this.pr.rzesy); gl.uniform2f(this.u("rzesy", "uWym"), w, h); gl.bindVertexArray(this.vaR); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufR); gl.bufferData(gl.ARRAY_BUFFER, r, gl.DYNAMIC_DRAW);
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.colorMask(true, false, false, false); gl.drawArrays(gl.TRIANGLES, 0, r.length / 4); gl.colorMask(true, true, true, true); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
    }
    // szerokie swiatlo skory: oczy maja wtedy ok. 40 pikseli rozstawu
    const s = Math.min(0.5, 40 / k.iod), nw = Math.max(8, Math.ceil((w * s) / 16) * 16), nh = Math.max(8, Math.ceil((h * s) / 16) * 16); if (nw !== this.nw || nh !== this.nh) { this.nw = nw; this.nh = nh; this.cel("ni", ["ni"], nw, nh, true); this.cel("ni2", ["ni2"], nw, nh, true); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.ni); gl.viewport(0, 0, nw, nh); gl.useProgram(this.pr.zbierz); gl.uniform1f(this.u("zbierz", "uLod"), Math.max(0, Math.log2(w / nw))); gl.uniform3fv(this.u("zbierz", "uCera"), k.skora); this.daj("zbierz", { uKl: this.kl, uSk: this.tex.skora, uUs: this.tex.usta, uO2: this.tex.o2 }); this.pelny();
    for (const [c, z, x, y] of [["ni2", "ni", 1 / nw, 0], ["ni", "ni2", 0, 1 / nh]] as const) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[c]); gl.useProgram(this.pr.rozmyj); gl.uniform2f(this.u("rozmyj", "uKrok"), x, y); this.daj("rozmyj", { uT: this.tex[z] }); this.pelny(); }
  }
  zwolnij() { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}

/** Rzesy: cienkie, zwezane wloski, zebrane w kepki po dwa, trzy. Kazdy lekko inny, ale staly miedzy klatkami. */
const los = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
function rzesy(k: Kontury, moc: number, dlR: number): Float32Array {
  const o: number[] = [], I = k.iod, kawalki = 9;
  const wlos = (b: P, os: P, g: P, bok: number, wys: number, L: number, gr: number, kr: number) => {
    // najpierw w dol i na zewnatrz, potem wywiniecie ku gorze
    const pk = (s: number): P => { const x = bok * (s * 0.85 + 0.15 * s * s) * L, y = (wys > 0 ? -0.1 * s * (1 - s) * 2 + wys * Math.pow(s, 1.55) : wys * s) * L; return [b[0] + os[0] * x + g[0] * y, b[1] + os[1] * x + g[1] * y]; };
    let p0 = pk(0);
    for (let i = 0; i < kawalki; i++) {
      const p1 = pk((i + 1) / kawalki), dx = p1[0] - p0[0], dy = p1[1] - p0[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, t0 = i / kawalki, t1 = (i + 1) / kawalki, sz = (t: number) => Math.max(1.15, gr * (1 - Math.pow(t, 1.5) * 0.8) + 0.5), kk = (t: number) => kr * (1 - Math.pow(t, 3) * 0.75) * Math.min(1, (gr * (1 - Math.pow(t, 1.5) * 0.8) + 0.5) / 1.15), a = sz(t0), c = sz(t1);
      const A = [p0[0] + nx * a, p0[1] + ny * a, 1, kk(t0)], B = [p0[0] - nx * a, p0[1] - ny * a, -1, kk(t0)], C = [p1[0] + nx * c, p1[1] + ny * c, 1, kk(t1)], D = [p1[0] - nx * c, p1[1] - ny * c, -1, kk(t1)];
      o.push(...A, ...B, ...C, ...B, ...D, ...C); p0 = p1;
    }
  };
  k.oczy.forEach((e: Oko, ko) => {
    const n = 42, zam = Math.max(-0.7, Math.min(1, (e.otwarcie - 0.1) / 0.16)), na = (l: P[], t: number): P => { const f = Math.max(0, Math.min(1, t)) * (l.length - 1), j = Math.min(l.length - 2, Math.floor(f)), r = f - j; return [l[j][0] + (l[j + 1][0] - l[j][0]) * r, l[j][1] + (l[j + 1][1] - l[j][1]) * r]; };
    for (let i = 0; i < n; i++) {
      // kepki roznej szerokosci: wlosy wychodza osobno, a czubki schodza sie razem
      const s = i + ko * 71, t0 = 0.15, kep = Math.floor(i / 2.7 + los(ko + 5) * 0.8), t = Math.min(1, t0 + ((1 - t0) * (i + (los(s) - 0.5) * 1.1)) / (n - 1)), tk = t0 + ((1 - t0) * (kep * 2.7 + 1.35)) / (n - 1) + (los(kep + ko * 31 + 300) - 0.5) * 0.02, b = na(e.gora, t);
      const prof = 0.3 + 0.7 * Math.pow(Math.sin(Math.min(1, t * 0.74 + 0.03) * Math.PI), 1.2), dlug = 0.62 + 0.3 * los(s + 40) + 0.22 * los(kep + ko * 17 + 400);
      const L = I * 0.072 * dlR * prof * dlug * (0.62 + 0.38 * moc), bok = -0.55 + 1.5 * t + (tk - t) * 7 + (los(s + 80) - 0.5) * 0.16;
      wlos(b, e.os, e.wgore, bok, (0.9 - 0.25 * Math.abs(t - 0.5) + (los(s + 160) - 0.5) * 0.2) * zam, L, I * 0.0027 * (0.65 + 0.6 * los(s + 120)), 0.62 + 0.38 * los(s + 500));
    }
    if (moc > 0.55) for (let i = 0; i < 19; i++) { const t = 0.3 + (0.68 * (i + (los(i + 200 + ko * 50) - 0.5) * 1.2)) / 18, b = na(e.dol, t); wlos(b, e.os, e.wgore, -0.2 + 0.95 * t + (los(i + 240) - 0.5) * 0.3, -0.7, I * 0.021 * (0.5 + 0.7 * los(i + 260 + ko * 9)), I * 0.0014, 0.5 * (moc - 0.35)); }
  });
  return new Float32Array(o);
}
