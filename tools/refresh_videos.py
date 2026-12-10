#!/usr/bin/env python3
"""Rebuild /videos/<person>/ from each person's own YouTube channel.

No API key and no login: it reads the same public channel listing a signed-out
visitor sees (YouTube's own web endpoint), then writes one small JSON file per
batch of videos so the page can load a person's list in pages.

Nothing here ever empties a person's list: if a channel cannot be read, the
files already committed are left exactly as they are.
"""
import json, os, re, shutil, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "videos")
KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8"
CTX = {"client": {"clientName": "WEB", "clientVersion": "2.20240101.00.00", "hl": "ar", "gl": "EG"}}
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36")
CHUNK = 60          # videos per page file
CHECKS_PER_RUN = 40 # newest unchecked videos verified per person per run
MAX_PAGES = 500     # hard stop, keeps a runaway channel from hammering the API

PEOPLE = [
    # slug, Arabic name, English name, channel id
    ("islam-sobhi",        "إسلام صبحي",        "Islam Sobhi",         "UCzU3jMTL1mFb3Ql9g-pRn9A"),
    ("mustafa-hosny",      "مصطفى حسني",        "Mustafa Hosny",       "UCwttCEi9Fq1DgTd5Anil6rQ"),
    ("hazem-shouman",      "حازم شومان",        "Hazem Shouman",       "UCPuLTQ4ftEgpxfdSlN3Guhg"),
    ("mohamed-hassan",     "محمد حسان",         "Mohamed Hassan",      "UCr4Kz8-cozLWzGYa1WICePw"),
    ("gaber-baghdadi",     "جابر بغدادي",       "Gaber Baghdadi",      "UCRta7NfnutI6bP7FQSin1ag"),
    ("amr-khaled",         "عمرو خالد",         "Amr Khaled",          "UCjxcF4A7pCyWsuJcZOymF_g"),
    ("alaa-hamed",         "علاء حامد",         "Alaa Hamed",          "UCwLgnvgp32d8bHtQljXqWeQ"),
    ("shaarawi",           "محمد متولي الشعراوي", "Mohamed Metwalli El-Shaarawi", "UCijSEIUA72pyzSNOf_lx5ng"),
    ("abdullah-rushdy",    "عبد الله رشدي",     "Abdullah Rushdy",     "UCb5kp2EMETR2RCR1kT0c26g"),
    ("amjad-samir",        "أمجد سمير",         "Amjad Samir",         "UC_FFy2YxiElNMba-t-6VwTA"),
    ("samir-moustafa",     "سمير مصطفى",        "Samir Moustafa",      "UCch6Y4YgssEzMa4Q5zw4xjw"),
    ("mahmoud-alhasanat",  "محمود الحسنات",     "Mahmoud Al Hasanat",  "UCTsAN8CeCY5zJ_SA8kekTXg"),
    ("waleed-ismail",      "وليد إسماعيل",      "Waleed Ismail",       "UC_UgKbgJ0eyMHkewdRvXVXA"),
    ("ahmed-elazab",       "أحمد العزب",        "Ahmed Elazab",        "UCAhQ6OE0QwGmoIKdQFwTn2w"),
    ("amir-mounir",        "أمير منير",         "Amir Mounir",         "UCp479sePW_R7NM8AhPyUDoQ"),
    ("yasser-mamdouh",     "ياسر ممدوح",        "Yasser Mamdouh",      "UC4a5m_aUZQ-PARanwoOKHAw"),
    ("mohamed-abu-rayhana","محمد أبو ريحانة",   "Mohamed Abu Rayhana", "UCqbEsHFE8hbJbIWql-hqO8A"),
    ("mohamed-elghaleez",  "محمد الغليظ",       "Mohamed Elghaleez",   "UC87hmYpPnVdgmv4bvs0V-eg"),
    ("ibrahim-emam",       "إبراهيم إمام (الساخر الهادف)", "Ibrahim Emam", "UC6lo-OOraLw7X94V2XKNnA"),
    ("mansour-al-salmi",   "منصور السالمي",     "Mansour Al Salmi",    "UCHk_JjLaI5jBoLzkmQgVYIA"),
]


def post(body):
    req = urllib.request.Request(
        "https://www.youtube.com/youtubei/v1/browse?key=" + KEY,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "User-Agent": UA,
                 "Accept-Language": "ar,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode())


def walk(node, key):
    """Every value stored under `key` in a nested response, in document order."""
    if isinstance(node, dict):
        for k, v in node.items():
            if k == key:
                yield v
            yield from walk(v, key)
    elif isinstance(node, list):
        for v in node:
            yield from walk(v, key)


def text_of(node):
    if not node:
        return ""
    if "simpleText" in node:
        return node["simpleText"]
    return "".join(r.get("text", "") for r in node.get("runs", []) or [])


def channel_page(channel_id):
    """(avatar_url, [(video_id, title, duration)], complete?)"""
    data = post({"context": CTX, "browseId": channel_id, "params": "EgZ2aWRlb3PyBgQKAjoA"})
    avatar = ""
    for av in walk(data, "avatar"):
        for src in walk(av, "sources"):
            for s in src:
                if s.get("url"):
                    avatar = s["url"]
                    break
            if avatar:
                break
        if avatar:
            break
    vids, seen, complete = [], set(), False
    for _ in range(MAX_PAGES):
        for v in walk(data, "lockupViewModel"):
            vid = v.get("contentId")
            if not vid or vid in seen or v.get("contentType") != "LOCKUP_CONTENT_TYPE_VIDEO":
                continue
            seen.add(vid)
            meta = (v.get("metadata") or {}).get("lockupMetadataViewModel") or {}
            title = (meta.get("title") or {}).get("content") or ""
            dur = ""
            for badge in walk(v, "thumbnailBadgeViewModel"):
                dur = badge.get("text") or dur
                break
            vids.append((vid, title, dur))
        tokens = [c.get("token")
                  for ci in walk(data, "continuationItemRenderer")
                  for c in walk(ci, "continuationCommand") if c.get("token")]
        if not tokens:
            complete = True
            break
        data = post({"context": CTX, "continuation": tokens[0]})
    if avatar:
        avatar = re.sub(r"=s\d+(-c-k-c0x00ffffff-no-rj)?$", "=s320-c-k-c0x00ffffff-no-rj", avatar)
    return avatar, vids, complete


def oembed_says_no(vid):
    """oEmbed answers 200 even for videos the owner has blocked from embedding,
    so this only catches deleted and private ones. It is the cheap first pass."""
    url = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(
        "https://www.youtube.com/watch?v=" + vid, safe="")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=20) as r:
            return r.status != 200
    except urllib.error.HTTPError as e:
        return e.code in (401, 403, 404)
    except Exception:
        return False


def player_response(vid):
    """The watch page's own player response: (known, playable_in_embed).

    This is the only place the real answer lives. The embed page and oEmbed both
    say nothing about it. known is False when YouTube answers with a bot check
    instead of a player, in which case the video stays unchecked for a later run.
    """
    try:
        req = urllib.request.Request(
            "https://www.youtube.com/watch?v=%s&hl=ar&gl=EG" % vid,
            headers={"User-Agent": UA, "Accept-Language": "ar,en;q=0.8"})
        with urllib.request.urlopen(req, timeout=30) as r:
            html = r.read().decode("utf-8", "replace")
    except Exception:
        return False, False
    i = html.find("ytInitialPlayerResponse")
    if i < 0:
        return False, False
    j = html.find("{", i)
    if j < 0:
        return False, False
    depth, k = 0, j
    while k < len(html):
        c = html[k]
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                break
        k += 1
    try:
        data = json.loads(html[j:k + 1])
    except Exception:
        return False, False
    details = data.get("videoDetails") or {}
    status = data.get("playabilityStatus") or {}
    # the flag lives on playabilityStatus; videoDetails carries it on some responses
    if "playableInEmbed" in status:
        return True, bool(status["playableInEmbed"])
    if "playableInEmbed" in details:
        return True, bool(details["playableInEmbed"])
    if status.get("status") in ("ERROR", "UNPLAYABLE"):
        return True, False
    return False, False


def embeddable(vid):
    """True embeds, False refuses, None ask again on a later run."""
    if oembed_says_no(vid):
        return False
    known, playable = player_response(vid)
    return playable if known else None


def previous(slug):
    """What is already committed for this person: {video_id: emb} plus the avatar."""
    path = os.path.join(OUT, slug, "index.json")
    old = {"emb": {}, "avatar": ""}
    try:
        with open(path, encoding="utf-8") as f:
            meta = json.load(f)
        old["avatar"] = meta.get("avatar", "")
        for name in sorted(os.listdir(os.path.join(OUT, slug))):
            if not re.fullmatch(r"p\d+\.json", name):
                continue
            with open(os.path.join(OUT, slug, name), encoding="utf-8") as f:
                for v in json.load(f).get("videos", []):
                    old["emb"][v[0]] = (bool(v[3]) if len(v) > 3 and v[3] is not None else None)
    except Exception:
        pass
    return old


def save_portrait(slug, url):
    """The person's own channel portrait, at /img/people/<slug>.jpg.

    Saved as the square JPEG YouTube serves, so the picture is the person's own
    official image and no image library is needed to keep it up to date.
    """
    if not url:
        return
    out = os.path.join(ROOT, "img", "people", slug + ".jpg")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    try:
        if os.path.exists(out) and os.path.getsize(out) > 1000:
            # same face, same file: only re-fetch when the channel changes its picture
            if os.path.getmtime(out) > time.time() - 30 * 86400:
                return
        raw = urllib.request.urlopen(
            urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30).read()
        if len(raw) < 1000:
            return
        with open(out, "wb") as f:
            f.write(raw)
    except Exception as e:
        print(f"  ! {slug}: portrait not updated ({e})")


def write_person(slug, ar, en, channel_id):
    try:
        avatar, vids, complete = channel_page(channel_id)
    except Exception as e:
        print(f"  ! {slug}: channel read failed ({e}); keeping what is committed")
        return False
    if not vids:
        print(f"  ! {slug}: channel returned no videos; keeping what is committed")
        return False

    old = previous(slug)
    known = old["emb"]
    todo = [v[0] for v in vids if known.get(v[0]) is None][:CHECKS_PER_RUN]
    if todo:
        answers = []
        for vid in todo:
            ok = embeddable(vid)
            answers.append(ok)
            if ok is None:
                # two unknowns in a row means YouTube is bot-checking this runner:
                # stop asking, keep the rest for the next run
                if len([a for a in answers if a is None]) >= 2:
                    break
        for vid, ok in zip(todo, answers):
            if ok is not None:
                known[vid] = ok
        print(f"  . {slug}: checked {len(answers)} video(s), "
              f"{len([a for a in answers if a is not None])} answered")

    save_portrait(slug, avatar or old["avatar"])

    rows = [[vid, title, dur, (1 if known[vid] else 0) if vid in known else None]
            for vid, title, dur in vids]

    d = os.path.join(OUT, slug)
    os.makedirs(d, exist_ok=True)
    pages = 0
    for i in range(0, len(rows), CHUNK):
        pages += 1
        with open(os.path.join(d, f"p{pages}.json"), "w", encoding="utf-8") as f:
            json.dump({"videos": rows[i:i + CHUNK]}, f, ensure_ascii=False, separators=(",", ":"))
    for name in os.listdir(d):
        m = re.fullmatch(r"p(\d+)\.json", name)
        if m and int(m.group(1)) > pages:
            os.remove(os.path.join(d, name))

    meta = {"slug": slug, "ar": ar, "en": en,
            "channel": "https://www.youtube.com/channel/" + channel_id,
            "avatar": avatar or old["avatar"], "total": len(rows), "chunk": CHUNK,
            "complete": complete, "updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    with open(os.path.join(d, "index.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  = {slug}: {len(rows)} videos in {pages} page(s)"
          + ("" if complete else " (listing stopped early)"))
    return True


def drop_people_who_left():
    """Delete the folders of anyone no longer in PEOPLE.

    Someone removed from the list has to disappear from the site completely,
    otherwise the next refresh would leave their videos and portrait behind.
    Only folders this script writes are touched: each has an index.json.
    """
    keep = {p[0] for p in PEOPLE}
    for base, sub in ((OUT, ""), (os.path.join(ROOT, "img", "people"), ".jpg")):
        if not os.path.isdir(base):
            continue
        for name in sorted(os.listdir(base)):
            slug = name[:-len(sub)] if sub and name.endswith(sub) else name
            if slug in keep:
                continue
            path = os.path.join(base, name)
            if os.path.isdir(path):
                if not os.path.exists(os.path.join(path, "index.json")):
                    continue
                shutil.rmtree(path)
                print(f"  - removed {slug} (no longer in the list)")
            elif sub and os.path.isfile(path):
                os.remove(path)
                print(f"  - removed {slug} portrait (no longer in the list)")


def main():
    only = set(sys.argv[1:])
    ok = True
    for slug, ar, en, cid in PEOPLE:
        if only and slug not in only:
            continue
        print(f"- {ar} ({slug})")
        ok = write_person(slug, ar, en, cid) and ok
    if not only:
        drop_people_who_left()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
