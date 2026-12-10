#!/usr/bin/env python3
"""Refresh the TikTok clip lists for the library page.

For every person below it asks yt-dlp for the person's own TikTok posts and
writes one file per person:

    tiktok/<slug>.json   {"slug","ar","en","handle","count","items":[[id,title,duration,cover],...]}

    tiktok/index.json    [{"slug","ar","en","handle","count"}, ...]

    tiktok/feed.json     {"count","people","items":[[id,title,duration,cover,slug],...]}

The feed is the newest clips across everyone in one list, newest first: that is
what the tab opens on, so the page fetches one file instead of one per person.

The first run for a person takes the whole archive (a few hundred to a few
thousand posts, roughly a minute). Later runs take only the newest page and
merge it into the stored list, so the job stays short and the stored list is
the fallback if TikTok is unreachable.

Needs: yt-dlp on PATH and curl_cffi (versions 0.10 through 0.16 only — yt-dlp
rejects 0.17) for `--impersonate`. Without impersonation TikTok answers the
post list with an empty body. Nothing else: no cookies, no login.
"""

import json
import os
import re
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "tiktok")

# slug, Arabic name, English name, TikTok handle (the person's own account)
PEOPLE = [
    ("islam-sobhi",         "إسلام صبحي",          "Islam Sobhi",         "islamsobhi.25"),
    ("mustafa-hosny",       "مصطفى حسني",          "Mustafa Hosny",       "mustafahosnyofficial_"),
    ("hazem-shouman",       "حازم شومان",          "Hazem Shouman",       "drhazemshoman"),
    ("gaber-baghdadi",      "جابر بغدادي",         "Gaber Baghdadi",      "gaber_baghdadi_official"),
    ("amr-khaled",          "عمرو خالد",           "Amr Khaled",          "dr.amrkhaled"),
    ("abdullah-rushdy",     "عبد الله رشدي",       "Abdullah Rushdy",     "abdullahrushdy"),
    ("mahmoud-alhasanat",   "محمود الحسنات",       "Mahmoud Al Hasanat",  "mahmoudalhasanat"),
    ("waleed-ismail",       "وليد إسماعيل",        "Waleed Ismail",       "w.ismail.1975"),
    ("ahmed-elazab",        "أحمد العزب",          "Ahmed Elazab",        "ahalazab"),
    ("amir-mounir",         "أمير منير",           "Amir Mounir",         "amirmounirofficial"),
    ("mohamed-abu-rayhana", "محمد أبو ريحانة",     "Mohamed Abu Rayhana", "muhammadaboraihana"),
    ("mohamed-elghaleez",   "محمد الغليظ",         "Mohamed Elghaleez",   "moh_elghaleez"),
    ("mohamed-hassan",      "محمد حسان",          "Mohamed Hassan",      "shiekh.mohamed.hassaan"),
    ("amjad-samir",         "أمجد سمير",          "Amjad Samir",         "amgadsamirofficiall"),
    ("alaa-hamed",          "علاء حامد",          "Alaa Hamed",          "alaa.hamed034"),
    ("mansour-al-salmi",    "منصور السالمي",      "Mansour Al Salmi",    "mn99y2"),
    ("yasser-mamdouh",      "ياسر ممدوح",         "Yasser Mamdouh",      "yasser.mamdouh.official"),
    ("ibrahim-emam",        "إبراهيم إمام (الساخر الهادف)", "Ibrahim Emam", "eipo0o"),
    ("sharif-ali",          "شريف علي",            "Sharif Ali",          "shariifalii"),
    ("tawheed",             "Tawheed",             "Tawheed",             "tawhe00"),
    ("ahmad-aa",            "𝑨𝑯𝑴𝑨𝑫 | أحمد",        "Ahmad",               "aa_h7qu"),
    ("youssef",             "يُوسُف | Youssef",     "Youssef",             "youss16ef"),
    ("awab",                "١٤٢٢ هــ أَوَّابٌ",     "Awwab",               "mvhamedshehata"),
]

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
NEW_PAGE = 40          # posts taken by an ordinary run
TIMEOUT = 900          # seconds per person
KEEP = 5000            # stored posts per person, newest first
FEED = 360             # clips in the mixed feed the tab opens on
RUN = 3                # most clips in a row from one person in the feed


def cover_of(entry):
    """The post's cover image, signed CDN URL (expires in about two days)."""
    thumbs = entry.get("thumbnails") or []
    for want in ("originCover", "cover"):
        for t in thumbs:
            if t.get("id") == want and t.get("url"):
                return t["url"]
    for t in reversed(thumbs):
        if t.get("url"):
            return t["url"]
    return ""


def row_of(entry):
    title = (entry.get("title") or entry.get("description") or "").strip()
    title = re.sub(r"\s+", " ", title)
    dur = entry.get("duration")
    dur = int(round(dur)) if isinstance(dur, (int, float)) else 0
    ts = entry.get("timestamp")
    ts = int(ts) if isinstance(ts, (int, float)) else 0
    return [str(entry.get("id") or ""), title, dur, cover_of(entry), ts]


def pull(handle, limit):
    """Ask yt-dlp for a handle's posts, newest first. Returns rows, newest first."""
    cmd = [
        "yt-dlp", "--impersonate", "chrome",
        "--flat-playlist", "--dump-json", "--ignore-errors", "--no-warnings",
        "--socket-timeout", "30", "--retries", "3",
    ]
    if limit:
        cmd += ["--playlist-end", str(limit)]
    cmd.append("https://www.tiktok.com/@" + handle)
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=TIMEOUT)
    rows, seen = [], set()
    for line in proc.stdout.splitlines():
        line = line.strip()
        if not line.startswith("{"):
            continue
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        row = row_of(entry)
        if not row[0] or row[0] in seen:
            continue
        seen.add(row[0])
        rows.append(row)
    if not rows:
        tail = (proc.stderr or "").strip().splitlines()[-3:]
        raise RuntimeError("no posts returned (%s)" % (" | ".join(tail) or "no output"))
    return rows


def load(slug):
    path = os.path.join(OUT, slug + ".json")
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
        items = data.get("items") or []
        return [r for r in items if isinstance(r, list) and r and r[0]]
    except (OSError, ValueError):
        return []


def save(slug, ar, en, handle, rows):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, slug + ".json")
    payload = {
        "slug": slug, "ar": ar, "en": en, "handle": handle,
        "count": len(rows), "items": rows[:KEEP],
    }
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)
    return len(payload["items"])


def merge(fresh, stored):
    """Newest first from the pull, then anything stored that the pull missed."""
    have = set(r[0] for r in fresh)
    return fresh + [r for r in stored if r[0] not in have]


def build_feed(index):
    """One list of everyone's newest clips, newest first, for the tab to open on."""
    merged = []
    for entry in index:
        for row in load(entry["slug"]):
            if len(row) < 4 or not row[0]:
                continue
            ts = row[4] if len(row) > 4 and isinstance(row[4], int) else 0
            merged.append((ts, str(row[0]), [row[0], row[1] if len(row) > 1 else "",
                                             row[2] if len(row) > 2 else 0,
                                             row[3] if len(row) > 3 else "",
                                             entry["slug"]]))
    merged.sort(key=lambda t: (t[0], t[1]), reverse=True)
    # newest first, but never more than RUN in a row from one person: a burst of
    # uploads should not fill the whole first screen with one face
    total = len(merged)
    items, last, streak = [], None, 0
    while merged and len(items) < FEED:
        pick = 0
        if streak >= RUN:
            for j, item in enumerate(merged):
                if item[2][4] != last:
                    pick = j
                    break
        ts, vid, row = merged.pop(pick)
        streak = streak + 1 if row[4] == last else 1
        last = row[4]
        items.append(row)
    path = os.path.join(OUT, "feed.json")
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump({"count": len(items), "people": len(index), "items": items},
                  fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)
    print("feed: %d clips across %d people (%d total stored)" % (
        len(items), len(index), total))


def save_portrait(slug, handle):
    """The account's own profile picture, at /img/people/<slug>.jpg.

    Only written when there is no photo yet: for anyone who also has a YouTube
    channel that channel's picture is already there and stays.
    """
    path = os.path.join(ROOT, "img", "people", slug + ".jpg")
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return
    try:
        req = urllib.request.Request(
            "https://www.tiktok.com/@" + handle,
            headers={"User-Agent": UA, "Accept-Language": "ar,en;q=0.8"})
        with urllib.request.urlopen(req, timeout=30) as r:
            page = r.read().decode("utf-8", "replace")
        m = re.search(r'"avatarLarger":"(.*?)"', page)
        if not m:
            return
        url = m.group(1).encode().decode("unicode_escape")
        req = urllib.request.Request(url, headers={"User-Agent": UA,
                                                   "Referer": "https://www.tiktok.com/"})
        raw = urllib.request.urlopen(req, timeout=30).read()
        if len(raw) < 1000:
            return
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(raw)
        print("  + %s: portrait saved" % slug)
    except Exception as exc:                                      # noqa: BLE001
        print("  ! %s: portrait not saved (%s)" % (slug, exc))


def main():
    full = "--full" in sys.argv
    index, failures = [], []
    for i, (slug, ar, en, handle) in enumerate(PEOPLE, 1):
        stored = load(slug)
        limit = 0 if (full or not stored) else NEW_PAGE
        try:
            fresh = pull(handle, limit)
            rows = merge(fresh, stored)
            count = save(slug, ar, en, handle, rows)
            print("[%d/%d] %-22s %-28s fresh=%-5d total=%d" % (
                i, len(PEOPLE), slug, handle, len(fresh), count))
        except Exception as exc:                                  # noqa: BLE001
            failures.append(slug)
            count = len(stored)
            print("[%d/%d] %-22s %-28s FAILED: %s (kept %d stored)" % (
                i, len(PEOPLE), slug, handle, exc, count))
        index.append({"slug": slug, "ar": ar, "en": en, "handle": handle, "count": count})
        save_portrait(slug, handle)
        time.sleep(2)

    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as fh:
        json.dump(index, fh, ensure_ascii=False, separators=(",", ":"))
    build_feed(index)
    print("people=%d failures=%d" % (len(PEOPLE), len(failures)))
    if failures:
        print("failed: " + ", ".join(failures))
    # a single person failing must not fail the refresh job
    return 0


if __name__ == "__main__":
    sys.exit(main())
