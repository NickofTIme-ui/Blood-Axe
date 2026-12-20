"""Cut a ChatGPT glow sheet (painted on black, frames in one row, evenly spaced but
possibly overlapping their neighbours) into an equal-cell strip.

Usage: python tools/hammer-fx/cut-glow.py <src.png> <out.png> <frames> [cell_w] [cell_h] [anchor centre|bottom]

Every lit blob (light joined by a small dilation) goes to the frame whose evenly spaced
centre is nearest its centroid, so touching frames separate cleanly. Light becomes alpha
(brightest channel), colour un-premultiplied: drawn additively like the other mage FX.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

src, out, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
m = im.max(axis=2)
a = np.clip((m - 10) * (255 / 235), 0, 255)
rgb = np.clip(im * (255 / np.maximum(m, 1)[..., None]), 0, 255)
on = a > 8
lab, k = ndi.label(ndi.binary_dilation(on, iterations=3))
cent = ndi.center_of_mass(on, lab, range(1, k + 1))
step = W / n
owner = np.zeros(k + 1, int) - 1
for i, c in enumerate(cent):
    if np.isnan(c[1]):
        continue
    owner[i + 1] = min(n - 1, max(0, int(c[1] // step)))
fr = owner[lab]
# a blob that spans two slots (two frames touching): split it per pixel at the
# thinnest column between the two slot centres
slot = np.minimum(n - 1, (np.arange(W) // step).astype(int))
for i in range(1, k + 1):
    ys, xs = np.nonzero(lab == i)
    if xs.max() - xs.min() < step * 0.9:
        continue
    cols = np.bincount(xs - xs.min(), minlength=xs.max() - xs.min() + 1)
    cut = {}
    for b in range(1, n):
        bx = b * step
        lo, hi = int(bx - step * 0.35), int(bx + step * 0.35)
        lo, hi = max(lo, xs.min()), min(hi, xs.max())
        if hi <= lo:
            continue
        seg = cols[lo - xs.min(): hi - xs.min()]
        cut[b] = lo + int(np.argmin(seg))
    f = np.zeros_like(xs)
    for b, c in cut.items():
        f += (xs >= c)
    base = int(xs.min() // step)
    lim = np.array([cut.get(b, b * step) for b in range(1, n)])
    fr[ys, xs] = np.searchsorted(lim, xs, side='right')
boxes = []
for f in range(n):
    mk = (fr == f) & on
    ys, xs = np.nonzero(mk)
    boxes.append((mk, ys, xs))
cx = [(f + 0.5) * step for f in range(n)]
# centre each frame on its own slot centre (the sheet keeps one centre point)
half = max(max(abs(xs.max() - c), abs(xs.min() - c)) for (mk, ys, xs), c in zip(boxes, cx) if len(xs)) + 4
cw = int(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4] else int(2 * half)
y0 = min(ys.min() for _, ys, _ in boxes if len(ys)) - 4
y1 = max(ys.max() for _, ys, _ in boxes if len(ys)) + 4
ch = int(sys.argv[5]) if len(sys.argv) > 5 and sys.argv[5] else int(y1 - y0)
anchor = sys.argv[6] if len(sys.argv) > 6 else 'centre'
strip = np.zeros((ch, cw * n, 4), np.uint8)
for f, (mk, ys, xs) in enumerate(boxes):
    if not len(xs):
        continue
    sx0 = int(round(cx[f] - cw / 2))
    sy0 = int(y1 - ch) if anchor == 'bottom' else int((y0 + y1) / 2 - ch / 2)
    for yy in range(ch):
        sy = sy0 + yy
        if sy < 0 or sy >= H:
            continue
        xa, xb = max(0, sx0), min(W, sx0 + cw)
        row = mk[sy, xa:xb]
        strip[yy, f * cw + (xa - sx0): f * cw + (xb - sx0), :3] = rgb[sy, xa:xb].astype(np.uint8)
        strip[yy, f * cw + (xa - sx0): f * cw + (xb - sx0), 3] = np.where(row, a[sy, xa:xb], 0).astype(np.uint8)
Image.fromarray(strip, 'RGBA').save(out)
print(out, strip.shape[1], strip.shape[0], 'cell', cw, ch, [len(b[1]) for b in boxes])
