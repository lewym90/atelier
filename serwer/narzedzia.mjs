// Czyste funkcje bez sieci i bazy: da sie je sprawdzic testami.
export const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')
  .replace(/[^a-z0-9%]+/g, ' ').trim();
/** Czy cytat naprawde stoi w tekscie zrodla. Drobne roznice w interpunkcji nie przeszkadzaja. */
export function cytatPrawdziwy(cytat, tekst) {
  const c = norm(cytat), t = norm(tekst);
  if (c.length < 18 || c.split(' ').length < 4) return false;
  if (t.includes(c)) return true;
  // model czasem obcina srodek wielokropkiem
  const cz = String(cytat).split(/\s*(?:\.{3}|…)\s*/).map(norm).filter((x) => x.length >= 18);
  return cz.length > 1 && cz.every((x) => t.includes(x));
}
export function domena(u) { try { return new URL(u).hostname.replace(/^(www|m|pl|en)\./, ''); } catch { return ''; } }
/** Werdykt liczy program, a nie AI. Jeden autor albo jedna strona to jeden glos. */
export function werdykt(dowody) {
  const glos = new Map();
  for (const d of dowody) {
    const k = d.autor || d.domena; if (!k) continue;
    const p = glos.get(k) || { test: false, podobny: 0, rozny: 0, reklama: false };
    if (d.typ === 'test') p.test = true;
    if (d.typ === 'reklama') p.reklama = true;
    if (d.ocena === 'podobny') p.podobny++; else if (d.ocena === 'rozny') p.rozny++;
    glos.set(k, p);
  }
  const g = [...glos.values()], uczc = g.filter((x) => !x.reklama), testy = uczc.filter((x) => x.test);
  const za = testy.filter((x) => x.podobny > x.rozny).length, przeciw = testy.filter((x) => x.rozny >= x.podobny && x.rozny > 0).length;
  const licz = { testy_za: za, testy_przeciw: przeciw, glosy: g.length, reklamy: g.length - uczc.length };
  let w = null;
  if ((przeciw >= 2 && przeciw >= za) || (przeciw && !za)) w = 'odradzany';
  else if (za >= 3 && przeciw * 3 < za) w = 'potwierdzony';
  else if (za >= 1 || uczc.filter((x) => x.podobny > 0).length >= 3) w = 'obiecujacy';
  else if (g.length) w = 'popularny';
  return { werdykt: w, ...licz };
}
export function htmlNaTekst(h) {
  const enc = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', oacute: 'ó', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
  return String(h || '').replace(/<(script|style|noscript|svg|nav|footer|form)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => znak(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => znak(Number(x)))
    .replace(/&([a-z]+);/gi, (m, n) => enc[n.toLowerCase()] ?? m).replace(/[ \t\r]+/g, ' ').replace(/\n\s*/g, '\n').trim();
}
const znak = (n) => { try { return String.fromCodePoint(n); } catch { return ' '; } };
/** Wycina z dlugiego tekstu fragmenty wokol szukanych slow. */
export function okna(tekst, slowa, ile = 4200, promien = 420) {
  const t = String(tekst || ''); if (t.length <= ile) return t;
  const n = t.toLowerCase(), zak = [];
  for (const s of slowa.map((x) => x.toLowerCase()).filter((x) => x.length > 2)) for (let i = n.indexOf(s); i >= 0 && zak.length < 60; i = n.indexOf(s, i + s.length + promien)) zak.push([Math.max(0, i - promien), Math.min(t.length, i + promien)]);
  if (!zak.length) return t.slice(0, ile);
  zak.sort((a, b) => a[0] - b[0]);
  const sc = [zak[0]]; for (const z of zak.slice(1)) { const o = sc[sc.length - 1]; if (z[0] <= o[1]) o[1] = Math.max(o[1], z[1]); else sc.push(z); }
  let w = ''; for (const [a, b] of sc) { if (w.length + b - a > ile) break; w += (w ? '\n[…]\n' : '') + t.slice(a, b); }
  return w || t.slice(sc[0][0], sc[0][0] + ile);
}
export function vttNaTekst(v) {
  const o = []; for (const l of String(v || '').split(/\r?\n/)) {
    if (!l || /^(WEBVTT|Kind:|Language:|NOTE)/.test(l) || l.includes('-->') || /^\d+$/.test(l)) continue;
    const c = l.replace(/<[^>]+>/g, '').trim(); if (c && c !== o[o.length - 1]) o.push(c);
  } return o.join(' ');
}
const CENNIK = [[/flash-lite/, 0.3, 2.5], [/flash/, 1.5, 7.5], [/./, 2, 12]]; // USD za milion tokenow, stawki od 1.01.2027
export function koszt(model, uz = {}) {
  const [, a, b] = CENNIK.find(([r]) => r.test(model));
  return ((uz.promptTokenCount || 0) * a + ((uz.candidatesTokenCount || 0) + (uz.thoughtsTokenCount || 0)) * b) / 1e6;
}
/** Trend przechodzi dopiero z potwierdzonym cytatem u co najmniej dwoch wydawcow. */
export function przesiejTrendy(lista, zrodla) {
  const w = [];
  for (const t of lista || []) {
    const ok = [], byly = new Set();
    for (const c of t.cytaty || []) {
      const z = zrodla[c.zrodlo]; if (!z || byly.has(z.domena) || !cytatPrawdziwy(c.cytat, z.tekst)) continue;
      byly.add(z.domena); ok.push({ url: z.url, tytul: z.tytul, domena: z.domena });
    }
    if (ok.length >= 2) w.push({ nazwa: String(t.nazwa).slice(0, 80), opis: String(t.opis || '').slice(0, 400), czesc: t.czesc, kolor: /^#[0-9a-f]{6}$/i.test(t.kolor || '') ? t.kolor : null, jak: String(t.jak || '').slice(0, 400), zrodla: ok });
  } return w;
}
export function polacz(stare, nowe, dzis) {
  const m = new Map((stare || []).map((t) => [norm(t.nazwa), t]));
  for (const n of nowe) {
    const k = norm(n.nazwa), s = m.get(k);
    if (!s) { m.set(k, { ...n, od: dzis, widziany: dzis, historia: [[dzis, n.zrodla.length]] }); continue; }
    const z = new Map([...s.zrodla, ...n.zrodla].map((x) => [x.url, x]));
    m.set(k, { ...s, ...n, zrodla: [...z.values()].slice(-12), od: s.od, widziany: dzis, historia: [...(s.historia || []), [dzis, n.zrodla.length]].slice(-12) });
  }
  const dni = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
  return [...m.values()].filter((t) => dni(t.widziany, dzis) < 45).map((t) => {
    const h = t.historia || [], a = h.at(-1)?.[1] || 0, b = h.at(-2)?.[1] ?? null;
    return { ...t, stan: dni(t.widziany, dzis) > 14 ? 'opada' : dni(t.od, dzis) < 10 ? 'nowy' : b !== null && a > b ? 'rosnie' : 'trwa' };
  }).sort((x, y) => y.zrodla.length - x.zrodla.length);
}
