# cut-hit-fx.py — Cuts ChatGPT's five hit effects (art/hit-fx/*-raw.png, 2027-01-01) into assets/fx/.
#   python tools/cut-hit-fx.py      (from the repo root)
# The light ones were painted on black: their light becomes the see-through. The blade and the
# dust were painted on magenta: keyed, and un-mixed off it so no pink edge is left.
import numpy as np
from PIL import Image, ImageFilter
RAW, OUT = 'art/hit-fx/%s-raw.png', 'assets/fx/%s.png'
load = lambda n: np.asarray(Image.open(RAW % n).convert('RGB')).astype(np.float32)

def light(a):
    k = a.max(2); k = np.where(k < 7, 0, k)
    return np.dstack([np.clip(a / np.maximum(k, 1)[..., None] * 255, 0, 255), k])

def keyed(a):
    mag = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    al = np.clip((225 - mag) / 130, 0, 1)
    f = np.clip((a - (1 - al[..., None]) * np.array([255, 0, 255])) / np.maximum(al, .02)[..., None], 0, 255)
    f[..., 2] = np.minimum(f[..., 2], f[..., 1] * 1.06 + 4)   # nothing here is more blue than green
    al = np.where(al < .06, 0, al)
    return np.dstack([f, al * 255])

def shrink(rgba, size):   # (premultiplied, so the clear part's colour can't bleed into the edge)
    a = rgba[..., 3:] / 255
    p = np.dstack([rgba[..., :3] * a, rgba[..., 3]]).round().astype(np.uint8)
    chans = [np.asarray(Image.fromarray(p[..., i]).resize(size, Image.LANCZOS)).astype(np.float32) for i in range(4)]
    al = chans[3]
    return np.dstack([np.clip(c / np.maximum(al, 1) * 255, 0, 255) for c in chans[:3]] + [al])

def save(rgba, name):
    Image.fromarray(rgba.round().astype(np.uint8), 'RGBA').save(OUT % name)
    print(name, rgba.shape[1], 'x', rgba.shape[0])

# 1. the archers' aim line: 96 rows round its core
a = load('aimline'); mid = int(round((a[:, 900].max(1) * np.arange(len(a))).sum() / a[:, 900].max(1).sum()))
a = light(a[mid - 48:mid + 48])
ramp = np.clip(np.arange(a.shape[1]) / 90, 0, 1)              # (its glint eased in: painted, it starts in a straight cut)
a[..., 3] *= ramp * ramp * (3 - 2 * ramp)
save(a, 'aim-line')

# 2. the point out of a man's back: the blade's middle line at half height, drips and all
a = keyed(load('blade')); ys = np.where(a[:, 1000, 3] > 128)[0]; mid = (ys[0] + ys[-1]) // 2
low = np.where(a[..., 3].max(1) > 60)[0][-1]; half = low - mid + 4; right = np.where(a[..., 3].max(0) > 60)[0][-1] + 1
c = a[mid - half:mid + half, 2:right]
save(shrink(c, (384, round(c.shape[0] * 384 / c.shape[1]))), 'impale-tip')

# 3. the dust ring: six frames, 2 across and 3 down, every ring on the middle of its cell
a = keyed(load('dustring'))
L = a[..., :3].mean(2)                                        # its pink turned to the road's dust
for i, k in enumerate((1.13, 1.0, .82)): a[..., i] = np.clip(L * k, 0, 255)
CW, CH = 768, 216
sheet = np.zeros((CH * 3, CW * 2, 4), np.float32)
for r in range(3):
    for q in range(2):
        cell = a[r * 341:(r + 1) * 341, q * 768:(q + 1) * 768]
        ys, xs = np.where(cell[..., 3] > 60)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        ty, tx = r * CH + (CH - (y1 - y0)) // 2, q * CW + (CW - (x1 - x0)) // 2
        sheet[ty:ty + y1 - y0, tx:tx + x1 - x0] = cell[y0:y1, x0:x1]
save(sheet, 'dust-ring-strip')

# 4. the shock crescent: its circle on the middle of the picture, reaching 198 of 240 px out
a = light(load('crescent')); ys, xs = np.where(a[..., 3] > 24)
cy, rad = (ys.min() + ys.max()) / 2, (ys.max() - ys.min()) / 2
cx = xs.max() - rad; h = int(rad * 240 / 198)
pad = np.pad(a, ((h, h), (h, h), (0, 0)))
x, y = int(cx), int(cy)
c = shrink(pad[y:y + 2 * h, x:x + 2 * h], (480, 480))
# (drawn ~60-140 px across and gone in a few frames: its hair-thin strokes need more body)
fat = np.asarray(Image.fromarray(c[..., 3].round().astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32)
c[..., 3] = np.clip(c[..., 3] * 1.5 + fat * .9, 0, 255); c[..., :3] = np.maximum(c[..., :3], (245, 240, 230))
save(c, 'shock-crescent')

# 5. King Hakon's burning arc (its middle and reach: view/KingView.js FIRE)
save(shrink(light(load('firearc'))[40:760], (768, 360)), 'hakon-arc')
