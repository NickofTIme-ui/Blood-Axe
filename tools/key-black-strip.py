#!/usr/bin/env python3
"""key-black-strip.py - cut a ChatGPT strip painted on black to alpha (Nick's old-art sweep,
2026-12-16): flood-fills the background from the edges through every near-black pixel (the soft
dark halo ChatGPT leaves round a figure included, which the boot cutter's black level kept as
black specks), then feathers the edge by a pixel. Interior darks the fill can't reach stay.

  python tools/key-black-strip.py <in.png> <out.png> [level=8]
"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, dst = sys.argv[1], sys.argv[2]
level = int(sys.argv[3]) if len(sys.argv) > 3 else 8
a = np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
dark = a.max(2) < level
lab, n = ndimage.label(dark)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(edge))
# closed-off pockets of background (inside a coiled rope, between an arm and the body): big
# enough and pure enough black that they can't be paint
sizes0 = ndimage.sum(dark, lab, range(1, n + 1))
maxv = ndimage.maximum(a.max(2), lab, range(1, n + 1))
pocket = np.zeros(n + 1, bool); pocket[1:] = (sizes0 >= 300) & (maxv <= 5)
bg |= pocket[lab]
# specks: small islands of paint floating in the background (the halo's crumbs)
fg = ~bg
lab2, n2 = ndimage.label(fg)
sizes = ndimage.sum(fg, lab2, range(1, n2 + 1))
keep = np.zeros(n2 + 1, bool); keep[1:] = sizes >= 400
fg = keep[lab2]
alpha = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
out = np.dstack([a.astype(np.uint8), np.asarray(alpha)])
out[np.asarray(alpha) < 8] = 0
Image.fromarray(out, 'RGBA').save(dst, optimize=True)
print(dst, int(fg.sum()))
