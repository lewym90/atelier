// Udawane sklepy: rozne sposoby opisywania ceny oraz pulapki, ktore musza odpasc.
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`, of = (price, x = {}) => ({ '@type': 'Offer', price, priceCurrency: 'PLN', availability: 'https://schema.org/InStock', ...x }), pr = (name, offers, x = {}) => ({ '@context': 'https://schema.org', '@type': 'Product', name, brand: { '@type': 'Brand', name: 'Maybelline' }, offers, ...x });
export let obnizka = false; export const ustawObnizke = (x) => (obnizka = x);
const N = 'Lash Sensational Sky High tusz do rzęs 7,2 ml';
export const STRONY = {
  zwykla: () => ld(pr(N, of(obnizka ? 24.99 : 38.99))),
  graf: () => ld({ '@graph': [{ '@type': 'WebPage' }, pr('Maybelline Lash Sensational Sky High 01 Very Black 7,2ml', [{ ...of(undefined), price: undefined, priceSpecification: [{ '@type': 'UnitPriceSpecification', priceType: 'https://schema.org/StrikethroughPrice', price: 54.99, priceCurrency: 'PLN' }, { '@type': 'UnitPriceSpecification', price: '32,50', priceCurrency: 'PLN' }] }])] }),
  meta: () => '<meta property="og:title" content="Maybelline Sky High mascara 7.2 ml"><meta property="product:price:amount" content="41.00"><meta property="product:price:currency" content="PLN">',
  baza: () => ld(pr('Lash Sensational Sky High baza pod tusz do rzęs', of(9.99))),
  euro: () => ld(pr(N, of(5, { priceCurrency: 'EUR' }))),
  brak: () => ld(pr(N, of(19.99, { availability: 'https://schema.org/OutOfStock' }))),
  tanio: () => ld(pr(N, of(6.5))),
  inny: () => ld(pr('Maybelline The Falsies Lash Lift', of(12))),
  zepsuta: () => '<script type="application/ld+json">{ to nie json </script><p>Sky High tylko 1,00 zł!</p>',
  403: () => null,
};
export const LISTA = Object.keys(STRONY);
export function sklep(q, r) { const k = q.url.slice(3).split('?')[0], h = STRONY[k]?.(); if (h == null) { r.writeHead(403); return r.end(); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(`<title>${k}</title>${h}`); }
