#!/usr/bin/env python3
"""Rebuild /videos/<person>/ from each person's own YouTube channel.

No API key and no login: it reads the same public channel listing a signed-out
visitor sees (YouTube's own web endpoint), then writes one small JSON file per
batch of videos so the page can load a person's list in pages.

Nothing here ever empties a person's list: if a channel cannot be read, the
files already committed are left exactly as they are.
"""
import calendar, datetime, json, os, re, shutil, sys, time, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "videos")
KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8"
CTX = {"client": {"clientName": "WEB", "clientVersion": "2.20240101.00.00", "hl": "ar", "gl": "EG"}}
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36")
CHUNK = 60          # videos per page file
FEED = 1200             # clips in each mixed feed the tabs open on
RUN = 3                 # most clips in a row from one person in a feed
MIN_SECONDS = 15 * 60   # the line between the two tabs: lectures 15 minutes and
                        # up, reels below it. Both are stored; the page splits them
DATE_PER_RUN = 10      # older clips to date from their own page each run
CHECKS_PER_RUN = 40 # newest unchecked videos verified per person per run
EMB_SCHEMA = 3      # bump when the embed check changes meaning: stored 0s from an
                    # older check are re-asked instead of trusted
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
    ("mahmoud-alhasanat",  "محمود الحسنات",     "Mahmoud Al Hasanat",  "UCTsAN8CeCY5zJ_SA8kekTXg"),
    ("waleed-ismail",      "وليد إسماعيل",      "Waleed Ismail",       "UC_UgKbgJ0eyMHkewdRvXVXA"),
    ("ahmed-elazab",       "أحمد العزب",        "Ahmed Elazab",        "UCAhQ6OE0QwGmoIKdQFwTn2w"),
    ("amir-mounir",        "أمير منير",         "Amir Mounir",         "UCp479sePW_R7NM8AhPyUDoQ"),
    ("yasser-mamdouh",     "ياسر ممدوح",        "Yasser Mamdouh",      "UC4a5m_aUZQ-PARanwoOKHAw"),
    ("mohamed-abu-rayhana","محمد أبو ريحانة",   "Mohamed Abu Rayhana", "UCqbEsHFE8hbJbIWql-hqO8A"),
    ("mohamed-elghaleez",  "محمد الغليظ",       "Mohamed Elghaleez",   "UC87hmYpPnVdgmv4bvs0V-eg"),
    ("ibrahim-emam",       "إبراهيم إمام (الساخر الهادف)", "Ibrahim Emam", "UC6lo-OOraLw7uX94V2XKNnA"),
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


def seconds(text):
    """The listing gives "3:28" or "1:02:15"; turn it into seconds (0 if unknown)."""
    if isinstance(text, (int, float)):
        return int(text)
    parts = str(text or "").strip().split(":")
    try:
        nums = [int(p) for p in parts]
    except ValueError:
        return 0
    total = 0
    for n in nums:
        total = total * 60 + n
    return total


AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
# the listing gives "قبل 8 ساعات" / "قبل ٣ أيام" / "قبل سنتين": duals first,
# because "سنتين" also contains "سنة"
AGE_UNITS = [
    ("سنتين", 2 * 31536000), ("عامين", 2 * 31536000),
    ("شهرين", 2 * 2592000), ("أسبوعين", 2 * 604800), ("يومين", 2 * 86400),
    ("ساعتين", 2 * 3600), ("دقيقتين", 2 * 60), ("ثانيتين", 2),
    ("سنوات", 31536000), ("سنة", 31536000), ("أعوام", 31536000), ("عام", 31536000),
    ("أشهر", 2592000), ("شهور", 2592000), ("شهر", 2592000),
    ("أسابيع", 604800), ("أسبوع", 604800),
    ("أيام", 86400), ("يوم", 86400),
    ("ساعات", 3600), ("ساعة", 3600),
    ("دقائق", 60), ("دقيقة", 60),
    ("ثوان", 1), ("ثانية", 1),
]


def age_seconds(text):
    """'قبل 8 ساعات' -> 28800. None when the text says nothing usable."""
    if not text:
        return None
    t = str(text).translate(AR_DIGITS)
    for word, unit in AGE_UNITS:
        if word in t:
            m = re.search(r"(\d+)", t)
            return (int(m.group(1)) if m else 1) * unit
    return None


def published_text(lockup):
    """The "قبل ..." line the listing prints under the title."""
    for rows in walk(lockup, "metadataRows"):
        for row in rows or []:
            for part in (row.get("metadataParts") or []):
                txt = (part.get("text") or {}).get("content") or ""
                if txt.startswith("قبل") or "ago" in txt.lower():
                    return txt
    return ""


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
            vids.append((vid, title, dur, published_text(v)))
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


SHORTS_PARAMS = "EgZzaG9ydHPyBgUKA5oBAA%3D%3D"
FEED_TAIL = 300     # undated clips kept after the dated part of a feed


def rss_dates(channel_id):
    """Exact publish dates for the newest uploads: {video_id: unix time}.

    The channel's own Atom feed is the only listing that gives a real date, and
    it carries Shorts too, which the Shorts tab itself never dates.
    """
    url = "https://www.youtube.com/feeds/videos.xml?channel_id=" + channel_id
    try:
        with urllib.request.urlopen(
                urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30) as r:
            xml = r.read().decode("utf-8", "replace")
    except Exception:
        return {}
    ids = re.findall(r"<yt:videoId>([^<]+)</yt:videoId>", xml)
    when = re.findall(r"<published>([^<]+)</published>", xml)
    out = {}
    for vid, stamp in zip(ids, when):
        try:
            out[vid] = int(calendar.timegm(time.strptime(stamp[:19], "%Y-%m-%dT%H:%M:%S")))
        except Exception:
            continue
    return out


def short_date(vid):
    """Exact publish time of one clip, read from its own page.

    The Shorts tab carries no date at all, so a Short older than the channel
    feed (15 newest) can only be dated by opening it.
    """
    url = "https://www.youtube.com/shorts/%s?hl=ar&gl=EG" % vid
    req = urllib.request.Request(url, headers={"User-Agent": UA,
                                              "Accept-Language": "ar,en;q=0.8"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            html = resp.read().decode("utf-8", "replace")
    except Exception:
        return 0
    m = re.search(r'"publishDate":"([^"]+)"', html) or re.search(r'"uploadDate":"([^"]+)"', html)
    if not m:
        return 0
    try:
        return int(datetime.datetime.strptime(m.group(1), "%Y-%m-%dT%H:%M:%S%z").timestamp())
    except Exception:
        return 0


def shorts_page(channel_id):
    """The channel's Shorts, newest first: [(video_id, title, "", "")].

    Shorts are never in the Videos tab, so without this the reels tab would miss
    them. YouTube gives no length for a Short, and every Short is under the
    15-minute line, so the empty duration puts it in the reels band.
    """
    try:
        data = post({"context": CTX, "browseId": channel_id, "params": SHORTS_PARAMS})
    except Exception:
        return []
    out, seen = [], set()
    for _ in range(MAX_PAGES):
        for s in walk(data, "shortsLockupViewModel"):
            vid = ""
            for t in walk(s, "reelWatchEndpoint"):
                vid = t.get("videoId") or vid
            if not vid:
                eid = s.get("entityId") or ""
                if eid.startswith("shorts-shelf-item-"):
                    vid = eid[len("shorts-shelf-item-"):]
            if not vid or vid in seen:
                continue
            seen.add(vid)
            title = ""
            for m in walk(s, "overlayMetadata"):
                for t in walk(m, "primaryText"):
                    title = t.get("content") or title
            out.append((vid, title, "", ""))
        tokens = [c.get("token")
                  for ci in walk(data, "continuationItemRenderer")
                  for c in walk(ci, "continuationCommand") if c.get("token")]
        if not tokens:
            break
        try:
            data = post({"context": CTX, "continuation": tokens[0]})
        except Exception:
            break
    return out


def oembed_says_no(vid):
    """oEmbed answers 200 even for videos the owner has blocked from embedding,
    so this only catches deleted and private ones. It is the cheap first pass."""
    url = "https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(
        "https://www.youtube.com/watch?v=" + vid, safe="")
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=20) as r:
            # 429 and 5xx are the runner being throttled, not the owner saying no
            return r.status in (401, 403, 404)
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
    reason = (status.get("reason") or "").lower()
    if any(k in reason for k in ("robot", "sign in", "تسجيل الدخول", "روبوت")):
        return False, False                      # a bot check, not an answer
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
    old = {"emb": {}, "avatar": "", "ts": {}, "src": {}}
    try:
        with open(path, encoding="utf-8") as f:
            meta = json.load(f)
        old["avatar"] = meta.get("avatar", "")
        # a 0 written by an older, over-eager check is not evidence: re-ask it
        stale = meta.get("emb_schema") != EMB_SCHEMA
        for name in sorted(os.listdir(os.path.join(OUT, slug))):
            if not re.fullmatch(r"p\d+\.json", name):
                continue
            with open(os.path.join(OUT, slug, name), encoding="utf-8") as f:
                for v in json.load(f).get("videos", []):
                    known = bool(v[3]) if len(v) > 3 and v[3] is not None else None
                    old["emb"][v[0]] = None if (known is False and stale) else known
                    if len(v) > 4 and isinstance(v[4], int) and v[4]:
                        old["ts"][v[0]] = v[4]
                        if len(v) > 5 and isinstance(v[5], int):
                            old["src"][v[0]] = v[5]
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

    shorts = shorts_page(channel_id)
    have = {v[0] for v in vids}
    vids = vids + [s for s in shorts if s[0] not in have]

    long_n = sum(1 for v in vids if seconds(v[2]) >= MIN_SECONDS)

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

    now = int(time.time())
    exact = rss_dates(channel_id)
    rows = []
    for vid, title, dur, when in vids:
        ts = old["ts"].get(vid) or exact.get(vid)
        # 0 = exact (channel feed or the clip's own page), 1 = the listing's
        # relative "قبل ..." text, 2 = no date at all, -1 = from before tagging
        src = old["src"].get(vid, -1)
        if not ts:
            age = age_seconds(when)
            # first sighting: the listing's own "قبل ..." text, turned into a time.
            # Coarse for old videos, exact enough to order the newest ones.
            ts = now - age if age is not None else 0
            src = 1 if ts else 2
        elif vid in exact:
            src = 0
        rows.append([vid, title, dur, None, ts, src])

    # What is still undated is the older Shorts: the Shorts tab has no date field
    # and the channel feed only reaches back 15 uploads. Ask each clip's own page,
    # newest first, a few per run so the backlog shrinks without a long run.
    undated = [r for r in rows if not r[4]][:DATE_PER_RUN]
    if undated:
        got = misses = 0
        for r in undated:
            d = short_date(r[0])
            if d:
                r[4] = d
                r[5] = 0
                got += 1
                misses = 0
            else:
                misses += 1
                if misses >= 2:
                    break
        if got:
            print(f"  . {slug}: dated {got} older clip(s) from their own page")

    for r in rows:
        emb = known.get(r[0])
        r[3] = (1 if emb else 0) if emb is not None else None

    rows.sort(key=lambda r: r[4] or 0, reverse=True)   # newest first, both tabs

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
            "long": long_n, "short": len(rows) - long_n, "emb_schema": EMB_SCHEMA,
            "complete": complete, "updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    with open(os.path.join(d, "index.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))
    print(f"  = {slug}: {len(rows)} videos in {pages} page(s), "
          f"{long_n} of 15 minutes or more, {len(rows) - long_n} shorter"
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


def load_rows(slug):
    """Every stored row for one person, newest first as the channel lists them."""
    d = os.path.join(OUT, slug)
    rows = []
    try:
        names = sorted((n for n in os.listdir(d) if re.fullmatch(r"p\d+\.json", n)),
                       key=lambda n: int(n[1:-5]))
    except OSError:
        return rows
    for name in names:
        try:
            with open(os.path.join(d, name), encoding="utf-8") as f:
                rows.extend(json.load(f).get("videos", []))
        except Exception:
            pass
    return rows


def build_feeds():
    """One mixed list per band: everyone together, newest first.

    The two YouTube tabs open on these, so the page fetches one small file
    instead of nineteen. Dated clips come first, strictly newest first; clips
    YouTube gives no date for (a Short older than the channel feed reaches) are
    kept in their own tail and the page says so above them.
    """
    stored = [(slug, load_rows(slug)) for slug, _, _, _ in PEOPLE]
    for band, want in (("long", True), ("short", False)):
        dated, undated = [], []
        for slug, rows in stored:
            for r in rows:
                if len(r) < 4 or not r[0]:
                    continue
                if (seconds(r[2]) >= MIN_SECONDS) != want:
                    continue
                if r[3] == 0:            # its owner does not allow embedding
                    continue
                ts = r[4] if len(r) > 4 and isinstance(r[4], int) else 0
                (dated if ts > 0 else undated).append((ts, slug, r))
        dated.sort(key=lambda t: (t[0], t[1]), reverse=True)
        total = len(dated) + len(undated)
        head = dated[:FEED]
        # newest first, full stop: no round robin here, or a clip published
        # yesterday can land above one published this morning
        items = [[row[0], row[1], row[2], slug] for ts, slug, row in head] + \
            mix(undated, FEED_TAIL)
        path = os.path.join(OUT, "feed-" + band + ".json")
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump({"count": len(items), "total": total,
                       "dated": min(len(dated), FEED), "items": items}, f,
                      ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, path)
        print(f"feed-{band}: {len(head)} dated + "
              f"{len(items) - len(head)} undated of {total} total")
        # what this feed is built on, so a bad timestamp shows up in the log
        inv = sum(1 for a, b in zip(head, head[1:]) if a[0] < b[0])
        bad = [ts for ts, _, _ in dated if ts > time.time() + 86400 or ts < 946684800]
        srcs = {}
        for _, _, row in dated:
            k = row[5] if len(row) > 5 and isinstance(row[5], int) else -1
            srcs[k] = srcs.get(k, 0) + 1
        names = {0: "exact", 1: "from listing age", 2: "undated", -1: "untagged"}
        print("  order: %d inversions in the dated block; timestamps: %s; "
              "suspicious: %d" % (inv, ", ".join(
                  "%s %d" % (names.get(k, k), v) for k, v in sorted(srcs.items())), len(bad)))
        if bad:
            print("  ! %d dated item(s) carry a timestamp that cannot be right "
                  "(future or before 2000)" % len(bad))


def mix(pool, cap):
    """Newest first, but never more than RUN in a row from one person."""
    items, last, streak = [], None, 0
    pool = list(pool)
    while pool and len(items) < cap:
        pick = 0
        if streak >= RUN:
            for j, item in enumerate(pool):
                if item[1] != last:
                    pick = j
                    break
        ts, slug, row = pool.pop(pick)
        streak = streak + 1 if slug == last else 1
        last = slug
        items.append([row[0], row[1], row[2], slug])
    return items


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
    build_feeds()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
