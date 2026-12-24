#!/usr/bin/env python3
"""Bakes the title backdrop (assets/ui/title-oathkeepers.jpg) from Nick's painting
(art/title/oathkeepers-painting.png): the painting full height on the right, its own storm
carried on to the left and sunk into the dark, where the logo and the menu sit.
The first layout (the painting in a frame beside a black grid) is art/title/title-layout.html."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps, ImageChops

ROOT = Path(__file__).resolve().parent.parent
W, H = 1920, 1080
ART_X = 480  # where the painting starts

art = Image.open(ROOT / 'art/title/oathkeepers-painting.png').convert('RGB').resize((W - ART_X, H), Image.LANCZOS)
out = Image.new('RGB', (W, H))
# the left: the painting's own edge turned over, out of focus, so the sky runs on
side = ImageOps.mirror(art.crop((0, 0, ART_X, H))).filter(ImageFilter.GaussianBlur(26))
out.paste(side, (0, 0))
out.paste(art, (ART_X, 0))
# (the join: soft for a short way into the painting)
soft = out.filter(ImageFilter.GaussianBlur(26))
ramp = Image.new('L', (W, 1))
ramp.putdata([255 if x < ART_X else max(0, round(255 * (1 - (x - ART_X) / 150))) for x in range(W)])
out = Image.composite(soft, out, ramp.resize((W, H)))
# down into the dark behind the menu, and a little along the foot
dark = Image.new('L', (W, 1))
def k(x):
    t = max(0.0, min(1.0, (x - 300) / 620))
    return 0.13 + 0.87 * t * t * (3 - 2 * t)
dark.putdata([round(255 * k(x)) for x in range(W)])
foot = Image.new('L', (1, H))
foot.putdata([round(255 * (1 - 0.45 * max(0.0, (y - 860) / 220))) for y in range(H)])
m = ImageChops.multiply(dark.resize((W, H)), foot.resize((W, H)))
out = Image.composite(out, Image.new('RGB', (W, H), (6, 5, 10)), m)
out.save(ROOT / 'assets/ui/title-oathkeepers.jpg', quality=93, subsampling=0)
print('title', out.size)
