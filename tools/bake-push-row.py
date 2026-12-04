# Bake a ChatGPT row of N poses on magenta into a transparent one-row strip of N equal
# cells, feet on the bottom edge and each pose's RIGHTMOST point (the push-bar in his hands)
# at the same x in its cell, so a man pushing a rigid cart keeps his hands on it while his
# body moves. Used for Vincent's push sheet (view/VincentView.js):
#   python tools/bake-push-row.py raw.png out.png N
import sys
import numpy as np
from PIL import Image

src, out, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
a = np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
bg = (r > 150) & (b > 150) & (g < 110) & (np.abs(r - b) < 90)
fg = ~bg
# despill: pull magenta fringe toward neutral
ex = np.clip(np.minimum(r, b) - g, 0, None)
a2 = a.copy()
a2[..., 0] = r - ex
a2[..., 2] = b - ex
# and the outermost pixel ring (half magenta) goes
from PIL import ImageFilter
fg = np.asarray(Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 0
colsum = fg.sum(0) > 2
runs, s = [], None
for i, c in enumerate(list(colsum) + [False]):
    if c and s is None: s = i
    if not c and s is not None: runs.append([s, i]); s = None
runs = [q for q in runs if q[1] - q[0] > 15]
while len(runs) > n:
    k = min(range(len(runs) - 1), key=lambda i: runs[i + 1][0] - runs[i][1])
    runs[k] = [runs[k][0], runs[k + 1][1]]; del runs[k + 1]
assert len(runs) == n, runs
boxes = []
for x0, x1 in runs:
    rows = np.where(fg[:, x0:x1].sum(1) > 0)[0]
    boxes.append((x0, x1, rows[0], rows[-1] + 1))
left = max(bx[1] - bx[0] for bx in boxes)  # widest pose, measured back from its right edge
H = max(bx[3] - bx[2] for bx in boxes)
pad = 6
cw = left + pad * 2
sheet = Image.new('RGBA', (cw * n, H + pad), (0, 0, 0, 0))
rgba = np.dstack([a2, np.where(fg, 255, 0)]).astype(np.uint8)
img = Image.fromarray(rgba, 'RGBA')
for k, (x0, x1, y0, y1) in enumerate(boxes):
    piece = img.crop((x0, y0, x1, y1))
    sheet.paste(piece, (k * cw + pad + left - (x1 - x0), H + pad - (y1 - y0)), piece)
    print(k, (x0, x1, y0, y1))
sheet.save(out)
print('cell', cw, 'x', H + pad)
