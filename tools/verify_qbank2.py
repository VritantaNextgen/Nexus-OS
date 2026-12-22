#!/usr/bin/env python3
"""Gate for the held-out sectional question bank data/qbank2/<island>.json (docs/TESTS_BRIEF.md section 1).

Usage:
  python3 tools/verify_qbank2.py                 # every data/qbank2/<island>.json present
  python3 tools/verify_qbank2.py prog os         # only these islands
  python3 tools/verify_qbank2.py prog --partial  # an island still being written (fewer than 100 items)
  python3 tools/verify_qbank2.py /tmp/x/prog.json   # a file elsewhere; the island is the file's base name
Options: --dir DIR (where <island>.json files live), --skip-code, --jobs N (parallel compiles, default 2).

Each file is a JSON array of exactly 100 items (with --partial: 1..100) and every check below must pass:
- Schema: exactly the keys of data/qbank/*.json items (id, domain, subtopic, bloom_level, type, code_snippet,
  code_lang, stem, options, correct_index, explanation, remediation_sim_id) plus an optional run {"stdout"}.
- ids <island>-s-001 ... <island>-s-100, unique across qbank2 and not used by the existing bank; domain is the
  island of the file; subtopic is a skill of that island in data/curriculum_graph.json; type, code_lang and
  remediation_sim_id (the island's sim) as in tools/verify_qbank.py.
- Coverage: every skill appears, and each skill's count is within max(2, 25%) of its share of the island's
  topics in data/guides/<island>.json (largest-remainder target printed in the summary).
- Bloom mix 20 recall / 30 application / 30 debugging / 20 architecture, each within +-3 (scaled to n).
- Answer positions: every position holds 15%..35% of the island's items; the correct option is the strictly
  longest option in at most 35% of items.
- Options: 4 non-empty strings, distinct after case and whitespace folding (signs and punctuation count),
  no "all/none of the above"; stem >= 15 chars; explanation >= 40 chars.
- Code: every snippet passes verify_qbank.check_code (gcc/g++/javac/ast/sqlite/bash -n/node --check); every
  code_trace item carries run.stdout; every run record is executed with verify_runs.run and must print exactly
  run.stdout; for code_trace items the correct option must state that output (same tokens, or the output's
  tokens in order inside the option) and no distractor may be the output.
- Near-duplicates: difflib ratio < 0.85 against all 2,000 data/qbank items and across qbank2, on stem+code for
  every pair and on the stem alone when one side has no code or both stems are long (>= 100 chars).
- Brand neutrality: the banned-name lists of verify_qbank, verify_guides, verify_interview, verify_guru and
  verify_snippets over stem, options, explanation and code.
With --partial and fewer than 100 items, the distribution checks (coverage, Bloom, positions, longest) are
reported as warnings; every per-item check still fails the gate.
"""
import argparse
import difflib
import glob
import json
import os
import re
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import verify_qbank as VQ  # noqa: E402
import verify_runs as VR  # noqa: E402

BRAND_LISTS = [VQ.BRANDS]
for mod, names in (("verify_guides", ["BRAND"]), ("verify_interview", ["EXTRA_BRAND"]),
                   ("verify_guru", ["MORE_BRAND"]), ("verify_snippets", ["BANNED_NAMES_CASE", "BANNED_NAMES_ANY"])):
    try:
        m = __import__(mod)
        BRAND_LISTS += [getattr(m, n) for n in names]
    except Exception as e:  # noqa: BLE001
        print(f"WARN could not import {mod} brand list ({e})")

N_ITEMS = 100
REQ = VQ.REQ
OPTIONAL = {"run"}
SIM = 0.85
LONG_STEM = 100


def norm(s):
    return VQ.norm(s)


def out_tokens(s):
    """Tokens of a printed output or an option that states it: separators, quotes and brackets dropped."""
    return re.findall(r"[^\s,|/;\[\]()'\"]+", s or "")


def states_output(option, stdout):
    want, got = out_tokens(VR.norm(stdout)), out_tokens(option)
    if not want:
        return not got or option.strip().lower() in ("(nothing)", "nothing", "no output", "an empty line")
    if got == want:
        return True
    it = iter(got)
    return all(any(t == g for g in it) for t in want)


def targets(n, counts):
    """Largest-remainder apportionment of n items over skills weighted by topic counts."""
    tot = sum(counts.values()) or 1
    raw = {k: n * v / tot for k, v in counts.items()}
    base = {k: int(r) for k, r in raw.items()}
    for k in sorted(raw, key=lambda k: raw[k] - base[k], reverse=True)[: n - sum(base.values())]:
        base[k] += 1
    return raw, base


def similar(a, b_matcher, la, lb):
    if la + lb == 0 or 2 * min(la, lb) / (la + lb) < SIM:
        return 0.0
    if b_matcher.quick_ratio() < SIM:
        return 0.0
    return b_matcher.ratio()


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("islands", nargs="*", help="island ids or paths to <island>.json files (default: all present)")
    ap.add_argument("--dir", default=os.path.join(ROOT, "data", "qbank2"))
    ap.add_argument("--partial", action="store_true", help="allow fewer than 100 items per island")
    ap.add_argument("--skip-code", action="store_true")
    ap.add_argument("--jobs", type=int, default=2)
    a = ap.parse_args()

    curr = VQ.CURR
    doms = [d["id"] for d in curr["domains"]]
    skills = {d: [n["id"] for n in curr["nodes"] if n["d"] == d] for d in doms}

    files = []
    if not a.islands:
        files = [(d, os.path.join(a.dir, d + ".json")) for d in doms if os.path.exists(os.path.join(a.dir, d + ".json"))]
        if not files:
            print(f"no qbank2 files in {a.dir}")
            print("FAIL")
            sys.exit(1)
    for x in a.islands:
        if x.endswith(".json"):
            files.append((os.path.splitext(os.path.basename(x))[0], x))
        else:
            files.append((x, os.path.join(a.dir, x + ".json")))

    errors, warns = [], []
    island_items = {}
    for d, f in files:
        if d not in doms:
            errors.append(f"{f}: {d!r} is not an island id ({', '.join(doms)})")
            continue
        try:
            data = json.load(open(f, encoding="utf-8"))
        except (OSError, ValueError) as e:
            errors.append(f"{f}: cannot read ({e})")
            continue
        if not isinstance(data, list):
            errors.append(f"{f}: top level must be a JSON array of question objects")
            continue
        island_items[d] = data

    bank = [q for g in sorted(glob.glob(os.path.join(ROOT, "data", "qbank", "*.json"))) for q in json.load(open(g, encoding="utf-8"))]
    bank_ids = {q["id"] for q in bank}
    # other islands already written count for cross-qbank2 duplicate checks even when not under test
    others = []
    for d in doms:
        if d in island_items:
            continue
        p = os.path.join(a.dir, d + ".json")
        if os.path.exists(p):
            try:
                others += [q for q in json.load(open(p, encoding="utf-8")) if isinstance(q, dict)]
            except ValueError:
                pass

    all_ids = Counter(q.get("id") for items in island_items.values() for q in items if isinstance(q, dict))
    all_ids.update(q.get("id") for q in others)
    code_jobs = []
    summaries = {}

    for d, items in island_items.items():
        n = len(items)
        sim_id = VQ.SIM_OF[d]
        if n != N_ITEMS and not (a.partial and 0 < n <= N_ITEMS):
            errors.append(f"{d}: {n} items, expected exactly {N_ITEMS}" + ("" if a.partial else " (use --partial while writing)"))
        valid = []
        for k, q in enumerate(items):
            where = f"{d}[{k}]"
            if not isinstance(q, dict):
                errors.append(f"{where}: not an object")
                continue
            qid = q.get("id")
            where = qid if isinstance(qid, str) else where
            keys = set(q)
            missing = [x for x in REQ if x not in keys]
            extra = sorted(keys - set(REQ) - OPTIONAL)
            if missing or extra:
                errors.append(f"{where}: schema: missing {missing} extra {extra}")
                continue
            m = re.fullmatch(rf"{re.escape(d)}-s-(\d{{3}})", qid or "")
            if not m or not 1 <= int(m.group(1)) <= N_ITEMS:
                errors.append(f"{where}: id must be {d}-s-001 ... {d}-s-{N_ITEMS:03d}")
            if all_ids[qid] > 1:
                errors.append(f"{where}: duplicate id")
            if qid in bank_ids:
                errors.append(f"{where}: id already used in data/qbank")
            if q["domain"] != d:
                errors.append(f"{where}: domain {q['domain']!r} but the file is {d}.json")
            if q["subtopic"] not in skills[d]:
                errors.append(f"{where}: subtopic {q['subtopic']!r} is not a {d} skill ({', '.join(skills[d])})")
            if q["bloom_level"] not in VQ.BLOOM:
                errors.append(f"{where}: bloom_level {q['bloom_level']!r} not in {sorted(VQ.BLOOM)}")
            if q["type"] not in VQ.TYPES:
                errors.append(f"{where}: type {q['type']!r} not in {sorted(VQ.TYPES)}")
            if q["remediation_sim_id"] != sim_id:
                errors.append(f"{where}: remediation_sim_id should be {sim_id}")
            stem, expl = q["stem"], q["explanation"]
            if not isinstance(stem, str) or len(stem.strip()) < 15:
                errors.append(f"{where}: stem missing or shorter than 15 characters")
                stem = stem if isinstance(stem, str) else ""
            if not isinstance(expl, str) or len(expl.strip()) < 40:
                errors.append(f"{where}: explanation missing or shorter than 40 characters")
                expl = expl if isinstance(expl, str) else ""
            opts = q["options"]
            if not (isinstance(opts, list) and len(opts) == 4 and all(isinstance(o, str) and o.strip() for o in opts)):
                errors.append(f"{where}: options must be 4 non-empty strings")
                continue
            if len({re.sub(r"\s+", " ", o.strip().lower()) for o in opts}) != 4:
                errors.append(f"{where}: options are not distinct")
            ci = q["correct_index"]
            if not (isinstance(ci, int) and not isinstance(ci, bool) and 0 <= ci <= 3):
                errors.append(f"{where}: correct_index must be an integer 0-3")
                continue
            if VQ.BANNED_PHRASES.search(" ".join(opts)):
                errors.append(f"{where}: uses all/none of the above")
            code, lang = q["code_snippet"], q["code_lang"]
            if code is not None and not (isinstance(code, str) and code.strip()):
                errors.append(f"{where}: code_snippet must be null or non-empty text")
                code = None
            blob = " ".join([stem, expl] + opts + [code or ""])
            for rx in BRAND_LISTS:
                hit = rx.search(blob)
                if hit:
                    errors.append(f"{where}: brand-neutrality violation ({hit.group(0)!r})")
                    break
            run = q.get("run")
            if code:
                if lang not in VQ.LANGS:
                    errors.append(f"{where}: code_lang {lang!r} not in {sorted(VQ.LANGS)}")
                elif not a.skip_code:
                    code_jobs.append((where, "check", lang, code, None))
            elif lang is not None:
                errors.append(f"{where}: code_lang set without code_snippet")
            if q["type"] == "code_trace":
                if not code:
                    errors.append(f"{where}: code_trace item without code")
                if not isinstance(run, dict):
                    errors.append(f"{where}: code_trace item without a run record {{\"stdout\": ...}}")
            if "run" in q:
                if not (isinstance(run, dict) and set(run) == {"stdout"} and isinstance(run["stdout"], str)):
                    errors.append(f"{where}: run must be exactly {{\"stdout\": \"...\"}}")
                elif not code:
                    errors.append(f"{where}: run record without code")
                else:
                    if not a.skip_code:
                        code_jobs.append((where, "run", lang, code, run["stdout"]))
                    if q["type"] == "code_trace":
                        if not states_output(opts[ci], run["stdout"]):
                            errors.append(f"{where}: the correct option {opts[ci][:60]!r} does not state the recorded output {VR.norm(run['stdout'])[:60]!r}")
                        for j, o in enumerate(opts):
                            if j != ci and out_tokens(o) == out_tokens(VR.norm(run["stdout"])):
                                errors.append(f"{where}: distractor {j} is exactly the recorded output")
            valid.append(q)

        # distribution checks
        dist = errors if (n == N_ITEMS or not a.partial) else warns
        nv = len(valid)
        g = os.path.join(ROOT, "data", "guides", d + ".json")
        try:
            guide = json.load(open(g, encoding="utf-8"))
            tcount = {s: len(guide.get(s, {}).get("topics", [])) for s in skills[d]}
        except (OSError, ValueError) as e:
            warns.append(f"{d}: cannot read {g} ({e}); coverage weighted equally")
            tcount = {s: 1 for s in skills[d]}
        if not any(tcount.values()):
            tcount = {s: 1 for s in skills[d]}
        cov = Counter(q["subtopic"] for q in valid)
        raw, tgt = targets(nv, tcount)
        for s in skills[d]:
            if cov[s] == 0:
                dist.append(f"{d}: skill {s} has no questions")
            elif abs(cov[s] - raw[s]) > max(2.0, 0.25 * raw[s]):
                dist.append(f"{d}: skill {s} has {cov[s]} questions, expected about {raw[s]:.1f} (target {tgt[s]}) from its {tcount[s]} topics")
        bl = Counter(q["bloom_level"] for q in valid)
        for level, share in VQ.BLOOM.items():
            want = round(nv * share)
            if abs(bl[level] - want) > 3:
                dist.append(f"{d}: {bl[level]} {level} items, expected {want} +-3")
        pos = Counter(q["correct_index"] for q in valid)
        for k in range(4):
            if nv and not 0.15 * nv <= pos[k] <= 0.35 * nv:
                dist.append(f"{d}: correct_index {k} holds {pos[k]}/{nv} (allowed 15%-35%)")
        longest = sum(1 for q in valid
                      if sum(len(o) >= len(q["options"][q["correct_index"]]) for o in q["options"]) == 1)
        if nv and longest > 0.35 * nv:
            dist.append(f"{d}: the correct option is the strictly longest in {longest}/{nv} items (limit 35%)")
        summaries[d] = dict(n=n, bloom={k: bl[k] for k in VQ.BLOOM}, pos=[pos[k] for k in range(4)], longest=longest,
                            types=dict(Counter(q["type"] for q in valid)),
                            langs=dict(Counter(q["code_lang"] for q in valid if q["code_lang"])),
                            runs=sum(1 for q in valid if isinstance(q.get("run"), dict)),
                            cov={s: (cov[s], tgt[s]) for s in skills[d]}, maxsim=(0.0, ""))
        island_items[d] = valid

    # code: compile every snippet, run every run record
    if code_jobs:
        def job(j):
            where, kind, lang, code, want = j
            if kind == "check":
                err = VQ.check_code(lang, code)
                return f"{where}: {lang} snippet does not compile/parse: {err}" if err else None
            out, err = VR.run(lang, code)
            if err:
                return f"{where}: run failed: {err}"
            if VR.norm(out) != VR.norm(want):
                return f"{where}: prints {VR.norm(out)[:120]!r}, run.stdout claims {VR.norm(want)[:120]!r}"
            return None
        with ThreadPoolExecutor(max_workers=max(1, a.jobs)) as ex:
            errors += [r for r in ex.map(job, code_jobs) if r]

    # near-duplicates
    def keyed(q):
        stem, code = norm(q.get("stem")), norm(q.get("code_snippet") or "")
        return (q.get("id"), (stem + " " + code).strip(), stem, bool(code))
    pool = [keyed(q) for q in bank] + [keyed(q) for q in others if isinstance(q.get("stem"), str)]
    new = [(d, keyed(q)) for d, items in island_items.items() for q in items]
    sm_full, sm_stem = difflib.SequenceMatcher(None, autojunk=True), difflib.SequenceMatcher(None, autojunk=True)
    for i, (d, (qid, full, stem, has)) in enumerate(new):
        sm_full.set_seq2(full)
        sm_stem.set_seq2(stem)
        best = summaries[d]["maxsim"]
        cands = pool + [k for _, k in new[i + 1:]]
        for oid, ofull, ostem, ohas in cands:
            sm_full.set_seq1(ofull)
            r = similar(ofull, sm_full, len(ofull), len(full))
            what = "stem+code"
            if (not has or not ohas or min(len(stem), len(ostem)) >= LONG_STEM):
                sm_stem.set_seq1(ostem)
                r2 = similar(ostem, sm_stem, len(ostem), len(stem))
                if r2 > r:
                    r, what = r2, "stem"
            if r > best[0]:
                best = (r, oid)
            if r >= SIM:
                errors.append(f"{qid}: near-duplicate of {oid} ({what} similarity {r:.2f})")
        summaries[d]["maxsim"] = best

    for d, s in summaries.items():
        print(f"{d}: n={s['n']} bloom={s['bloom']} positions={s['pos']} longest-correct={s['longest']} "
              f"runs={s['runs']} types={s['types']} langs={s['langs']}")
        print("    skills (count/target): " + " ".join(f"{k.split('.', 1)[1]}={c}/{t}" for k, (c, t) in s["cov"].items()))
        r, oid = s["maxsim"]
        print(f"    closest other item: {r:.2f} ({oid})" if r else "    closest other item: below the 0.85 prefilter for every pair")
    for w in warns:
        print("WARN", w)
    if errors:
        print(f"FAIL ({len(errors)} problems)")
        for e in errors[:300]:
            print(" -", e)
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()
