"""Adapters for licensed public practice indexes. Store links and factual fields only."""

import collections
import csv
import json
import re
from pathlib import Path
from urllib.parse import urlparse

from employers import EXISTING, TOPICS, canonical, github_label, key

PLATFORMS = {
    "geeksforgeeks": "GeeksforGeeks",
    "code360": "Code360",
    "ib": "InterviewBit",
    "hr": "HackerRank",
}
TAG_ALIASES = {
    "arrays":"Array","strings":"String","hash":"Hash Table","trees":"Tree",
    "binary trees":"Binary Tree","binary search trees":"Binary Search Tree",
    "tries":"Trie","mathematics":"Math","bit magic":"Bit Manipulation",
    "matrices (2d arrays)":"Matrix","depth-first search":"Depth-First Search",
    "breadth-first search":"Breadth-First Search","heap":"Heap (Priority Queue)",
    "stacks & queues":"Stack|Queue","tree traversal":"Tree Traversal",
    "linked lists":"Linked List","graphs":"Graph","two pointers":"Two Pointers",
}
# Never use a cross-platform title alone as evidence for a company link.
BAD_LABELS = {
    "Amazon Microsoft","Infosys tcl","Google, Microsoft", "ABC",
    "FAANG", "unknown", "Amazon Kindle", "Microsoft,Google", "Ignite Intern",
    "TCS iON", "AWS Educate", "AmazonWOW", "AmazonWOW Internship",
}
SLUG = re.compile(r"^https://leetcode\.com/problems/([a-z0-9-]+)/?$")
BUCKETS = {"all.csv":"", "thirty-days.csv":"30","three-months.csv":"3m","six-months.csv":"6m"}


def member(archive, path):
    return archive.read(archive.namelist()[0]+path)


def lines(archive, path):
    return member(archive, path).decode("utf-8-sig").splitlines()


def clean_text(text):
    return " ".join(text.replace("\u200b","").replace("\ufeff","").split()).strip()


def topics(db,tags):
    result=[]
    for t in tags:
        for tag in TAG_ALIASES.get(t.lower(),t).split("|"):
            tag=clean_text(tag)
            if key(tag) and len(tag)<=70 and not re.search("[<>]",tag):
                result.append(db.tags.setdefault(key(tag),tag))
    return list(dict.fromkeys(result))


def attach(db,uid,name,src,**details):
    name=canonical(name)
    if not name or not key(name) or uid not in db.catalog:
        return
    code=key(name)
    db.names.setdefault(code,name)
    edge=db.links[code].setdefault(uid,dict(scores={},sources=[]))
    if src in edge["sources"]:
        db.report["duplicate V2 evidence"]+=1
    else:
        edge["sources"].append(src)
    if details.get("practice") and details["practice"]!=db.catalog[uid]["url"]:
        edge["practice"]=details["practice"]
    if details.get("intern"):
        edge["intern"]=True
    if details.get("score") is not None:
        window=details.get("window","")
        if window in edge["scores"] and edge["scores"][window]!=details['score']:
            db.issue(src,uid,"different scores in same list")
            edge["scores"][window]=None
        else:
            edge["scores"][window]=details["score"]
    db.origins[uid].add(src)


def company_lists(db,source,renamed):
    # Scores belong to a single publication and one period. Retain V1
    # frequencies in their own field even when the new snapshot also covers it.
    for edges in db.links.values():
        for edge in edges.values():
            if "" in edge["scores"]:
                edge["prior"]=edge["scores"].pop("")
    archive=source("snapshot")
    for file in archive.namelist():
        folder,filename=file.split("/")[-2:]
        if filename not in BUCKETS or not folder:
            continue
        name=github_label(folder)
        window=BUCKETS[filename]
        for line,row in enumerate(csv.DictReader(archive.read(file).decode("utf-8-sig").splitlines()),2):
            match=SLUG.fullmatch(row["URL"])
            uid=match and renamed.get(match[1],match[1])
            if (not uid or db.by_id.get(row["ID"])!=uid or
                key(row["Title"])!=key(db.catalog[uid]["title"])):
                db.issue("snapshot",folder+"/"+filename+"#"+str(line),"ID, title or slug mismatch")
                continue
            value=row["Frequency %"]
            if not re.fullmatch(r"\d+(?:\.\d+)?%",value) or float(value[:-1])>100:
                db.issue("snapshot",line,"bad score")
                continue
            attach(db,uid,name,"snapshot",window=window,score=float(value[:-1]))
    archive=source("legacy")
    records=csv.DictReader(archive.read(archive.namelist()[0]).decode('utf-8-sig').splitlines())
    for i,row in enumerate(records,2):
        m=SLUG.fullmatch(row["url"])
        uid=m and renamed.get(m[1],m[1])
        if not uid or uid not in db.catalog or key(row["title"])!=key(db.catalog[uid]["title"]):
            db.issue("legacy",i,"historical title or slug mismatch")
            continue
        for company in row["companies"].split(","):
            if company.strip():
                attach(db,uid,company,"legacy")
    archive=source("practice")
    for f in archive.namelist():
        if not f.endswith("/sheet.csv"):
            continue
        company=f.split("/")[-2]
        for row in csv.DictReader(archive.read(f).decode("utf-8-sig").splitlines()):
            match=SLUG.fullmatch(row["Link"])
            uid=match and renamed.get(match[1],match[1])
            if uid in db.catalog and key(row["Title"])==key(db.catalog[uid]["title"]):
                attach(db,uid,company,"practice")
            else:
                db.issue("practice",row["Title"],"unverified sheet row")


def assessments(db,archive):
    for f in archive.namelist():
        if not re.search(r"/companies/[^/]+/README\.md$",f):
            continue
        company=f.split("/")[-2].replace("_"," ")
        for block in re.split(r"(?m)^#{2,4} ",archive.read(f).decode('utf8')):
            track=next((l for l in block.splitlines() if re.search("College/Drive:|Drive/Role:",l)),"")
            # Only an explicitly labelled practice equivalent and only when the
            # referenced public number and URL name the same exercise.
            for line in block.splitlines():
                if "leetcode.com/problems/" not in line:
                    continue
                m=re.search(r"LeetCode (?:Equivalent|Reference):\*\* \[(\d+)\. [^]]+\]\(https://leetcode.com/problems/([a-z0-9-]+)/?\)",line)
                if not track or not m or db.by_id.get(m[1])!=m[2]:
                    db.issue("assessment",company,"unverified reference")
                    continue
                attach(db,m[2],company,"assessment",intern=bool(re.search(r"\bintern(?:ship)?\b",track,re.I)))


class Crosswalk:
    """Use the publisher's reviewed matches. A version retains its own company tags."""

    def __init__(self,db,archive):
        self.db=db
        self.archive=archive
        self.mapping=json.loads(member(archive,"data/normalized/identities.json"))["assignments"]
        self.seen={}
        counts=collections.Counter(g for item,g in self.mapping.items() if item.startswith('leetcode:'))
        self.ambiguous={g for g,count in counts.items() if count>1}
        self.by_url={q['url']:q for q in db.catalog.values()}

    def version(self,platform,r):
        number=r["id"]
        url=r["url"].rstrip("/")
        if platform=="leetcode":
            match=SLUG.fullmatch(url)
            if number=="627" and match and match[1]=="swap-salary" and self.db.by_id.get(number)=='swap-sex-of-employees':
                self.db.catalog[self.db.by_id[number]]['url']=r['url'].rstrip('/')+'/'
                self.seen[self.mapping['leetcode:'+number]]=self.db.catalog[self.db.by_id[number]]
                self.db.origins[self.db.by_id[number]].add('cross')
                return
            if not match or (number in self.db.by_id and self.db.by_id[number]!=match[1]):
                self.db.issue("cross",number,"catalog alias or ID conflict")
                return
            uid=match[1]
            url+="/"
        else:
            uid=platform+":"+number
            if url.endswith("/_893049"):
                self.db.issue("cross",uid,"Code360 missing practice slug")
                return
        group=self.mapping[platform+":"+number]
        label=clean_text(r["title"])
        if not label or not url.startswith("https://"):
            self.db.issue("cross",uid,"invalid practice item")
            return
        raw_tags=r.get("topics") or []
        companies=[]
        if platform=="code360":
            # This catalog interleaves skill tags and employer labels.
            for tag in raw_tags:
                if tag not in TOPICS and tag not in BAD_LABELS and "," not in tag.replace(", Inc.","").replace(", LLC",""):
                    companies.append(tag)
            raw_tags=[tag for tag in raw_tags if tag in TOPICS]
        question=self.by_url.get(url) or (None if group in self.ambiguous else self.seen.get(group))
        if not question:
            if uid in self.db.catalog:
                raise ValueError("conflicting ID "+uid)
            question=dict(uid=uid,title=label,url=url,id=number if platform=="leetcode" else "",
                difficulty="Easy" if r["difficulty"]=="Basic" else r["difficulty"],
                topics=topics(self.db,raw_tags),paid=bool(r["isPremium"]))
            if platform=="leetcode":
                self.db.by_id[number]=uid
            self.db.catalog[uid]=question
            self.by_url[url]=question
        if platform=="leetcode" and question["uid"]!=uid:
            raise ValueError("Refusing to replace existing progress ID "+uid)
        self.seen[group]=question
        qid=question["uid"]
        if question['url']!=url:
            question.setdefault("versions",[]).append(dict(url=url,title=label))
            self.db.report["merged platform variants"]+=1
        self.db.origins[qid].add("cross")
        self.db.originals[qid].add(url)
        for company in companies:
            attach(self.db,qid,company,"cross",practice=url)

    def collect(self):
        for platform in ["leetcode","code360","geeksforgeeks"]:
            entries=json.loads(member(self.archive,"data/"+platform+"-data.json"))
            for item in entries:
                self.version(platform,item)


def link_catalog(db,src,platform,slug,title,topic="",difficulty="Unknown"):
    if not re.fullmatch(r"[a-zA-Z0-9_-]+",slug):
        db.issue(src,slug,"invalid practice slug")
        return
    title=clean_text(title) or slug.replace("-"," ").title()
    if platform=="ib":
        url="https://www.interviewbit.com/problems/"+slug+"/"
    else:
        url="https://www.hackerrank.com/challenges/"+slug+"/problem"
    uid=platform+":"+slug
    old=db.catalog.get(uid)
    if old:
        if old["difficulty"]=="Unknown":
            old["difficulty"]=difficulty
        db.report["merged practice URLs"]+=1
    else:
        db.catalog[uid]=dict(uid=uid,id="",title=title,url=url,difficulty=difficulty,paid=False,
                             topics=topics(db,[topic]) if topic else [])
    db.origins[uid].add(src)
    db.originals[uid].add(url)


def directories(db,source):
    ib=source("ib")
    topic=""
    for line in lines(ib,"README.md"):
        if line.startswith("## "):
            topic=line[3:].strip()
        for title,slug in re.findall(r"\[([^\]]+)\]\(https://www.interviewbit.com/problems/([\w-]+)/?\)",line):
            link_catalog(db,"ib","ib",slug,title,topic)
    ib2=source("ib2")
    for f in ib2.namelist():
        if not f.endswith(".py"):
            continue
        head=ib2.read(f)[:420].decode("utf8","ignore").splitlines()
        if not head:
            continue
        for slug in re.findall(r"interviewbit.com/problems/([\w-]+)",'\n'.join(head[:4])):
            topic=f.split("/")[-2].split("_",1)[-1].replace("_"," ")
            link_catalog(db,"ib2","ib",slug,head[0].strip("# "),topic)
    hr=source("hr")
    for track in json.loads(member(hr,"challenges.json"))["tracks"]:
        for group in track["chapters"]:
            for r in group["challenges"]:
                link_catalog(db,"hr","hr",r["name"],r["title"],group["title"])
    topic=""
    for line in lines(source("kit"),"README.md"):
        if line.startswith("### "):
            topic=line[4:].split("![")[0].strip()
        m=re.search(r"\[([^\]]+)\]\(https://www.hackerrank.com/challenges/([\w-]+)/problem\) \| (Easy|Medium|Hard)",line)
        if m:
            link_catalog(db,"kit","hr",m[2],m[1],topic,m[3])


def expand(db,source,renamed):
    db.names.update(EXISTING)
    Crosswalk(db,source("cross")).collect()
    company_lists(db,source,renamed)
    assessments(db,source("assessment"))
    directories(db,source)
    reports(db)
    group_practice(db)
    # A score can only be interpreted relative to its own source.
    for edges in db.links.values():
        for edge in edges.values():
            if edge.get("intern") and not any(s in edge["sources"] for s in ("assessment","campus")):
                raise ValueError("Missing internship reference")
    for q in db.catalog.values():
        if q["url"].startswith("https://www.naukri.com/code360/problems/code-merge-sort_5907"):
            q["title"]="Merge Sort (Linked List)"

    


def reports(db):
    # Individually reviewed public references. Keep evidence at the edge level,
    # including the specific platform link when a report supplies it.
    by_path={urlparse(v["url"]).path.split('/')[-2]:q['uid']
        for q in db.catalog.values() for v in [q,*q.get("versions",[])]
        if 'geeksforgeeks.org/problems/' in v['url']}
    for name,slug,oa,items in json.loads(Path(__file__).with_name("reports.json").read_text(encoding='utf8')):
        for item in items:
            uid=by_path.get(item,item)
            if uid not in db.catalog:
                db.issue("campus",item,"unmatched campus link")
                continue
            attach(db,uid,name,"campus",intern=not slug.startswith(("phonepe","zomato","pirimid")))
            edge=db.links[key(canonical(name))][uid]
            edge["report"]=slug
            if oa:
                edge['oa']=True

def group_practice(db):
    # Company evidence remains on the original question. The alternate links
    # are prep versions, never an extra company observation.
    attached=set().union(*(set(v) for v in db.links.values()))
    for line in Path(__file__).with_name("variants.txt").read_text().splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        alias,base=line.split()
        if alias==base or alias in db.by_id.values() or alias in attached:
            raise ValueError("Ambiguous alias "+alias)
        practice=db.catalog.pop(alias)
        primary=db.catalog[base]
        if practice.get("versions"):
            raise ValueError("Alias had additional links: "+alias)
        primary.setdefault("versions",[]).append(dict(url=practice["url"],title=practice["title"]))
        db.origins[base].update(db.origins.pop(alias))
        db.originals[base].update(db.originals.pop(alias))
        db.report["grouped practice versions"]+=1
