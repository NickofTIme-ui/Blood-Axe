# cut-slam-fx.py — Cuts ChatGPT's jump + Y slam sheet (art/slam-fx/slam-quake-raw.png, 4 x 2 cells on
# magenta) into assets/fx/slam-quake-strip.png: keyed, un-mixed off the magenta, pink edges
# turned back to dust brown, one shared box so the ground line holds.
#   python tools/cut-slam-fx.py art/slam-fx/slam-quake-raw.png assets/fx/slam-quake-strip.png
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.int16)
H, W, _ = im.shape
cols, rows = 4, 2
cw, ch = W // cols, H // rows
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# magenta-ness: r and b high, g low
mag = np.minimum(r, b) - g  # 255 for pure magenta
a = np.clip((235 - mag) / 140.0, 0, 1)
# also anything with green well above min(r,b) is solid
a = np.where(g > np.minimum(r, b) + 10, 1.0, a)
M = np.array([255, 0, 255])
F = im.astype(np.float32)
aa = np.maximum(a, 1e-3)[..., None]
F = (F - (1 - aa) * M) / aa
F = np.clip(F, 0, 255)
# despill: dust is brown (R>G>B), stone grey, sparks orange: never more blue than green,
# never far redder than the green allows
gch = F[..., 1]
F[..., 2] = np.minimum(F[..., 2], gch * 1.02 + 2)
F[..., 0] = np.minimum(F[..., 0], gch * 1.3 + 30)
# the painted dust's edges came out pink off the magenta: anything redder than dust that isn't a
# hot spark goes back to a dust brown of the same lightness
R, G, B = F[..., 0], F[..., 1], F[..., 2]
hot = (R > 190) & (G > 105) & (B < G * 0.8)
pink = ((R - G) > 10) & ~hot
L = (R + G + B) / 3.0
for i, k in enumerate((1.10, 0.97, 0.82)):
    F[..., i] = np.where(pink, np.clip(L * k, 0, 255), F[..., i])
alpha = (a * 255).astype(np.uint8)
alpha[alpha < 12] = 0
rgba = np.dstack([F.astype(np.uint8), alpha])
cells = [rgba[(k // cols) * ch:(k // cols + 1) * ch, (k % cols) * cw:(k % cols + 1) * cw] for k in range(8)]
# union box, then each cell keeps the same box (ground lines align)
ys, xs = [], []
for c in cells:
    yy, xx = np.nonzero(c[..., 3] > 0)
    ys += [yy.min(), yy.max()]; xs += [xx.min(), xx.max()]
y0, y1, x0, x1 = max(0, min(ys) - 2), min(ch, max(ys) + 3), max(0, min(xs) - 2), min(cw, max(xs) + 3)
# symmetric round the cell centre so the impact point stays in the middle
half = max(cw // 2 - x0, x1 - cw // 2)
x0, x1 = max(0, cw // 2 - half), min(cw, cw // 2 + half)
strip = np.concatenate([c[y0:y1, x0:x1] for c in cells], axis=1)
Image.fromarray(strip, 'RGBA').save(out)
print('cell', x1 - x0, y1 - y0, 'strip', strip.shape)
