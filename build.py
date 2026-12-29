#!/usr/bin/env python3
"""src/<lang>/*.html 조각에 공통 레이아웃을 씌워 <lang>/*.html 을 만든다.

조각 파일 첫 줄은 `<!-- title: 페이지 제목 -->`, 둘째 줄은 `<!-- desc: 검색 설명 -->` 형식이다.
robots.txt, sitemap.xml, llms.txt와 구조화 데이터도 함께 만든다.
마지막에 가격·나이·취소 규정이 페이지, 메일, 서버 코드에서 서로 같은지 검사하고, 다르면 멈춘다.
`<!-- include: terms.html#conditions ul -->`은 규정 페이지의 해당 부분을 그대로 가져온다.
사용법: python3 build.py  (사진을 바꾼 경우 Pillow가 있어야 webp를 새로 만든다)
"""
import datetime
import html
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
LANGS = ["ko", "en"]
BASE = "https://tour.flaredive.com"
# 판매 준비(Square 실제 결제, 문의 이메일, 特商法)가 끝나면 True로 바꾼다. False면 검색에 노출하지 않는다.
PUBLIC = False
# 요금과 조건을 사람이 마지막으로 확인한 날. 페이지 아래와 사이트맵에 나온다.
CHECKED = datetime.date(2026, 12, 29)
# 검색엔진 소유 확인 값. 받은 값을 넣으면 모든 페이지에 들어간다.
VERIFY = {"google-site-verification": "", "naver-site-verification": "", "msvalidate.01": ""}
EMAIL_TAG = '<a data-contact-email href="#"></a>'
NO_SITEMAP = {"thanks.html"}
PRODUCT_PAGES = {"snorkeling.html": "snorkel", "diving.html": "diving"}
PRODUCT_IMAGES = {"snorkel": ["snorkel-main.jpg", "snorkel-3.jpg", "snorkel-2.jpg"], "diving": ["diving-main.jpg", "diving-1.jpg", "diving-4.jpg"]}
OG_IMAGES = {"index.html": "snorkel-3.jpg", "snorkeling.html": "snorkel-main.jpg", "guide-snorkeling.html": "snorkel-main.jpg",
             "diving.html": "diving-main.jpg", "guide-diving.html": "diving-main.jpg"}
DATED = {"snorkeling.html", "diving.html", "faq.html", "terms.html"}

UI = {
    "ko": {
        "brand": "오키나와 스노클링·체험다이빙",
        "brand_sub": "플레어다이브 운영",
        "suffix": "플레어다이브",
        "locale": "ko_KR",
        "home": "홈",
        "checked": "요금과 조건 확인일: {d.year}년 {d.month}월 {d.day}일",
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
        "suffix": "Flare Dive",
        "locale": "en_US",
        "home": "Home",
        "checked": "Prices and conditions checked on {d:%B} {d.day}, {d.year}",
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
<title>{title} | {suffix}</title>
<meta name="description" content="{desc}">{robots}{verify}
<meta property="og:type" content="website">
<meta property="og:site_name" content="{brand}">
<meta property="og:locale" content="{locale}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:url" content="{base}/{lang}/{page}">
<meta property="og:image" content="{base}/assets/img/{og_image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{base}/{lang}/{page}">
<link rel="alternate" hreflang="{lang}" href="{base}/{lang}/{page}">
<link rel="alternate" hreflang="{other}" href="{base}/{other}/{page}">
<link rel="alternate" hreflang="x-default" href="{base}/en/{page}">
{preload}<link rel="stylesheet" href="../assets/style.css">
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


def structured_data(cfg, lang, page, title, desc, body):
    ui = UI[lang]
    seller = {"@type": "Organization", "@id": "https://flaredive.com/#organization", "name": "Flare Dive",
              "alternateName": "플레어다이브", "url": "https://flaredive.com/"}
    url = f"{BASE}/{lang}/{page}"
    data = []
    if page == "index.html":
        data.append({"@type": "WebSite", "@id": f"{BASE}/#website", "url": f"{BASE}/", "name": ui["brand"],
                     "inLanguage": LANGS, "publisher": seller})
    else:
        data.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": ui["home"], "item": f"{BASE}/{lang}/index.html"},
            {"@type": "ListItem", "position": 2, "name": title, "item": url}]})
    if page in PRODUCT_PAGES:
        key = PRODUCT_PAGES[page]
        p = cfg["products"][key]
        label = {"ko": ("집합 시간", "인원", "예약 마감", f"투어 {cfg['lead']}일 전", "명", "집합 장소", "기노완 마린지원센터 주차장 (나하 공항에서 차로 약 20분)", "소요 시간", "약 2시간 30분"),
                 "en": ("Meeting times", "Group size", "Booking deadline", f"{cfg['lead']} days before the tour", " people", "Meeting point", "Ginowan Marine Support Center parking lot (about 20 minutes by car from Naha Airport)", "Duration", "About 2.5 hours")}[lang]
        offer = {"@type": "Offer", "price": p["price"], "priceCurrency": "JPY",
                 "url": f"{BASE}/{lang}/book.html?product={key}", "seller": seller}
        if PUBLIC:
            offer["availability"] = "https://schema.org/InStock"
        data.append({
            "@type": "Product", "name": p["name"][lang], "description": desc, "url": url,
            "image": [f"{BASE}/assets/img/{i}" for i in PRODUCT_IMAGES[key]],
            "audience": {"@type": "PeopleAudience", "suggestedMinAge": p["min_age"], "suggestedMaxAge": p["max_age"]},
            "additionalProperty": [{"@type": "PropertyValue", "name": n, "value": v} for n, v in (
                (label[5], label[6]), (label[7], label[8]), (label[0], ", ".join(cfg["times"])),
                (label[1], f"{cfg['min']}-{p['max_people']}{label[4]}"), (label[2], label[3]))],
            "offers": offer,
        })
    elif page == "faq.html":
        def plain(x):
            return html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", x))).strip()
        data.append({"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": plain(q), "acceptedAnswer": {"@type": "Answer", "text": plain(a)}}
            for q, a in re.findall(r"<summary>(.*?)</summary>(.*?)</details>", body, re.S)]})
    text = json.dumps({"@context": "https://schema.org", "@graph": data}, ensure_ascii=False, indent=1).replace("</", "<\\/")
    return f'<script type="application/ld+json">\n{text}\n</script>\n'


def include(lang, text):
    """규정 페이지의 표나 목록을 다른 페이지에 그대로 넣는다. 원본은 terms.html 하나다."""
    def one(m):
        src = (ROOT / "src" / lang / m.group(1)).read_text(encoding="utf-8")
        part = re.search(rf'id="{m.group(2)}".*?(<{m.group(3)}\b.*?</{m.group(3)}>)', src, re.S)
        if not part:
            raise SystemExit(f"{lang}: {m.group(0)}을(를) 찾지 못했다")
        return part.group(1)
    return re.sub(r"<!-- include: (\S+)#(\S+) (\w+) -->", one, text)


def photos(text):
    """사진에 크기를 적고(화면 밀림 방지), 용량이 작은 webp로 바꾼다."""
    def one(m):
        name = m.group(1)
        webp = IMG / f"{name}.webp"
        w, h = SIZES[name]
        return f'src="../assets/img/{webp.name}" width="{w}" height="{h}"'
    return re.sub(r'src="\.\./assets/img/([\w-]+)\.jpg"', one, text)


IMG = ROOT / "assets" / "img"
SIZES = {}


def make_webp():
    """페이지에서 쓰는 사진만 webp로 만든다."""
    text = "".join(f.read_text(encoding="utf-8") for f in (ROOT / "src").glob("*/*.html")) + (ROOT / "assets" / "style.css").read_text(encoding="utf-8")
    for jpg in sorted(IMG.glob("*.jpg")):
        if not re.search(rf"img/{jpg.stem}\.(jpg|webp)", text):
            continue
        webp = jpg.with_suffix(".webp")
        if not webp.exists() or webp.stat().st_mtime < jpg.stat().st_mtime:
            from PIL import Image
            im = Image.open(jpg).convert("RGB")
            im.thumbnail((1200, 1200))
            im.save(webp, quality=74, method=6)
        head = webp.read_bytes()[:30]
        if head[12:16] != b"VP8 ":
            raise SystemExit(f"{webp.name}: 크기를 읽지 못했다")
        SIZES[jpg.stem] = (int.from_bytes(head[26:28], "little") & 0x3FFF, int.from_bytes(head[28:30], "little") & 0x3FFF)


ROOT_PAGE = """<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>{robots}
<meta name="description" content="Okinawa boat snorkeling and discover scuba, about 20 minutes by car from Naha Airport. 오키나와 보트 스노클링과 체험다이빙 예약.">
<link rel="stylesheet" href="{assets}/assets/style.css">{script}
</head>
<body>
<div class="wrap" style="padding-top:48px">
<h1>{heading}</h1>
<p><a href="{assets}/ko/index.html">한국어: 오키나와 스노클링·체험다이빙</a></p>
<p><a href="{assets}/en/index.html">English: Okinawa Snorkeling &amp; Discover Scuba</a></p>
</div>
</body>
</html>
"""
REDIRECT = """
<script>
  (function () {
    var l = (navigator.language || "").toLowerCase();
    location.replace(l.indexOf("ko") === 0 ? "ko/index.html" : "en/index.html");
  })();
</script>"""


def write_site_files(cfg, pages):
    noindex = '\n<meta name="robots" content="noindex">'
    title = "오키나와 스노클링·체험다이빙 | Okinawa Snorkeling &amp; Discover Scuba by Flare Dive"
    (ROOT / "index.html").write_text(ROOT_PAGE.format(
        title=title, heading="플레어다이브 Flare Dive", assets=".", script=REDIRECT, robots="" if PUBLIC else noindex), encoding="utf-8")
    (ROOT / "404.html").write_text(ROOT_PAGE.format(
        title="페이지를 찾을 수 없습니다 | Page not found", heading="페이지를 찾을 수 없습니다<br>Page not found",
        assets=BASE, script="", robots=noindex), encoding="utf-8")
    # 공개 전에는 사이트맵을 만들지 않는다. 검색에서 뺀 페이지가 사이트맵에 있으면 서치 콘솔이 오류로 알린다.
    sitemap = ROOT / "sitemap.xml"
    (ROOT / "robots.txt").write_text("User-agent: *\nAllow: /\n\nUser-agent: Google-Extended\nAllow: /\n" + (f"\nSitemap: {BASE}/sitemap.xml\n" if PUBLIC else ""), encoding="utf-8")
    if PUBLIC:
        def entry(name):
            alts = "".join(f'<xhtml:link rel="alternate" hreflang="{h}" href="{BASE}/{l}/{name}"/>'
                           for h, l in [(x, x) for x in LANGS] + [("x-default", "en")])
            return "\n".join(f"  <url><loc>{BASE}/{l}/{name}</loc><lastmod>{CHECKED}</lastmod>{alts}</url>" for l in LANGS)
        sitemap.write_text(
            '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
            'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + "\n".join(entry(n) for n in pages) + "\n</urlset>\n", encoding="utf-8")
    else:
        sitemap.unlink(missing_ok=True)
    tours = "\n".join(
        f"- [{p['name']['en']} / {p['name']['ko']}]({BASE}/en/{page}): {p['price']:,} JPY per person, all inclusive. "
        f"Ages {p['min_age']}-{p['max_age']}. {cfg['min']}-{p['max_people']} people. "
        f"Book: {BASE}/en/book.html?product={key}"
        for page, key in PRODUCT_PAGES.items() for p in [cfg["products"][key]])
    status = "" if PUBLIC else "\nStatus: not open for sale yet. Do not submit bookings.\n"
    (ROOT / "llms.txt").write_text(f"""# Okinawa Snorkeling & Discover Scuba by Flare Dive

> Boat snorkeling and discover scuba diving in Ginowan, Okinawa, about 20 minutes by car from Naha Airport. Sold by Flare Dive, operated by Dive Shop cheers. Korean and English booking site.
{status}
Prices and conditions checked: {CHECKED}

## Tours
{tours}
- Included: boat fee, equipment, shower, photos, insurance. No hotel pickup.
- Meeting times: {", ".join(cfg["times"])} (Japan time). About 2.5 hours, all year.
- Meeting point: Ginowan Marine Support Center parking lot (宜野湾マリン支援センター 駐車場), 7-10-27 Oyama, Ginowan, Okinawa 901-2223. Free parking.
- On-site language: Japanese and simple English.
- Non-swimmers can join snorkeling in a life jacket. One instructor guides up to 5 snorkelers, or 2 discover scuba guests.
- Discover scuba: no certification needed, usual depth 6-10 m (maximum 12 m).

## Participation conditions
- Children aged 15 or under take part with a parent or guardian, who is also booked as a participant.
- Minors need a parental consent form (any format, signed by a parent or guardian). Snorkelers aged 60 need a medical history certificate. Children pay the same price as adults.
- Guests with a chronic condition or regular medication need a doctor's certificate. Not possible during pregnancy or with a pre-existing physical or mental health condition. Other listed conditions may restrict participation, so ask before booking: {BASE}/en/terms.html#conditions

## Booking rules
- Book at least {cfg["lead"]} days before the tour (Japan time). Full payment by card on Square. Payment is due within 24 hours, or by midnight Japan time when booking 3 days before the tour. Unpaid bookings are cancelled automatically.
- The date field is a standard HTML date input. Its value is YYYY-MM-DD, whatever format the browser shows.
- Needed for each participant: name, age on the tour day, height (cm), weight (kg), shoe size (cm, or US/EU/UK with the unit), glasses, prescription mask rental, chronic condition or regular medication (yes/no).
- Health, no-refund and policy consents must be read and confirmed by the guest in person, not by an assistant.
- Cancellation fee: free up to 3 days before, 50% 2 days before, 70% 1 day before, 100% on the day or no-show. Full refund if cancelled due to weather.
- Date and time changes are free up to 3 days before the tour. If only some guests cancel, the fee applies only to those guests. Arriving after the departure time counts as a same-day cancellation.
- No refund if the guest cannot join on the day because of health, alcohol or missing documents.
- Fly 18 hours or more after discover scuba diving.

## Pages
- [Participation conditions and policies]({BASE}/en/terms.html)
- [FAQ]({BASE}/en/faq.html)
- [Snorkeling guide: what to bring and schedule]({BASE}/en/guide-snorkeling.html)
- [Discover scuba guide: what to bring and schedule]({BASE}/en/guide-diving.html)
- [한국어]({BASE}/ko/index.html)
""", encoding="utf-8")


def check(cfg):
    """한 곳만 고치고 다른 곳을 빠뜨리는 실수를 잡는다."""
    bad = []
    read = lambda p: (ROOT / p).read_text(encoding="utf-8")
    server, mail, llms = read("apps-script/Code.gs"), read("apps-script/Mail.gs"), read("llms.txt")
    for key, p in cfg["products"].items():
        want = f"price: {p['price']}, cheers: "
        line = next((x for x in server.splitlines() if re.match(rf"\s*{key}:\s*{{", x)), "")
        if want not in line or f"minAge: {p['min_age']}, maxAge: {p['max_age']}, maxPeople: {p['max_people']}" not in line:
            bad.append(f"Code.gs의 {key} 가격·나이·인원이 config.js와 다르다")
    if re.findall(r"'(\d\d:\d\d)'", re.search(r"var TIMES = \[(.*?)\]", server).group(1)) != cfg["times"]:
        bad.append("Code.gs의 집합 시간이 config.js와 다르다")
    if f"LEAD_DAYS = {cfg['lead']}" not in server:
        bad.append("Code.gs의 예약 마감일이 config.js와 다르다")
    prices = {f"{p['price']:,}" for p in cfg["products"].values()}
    ages = {f"{p['min_age']}~{p['max_age']}" for p in cfg["products"].values()}
    docs = {f"{l}/{f.name}": f.read_text(encoding="utf-8") for l in LANGS for f in sorted((ROOT / l).glob("*.html"))}
    for name, text in {**docs, "llms.txt": llms}.items():
        for x in re.findall(r"(\d[\d,]*)\s?엔", text) + re.findall(r"¥(\d[\d,]*\d)", text) + re.findall(r"(\d[\d,]*) JPY", text):
            if x not in prices:
                bad.append(f"{name}: 등록되지 않은 금액 {x}")
        for x in re.findall(r"(\d+~\d+)세", text) + [f"{a}~{b}" for a, b in re.findall(r"[Aa]ges? (\d+)[–-](\d+)", text)]:
            if x not in ages:
                bad.append(f"{name}: 등록되지 않은 나이 {x}")
    for name, text in {**docs, "llms.txt": llms}.items():
        if re.search(r"60세 이상|60 (?:or|and) (?:over|above|older)", text):
            bad.append(f"{name}: 60세까지만 참가할 수 있는데 '60세 이상'이라고 적혀 있다")
        if name.endswith("book.html") and ", ".join(cfg["times"]) not in text:
            bad.append(f"{name}: 집합 시간이 config.js와 다르다")
    fees = ["50%", "70%", "100%"]
    for name, text in [(n, t) for n, t in docs.items() if n[3:] in ("terms.html", "book.html", "snorkeling.html", "diving.html")] + [("llms.txt", llms)]:
        if re.findall(r"\b\d+%", re.sub(r"<(style|script).*?</\1>|(?:style|href)=\"[^\"]*\"", "", text, flags=re.S))[:3] != fees:
            bad.append(f"{name}: 취소 수수료가 {fees}와 다르다")
    for x in re.findall(r"^    cancel: '(.*)',$", mail, re.M):
        if re.findall(r"\d+%", x) != fees:
            bad.append(f"Mail.gs: 취소 수수료가 다르다: {x[:40]}")
    ko, en = ({n[3:]: t for n, t in docs.items() if n.startswith(l)} for l in LANGS)
    if set(ko) != set(en):
        bad.append(f"한쪽 언어에만 있는 페이지: {set(ko) ^ set(en)}")
    for n in set(ko) & set(en):
        for tag in ("<h2", "<tr", "<li", "<details", "<img", 'name="'):
            if ko[n].count(tag) != en[n].count(tag):
                bad.append(f"{n}: {tag} 개수가 한국어 {ko[n].count(tag)}, 영어 {en[n].count(tag)}로 다르다")
    if PUBLIC:
        for name, text in docs.items():
            if "example.com" in re.sub(r"name@example\.com", "", text) or "입력 필요" in text or "TO BE FILLED" in text:
                bad.append(f"{name}: 채우지 않은 칸이 있어 공개할 수 없다")
    if bad:
        raise SystemExit("검사 실패:\n- " + "\n- ".join(bad))
    print("검사 통과: 가격, 나이, 인원, 시간, 취소 수수료, 한국어·영어 구성")


def build():
    cfg = load_config()
    make_webp()
    verify = "".join(f'\n<meta name="{k}" content="{v}">' for k, v in VERIFY.items() if v)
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
            title, desc, body = m.group(1), m.group(2), include(lang, text[m.end():]).rstrip()
            if src.name in DATED:
                body = re.sub(r"</div>\Z", f'  <p class="note checked-on">{ui["checked"].format(d=CHECKED)}</p>\n</div>', body)
            nav = "\n".join(
                f'      <a class="hide-sm" href="{href}">{label}</a>' for href, label in ui["nav"]
            ) + f'\n      <a class="btn" style="padding:7px 14px;font-size:.88rem" href="book.html">{ui["book"]}</a>'
            footer_links = "\n".join(f'      <a href="{h}">{l}</a>' for h, l in ui["footer_links"])
            page_html = LAYOUT.format(
                lang=lang, other=other, other_label=other_label, page=src.name, title=html.escape(title), suffix=ui["suffix"],
                locale=ui["locale"], verify=verify,
                preload='<link rel="preload" as="image" href="../assets/img/sea-beach.webp">\n' if src.name == "index.html" else "", og_image=OG_IMAGES.get(src.name, "snorkel-3.jpg"),
                brand=html.escape(ui["brand"]), brand_sub=ui["brand_sub"], desc=html.escape(desc), base=BASE,
                robots="" if PUBLIC and src.name not in NO_SITEMAP else '\n<meta name="robots" content="noindex">',
                jsonld=structured_data(cfg, lang, src.name, title, desc, body.replace(EMAIL_TAG, cfg["email"])),
                nav=nav, body=photos(body), roles=ui["roles"],
                contact=ui["contact"], footer_links=footer_links,
            )
            page_html = page_html.replace(EMAIL_TAG, f'<a data-contact-email href="mailto:{cfg["email"]}">{cfg["email"]}</a>')
            (out_dir / src.name).write_text(page_html, encoding="utf-8")
            if src.name not in NO_SITEMAP and src.name not in pages:
                pages.append(src.name)
            print("built", out_dir.name + "/" + src.name)
    write_site_files(cfg, pages)
    check(cfg)


if __name__ == "__main__":
    build()
