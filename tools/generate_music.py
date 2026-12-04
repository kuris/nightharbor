#!/usr/bin/env python3
"""DAY 1 music using the existing Night Hospital YuE Studio worker."""
import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT.parent / "nighthospital" / "tools" / "generate_music.py"
spec = importlib.util.spec_from_file_location("night_series_yue", SOURCE)
pipeline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pipeline)
pipeline.ROOT = ROOT
pipeline.TRACKS = [
    {
        "id": "bgm_title", "out": "assets/audio/bgm_title.mp3", "seed": 171501,
        "style": "original instrumental Caribbean pirate adventure at night, playful woodwind and plucked strings, small hand drum, warm marimba accents, sea breeze, light comic swagger, 1715 tavern atmosphere, no vocals, no speech, no known game melody"
    },
    {
        "id": "bgm_day_01", "out": "assets/audio/bgm_day_01.mp3", "seed": 171502,
        "style": "original instrumental Caribbean harbor checkpoint at night, gently comic pirate rhythm, plucked lute, soft accordion, low hand percussion and woodwind, warm lanterns against moonlit sea, moderate pace, no vocals, no speech, no known game melody"
    },
    {
        "id": "bgm_ending", "out": "assets/audio/bgm_ending.mp3", "seed": 171503,
        "style": "original instrumental Caribbean pirate dawn after a first night's work, hopeful nautical strings and woodwind, slight mystery under a playful melody, no vocals, no speech, no known game melody"
    }
]
pipeline.main()
