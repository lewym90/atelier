import { konturyTwarzy, type Kontury, type Pamiec } from "../engine/kontur";
import { PRODUCT_ORDER, type LookConfig } from "../engine/look";
import { Pracownia } from "../engine/malowanie";
export class Malarz {
  readonly plotno: HTMLCanvasElement; private p: Pracownia; private pam: Pamiec = {}; private st: { k: Kontury; pts: unknown; zr: unknown; kr: string } | null = null;
  constructor(plotno?: HTMLCanvasElement) { this.plotno = plotno ?? document.createElement("canvas"); this.p = new Pracownia(this.plotno); }
  maluj(zr: HTMLVideoElement | HTMLCanvasElement, w: number, h: number, pts: ArrayLike<number> | null, look: LookConfig, opcje: { lustro?: boolean; podzial?: number | null; dokladnie?: boolean } = {}) {
    let k: Kontury | null = null;
    if (!pts) this.pam = {};
    else if (PRODUCT_ORDER.some((n) => look[n].intensity > 0)) {
      if (opcje.dokladnie && this.st && this.st.zr === zr && this.st.pts === pts && this.st.kr === look.shape.kreska) k = this.st.k;
      else { k = konturyTwarzy(zr, pts, w, h, look.shape, this.pam, !opcje.dokladnie); if (opcje.dokladnie) this.st = { k, pts, zr, kr: look.shape.kreska }; }
    }
    this.p.maluj(zr, w, h, pts, k, look, { lustro: opcje.lustro, podzial: opcje.podzial });
  }
  zwolnij() { this.p.zwolnij(); }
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
