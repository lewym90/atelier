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
// ---------- ceny ----------
// Cene czyta program z danych produktu (schema.org), ktore sklep sam umieszcza na stronie. AI cen nie podaje, wiec nie ma jak ich zmyslic.
export const SKLEPY = { 'rossmann.pl': 'Rossmann', 'hebe.pl': 'Hebe', 'superpharm.pl': 'Super-Pharm', 'super-pharm.pl': 'Super-Pharm', 'notino.pl': 'Notino', 'sephora.pl': 'Sephora', 'douglas.pl': 'Douglas', 'cocolita.pl': 'Cocolita', 'ezebra.pl': 'eZebra', 'makeup.pl': 'Makeup.pl', 'doz.pl': 'DOZ', 'drogerienatura.pl': 'Drogerie Natura', 'kontigo.com.pl': 'Kontigo', 'minti.pl': 'MintiShop', 'mintishop.pl': 'MintiShop', 'lyko.com': 'Lyko', 'gemini.pl': 'Gemini', 'ziko.pl': 'Ziko', 'allegro.pl': 'Allegro', 'amazon.pl': 'Amazon', 'kaufland.pl': 'Kaufland', 'empik.com': 'Empik', 'erli.pl': 'Erli', 'goldenrose.pl': 'Golden Rose', 'inglot.pl': 'Inglot', 'inglotcosmetics.com': 'Inglot', 'maccosmetics.pl': 'MAC', 'ceneo.pl': 'Ceneo' };
const TARGOWISKA = /(^|\.)(allegro\.pl|amazon\.pl|kaufland\.pl|empik\.com|erli\.pl)$/, POROWNYWARKI = /(^|\.)(ceneo\.pl|skapiec\.pl|okazje\.info\.pl|idealo\.pl)$/, UZYWANE = /(^|\.)(olx\.pl|vinted\.pl|allegrolokalnie\.pl)$/;
export const sklepZ = (d) => { const k = Object.keys(SKLEPY).find((x) => d === x || d.endsWith('.' + x)); return { nazwa: k ? SKLEPY[k] : d, znany: !!k, targowisko: TARGOWISKA.test(d), porownywarka: POROWNYWARKI.test(d), uzywane: UZYWANE.test(d) }; };
export function kwota(x) {
  if (typeof x === 'number') return x > 0 && x < 1e5 ? Math.round(x * 100) / 100 : null;
  let s = String(x ?? '').replace(/[\s\u00a0\u202f]|zł|pln/gi, ''); if (!/^\d[\d.,]*$/.test(s)) return null;
  const p = s.lastIndexOf(','), k = s.lastIndexOf('.');
  if (p >= 0 && k >= 0) s = p > k ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''); else if (p >= 0) s = s.replace(',', '.');
  const n = Number(s); return n > 0 && n < 1e5 ? Math.round(n * 100) / 100 : null;
}
const lista = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]), typ = (o, t) => lista(o?.['@type']).some((x) => String(x).replace(/^.*[/:]/, '') === t), napis = (x) => (typeof x === 'string' || typeof x === 'number' ? htmlNaTekst(String(x)) : x && typeof x === 'object' ? napis(x.name ?? x['@value'] ?? '') : '');
const adresW = (u, baza) => { if (!u || typeof u !== 'string') return baza; try { const x = new URL(String(u), baza); return /^https?:$/.test(x.protocol) && domena(x.href) === domena(baza) ? x.href : baza; } catch { return baza; } };
function cenaOferty(o) {
  const waluta = (x) => String(x?.priceCurrency || o.priceCurrency || '').toUpperCase(), wprost = kwota(o.price); if (wprost) return waluta(o) === 'PLN' ? wprost : null;
  // cena przekreslona, katalogowa i klubowa to nie jest cena, ktora zaplaci
  for (const s of lista(o.priceSpecification)) { if (/Strikethrough|ListPrice|MSRP|SRP|RegularPrice/i.test(String(s?.priceType || '')) || s?.validForMemberTier) continue; const c = kwota(s?.price); if (c && waluta(s) === 'PLN') return c; }
  return null;
}
/** Wszystkie oferty z cena w zlotych, ktore strona sama opisuje. */
export function ofertyZHtml(html, url) {
  const out = [], h = String(html || '');
  const oferta = (o, p, od) => {
    const c = od ? (String(o.priceCurrency || '').toUpperCase() === 'PLN' ? kwota(o.lowPrice) : null) : cenaOferty(o); if (!c) return;
    const stan = String(lista(o.availability)[0] || ''), n = napis(o.name), nazwa = [p.nazwa, n && !norm(p.nazwa).includes(norm(n)) ? n : ''].filter(Boolean).join(' ').slice(0, 220);
    if (/UsedCondition|Refurbished|Damaged/i.test(String(o.itemCondition || ''))) return;
    const dost = lista(o.shippingDetails).filter((s) => { const k = lista(s?.shippingDestination).flatMap((x) => lista(x?.addressCountry)).map((x) => napis(x).toUpperCase()); return !k.length || k.includes('PL'); }).map((s) => (String(s?.shippingRate?.currency || '').toUpperCase() === 'PLN' ? (Number(s.shippingRate.value) === 0 ? 0 : kwota(s.shippingRate.value)) : null)).filter((x) => x != null);
    out.push({ nazwa, marka: p.marka, cena: c, od: !!od, url: adresW(o.url || p.url, url), ean: String(lista(o.gtin13 || o.gtin || p.ean)[0] || '').replace(/\D/g, ''), dostepny: !/OutOfStock|SoldOut|Discontinued/i.test(stan), sprzedawca: napis(o.seller || o.offeredBy).slice(0, 60) || null, dostawa: dost.length ? Math.min(...dost) : null });
  };
  const oferty = (l, p) => { for (const o of lista(l)) { if (!o || typeof o !== 'object') continue; if (o.offers) oferty(o.offers, p); else if (typ(o, 'AggregateOffer') || (o.lowPrice && !o.price)) oferta(o, p, true); else oferta(o, p, false); } };
  const idz = (x, g, gl) => {
    if (!x || typeof x !== 'object' || gl > 12) return; if (Array.isArray(x)) { for (const y of x) idz(y, g, gl + 1); return; }
    let p = g; if (typ(x, 'Product') || typ(x, 'ProductGroup') || typ(x, 'IndividualProduct')) {
      const wl = napis(x.name); p = { nazwa: g?.nazwa && wl && !norm(wl).includes(norm(g.nazwa)) ? `${g.nazwa} ${wl}` : wl || g?.nazwa || '', marka: napis(x.brand) || g?.marka || '', url: x.url || g?.url, ean: x.gtin13 || x.gtin || x.gtin8 || x.gtin12 || x.gtin14 };
      if (x.offers) oferty(x.offers, p);
    }
    for (const [k, v] of Object.entries(x)) if (!['offers', 'isRelatedTo', 'isSimilarTo', 'isAccessoryOrSparePartFor', 'review'].includes(k) && v && typeof v === 'object') idz(v, p === g ? g : p, gl + 1);
  };
  for (const m of h.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    const t = m[1].replace(/^\s*(?:<!--|\/\*\s*<!\[CDATA\[\s*\*\/|<!\[CDATA\[)/, '').replace(/(?:-->|\/\*\s*\]\]>\s*\*\/|\]\]>)\s*$/, '').replace(/[\u0000-\u001f]+/g, ' ').trim().replace(/;$/, '');
    try { idz(JSON.parse(t), null, 0); } catch { /* zepsute dane sklepu: pomijamy */ }
  }
  if (!out.length) {
    const meta = (n) => { for (const m of h.matchAll(/<(?:meta|span|div|link)\b[^>]*>/gi)) if (new RegExp(`(?:property|name|itemprop)\\s*=\\s*["']${n}["']`, 'i').test(m[0])) { const c = /content\s*=\s*["']([^"']*)["']/i.exec(m[0]); if (c) return htmlNaTekst(c[1]); } return ''; };
    const c = kwota(meta('product:price:amount') || meta('og:price:amount') || meta('price')), w = (meta('product:price:currency') || meta('og:price:currency') || meta('priceCurrency')).toUpperCase(), n = meta('og:title') || htmlNaTekst(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(h)?.[1]);
    if (c && w === 'PLN' && n) out.push({ nazwa: n.slice(0, 220), marka: meta('product:brand'), cena: c, od: false, url, ean: '', dostepny: !/out of stock|oos|outofstock/i.test(meta('product:availability') || meta('availability')), sprzedawca: null, dostawa: null });
  }
  return out;
}
const OGOLNE = new Set('do z i w we na od dla o bez the and of for new york paris london cosmetics makeup kosmetyk tusz rzes maskara mascara pomadka szminka lipstick podklad foundation puder powder roz blush bronzer korektor concealer rozswietlacz highlighter cienie cien paleta eyeshadow palette konturowka lip liner blyszczyk gloss eyeliner kredka brwi ust oczu twarzy krem ml g szt nr kolor odcien'.split(' '));
const PULAPKI = 'waterproof wodoodporny wodoodporna zestaw set kit tester probka probki sample miniatura mini travel baza primer topper wklad refill zapas remover etui kosmetyczka duo outlet uzywany uzywana'.split(' ');
export const mocneSlowa = (t) => [...new Set(norm(t).split(' ').filter((x) => x && !OGOLNE.has(x)))];
/** Czy oferta dotyczy dokladnie tej rzeczy, a nie bazy, miniatury albo innego odcienia. */
export function pasuje(q, o) {
  const e = String(q.ean || '').replace(/^0+/, ''), f = String(o.ean || '').replace(/^0+/, ''); if (e && f && e === f) return true; if (e && f && f.length > 7) return false;
  const pyt = norm([q.marka, q.nazwa, q.odcien].filter(Boolean).join(' ')), pt = new Set(pyt.split(' ')), hay = norm(`${o.marka || ''} ${o.nazwa}`), ht = new Set(hay.split(' ')), sciesn = hay.replace(/ /g, '');
  if (PULAPKI.some((x) => ht.has(x) && !pt.has(x))) return false;
  const sl = mocneSlowa(pyt); if (!sl.length) return false;
  // liczba (np. numer odcienia) musi sie zgadzac calym slowem, dluzsze slowo moze byc sklejone z innym
  const brak = sl.filter((x) => !ht.has(x) && !(/\d/.test(x) ? ht.has(x.replace(/^0+(?=\d)/, '')) || [...ht].some((y) => y.replace(/^0+(?=\d)/, '') === x.replace(/^0+(?=\d)/, '')) : x.length > 3 && sciesn.includes(x)));
  return !brak.length || (sl.length >= 5 && brak.length === 1 && !/\d/.test(brak[0]));
}
export const pojemnosc = (n) => { const m = /(\d+(?:[.,]\d+)?)\s*(ml|g)(?![a-z0-9])/i.exec(String(n || '')); return m ? { ile: Number(m[1].replace(',', '.')), jedn: m[2].toLowerCase() } : null; };
/** Jeden sklep to jedna najtansza oferta. Podejrzanie niskie ceny ida na koniec i nigdy nie wygrywaja. */
export function ulozOferty(wszystkie) {
  const naj = new Map(); for (const o of wszystkie) { const k = o.domena + '|' + (o.targowisko ? norm(o.sprzedawca) : ''); if (!naj.has(k) || naj.get(k).cena > o.cena) naj.set(k, o); }
  const l = [...naj.values()].map((o) => ({ ...o, pojemnosc: pojemnosc(o.nazwa) })), c = l.map((o) => o.cena).sort((a, b) => a - b), med = c.length ? c[c.length >> 1] : 0;
  for (const o of l) o.podejrzana = c.length >= 3 && o.cena < med * 0.5;
  return l.sort((a, b) => a.podejrzana - b.podejrzana || a.cena - b.cena);
}
export const zl = (n) => n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';
/** Stan jednego odcienia na stronie marki. Sklep z lista wariantow podaje kolor kazdego z nich, reszta ma osobna strone na odcien albo nie sprzedaje sama. */
export function odcienZHtml(html, hex, kiko = false) {
  const m = /data-product_variations="([^"]{20,})"/.exec(html); // WooCommerce (Golden Rose)
  if (m) try {
    const v = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')).filter((x) => Object.values(x.attributes || {}).some((a) => String(a).toLowerCase().replace('#', '') === hex));
    if (v.length) { const j = v.find((x) => x.is_in_stock); return { stan: j ? 'jest' : 'brak', cena: Number((j || v[0]).display_price) || null }; }
    return { stan: 'brak', cena: null };
  } catch { /* zepsute dane: ponizej ogolny odczyt */ }
  // jedna oferta na stronie odcienia; Catrice pisze "pricecurrency" mala litera, a Kiko zawsze podaje brak, bo stan doczytuje dopiero w przegladarce
  const o = /"offers"\s*:\s*\{[^{}]*\}/.exec(html)?.[0] || '', cena = /"price"\s*:\s*"?([\d.]+)/.exec(o)?.[1];
  const g = ofertyZHtml(html, 'https://x.pl/')[0];
  return { stan: !kiko && (/OutOfStock|SoldOut|Discontinued/i.test(o) || g?.dostepny === false) ? 'brak' : 'jest', cena: cena && /"priceCurrency"\s*:\s*"PLN"/i.test(o) ? Number(cena) : g?.cena ?? null };
}
