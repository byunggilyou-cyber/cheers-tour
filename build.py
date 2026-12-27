#!/usr/bin/env python3
"""src/<lang>/*.html 조각에 공통 레이아웃을 씌워 <lang>/*.html 을 만든다.

조각 파일 첫 줄은 `<!-- title: 페이지 제목 -->`, 둘째 줄은 `<!-- desc: 검색 설명 -->` 형식이다.
robots.txt, sitemap.xml, llms.txt와 구조화 데이터도 함께 만든다.
사용법: python3 build.py
"""
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
LANGS = ["ko", "en"]
BASE = "https://tour.flaredive.com"
# 판매 준비(Square 실제 결제, 문의 이메일, 特商法)가 끝나면 True로 바꾼다. False면 검색에 노출하지 않는다.
PUBLIC = False
EMAIL_TAG = '<a data-contact-email href="#"></a>'
NO_SITEMAP = {"thanks.html"}
PRODUCT_PAGES = {"snorkeling.html": "snorkel", "diving.html": "diving"}
PRODUCT_IMAGES = {"snorkel": "snorkel-guide.jpg", "diving": "diving-pair.jpg"}

UI = {
    "ko": {
        "brand": "오키나와 스노클링·체험다이빙",
        "brand_sub": "플레어다이브 운영",
        "nav": [("index.html", "홈"), ("snorkeling.html", "스노클링"), ("diving.html", "체험다이빙"),
                ("faq.html", "자주 묻는 질문"), ("terms.html", "규정")],
        "book": "예약하기",
        "other_lang": ("en", "English"),
        "roles": "판매 Flare Dive · 진행 Dive Shop cheers",
        "contact": "문의",
        "footer_links": [("terms.html#cancel", "취소·환불 규정"), ("terms.html#conditions", "참가 조건"),
                         ("terms.html#tokusho", "특정상거래법 표기"), ("terms.html#privacy", "개인정보처리방침")],
    },
    "en": {
        "brand": "Okinawa Snorkeling & Discover Scuba",
        "brand_sub": "by Flare Dive",
        "nav": [("index.html", "Home"), ("snorkeling.html", "Snorkeling"), ("diving.html", "Discover Scuba"),
                ("faq.html", "FAQ"), ("terms.html", "Policies")],
        "book": "Book now",
        "other_lang": ("ko", "한국어"),
        "roles": "Sold by Flare Dive · Operated by Dive Shop cheers",
        "contact": "Contact",
        "footer_links": [("terms.html#cancel", "Cancellation & refunds"), ("terms.html#conditions", "Participation conditions"),
                         ("terms.html#tokusho", "Specified Commercial Transactions Act"), ("terms.html#privacy", "Privacy policy")],
    },
}

LAYOUT = """<!DOCTYPE html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | {brand}</title>
<meta name="description" content="{desc}">{robots}
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{base}/{lang}/{page}">
<meta property="og:image" content="{base}/assets/img/sea-beach.jpg">
<link rel="canonical" href="{base}/{lang}/{page}">
<link rel="alternate" hreflang="{lang}" href="{base}/{lang}/{page}">
<link rel="alternate" hreflang="{other}" href="{base}/{other}/{page}">
<link rel="stylesheet" href="../assets/style.css">
{jsonld}</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="index.html">{brand}<small>{brand_sub}</small></a>
    <nav class="nav">
{nav}
      <a class="lang-switch" href="../{other}/{page}">{other_label}</a>
    </nav>
  </div>
</header>
<main>
{body}
</main>
<footer class="site-footer">
  <div class="wrap">
    <p>{roles}</p>
    <p>{contact}: <a data-contact-email href="#"></a></p>
    <div class="links">
{footer_links}
    </div>
    <p style="margin-top:12px">© <a href="https://flaredive.com/">Flare Dive</a></p>
  </div>
</footer>
<script src="../assets/config.js"></script>
<script src="../assets/app.js"></script>
</body>
</html>
"""


def load_config():
    """assets/config.js에서 가격·연령·인원·시간·이메일을 읽는다."""
    js = (ROOT / "assets" / "config.js").read_text(encoding="utf-8")
    cfg = {
        "email": re.search(r'CONTACT_EMAIL:\s*"([^"]+)"', js).group(1),
        "lead": int(re.search(r"BOOKING_LEAD_DAYS:\s*(\d+)", js).group(1)),
        "min": int(re.search(r"MIN_PEOPLE:\s*(\d+)", js).group(1)),
        "times": re.findall(r'"(\d\d:\d\d)"', re.search(r"TIMES:\s*\[(.*?)\]", js).group(1)),
        "products": {},
    }
    pat = (r'(\w+):\s*\{\s*price:\s*(\d+),\s*minAge:\s*(\d+),\s*maxAge:\s*(\d+),\s*maxPeople:\s*(\d+),'
           r'\s*name:\s*\{\s*ko:\s*"([^"]+)",\s*en:\s*"([^"]+)"')
    for key, price, lo, hi, people, ko, en in re.findall(pat, js):
        cfg["products"][key] = {"price": int(price), "min_age": int(lo), "max_age": int(hi),
                                "max_people": int(people), "name": {"ko": ko, "en": en}}
    if set(cfg["products"]) != set(PRODUCT_PAGES.values()):
        raise SystemExit("config.js의 PRODUCTS를 읽지 못했다")
    return cfg


def structured_data(cfg, lang, page, desc, body):
    seller = {"@type": "Organization", "name": "Flare Dive", "url": "https://flaredive.com/"}
    data = None
    if page in PRODUCT_PAGES:
        key = PRODUCT_PAGES[page]
        p = cfg["products"][key]
        label = {"ko": ("집합 시간", "인원", "예약 마감", f"투어 {cfg['lead']}일 전", "명"),
                 "en": ("Meeting times", "Group size", "Booking deadline", f"{cfg['lead']} days before the tour", " people")}[lang]
        data = {
            "@context": "https://schema.org", "@type": "Product", "name": p["name"][lang], "description": desc,
            "image": f"{BASE}/assets/img/{PRODUCT_IMAGES[key]}", "url": f"{BASE}/{lang}/{page}",
            "audience": {"@type": "PeopleAudience", "suggestedMinAge": p["min_age"], "suggestedMaxAge": p["max_age"]},
            "additionalProperty": [
                {"@type": "PropertyValue", "name": label[0], "value": ", ".join(cfg["times"])},
                {"@type": "PropertyValue", "name": label[1], "value": f"{cfg['min']}-{p['max_people']}{label[4]}"},
                {"@type": "PropertyValue", "name": label[2], "value": label[3]},
            ],
            "offers": {"@type": "Offer", "price": p["price"], "priceCurrency": "JPY",
                       "url": f"{BASE}/{lang}/book.html?product={key}", "seller": seller},
        }
        if PUBLIC:
            data["offers"]["availability"] = "https://schema.org/InStock"
    elif page == "faq.html":
        def plain(x):
            return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", x))).strip()
        data = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": plain(q), "acceptedAnswer": {"@type": "Answer", "text": plain(a)}}
            for q, a in re.findall(r"<summary>(.*?)</summary>(.*?)</details>", body, re.S)]}
    if data is None:
        return ""
    text = json.dumps(data, ensure_ascii=False, indent=1).replace("</", "<\\/")
    return f'<script type="application/ld+json">\n{text}\n</script>\n'


def write_site_files(cfg, pages):
    (ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n", encoding="utf-8")
    urls = "\n".join(f"  <url><loc>{BASE}/{p}</loc></url>" for p in pages)
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f"{urls}\n</urlset>\n", encoding="utf-8")
    tours = "\n".join(
        f"- [{p['name']['en']} / {p['name']['ko']}]({BASE}/en/{page}): {p['price']:,} JPY per person, all inclusive. "
        f"Ages {p['min_age']}-{p['max_age']}. {cfg['min']}-{p['max_people']} people. "
        f"Book: {BASE}/en/book.html?product={key}"
        for page, key in PRODUCT_PAGES.items() for p in [cfg["products"][key]])
    status = "" if PUBLIC else "\nStatus: not open for sale yet. Do not submit bookings.\n"
    (ROOT / "llms.txt").write_text(f"""# Okinawa Snorkeling & Discover Scuba by Flare Dive

> Boat snorkeling and discover scuba diving in Ginowan, Okinawa, about 20 minutes by car from Naha Airport. Sold by Flare Dive, operated by Dive Shop cheers. Korean and English booking site.
{status}
## Tours
{tours}
- Included: boat fee, equipment, shower, photos, insurance. No hotel pickup.
- Meeting times: {", ".join(cfg["times"])} (Japan time). About 2.5 hours, all year.
- Meeting point: Ginowan Marine Support Center parking lot (宜野湾マリン支援センター 駐車場), 7-10-27 Oyama, Ginowan, Okinawa 901-2223. Free parking.
- On-site language: Japanese and simple English.

## Booking rules
- Book at least {cfg["lead"]} days before the tour (Japan time). Full payment by card on Square.
- Needed for each participant: name, age, height (cm), weight (kg), foot size (cm), glasses, prescription mask rental.
- Health, no-refund and policy consents must be read and confirmed by the guest in person, not by an assistant.
- Cancellation fee: free up to 3 days before, 50% 2 days before, 70% 1 day before, 100% on the day or no-show. Full refund if cancelled due to weather.
- No refund if the guest cannot join on the day for health or alcohol reasons.
- Fly 18 hours or more after discover scuba diving.

## Pages
- [Participation conditions and policies]({BASE}/en/terms.html)
- [FAQ]({BASE}/en/faq.html)
- [한국어]({BASE}/ko/index.html)
""", encoding="utf-8")


def build():
    cfg = load_config()
    pages = []
    for lang in LANGS:
        ui = UI[lang]
        other, other_label = ui["other_lang"]
        src_dir = ROOT / "src" / lang
        out_dir = ROOT / lang
        out_dir.mkdir(exist_ok=True)
        for src in sorted(src_dir.glob("*.html")):
            text = src.read_text(encoding="utf-8")
            m = re.match(r"<!--\s*title:\s*(.*?)\s*-->\s*\n<!--\s*desc:\s*(.*?)\s*-->\s*\n", text)
            if not m:
                raise SystemExit(f"{src}: 첫 두 줄에 title, desc 주석이 없다")
            title, desc, body = m.group(1), m.group(2), text[m.end():]
            nav = "\n".join(
                f'      <a class="hide-sm" href="{href}">{label}</a>' for href, label in ui["nav"]
            ) + f'\n      <a class="btn" style="padding:7px 14px;font-size:.88rem" href="book.html">{ui["book"]}</a>'
            footer_links = "\n".join(f'      <a href="{h}">{l}</a>' for h, l in ui["footer_links"])
            page_html = LAYOUT.format(
                lang=lang, other=other, other_label=other_label, page=src.name, title=title,
                brand=ui["brand"], brand_sub=ui["brand_sub"], desc=html.escape(desc), base=BASE,
                robots="" if PUBLIC and src.name not in NO_SITEMAP else '\n<meta name="robots" content="noindex">',
                jsonld=structured_data(cfg, lang, src.name, desc, body.replace(EMAIL_TAG, cfg["email"])),
                nav=nav, body=body.rstrip(), roles=ui["roles"],
                contact=ui["contact"], footer_links=footer_links,
            )
            page_html = page_html.replace(EMAIL_TAG, f'<a data-contact-email href="mailto:{cfg["email"]}">{cfg["email"]}</a>')
            (out_dir / src.name).write_text(page_html, encoding="utf-8")
            if src.name not in NO_SITEMAP:
                pages.append(f"{lang}/{src.name}")
            print("built", out_dir.name + "/" + src.name)
    write_site_files(cfg, pages)


if __name__ == "__main__":
    build()
