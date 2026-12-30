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
2. `node --no-warnings test/serwer.test.mjs` (22 testy serwera, bez sieci)
3. Przejazdy po ekranach: `node --no-warnings proba/atrapa-ai.mjs`, `npx vite preview --port 4199`, potem `node proba/e1.mjs` do `e11.mjs`. Kamera: film z twarzą w `/tmp/kam.mjpeg` (komenda w historii przejazdów: zdjęcie `public/demo/modelka.jpg` zapętlone przez ffmpeg do mjpeg). Zrzuty lądują w `/tmp/zrzuty`.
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

## Kreator i kosmetyki w odcieniach (30.12.2026, wersja 1.3.0)
- `src/ekrany/Kreator.tsx`: rozwijana lista odcieni dla 11 elementów, w lustrze pod „Kreator” (`/lustro/kreator`). Zapis prowadzi na `/makijaz/<id>`, gdzie `Dobor.tsx` daje po trzy kosmetyki na element.
- Od wersji 1.4.0 głównym źródłem jest Rossmann.pl: `narzedzia/rossmann.py <folder>` czyta kategorie i karty (robots.txt pozwala, ok. 75 minut, w tle, z cache). Każdy wariant ma kod koloru, cenę, EAN i dostępność. Dla 44 wspólnych kodów EAN kolory zgadzały się z kolorami producentów (ΔE najwyżej 0,6).
- `odcienie.py` i `katalog.py` zbierają marki spoza Rossmanna (Golden Rose, Inglot, Kiko, reszta Catrice i Essence). `polka.py <folder rossmanna> <folder katalogu>` łączy oba źródła, `listy.py <folder katalogu>` układa listy. `listy.py … --luki` pokazuje kolory, których brakuje, do nazwania w `NOWE`.
- Kolor z listy to środek trzech prawie identycznych odcieni z różnych produktów co najmniej dwóch marek. Pilnuje tego `test/odcienie.spec.ts` (`npx vitest run`). Wyjątki są w `LUZNE`; ekran mówi wtedy „Podobny odcień”.
- `dobierz()`: najpierw kolor, potem Rossmann przed sklepami marek, różne marki, wykończenie i liczba dobrych opinii.
- Nie ucinać wyjścia skryptów przez `| head`, bo przerwie zapis.
- Wykluczone: Eveline i Paese (robots.txt), Hebe, Notino, Sephora, Douglas, Super-Pharm (403). Inglot po zebraniu danych zaczął odsyłać weryfikację, więc serwer go nie pyta.
- Serwer, zadanie `odcienie`: bez AI sprawdza na stronach marek, czy odcień jest w sprzedaży, pamięta 3 dni. Kiko zawsze zwraca „OutOfStock” w danych strony, więc tej flagi nie bierzemy pod uwagę.
- Kolor dotyczy próbki producenta, nie koloru na ustach. Na ekranie jest o tym zdanie.
- Przejazd: `proba/e11.mjs` (także `LAPTOP=1`), z `NODE_USE_ENV_PROXY=1` przy atrapie, żeby serwer dosięgnął stron marek.

## 2.0.0 (30.12.2026): Lustro jako narzędzie
- Silnik: element `corner` (cień w kąciku), suwaki w `shape` (`grubosc, dlugosc, unies, wysCienia, powiekszenie, ombre, dlRzes`), dwa makijaże naraz (`Malarz.maluj` z opcją `lewa`).
- `Lustro.tsx`: zbliżenie na oczy i usta (`prowadz`, transform na `.plotna`), historia zmian (`his`), porównanie z wybranym makijażem, podpowiedź o świetle, pomiar cery z białą kartką.
- `pomiar.ts`: ocena z kilku klatek w milimetrach (miarka = tęczówka 11,7 mm), `sprawdzSwiatlo`, `zmierzCere`. Dokładność na próbach: długość skrzydełka do ok. 1,5 mm, kąt do 4 stopni.
- `twarz.ts`: przed analizą zdjęcia wołamy `przerwa()`. Bez tego wygładzanie MediaPipe miesza punkty z żywego obrazu i ze zdjęcia, a pomiar się rozjeżdża.
- `odcienie.ts`: `roznicaBarwna` (szarość nie udaje granatu), `podpowiedzi`, `podklady`, `opisCery`, filtr ceny w `dobierz`.
- Próby: `proba/e12.mjs` (z `KAM=` klipem twarzy z białą kartką, `KX`, `KY` = miejsce kartki), `proba/kopia.html`, `proba/pomiar.html`, `proba/lab2.html`. e1 i e8 wymagają świeżo uruchomionej atrapy serwera.
- Serwer bez zmian (nadal 1.4.0).
