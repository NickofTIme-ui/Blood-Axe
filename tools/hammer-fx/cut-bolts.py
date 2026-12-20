"""ChatGPT's 6 horizontal hammer bolts (stacked, on black) -> a strip of 6 vertical bolts
like assets/fx/mage-bolts-strip.png (each reaching from the top of its cell to the bottom),
light as alpha. Usage: python tools/hammer-fx/cut-bolts.py <src.png> <out.png>"""
import sys
import numpy as np
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB').transpose(Image.Transpose.ROTATE_270)  # left end -> top
a8 = np.asarray(im).astype(np.float32)
H, W, _ = a8.shape
m = a8.max(axis=2)
a = np.clip((m - 10) * (255 / 235), 0, 255)
rgb = np.clip(a8 * (255 / np.maximum(m, 1)[..., None]), 0, 255)
# columns between bolts: the darkest column near each sixth
ink = (a > 30).sum(axis=0)
cuts = [0]
for b in range(1, 6):
    c = int(b * W / 6); lo, hi = c - W // 24, c + W // 24
    cuts.append(lo + int(np.argmin(ink[lo:hi])))
cuts.append(W)
cw = max(cuts[i + 1] - cuts[i] for i in range(6))
out = np.zeros((H, cw * 6, 4), np.uint8)
for i in range(6):
    x0, x1 = cuts[i], cuts[i + 1]
    xs = np.nonzero(ink[x0:x1])[0]
    mid = (x0 + xs.min() + x0 + xs.max()) // 2 if len(xs) else (x0 + x1) // 2
    for j in range(x0, x1):
        dx = j - mid + cw // 2
        if 0 <= dx < cw:
            out[:, i * cw + dx, :3] = rgb[:, j].astype(np.uint8)
            out[:, i * cw + dx, 3] = a[:, j].astype(np.uint8)
Image.fromarray(out, 'RGBA').save(sys.argv[2])
print(sys.argv[2], out.shape[1], out.shape[0], 'cell', cw)
