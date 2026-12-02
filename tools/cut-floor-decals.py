"""Cut ChatGPT's floor-decal sheets (flat magenta background) into the village's
floor_<kind>_<n>.png pieces (view/StageView.js groundDecals; data/levelArt.js).

  python tools/cut-floor-decals.py SHEET KIND[,KIND...] [--rows N] [--start N]

Each row of the sheet is one kind (row 1 = the first KIND, ...); the pieces in a row are
found as blobs of non-magenta, cut out with a soft key (no pink fringe) and trimmed.
"""
import sys, argparse
import numpy as np
from PIL import Image
from scipy import ndimage

ap = argparse.ArgumentParser()
ap.add_argument('sheet'); ap.add_argument('kinds')
ap.add_argument('--out', default='assets/env/village')
ap.add_argument('--start', type=int, default=1)
ap.add_argument('--skip-rows', default='')
ap.add_argument("--grow", type=int, default=14)
ap.add_argument("--boost", type=float, default=1.0)  # >1 thickens faint strokes (cracks)
a = ap.parse_args()

im = np.asarray(Image.open(a.sheet).convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# magenta-ness: red and blue both well above green (the sheet's magenta darkens to the bottom)
mag = np.clip((np.minimum(r, b) - g) / 255.0, 0, 1)
alpha = np.clip(1 - (mag - 0.18) / 0.32, 0, 1)
# despill: pull red/blue down to the green-ish level where the key was partial
rgb = im.copy()
m = np.minimum(r, b)
excess = np.clip(m - g, 0, None)
rgb[..., 0] -= excess; rgb[..., 2] -= excess
rgb = np.clip(rgb, 0, 255)

if a.boost != 1.0:
    alpha = np.clip(alpha * a.boost, 0, 1)
    rgb = rgb * 0.7  # (and darker: a crack is a shadow)
solid = alpha > 0.05
lab, n = ndimage.label(ndimage.binary_dilation(solid, iterations=a.grow))
objs = ndimage.find_objects(lab)
blobs = []
for i, sl in enumerate(objs):
    if sl is None: continue
    area = (lab[sl] == i + 1).sum()
    if area < 3000: continue
    blobs.append((sl, i + 1))
# rows by centre y
blobs.sort(key=lambda t: (t[0][0].start + t[0][0].stop) / 2)
rows = []
for sl, k in blobs:
    cy = (sl[0].start + sl[0].stop) / 2
    if rows and abs(rows[-1][0] - cy) < 80: rows[-1][1].append((sl, k))
    else: rows.append([cy, [(sl, k)]])
kinds = a.kinds.split(',')
skip = {int(s) for s in a.skip_rows.split(',') if s}
ri = 0
counters = {}
for idx, (cy, items) in enumerate(rows):
    if idx + 1 in skip: continue
    kind = kinds[min(ri, len(kinds) - 1)]; ri += 1
    items.sort(key=lambda t: t[0][1].start)
    for sl, k in items:
        counters[kind] = counters.get(kind, a.start - 1) + 1
        mask = (lab[sl] == k)
        al = alpha[sl] * mask
        out = np.dstack([rgb[sl], al[..., None] * 255]).astype(np.uint8)
        ys, xs = np.nonzero(al > 0.02)
        out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        name = f'{a.out}/floor_{kind}_{counters[kind]}.png'
        Image.fromarray(out, 'RGBA').save(name, optimize=True)
        print(name, out.shape[1], 'x', out.shape[0])
