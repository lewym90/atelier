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

## Ochrona pozostałych aplikacji na serwerze (29.12.2026)
- `install.sh` przed instalacją zapisuje stan usług i wszystkich tras z `/etc/caddy/conf.d`, po niej porównuje. Gdy coś, co działało, przestanie, sam wyłącza Atelier i zdejmuje jego trasę (kod wyjścia 3).
- Zatrzymuje się bez zmian, gdy: konfiguracja Caddy ma błąd już wcześniej, trasa lub nazwy są zajęte, wolne jest mniej niż 700 MB pamięci albo 4 GB dysku.
- Usługa ma limity pamięci i procesora oraz `OOMScoreAdjust=800`: przy braku pamięci system zamyka ją jako pierwszą.
- `atelier wylacz` wyłącza wszystko poza danymi.
- Wspólne z innymi aplikacjami zostają: środki i limity klucza Gemini z Trendo oraz adres IP serwera.
- Sprawdzone na próbie z prawdziwym Caddy i udawanym systemd, nie na prawdziwym serwerze.

## Miejsce na serwerze (29.12.2026)
- Dysk 50 GB był zajęty w 92%, wolne 3,8 GB. Instalator Atelier wymaga 4 GB i słusznie się zatrzymał.
- `serwer/zwolnij-miejsce.sh`: stare dzienniki, paczki apt i biblioteki do kart graficznych w lektorze Nawigacji (`/opt/nav-tts/venv`, 5,6 GB, po podmianie ok. 1,2 GB). Nie rusza danych ani kopii zapasowych, przy błędzie wraca stara wersja.

## Lustro od nowa (29.12.2026, wersja 1.2.0)
Autor odrzucił pierwszą wersję („jak maski dla dzieci”). Silnik napisany od zera, stare `masks/renderer/pigment/blur` usunięte.
- `src/engine/kontur.ts`: dociąganie konturu ust, kącików i linii rzęs do prawdziwej krawędzi w obrazie. Na żywo pomiar co druga klatka, poprawki są względem twarzy.
- `src/engine/ruch.ts`: stabilizacja bez opóźnienia. Ruch głowy przechodzi od razu, wygładzany jest tylko kształt.
- `src/engine/shadery.ts`, `malowanie.ts`: pigment mnożony przez światło na skórze (wagi w wykładniku, żeby kolor nie szarzał), siatka 3D `src/gen/siatka.json` (MediaPipe, Apache 2.0), pełna rozdzielczość, osobne rzęsy jako geometria.
- Nowy produkt `base` (Podkład). Kamera 1080p; gdy telefon nie nadąża, `Lustro.tsx` zmniejsza obraz.
- Ta sama klatka idzie do wykrywania i na ekran. Nie wracać do rysowania wprost z `<video>`, bo makijaż zaczyna „pływać”.
- Próby: `proba/lab.html` (zbliżenia), `proba/ruch.html` (błąd w ruchu). Potrzebują zdjęć w `proba/twarze` (poza repozytorium).
- Zmierzone w próbie ruchu: średni błąd 1,62 px zamiast 2,59 px. Płynność na prawdziwym iPhonie niesprawdzona.
