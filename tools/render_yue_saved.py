#!/usr/bin/env python3
"""Retry a saved YuE score on the Neural Engine using the existing worker."""
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
worker = Path("/Users/mywellplus_release/Library/Application Support/YuE Studio/src/tools/yue2_worker.py")
python = Path("/Users/mywellplus_release/Library/Application Support/YuE Studio/env/bin/python")
day1 = "--day1" in sys.argv
song = ROOT / ("tools/yue_out/20261204-111844-night-harbor-day-01/song1" if day1 else "tools/yue_out/20261204-103550-nh-bgm-title/song1")
dest = ROOT / ("assets/audio/bgm_day_01.mp3" if day1 else "assets/audio/bgm_title.mp3")
env = os.environ.copy()
env["YUE2_OUTPUT_DIR"] = str(ROOT / "tools/yue_out")
env["HF_HUB_OFFLINE"] = "1"
proc = subprocess.Popen([str(python), "-u", str(worker)], stdin=subprocess.PIPE,
                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
try:
    for line in proc.stdout:
        print(line.rstrip(), flush=True)
        try: event = json.loads(line)
        except json.JSONDecodeError: continue
        if event.get("event") == "ready": break
    proc.stdin.write(json.dumps({"cmd":"render","path":str(song),"quality":"draft",
                                 "draft_steps":8,"engines":"gpu+ane"}) + "\n")
    proc.stdin.flush()
    for line in proc.stdout:
        print(line.rstrip(), flush=True)
        try: event = json.loads(line)
        except json.JSONDecodeError: continue
        if event.get("event") == "idle": break
    if (song / "audio.flac").exists():
        subprocess.run(["ffmpeg","-y","-i",str(song/"audio.flac"),"-t","36",
                        "-af","afade=t=in:st=0:d=1.2,afade=t=out:st=34:d=2,loudnorm=I=-16:TP=-1.5:LRA=11",
                        "-ar","44100","-ac","2","-b:a","128k",
                        str(dest)],check=True,
                       stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        print(f"[OK] {dest.name}", flush=True)
    else:
        raise RuntimeError("YuE render produced no audio")
finally:
    if proc.poll() is None:
        proc.stdin.write(json.dumps({"cmd":"quit"}) + "\n")
        proc.stdin.flush()
        proc.wait(timeout=30)
