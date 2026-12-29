/**
 * Makijaz jako dane. Ksztalt wywodzi sie z Carmine (MIT, Safdar Hussain),
 * rozszerzony o bronzer, blysk, konturowke, rzesy oraz uklad cieni, rozu i kreski.
 */
import constants from "../gen/constants.json";
import { DEFAULT_SHAPE, type Shape } from "./masks";

export type Finish = "matte" | "satin" | "gloss";
export interface ProductConfig { color: string; intensity: number; finish: Finish }

/** Produkty z miekka maska, w kolejnosci nakladania. */
export const MASKED = ["contour", "blush", "highlighter", "eyeshadow", "shimmer", "brows", "lipstick"] as const;
export type MaskedProduct = (typeof MASKED)[number];
export const PRODUCT_ORDER = ["contour", "blush", "highlighter", "eyeshadow", "shimmer", "eyeliner", "lashes", "brows", "lipliner", "lipstick"] as const;
export type ProductName = (typeof PRODUCT_ORDER)[number];

export type LookConfig = Record<ProductName, ProductConfig> & { shape: Shape };

const PULL = constants.pigment.lightness_pull;
export function lightnessPullFor(product: ProductName, finish: Finish): number {
  switch (product) {
    case "blush": return PULL.blush;
    case "highlighter": return PULL.highlighter;
    case "eyeshadow": return PULL.eyeshadow;
    case "brows": return PULL.brows;
    case "contour": return 0.24;
    case "shimmer": return 0.3;
    case "lipliner": return 0.4;
    case "lipstick": return finish === "matte" ? PULL.lipstick_matte : PULL.lipstick_satin;
    default: return 0;
  }
}

const p = (color: string, intensity = 0, finish: Finish = "satin"): ProductConfig => ({ color, intensity, finish });
export function pusty(): LookConfig {
  return {
    contour: p("#9A6B52"), blush: p("#D9707C"), highlighter: p("#F6E2D3"), eyeshadow: p("#9B6A5E", 0, "matte"),
    shimmer: p("#F0D9C4"), eyeliner: p("#1D1114"), lashes: p("#17100F"), brows: p("#4B362B"), lipliner: p("#9C4A4C"),
    lipstick: p("#B5484F"), shape: { ...DEFAULT_SHAPE },
  };
}
export function look(czesc: Partial<Record<ProductName, [string, number, Finish?]>>, shape: Partial<Shape> = {}): LookConfig {
  const l = pusty();
  for (const [k, v] of Object.entries(czesc)) l[k as ProductName] = p(v![0], v![1], v![2] ?? l[k as ProductName].finish);
  l.shape = { ...l.shape, ...shape };
  return l;
}
export const kopia = (l: LookConfig): LookConfig => JSON.parse(JSON.stringify(l));
/** Uzupelnia look zapisany w starszej wersji. */
export function napraw(l: Partial<LookConfig> | null | undefined): LookConfig {
  const b = pusty();
  if (!l) return b;
  for (const n of PRODUCT_ORDER) if (l[n]) b[n] = { ...b[n], ...l[n] };
  b.shape = { ...b.shape, ...(l.shape ?? {}) };
  return b;
}
export function activeProducts(l: LookConfig): Set<string> {
  const s = new Set<string>();
  for (const n of MASKED) if (l[n].intensity > 0) s.add(n);
  return s;
}
export const maFine = (l: LookConfig) => l.eyeliner.intensity > 0 || l.lipliner.intensity > 0 || l.lashes.intensity > 0;
export const NAZWY: Record<ProductName, string> = {
  lipstick: "Pomadka", lipliner: "Konturówka", eyeshadow: "Cień", shimmer: "Błysk", eyeliner: "Kreska", lashes: "Rzęsy",
  brows: "Brwi", blush: "Róż", contour: "Bronzer", highlighter: "Rozświetlacz",
};
