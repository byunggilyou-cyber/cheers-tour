#!/usr/bin/env python3
"""src/<lang>/*.html 조각에 공통 레이아웃을 씌워 <lang>/*.html 을 만든다.

조각 파일 첫 줄은 `<!-- title: 페이지 제목 -->` 형식이다.
사용법: python3 build.py
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
LANGS = ["ko", "en"]

UI = {
    "ko": {
        "brand_sub": "오키나와 기노완 보트 스노클링·체험다이빙",
        "nav": [("index.html", "홈"), ("snorkeling.html", "스노클링"), ("diving.html", "체험다이빙"),
                ("faq.html", "자주 묻는 질문"), ("terms.html", "규정")],
        "book": "예약하기",
        "other_lang": ("en", "English"),
        "roles": "판매·결제·고객 문의 창구는 <strong>Flare Dive</strong>이고, 투어 진행·현장 안전 관리·보험은 <strong>Dive Shop cheers</strong>가 맡습니다.",
        "contact": "문의",
        "footer_links": [("terms.html#cancel", "취소·환불 규정"), ("terms.html#conditions", "참가 조건"),
                         ("terms.html#tokusho", "특정상거래법 표기"), ("terms.html#privacy", "개인정보처리방침")],
    },
    "en": {
        "brand_sub": "Boat snorkeling & discover scuba in Ginowan, Okinawa",
        "nav": [("index.html", "Home"), ("snorkeling.html", "Snorkeling"), ("diving.html", "Discover Scuba"),
                ("faq.html", "FAQ"), ("terms.html", "Policies")],
        "book": "Book now",
        "other_lang": ("ko", "한국어"),
        "roles": "<strong>Flare Dive</strong> handles sales, payment and customer enquiries. <strong>Dive Shop cheers</strong> runs the tour and is responsible for on-site safety and insurance.",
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
<title>{title} | Flare Dive × Dive Shop cheers</title>
<meta name="description" content="{brand_sub}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{brand_sub}">
<meta property="og:image" content="https://byunggilyou-cyber.github.io/cheers-tour/assets/img/hero.jpg">
<link rel="alternate" hreflang="{lang}" href="../{lang}/{page}">
<link rel="alternate" hreflang="{other}" href="../{other}/{page}">
<link rel="stylesheet" href="../assets/style.css">
</head>
<body>
<header class="site-header">
  <div class="wrap">
    <a class="brand" href="index.html">Flare Dive × cheers<small>{brand_sub}</small></a>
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
    <p style="margin-top:12px">© Flare Dive</p>
  </div>
</footer>
<script src="../assets/config.js"></script>
<script src="../assets/app.js"></script>
</body>
</html>
"""


def build():
    for lang in LANGS:
        ui = UI[lang]
        other, other_label = ui["other_lang"]
        src_dir = ROOT / "src" / lang
        out_dir = ROOT / lang
        out_dir.mkdir(exist_ok=True)
        for src in sorted(src_dir.glob("*.html")):
            text = src.read_text(encoding="utf-8")
            m = re.match(r"<!--\s*title:\s*(.*?)\s*-->\s*\n", text)
            if not m:
                raise SystemExit(f"{src}: 첫 줄에 title 주석이 없다")
            title, body = m.group(1), text[m.end():]
            nav = "\n".join(
                f'      <a class="hide-sm" href="{href}">{label}</a>' for href, label in ui["nav"]
            ) + f'\n      <a class="btn" style="padding:7px 14px;font-size:.88rem" href="book.html">{ui["book"]}</a>'
            footer_links = "\n".join(f'      <a href="{h}">{l}</a>' for h, l in ui["footer_links"])
            html = LAYOUT.format(
                lang=lang, other=other, other_label=other_label, page=src.name, title=title,
                brand_sub=ui["brand_sub"], nav=nav, body=body.rstrip(), roles=ui["roles"],
                contact=ui["contact"], footer_links=footer_links,
            )
            (out_dir / src.name).write_text(html, encoding="utf-8")
            print("built", out_dir.name + "/" + src.name)


if __name__ == "__main__":
    build()
