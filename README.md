# Atelier

Osobista pracownia makijażu w telefonie: lustro z makijażem na żywo, prześwietlanie rolek, zamienniki poparte testami, porównywanie cen w sklepach, kosmetyczka, nauka, plan na ważny dzień oraz studio rolek. Do użytku prywatnego.

## Co gdzie jest

| Miejsce | Zawartość |
| --- | --- |
| `src/ekrany` | ekrany aplikacji |
| `src/engine`, `src/lib/malarz.ts` | silnik makijażu (WebGL2) |
| `src/lib/analiza.ts` | pomiary: symetria kresek, kolory, trwałość |
| `src/lib/montaz.ts` | montaż filmów w telefonie |
| `src/dane` | makijaże, lekcje, trendy ze źródłami, składniki |
| `serwer` | serwer, instalator, polecenie `atelier` |
| `docs` | gotowa aplikacja, z tego folderu działa GitHub Pages |
| `test`, `proba` | testy serwera i przejazdy po ekranach |

## Uruchomienie

- aplikacja: `npm install`, potem `npm run build` (wynik trafia do `docs`)
- strona: Settings, Pages, gałąź `main`, folder `/docs`
- serwer: `curl -fsSL https://raw.githubusercontent.com/lewym90/atelier/main/serwer/install.sh | bash`

W repozytorium nie ma haseł, kluczy, zdjęć ani listów. Wszystko to jest wyłącznie na serwerze i w telefonie.

## Licencje

Pierwsza wersja silnika lustra powstała na bazie projektu Carmine (Safdar Hussain, MIT, treść w `LICENSE-CARMINE`). Rozpoznawanie twarzy: MediaPipe (Google, Apache 2.0). Zdjęcie modelki: Andrea Piacquadio, Pexels. Kroje pisma: Bodoni Moda i Hanken Grotesk (OFL).
