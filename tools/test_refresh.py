"""Offline unit tests for tools/refresh_papers.py (feed parsing and merge rules)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import refresh_papers as rp  # noqa: E402

FEED = """<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">
 <entry><id>http://arxiv.org/abs/2612.00001v2</id><published>2026-12-02T10:00:00Z</published>
  <title>A  Fast
   Scheduler</title><summary>We build a scheduler.</summary>
  <author><name>A One</name></author><author><name>B Two</name></author><author><name>C Three</name></author><author><name>D Four</name></author>
  <arxiv:primary_category term="cs.OS"/></entry>
 <entry><id>http://arxiv.org/abs/2612.00002v1</id><published>2026-12-01T10:00:00Z</published>
  <title>Withdrawn thing</title><summary>x</summary><arxiv:comment>This paper has been withdrawn</arxiv:comment>
  <author><name>Z</name></author><arxiv:primary_category term="cs.OS"/></entry>
</feed>"""

ok = True


def check(name, cond):
    global ok
    print(("PASS " if cond else "FAIL ") + name)
    ok &= bool(cond)


ps = rp.parse_feed(FEED, "os")
check("parses one entry and skips the withdrawn one", len(ps) == 1)
p = ps[0]
check("strips version from id", p["id"] == "2612.00001" and p["url"] == "https://arxiv.org/abs/2612.00001")
check("collapses title whitespace", p["title"] == "A Fast Scheduler")
check("three authors then et al.", p["authors"] == "A One, B Two, C Three et al.")
check("date and category", p["date"] == "2026-12-02" and p["cat"] == "cs.OS")

old = [{"id": f"old{i}", "d": "os", "date": f"2026-11-0{i}", "gist": f"g{i}", "title": "t", "authors": "a", "cat": "cs.OS", "url": "u"} for i in range(1, 8)]
old.append({"id": "2612.00001", "d": "os", "date": "2026-12-02", "gist": "kept gist", "title": "t", "authors": "a", "cat": "cs.OS", "url": "u"})
merged = rp.merge(old, {"os": ps})
os_ = [x for x in merged if x["d"] == "os"]
check("at most 6 per domain", len(os_) == 6)
check("newest first", os_[0]["id"] == "2612.00001")
check("keeps an earlier gist for the same paper", os_[0]["gist"] == "kept gist")
check("no duplicates", len({x["id"] for x in merged}) == len(merged))
kept = rp.merge(old, {})
check("failed fetch keeps previous papers", len([x for x in kept if x["d"] == "os"]) == 6)
sys.exit(0 if ok else 1)
