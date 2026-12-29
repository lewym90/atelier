import { rgbToLab } from "../engine/color";
import { activeProducts, maFine, type LookConfig } from "../engine/look";
import { buildMasks, PROC_MAX_SIDE, PROC_MAX_SIDE_LIVE, processingSize, type MaskSet } from "../engine/masks";
import { glossPercentiles } from "../engine/pigment";
import { createRenderer, type GlossInputs, type Renderer } from "../engine/renderer";
import { rysujFine } from "../engine/fine";

function sredniaL(px: Float32Array, m: Float32Array): number {
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < m.length; i += 2) if (m[i] > 0.6) { r += px[i * 4]; g += px[i * 4 + 1]; b += px[i * 4 + 2]; n++; }
  return n < 8 ? 0 : rgbToLab([r / n, g / n, b / n])[0];
}

export class Malarz {
  readonly plotno: HTMLCanvasElement;
  private r: Renderer;
  private fine = document.createElement("canvas");
  private maly = document.createElement("canvas");
  constructor(plotno?: HTMLCanvasElement) {
    this.plotno = plotno ?? document.createElement("canvas");
    const r = createRenderer(this.plotno);
    if (!r) throw new Error("Lustro nie działa w tej przeglądarce. Otwórz Atelier w Safari.");
    this.r = r;
  }
  maluj(zr: HTMLVideoElement | HTMLCanvasElement, w: number, h: number, pts: ArrayLike<number> | null, look: LookConfig,
    opcje: { lustro?: boolean; podzial?: number | null; dokladnie?: boolean } = {}) {
    if (this.plotno.width !== w || this.plotno.height !== h) this.r.resize(w, h);
    let maski: MaskSet = { quality: "live", width: 1, height: 1, scale: 1, interocular: 1, masks: {} };
    const gloss: GlossInputs = {};
    let fine: HTMLCanvasElement | null = null;
    if (pts) {
      const jakosc = opcje.dokladnie ? "exact" : "live";
      maski = buildMasks(pts, w, h, activeProducts(look), jakosc, look.shape);
      if (maFine(look)) { rysujFine(this.fine, pts, w, h, look); fine = this.fine; }
      const naGloss = look.highlighter.intensity > 0 || look.lipstick.intensity > 0;
      if (naGloss) {
        const s = processingSize(w, h, opcje.dokladnie ? PROC_MAX_SIDE : PROC_MAX_SIDE_LIVE);
        this.maly.width = s.width; this.maly.height = s.height;
        const c = this.maly.getContext("2d", { willReadFrequently: true })!;
        c.drawImage(zr, 0, 0, s.width, s.height);
        const px = Float32Array.from(c.getImageData(0, 0, s.width, s.height).data);
        if (look.highlighter.intensity > 0 && maski.masks.highlighter) gloss.highlighter = glossPercentiles(px, maski.masks.highlighter);
        if (look.lipstick.intensity > 0 && maski.masks.lipstick) gloss.lipMean = sredniaL(px, maski.masks.lipstick);
        if (look.lipstick.finish === "gloss" && maski.masks.lipstick) gloss.lipstick = glossPercentiles(px, maski.masks.lipstick);
      }
    }
    this.r.render(zr, fine, maski, look, gloss, { mirror: opcje.lustro, splitX: opcje.podzial ?? null });
  }
  zwolnij() { this.r.dispose(); }
}
let wspolny: Malarz | null = null;
/** Pomalowana kopia zdjecia. Jeden ukryty malarz obsluguje wszystkie miniatury. */
export function pomaluj(zr: HTMLCanvasElement, pts: ArrayLike<number>, look: LookConfig, maks = 900): HTMLCanvasElement {
  wspolny ??= new Malarz();
  const s = Math.min(1, maks / Math.max(zr.width, zr.height));
  const m = document.createElement("canvas"); m.width = Math.round(zr.width * s); m.height = Math.round(zr.height * s);
  m.getContext("2d")!.drawImage(zr, 0, 0, m.width, m.height);
  wspolny.maluj(m, m.width, m.height, Array.from(pts, (v) => v * s), look, { dokladnie: true });
  const w = document.createElement("canvas"); w.width = m.width; w.height = m.height;
  w.getContext("2d")!.drawImage(wspolny.plotno, 0, 0);
  return w;
}
