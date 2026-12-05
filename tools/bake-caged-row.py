# Bake a ChatGPT row of N kneeling caged-prisoner poses on flat magenta into N equal cells on
# transparency: magenta keyed out (soft edge, spill pulled), each figure's knees on the cell's
# bottom line and its body's mass on the cell's centre line (so a pose change doesn't hop).
# usage: python tools/bake-caged-row.py src.png out.png N [cellHeight]
import sys
import numpy as np
from PIL import Image
src, out, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
H_OUT = int(sys.argv[4]) if len(sys.argv) > 4 else 300
a = np.asarray(Image.open(src).convert('RGB')).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
# magenta-ness: red and blue both well over green
mag = np.clip((np.minimum(r, b) - g - 60) / 90, 0, 1)
alpha = 1 - mag
# spill: pull the magenta cast off the soft edge
spill = np.clip(np.minimum(r, b) - g, 0, None) * (1 - alpha) 
rgb = a.copy()
lim = np.maximum(g, (r + b) / 2 * 0)  # keep green
rgb[..., 0] = np.where(alpha < 1, np.minimum(r, g + 40), r)
rgb[..., 2] = np.where(alpha < 1, np.minimum(b, g + 30), b)
solid = alpha > 0.5
def runs(v, gap, minlen):
    rs, s = [], None
    for i, c in enumerate(list(v) + [False]):
        if c and s is None: s = i
        if not c and s is not None: rs.append([s, i]); s = None
    m = []
    for q in rs:
        if m and q[0] - m[-1][1] < gap: m[-1][1] = q[1]
        else: m.append(q)
    return [q for q in m if q[1] - q[0] >= minlen]
cols = runs(solid.sum(0) > 2, 10, 30)
while len(cols) > n:
    k = min(range(len(cols) - 1), key=lambda i: cols[i + 1][0] - cols[i][1]); cols[k] = [cols[k][0], cols[k + 1][1]]; del cols[k + 1]
assert len(cols) == n, cols
rgba = np.dstack([rgb, alpha * 255]).clip(0, 255).astype(np.uint8)
pieces = []
for x0, x1 in cols:
    rows = np.where(solid[:, x0:x1].sum(1) > 2)[0]; y0, y1 = rows[0], rows[-1] + 1
    m = solid[y0:y1, x0:x1]
    cx = (np.nonzero(m)[1]).mean()
    pieces.append((x0, x1, y0, y1, cx))
half = int(max(max(cx, (x1 - x0) - cx) for x0, x1, y0, y1, cx in pieces)) + 6
tall = max(y1 - y0 for x0, x1, y0, y1, cx in pieces) + 6
fw, fh = half * 2, tall
strip = Image.new('RGBA', (fw * n, fh), (0, 0, 0, 0))
for i, (x0, x1, y0, y1, cx) in enumerate(pieces):
    piece = Image.fromarray(rgba[y0:y1, x0:x1])
    strip.alpha_composite(piece, (int(i * fw + half - cx), fh - 2 - (y1 - y0)))
s = H_OUT / fh
fw2 = round(fw * s)
strip = strip.resize((fw2 * n, H_OUT), Image.LANCZOS)
# every sheet on the same 220-wide cell, so the game loads them all one way
FW = 220
assert fw2 <= FW, fw2
cells = Image.new('RGBA', (FW * n, H_OUT), (0, 0, 0, 0))
for i in range(n): cells.alpha_composite(strip.crop((i * fw2, 0, (i + 1) * fw2, H_OUT)), (i * FW + (FW - fw2) // 2, 0))
cells.save(out, optimize=True)
print(out, 'frame', FW, 'x', H_OUT)
