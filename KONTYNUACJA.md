# Kontynuacja

Notatka dla następnej sesji.

## Zasady
- Nic zmyślonego: werdykt liczy kod (`serwer/narzedzia.mjs`, `werdykt`), nie AI. Cytat musi dosłownie być w przeczytanej stronie. Trend wymaga dwóch niezależnych domen.
- Ceny czyta program z danych schema.org na stronie sklepu (`ofertyZHtml`), nigdy AI. Sklep, który nie wpuszcza serwera, dostaje sam link; zabezpieczeń nie obchodzimy. Pilnowanie cen (`pilnujCen`) działa raz dziennie po 9 bez AI.
- AI: tylko Gemini z klucza Trendo. Klucz kopiuje instalator na serwerze do `/etc/atelier.env`. Nigdy do repo, nigdy na ekran.
- Listy i dane osobiste tylko na serwerze. Repo jest publiczne.
- Teksty: poprawna polszczyzna, bez przecinka przy spójniku „i”, aplikacja mówi do kobiety i o sobie w rodzaju żeńskim.
- Preact 11 nie dopisuje `px` do liczb w `style`. Podawaj jednostki.
- W ciemnym motywie smuga leży na jasnej karteczce, bo inaczej ciemne kolory giną.

## Testy
1. `npm run build`
2. `node --no-warnings test/serwer.test.mjs` (21 testów serwera, bez sieci)
3. Przejazdy po ekranach: `node --no-warnings proba/atrapa-ai.mjs`, `npx vite preview --port 4199`, potem `node proba/e1.mjs` do `e10.mjs`. Kamera: film z twarzą w `/tmp/kam.mjpeg` (komenda w historii przejazdów: zdjęcie `public/demo/modelka.jpg` zapętlone przez ffmpeg do mjpeg). Zrzuty lądują w `/tmp/zrzuty`.
4. Wierność analizy: `proba/analiza.html` przez `proba/zrzut.mjs`.

## Czego nie sprawdzono poza symulatorem
- prawdziwy iPhone (płynność lustra, zapis filmu do Zdjęć, powiadomienia)
- prawdziwe odpowiedzi Gemini i pobieranie z Instagrama na prawdziwym serwerze
