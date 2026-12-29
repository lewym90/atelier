#!/usr/bin/env python3
"""surowe.json -> czysty katalog: jeden wpis na odcien, przypisany do elementu makijazu."""
import json, re, sys, collections, urllib.parse as up
sys.path.insert(0, __file__.rsplit("/", 1)[0])
def lin(c): c /= 255; return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
def lab(h):
    r, g, b = [lin(int(h[i:i + 2], 16)) for i in (1, 3, 5)]; X = (r * .4124564 + g * .3575761 + b * .1804375) / .95047; Y = r * .2126729 + g * .7151522 + b * .072175; Z = (r * .0193339 + g * .119192 + b * .9503041) / 1.08883
    f = lambda t: t ** (1 / 3) if t > .008856 else 7.787 * t + 16 / 116; return 116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))
from math import sqrt, atan2, degrees, radians, cos, sin, exp, hypot
def dE(p, q):
    L1, a1, b1 = p; L2, a2, b2 = q; C = (hypot(a1, b1) + hypot(a2, b2)) / 2; G = .5 * (1 - sqrt(C ** 7 / (C ** 7 + 25 ** 7))); A1, A2 = a1 * (1 + G), a2 * (1 + G); C1, C2 = hypot(A1, b1), hypot(A2, b2); h1, h2 = degrees(atan2(b1, A1)) % 360, degrees(atan2(b2, A2)) % 360
    dL, dC = L2 - L1, C2 - C1; dh = 0 if C1 * C2 == 0 else (h2 - h1 + 180) % 360 - 180; dH = 2 * sqrt(C1 * C2) * sin(radians(dh / 2)); Lm, Cm = (L1 + L2) / 2, (C1 + C2) / 2; hm = h1 + h2 if C1 * C2 == 0 else (h1 + h2) / 2 if abs(h1 - h2) <= 180 else (h1 + h2 + 360) / 2 if h1 + h2 < 360 else (h1 + h2 - 360) / 2
    T = 1 - .17 * cos(radians(hm - 30)) + .24 * cos(radians(2 * hm)) + .32 * cos(radians(3 * hm + 6)) - .2 * cos(radians(4 * hm - 63)); SL = 1 + .015 * (Lm - 50) ** 2 / sqrt(20 + (Lm - 50) ** 2); SC = 1 + .045 * Cm; SH = 1 + .015 * Cm * T; RT = -2 * sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)) * sin(radians(60 * exp(-((hm - 275) / 25) ** 2)))
    return sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH))
norm = lambda t: re.sub(r"[^a-z0-9ąćęłńóśźż]+", " ", t.lower()).strip()
LIMIT = r"cavalli|autumn delights|spring and the city|valentine|brides|bestie|disney|easter|egg cellent|summer edit|seashell|polly pocket|halloween|holiday|party animals|killer clown|smile or die|bleeding smile|sylwest|christmas|wsch[oó]d|limited|x mas"
ZLE = r"palet|quattro|trio|zestaw|\bset\b|\bkit\b|duo\b|duet|dwustronny|podwójny|pędzel|kalendarz|transparent|\bbaza|primer|topper|top coat|fixing|mgiełk|sztuczn|\bklej|glue|remover|pielegnacja|pielęgnacja skóry|spraye|scrub|peeling|maska |face body|sztyft do twarzy jelly|jellyous|fake but fabulous|kulkach|korektor|concealer|under eye|pod oczy|tinted moisturi|puder matuj|terrabaked"
def rodzaj(w):
    n = norm(w["linia"]); sc = up.urlparse(w["url"]).path; t = norm(n + " " + sc.replace("-", " ").replace("/", " ") + " " + (w["r"] if ">" in w["r"] else "")); L = lab(w["hex"]); hue = degrees(atan2(L[2], L[1])) % 360
    if re.search(LIMIT, t) or re.search(ZLE, t): return None
    if re.search(r"podkład|podklad|foundation|skin tint", n + " " + sc) and w["marka"] in ("Maybelline", "Kiko Milano", "Inglot", "NYX"): return "podklad"
    if "blush stix" in t or "buttermelt stix" in t: return "rozswietlacz" if L[0] > 80 else "bronzer" if 48 < hue < 100 and L[0] < 70 else "roz"
    if w["marka"] == "NYX" and re.search(r"highlighter", n): return "rozswietlacz"
    if w["marka"] == "NYX" and re.search(r"blush", n): return "roz"
    if w["marka"] == "Kiko Milano" and re.search(r"eye ?pencil|kajal|khol", n): return "eyeliner"
    if w["marka"] in ("Inglot", "Kiko Milano"):
        for a, b in (("cienie do powiek", "cienie"), ("mascary", "tusz"), ("konturowki", "konturowka"), ("pomadki", "pomadka"), ("blyszczyki", "blyszczyk"), ("brwi", "brwi"), ("eyelinery", "eyeliner"), ("kredki do oczu", "eyeliner"), ("podklady", "podklad"), ("rozswietlacz", "rozswietlacz"), ("bronzer", "bronzer"), ("roze", "roz"), ("twarz roz ", "roz")):
            if a in norm(w["r"]) + " ": return None if re.search(r"balm|scrub|oil free|care|remover|primer|rainbow", t) else b
    if re.search(r"brow\b|brwi|eyebrow", t): return "brwi"
    if re.search(r"liner do oczu|tusz do kresek|eyeliner|kajal|kohl|kredk\w* do oczu|eye pencil|tattoo liner|epic (ink|smoke)|automatic liner|long lasting liner|wing on it|incredible black|chameleon", t): return "eyeliner"
    if re.search(r"tusz|mascara|maskar|liftscara|lash", t): return "tusz"
    if re.search(r"konturówk|konturowk|lip ?liner|lip pencil|kredk\w* do ust|lip define|lifter liner|poutliner|million dollar pencil|ołówek do ust|line lock", t) and not re.search(r"pomadka i kont|crayon", t): return "konturowka"
    if re.search(r"balm|balsam|pielęgnacja ust|peptide|roll on", t): return None
    if re.search(r"błyszczyk|blyszczyk|lipgloss|lip gloss|gloss|lip oil|olejek|plump|juicy|lip sensation|cashmelt", t) and re.search(r"ust|lip|gloss", t) and not re.search(r"skin|podk", t): return "blyszczyk"
    if re.search(r"cień|cien|ceń|eye ?shadow|eye tint|color tattoo|eye glitter", t): return "cienie"
    if re.search(r"pomadk|szmink|lipstick|matte ink|vinyl ink|tint do ust\b|liquid lip|lip mud|lip cream|teddy|ink crayon|million dollars lips|lip color|lipcolor|shine loud", t) and "policzk" not in t: return "pomadka"
    if w["marka"] == "Maybelline" and "roz do policzkow i bronzer" in t: return "rozswietlacz" if L[0] > 82 else "bronzer" if 48 < hue < 100 and L[0] < 72 else "roz"
    if re.search(r"rozświetl|rozswietl|highlight|illuminat|glow shots|starglow", t) and not re.search(r"podkład|foundation|blush|róż|\broz\b|glow booster", t): return "rozswietlacz"
    if re.search(r"bronz|kontur|contour|brązuj|melted sun|magic shaper|tantastick", t): return "bronzer"
    if re.search(r"róż|blush|\broz\b|roze do|ust i policzk", t): return "roz"
    if re.search(r"podkład|podklad|foundation|skin tint|make em wonder|soft glam filter|skin perfector|skin filter|fit me|glaze tint", t): return "podklad"
    return None
OBCE = {"NYX_089": "Butter Gloss błyszczyk do ust", "NYX_1093": "Duck Plump błyszczyk do ust"}  # probki z karuzeli "podobne produkty"
OGON = {"Eyesha": "Eyeshadow", "Sk": "Skin", "F": "Fluid", "Ge": "Gel", "Glo": "Gloss", "Foun": "Foundation", "Foundatio": "Foundation", "Perfect": "Perfector"}
def kiko(l, o):
    """W adresach Kiko nazwa bywa ucieta, a numer odcienia doklejony do linii."""
    l = re.sub(r" \d+ Online Only$", "", l); m = re.search(r"(?: (\d\d))? (\d+ ?[A-Za-z]{1,2}|N)$", l) if "Foundation" in l else None
    if m: l = l[:m.start()]; o = (m.group(0).strip().upper() + " " + o) if not re.match(r"\d", o) else o
    w = l.split(); w[-1] = OGON.get(w[-1], w[-1]) if len(l) > 40 or w[-1] == "Eyesha" else w[-1]; l = " ".join(w)
    return re.sub(r"\bSpf\b", "SPF", re.sub(r"\bBb\b", "BB", l)).replace("Ee Cream", "EE Cream").replace("Scultping", "Sculpting").replace("Lipglosscoat", "Lipgloss Coat").replace("Serumfoundation", "Serum Foundation").replace("Sculptbronze", "Sculpt Bronze").replace("Eyepencil", "Eye Pencil"), o
def nazwa_linii(t):
    """Krzyczace wielkie litery zamienia na zwykle, skroty typu SPF i HD zostawia."""
    t = " ".join(w.capitalize() if len(w) > 1 and w.isupper() and w.isalpha() and w not in ("HD", "SPF", "BB", "EE", "DS", "NF", "II", "XXL", "XL") else w for w in t.split()); t = re.sub(r"(?i)club k by kiko milano ", "Club K ", t); t = re.sub(r"\b(DO|I|W|Z)\b", lambda m: m.group(1).lower(), t); t = re.sub(r"\bDo (Ust|Policzków|Rzęs|Twarzy|Brwi|Oczu|Powiek)\b", lambda m: m.group(0).lower(), t).replace("Waterproof Brown Mascara", "Waterproof"); return t[:1].upper() + t[1:]
def wykon(n):
    return "gloss" if re.search(r"vinyl|shine|gloss|glass|winyl|lśni|glaze|glow", n) else "matte" if re.search(r"mat|blur|mouss|mus|suede|velvet|crayon|teddy|whip|lip cream|mud|souffl", n) else "satin"
BLASK = r"\bshine\b|water eyeshadow|twinkle|\bds\b|\bamc\b|\bavp\b|pearl|glitter|shimmer|metal|jewel|sparkl|brokat|chrome|foil|glow|pearl|perł|diamond|holo|duochrome|star|błysk|satin|satyn|multi|galax|crystal|glam"
def main(R):
    W = json.load(open(R + "/surowe.json")); O = {}; odrz = collections.Counter()
    swoje = {re.search(r"NYX_\d+", w["r"]).group(0): w["linia"] for w in W if w["marka"] == "NYX"}
    for w in W:
        if w["marka"] == "NYX":
            a, b = re.search(r"NYX_\d+", w["r"]).group(0), re.search(r"NYX_\d+", w["url"]).group(0)
            if a != b:
                if b in swoje or b not in OBCE: continue
                w = dict(w, linia=OBCE[b], r="blyszczyk|" + b)
        r = rodzaj(w)
        if not r: odrz[w["marka"] + ": " + w["linia"]] += 1; continue
        l = re.sub(r"[®™]", "", w["linia"]).replace("Ceń ", "Cień ").replace("sztycie", "sztyfcie").strip(" -–"); l = re.sub(r"\s+[–-]\s+.*$", "", l) if w["marka"] == "Golden Rose" else l; o = re.sub(r"[®™]", "", w["odcien"]).replace("Numer koloru:", "").strip()
        if w["marka"] == "Wibo": l = re.sub(r" (S|T)\b", lambda m: "'" + m.group(1).lower(), l.title())
        if norm(o).startswith(norm(l)): o = re.sub(r"^\W+", "", o[len(l):]).strip() or o
        if w["marka"] == "Kiko Milano": l, o = kiko(l, o)
        l = nazwa_linii(l).replace(" -Tusz", ", tusz").replace("GOT", "got"); o = re.sub(r"\s+", " ", o); o = nazwa_linii(o) if o.isupper() and len(o) > 4 else o; o = re.sub(r"^0*(\d+) 0*\1\b", r"\1", o); L = lab(w["hex"])
        if L[0] > 97 or (r not in ("rozswietlacz", "podklad", "cienie") and L[0] > 90): continue
        if re.search(r"clear|transparent|bezbarwn|universal|przezroczyst", o, re.I): continue
        c = w["cena"] if w["cena"] and w["cena"] > 1 else None; k = (w["marka"], norm(l), norm(o)); x = dict(m=w["marka"], n=l, o=o, h=w["hex"], r=r, c=c, u=w["url"], b=bool(re.search(BLASK, norm(l + " " + o))), kon="koncowka" in w["z"], e=w.get("ean") or None, f=wykon(norm(l)) if r in ("pomadka", "blyszczyk") else None)
        if k not in O or (O[k]["c"] is None and c): O[k] = x
    O = [x for x in O.values() if not x["kon"]]
    json.dump(O, open(R + "/katalog.json", "w"), ensure_ascii=False, indent=0)
    print(len(O), collections.Counter(x["r"] for x in O)); T = collections.defaultdict(collections.Counter)
    for x in O: T[x["r"]][x["m"]] += 1
    for r in T: print(r, dict(T[r]))
    print("odrzucone:", odrz.most_common(70))
if __name__ == "__main__": main(sys.argv[1])
