#!/usr/bin/env python3
"""Odcienie z Rossmann.pl: kolor (hex), cena, EAN i dostepnosc kazdego wariantu. robots.txt nie zabrania kategorii ani kart.
Uzycie: rossmann.py <folder>. Jedno zapytanie na raz, z przerwa; pobrane strony zostaja w cache."""
import hashlib, html, json, os, re, subprocess, sys, time
R = sys.argv[1]; C = R + "/cache"; os.makedirs(C, exist_ok=True); H = "https://www.rossmann.pl"
KAT = {"usta/szminki-i-pomadki,13013": "pomadka", "usta/blyszczyki,13014": "blyszczyk", "usta/konturowki-do-ust,13015": "konturowka", "usta/tinty,20380": "pomadka", "oczy/cienie-do-powiek,13002": "cienie", "oczy/eyelinery,13003": "eyeliner", "oczy/kredki-do-oczu,13004": "eyeliner", "oczy/tusze-do-rzes,13001": "tusz",
       "brwi/kredki-do-brwi,13017": "brwi", "brwi/tusze-zele-i-maskary-do-brwi,13018": "brwi", "brwi/pomady-i-woski-do-brwi,13019": "brwi", "brwi/cienie-i-pudry-do-brwi,13020": "brwi", "twarz/podklady-do-twarzy,12004": "podklad", "twarz/kremy-bb-i-cc,12005": "podklad", "twarz/bronzery,12009": "bronzer", "twarz/roze-do-policzkow,12010": "roz", "twarz/rozswietlacze,12008": "rozswietlacz"}
def dane(u):
    p = C + "/" + hashlib.md5(u.encode()).hexdigest() + ".json"
    if os.path.exists(p): return json.load(open(p))
    for i in range(3):
        w = subprocess.run(["curl", "-s", "-L", "-m", "40", "-A", "Mozilla/5.0", "-w", "\n@@%{http_code}", H + u], capture_output=True).stdout.decode("utf8", "ignore"); s, k = w.rsplit("\n@@", 1); time.sleep(0.6); m = re.search(r'__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S)
        if k == "200" and m: j = json.loads(m.group(1))["props"]["pageProps"]; break
        if k in ("403", "429"): sys.exit(f"Rossmann odmawia ({k}). Koncze, nie obchodze tego.")
        if k == "404": return None
        time.sleep(4)
    else: return None
    if "/kategoria/" in u: d = j["pageProps"]["dehydratedFilters"]["queries"][0]["state"]["data"]; d = {"items": d["items"], "reszta": {k: v for k, v in d.items() if isinstance(v, int)}}
    else: d = j["initialState"]["product"]["product"]
    json.dump(d, open(p, "w"), ensure_ascii=False); return d
L = {}
for k, r in KAT.items():
    n = 1; przed = len(L)
    while n < 80:
        d = dane(f"/kategoria/makijaz-i-paznokcie/{k}" + (f"?Page={n}" if n > 1 else ""))
        nowe = [x for x in (d or {}).get("items", []) if x.get("type") == "Product" and x["id"] not in L]
        if not d or not d["items"] or not nowe: break
        for x in nowe: L[x["id"]] = dict(id=x["id"], m=x["brand"], n=x["name"], op=x["caption"], c=x["price"], ean=(x.get("eanNumber") or [""])[0], u=x["navigateUrl"], r=r, dost=x.get("availability"), hex=None, odc="")
        n += 1
    print(k, len(L) - przed, "stron", n - 1, flush=True)
json.dump(L, open(R + "/lista.json", "w"), ensure_ascii=False); mam = set(); ile = 0
for i, x in list(L.items()):
    if i in mam: continue
    d = dane(x["u"]); mam.add(i); ile += 1
    for v in (d or {}).get("colorVariants") or []:
        mam.add(v["productId"]); y = L.get(v["productId"])
        if not y: y = L[v["productId"]] = dict(x, id=v["productId"], n=v["line"].strip() or x["n"], op=v["caption"], c=None, ean="", u=v["navigateUrl"], dost=None)
        y["hex"] = v["hex"]; y["odc"] = v["name"]
    for w in (d or {}).get("variants") or []:
        for v in w["productsVariants"]:
            if v["productId"] in L and v.get("availability"): L[v["productId"]]["dost"] = v["availability"]
    if ile % 50 == 0: print("kart", ile, "odcieni", sum(1 for x in L.values() if x["hex"]), "z", len(L), flush=True); json.dump(list(L.values()), open(R + "/rossmann.json", "w"), ensure_ascii=False)
json.dump(list(L.values()), open(R + "/rossmann.json", "w"), ensure_ascii=False, indent=0); print("KONIEC", len(L), sum(1 for x in L.values() if x["hex"]))
