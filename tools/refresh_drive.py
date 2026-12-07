#!/usr/bin/env python3
"""Rebuild drive.html from the public Google Drive folders.

Reads each folder's public listing (the same page a signed-out stranger sees),
walks every sub-folder, and rewrites drive.html. No Google API key, no login.

Run locally:   python3 tools/refresh_drive.py
In CI:         .github/workflows/refresh-drive.yml runs it on a schedule.

Safety: if any folder cannot be read (un-shared, renamed, Google markup change),
the script exits non-zero and leaves drive.html untouched.
"""
import html
import json
import re
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

FOLDERS = [
    ("1hSClzwHUsjYkgtaFJDb_gQnJ4xt8u11k", True),   # main folder
    ("1LFaCVKJqk4JBegscgkQmGDqUq7NjcIk7", False),
    ("1svlZmcM-iNsY0gSioxSMTW--HRGOpbCZ", False),
    ("13zJQRILO8eclcHmNDg8jB9jo3pjwCxj2", False),
    ("11EXreL8ShEIp8YBrljOSX8ksxa7z4tmi", False),
    ("1xQx5Jt-7NfhGeEwAx3qm_fEC20rGYApW", False),
    ("1WhpUU4jCUmcOwdapwVRDK5UIK5b7xuU4", False),
]

UA = "Mozilla/5.0 (compatible; course-files-page/1.0)"
ENTRY_RE = re.compile(
    r'<div class="flip-entry" id="entry-([A-Za-z0-9_-]+)"(.*?)'
    r'(?=<div class="flip-entry" id="entry-|</div></div></div></div>\s*$)',
    re.S,
)


class FetchError(RuntimeError):
    pass


def fetch(fid):
    url = "https://drive.google.com/embeddedfolderview?id=%s#list" % fid
    last = None
    for _ in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read().decode("utf-8", "replace")
            if 'class="flip-entry"' not in body and 'flip-butter' not in body:
                raise FetchError("folder %s did not return a listing (un-shared or markup changed)" % fid)
            return body
        except Exception as e:  # noqa: BLE001 - retried below
            last = e
    raise FetchError("folder %s: %s" % (fid, last))


def parse(body):
    title = re.search(r"<title>(.*?)</title>", body, re.S)
    title = html.unescape(title.group(1)).strip() if title else ""
    out = []
    for m in ENTRY_RE.finditer(body):
        eid, blk = m.group(1), m.group(2)
        nm = re.search(r'flip-entry-title">(.*?)</div>', blk, re.S)
        name = html.unescape(re.sub(r"<[^>]+>", "", nm.group(1))).strip() if nm else ""
        lm = re.search(r'flip-entry-last-modified"><div>(.*?)</div>', blk, re.S)
        mod = lm.group(1).strip() if lm else ""
        is_folder = "drive.google.com/drive/folders/" + eid in blk
        out.append({"id": eid, "name": name, "mod": mod, "folder": is_folder})
    return title, out


def walk(fid, depth=0, seen=None):
    seen = set() if seen is None else seen
    if fid in seen:
        return {"id": fid, "name": "(loop)", "items": []}
    seen.add(fid)
    title, entries = parse(fetch(fid))
    node = {"id": fid, "name": title, "items": []}
    for e in entries:
        if e["folder"]:
            child = walk(e["id"], depth + 1, seen) if depth < 6 else {"id": e["id"], "name": e["name"], "items": []}
            child["name"] = e["name"]
            child["mod"] = e["mod"]
            node["items"].append(child)
        else:
            node["items"].append(e)
    return node


def count_files(node):
    return sum(count_files(i) if "items" in i else 1 for i in node.get("items", []))


def ext_label(name):
    low = name.lower()
    for e in ("pdf", "pptx", "docx", "xlsx", "jpg", "jpeg", "png", "mp4", "zip", "txt"):
        if low.endswith("." + e):
            return e.upper().replace("JPEG", "JPG")
    return "FILE"


EMPTY = ('<p class="empty" data-ar="الفولدر فاضي دلوقتي. أي حاجة تتضاف فيه هتظهر هنا بعد تحديث الصفحة." '
         'data-en="Empty for now. Anything added here shows up after the page updates.">'
         'الفولدر فاضي دلوقتي. أي حاجة تتضاف فيه هتظهر هنا بعد تحديث الصفحة.</p>')


def render_items(items):
    out = []
    folders = [i for i in items if "items" in i]
    files = [i for i in items if "items" not in i]
    for f in folders:
        inner = render_items(f.get("items", [])) or EMPTY
        out.append(
            '<details class="sub"><summary><span class="chev"></span>'
            '<span class="fname">%s</span><span class="count">%d</span></summary>'
            '<div class="items">%s</div></details>'
            % (html.escape(f["name"]), count_files(f), inner)
        )
    for f in files:
        e = ext_label(f["name"])
        out.append(
            '<a class="file" href="https://drive.google.com/file/d/%s/view" target="_blank" rel="noopener">'
            '<span class="ext ext-%s">%s</span><span class="fname">%s</span><span class="date">%s</span></a>'
            % (f["id"], e.lower(), e, html.escape(f["name"]), html.escape(f.get("mod", "")))
        )
    return "".join(out)


AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو",
             "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July",
             "August", "September", "October", "November", "December"]


def build(trees, now):
    total = sum(count_files(t[0]) for t in trees)
    sections, chips = [], []
    for idx, (node, is_main) in enumerate(trees, 1):
        body = render_items(node.get("items", [])) or EMPTY
        tag = ('<span class="tag" data-ar="الرئيسي" data-en="Main">الرئيسي</span>' if is_main else "")
        chips.append('<a class="chip" href="#f%d">%s</a>' % (idx, html.escape(node["name"])))
        sections.append(
            '<section class="card" id="f%d">\n'
            '  <div class="card-head">\n'
            '    <div class="card-title"><h2>%s</h2>%s</div>\n'
            '    <div class="card-meta"><span class="count">%d</span> '
            '<a class="open" href="https://drive.google.com/drive/folders/%s" target="_blank" rel="noopener">'
            '<span data-ar="افتح في درايف" data-en="Open in Drive">افتح في درايف</span> ↗</a></div>\n'
            '  </div>\n'
            '  <div class="items">%s</div>\n'
            "</section>"
            % (idx, html.escape(node["name"]), tag, count_files(node), node["id"], body)
        )
    ar_date = "%d %s %d" % (now.day, AR_MONTHS[now.month - 1], now.year)
    en_date = "%d %s %d" % (now.day, EN_MONTHS[now.month - 1], now.year)
    page = TEMPLATE
    page = page.replace("__CARDS__", "\n\n".join(sections))
    page = page.replace("__CHIPS__", "".join(chips))
    page = page.replace("__FOLDERS__", str(len(trees)))
    page = page.replace("__FILES__", str(total))
    page = page.replace("__AR_DATE__", ar_date)
    page = page.replace("__EN_DATE__", en_date)
    return page


def main():
    trees = []
    for fid, is_main in FOLDERS:
        try:
            node = walk(fid)
        except FetchError as e:
            print("ERROR: %s" % e, file=sys.stderr)
            return 1
        if not node["name"]:
            print("ERROR: folder %s returned no title; refusing to rewrite the page" % fid, file=sys.stderr)
            return 1
        trees.append((node, is_main))
    if not any(t[0].get("items") for t in trees):
        print("ERROR: every folder came back empty; refusing to rewrite the page", file=sys.stderr)
        return 1
    page = build(trees, datetime.now(timezone.utc))
    with open("drive.html", "w", encoding="utf-8") as fh:
        fh.write(page)
    print("wrote drive.html (%d bytes, %d files)" % (len(page.encode()), sum(count_files(t[0]) for t in trees)))
    return 0






TEMPLATE = r"""<!doctype html>
<html lang="ar" dir="rtl" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ملفات الكورس — عبدالرحمن حامد</title>
<meta name="description" content="كل فولدرات الكورس على درايف في صفحة واحدة، مقسّمة بالمادة والملفات.">
<meta property="og:title" content="ملفات الكورس — عبدالرحمن حامد">
<meta property="og:description" content="كل فولدرات الكورس على درايف في صفحة واحدة، مقسّمة بالمادة والملفات.">
<meta property="og:type" content="website">
<meta name="theme-color" content="#fdfcfb">
<script>try{var q=new URLSearchParams(location.search),qt=q.get("theme"),ql=q.get("lang");var t=qt==="dark"||qt==="light"?qt:localStorage.getItem("theme"),l=ql==="en"||ql==="ar"?ql:localStorage.getItem("lang");if(t==="dark"||(!t&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.setAttribute("data-theme","dark");if(l==="en"){document.documentElement.lang="en";document.documentElement.dir="ltr";}}catch(e){}</script>
<link rel="icon" href="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+CiAgPHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiByeD0iMTQiIGZpbGw9IiNmNGVmZWMiLz4KICA8Y2lyY2xlIGN4PSIyNiIgY3k9IjM2IiByPSIxNSIgZmlsbD0iIzczYTg5YSIvPgogIDxjaXJjbGUgY3g9IjQwIiBjeT0iMjYiIHI9IjE1IiBmaWxsPSIjNGQzNTMzIi8+Cjwvc3ZnPg==">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600&family=Inter:wght@400;500;600&family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=Noto+Kufi+Arabic:wght@500;600;700&display=swap" rel="stylesheet">
<style>:root{--bg:#fdfcfb;--surface:#fff;--muted:#f6f2ef;--ink:#4d3533;--ink-2:rgba(77,53,51,.74);--ink-soft:#6d5f5d;--line:rgba(77,53,51,.13);--accent:#3f7a6b;--accent-soft:rgba(115,168,154,.16);--accent-strong:#2f6455;--shadow:0 1px 2px rgba(77,53,51,.06);--shadow-lift:0 2px 5px rgba(77,53,51,.07),0 9px 10px rgba(77,53,51,.05);--font-display:"Fraunces","Noto Kufi Arabic",Georgia,serif;--font-body:"Inter","IBM Plex Sans Arabic",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color-scheme:light}
html[data-theme="dark"]{--bg:#12100d;--surface:#17140f;--muted:#241e18;--ink:#f4ece2;--ink-2:rgba(244,236,226,.74);--ink-soft:#b4aca4;--line:rgba(244,236,226,.14);--accent:#8cc4b2;--accent-soft:rgba(140,196,178,.15);--accent-strong:#a9d8c9;--shadow:0 1px 2px rgba(0,0,0,.35);--shadow-lift:0 2px 8px rgba(0,0,0,.4);color-scheme:dark}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--font-body);font-size:15px;line-height:1.65;-webkit-font-smoothing:antialiased}
::selection{background:var(--accent-soft)}
a{color:inherit}
:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:6px}
.bar{max-width:980px;margin:0 auto;padding:18px 20px 0;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.pill{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border:1px solid var(--line);border-radius:999px;background:var(--surface);color:var(--ink);font:inherit;font-size:13px;font-weight:600;line-height:1;cursor:pointer;text-decoration:none;transition:background-color .18s ease,border-color .18s ease}
.pill:hover{background:var(--muted);border-color:var(--ink-2)}
.pill svg{flex:none}
.i-sun{display:none}
html[data-theme="dark"] .i-sun{display:block}
html[data-theme="dark"] .i-moon{display:none}
main{max-width:980px;margin:0 auto;padding:0 20px}
.hero{margin-top:24px;padding:22px;border:1px solid var(--line);border-radius:22px;background:linear-gradient(155deg,var(--muted),color-mix(in srgb,var(--muted) 35%,transparent))}
h1{margin:0;font-family:var(--font-display);font-size:clamp(30px,7vw,42px);font-weight:600;line-height:1.2;letter-spacing:-.02em}
.intro{margin:12px 0 0;max-width:52ch;font-size:16px;line-height:1.7;color:var(--ink-2)}
.stats{margin:14px 0 0;font-size:13px;font-weight:600;color:var(--accent-strong)}
.chips{display:flex;gap:8px;overflow-x:auto;padding:18px 2px 4px;margin:0 -2px}
.chip{flex:none;padding:8px 14px;border:1px solid var(--line);border-radius:999px;background:var(--surface);font-size:13px;font-weight:600;text-decoration:none;color:var(--ink-2);transition:background-color .18s ease,color .18s ease}
.chip:hover{background:var(--muted);color:var(--ink)}
.card{margin-top:18px;border:1px solid var(--line);border-radius:18px;background:var(--surface);box-shadow:var(--shadow);overflow:hidden}
.card-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px;border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--muted) 55%,transparent)}
.card-title{display:flex;align-items:center;gap:10px;min-width:0}
h2{margin:0;font-family:var(--font-display);font-size:19px;font-weight:600;line-height:1.35;letter-spacing:-.01em}
.tag{padding:3px 10px;border-radius:999px;background:var(--accent-soft);color:var(--accent-strong);font-size:11px;font-weight:600;white-space:nowrap}
.card-meta{display:flex;align-items:center;gap:12px;font-size:12px;color:var(--ink-soft)}
.count{display:inline-block;min-width:22px;padding:2px 8px;border-radius:999px;background:var(--muted);border:1px solid var(--line);font-size:11px;font-weight:600;text-align:center;color:var(--ink-soft)}
.open{font-size:12px;font-weight:600;color:var(--accent-strong);text-decoration:none;white-space:nowrap}
.open:hover{text-decoration:underline}
.items{padding:6px 10px 10px}
details.sub{border-bottom:1px solid var(--line)}
details.sub:last-child{border-bottom:0}
details.sub>summary{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 8px;cursor:pointer;list-style:none;border-radius:10px;transition:background-color .18s ease}
details.sub>summary::-webkit-details-marker{display:none}
details.sub>summary:hover{background:var(--muted)}
details.sub>summary .fname{font-size:14px;font-weight:600}
details.sub>summary .fname::before{content:"📁";margin-inline-end:8px;font-size:13px}
.chev{flex:none;width:14px;text-align:center;font-size:11px;color:var(--ink-soft);transition:transform .18s ease}
.chev::before{content:"▸"}
details.sub[open] .chev{transform:rotate(90deg)}
html[dir="ltr"] .chev::before{content:"▸"}
details.sub>summary .fname{flex:1;min-width:0}
details.sub[open]>summary .fname::before{content:"📂"}
details.sub .items{padding:0 0 8px 14px}
html[dir="ltr"] details.sub .items{padding:0 14px 8px 0}
details.sub .items .file{border-color:transparent}
.file{display:flex;align-items:center;gap:10px;padding:9px 8px;border-radius:10px;text-decoration:none;border:1px solid transparent;transition:background-color .18s ease}
.file:hover{background:var(--muted)}
.file .fname{flex:1;min-width:0;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.file .date{flex:none;font-size:11px;color:var(--ink-soft);font-variant-numeric:tabular-nums}
.ext{flex:none;width:38px;text-align:center;padding:3px 0;border-radius:6px;font-size:9.5px;font-weight:700;letter-spacing:.03em;background:var(--muted);color:var(--ink-soft);border:1px solid var(--line)}
.ext-pdf{background:rgba(190,80,70,.12);color:#b05046;border-color:rgba(190,80,70,.2)}
.ext-pptx{background:rgba(200,120,60,.13);color:#a8652f;border-color:rgba(200,120,60,.22)}
.ext-docx{background:rgba(70,110,180,.12);color:#4a6fb0;border-color:rgba(70,110,180,.2)}
.ext-jpg,.ext-png{background:rgba(120,90,160,.13);color:#7a5aa0;border-color:rgba(120,90,160,.2)}
.ext-mp4{background:rgba(60,150,140,.13);color:#2f7a70;border-color:rgba(60,150,140,.22)}
html[data-theme="dark"] .ext-pdf{color:#e08b80}
html[data-theme="dark"] .ext-pptx{color:#d9a06a}
html[data-theme="dark"] .ext-docx{color:#8fb0e0}
html[data-theme="dark"] .ext-jpg,html[data-theme="dark"] .ext-png{color:#b79ad8}
html[data-theme="dark"] .ext-mp4{color:#7fc8bb}
.empty{margin:10px 8px;padding:14px;border:1px dashed color-mix(in srgb,var(--ink) 24%,transparent);border-radius:12px;background:color-mix(in srgb,var(--muted) 60%,transparent);font-size:13px;color:var(--ink-soft)}
.block{margin-top:40px}
.block p{margin:0;max-width:64ch;color:var(--ink-2);font-size:14px}
.note h2{font-size:17px;margin-bottom:8px}
footer{max-width:980px;margin:44px auto 0;padding:18px 20px 34px;border-top:1px solid var(--line);font-size:12.5px;color:var(--ink-soft)}
footer p{margin:0}
@media (max-width:520px){.card-meta{width:100%;justify-content:space-between}.file .date{display:none}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important}}
</style>
</head>
<body>
<header class="bar">
  <a class="pill" href="index.html"><span data-ar="الرئيسية" data-en="Home">الرئيسية</span></a>
  <button type="button" class="pill" id="lang" data-ar-label="تغيير لغة الموقع إلى الإنجليزية" data-en-label="Switch the site to Arabic" aria-label="تغيير لغة الموقع إلى الإنجليزية">
    <span data-ar="English" data-en="العربية" lang="en">English</span>
  </button>
  <button type="button" class="pill" id="theme" data-ar-label="تغيير مظهر الموقع" data-en-label="Change how the site looks" aria-label="تغيير مظهر الموقع">
    <svg class="i-moon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M13.1 9.7A5.5 5.5 0 0 1 6.3 2.9 5.5 5.5 0 1 0 13.1 9.7Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
    <svg class="i-sun" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="8" cy="8" r="3.1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1.5v1.4M8 13.1v1.4M1.5 8h1.4M13.1 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
    <span data-ar="الوضع الليلي" data-en="Dark mode">الوضع الليلي</span>
  </button>
</header>

<main>
  <section class="hero">
    <h1 data-ar="ملفات الكورس" data-en="Course files">ملفات الكورس</h1>
    <p class="intro" data-ar="كل فولدرات درايف بتاعة الكورس في مكان واحد، مقسّمة بالمادة. اضغط على أي ملف يفتح من درايف نفسه." data-en="Every course Drive folder in one place, grouped by subject. Tap a file to open it in Drive.">كل فولدرات درايف بتاعة الكورس في مكان واحد، مقسّمة بالمادة. اضغط على أي ملف يفتح من درايف نفسه.</p>
    <p class="stats"><span>__FOLDERS__</span> <span data-ar="فولدر" data-en="folders">فولدر</span> · <span>__FILES__</span> <span data-ar="ملف" data-en="files">ملف</span></p>
  </section>

  <nav class="chips" aria-label="folders">__CHIPS__</nav>

  __CARDS__

  <section class="block note">
    <h2 data-ar="إزاي الصفحة بتتحدّث" data-en="How this page updates">إزاي الصفحة بتتحدّث</h2>
    <p data-ar="الصفحة دي بتتحدّث لوحدها كل ٦ ساعات من فولدرات درايف نفسها. لو لسه ضفت حاجة حالًا ومش ظاهرة، استنى التحديث الجاي أو افتح الفولدر من لينك «افتح في درايف»." data-en="This page refreshes itself every 6 hours straight from the Drive folders. If you just added something and it is not here yet, wait for the next refresh or open the folder with “Open in Drive”.">الصفحة دي بتتحدّث لوحدها كل ٦ ساعات من فولدرات درايف نفسها. لو لسه ضفت حاجة حالًا ومش ظاهرة، استنى التحديث الجاي أو افتح الفولدر من لينك «افتح في درايف».</p>
  </section>
</main>

<footer>
  <p><span data-ar="آخر تحديث للصفحة: __AR_DATE__." data-en="Page last updated __EN_DATE__.">آخر تحديث للصفحة: __AR_DATE__.</span></p>
</footer>
<script>(function(){
'use strict';
var root=document.documentElement;
var themeBtn=document.getElementById('theme'),themeLabel=themeBtn.querySelector('span');
var langBtn=document.getElementById('lang'),langLabel=langBtn.querySelector('span');
var metaTheme=document.querySelector('meta[name="theme-color"]');
var metaDesc=document.querySelector('meta[name="description"]');
var DESC={ar:'كل فولدرات الكورس على درايف في صفحة واحدة، مقسّمة بالمادة والملفات.',en:'Every course Drive folder in one page, grouped by subject and files.'};
var TITLE={ar:'ملفات الكورس — عبدالرحمن حامد',en:'Course files — Abdelrahman Hamed'};
function applyLang(l){
  var ar=l!=='en';
  root.lang=ar?'ar':'en';root.dir=ar?'rtl':'ltr';
  document.querySelectorAll('[data-ar]').forEach(function(el){
    var v=el.getAttribute(ar?'data-ar':'data-en');
    if(v!==null)el.textContent=v;
  });
  document.querySelectorAll('[data-ar-label]').forEach(function(el){
    el.setAttribute('aria-label',el.getAttribute(ar?'data-ar-label':'data-en-label'));
  });
  langLabel.textContent=ar?'English':'العربية';
  document.title=ar?TITLE.ar:TITLE.en;
  if(metaDesc)metaDesc.setAttribute('content',ar?DESC.ar:DESC.en);
  try{localStorage.setItem('lang',ar?'ar':'en');}catch(e){}
}
function applyTheme(t){
  var dark=t==='dark';
  if(dark)root.setAttribute('data-theme','dark');else root.removeAttribute('data-theme');
  themeLabel.textContent=dark?'الوضع النهاري':'الوضع الليلي';
  if(metaTheme)metaTheme.setAttribute('content',dark?'#12100d':'#fdfcfb');
  try{localStorage.setItem('theme',dark?'dark':'light');}catch(e){}
}
var savedTheme=null,savedLang=null;
try{savedTheme=localStorage.getItem('theme');savedLang=localStorage.getItem('lang');}catch(e){}
applyTheme(savedTheme==='dark'||(!savedTheme&&root.getAttribute('data-theme')==='dark')?'dark':'light');
applyLang(savedLang==='en'?'en':'ar');
themeBtn.addEventListener('click',function(){applyTheme(root.getAttribute('data-theme')==='dark'?'light':'dark');});
langBtn.addEventListener('click',function(){applyLang(root.lang==='en'?'ar':'en');});
})();
</script>
</body>
</html>"""


if __name__ == "__main__":
    sys.exit(main())
