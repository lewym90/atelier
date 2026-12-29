export class BladKamery extends Error {}
export async function otworzKamere(v: HTMLVideoElement, o: { przod?: boolean; dzwiek?: boolean; szer?: number; wys?: number } = {}): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new BladKamery("Ta przeglądarka nie daje dostępu do kamery.");
  let s: MediaStream;
  try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: o.przod === false ? { ideal: "environment" } : "user", width: { ideal: o.szer ?? 1920 }, height: { ideal: o.wys ?? 1080 }, frameRate: { ideal: 30 } }, audio: o.dzwiek ? { echoCancellation: true, noiseSuppression: true } : false }); }
  catch (e) { const n = (e as Error).name; throw new BladKamery(n === "NotAllowedError" ? (o.dzwiek ? "Zezwól na kamerę i mikrofon w ustawieniach telefonu, a potem otwórz ten ekran ponownie." : "Kamera jest zablokowana. Zezwól na nią w ustawieniach telefonu, a potem otwórz ten ekran ponownie.") : n === "NotFoundError" ? "Nie widzę kamery w tym urządzeniu." : "Kamera jest zajęta przez inną aplikację. Zamknij ją i spróbuj ponownie."); }
  v.srcObject = s; v.muted = true; v.playsInline = true;
  await new Promise<void>((ok) => { if (v.readyState >= 2 && v.videoWidth) ok(); else v.addEventListener("loadeddata", () => ok(), { once: true }); });
  await v.play().catch(() => {}); return s;
}
export const zamknijKamere = (s?: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());
