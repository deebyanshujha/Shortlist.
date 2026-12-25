"""Cross-check the exact partitions served to the browser."""

import argparse
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse


def validate(folder):
    def read(filename):
        return json.loads((folder / (filename + ".json")).read_text(encoding="utf8"))

    db = read("index")
    companies = db["companies"]
    catalog = read("questions")
    inverse = read("associations")
    assert len(catalog) == len(inverse) == db["total"]
    for field in ("uid", "url"):
        assert len({q[field] for q in catalog}) == len(catalog), field
    practice = [
        v["url"].rstrip("/") for q in catalog for v in [q, *q.get("versions", [])]
    ]
    assert len(practice) == len(set(practice)), "duplicate variant URL"
    ids = [q["id"] for q in catalog if q["id"]]
    assert len(set(ids)) == len(ids)
    for q in catalog:
        url = urlparse(q["url"])
        assert url.scheme in ("http", "https") and url.hostname and "." in url.hostname
        for link in [q, *q.get("versions", [])]:
            url = urlparse(link["url"])
            assert (
                not re.search(r'[\\<>\s"]', link["url"])
                and not url.username
                and not url.password
            )
            assert (
                url.hostname and "." in url.hostname and url.scheme in ("http", "https")
            )
            patterns = {
                "leetcode.com": r"/problems/[a-z0-9-]+/?",
                "www.naukri.com": r"/code360/problems/[A-Za-z0-9][a-zA-Z0-9_-]*_[0-9]+",
                "www.geeksforgeeks.org": r"/problems/[a-z0-9-]+/1",
                "www.hackerrank.com": r"/challenges/[a-zA-Z0-9_-]+/problem",
                "www.interviewbit.com": r"/problems/[-a-zA-Z0-9_]+/",
            }
            if url.hostname in patterns:
                assert re.fullmatch(patterns[url.hostname], url.path), link["url"]
        assert q["title"].strip() and q["difficulty"] in (
            "Easy",
            "Medium",
            "Hard",
            "Unknown",
        )
        assert len(set(q["topics"])) == len(q["topics"])
        assert all(t.strip() and not re.search(r"[<>]", t) for t in q["topics"])
    expected = [[] for q in catalog]
    assert len({c["code"] for c in companies}) == len(companies)
    for i, c in enumerate(companies):
        rows = read("c/" + c["code"])
        assert len(rows) == c["total"] == len({r["q"] for r in rows})
        levels = Counter()
        for r in rows:
            assert 0 <= r["q"] < len(catalog)
            assert r["sources"] and set(r["sources"]) <= db["sources"].keys()
            assert set(r["scores"]) <= {"", "30", "60", "90", "3m", "6m"}
            assert all(v is None or v >= 0 for v in r["scores"].values())
            assert len(set(r["sources"])) == len(r["sources"])
            if "prior" in r:
                assert "companies" in r["sources"] and r["prior"] is not None
            if r["scores"]:
                assert "snapshot" in r["sources"]
            if "count" in r:
                assert "history" in r["sources"] and r["count"] > 0
            if "practice" in r:
                assert r["practice"] in {
                    v["url"] for v in catalog[r["q"]].get("versions", [])
                }
            if r.get("intern") or r.get("oa"):
                assert "experiences" in r["sources"] or "campus" in r["sources"]
            expected[r["q"]].append(i)
            levels[catalog[r["q"]]["difficulty"]] += 1
        assert c["levels"] == [levels[d] for d in ("Easy", "Medium", "Hard")]
    assert inverse == expected
    print(
        f"{len(catalog)} questions, {len(companies)} companies, {sum(map(len, inverse))} associations verified."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path, nargs="?", default=Path("public/data"))
    validate(parser.parse_args().directory)
