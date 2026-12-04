#!/usr/bin/env python3
"""
Draw Things HTTP API 이미지 일괄 생성 스크립트 — 심야 병동 (NIGHT HOSPITAL)
- 엔드포인트: http://127.0.0.1:7860/sdapi/v1/txt2img
- 모델: z_image_turbo_1.0_q8p.ckpt / UniPC Trailing / steps=6 / cfg=1.0
- 이미 존재하는 정상 파일은 건너뛰어 중단 후 재개 가능
"""
import argparse
import base64
import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API_URL = "http://127.0.0.1:7860/sdapi/v1/txt2img"


def generate_one(item, timeout=120):
    payload = {
        "prompt": item["prompt"],
        "width": item.get("width", 512),
        "height": item.get("height", 384),
        "steps": item.get("steps", 6),
        "cfg_scale": item.get("cfg", 1.0),
        "sampler_name": item.get("sampler", "UniPC Trailing"),
        "seed": item.get("seed", 42),
    }
    req = urllib.request.Request(
        API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        res = json.loads(resp.read().decode("utf-8"))
    images = res.get("images") or []
    if not images:
        raise RuntimeError(f"No image returned for {item['id']}")
    raw = base64.b64decode(images[0].split(",")[-1])
    out_path = ROOT / item["out"]
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(raw)
    return out_path.stat().st_size


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="tools/asset_manifest.json")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--prefix", default="")
    ap.add_argument("--ids", default="")
    args = ap.parse_args()

    manifest = json.loads((ROOT / args.manifest).read_text(encoding="utf-8"))
    items = manifest.get("images", [])
    if args.prefix:
        items = [x for x in items if x["id"].startswith(args.prefix)]
    if args.ids:
        want = set(args.ids.split(","))
        items = [x for x in items if x["id"] in want]
    done, skipped, failed = 0, 0, 0
    for item in items:
        if args.limit and done >= args.limit:
            break
        out_path = ROOT / item["out"]
        if not args.force and out_path.exists() and out_path.stat().st_size > 1024:
            skipped += 1
            continue
        try:
            sz = generate_one(item)
            done += 1
            print(f"[OK] {item['id']} -> {item['out']} ({sz} bytes)")
        except Exception as e:
            failed += 1
            print(f"[ERR] {item['id']}: {e}", file=sys.stderr)
    print(f"SUMMARY: generated={done}, skipped={skipped}, failed={failed}")
    if failed > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
