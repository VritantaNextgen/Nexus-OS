#!/usr/bin/env python3
"""Lint the OpenArt asset pipeline: manifest, generation record, image files and what the app asks for.

- docs/openart_batch_manifest.json: unique ids, known kinds and aspect ratios, a prompt and a negative
  prompt that bans text, and a path of site/assets/art/<id>.webp.
- Every art id the app can request (island banners and icons, game icons, exam badges, backgrounds
  and one concept illustration per skill) is in the manifest.
- data/art.json only records manifest ids, with https URLs.
- Every file in site/assets/art/ belongs to a manifest id and is recorded in data/art.json: no orphans.
- docs/art_plan.json (the visual-expansion plan): unique ids that follow the id scheme, alt text on every
  asset, and every planned id is either generated (recorded in data/art.json with an https URL and
  mirrored in the manifest) or explicitly dropped with a reason. Nothing may be left planned or pending.
- System Design Studio art (kinds design_topic, design_case, design_game, design_ui; ids dz-, dzc-, dzg-) follows
  the same rules; design_ui badges dz-mod-* are 1:1, every other design_ui image is 16:9.
--complete also requires every manifest asset to be recorded and downloaded.
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
KINDS = {"domain_banner": "16:9", "domain_icon": "1:1", "simulation_icon": "1:1", "boss_exam_badge": "1:1",
         "ui_background": "16:9", "concept_illustration": "4:3",
         # visual expansion (docs/art_plan.json)
         "environment": "16:9", "story_page": "16:9", "landing": "16:9", "character": "1:1", "scene": "1:1",
         "achievement": "1:1", "family_cover": "4:3", "topic_illustration": "4:3",
         # System Design Studio (docs/DESIGN_BRIEF.md): design_ui covers dz-hero, dz-map (16:9) and dz-mod-* badges (1:1)
         "design_topic": "4:3", "design_case": "16:9", "design_game": "16:9", "design_ui": ("16:9", "1:1")}
PREFIX = {"environment": "env-", "story_page": "story-", "landing": "landing-", "character": "char-", "scene": "scene-",
          "achievement": "achv-", "family_cover": "fam-", "topic_illustration": "topic-",
          "design_topic": "dz-", "design_case": "dzc-", "design_game": "dzg-", "design_ui": "dz-"}


def aspect_ok(kind, aspect):
    want = KINDS.get(kind)
    return aspect in want if isinstance(want, tuple) else aspect == want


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
        elif not aspect_ok(x["kind"], x.get("aspect_ratio")):
            errors.append(f"{i}: aspect ratio {x.get('aspect_ratio')}, expected {KINDS[x['kind']]}")
        if len(x.get("prompt", "")) < 80:
            errors.append(f"{i}: prompt too short")
        if "text" not in x.get("negative_prompt", ""):
            errors.append(f"{i}: negative prompt must ban text")
        if x.get("kind") in PREFIX and "no text" not in x.get("prompt", "").lower():
            errors.append(f"{i}: the model takes no negative prompt, so the prompt itself must say no text")
        if x.get("kind") == "design_ui" and (x.get("aspect_ratio") == "1:1") != str(i).startswith("dz-mod-"):
            errors.append(f"{i}: design_ui badges (dz-mod-*) are 1:1 and every other design_ui image is 16:9")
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
        if m.group(1) not in {"banner", "icon", "sim", "boss", "bg", "concept", "env", "story", "scene", "topic", "char",
                              "fam", "landing", "achv", "dz", "dzc", "dzg"}:
            errors.append(f"site/app asks for art with an unknown prefix {m.group(1)}-")
    rec_path = os.path.join(ROOT, "data", "art.json")
    rec = json.load(open(rec_path, encoding="utf-8")).get("assets", {}) if os.path.exists(rec_path) else {}
    for i, r in rec.items():
        if i not in have:
            errors.append(f"data/art.json records {i}, which is not in the manifest")
        if not str(r.get("url", "")).startswith("https://"):
            errors.append(f"data/art.json: {i} needs an https url")
    # the visual-expansion plan: every planned id is generated or explicitly dropped
    plan_path = os.path.join(ROOT, "docs", "art_plan.json")
    planned = generated = dropped = 0
    if os.path.exists(plan_path):
        plan = json.load(open(plan_path, encoding="utf-8")).get("assets", [])
        pids = [x.get("id") for x in plan]
        if len(pids) != len(set(pids)):
            errors.append("docs/art_plan.json ids are not unique")
        for x in plan:
            i, st = x.get("id", ""), x.get("status")
            pre = PREFIX.get(x.get("kind"))
            if pre is None or not i.startswith(pre):
                errors.append(f"art_plan {i}: kind {x.get('kind')} needs the prefix {pre}")
            if not aspect_ok(x.get("kind"), x.get("aspect")):
                errors.append(f"art_plan {i}: aspect {x.get('aspect')}, expected {KINDS.get(x.get('kind'))}")
            if len(x.get("alt", "")) < 10:
                errors.append(f"art_plan {i}: needs alt text")
            if re.search(r"#[0-9a-fA-F]{3,6}\b", x.get("prompt", "")):
                errors.append(f"art_plan {i}: prompt uses a hex colour; use colour names")
            if st == "generated":
                generated += 1
                if not str(rec.get(i, {}).get("url", "")).startswith("https://"):
                    errors.append(f"art_plan {i}: marked generated but data/art.json has no https url for it")
                if i not in have:
                    errors.append(f"art_plan {i}: generated but missing from the manifest")
            elif st == "dropped":
                dropped += 1
                if not x.get("drop_reason"):
                    errors.append(f"art_plan {i}: dropped without a drop_reason")
                if i in rec:
                    errors.append(f"art_plan {i}: dropped but recorded in data/art.json")
            else:
                planned += 1
                errors.append(f"art_plan {i}: status {st!r}; every planned id must be generated or dropped")
        print(f"art plan {len(plan)} assets: {generated} generated, {dropped} dropped, {planned} unresolved")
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
