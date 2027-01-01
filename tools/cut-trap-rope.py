# Cuts the deadfall's rope (assets/env/wood/trap_rope.png) from its own ChatGPT painting
# (assets/env/wood/trap_deadfall.png): a 64 px run of the right-hand lashing's twisted rope
# (four twists of 16 px, so it repeats without a seam), centred in a 32 px wide strip, its
# purple keying rim darkened. view/WoodTrapsView.js repeats it along each rope line.
#   python tools/cut-trap-rope.py assets/env/wood/trap_deadfall.png assets/env/wood/trap_rope.png
import sys
from PIL import Image
import numpy as np

src, out = sys.argv[1], sys.argv[2]
a = np.array(Image.open(src).convert('RGBA')).astype(float)
x0, x1 = 700, 728          # the right-hand rope's column (opaque 705..722)
col = a[:, x0:x1, :]
L = 64
best = None
for y in range(0, 112 - L - 4):  # the rope runs clear of the trunk above y 112
    d = np.abs(col[y, :, :3] - col[y + L, :, :3]).mean() + np.abs(col[y + 1, :, :3] - col[y + L + 1, :, :3]).mean()
    if best is None or d < best[0]:
        best = (d, y)
seg = col[best[1]:best[1] + L].copy()
tile = np.zeros((L, 32, 4))
off = (32 - (x1 - x0)) // 2
tile[:, off:off + (x1 - x0)] = seg
rim = ((tile[..., 3] > 0) & (tile[..., 3] < 250)) | ((tile[..., 3] > 0) & (tile[..., 2] > tile[..., 1] + 4))
tile[rim, 0], tile[rim, 1], tile[rim, 2] = 36, 26, 16
Image.fromarray(tile.clip(0, 255).astype(np.uint8)).save(out)
print('cut at y', best[1], '->', out)
