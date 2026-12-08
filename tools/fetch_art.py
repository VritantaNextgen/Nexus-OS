#!/usr/bin/env python3
"""Download the OpenArt images recorded in data/art.json and save them as web-sized WebP files.

data/art.json maps each manifest asset id to the generated image:
    {"assets": {"banner-prog": {"url": "https://cdn.openart.ai/...png", "openart_id": "...", "model": "..."}}}
Each image is written to the path the manifest gives (site/assets/art/<id>.webp), scaled to the width
its kind needs. Files already present are skipped unless --force. Runs in the "Fetch OpenArt images"
GitHub workflow, because the build machine may not reach the image host.
"""
import argparse
import io
import json
import os
import sys
import urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
WIDTH = {"domain_banner": 1600, "ui_background": 1920, "concept_illustration": 1200,
         "domain_icon": 512, "simulation_icon": 512, "boss_exam_badge": 512,
         # visual expansion (docs/art_plan.json): 16:9 art at 1600 wide, square art at 768, 4:3 cards at 1024
         "environment": 1600, "story_page": 1600, "landing": 1600, "character": 768, "scene": 768,
         "achievement": 512, "family_cover": 1024, "topic_illustration": 1024,
         # System Design Studio: 16:9 at 1600, 4:3 topic pictures at 1024, 1:1 module badges at 768
         "design_topic": 1024, "design_case": 1600, "design_game": 1600, "design_ui": 1600}
BADGE_WIDTH = 768  # design_ui images with a 1:1 aspect (dz-mod-* module badges)
QUALITY = {"topic_illustration": 78, "family_cover": 78, "design_topic": 78}  # the many small cards trade a little quality for size


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    from PIL import Image  # imported here so --help works without Pillow

    man = {x["id"]: x for x in json.load(open(os.path.join(ROOT, "docs", "openart_batch_manifest.json"), encoding="utf-8"))["assets"]}
    rec = json.load(open(os.path.join(ROOT, "data", "art.json"), encoding="utf-8")).get("assets", {})
    done = skipped = 0
    errors = []
    for aid, r in sorted(rec.items()):
        if aid not in man:
            errors.append(f"{aid}: not in the manifest")
            continue
        out = os.path.join(ROOT, man[aid]["path"])
        if os.path.exists(out) and not a.force:
            skipped += 1
            continue
        url = r.get("url", "")
        if not url.startswith("https://"):
            errors.append(f"{aid}: url must be https")
            continue
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "nexus-art-fetch"})
            data = urllib.request.urlopen(req, timeout=60).read()
            im = Image.open(io.BytesIO(data))
            im.load()
        except Exception as e:  # noqa: BLE001
            errors.append(f"{aid}: {type(e).__name__}: {e}")
            continue
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
        w = WIDTH.get(man[aid]["kind"], 1200)
        if man[aid]["kind"] == "design_ui" and man[aid].get("aspect_ratio") == "1:1":
            w = BADGE_WIDTH
        if im.width > w:
            im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        im.save(out, "WEBP", quality=QUALITY.get(man[aid]["kind"], 82), method=6)
        done += 1
        print(f"saved {man[aid]['path']} {im.width}x{im.height} {os.path.getsize(out) // 1024} KB")
    print(f"{done} saved, {skipped} already present, {len(errors)} problems")
    for e in errors:
        print(" -", e)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
