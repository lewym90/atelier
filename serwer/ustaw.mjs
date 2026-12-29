// Zapisuje haslo, kod do kulis, imie albo limit. Uzycie: printf tajne | node ustaw.mjs haslo|kod ; node ustaw.mjs imie X ; node ustaw.mjs limit 6
import fs from 'node:fs';
process.env.ATELIER_BEZ_STARTU = '1';
const { db, hashHasla } = await import('./atelier.mjs');
const [, , co, w] = process.argv; const zapisz = (k, v) => db.prepare('INSERT INTO ustawienia (klucz, wartosc) VALUES (?, ?) ON CONFLICT(klucz) DO UPDATE SET wartosc = excluded.wartosc').run(k, String(v));
if (co === 'haslo' || co === 'kod') { const h = fs.readFileSync(0, 'utf8').replace(/\r?\n$/, ''); if (h.length < 4) { console.error('Za krótkie (min. 4 znaki).'); process.exit(1); } zapisz(co, hashHasla(h)); }
else if (co === 'imie') zapisz('imie', String(w || '').slice(0, 40));
else if (co === 'limit' && Number(w) > 0) zapisz('limit_usd', Number(w));
else { console.error('Nieznane polecenie.'); process.exit(1); }
console.log('Zapisane.'); process.exit(0);
