#!/usr/bin/env python3
"""Zbiera odcienie kosmetykow sprzedawanych w Polsce ze stron ich marek: nazwa, numer, kolor, cena, adres.
Kolor pochodzi od producenta (kod podany na stronie) albo z jego wlasnej probki odcienia. Niczego nie zgaduje.
Uklon dla stron: przerwa miedzy zapytaniami, pamiec podreczna, pomijanie stron, ktore zabraniaja automatow.
Uzycie: python3 narzedzia/odcienie.py folder_roboczy  ->  folder_roboczy/surowe.json
"""
import warnings; warnings.simplefilter('ignore')
import concurrent.futures as cf, hashlib, html, io, json, os, re, subprocess, sys, time, urllib.parse as up
R = sys.argv[1]; os.makedirs(R + "/cache", exist_ok=True)
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36"
def pobierz(u, bin=False, przerwa=0.6):
    p = f"{R}/cache/{hashlib.sha1(u.encode()).hexdigest()}"
    if not os.path.exists(p):
        r = subprocess.run(["curl", "-sL", "-m", "45", "-A", UA, "-o", p, "-w", "%{http_code}", u], capture_output=True, text=True)
        time.sleep(przerwa)
        if r.stdout != "200": open(p, "wb").close()
    b = open(p, "rb").read(); return b if bin else b.decode("utf8", "replace")
czysc = lambda t: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t or ""))).strip()
W = []
def dodaj(marka, linia, odcien, hex_, cena, url, rodz, zrodlo, ean=None):
    hex_ = hex_.lower().lstrip("#")
    if re.fullmatch(r"[0-9a-f]{6}", hex_) and odcien: W.append(dict(marka=marka, linia=czysc(linia), odcien=czysc(odcien), hex="#" + hex_.upper(), cena=cena, url=url, r=rodz, z=zrodlo, ean=ean))

def maybelline():
    m = pobierz("https://www.maybelline.pl/sitemap.xml"); kat = {"makijaz-ust/szminki": "pomadka", "makijaz-ust/blyszczyk-do-ust": "blyszczyk", "makijaz-ust/konturowka-do-ust": "konturowka", "makijaz-oczu/brwi": "brwi", "makijaz-oczu/cienie-do-powiek": "cienie", "makijaz-oczu/eyeliner": "eyeliner", "makijaz-oczu/tusz-do-rzes": "tusz", "makijaz-twarzy/podklad": "podklad", "makijaz-twarzy/roz-do-policzkow-i-bronzer": "roz", "makijaz-twarzy/rozswietlacz": "rozswietlacz"}
    for u in re.findall(r"<loc>([^<]+)", m):
        k = next((v for a, v in kat.items() if f"/{a}/" in u), None)
        if not k: continue
        s = pobierz(u); t = re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S)
        for b in re.findall(r"<input[^>]*data-color=\"[0-9a-fA-F]{6}\"[^>]*>", s, re.S):
            g = lambda a: (re.search(rf'{a}="([^"]*)"', b) or [None, ""])[1]
            dodaj("Maybelline", g("data-product-name") or (t and t.group(1)), g("data-display-name"), g("data-color"), None, u, k + ("|" + u.rsplit("/", 1)[1]), "kod producenta")

def goldenrose():
    m = pobierz("https://goldenrose.pl/product-sitemap.xml")
    for u in re.findall(r"<loc>([^<]+)", m):
        if not re.search(r"/(usta|oczy|cera|twarz|brwi)", u): continue
        s = pobierz(u); v = re.search(r'data-product_variations="(.*?)"\s*>', s, re.S)
        if not v: continue
        try: L = json.loads(html.unescape(v.group(1)))
        except Exception: continue
        if not isinstance(L, list): print("GR bez wariantow:", u); continue
        t = czysc((re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S) or [None, ""])[1]); bez = {}
        for x in L:
            h = str(x["attributes"].get("attribute_pa_kolor-wariantu", "")); n = czysc(str(x.get("num", ""))) or str(x.get("sku", "")).rsplit("_", 1)[-1]
            c = x.get("display_price"); dodaj("Golden Rose", re.sub(r"\s*[-–]?\s*Golden Rose$", "", t), n, h[:6], c, u, u, "kod producenta")

def wibo():
    d = pobierz("https://wibo.pl/"); kat = sorted(set(re.findall(r'href="(https://wibo\.pl/\d+-[a-z0-9-]+)"', d)))
    for k in kat:
        if re.search(r"paznok|pielegn|akces|pedzl|lakier|zestaw|manicure|gadz", k): continue
        for n in range(1, 9):
            s = pobierz(k + (f"?page={n}" if n > 1 else "")); a = re.findall(r'<a [^>]*class="color item[^>]*>', s)
            if not a: break
            for b in a:
                g = lambda q: html.unescape((re.search(rf'{q}="([^"]*)"', b) or [None, ""])[1]); h = re.search(r"background-color:\s*#([0-9a-fA-F]{6})", b); u = g("href")
                if not h or not u: continue
                c = g("data-price-attribute-value"); sl = u.split("#")[0].rsplit("/", 1)[1]; dodaj("Wibo", re.sub(r"-\d+\.html$", "", sl).replace("-", " "), g("title"), h.group(1), round(float(c), 2) if c else None, u, k + "|" + u, "kod producenta")
            if f"page={n+1}" not in s: break

def nyx():
    K = {"usta/szminki": "pomadka", "usta/p%C5%82ynne-pomadki": "pomadka", "usta/b%C5%82yszczyki-do-ust": "blyszczyk", "usta/konturowki": "konturowka", "oczy/eyelinery": "eyeliner", "oczy/brwi": "brwi", "oczy/cienie-do-powiek": "cienie", "oczy/brokaty-i-pigmenty": "cienie", "oczy/tusze-do-rz%C4%99s": "tusz", "twarz/podk%C5%82ady": "podklad", "twarz/ro%C5%BCe": "roz", "twarz/roz%C5%9Bwietlanie-i-konturowanie": "rozswietlacz", "twarz/bronzery": "bronzer"}
    byly = set()
    for k, r in K.items():
        s = pobierz("https://www.nyxcosmetics.pl/" + k)
        for u in sorted(set(re.findall(r'href="(/[^"?#]+/NYX_\d+\.html)', s))):
            if u in byly: continue
            byly.add(u); d = pobierz("https://www.nyxcosmetics.pl" + u); t = czysc((re.search(r"<h1[^>]*>(.*?)</h1>", d, re.S) or [None, ""])[1]); c = re.search(r'"price"\s*:\s*"?([\d.]+)', html.unescape(d)); w = set()
            for a in re.findall(r'<a class="c-swatch [^>]*>', d, re.S):
                n = re.search(r'data-js-title="([^"]+)"', a); h = re.search(r"background-color:\s*#([0-9a-fA-F]{6})", a); g = re.search(r'\shref="([^"]+)"', a)
                if n and h and n.group(1) not in w: w.add(n.group(1)); dodaj("NYX", t, n.group(1).replace(" - ", " "), h.group(1), float(c.group(1)) if c else None, html.unescape(g.group(1)) if g else "https://www.nyxcosmetics.pl" + u, r + "|" + u, "kod producenta")

from PIL import Image
def probka(b):
    """Kolor z probki producenta: srodek obrazka, mediana, bez bialego tla."""
    i = Image.open(io.BytesIO(b)).convert("RGB"); w, h = i.size; i = i.crop((w // 5, h // 5, w - w // 5, h - h // 5)); px = list(i.getdata()); d = [p for p in px if min(p) < 246] or px
    if len(d) < len(px) * 0.5: return None, 1
    m = [sorted(c)[len(c) // 2] for c in zip(*d)]; roz = sum(sum(abs(p[k] - m[k]) for k in range(3)) for p in d) / len(d)
    return "%02x%02x%02x" % tuple(m), roz
def inglot():
    KAT = ["32-cienie-do-powiek", "72-cienie-do-powiek", "27-roze-do-policzkow", "71-roze-do-policzkow", "126-bronzery-do-twarzy", "208-bronzery", "29-rozswietlacze-do-twarzy", "130-rozswietlacze-do-twarzy"]; P = {}
    for k in KAT:
        s = pobierz("https://inglot.pl/" + k)
        for u in re.findall(r'href="(https://inglot\.pl/[a-z-]+/\d+[^"#?]+)', s):
            m = re.search(r"\.pl/([a-z-]+)/(\d+)-", u)
            if m and m.group(1) in k: P.setdefault(m.group(2), (u, k.split("-", 1)[1]))
    print("Inglot produkty:", len(P), flush=True)
    for u, k in P.values():
        s = pobierz(u, przerwa=1.5); t = czysc((re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S) or [None, ""])[1]); c = re.search(r'regular-price">\s*(\d+,\d\d)', s) or re.search(r'class="product-price[^>]*>.{0,200}?(\d+,\d\d)', s, re.S); byl = set()
        for m in re.finditer(r'<label data-quantity="(-?\d+)"[^>]*>(.*?)</label>', s, re.S):
            z = re.search(r"/img/co/\d+\.jpg", m.group(2)); a = re.search(r'data-url="([^"]+)"', m.group(2)); n = czysc((re.search(r"attribute-name[^>]*>(.*?)<", m.group(2), re.S) or [None, ""])[1])
            if not z or not n or n in byl or int(m.group(1)) <= 0: continue
            byl.add(n)
            try: h, roz = probka(pobierz("https://inglot.pl" + z.group(0), True, 0.15))
            except Exception: continue
            if h: dodaj("Inglot", t, n, h, float(c.group(1).replace(",", ".")) if c else None, "https:" + a.group(1) if a else u, k, f"probka {roz:.0f}")
def kiko():
    s = pobierz("https://www.kikocosmetics.com/pl-pl/c/makijaz/usta/konturowki/"); K = sorted(set(re.findall(r'"(/pl-pl/c/makijaz/(?:usta|oczy|twarz)/[^"/]+/)"', s))); byl = set()
    print("Kiko kategorie:", len(K), flush=True)
    for k in K:
        if re.search(r"baz|zestaw|pedzl|sztuczne|demaki|palet|puder|pudr|utrwal|pielegn|korektor|bestsell", k): continue
        d = pobierz("https://www.kikocosmetics.com" + k)
        for m in re.finditer(r'\{"color":"([^"]+)","droplet":"(https://[^"]+)","objectID":"(\d+)","prices":\{(.*?)\}.*?"slug":"([^"]+)"', d):
            if m.group(3) in byl: continue
            byl.add(m.group(3)); c = re.search(r'"oldValue":([\d.]+)', m.group(4)) or re.search(r'"value":([\d.]+)', m.group(4)); sl = m.group(5); n = re.sub(r"-\d+$", "", sl).replace("-", " ").title()
            try: h, roz = probka(pobierz(m.group(2), True, 0.12))
            except Exception: continue
            if h: dodaj("Kiko Milano", n, json.loads('"' + m.group(1) + '"'), h, float(c.group(1)) if c else None, "https://www.kikocosmetics.com/pl-pl/p/" + sl + "-" + m.group(3) + "/", k, f"probka {roz:.0f}")
def cosnova(marka, host):
    m = pobierz(f"https://{host}/pl-pl/sitemap-pdp.xml"); wid = {}
    for u in re.findall(r"<loc>([^<]+)", m): wid.setdefault(u.rsplit("/", 1)[1], u)
    POM = r"nail|brush|sponge|polish|remover|cleans|cream|serum|mask|spray|bag|case|curler|tweezer|sharpen|scent|fragran|perfume|paper|patch|puff|primer|base$|fixing|setting|lash-glue|false|hair|body|hand|foot|sticker|tattoo|mirror|tissue|wipe|toner|gel-eye-patch|peeling|scrub|balm-stick|care|applicator|pinsel|palette|quattro|trio|set$|top-coat|cuticle"
    U = [u for s, u in sorted(wid.items()) if not re.search(POM, s) or re.search(r"cream-blush|creamy|lip-cream|eye-?shadow-cream|cream-lip", s)]
    print(marka, "kart:", len(U), flush=True)
    for u in U:
        s = pobierz(u); L = re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S); kat = ""; info = {}; nazwa = ""
        for l in L:
            try: j = json.loads(l)
            except Exception: continue
            for o in j if isinstance(j, list) else [j]:
                if o.get("@type") == "BreadcrumbList": kat = " > ".join(str(e["item"]["name"]) for e in o["itemListElement"][1:-1])
                if o.get("@type") == "ProductGroup":
                    nazwa = o.get("name", nazwa)
                if o.get("@type") == "Product": nazwa = nazwa or o.get("name", "")
        for i in re.finditer(r'\\"id\\":\\"(\d+)\\",\\"idFull\\":\\"\d+\\",\\"gtin\\":\\"(\d*)\\",\\"name\\":\\"(.*?)\\",\\"color\\":\{\\"name\\":\\"(.*?)\\",\\"number\\":\\"(.*?)\\"(.{0,220}?)\\"price\\":([\d.]+)(.{0,260})', s):
            info[i.group(1)] = dict(ean=i.group(2), nr=i.group(5), cena=float(i.group(7)), kon="Last-Chance" in i.group(8), odc=i.group(4))
        for a in re.finditer(r'<a title="([^"]+)"[^>]*href="(/pl-pl/p/(\d+)/[^"]+)"[^>]*color-selector__variant[^>]*>(.*?)</a>', s, re.S):
            z = re.search(r"https://i8\.amplience\.net/i/Cosnova/[A-Za-z0-9_%.-]+", a.group(4)); f = info.get(a.group(3), {})
            if not z: continue
            b = pobierz(html.unescape(z.group(0)) + "?w=40&h=40&fmt=png", True, 0.08)
            try: h, roz = probka(b)
            except Exception: continue
            if h: dodaj(marka, nazwa, f"{f.get('nr','')} {html.unescape(a.group(1))}".strip(), h, f.get("cena"), f"https://{host}{a.group(2)}", kat, f"probka {roz:.0f}" + (" koncowka" if f.get("kon") else ""), f.get("ean"))

if __name__ == "__main__":
    Z = [maybelline, goldenrose, wibo, nyx, inglot, kiko, lambda: cosnova("Catrice", "www.catrice.eu"), lambda: cosnova("Essence", "www.essence.eu")]
    with cf.ThreadPoolExecutor(8) as e:
        for f in cf.as_completed([e.submit(z) for z in Z]):
            try: f.result()
            except Exception as x: print("BLAD", repr(x), flush=True)
    json.dump(W, open(R + "/surowe.json", "w"), ensure_ascii=False, indent=0); print("razem", len(W))
