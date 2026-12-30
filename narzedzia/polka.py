#!/usr/bin/env python3
"""rossmann.json + trzy marki spoza Rossmanna -> polka.json: to, co naprawde da sie kupic w drogerii.
Uzycie: polka.py <folder rossmanna> <folder z katalog.json>"""
import collections, glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from katalog import lab, norm
A, B = sys.argv[1], sys.argv[2]
OC = {}  # oceny sa tylko na listach kategorii
for f in glob.glob(A + "/cache/*.json"):
    d = json.load(open(f))
    for x in (d or {}).get("items", []) if isinstance(d, dict) else []: OC[x.get("id")] = (x.get("averageRating") or 0, x.get("totalReviews") or 0)
ZLE = r"palet|zestaw|\bduo\b|\btrio\b|quattro|\d+ ?(kolor|w 1 odcieni|cieni)|pędzel|\bbaza|primer|top ?coat|utrwalając\w* do|bezbarwn|przezroczyst|transparent|\bclear\b|korektor|odżywk|serum do rzęs|do paznokci|henna|mydeł|peeling|maska|naklejk|kalendarz|pielęgnacyjn\w* do ust|ochronn|dla dzieci|stitch|kitty|kuromi|smacker"
MAT, POL = r"matow|\bmat\b|matt|matte|blur|velvet|aksamit|pudrow|mousse|suede", r"błyszcz|połysk|lustrzan|winyl|vinyl|glow|shine|gloss|lśni|glass|mokr"
BLASK = r"shimmie|błyszcz|metal|brokat|perł|shimmer|glitter|foli|rozświetl|diament|glow|sparkl|chrome|holo|satyn|multi|mienią|kameleon|duochrom|star"
SKROT = {"NYX Professional Makeup": "NYX", "Maybelline New York": "Maybelline", "L'Oréal Paris": "L'Oréal", "Eveline Cosmetics": "Eveline", "MUA MakeUp Academy": "MUA", "Yves Saint Laurent": "YSL"}
EAN = {x["ean"] for x in json.load(open(A + "/rossmann.json"))}  # Catrice i Essence sa tez w Hebe i Naturze, wiec biore i te odcienie, ktorych Rossmann nie ma
O, odrz = {}, collections.Counter()
for x in json.load(open(A + "/rossmann.json")):
    t = (x["n"] + " " + x["op"]).lower(); r = x["r"]; h = x["hex"]; o = x["odc"] or ""
    if x["dost"] != "available" or not x["c"]: odrz["niedostepne"] += 1; continue
    if re.search(ZLE, t): odrz["inny rodzaj"] += 1; continue
    # pojedynczy odcien nie ma kodu koloru; czern i braz tuszu albo eyelinera sa jednoznaczne, reszty nie zgaduje
    if not h and r in ("tusz", "eyeliner"):
        nr = re.search(r"nr ([^;,]+)", x["op"]); o = o or (nr.group(1).strip() if nr else "")
        if re.search(r"czarn|\bblack|noir", t): h = "#000000"; o = o or "Czarny"
        elif re.search(r"brązow|\bbrown", t): h = "#3D2D2B"; o = o or "Brązowy"
    if not h or not re.fullmatch(r"#[0-9a-fA-F]{6}", h): odrz["bez koloru"] += 1; continue
    L = lab(h)
    if L[0] > 97 or (r not in ("rozswietlacz", "podklad", "cienie", "eyeliner") and L[0] > 90): odrz["biale"] += 1; continue
    if r == "pomadka" and re.search(r"balsam|olejek", t): r = "blyszczyk"
    if r in ("roz", "bronzer") and "rozświetlacz" in t and "róż" not in t and "bronzer" not in t: r = "rozswietlacz"
    if r == "roz" and re.search(r"bronzer", t) and "róż" not in t: r = "bronzer"
    if r == "eyeliner" and re.search(r"do brwi", t): r = "brwi"
    if r == "bronzer" and L[1] > 28: r = "roz"
    o = re.sub(r"\s+", " ", o).strip(" ,;#-"); o = re.sub(r"^(?:nr|Nr)\s*", "", o) or "bez numeru"
    n = re.sub(r"\s+", " ", x["n"]).strip(" !,"); n = n if n else re.split(r",", x["op"])[0].capitalize()
    f = None if r not in ("pomadka", "blyszczyk") else "matte" if re.search(MAT, t) and r == "pomadka" else "gloss" if r == "blyszczyk" or re.search(POL, t) else "satin"
    k = (x["m"], norm(n), norm(o), r); oc = OC.get(x["id"], (0, 0)); m = SKROT.get(x["m"], x["m"])
    O.setdefault(k, dict(m=m, n=n, o=o, h=h.upper(), r=r, c=x["c"], u="https://www.rossmann.pl" + x["u"], b=bool(re.search(BLASK, t)), f=f, e=x["ean"] or None, s="Rossmann", oc=round(oc[0], 1), il=oc[1]))
R = list(O.values()); K = [dict(x, s=x["m"], oc=0, il=0) for x in json.load(open(B + "/katalog.json")) if x["m"] in ("Golden Rose", "Inglot", "Kiko Milano") or (x["m"] in ("Catrice", "Essence") and x["c"] and x["e"] and x["e"] not in EAN)]
json.dump(R + K, open(B + "/polka.json", "w"), ensure_ascii=False, indent=0)
print("Rossmann", len(R), "marek", len({x["m"] for x in R}), "spoza", len(K), dict(odrz)); print(collections.Counter(x["r"] for x in R)); print(collections.Counter(x["m"] for x in R).most_common(100))
