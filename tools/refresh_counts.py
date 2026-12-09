#!/usr/bin/env python3
"""Keeps the numbers on the home page in step with the pages they describe.

The home page shows how many folders and files are on the course page and how many
reciters are on the Quran page. Those numbers are written into index.html so they are
right even before any script runs. This reads the freshly rebuilt drive.html (produced
by tools/refresh_drive.py in the same job) and the live quran.html, counts what is
really there, and rewrites index.html. It runs in the same job as the Drive refresh so
the two can never drift apart.

Run it after refresh_drive.py. It only writes index.html when a number actually changed.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARABIC = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")


def ar(n):
    return str(n).translate(ARABIC)


def count_drive(html):
    files = len(re.findall(r"drive\.google\.com/file/d/", html))
    folders = len(re.findall(r"drive\.google\.com/drive/folders/", html))
    return files, folders


def count_reciters(html):
    m = re.search(r"var RECITERS\s*=\s*(\[[\s\S]*?\]);", html)
    if m:
        try:
            return len(json.loads(m.group(1)))
        except ValueError:
            pass
    # fallback: one entry per reciter id
    ids = re.findall(r'\{\s*"id"\s*:', m.group(1)) if m else []
    return len(ids) or None


def set_box(html, box_id, n):
    pattern = re.compile(r'(<b id="%s" data-count=")\d+(">)\d+(</b>)' % re.escape(box_id))
    return pattern.subn(lambda m: m.group(1) + str(n) + m.group(2) + str(n) + m.group(3), html)


def main():
    drive_path = ROOT / "drive.html"
    quran_path = ROOT / "quran.html"
    index_path = ROOT / "index.html"
    for p in (drive_path, quran_path, index_path):
        if not p.exists():
            print("missing %s, nothing to do" % p.name)
            return 0

    files, folders = count_drive(drive_path.read_text(encoding="utf-8"))
    reciters = count_reciters(quran_path.read_text(encoding="utf-8"))

    if not files or not folders or not reciters:
        print("counts look wrong (files=%s folders=%s reciters=%s), leaving index.html alone"
              % (files, folders, reciters))
        return 0

    original = index_path.read_text(encoding="utf-8")
    html = original

    for box_id, value in (("stat-folders", folders), ("stat-files", files), ("stat-rec", reciters)):
        html, hits = set_box(html, box_id, value)
        if not hits:
            print("warning: no stats box %s in index.html" % box_id)

    # every sentence that names a count, in either language
    rules = [
        (re.compile(r"[٠-٩]+(?=\s*قارئ)"), ar(reciters)),
        (re.compile(r"[٠-٩]+(?=\s*ملف)"), ar(files)),
        (re.compile(r"[٠-٩]+(?=\s*فولدر)"), ar(folders)),
        (re.compile(r"\d+(?=\s*reciters?\b)"), str(reciters)),
        (re.compile(r"\d+(?=\s*files?\b)"), str(files)),
        (re.compile(r"\d+(?=\s*folders?\b)"), str(folders)),
    ]
    for pattern, value in rules:
        html = pattern.sub(value, html)

    if html != original:
        index_path.write_text(html, encoding="utf-8")
        print("index.html updated: %d folders, %d files, %d reciters" % (folders, files, reciters))
    else:
        print("index.html already in step: %d folders, %d files, %d reciters"
              % (folders, files, reciters))
    return 0


if __name__ == "__main__":
    sys.exit(main())
