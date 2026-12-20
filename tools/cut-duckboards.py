# Cut the three ChatGPT rotten duckboards (art/duckboard/duckboards-v1.png, on magenta)
# into assets/env/mine/duckboard_1..3.png with clean alpha (magenta keyed, fringe despilled).
import sys
from PIL import Image
import numpy as np
src = sys.argv[1] if len(sys.argv) > 1 else 'art/duckboard/duckboards-v1.png'
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
mag = np.minimum(r, b) - g  # how magenta a pixel is
a = np.clip(1 - (mag - 30) / 70, 0, 1)  # >100: background, <30: solid
# eat one pixel off the edge: the magenta glow left a pink rim
from PIL import ImageFilter
a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))).astype(np.float32) / 255
# despill: pull the magenta cast out of the edge pixels
spill = np.clip(np.minimum(r, b) - g, 0, None) * np.clip(1.6 - a, 0, 1)
out = im.copy()
out[..., 0] -= spill; out[..., 2] -= spill
out = np.clip(out, 0, 255)
rgba = np.dstack([out, a * 255]).astype(np.uint8)
cols = (a > 0.5).sum(0) > 3
# split into runs of columns
runs, x = [], 0
W = len(cols)
while x < W:
    if cols[x]:
        s = x
        while x < W and cols[x]: x += 1
        if x - s > 80: runs.append((s, x))
    x += 1
assert len(runs) == 3, runs
for i, (x0, x1) in enumerate(runs):
    rows = np.where((a[:, x0:x1] > 0.5).sum(1) > 3)[0]
    y0, y1 = rows[0], rows[-1] + 1
    Image.fromarray(rgba[y0:y1, x0:x1]).save(f'assets/env/mine/duckboard_{i + 1}.png', optimize=True)
    print(i + 1, x1 - x0, y1 - y0)
