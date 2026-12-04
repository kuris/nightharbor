#!/usr/bin/env python3
"""Original DAY 1 images via the existing local Draw Things HTTP pipeline."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
style = ("Photorealistic cinematic film still, fictional 1715 Caribbean pirate harbor at night, "
         "deep navy moonlight, warm amber lanterns, aged dark wood, brass details, subtle sea mist, "
         "authentic worn fabrics, original setting, no text, no logos, no modern objects.")
images = [
    dict(id="title", out="assets/img/backgrounds/title.png", width=1024, height=576, seed=171511,
         prompt=f"Wide view of a wooden harbor checkpoint window facing moonlit sea, sailing ships, tavern and stone fort, no people. {style}"),
    dict(id="scene-bg", out="assets/img/backgrounds/scene-bg.png", width=768, height=768, seed=171512,
         prompt=f"View from inside a wooden harbor checkpoint toward a pier and moored sailing ships, full moon above, lanterns, central space for one standing visitor, no people. {style}"),
    dict(id="desk", out="assets/img/backgrounds/desk.png", width=1024, height=576, seed=171513,
         prompt=f"Top-down old dark wooden harbor inspector desk, subtle planks, brass compass in lower left, ink bottle and quill at right, warm lantern spill, ample clear central area for overlaying readable HTML documents, no paper or writing. {style}"),
]
people = [
    ("morgan","older charismatic pirate captain, rugged bearded man, dark tricorn hat, worn brown leather coat, confident amused smile",171521),
    ("jack","young nervous male pirate recruit, ill-fitting tricorn hat, patched blue vest, eager awkward smile",171522),
    ("bella","witty adult woman spice merchant, olive skin, dark curls, brown embroidered trading coat, sly warm smile",171523),
    ("tom","middle-aged tipsy male sailor, weathered face, untidy linen shirt and red bandana, comically bewildered expression",171524),
    ("adela","commanding adult woman pirate captain, charcoal tricorn hat, dark tailored sea coat, composed sharp gaze",171525),
    ("luca","adult male treasure hunter, sun-worn face, faded green coat, map tube over shoulder, hopeful grin",171526),
]
for key, description, seed in people:
    images.append(dict(id=key, out=f"assets/img/portraits/{key}.png", width=512, height=640, seed=seed,
                       prompt=f"Photorealistic upper body portrait of {description}, standing at the same wooden checkpoint window, moonlit sailing ship and warm lantern behind, eye-level medium close-up, centered. {style}"))
manifest = dict(project="nightharbor", model="z_image_turbo_1.0_q8p.ckpt", sampler="UniPC Trailing",
                steps=6, cfg=1.0, images=images)
(ROOT / "tools" / "asset_manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
print(f"Prepared {len(images)} Draw Things image prompts")
