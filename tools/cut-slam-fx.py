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
# (2026-12-31: the clouds are wider than a quarter of the sheet, so an even grid sliced them with
# straight edges and left slivers in the next frame. Each blast is cut out between the gaps
# round it, and set down on its own impact point and ground line, 4 across and 2 down.)
CUTS = [[0, 489, 967, 1504, W], [0, 608, 1184, 1705, W]]   # the magenta gaps between the blasts
MID = [[269, 759, 1260, 1846], [315, 884, 1427, 1933]]     # where each one hits
GROUND = [344, 684]                                         # each row's ground line, on the sheet
HALF, UP, DOWN = 324, 330, 14
strip = np.zeros(((UP + DOWN) * rows, HALF * 2 * cols, 4), np.uint8)
for k in range(8):
    ro, co = k // cols, k % cols
    l, rr, m = CUTS[ro][co], CUTS[ro][co + 1], MID[ro][co]
    x0, x1 = max(l, m - HALF), min(rr, m + HALF)
    y0, y1 = max(ro * ch, GROUND[ro] - UP), min(H, GROUND[ro] + DOWN)
    c = rgba[ro * ch:(ro + 1) * ch, :, 3].copy(); c[:, x0:x1] = 0
    yy, xx = np.nonzero(c[:, l:rr] > 40)
    assert len(xx) == 0, f'frame {k} clipped: {len(xx)} px, x {l + xx.min()}-{l + xx.max()} y {yy.min()}-{yy.max()}'
    ty = ro * (UP + DOWN) + y0 - (GROUND[ro] - UP); tx = co * HALF * 2 + x0 - (m - HALF)
    strip[ty:ty + y1 - y0, tx:tx + x1 - x0] = rgba[y0:y1, x0:x1]
Image.fromarray(strip, 'RGBA').save(out)
print('cell', HALF * 2, UP + DOWN, 'strip', strip.shape)
