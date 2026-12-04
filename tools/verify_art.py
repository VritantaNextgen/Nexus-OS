#!/usr/bin/env python3
"""Lint the OpenArt asset pipeline: manifest, generation record, image files and what the app asks for.

- docs/openart_batch_manifest.json: unique ids, known kinds and aspect ratios, a prompt and a negative
  prompt that bans text, and a path of site/assets/art/<id>.webp.
- Every art id the app can request (island banners and icons, game icons, exam badges, backgrounds
  and one concept illustration per skill) is in the manifest.
- data/art.json only records manifest ids, with https URLs.
- Every file in site/assets/art/ belongs to a manifest id and is recorded in data/art.json: no orphans.
--complete also requires every manifest asset to be recorded and downloaded.
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
KINDS = {"domain_banner": "16:9", "domain_icon": "1:1", "simulation_icon": "1:1", "boss_exam_badge": "1:1",
         "ui_background": "16:9", "concept_illustration": "4:3"}


def slug(nid):
    return nid.replace(".", "-").replace("_", "-")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--complete", action="store_true")
    a = ap.parse_args()
    errors = []
    man = json.load(open(os.path.join(ROOT, "docs", "openart_batch_manifest.json"), encoding="utf-8"))
    curr = json.load(open(os.path.join(ROOT, "data", "curriculum_graph.json"), encoding="utf-8"))
    assets = man.get("assets", [])
    ids = [x.get("id") for x in assets]
    if len(ids) != len(set(ids)):
        errors.append("manifest ids are not unique")
    for x in assets:
        i = x.get("id")
        if KINDS.get(x.get("kind")) is None:
            errors.append(f"{i}: unknown kind {x.get('kind')}")
        elif x.get("aspect_ratio") != KINDS[x["kind"]]:
            errors.append(f"{i}: aspect ratio {x.get('aspect_ratio')}, expected {KINDS[x['kind']]}")
        if len(x.get("prompt", "")) < 80:
            errors.append(f"{i}: prompt too short")
        if "text" not in x.get("negative_prompt", ""):
            errors.append(f"{i}: negative prompt must ban text")
        if x.get("path") != f"site/assets/art/{i}.webp":
            errors.append(f"{i}: path should be site/assets/art/{i}.webp")
    have = set(ids)
    wanted = ({f"banner-{d['id']}" for d in curr["domains"]} | {f"icon-{d['id']}" for d in curr["domains"]}
              | {f"sim-{s['id']}" for s in curr["sims"]} | {f"boss-{k}" for k in range(1, 8)}
              | {"bg-sky", "bg-night", "bg-desk"} | {f"concept-{slug(n['id'])}" for n in curr["nodes"]})
    for w in sorted(wanted - have):
        errors.append(f"the app can ask for {w}, which the manifest lacks")
    # the app builds art ids only from these prefixes (site/app/*.js)
    code = "".join(open(os.path.join(ROOT, "site", "app", f), encoding="utf-8").read()
                   for f in sorted(os.listdir(os.path.join(ROOT, "site", "app"))) if f.endswith(".js"))
    for m in re.finditer(r"artImg\(\s*['\"`]([a-z]+)-", code):
        if m.group(1) not in {"banner", "icon", "sim", "boss", "bg", "concept"}:
            errors.append(f"site/app asks for art with an unknown prefix {m.group(1)}-")
    rec_path = os.path.join(ROOT, "data", "art.json")
    rec = json.load(open(rec_path, encoding="utf-8")).get("assets", {}) if os.path.exists(rec_path) else {}
    for i, r in rec.items():
        if i not in have:
            errors.append(f"data/art.json records {i}, which is not in the manifest")
        if not str(r.get("url", "")).startswith("https://"):
            errors.append(f"data/art.json: {i} needs an https url")
    art_dir = os.path.join(ROOT, "site", "assets", "art")
    files = sorted(os.listdir(art_dir)) if os.path.isdir(art_dir) else []
    for f in files:
        i = f[:-5] if f.endswith(".webp") else f
        if not f.endswith(".webp") or i not in have:
            errors.append(f"orphan file site/assets/art/{f}: not in the manifest")
        elif i not in rec:
            errors.append(f"site/assets/art/{f} is not recorded in data/art.json")
    if a.complete:
        for i in ids:
            if i not in rec:
                errors.append(f"{i}: not generated yet (missing from data/art.json)")
            elif f"{i}.webp" not in files:
                errors.append(f"{i}: recorded but not downloaded to site/assets/art/")
    print(f"manifest {len(ids)} assets, {len(rec)} generated, {len(files)} files, {len(wanted)} the app can use")
    if errors:
        print(f"FAIL ({len(errors)} problems)")
        for e in errors[:80]:
            print(" -", e)
        sys.exit(1)
    print("PASS")


if __name__ == "__main__":
    main()
