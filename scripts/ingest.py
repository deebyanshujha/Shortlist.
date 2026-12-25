"""Build the offline index. No platform credentials or live problem requests."""

import argparse
import csv
import hashlib
import io
import json
import math
import re
import shutil
import subprocess
import tempfile
import zipfile
from collections import Counter, defaultdict
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlparse

from validate import validate

PUBLIC_IDS = json.loads(Path(__file__).with_name("ids.json").read_text())
ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
OUT = PUBLIC / "data"
CACHE = ROOT / ".cache"
SOURCES = json.loads(Path(__file__).with_name("sources.json").read_text())
LEVELS = ("Easy", "Medium", "Hard")
ALIASES = {
    "facebook": "Meta",
    "fb": "Meta",
    "metaplatforms": "Meta",
    "googleinc": "Google",
    "cruiseautomation": "Cruise",
    "hrt": "Hudson River Trading",
    "snapchat": "Snap",
    "walmartglobaltech": "Walmart Labs",
    "walmart": "Walmart Labs",
    "jpmorganchase": "JPMorgan",
    "jpmorganchaseco": "JPMorgan",
    "tcs": "TCS",
    "tiktok": "TikTok",
    "paypal": "PayPal",
    "nvidia": "NVIDIA",
}
RENAMED = {
    "make-two-arrays-equal-by-reversing-sub-arrays": "make-two-arrays-equal-by-reversing-subarrays",
    "friend-circles": "number-of-provinces",
    "implement-strstr": "find-the-index-of-the-first-occurrence-in-a-string",
    "array-partition-i": "array-partition",
    "minimum-number-of-buckets-required-to-collect-rainwater-from-houses": "minimum-number-of-food-buckets-to-feed-the-hamsters",
    "bulb-switcher-iii": "number-of-times-binary-string-is-prefix-aligned",
    "add-and-search-word-data-structure-design": "design-add-and-search-words-data-structure",
    "coin-change-2": "coin-change-ii",
    "play-with-chips": "minimum-cost-to-move-chips-to-the-same-position",
    "increasing-subsequences": "non-decreasing-subsequences",
}


def key(s):
    return re.sub(r"[\W_]+", "", s.casefold())


def write(path, data, pretty=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(
            data,
            ensure_ascii=False,
            allow_nan=False,
            indent=2 if pretty else None,
            separators=None if pretty else (",", ":"),
        ),
        encoding="utf8",
    )


def source(name):
    spec = SOURCES[name]
    path = CACHE / (name + ".zip")
    if not path.exists():
        url = spec["url"]
        if "kaggle.com" in url:
            url = (
                url.replace("/datasets/", "/api/v1/datasets/download/")
                + "?datasetVersionNumber="
                + str(spec["version"])
            )
        else:
            url = (
                url.replace("github.com", "codeload.github.com")
                + "/zip/"
                + spec["revision"]
            )
        subprocess.run(["curl", "-fLsS", url, "-o", str(path)], check=True)
    archive = zipfile.ZipFile(path)
    if spec.get("revision"):
        if archive.comment.decode() != spec["revision"]:
            raise ValueError("Historical commit changed")
    elif hashlib.sha256(path.read_bytes()).hexdigest() != spec["sha256"]:
        raise ValueError(f"Review changed archive {path} and update sources.json")
    return archive


def rows(archive, filename):
    name = next(n for n in archive.namelist() if n.endswith(filename))
    return csv.DictReader(io.TextIOWrapper(archive.open(name), encoding="utf-8-sig"))


class Bookmarks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.items = []
        self.href = None

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.href = dict(attrs).get("href")
            self.title = ""

    def handle_data(self, data):
        if self.href:
            self.title += data

    def handle_endtag(self, tag):
        if tag == "a" and self.href:
            self.items.append({"url": self.href, "title": self.title})
            self.href = None


def supplied(path):
    text = path.read_text(encoding="utf-8-sig")
    ext = path.suffix.lower()
    if ext in (".json", ".jsonl"):
        if ext == ".jsonl":
            return [json.loads(line) for line in text.splitlines() if line.strip()]
        data = json.loads(text)
        if isinstance(data, dict):
            for keyname in ("questions", "problems", "bookmarks", "links", "items"):
                if isinstance(data.get(keyname), list):
                    return data[keyname]
            return [data]
        return data if isinstance(data, list) else [data]
    if ext in (".csv", ".tsv"):
        return list(
            csv.DictReader(io.StringIO(text), delimiter="\t" if ext == ".tsv" else ",")
        )
    if ext in (".html", ".htm"):
        parser = Bookmarks()
        parser.feed(text)
        return parser.items
    if ext not in (".md", ".txt", ".markdown"):
        raise ValueError("Expected JSON, CSV, bookmarks HTML, Markdown or text")
    result = []
    for line in text.splitlines():
        if line.strip().startswith(("#", "<!--")) or not line.strip():
            continue
        match = re.search(r"\[([^\]]+)\]\(([^)]+)\)", line)
        if match:
            result.append({"title": match[1], "url": match[2]})
        elif line.strip("| ").lower().startswith(("title|", "title |", "---")):
            continue
        elif "|" in line:
            result.append(
                dict(
                    zip(
                        (
                            "title",
                            "url",
                            "difficulty",
                            "topics",
                            "company",
                            "frequency",
                            "recency",
                        ),
                        map(str.strip, line.strip(" |").split("|")),
                    )
                )
            )
        else:
            urls = re.findall(r"https?://[^\s<>\"|]+", line)
            result.extend({"url": u.rstrip(".,)")} for u in urls or [line.strip("-* ")])
    return result


class Library:
    def __init__(self):
        self.catalog = {}
        self.practice_links = {}
        self.by_id = {}
        self.names = {}
        self.links = defaultdict(dict)
        self.report = Counter()
        self.issues = []
        self.tags = {}
        self.originals = defaultdict(set)
        self.private = []
        self.origins = defaultdict(set)

    def issue(self, src, row, message):
        self.report[message] += 1
        self.issues.append([src, row, message])

    def add(self, record, src, row, default=""):
        self.report["records"] += 1
        if isinstance(record, str):
            record = {"url": record}
        if isinstance(record, dict) and isinstance(record.get("question"), dict):
            record = {**record, **record["question"]}
            record.pop("question", None)
        if not isinstance(record, dict):
            self.issue(src, row, "invalid record")
            return
        fields = {
            key(k): str(v).strip() if not isinstance(v, list) else "|".join(map(str, v))
            for k, v in record.items()
            if k and v is not None
        }

        def get(*names):
            return next((fields[k] for k in names if fields.get(k)), "")

        raw = get(
            "tufplusurl",
            "tufurl",
            "tuflink",
            "takeuforward",
            "tuf",
            "url",
            "link",
            "leetcodeurl",
            "gfgurl",
            "problemurl",
            "practiceurl",
            "leetcode",
            "problemlink",
            "questionlink",
            "leetcodequestionlink",
            "href",
            "problemlinkurl",
            "questionurl",
            "practice",
            "resourceurl",
        )
        try:
            p = urlparse(raw)
            if (
                p.scheme not in ("http", "https")
                or not p.hostname
                or "." not in p.hostname
                or p.username
                or p.password
                or re.search(r'[\s\\<>"]', raw)
                or p.port == 0
            ):
                raise ValueError()
        except ValueError:
            self.issue(src, row, "invalid URL")
            return
        slug = unquote(p.path).strip("/").split("/")[-1]
        lc = p.hostname in ("leetcode.com", "www.leetcode.com")
        if lc:
            match = re.match(r"^/problems/([a-z0-9-]+)(?:/|$)", p.path)
            if not match:
                self.issue(src, row, "invalid LeetCode slug")
                return
            slug = RENAMED.get(match[1], match[1])
        uid = slug if lc else raw.rstrip("/")
        if lc and uid == "swap-salary":
            uid = "swap-sex-of-employees"
        if not lc:
            if p.hostname in (
                "takeuforward.org",
                "www.takeuforward.org",
                "takeuforward.com",
                "www.takeuforward.com",
            ):
                from urllib.parse import parse_qsl, urlencode

                pairs = [
                    (k, v)
                    for k, v in parse_qsl(p.query, keep_blank_values=True)
                    if not k.lower().startswith(("utm_", "fbclid", "gclid"))
                ]
                if any(
                    k.casefold()
                    in {
                        "token",
                        "session",
                        "authorization",
                        "auth",
                        "cookie",
                        "password",
                        "access_token",
                        "signature",
                        "apikey",
                        "key",
                        "auth_token",
                    }
                    for k, v in pairs
                ):
                    self.issue(src, row, "private credential in URL")
                    return
                uid = p._replace(query=urlencode(pairs)).geturl().rstrip("/")
            uid = self.practice_links.get(uid, uid)
        old = self.catalog.get(uid)
        title = (
            get(
                "title",
                "problemname",
                "name",
                "question",
                "problem",
                "questiontitle",
                "problemtitle",
            )
            or (old and old["title"])
            or slug.replace("-", " ").title()
        )
        if not lc and title.startswith(("https://", "http://")):
            title = slug.replace("-", " ").title()
        if not title or title.lower() in ("null", "nan", "none"):
            self.issue(src, row, "missing title")
            return
        difficulty = get("difficulty", "level").title()
        if difficulty not in LEVELS:
            if difficulty or not old:
                self.issue(src, row, "invalid or missing difficulty")
            difficulty = "Unknown"
        number = (
            get("id", "frontendid")
            if src == "metadata"
            else (
                get("id", "problemid", "frontendid")
                if src in SOURCES
                else get("leetcodeid")
                if lc
                else ""
            )
        )
        if number and number in self.by_id and self.by_id[number] != uid:
            self.issue(src, row, "duplicate ID")
            return
        tags = []
        for tag in re.split(
            r"[,|;]", get("topics", "tags", "topic", "topictags", "tagslist")
        ):
            tag = " ".join(tag.split())
            if not tag:
                continue
            if (
                not key(tag)
                or re.search("[<>]", tag)
                or len(tag) > 70
                or tag.lower() in ("null", "nan", "none")
            ):
                self.issue(src, row, "invalid tag")
                continue
            tags.append(self.tags.setdefault(key(tag), tag))
        company = get("company", "companyname", "companies") or default
        if src in ("companies", "history") and not key(company):
            self.issue(src, row, "missing company")
            return
        window = (
            get("recency", "recencywindow", "window", "period", "timeperiod")
            .lower()
            .replace(" ", "")
            .removesuffix("days")
            .removesuffix("d")
        )
        window = {
            "3months": "3m",
            "3month": "3m",
            "6months": "6m",
            "6month": "6m",
            "alltime": "",
        }.get(window, window)
        if window not in ("", "30", "60", "90", "6m", "3m"):
            self.issue(src, row, "invalid window")
            window = None
        freq = get("frequency", "freq", "frequencyscore")
        try:
            score = float(freq.rstrip("%")) if freq else None
            occurrences = int(get("numoccur") or 0) or None
            if occurrences and occurrences < 0:
                raise ValueError()
            if score is not None and (
                not math.isfinite(score)
                or score < 0
                or (freq.endswith("%") and score > 100)
            ):
                raise ValueError()
        except ValueError:
            self.issue(src, row, "invalid frequency")
            score = occurrences = None
        if old and number and old["id"] and number != old["id"]:
            self.issue(src, row, "conflicting ID")
            return
        if old:
            self.report["merged question rows"] += 1
            if (
                key(title) != key(old["title"])
                or difficulty not in (old["difficulty"], "Unknown")
                or (number and old["id"] and number != old["id"])
            ):
                self.issue(src, row, "metadata conflict")
            if old["difficulty"] == "Unknown":
                old["difficulty"] = difficulty
            old["id"] = old["id"] or number
            if src != "history":
                old["topics"] = list(dict.fromkeys(old["topics"] + tags))
        else:
            self.catalog[uid] = {
                "uid": uid,
                "id": number,
                "title": title,
                "difficulty": difficulty,
                "topics": list(dict.fromkeys(tags)),
                "url": f"https://leetcode.com/problems/{slug}/" if lc else raw,
                "paid": get("ispaidonly") == "True",
            }
        if number:
            self.by_id[number] = uid
        self.originals[uid].add(raw)
        self.origins[uid].add(src)
        for label in re.split("[|;]", company):
            if not key(label) or key(label) in ("null", "nan", "none", "unknown"):
                continue
            name = ALIASES.get(key(label), label.strip())
            if src not in SOURCES:
                from employers import canonical

                name = canonical(name)
                if not name:
                    self.issue(src, row, "invalid company label")
                    continue
            code = key(name)
            self.names.setdefault(code, name)
            if self.names[code] != name:
                self.issue(src, row, "company spelling normalized")
            edge = self.links[code].setdefault(uid, {"scores": {}, "sources": []})
            if edge["sources"]:
                self.report["merged associations"] += 1
            if src not in edge["sources"]:
                edge["sources"].append(src)
            if (
                src not in SOURCES
                and window is not None
                and (window or score is not None)
            ):
                private_scores = edge.setdefault("imports", {}).setdefault(src, {})
                if window in private_scores and score != private_scores[window]:
                    self.issue(src, row, "conflicting import score")
                else:
                    private_scores[window] = score
            elif window is not None and (window or score is not None):
                if window in edge["scores"] and edge["scores"][window] != score:
                    self.issue(src, row, "conflicting frequency")
                else:
                    edge["scores"][window] = score
            if src == "history" and occurrences and occurrences > 0:
                edge["count"] = max(edge.get("count", 0), occurrences)

    def build(self):
        # Validate the whole snapshot before publishing the generated files.
        with tempfile.TemporaryDirectory(dir=CACHE) as temp:
            stage = Path(temp) / "data"
            self.emit(stage)
            validate(stage)
            destination = CACHE / "local-data" if self.private else OUT
            # Replace individual files only after validation succeeds. Directory
            # renames can fail on Windows while the development server is watching.
            destination.mkdir(parents=True, exist_ok=True)
            for part in stage.rglob("*.json"):
                target = destination / part.relative_to(stage)
                target.parent.mkdir(parents=True, exist_ok=True)
                if target.exists() and target.read_bytes() == part.read_bytes():
                    continue
                # A watcher may hold a transient read handle on Windows.
                try:
                    part.replace(target)
                except PermissionError:
                    # Windows watchers can permit writes while denying rename.
                    previous = target.read_bytes() if target.is_file() else None
                    try:
                        shutil.copyfile(part, target)
                    except OSError:
                        if previous is not None and target.read_bytes() != previous:
                            target.write_bytes(previous)
                        raise
            for stale in (destination / "c").glob("*.json"):
                if stale.stem not in self.names:
                    stale.unlink()
            if not self.private and (CACHE / "local-data").exists():
                shutil.rmtree(CACHE / "local-data")

    def emit(self, stage):
        ids = sorted(
            self.catalog,
            key=lambda i: (
                int(self.catalog[i]["id"])
                if self.catalog[i]["id"].isdigit()
                else 10**8,
                i,
            ),
        )
        index = {uid: i for i, uid in enumerate(ids)}
        questions = [self.catalog[i] for i in ids]
        inverse = [[] for _ in ids]
        companies = []
        for code in sorted(self.names, key=lambda c: self.names[c].lower()):
            edges = self.links[code]
            counts = Counter(self.catalog[i]["difficulty"] for i in edges)
            detail = []
            for uid, edge in edges.items():
                inverse[index[uid]].append(len(companies))
                if "practice" in edge and edge["practice"] == self.catalog[uid]["url"]:
                    raise ValueError("Redundant platform link")
                if any("Campus" in r["stage"] for r in edge.get("reports", [])):
                    edge["campus"] = True
                if any(
                    re.search("New grad|Entry level", r["stage"])
                    for r in edge.get("reports", [])
                ):
                    edge["grad"] = True
                if edge.get("reports") or edge.get("report"):
                    evidence = dict(edge, employer=code)
                    questions[index[uid]].setdefault("evidence", []).append(evidence)
                detail.append(dict(q=index[uid], **edge))
            if sum(counts.values()) != len(detail) or len(
                {r["q"] for r in detail}
            ) != len(detail):
                raise ValueError(code)
            companies.append(
                {
                    "code": code,
                    "name": self.names[code],
                    "total": len(edges),
                    "internships": any(e.get("intern") for e in edges.values()),
                    "hasOA": any(e.get("oa") for e in edges.values()),
                    "dated": sum(bool(e.get("latest")) for e in edges.values()),
                    "grad": any(e.get("grad") for e in edges.values()),
                    "campus": any(e.get("campus") for e in edges.values()),
                    "logo": (PUBLIC / "logos" / (code + ".svg")).exists(),
                    "levels": [counts[d] for d in LEVELS],
                    "sources": sorted({s for e in edges.values() for s in e["sources"]}),
                }
            )
            write(stage / "c" / (code + ".json"), detail)
        total = sum(map(len, inverse))
        if len(index) != len(questions) or sum(c["total"] for c in companies) != total:
            raise ValueError("Inconsistent totals")
        for question in questions:
            if not question["id"] and question["url"].startswith(
                "https://leetcode.com/problems/"
            ):
                self.issue("output", question["uid"], "missing problem ID")
            if not question["topics"]:
                self.issue("output", question["uid"], "no topic tags")
        for code in self.names:
            if key(self.names[code]) != code:
                raise ValueError("Inconsistent company key " + code)
        stats = {
            "companies": len(companies),
            "questions": len(questions),
            "associations": total,
            "tagged": sum(bool(c) for c in inverse),
        }
        for q in questions:
            q["origins"] = sorted(self.origins[q["uid"]])
        write(stage / "questions.json", questions)
        write(stage / "associations.json", inverse)
        write(
            stage / "index.json",
            {
                "companies": companies,
                "total": len(ids),
                "sources": {
                    k: v["date"]
                    for k, v in SOURCES.items()
                    if k not in ("practice", "assessment")
                }
                | dict(self.private),
            },
        )
        reports = CACHE / "private-reports" if self.private else ROOT / "reports"
        write(
            reports / "ingest.json",
            {"stats": stats, "counts": self.report, "issues": self.issues},
            True,
        )
        write(
            reports / "provenance.json", {u: sorted(s) for u, s in self.origins.items()}
        )
        write(
            reports / "links.json",
            {
                u: sorted(links)
                for u, links in self.originals.items()
                if links != {self.catalog[u]["url"]}
            },
        )
        print(stats, self.report)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--import-file", action="append", type=Path, default=[])
    parser.add_argument("--company", default="")
    parser.add_argument("--date", type=date.fromisoformat)
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True)
    library = Library()
    for i, r in enumerate(rows(source("metadata"), "leetcode_dataset/problems.csv"), 2):
        library.add(
            dict(
                **r,
                link="https://leetcode.com/problems/" + r["title_slug"] + "/",
                id=PUBLIC_IDS.get(r["title_slug"], ""),
            ),
            "metadata",
            i,
        )
    for i, r in enumerate(rows(source("companies"), "companywise.csv"), 2):
        library.add(r, "companies", i)
    for i, r in enumerate(
        rows(source("history"), "data/leetcode_problems_and_companies.csv"), 2
    ):
        if not r["num_occur"].isdigit():
            library.issue("history", i, "misaligned company and occurrence")
            continue
        library.add(r, "history", i)
    from expand import expand

    expand(library, source, RENAMED)
    if args.import_file:
        for uid, q in library.catalog.items():
            for link in [q, *q.get("versions", [])]:
                library.practice_links[link["url"].rstrip("/")] = uid
    for path in args.import_file:
        if path.resolve().is_relative_to(PUBLIC):
            parser.error("Keep local imports outside public/")
        if path.name in SOURCES or path.name in dict(library.private):
            parser.error("Each file needs a distinct non-reserved filename")
        library.private.append((path.name, str(args.date or "Undated")))
        for i, r in enumerate(supplied(path), 1):
            library.add(r, path.name, i, args.company)
    library.build()


if __name__ == "__main__":
    main()
