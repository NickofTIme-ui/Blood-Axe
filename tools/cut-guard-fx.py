"""Cut the ChatGPT-painted block/parry effects into ONE atlas (assets/fx/guard-fx-atlas.png),
one file for itch's ~1000-file limit. Prints the frame table for view/GuardFX.js (GUARD_ATLAS).

  python tools/cut-guard-fx.py <sparks-sheet.png> <bits-sheet.png> <out.png>

sparks sheet (on black, additive): 2 rows x 6 frames: row 1 the block impact, row 2 the
  parry clash, impact at the left of each cell, the burst flying right. Alpha = brightest
  channel, colour un-darkened, so it draws the same with ADD or normal blending.
bits sheet (on magenta #FF00FF): steel shards, dust puffs, an arrow splinter, a dazed star.
  Keyed with a despill so no pink fringe is left.
Every piece is stored at 3x the size GuardFX draws it (GuardFX R = 3).
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

def additive(rgb, floor=8):
    a = np.clip((rgb.max(2) - floor) / (255 - floor), 0, 1)
    col = np.where(a[..., None] > 0, rgb / np.maximum(rgb.max(2, keepdims=True), 1) * 255, 0)
    return Image.fromarray(np.dstack([col, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA')

def keyed(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # how magenta a pixel is: (r + b)/2 above g
    m = np.clip(((r + b) / 2 - g - 60) / 120, 0, 1) * np.clip((np.minimum(r, b) - 120) / 80, 0, 1)
    a = 1 - m
    out = rgb.copy()
    # despill: pull the magenta cast out of the edges (r and b no higher than g + what they had)
    lim = np.maximum(g, np.minimum(r, b) * (1 - m) ** 2)
    spill = np.minimum(r, b) - lim
    out[..., 0] = np.where(spill > 0, r - spill * 0.8, r)
    out[..., 2] = np.where(spill > 0, b - spill * 0.8, b)
    a = np.where(a < 0.06, 0, a)
    return Image.fromarray(np.dstack([out, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA')

def tight(img, pad=2):
    bb = img.split()[3].point(lambda v: 255 if v > 8 else 0).getbbox()
    if not bb: return img
    return img.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(img.width, bb[2] + pad), min(img.height, bb[3] + pad)))

def sized(img, w):
    """to w px wide (3x the drawn size), never larger than the painting (no upscale blur)"""
    s = min(1, w / img.width)
    return img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)

pieces = {}
# ---- the animated sparks
sp = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32)
H, W, _ = sp.shape
cw, ch = W / 6, H / 2
for row, name in ((0, 'block'), (1, 'parry')):
    for i in range(6):
        cell = sp[int(row * ch):int((row + 1) * ch), int(i * cw):int((i + 1) * cw)]
        pieces[f'{name}{i}'] = additive(cell)   # whole cells: every frame the same box
# ---- the bits
bt = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(np.float32)
fg = ~(((bt[..., 0] > 200) & (bt[..., 2] > 200) & (bt[..., 1] < 80)))
lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=3))
blobs = sorted([(s, (lab[s] == i + 1).sum()) for i, s in enumerate(ndimage.find_objects(lab))], key=lambda t: -t[1])
def at(x, y):  # the blob under a point on the 1774x887 sheet
    sx, sy = bt.shape[1] / 1774, bt.shape[0] / 887
    for s, _ in blobs:
        if s[1].start <= x * sx < s[1].stop and s[0].start <= y * sy < s[0].stop:
            k = keyed(bt[s]); return tight(k)
    raise SystemExit(f'nothing at {x},{y}')
shards = [at(640, 165), at(740, 265), at(600, 290), at(230, 235), at(1550, 590), at(1560, 720)]
for i, s in enumerate(shards): pieces[f'shard{i}'] = sized(s, 96 if s.width > 2 * s.height else 54)
def neutral(img):
    # dust is see-through, so the magenta shows through it: rebuild it as pale grit (GuardFX
    # tints it to the floor) from the green channel, which magenta has none of
    a = np.asarray(img).astype(np.float32)
    g = a[..., 1:2]
    a[..., :3] = np.clip(np.concatenate([g * 1.08, g, g * 0.86], 2) * 1.25, 0, 255)
    a[..., 3] = a[..., 3] * np.clip(g[..., 0] / 90, 0.35, 1)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')
pieces['dust0'] = neutral(sized(at(1100, 240), 192))
pieces['dust1'] = neutral(sized(at(660, 650), 150))
pieces['splinter'] = sized(at(1550, 230), 102)
pieces['stun'] = sized(at(220, 650), 96)

# ---- shelf-pack into one sheet
order = sorted(pieces.items(), key=lambda kv: -kv[1].height)
x = y = rowh = 0; W = 2048; table = {}
for k, img in order:
    if x + img.width > W: x, y, rowh = 0, y + rowh + 2, 0
    table[k] = [x, y, img.width, img.height]
    x += img.width + 2; rowh = max(rowh, img.height)
out = Image.new('RGBA', (W, y + rowh))
for k, img in order: out.paste(img, tuple(table[k][:2]))
out.save(sys.argv[3], optimize=True)
print('export const GUARD_ATLAS = {')
for k in sorted(table): print(f"  {k}: {table[k]},")
print('};')
