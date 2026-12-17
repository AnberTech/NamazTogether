#!/usr/bin/env python3
"""NamazTogether dil dosyalarını ve sayfalarını üretir. Kullanım: python3 site/_src/derle.py
Kaynak: _src/dil/<dil>.json (Türkçe ve İngilizce elle, kalanı çeviri). Üretilen: js/diller/*.js, kök ve <dil>/ sayfaları, sitemap.xml.
Üretilen dosyalar elle düzenlenmez. Türkçe kökte (/NamazTogether/), diğer diller küçük harfli klasörde (/NamazTogether/pt-br/)."""
import html, json, pathlib, re, shutil
KOK = pathlib.Path(__file__).resolve().parents[1]; SRC = KOK / "_src/dil"; U = "https://namaz.anbertech.app/"; ANA = "https://anbertech.app/"
GUNCEL = "2026-12-17"; CSS = "1.5.5"
DILLER = [("tr", "Türkçe", "tr_TR"), ("en", "English", "en_US"), ("ar", "العربية", "ar_AR"), ("cs", "Čeština", "cs_CZ"), ("da", "Dansk", "da_DK"), ("de", "Deutsch", "de_DE"),
          ("el", "Ελληνικά", "el_GR"), ("es", "Español", "es_ES"), ("es-MX", "Español (México)", "es_MX"), ("fa", "فارسی", "fa_IR"), ("fi", "Suomi", "fi_FI"), ("fr", "Français", "fr_FR"),
          ("he", "עברית", "he_IL"), ("hi", "हिन्दी", "hi_IN"), ("hu", "Magyar", "hu_HU"), ("id", "Bahasa Indonesia", "id_ID"), ("it", "Italiano", "it_IT"), ("ja", "日本語", "ja_JP"),
          ("ko", "한국어", "ko_KR"), ("ms", "Bahasa Melayu", "ms_MY"), ("nb", "Norsk bokmål", "nb_NO"), ("nl", "Nederlands", "nl_NL"), ("pl", "Polski", "pl_PL"), ("pt-BR", "Português (Brasil)", "pt_BR"),
          ("pt-PT", "Português (Portugal)", "pt_PT"), ("ro", "Română", "ro_RO"), ("ru", "Русский", "ru_RU"), ("sv", "Svenska", "sv_SE"), ("th", "ไทย", "th_TH"), ("uk", "Українська", "uk_UA"),
          ("vi", "Tiếng Việt", "vi_VN"), ("zh-Hans", "简体中文", "zh_CN"), ("zh-Hant", "繁體中文", "zh_TW")]
VAR = [d for d in DILLER if (SRC / f"{d[0]}.json").exists()]
M = {k: json.loads((SRC / f"{k}.json").read_text()) for k, *_ in VAR}
e = lambda s: html.escape(s, quote=True)
yon = lambda k: "rtl" if k in ("ar", "fa", "he") else "ltr"
klasor = lambda k: "" if k == "tr" else k.lower() + "/"
giz = lambda k: "gizlilik" if k == "tr" else "privacy"
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
def yaz(p, s): p = KOK / p; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(s)

TEMA = "try { var a = JSON.parse(localStorage.getItem('nt.ayar') || '{}'); if (a.tema === 'acik' || a.tema === 'koyu') document.documentElement.dataset.tema = a.tema; } catch (e) {}"
# Yalnız kökte, kişi başka dil seçmişse: o dilin sayfası. Davetle gelen ilk ziyaretçi linkin dilini hiç bilmiyorsa kendi diline gider.
YONLEN = """try {
      var ds = %s, l = location, kod = %s, s = JSON.parse(localStorage.getItem('nt.ayar') || '{}').dil, h = null;
      if (s && ds.indexOf(s) >= 0) { if (kod === 'tr' && s !== 'tr') h = s; }
      else if (!s && /[?&]davet=|^\\?[A-Za-z0-9]{8}(=?&|=?$)/.test(l.search) && !localStorage.getItem('nt.oturum')) {
        var bul = function (x) { x = x.toLowerCase(); if (/^zh/.test(x)) return /hant|tw|hk|mo/.test(x) ? 'zh-Hant' : 'zh-Hans'; if (x === 'pt') return 'pt-BR'; if (/^no|^nn/.test(x)) return 'nb';
          if (/^es-(?!es)/.test(x)) return 'es-MX'; return ds.find(function (d) { return d.toLowerCase() === x; }) || ds.find(function (d) { return d === x.split('-')[0]; }); };
        var istek = (navigator.languages || [navigator.language]).map(bul).filter(Boolean);
        if (istek.length && !istek.some(function (d) { return d.split('-')[0] === kod.split('-')[0]; })) h = istek[0];
      }
      if (h) l.replace('%s' + (h === 'tr' ? '' : h.toLowerCase() + '/') + l.search + l.hash);
    } catch (e) {}"""

def alt(yol):  # yol(k): o dildeki sayfanın adresi (U'dan sonrası)
    s = "".join(f'  <link rel="alternate" hreflang="{k}" href="{U}{yol(k)}">\n' for k, *_ in VAR)
    return s + f'  <link rel="alternate" hreflang="x-default" href="{U}{yol("en")}">\n'

def bas(k, baslik, aciklama, yol, derin, ek="", tur="website", kart=None):
    # kart: paylaşım kartının (kısa başlık, kısa cümle) çifti; Google başlığı ve açıklaması ayrı kalır.
    yerel = next(d[2] for d in VAR if d[0] == k); og = "og.jpg?v=5" if k == "tr" else f"og-{k.lower()}.jpg"
    return f'''<!DOCTYPE html>
<html lang="{k}" dir="{yon(k)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#1746C7">
  <title>{e(baslik)}</title>
  <meta name="description" content="{e(aciklama)}">
  <link rel="canonical" href="{U}{yol(k)}">
{alt(yol)}  <meta property="og:type" content="{tur}">
  <meta property="og:site_name" content="NamazTogether">
  <meta property="og:locale" content="{yerel}">
  <meta property="og:title" content="{e(kart[0] if kart else baslik)}">
  <meta property="og:description" content="{e(kart[1] if kart else aciklama)}">
  <meta property="og:url" content="{U}{yol(k)}">
  <meta property="og:image" content="{U}simge/{og}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
{ek}  <link rel="icon" href="{derin}simge/simge.svg?v=3" type="image/svg+xml">
  <link rel="icon" href="{derin}simge/simge-192.png?v=3" sizes="192x192" type="image/png">
  <link rel="apple-touch-icon" href="{derin}simge/simge-180.png?v=3">
  <link rel="stylesheet" href="{derin}css/stil.css?v={CSS}">
'''

ORG = {"@type": "Organization", "@id": ANA + "#org", "name": "AnberTech", "url": ANA, "sameAs": ["https://apps.apple.com/developer/id1811127694", "https://play.google.com/store/apps/dev?id=8544528764901482268", "https://github.com/AnberTech", "https://alternativeto.net/user/anbertech/"]}
ld = lambda o: '  <script type="application/ld+json">' + js({"@context": "https://schema.org", **o}).replace("</", "<\\/") + "</script>\n"

def govde(bolumler):
    s = ""
    for b in bolumler:
        s += f'    <section class="kart">\n      <h2>{e(b["h"])}</h2>\n'
        for x in b["b"]:
            zengin = lambda m: e(m).replace("&lt;strong&gt;", "<strong>").replace("&lt;/strong&gt;", "</strong>")
            if isinstance(x, str): s += f"      <p>{zengin(x)}</p>\n"
            else:
                for et, l in x.items(): s += f"      <{et}>" + "".join(f"<li>{zengin(i)}</li>" for i in l) + f"</{et}>\n"
        s += "    </section>\n"
    return s

def yazi(k, ad, baslik, aciklama, yol, ust, bolumler, alt_):
    m = M[k]["sayfa"]; d = "../" if k == "tr" else "../../"
    diller = "".join(f'<a href="{U}{yol(q)}" hreflang="{q}" lang="{q}"{" aria-current=\"page\"" if q == k else ""}>{a}</a>' for q, a, _ in VAR)
    ek = ld({"@type": "WebPage", "@id": f"{U}{yol(k)}#page", "url": U + yol(k), "name": baslik, "description": aciklama, "inLanguage": k, "about": {"@id": U + "#app"}, "publisher": ORG})
    yaz(yol(k) + "index.html", bas(k, f"{baslik} – NamazTogether", aciklama, yol, d, ek, "article") + f'''  <script>
    {TEMA}
  </script>
  <script type="module" src="{d}js/sayac.js"></script>
</head>
<body>
  <main class="gizlilik">
    <a class="hap acik" href="../">{e(m["don"])}</a>
    <h1>{e(ad)}</h1>
    <p class="kart-aciklama">{e(ust)}</p>
{govde(bolumler)}{alt_}    <p class="imza"><a class="marka" dir="ltr" href="{ANA}{klasor(k)}">by <img src="{d}simge/anbertech.png" alt="" width="20" height="18"><span>Anber<em>Tech</em></span></a></p>
    <nav class="diller" aria-label="{e(M[k]["ui"]["dil"])}">{diller}</nav>
  </main>
</body>
</html>
''')

yaz("js/diller/liste.js", "// _src/derle.py üretir.\nexport const DILLER = " + js([[k, a] for k, a, _ in VAR]) + ";\n")
kodlar = js([k for k, *_ in VAR])
harita = []
for k, ad, _ in VAR:
    m, s = M[k], M[k]["sayfa"]
    if k != "tr" and (KOK / klasor(k)).exists(): shutil.rmtree(KOK / klasor(k))
    yaz(f"js/diller/{k.lower()}.js", "// _src/derle.py üretir; kaynak _src/dil/" + k + ".json\nexport default " + json.dumps(m["ui"], ensure_ascii=False, indent=0) + ";\n")
    d = "" if k == "tr" else "../"
    baslik = f'NamazTogether – {s["title"]}'
    app = ld({"@type": "WebApplication", "@id": U + "#app", "name": "NamazTogether", "alternateName": m["ui"]["altBaslik"], "url": U + klasor(k), "description": s["desc"], "applicationCategory": "LifestyleApplication",
              "operatingSystem": "Any (web browser)", "inLanguage": [q for q, *_ in VAR], "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "TRY" if k == "tr" else "USD"}, "publisher": ORG})
    ek = app + f'''  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="NamazTogether">
  <link rel="manifest" href="manifest.webmanifest">
'''
    rehber = "".join(f'<li><a href="{r["slug"]}/">{e(r["ad"])}</a></li>' for r in m["rehber"])
    yaz(klasor(k) + "index.html", bas(k, baslik, s["desc"], klasor, d, ek, kart=(f'NamazTogether – {m["ui"]["altBaslik"]}', 'Grubunu kur, beş vakti birlikte işaretleyin.' if k == 'tr' else m['ui']['karsilamaAciklama'])) + f'''  <script>
    // Dil ve tema ilk boyamadan önce uygulanır (parlama olmasın).
    {YONLEN % (kodlar, js(k), d)}
    {TEMA}
  </script>
  <style>.js .ilk {{ visibility: hidden; }}</style>
  <script>document.documentElement.classList.add('js'); setTimeout(function () {{ document.documentElement.classList.remove('js'); }}, 4000);</script>
  <script type="module" src="{d}js/uygulama.js"></script>
</head>
<body>
  <div id="uyg">
    <main class="gizlilik ilk">
      <h1>NamazTogether: {e(m["ui"]["altBaslik"])}</h1>
      <p>{e(s["desc"])} {e(s["giris"])}</p>
      <noscript><p>{e(s["js"])}</p></noscript>
      <ul>{rehber}</ul>
    </main>
  </div>
</body>
</html>
''')
    if k != "tr":  # ana ekrana eklenince bu dilde açılsın; simgeler ortak
        man = json.loads((KOK / "manifest.webmanifest").read_text())
        man.update(name=f'NamazTogether · {m["ui"]["altBaslik"]}', description=m["ui"]["altBaslik"], lang=k, dir=yon(k), scope="../")
        man["name"] = "NamazTogether"
        for i in man["icons"]: i["src"] = "../" + i["src"]
        yaz(klasor(k) + "manifest.webmanifest", json.dumps(man, ensure_ascii=False, indent=2) + "\n")
    g = m["gizlilik"]; gy = lambda q: f"{klasor(q)}{giz(q)}/"
    yazi(k, g["h1"], g["h1"], g["desc"], gy, g["tarih"], g["bolum"],
         f'    <section class="kart">\n      <h2>{e(s["iletisim"])}</h2>\n      <p><a href="mailto:destek.anbertech@gmail.com">destek.anbertech@gmail.com</a></p>\n    </section>\n')
    for n, r in enumerate(m["rehber"]):
        ry = lambda q, n=n: f'{klasor(q)}{M[q]["rehber"][n]["slug"]}/'
        diger = "".join(f'<li><a href="../{x["slug"]}/">{e(x["ad"])}</a></li>' for x in m["rehber"] if x is not r)
        yazi(k, r["ad"], r["title"], r["desc"], ry, r["lead"], r["bolum"],
             f'    <a class="dugme buyuk" href="../">{e(s["ac"])}</a>\n    <section class="kart">\n      <h2>{e(s["diger"])}</h2>\n      <ul>{diger}</ul>\n    </section>\n')
        harita.append((ry, k))
    harita += [(klasor, k), (gy, k)]
yaz("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + "".join(
    f"  <url><loc>{U}{y(k)}</loc><lastmod>{GUNCEL}</lastmod>" + "".join(f'<xhtml:link rel="alternate" hreflang="{q}" href="{U}{y(q)}"/>' for q, *_ in VAR) + f'<xhtml:link rel="alternate" hreflang="x-default" href="{U}{y("en")}"/></url>\n' for y, k in harita) + "</urlset>\n")
yaz("llms.txt", f"""# NamazTogether

> {M["en"]["sayfa"]["desc"]} Made by AnberTech.

- Page: {U} (Turkish), {U}en/ (English)
- How it works: set up a group and share one invite link or an 8-character code. Everyone signs in with a Google account; the group's creator approves people who ask to join.
- Each person marks their own prayers as prayed on time or made up later (qada, Turkish: kaza), for today or an earlier day.
- The group sees a shared day view, a monthly calendar and a summary.
- Only people in the same group see each other's marks. Personal notes are not shown to the group.
- Free web page: no app to install, no separate password, no payment. A Google account is needed.

## Languages

""" + "".join(f"- {a}: {U}{klasor(k)}\n" for k, a, _ in VAR) + "\n## Guides and privacy\n\n" + "".join(
    f"- {r['ad']}: {U}{klasor(k)}{r['slug']}/\n" for k in ("en", "tr") for r in M[k]["rehber"]) + f"""- Privacy: {U}en/privacy/

## Türkçe

NamazTogether, ailenle ve arkadaşlarınla beş vakit namazı birlikte takip etmeni sağlayan ücretsiz bir web sayfasıdır. Grubunu kur, linki paylaş, herkes kendi vaktini işaretlesin. Kaza takibi, aylık takvim ve özet vardır.

## Contact

- destek.anbertech@gmail.com
""")
print(len(VAR), "dil,", len(harita), "sayfa")
eksik = {k: sorted(set(M["tr"]["ui"]) ^ set(M[k]["ui"])) for k in M}  # eksik dille yayın yapılmasın
if any(eksik.values()): raise SystemExit(f"YAYINLAMA, anahtarı eksik/fazla diller: { {k: v for k, v in eksik.items() if v} }")
