#!/usr/bin/env python3
"""rekey-dark-halo.py - take the dark glow off a ChatGPT strip painted on black (Brother Cinder,
Nick 2026-12-25 "lots of black around his outline").

ChatGPT paints a soft dark-brown glow, up to ~15px wide, round every figure on a black sheet.
The boot cutter's black level (14) stops at the glow's outer edge, so the glow stays in as a
solid dark rim, and black pockets closed off by an arm or the flail's chain stay in as black
blobs. This writes an RGBA sheet instead:
  - background = black reached from the edges (same as the boot cutter), plus closed-off
    pockets that are big enough and pure enough black that they can't be paint;
  - the glow (pixels darker than SOFT and smooth, with no painted texture, reached from the
    background through more of the same) and a BAND px edge fade out with their brightness,
    so the glow becomes a thin soft edge instead of a black ring. Nothing is blurred or eroded.
Textured dark paint (dark iron, shadows with detail) is left alone, so he can't turn see-through.

  python tools/rekey-dark-halo.py <in.png> [<out.png>] [--no-pockets]   (out defaults to in)
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

LEVEL, SOFT, BAND, SMOOTH, GLOW_MAX = 14, 64, 3, 9, 8  # GLOW_MAX: no deeper than this into him
POCKET_MIN, POCKET_MEAN = 250, 7    # pocket: at least this many px, this dark on average

args = [a for a in sys.argv[1:] if not a.startswith('--')]
src = args[0]
dst = args[1] if len(args) > 1 else src
im = Image.open(src).convert('RGBA')
a = np.asarray(im).astype(np.float32)
rgb, al = a[..., :3], a[..., 3]
v = rgb.max(2)
dark = (al < 24) | (v < LEVEL)
lab, n = ndimage.label(dark)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(edge)) | (al < 24)
# closed-off pockets: dark (<LEVEL) areas cut off from the edges, opened by a 5px square first
# so thin dark lines (a belt's shading) can't join a pocket onto the body. On this sheet style
# these are the gaps between an arm and the body or the chain and a leg; a strip with dark gore
# holes painted on black (the throat cut's neck stump) passes --no-pockets.
if '--no-pockets' not in sys.argv:
    od = ndimage.binary_opening(dark & ~bg, structure=np.ones((5, 5), bool))
    lab, n = ndimage.label(od)
    idx = np.arange(1, n + 1)
    size = ndimage.sum(od, lab, idx)
    mean = ndimage.mean(v, lab, idx)
    pocket = np.zeros(n + 1, bool)
    pocket[1:] = (size >= POCKET_MIN) & (mean <= POCKET_MEAN)
    grow = ndimage.binary_dilation(pocket[lab], iterations=3) & dark  # its soft rim back to LEVEL
    bg |= grow
else:
    pocket = np.zeros(1, bool)

dist = ndimage.distance_transform_edt(~bg)
# the glow: dark and smooth (painted detail has texture, ChatGPT's glow is a soft ramp), reached
# from the background through more dark smooth pixels, plus a thin band right at the edge
m = ndimage.uniform_filter(v, 5)
sd = np.sqrt(np.maximum(ndimage.uniform_filter(v * v, 5) - m * m, 0))
smooth = (~bg) & (v < SOFT) & (sd < SMOOTH)
lab2, _ = ndimage.label(smooth)
touch = np.unique(lab2[ndimage.binary_dilation(bg) & smooth])
glow = np.isin(lab2, touch[touch > 0])
soft = (glow & (dist <= GLOW_MAX)) | ((~bg) & (dist <= BAND) & (v < SOFT))
alpha = np.where(bg, 0.0, 1.0)
alpha[soft] = (v[soft] / SOFT) ** 2
# keep the edge's colour without a bright rim: premultiplied colour = rgb * (v / SOFT)
k = np.where(alpha > 0, 1.0 / np.sqrt(np.maximum(alpha, 1e-6)), 0)
out = np.clip(rgb * k[..., None], 0, 255)
alpha = np.minimum(alpha * 255, al)
out = np.dstack([out, alpha]).round().astype(np.uint8)
out[out[..., 3] < 8] = 0
Image.fromarray(out, 'RGBA').save(dst)
print(dst, 'pockets', int(pocket.sum()), 'glow px', int(soft.sum()))
