"""Fit one ChatGPT warhammer-swing pose (art/hammer-swings/raw/hsw-<key>.png) into a
696x480 cell for Oryn's new swing sheets: white keyed out, scaled back to the input's
scale (the input was a 416x480 cell centred on a 696x696 white square at y+108, sent at
1024 px; ChatGPT answers at its own size), boots put on the floor line (y 458) and
centred on x 348, then sharpened up to the old pose's detail (never past it).
usage: fit.py <key> <out.png>   (key c1-0 .. c3-4)
"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

key, out = sys.argv[1], sys.argv[2]
g = Image.open(f'art/hammer-swings/raw/hs2-{key}.png').convert('RGB')
S = 696
g = g.resize((S * 2, S * 2), Image.LANCZOS)  # work at 2x the cell scale
a = np.asarray(g).astype(np.float32)
d = 255 - a.min(2)
al = np.clip((d - 10) / 30, 0, 1)
# small near-white pockets enclosed by him (beard, highlights) stay solid
lab, nl = ndimage.label(al < 0.5)
sizes = ndimage.sum(np.ones_like(al), lab, range(1, nl + 1))
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
keep = np.zeros(nl + 1, bool)
for i, sz in enumerate(sizes, 1):
    if i not in edge and sz < 1400:
        keep[i] = True
al = np.where(keep[lab], 1.0, al)
# specks: drop tiny islands of ink not attached to him
labi, ni = ndimage.label(al > 0.3)
if ni > 1:
    si = ndimage.sum(np.ones_like(al), labi, range(1, ni + 1))
    big = np.argmax(si) + 1
    drop = np.isin(labi, [i + 1 for i, s in enumerate(si) if s < 60 and i + 1 != big])
    al = np.where(drop, 0, al)
rgb = np.where(al[..., None] > 0.05, (a - 255 * (1 - al[..., None])) / np.maximum(al[..., None], 0.05), a).clip(0, 255)
# per-pose size trims, where ChatGPT drew him a little bigger than the rest (by eye, head and hood)
SCALE = {'c3-1': 0.92}
sz = round(S * SCALE.get(key, 1))
im = Image.fromarray(np.dstack([rgb, al * 255]).astype(np.uint8), 'RGBA').resize((sz, sz), Image.LANCZOS)
A = np.asarray(im)[..., 3]
ys = np.nonzero(A.max(1) > 128)[0]
bot = ys.max()
low = A[bot - 30:bot + 1] > 128
xs = np.nonzero(low.max(0))[0]
feet_x = (xs.min() + xs.max()) / 2
cell = Image.new('RGBA', (S, 480))
cell.alpha_composite(im, (int(round(348 - feet_x)), int(458 - bot))) if False else None
cell.paste(im, (int(round(348 - feet_x)), int(458 - bot)), im)
# sharpen up to the old pose's detail
c, i = int(key[1]), int(key[3])
old = Image.open(f'assets/sprites/heroes-hd/oryn-mage-combo{c}.png').convert('RGBA').crop((i * 416, 0, i * 416 + 416, 480))
def detail(x):
    g2 = np.asarray(x.convert('L')).astype(np.float32); m = np.asarray(x)[..., 3] > 200
    lap = np.abs(ndimage.laplace(g2)); m = ndimage.binary_erosion(m, iterations=3)
    return lap[m].mean() if m.any() else 0
target = detail(old)
best = cell
for amt in range(0, 200, 5):
    t = cell if amt == 0 else Image.merge('RGBA', (*cell.convert('RGB').filter(ImageFilter.UnsharpMask(1.2, amt, 2)).split(), cell.split()[3]))
    if detail(t) <= target * 1.02:
        best = t
    else:
        break
best.save(out)
clip = (np.asarray(best)[..., 3][:, [0, -1]] > 100).any() or (np.asarray(best)[..., 3][0] > 100).any()
print(key, 'detail old %.1f new %.1f' % (target, detail(best)), 'height', bot - ys.min(), 'CLIPPED' if clip else '')
