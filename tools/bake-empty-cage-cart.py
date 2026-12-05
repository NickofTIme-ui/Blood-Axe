# Make the Gallows Wood cage cart's empty locked half and its bars-only front layer (2026-12-05,
# thread "Animate the caged prisoners") from ChatGPT's painted cage_wenna sheet: Old Wenna is
# lifted out of the door (the back wall seen through the broken-open half fills where she knelt),
# then everything inside the cage's openings that isn't a bar is cut away for the front layer, so
# the animated prisoners (assets/sprites/npc/caged_*.png) kneel between the two.
# usage: python tools/bake-empty-cage-cart.py assets/env/wood/cage_wenna.webp assets/env/wood/
import sys
import numpy as np
from PIL import Image, ImageFilter
src, outdir = sys.argv[1], sys.argv[2]
sheet = Image.open(src).convert('RGBA')
W, H = sheet.size; half = W // 2
a = np.asarray(sheet).astype(float)
lock = a[:, :half].copy(); broke = a[:, half:]
lum = lambda x: x[..., :3].max(2)
# the door's opening and its bars (painted ones, measured on the sheet)
DX0, DX1, DY0, DY1 = 303, 472, 188, 492
BARS_X = [(323, 339), (374, 390), (428, 445)]
RAILS_Y = [(168, 192), (330, 355), (453, 478)]
yy, xx = np.mgrid[0:H, 0:half]
door = (xx >= DX0) & (xx < DX1) & (yy >= DY0) & (yy < DY1)
bar = np.zeros_like(door)
for x0, x1 in BARS_X: bar |= (xx >= x0) & (xx < x1)
for y0, y1 in RAILS_Y: bar |= (yy >= y0) & (yy < y1)
hole = door & ~bar
# the back wall where she knelt: the same spot behind the broken-open door, shifted clear of its
# hinge, darkened to the cage's own shadowed inside
SHIFT = 22
src_px = np.roll(broke, -SHIFT, axis=1)
inside = lum(lock)[110:505, 110:262]
target = np.median(inside[inside < 60])
fill = src_px.copy()
fl = lum(fill)[hole]
gain = target / max(1, np.median(fl))
fill[..., :3] *= min(1.0, gain) * 0.95
lock[hole] = fill[hole]
lock[hole, 3] = 255
# her hands round two of the door's bars: those bar lengths painted over with the same bars'
# clear stretch higher up
for x0, x1 in BARS_X[1:]:
    lock[290:332, x0 - 3:x1 + 3] = lock[230:272, x0 - 3:x1 + 3]
empty = Image.fromarray(lock.clip(0, 255).astype(np.uint8))
# the front layer: inside the cage's openings, only the bars (lit iron/wood) stay
WX0, WX1, WY0, WY1 = 104, 712, 104, 512
win = (xx >= WX0) & (xx < WX1) & (yy >= WY0) & (yy < WY1)
dark = Image.fromarray(((lum(lock) < 52) & win).astype(np.uint8) * 255)
# opening (erode then dilate) drops dark specks on the bars; a closing fills bar-shadow gaps
dark = dark.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(9))
dark = np.asarray(dark) > 127
cut = (dark | hole) & win
alpha = lock[..., 3].copy()
alpha[cut] = 0
soft = np.asarray(Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(float)
front = lock.copy(); front[..., 3] = np.minimum(lock[..., 3], np.where(cut, soft, 255))
Image.fromarray(front.clip(0, 255).astype(np.uint8)).save(outdir + 'cage_cart_bars.webp', quality=90)
# the empty cart keeps its broken-open twin beside it, as the painted pair it came from
pair = Image.new('RGBA', (W, H)); pair.paste(empty, (0, 0)); pair.paste(sheet.crop((half, 0, W, H)), (half, 0))
pair.save(outdir + 'cage_empty.webp', lossless=False, quality=90)
print('ok', gain)
