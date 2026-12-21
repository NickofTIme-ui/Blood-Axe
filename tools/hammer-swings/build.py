"""Assemble Oryn's warhammer swing sheets from the fitted cells (art/hammer-swings/out/
c<N>-<i>.png, 696x480, boots at (348, 458)) into assets/sprites/heroes-hd/
oryn-mage-smash<N>.png, and print each pose's crystal position (for data/orynHammerTips.js,
given as if in a 416 cell: x - 140) so the lightning comes out of the hammer head."""
import json
import numpy as np
from PIL import Image
from scipy import ndimage
tips = {}
for c in (1, 2, 3):
    sh = Image.new('RGBA', (696 * 5, 480))
    row = []
    for i in range(5):
        cell = Image.open(f'art/hammer-swings/out/c{c}-{i}.png').convert('RGBA')
        sh.paste(cell, (i * 696, 0))
        A = np.asarray(cell).astype(int)
        r, g, b, a = A[..., 0], A[..., 1], A[..., 2], A[..., 3]
        crystal = (a > 200) & (b > 200) & (b > r + 60) & (g > 90)
        lab, n = ndimage.label(ndimage.binary_closing(crystal, iterations=2))
        if n:
            sz = ndimage.sum(crystal, lab, range(1, n + 1))
            k = int(np.argmax(sz)) + 1
            y, x = ndimage.center_of_mass(lab == k)
            row.append([round(x) - 140, round(y)])
        else:
            row.append(None)
    sh.save(f'assets/sprites/heroes-hd/oryn-mage-smash{c}.png')
    tips[f'smash{c}'] = row
print(json.dumps(tips))
