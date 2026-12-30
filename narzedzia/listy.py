#!/usr/bin/env python3
"""polka.json -> src/gen/odcienie.json (rozwijane listy kolorow) i src/gen/kosmetyki.json (kosmetyki do doboru).
Nazwy kolorow sa stale. Srodek kazdego koloru dosuwa sie do trzech najblizszych prawdziwych odcieni z Rossmanna, z co najmniej dwoch marek.
Uzycie: listy.py <folder z polka.json> [--luki]   (--luki tylko wypisuje kolory, ktorych na liscie brakuje, do nazwania w NOWE)"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from katalog import lab, dE
CEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "gen")
RODZ = {"lipstick": ("pomadka",), "lipliner": ("konturowka",), "eyeshadow": ("cienie",), "shimmer": ("cienie",), "eyeliner": ("eyeliner",), "lashes": ("tusz",), "brows": ("brwi",), "blush": ("roz",), "contour": ("bronzer",), "highlighter": ("rozswietlacz",), "base": ("podklad",)}
ODSTEP = {"lipstick": 6.4, "lipliner": 6.4, "eyeshadow": 7, "shimmer": 7, "eyeliner": 9, "lashes": 10, "brows": 6.5, "blush": 6.4, "contour": 6, "highlighter": 5.5, "base": 4.4}
CIEMNE = {("eyeliner", "Klasyczne"), ("lashes", "")}  # tu zaczynamy od czerni
# kolory dopisane po obejrzeniu brakow: element -> [(rodzina, nazwa, kolor)]
NOWE = {
 "lipstick": [("Czerwienie i korale", "Makowa czerwień", "#ED4048"), ("Nude", "Brzoskwiniowy nude", "#F09688"), ("Róże", "Pudrowy róż", "#FDB3C5"), ("Wina i fiolety", "Jeżyna", "#651831"), ("Nude", "Morelowy nude", "#E5A891"), ("Róże", "Różowy grejpfrut", "#F76281"), ("Róże", "Łososiowy róż", "#F7848C"), ("Wina i fiolety", "Czarna wiśnia", "#5B0D0B"), ("Czerwienie i korale", "Ciepła czerwień", "#BA1200"), ("Nude", "Zgaszona malwa", "#86585E"), ("Róże", "Chłodny róż", "#D57396")],
 "lipliner": [("Róże", "Herbaciana róża", "#C46B73"), ("Nude", "Zgaszona malwa", "#9B6A72"), ("Róże", "Klasyczny róż", "#C04A5C"), ("Róże", "Wrzos", "#B06786"), ("Brązy", "Mahoń", "#4F2623"), ("Czerwienie i korale", "Morela", "#DE836D"), ("Brązy", "Espresso", "#3E2826")],
 "eyeshadow": [("Szarości", "Popielaty", "#9C9190"), ("Jasne", "Piaskowy", "#C29D83"), ("Szarości", "Jasny szary", "#C4C3C6")],
 "shimmer": [("Jasne", "Kremowa perła", "#E9D4BF"), ("Kolory", "Różowy blask", "#E29392"), ("Złoto i miedź", "Złoto", "#E8C585")],
 "eyeliner": [("Jasne", "Biały", "#F3F3F3"), ("Klasyczne", "Miękka czerń", "#323132"), ("Kolory", "Błękitny", "#1BA0E4"), ("Kolory", "Petrol", "#3B8593"), ("Klasyczne", "Kasztanowy", "#5F2C20"), ("Klasyczne", "Taupe", "#685B50"), ("Kolory", "Ciemny fiolet", "#694487")],
 "lashes": [("", "Ciepły brąz", "#5C3222")],
 "brows": [("Brązy", "Mahoniowy", "#533430"), ("Brązy", "Ciepły kasztan", "#633525"), ("Brązy", "Miedziany brąz", "#835839"), ("Blond", "Miodowy blond", "#966A1C")],
 "blush": [("Naturalne", "Brudny róż", "#C46A71"), ("Naturalne", "Rdzawy", "#C2664C"), ("Ciemne", "Kasztan", "#833528"), ("Róże", "Lodowy róż", "#FFBFD9"), ("Ciepłe", "Mandarynka", "#E14C35"), ("Naturalne", "Ciepły beż", "#D29A7F"), ("Ciepłe", "Jasna brzoskwinia", "#FCBEB5"), ("Róże", "Neonowy róż", "#F6486E"), ("Ciepłe", "Papaja", "#F39872"), ("Ciemne", "Burgund", "#671519"), ("Ciemne", "Śliwka", "#752739")],
 "contour": [("", "Chłodny beż", "#A78074"), ("", "Różowy beż", "#B89282")],
 "highlighter": [("", "Jasny szampan", "#F4E1D4"), ("", "Srebro", "#EAEAE9"), ("", "Słoneczne złoto", "#F1C286"), ("", "Różowa perła", "#EBD2CF"), ("", "Brąz", "#AD745B"), ("", "Różowy beż", "#D3B7B1"), ("", "Ciepły róż", "#CF8981"), ("", "Stare złoto", "#BF8D64"), ("", "Koralowy", "#EBA19E"), ("", "Kość słoniowa", "#F3EDDB"), ("", "Cukierkowy róż", "#F5B6CC")],
 "base": [("Jasna cera", "Mleczny", "#F9EFE2"), ("Jasna cera", "Jasna wanilia", "#F8E0C1"), ("Jasna cera", "Różana brzoskwinia", "#E6BAA8"), ("Jasna cera", "Chłodny jasny beż", "#D9C5B6"), ("Średnia cera", "Neutralny beż", "#C49D7D"), ("Średnia cera", "Złocisty beż", "#CEAA82"), ("Średnia cera", "Oliwkowy beż", "#D4BC95"), ("Średnia cera", "Naturalny beż", "#D3A68E"), ("Średnia cera", "Opalony beż", "#BF9075"), ("Średnia cera", "Miedziany beż", "#D28D62")],
}
def hexL(L):
    fy = (L[0] + 16) / 116; g = lambda t: t ** 3 if t ** 3 > .008856 else (t - 16 / 116) / 7.787; X, Y, Z = .95047 * g(fy + L[1] / 500), g(fy), 1.08883 * g(fy - L[2] / 200)
    return "#%02X%02X%02X" % tuple(max(0, min(255, round(255 * (12.92 * c if c <= .0031308 else 1.055 * max(c, 0) ** (1 / 2.4) - .055)))) for c in (X * 3.2404542 - Y * 1.5371385 - Z * .4985314, -X * .969266 + Y * 1.8760108 + Z * .041556, X * .0556434 - Y * .2040259 + Z * 1.0572252))
def moje(O, k, wszystkie=False): return [x for x in O if x["r"] in RODZ[k] and (wszystkie or x["s"] == "Rossmann") and (not x["b"] if k == "eyeshadow" else x["b"] if k == "shimmer" else True)]
def trojka(X, c):
    w = []
    for d, i in sorted((dE(c, x["L"]), i) for i, x in enumerate(X)):
        x = X[i]
        if any(x["m"] == z["m"] and (x["n"] == z["n"] or x["o"] == z["o"]) for z in w) or (len(w) == 2 and len({z["m"] for z in w + [x]}) < 2): continue
        w.append(x)
        if len(w) == 3: return tuple(sum(z["L"][j] for z in w) / 3 for j in range(3)), w
    return None
def dosun(X, h, mimo=False):
    p = lab(h); c = p
    for _ in range(4):
        t = trojka(X, c)
        if not t or dE(p, t[0]) > 4.5: break
        c = t[0]
    m = max(dE(c, z["L"]) for z in trojka(X, c)[1])
    return (c, m) if m <= 3.6 or mimo else (p, m)  # w Rossmannie nie ma trzech tak bliskich: kolor zostaje, a pomagaja sklepy marek
def main(R, luki):
    O = json.load(open(R + "/polka.json")); G = json.load(open(CEL + "/odcienie.json"))
    for x in O: x["L"] = lab(x["h"])
    for k in G:
        X, W = moje(O, k), moje(O, k, True); mam = []; D = {g: list(l) for g, l in G[k]}
        for g, n, h in NOWE.get(k, []):
            if not any(n == a for l in D.values() for a, _ in l): D.setdefault(g, []).append([n, h])
        zle = []
        for g in D:
            for o in D[g]:
                c, m = dosun(X, o[1])
                if m > 3.6: c, m = dosun(W, o[1], True)
                o[1] = hexL(c); mam.append(c)
                if m > 4: zle.append((o[0], round(m, 1)))
            D[g].sort(key=lambda o: lab(o[1])[0], reverse=(k, g) not in CIEMNE)
        blisko = [(a, b) for l in D.values() for a, h in l for q in D.values() for b, e in q if a < b and dE(lab(h), lab(e)) < 2.5]
        print(k, len(X), "kolorow", len(mam), "luzne", zle, "za blisko", blisko)
        G[k] = [[g, D[g]] for g in D]
        if luki:
            T = []
            for x in X:
                t = trojka(X, x["L"]); m = max(dE(t[0], z["L"]) for z in t[1])
                if m <= 3.4: T.append((m - .1 * min(15, sum(dE(x["L"], y["L"]) < 3.4 for y in X)), t[0], t[1]))
            for _, c, w in sorted(T, key=lambda t: t[0]):
                if all(dE(c, q) >= ODSTEP[k] for q in mam): mam.append(c); print("   LUKA", hexL(c), [f'{z["m"]} {z["o"]}' for z in w])
    if luki: return
    json.dump(G, open(CEL + "/odcienie.json", "w"), ensure_ascii=False, separators=(",", ":"))
    idx = lambda l: {v: i for i, v in enumerate(l)}; marki = sorted({x["m"] for x in O}); rodz = sorted({x["r"] for x in O}); skl = sorted({x["s"] for x in O}); M, Rz, S = idx(marki), idx(rodz), idx(skl); linie = {}; adr = {}
    for x in O: linie.setdefault((x["m"], x["n"]), len(linie)); adr.setdefault(x["u"].rsplit("/", 1)[0] + "/", len(adr))
    P = [[linie[(x["m"], x["n"])], x["o"], x["h"][1:], Rz[x["r"]], x["c"] or 0, adr[x["u"].rsplit("/", 1)[0] + "/"], x["u"].rsplit("/", 1)[1], (1 if x["b"] else 0) + {"matte": 2, "satin": 4, "gloss": 8}.get(x["f"], 0), x["e"] or "", S[x["s"]], x["oc"], x["il"]] for x in O]
    json.dump(dict(data=os.environ.get("DATA", "2026-12-30"), marki=marki, sklepy=skl, rodzaje=rodz, linie=[[M[m], n] for m, n in linie], adresy=list(adr), p=P), open(CEL + "/kosmetyki.json", "w"), ensure_ascii=False, separators=(",", ":"))
if __name__ == "__main__": main(sys.argv[1], "--luki" in sys.argv)
