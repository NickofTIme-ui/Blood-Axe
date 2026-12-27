#!/usr/bin/env python3
"""cut-roof-house.py - key ChatGPT's burning house roof (Nick's old-art sweep, level 1 roofs,
2026-12-15) off its magenta: alpha, magenta fringe softened. TerrainView.drawPaintedRoof draws it
over a big roof block (the slope as the walkable top, the eave and house wall as its front).
Then run tools/square-roof-house.py on it (its slope squared to the block, Nick 2026-12-27).

  python tools/cut-roof-house.py <painting.png>   -> assets/env/village/roof_house.png
"""
import sys
import numpy as np
from PIL import Image

a = np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
# how magenta a pixel is: 1 on the backdrop, 0 on paint (a soft edge, not a cut)
m = np.clip(((np.minimum(r, b) - g) - 70) / 80, 0, 1)
a[..., 3] = 255 * (1 - m)
sp = (r > g + 30) & (b > g + 30)
k = np.where(sp, 0.35, 1)
a[..., 0] = np.where(sp, g + (r - g) * k + (r - g) * 0.25 * (b < r), r)
a[..., 2] = np.where(sp, g + (b - g) * k, b)
a[a[..., 3] < 8] = 0
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save('assets/env/village/roof_house.png', optimize=True)
print('wrote assets/env/village/roof_house.png', a.shape[1], a.shape[0])
