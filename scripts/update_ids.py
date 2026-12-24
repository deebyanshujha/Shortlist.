"""Refresh the front-end ID crosswalk from a pinned public directory listing."""

import json
import re
import subprocess
from pathlib import Path

from ingest import CACHE, SOURCES, rows, source, write


def canonical(s):
    return re.sub("[^0-9a-z]", "", s.lower())


CACHE.mkdir(exist_ok=True)
spec = SOURCES["ids"]
url = (
    spec["url"].replace("github.com", "api.github.com/repos")
    + "/git/trees/"
    + spec["revision"]
    + "?recursive=1"
)
tree = json.loads(subprocess.check_output(["curl", "-fsSL", url]))
if tree.get("truncated") or tree["sha"] != spec["revision"]:
    raise ValueError("Check the pinned tree revision and completeness")
by_title = {}
for obj in tree["tree"]:
    match = re.fullmatch(r"solution/[^/]+/(\d+)\.(.+)", obj["path"])
    if match and obj["type"] == "tree":
        by_title[canonical(match[2])] = str(int(match[1]))

ids = {}
for row in rows(source("metadata"), "leetcode_dataset/problems.csv"):
    slug = row["title_slug"]
    number = by_title.get(canonical(row["title"])) or by_title.get(canonical(slug))
    if number:
        ids[slug] = number
    else:
        print("Check unmatched title", slug)
if len(set(ids.values())) != len(ids):
    raise ValueError("Review duplicate matches before publishing")
write(Path(__file__).with_name("ids.json"), ids, True)
print("Matched", len(ids), "catalog entries")
