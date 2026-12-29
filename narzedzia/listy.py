#!/usr/bin/env python3
"""katalog.json -> src/gen/odcienie.json (rozwijane listy kolorow) i src/gen/kosmetyki.json (kosmetyki do doboru).
Kazdy odcien z listy to srodek trzech prawdziwych, prawie identycznych odcieni z roznych produktow co najmniej dwoch marek.
Dzieki temu do kazdej pozycji z listy zawsze sa trzy kosmetyki. Uzycie: listy.py <folder z katalog.json>"""
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from katalog import lab, dE
CEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "gen")
# element: (ktore produkty, najwieksza roznica od srodka, najmniejszy odstep miedzy pozycjami listy)
E = {"lipstick": (lambda x: x["r"] == "pomadka", 3.7, 6.4), "lipliner": (lambda x: x["r"] == "konturowka", 3.6, 7.0), "eyeshadow": (lambda x: x["r"] == "cienie" and not x["b"], 4.6, 7.2), "shimmer": (lambda x: x["r"] == "cienie" and x["b"], 4.8, 7.5),
     "eyeliner": (lambda x: x["r"] == "eyeliner", 5, 9.5), "lashes": (lambda x: x["r"] == "tusz", 9, 10), "brows": (lambda x: x["r"] == "brwi", 3.4, 7.0), "blush": (lambda x: x["r"] == "roz", 4, 7), "contour": (lambda x: x["r"] == "bronzer", 4.2, 6), "highlighter": (lambda x: x["r"] == "rozswietlacz", 5, 6), "base": (lambda x: x["r"] == "podklad", 2.6, 4.6)}
# nazwy nadane po obejrzeniu probek, od najjasniejszego; "" = pozycja pominieta. Po nowym zbiorze danych trzeba je przejrzec od nowa.
N = {
 "lipstick": [("Landrynkowy róż", "r"), ("Nude beżowy", "n"), ("Koral", "c"), ("Herbaciana róża", "r"), ("Nude różany", "n"), ("Mandarynka", "c"), ("Malwa", "r"), ("Jasny karmel", "b"), ("Neonowa fuksja", "r"), ("Ciepły nude", "n"), ("Klasyczny róż", "r"), ("Arbuzowy", "c"), ("Brudny róż", "r"), ("Chłodny nude", "n"), ("Karmel", "b"), ("Ognista czerwień", "c"), ("Cynamon", "b"), ("Truskawka", "c"), ("Terakota", "b"), ("Fuksja", "r"), ("Klasyczna czerwień", "c"), ("Śliwka", "f"), ("Mleczna czekolada", "b"), ("Rosewood", "n"), ("Ceglasty", "b"), ("Kasztan", "b"), ("Malina", "f"), ("Karminowa czerwień", "c"), ("Chłodny brąz", "b"), ("Wiśnia", "c"), ("Mahoń", "b"), ("Burgund", "f"), ("Krwista czerwień", "c"), ("Bordo", "f"), ("Gorzka czekolada", "b"), ("Bakłażan", "f"), ("Espresso", "b"), ("Ciemne wino", "f")],
 "lipliner": [("Brzoskwiniowy nude", "n"), ("Nude beżowy", "n"), ("Nude różany", "n"), ("Koral", "c"), ("Żywy róż", "r"), ("Migdał", "b"), ("Brudny róż", "n"), ("Karmel", "b"), ("Klasyczna czerwień", "c"), ("Fuksja", "r"), ("Truskawka", "c"), ("Cynamon", "b"), ("Malwa", "n"), ("Rosewood", "n"), ("Malina", "f"), ("Mleczna czekolada", "b"), ("Wiśnia", "c"), ("Chłodny brąz", "b"), ("Ceglasty brąz", "b"), ("Rdzawy", "b"), ("Burgund", "f"), ("Gorzka czekolada", "b"), ("Ciemne wino", "f")],
 "eyeshadow": [("Kość słoniowa", "n"), ("Waniliowy", "n"), ("Pudrowy róż", "n"), ("Lila", "k"), ("Beż", "n"), ("Brzoskwinia", "k"), ("Nude różany", "n"), ("Karmel", "b"), ("Malwa", "k"), ("Jasny taupe", "n"), ("Koral", "k"), ("Gołębi błękit", "k"), ("Terakota", "b"), ("Wrzos", "k"), ("Taupe", "b"), ("Ceglasty", "b"), ("Miodowy brąz", "b"), ("Stalowy", "s"), ("Jagoda", "k"), ("Mleczna czekolada", "b"), ("Śliwka", "k"), ("Czekolada", "b"), ("Ciemny taupe", "s"), ("Burgund", "k"), ("Grafit", "s")],
 "shimmer": [("Srebrna perła", "n"), ("Szampan", "n"), ("Różowa perła", "n"), ("Ciepłe złoto", "z"), ("Srebro", "n"), ("Różowe złoto", "z"), ("Beżowe złoto", "z"), ("Perłowa malwa", "k"), ("Brzoskwiniowy blask", "z"), ("Oliwkowe srebro", "k"), ("Różany brąz", "z"), ("Wrzosowy metalik", "k"), ("Taupe", "s"), ("Miedź", "z"), ("Stare złoto", "z"), ("Zielony metalik", "k"), ("Śliwka", "k"), ("Bordo", "k"), ("Brąz", "s"), ("Grafitowy brąz", "s"), ("Morska zieleń", "k"), ("Granat", "k"), ("Gorzka czekolada", "s")],
 "eyeliner": [("Cielisty", "j"), ("Srebrny", "j"), ("Złoty beż", "j"), ("Popielaty", "s"), ("Turkusowy", "k"), ("Zielony", "k"), ("Miedziany", "k"), ("Fioletowy", "k"), ("Wrzosowy", "k"), ("Stalowy", "s"), ("Niebieski", "k"), ("Jasny brąz", "s"), ("Butelkowa zieleń", "k"), ("Śliwkowy", "k"), ("Morski", "k"), ("Kobaltowy", "k"), ("Grafitowy", "s"), ("Brązowy", "s"), ("Burgundowy", "k"), ("Granatowy", "k"), ("Ciemna zieleń", "k"), ("Bakłażanowy", "k"), ("Ciemny brąz", "s"), ("Czarny", "s")],
 "lashes": [("Niebieski", ""), ("Burgundowy", ""), ("", ""), ("Brązowy", ""), ("Czarny", "")],
 "brows": [("Jasny blond", "j"), ("Chłodny blond", "j"), ("Złoty blond", "j"), ("Popielaty blond", "j"), ("Truskawkowy blond", "j"), ("Ciemny blond", "j"), ("Rudy", "b"), ("Popielaty brąz", "b"), ("Jasny brąz", "b"), ("Kasztanowy", "b"), ("Szary", "s"), ("Średni brąz", "b"), ("Chłodny brąz", "b"), ("Grafitowy", "s"), ("Ciepły brąz", "b"), ("Ciemny brąz", "b"), ("Miękka czerń", "s"), ("Czarny", "s")],
 "blush": [("Cukierkowy róż", "r"), ("Pudrowy róż", "r"), ("Brzoskwinia", "c"), ("Nude różany", "n"), ("Landrynkowy róż", "r"), ("Herbaciana róża", "r"), ("Koral", "c"), ("Lila", "r"), ("Morela", "c"), ("Malwa", "n"), ("Arbuzowy", "c"), ("Terakota", "n"), ("Malinowy róż", "r"), ("Ceglasty", "n"), ("Żywa malina", "r"), ("Czerwień", "c"), ("Jagoda", "f"), ("Wino", "f")],
 "contour": [("Jasny beż", ""), ("Brzoskwiniowy beż", ""), ("Złocisty", ""), ("Chłodny migdał", ""), ("Miedziany", ""), ("Popielaty brąz", ""), ("Oliwkowy brąz", ""), ("Ciepły brąz", ""), ("Chłodna czekolada", ""), ("Kasztanowy", ""), ("Espresso", "")],
 "highlighter": [("Lodowy róż", ""), ("Platyna", ""), ("Szampan", ""), ("Różowy szampan", ""), ("Brzoskwiniowy", ""), ("Złoto", ""), ("Chłodna perła", ""), ("Miodowe złoto", ""), ("Wrzosowa perła", ""), ("Miedziane złoto", "")],
 "base": [("Porcelana", "j"), ("Różowa porcelana", "j"), ("Kość słoniowa", "j"), ("Złocista kość słoniowa", "j"), ("Jasna brzoskwinia", "j"), ("Różowy beż", "j"), ("Jasny beż", "j"), ("Piaskowy", "s"), ("Chłodny beż", "s"), ("Ciepły beż", "s"), ("Różany beż", "s"), ("Miodowy", "s"), ("Karmelowy", "s"), ("Bursztynowy", "s"), ("Cynamonowy", "c"), ("Orzech laskowy", "c"), ("Kasztanowy", "c"), ("Kakaowy", "c"), ("Orzech włoski", "c"), ("Mahoniowy", "c"), ("Czekoladowy", "c"), ("Espresso", "c")],
}
# kolejnosc i nazwy rodzin na liscie
RODZ = {"lipstick": {"n": "Nude", "r": "Róże", "c": "Czerwienie i korale", "f": "Wina i fiolety", "b": "Brązy"}, "eyeshadow": {"n": "Jasne", "b": "Brązy", "s": "Szarości", "k": "Kolory"}, "shimmer": {"n": "Jasne", "z": "Złoto i miedź", "s": "Ciemne", "k": "Kolory"}, "eyeliner": {"s": "Klasyczne", "k": "Kolory", "j": "Jasne"}, "brows": {"j": "Blond", "b": "Brązy", "s": "Ciemne"}, "blush": {"r": "Róże", "n": "Naturalne", "c": "Ciepłe", "f": "Ciemne"}, "base": {"j": "Jasna cera", "s": "Średnia cera", "c": "Ciemna cera"}}
RODZ["lipliner"] = RODZ["lipstick"]
# kolory klasyczne, dla ktorych marki nie maja trzech prawie identycznych odcieni; aplikacja mowi wtedy "Podobny odcien"
DOD = {"lipstick": [("Jasny nude", "n", ("#F4C3C1", "#CB9E8F", "#CCADAC")), ("Jasny róż", "r", ("#E6A0BD", "#D48C9C", "#FCA4A4"))], "eyeliner": [("Oliwkowy", "k", ("#525A38", "#55523C", "#6F6542"))], "eyeshadow": [("Khaki", "k", ("#616A54", "#63725F", "#7C846C")), ("Granat", "k", ("#3C4454", "#2F2D4A", "#465167"))]}
CIEMNE = {("eyeliner", "s"), ("lashes", "")}  # tu zaczynamy od czerni
def hexL(L):
    fy = (L[0] + 16) / 116; g = lambda t: t ** 3 if t ** 3 > .008856 else (t - 16 / 116) / 7.787; X, Y, Z = .95047 * g(fy + L[1] / 500), g(fy), 1.08883 * g(fy - L[2] / 200)
    return "#%02X%02X%02X" % tuple(max(0, min(255, round(255 * (12.92 * c if c <= .0031308 else 1.055 * max(c, 0) ** (1 / 2.4) - .055)))) for c in (X * 3.2404542 - Y * 1.5371385 - Z * .4985314, -X * .969266 + Y * 1.8760108 + Z * .041556, X * .0556434 - Y * .2040259 + Z * 1.0572252))
# klasyki, ktore maja byc na liscie na pewno; reszta uklada sie dookola nich
PIERW = {"lipstick": ("#CC1028", "#F62479", "#E2604E", "#F88098")}
def trojki(X, R, S, pierw=()):
    T = []
    for nr, x in enumerate([dict(L=lab(h)) for h in pierw] + X):
        d = sorted(((dE(x["L"], y["L"]), i) for i, y in enumerate(X) if y is not x)); w = [x] if nr >= len(pierw) else []
        for q, i in d:
            y = X[i]
            if q > 2 * R: break
            if any((y["m"], y["n"]) == (z["m"], z["n"]) for z in w) or (len(w) == 2 and len({z["m"] for z in w + [y]}) < 2): continue
            w.append(y)
            if len(w) == 3: break
        if len(w) < 3: continue
        c = tuple(sum(z["L"][j] for z in w) / 3 for j in range(3)); m = max(dE(c, z["L"]) for z in w)
        if m <= R: T.append(((-99 if nr < len(pierw) else 0) + m - 0.12 * min(sum(q < R for q, _ in d), 15), c, m, w))
    W = []
    for t in sorted(T, key=lambda t: t[0]):
        if all(dE(t[1], w[1]) >= S for w in W): W.append(t)
    return sorted(W, key=lambda t: -t[1][0])
def main(R):
    O = json.load(open(R + "/katalog.json")); out = {}
    for x in O: x["L"] = lab(x["h"])
    for k, (f, r, s) in E.items():
        W = trojki([x for x in O if f(x)], r, s, PIERW.get(k, ())); n = N[k]
        if len(n) != len(W): sys.exit(f"{k}: odcieni {len(W)}, nazw {len(n)}. Obejrzyj probki i popraw nazwy.")
        L = [(a, hexL(w[1]), b) for (a, b), w in zip(n, W) if a]; g = RODZ.get(k); L += [(a, hexL([sum(lab(h)[j] for h in t) / 3 for j in range(3)]), b) for a, b, t in DOD.get(k, [])]
        out[k] = [[g[z] if g else "", [[a, h] for a, h, b in (reversed(L) if (k, z) in CIEMNE else sorted(L, key=lambda t: -lab(t[1])[0])) if not g or b == z]] for z in (g or {"": ""})]
        assert sum(len(q[1]) for q in out[k]) == len(L), k
        print(k, len(L), "najwieksza roznica", round(max(w[2] for w in W), 1))
    json.dump(out, open(CEL + "/odcienie.json", "w"), ensure_ascii=False, separators=(",", ":"))
    marki = sorted({x["m"] for x in O}); rodz = sorted({x["r"] for x in O}); linie = {}; adr = {}
    for x in O: linie.setdefault((x["m"], x["n"]), len(linie)); adr.setdefault(x["u"].rsplit("/", 1)[0] + "/", len(adr))
    P = [[linie[(x["m"], x["n"])], x["o"], x["h"][1:], rodz.index(x["r"]), x["c"] or 0, adr[x["u"].rsplit("/", 1)[0] + "/"], x["u"].rsplit("/", 1)[1], (1 if x["b"] else 0) + {"matte": 2, "satin": 4, "gloss": 8}.get(x["f"], 0), x["e"] or ""] for x in O]
    json.dump(dict(data=os.environ.get("DATA", "2026-12-29"), marki=marki, rodzaje=rodz, linie=[[marki.index(m), n] for m, n in linie], adresy=list(adr), p=P), open(CEL + "/kosmetyki.json", "w"), ensure_ascii=False, separators=(",", ":"))
if __name__ == "__main__": main(sys.argv[1])
