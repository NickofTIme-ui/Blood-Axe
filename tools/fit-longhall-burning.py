# Fits ChatGPT's repaint of the Longhall with its whole roof and both eaves on fire (2026-12-04,
# made from a screenshot of assets/env/village/longhall.png, so it comes back as a smaller copy
# on a light grey panel inside a black frame) onto the old picture's canvas: the grey cut away
# (flood-filled from the panel's edges, edges softened), the hall scaled so its dragon-head
# prows span the old ones and its foot stands on the old foot line.
#   python tools/fit-longhall-burning.py <chatgpt png> assets/env/village/longhall.png <out png>
import sys
from collections import deque
from PIL import Image, ImageFilter
import numpy as np

src, old_path, out = sys.argv[1:4]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
H, W, _ = im.shape
# the grey panel: the bright box inside the black frame
bright = im.min(axis=2) > 150
rows = np.nonzero(bright.mean(axis=1) > 0.3)[0]; cols = np.nonzero(bright.mean(axis=0) > 0.3)[0]
y0, y1, x0, x1 = rows.min(), rows.max(), cols.min(), cols.max()
p = im[y0:y1 + 1, x0:x1 + 1]
h, w, _ = p.shape
grey = p[2:8, 2:8].reshape(-1, 3).mean(axis=0)
dist = np.sqrt(((p - grey) ** 2).sum(axis=2))
sat = p.max(axis=2) - p.min(axis=2)
near = (dist < 30) & (sat < 14)
bg = np.zeros((h, w), bool)
q = deque()
for x in range(w):
    for y in (0, h - 1):
        if near[y, x]: bg[y, x] = True; q.append((y, x))
for y in range(h):
    for x in (0, w - 1):
        if near[y, x] and not bg[y, x]: bg[y, x] = True; q.append((y, x))
while q:
    y, x = q.popleft()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ny, nx = y + dy, x + dx
        if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and near[ny, nx]:
            bg[ny, nx] = True; q.append((ny, nx))
alpha = Image.fromarray(np.where(bg, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
rgba = Image.fromarray(p.astype(np.uint8)).convert('RGBA'); rgba.putalpha(alpha)
a = np.asarray(alpha) > 128
ys, xs = np.nonzero(a)
nx0, nx1, ny1 = xs.min(), xs.max(), ys.max()
old = Image.open(old_path)
oa = np.asarray(old)[..., 3] > 200
# the old hall's prows and foot (the smoke plume, top right, left out: below its rows)
oys, oxs = np.nonzero(oa[250:, :]); ox0, ox1, oy1 = oxs.min(), oxs.max(), oys.max() + 250
s = (ox1 - ox0) / (nx1 - nx0)
scaled = rgba.resize((round(w * s), round(h * s)), Image.LANCZOS)
canvas = Image.new('RGBA', old.size, (0, 0, 0, 0))
canvas.alpha_composite(scaled, (round(ox0 - nx0 * s), round(oy1 - ny1 * s)))
canvas.save(out, optimize=True)
print('panel', (x0, y0, x1, y1), 'scale', round(s, 3), 'old', (ox0, ox1, oy1), 'new', (nx0, nx1, ny1))
