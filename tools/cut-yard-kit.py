#!/usr/bin/env python3
"""cut-yard-kit.py - cut ChatGPT's sheet of gate-yard gear (2026-12-24: weapon rack, field tent,
war banner, side by side on magenta) into assets/env/gates/decor_<name>.png with soft, clean edges.

  python3 tools/cut-yard-kit.py <sheet.png> [out dir=assets/env/gates]
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, out = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'assets/env/gates')
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
pink = np.clip((np.minimum(r, b) - g) / 255, 0, 1)  # how much of the pixel is magenta
alpha = np.clip(1 - (pink - 0.12) / 0.6, 0, 1)
# take the magenta back out of what's left
spill = np.maximum(np.minimum(r, b) - g, 0)
near = nd.binary_dilation(alpha < 0.5, iterations=3)
rgb = np.stack([np.where(near, r - spill, r), g, np.where(near, b - spill, b)], -1)
rgb = np.clip(rgb, 0, 255)
lab, n = nd.label(nd.binary_dilation(alpha > 0.3, iterations=8))
size = nd.sum(alpha > 0.3, lab, range(1, n + 1))
big = sorted(np.argsort(-size)[:3] + 1, key=lambda i: nd.center_of_mass(lab == i)[1])
for name, i in zip(['rack', 'tent', 'banner'], big):
    m = lab == i
    ys, xs = np.where(m & (alpha > 0.3))
    y0, y1, x0, x1 = max(0, ys.min() - 2), ys.max() + 3, max(0, xs.min() - 2), xs.max() + 3
    im = np.dstack([rgb, np.where(m, alpha, 0) * 255])[y0:y1, x0:x1].astype(np.uint8)
    Image.fromarray(im, 'RGBA').save(f'{out}/decor_{name}.png')
    print(name, im.shape[1], im.shape[0])
