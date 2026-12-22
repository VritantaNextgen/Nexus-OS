"""Refresh data/papers.json from the arXiv API (run daily by .github/workflows/refresh-papers.yml).

Keeps the newest 6 papers per domain. Each paper gets a one-line plain-English gist written by Claude
when ANTHROPIC_API_KEY is set; otherwise the gist stays empty (the page shows title, authors and date).
If a domain's fetch fails, its previous papers are kept. Respects arXiv's API terms (one call every 3+ s).
"""
import datetime
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "data", "papers.json")
PER_DOMAIN = 6
QUERIES = {
    "prog": "cat:cs.PL",
    "dsa": "cat:cs.DS",
    "db": "cat:cs.DB",
    "os": "cat:cs.OS OR cat:cs.DC",
    "net": "cat:cs.NI OR cat:cs.AR",
    "sec": "cat:cs.CR",
    "swe": "cat:cs.SE",
    "auto": "cat:cs.SE AND (abs:automation OR abs:spreadsheet OR abs:workflow OR abs:scripting)",
}
NS = {"a": "http://www.w3.org/2005/Atom", "arxiv": "http://arxiv.org/schemas/atom"}
UA = "nexus-cs-research-shelf/1.0 (+https://github.com/VritantaNextgen/Nexus-OS)"


def parse_feed(xml_text, domain):
    """Parse an arXiv Atom feed into paper dicts (gist left empty)."""
    root = ET.fromstring(xml_text)
    out = []
    for e in root.findall("a:entry", NS):
        raw_id = (e.findtext("a:id", default="", namespaces=NS) or "").strip()
        m = re.search(r"abs/([^v\s]+)(v\d+)?$", raw_id)
        if not m:
            continue
        comment = (e.findtext("arxiv:comment", default="", namespaces=NS) or "").lower()
        if "withdrawn" in comment:
            continue
        pid = m.group(1)
        title = re.sub(r"\s+", " ", e.findtext("a:title", default="", namespaces=NS)).strip()
        names = [re.sub(r"\s+", " ", a.findtext("a:name", default="", namespaces=NS)).strip() for a in e.findall("a:author", NS)]
        authors = ", ".join(names[:3]) + (" et al." if len(names) > 3 else "")
        pc = e.find("arxiv:primary_category", NS)
        out.append({
            "id": pid, "d": domain, "cat": pc.get("term") if pc is not None else "",
            "title": title, "authors": authors,
            "date": (e.findtext("a:published", default="", namespaces=NS) or "")[:10],
            "url": f"https://arxiv.org/abs/{pid}", "gist": "",
            "_abstract": re.sub(r"\s+", " ", e.findtext("a:summary", default="", namespaces=NS)).strip(),
        })
    return out


def merge(old, fresh_by_domain):
    """New papers first, previous ones fill gaps; keep earlier gists; at most PER_DOMAIN per domain."""
    prev = {p["id"]: p for p in old}
    result = []
    for d in QUERIES:
        fresh = fresh_by_domain.get(d)
        pool = (fresh if fresh is not None else []) + [p for p in old if p["d"] == d]
        seen, picked = set(), []
        for p in sorted(pool, key=lambda x: x["date"], reverse=True):
            if p["id"] in seen:
                continue
            seen.add(p["id"])
            if not p.get("gist") and p["id"] in prev:
                p["gist"] = prev[p["id"]].get("gist", "")
            picked.append(p)
            if len(picked) == PER_DOMAIN:
                break
        result.extend(picked)
    return result


def gist_for(p, key):
    prompt = ("Write ONE plain-English sentence of at most 28 words saying what this paper does and why a working "
              "software engineer might care. Use your own words; do not copy phrases from the abstract. No preamble.\n\n"
              f"Title: {p['title']}\nAbstract: {p['_abstract'][:2500]}")
    body = json.dumps({"model": os.environ.get("GIST_MODEL", "claude-haiku-5-5"), "max_tokens": 120,
                       "messages": [{"role": "user", "content": prompt}]}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, method="POST",
                                 headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    text = " ".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text").strip()
    words = text.split()
    return " ".join(words[:30]) if words else ""


def main():
    old = []
    if os.path.exists(OUT):
        data = json.load(open(OUT, encoding="utf-8"))
        old = data["papers"] if isinstance(data, dict) else data
    fresh = {}
    for i, (d, q) in enumerate(QUERIES.items()):
        if i:
            time.sleep(3.5)
        url = "https://export.arxiv.org/api/query?" + urllib.parse.urlencode(
            {"search_query": q, "sortBy": "submittedDate", "sortOrder": "descending", "max_results": 15})
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                fresh[d] = parse_feed(r.read().decode("utf-8"), d)
            print(f"{d}: {len(fresh[d])} fetched")
        except Exception as e:  # keep the old ones for this domain
            print(f"{d}: fetch failed ({e}); keeping previous papers", file=sys.stderr)
    papers = merge(old, fresh)
    key = os.environ.get("ANTHROPIC_API_KEY", "")
    for p in papers:
        if key and not p.get("gist") and p.get("_abstract"):
            try:
                p["gist"] = gist_for(p, key)
            except Exception as e:
                print(f"gist failed for {p['id']}: {e}", file=sys.stderr)
        p.pop("_abstract", None)
    if not papers:
        print("nothing fetched and nothing to keep; leaving the file alone", file=sys.stderr)
        return 1
    today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=5, minutes=30))).date().isoformat()
    json.dump({"updated": today, "source": "arXiv API", "papers": papers}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"wrote {len(papers)} papers")
    return 0


if __name__ == "__main__":
    sys.exit(main())
