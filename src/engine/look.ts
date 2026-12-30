/**
 * Makijaz jako dane. Ksztalt wywodzi sie z Carmine (MIT, Safdar Hussain),
 * rozszerzony o bronzer, blysk, konturowke, rzesy oraz uklad cieni, rozu i kreski.
 */
/** Gdzie leza cien, roz oraz jaki ksztalt ma kreska. */
export interface Shape { cien: "miekki" | "smoky" | "zewnetrzny"; roz: "jablka" | "uniesiony" | "slonce"; kreska: "delikatna" | "klasyczna" | "kocia";
  /** Dokladne ustawienia. 1 znaczy tyle, co w wybranym ksztalcie. */
  grubosc: number; dlugosc: number; unies: number; wysCienia: number; powiekszenie: number; ombre: number; dlRzes: number }
export const DEFAULT_SHAPE: Shape = { cien: "miekki", roz: "jablka", kreska: "klasyczna", grubosc: 1, dlugosc: 1, unies: 0, wysCienia: 1, powiekszenie: 0, ombre: 0, dlRzes: 1 };

export type Finish = "matte" | "satin" | "gloss";
/** `nazwa` jest tylko wtedy, gdy kolor pochodzi od konkretnego kosmetyku. */
export interface ProductConfig { color: string; intensity: number; finish: Finish; nazwa?: string }

export const PRODUCT_ORDER = ["base", "contour", "blush", "highlighter", "eyeshadow", "shimmer", "eyeliner", "lashes", "brows", "lipliner", "lipstick", "corner"] as const;
export type ProductName = (typeof PRODUCT_ORDER)[number];

export type LookConfig = Record<ProductName, ProductConfig> & { shape: Shape };

const p = (color: string, intensity = 0, finish: Finish = "satin"): ProductConfig => ({ color, intensity, finish });
export function pusty(): LookConfig {
  return {
    base: p("#E3BFA6"), contour: p("#9A6B52"), blush: p("#D9707C"), highlighter: p("#F6E2D3"), eyeshadow: p("#9B6A5E", 0, "matte"),
    shimmer: p("#F0D9C4"), eyeliner: p("#1D1114"), lashes: p("#17100F"), brows: p("#4B362B"), lipliner: p("#9C4A4C"),
    lipstick: p("#B5484F", 0, "matte"), corner: p("#5A3B34"), shape: { ...DEFAULT_SHAPE },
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
export const NAZWY: Record<ProductName, string> = {
  base: "Podkład", lipstick: "Pomadka", lipliner: "Konturówka", corner: "Cień w kąciku", eyeshadow: "Cień", shimmer: "Błysk", eyeliner: "Kreska", lashes: "Rzęsy",
  brows: "Brwi", blush: "Róż", contour: "Bronzer", highlighter: "Rozświetlacz",
};
