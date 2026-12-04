#!/usr/bin/env python3
"""Generate a short DAY 1 loop with the installed YuE Studio worker on Neural Engine."""
import json
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
worker = Path("/Users/mywellplus_release/Library/Application Support/YuE Studio/src/tools/yue2_worker.py")
python = Path("/Users/mywellplus_release/Library/Application Support/YuE Studio/env/bin/python")
dest = ROOT / "assets/audio/bgm_day_01.mp3"
if dest.exists() and dest.stat().st_size > 1000:
    print("DAY 1 BGM already generated")
    raise SystemExit(0)
env = os.environ.copy()
env["YUE2_OUTPUT_DIR"] = str(ROOT / "tools/yue_out")
env["HF_HUB_OFFLINE"] = "1"
proc = subprocess.Popen([str(python), "-u", str(worker)], stdin=subprocess.PIPE,
                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
song = None
try:
    for line in proc.stdout:
        print(line.rstrip(), flush=True)
        try: event = json.loads(line)
        except json.JSONDecodeError: continue
        if event.get("event") == "ready": break
    req = {
        "cmd":"generate", "title":"night_harbor_day_01", "seed":171502,
        "style":"original instrumental Caribbean pirate harbor checkpoint at night, playful plucked lute and woodwind melody, hand drum, warm accordion accents, comic swagger with gentle mystery, moderate pace, acoustic historical seafaring adventure, no vocals, no speech, no known game melody",
        "lyrics":"[instrumental]\n[outro]\n", "instrumental":True,
        "cot":"off", "quality":"draft", "engines":"gpu+ane", "draft_steps":8,
        "max_tokens":900
    }
    proc.stdin.write(json.dumps(req) + "\n")
    proc.stdin.flush()
    for line in proc.stdout:
        if not line.startswith('{"event": "progress"'):
            print(line.rstrip(), flush=True)
        try: event = json.loads(line)
        except json.JSONDecodeError: continue
        if event.get("event") == "song":
            song = Path(event["path"])
            if song.is_dir(): song = song / "audio.flac"
        elif event.get("event") == "idle":
            break
    if not song or not song.exists():
        raise RuntimeError("YuE did not produce DAY 1 audio")
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg","-y","-i",str(song),"-t","36",
                    "-af","afade=t=in:st=0:d=1.2,afade=t=out:st=34:d=2,loudnorm=I=-16:TP=-1.5:LRA=11",
                    "-ar","44100","-ac","2","-b:a","128k",str(dest)],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print(f"[OK] {dest} ({dest.stat().st_size} bytes)", flush=True)
finally:
    if proc.poll() is None:
        proc.stdin.write(json.dumps({"cmd":"quit"}) + "\n")
        proc.stdin.flush()
        proc.wait(timeout=30)
