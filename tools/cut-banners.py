# Cut the ChatGPT banner sheets (art/banners/chatgpt-sheet-*.png, flat magenta backs; they
# replaced Gemini's first set 2026-12-14, Nick: "if gpt banners are made use them")
# into one clean PNG per banner for the Burning Spire (assets/env/keep/banner_<name>.png).
# Keys the magenta with a soft edge, pulls the magenta spill out of the fringe, splits the
# sheet at the empty columns between banners, trims, and scales to OUT_H tall.
import sys
from PIL import Image, ImageFilter
import numpy as np

OUT_H = 420
SHEETS = [
    ('art/banners/chatgpt-sheet-a.png', ['stag', 'wheat', 'boat', 'anvil']),
    ('art/banners/chatgpt-sheet-b.png', ['tower', 'ram', 'ours']),
]

def key(path):
    a = np.array(Image.open(path).convert('RGB')).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    spill = np.minimum(r, b) - g                     # how magenta a pixel is
    alpha = np.clip(1 - (spill - 40) / 80, 0, 1)
    s = np.maximum(spill, 0)
    out = np.dstack([r - s, g, b - s]).clip(0, 255).astype('uint8')
    al = Image.fromarray((alpha * 255).astype('uint8')).filter(ImageFilter.MinFilter(3))
    im = Image.fromarray(out).convert('RGBA'); im.putalpha(al)
    return im

def split(im, n):
    al = np.array(im)[..., 3] > 40
    cols = al.sum(0) > 3
    runs, x = [], 0
    while x < len(cols):
        if cols[x]:
            x0 = x
            while x < len(cols) and cols[x]: x += 1
            runs.append([x0, x])
        else: x += 1
    while len(runs) > n:                              # merge the smallest gaps (chains, threads)
        gaps = [runs[i + 1][0] - runs[i][1] for i in range(len(runs) - 1)]
        i = gaps.index(min(gaps)); runs[i][1] = runs[i + 1][1]; del runs[i + 1]
    return [im.crop((x0, 0, x1, im.height)) for x0, x1 in runs]

for path, names in SHEETS:
    parts = split(key(path), len(names))
    assert len(parts) == len(names), (path, len(parts))
    for name, p in zip(names, parts):
        p = p.crop(p.getbbox())
        p = p.resize((round(p.width * OUT_H / p.height), OUT_H), Image.LANCZOS)
        p.save(f'assets/env/keep/banner_{name}.png', optimize=True)
        print(name, p.size)
