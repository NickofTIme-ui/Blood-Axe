# Cuts a ChatGPT fire sheet painted on black (art/firebolt/raw/*.png) into a clean RGBA strip
# for FX_STRIPS: the fire keeps its paint, black turns to clear, and the dark smoke stays as
# half-clear dark smoke (so over a bright wall it darkens it, as smoke does).
#   python3 -I tools/firebolt/cut-fire.py <in.png> <out.png> <frames> [cell_height]
# Every cell is cropped to the union box of all cells (the animation stays steady), then
# scaled so a cell is cell_height tall (default: as painted).
import sys
import numpy as np
from PIL import Image

src, dst, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
H_OUT = int(sys.argv[4]) if len(sys.argv) > 4 else None
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
H, W, _ = im.shape
lum = im.max(2)
# alpha: black is clear, a little lift of brightness is enough to be solid (fire), smoke in between
a = np.clip((lum - 0.035) / 0.3, 0, 1) ** 0.85
cw = W / n
# union box over all cells
x0, x1, y0, y1 = cw, 0, H, 0
for k in range(n):
    c = a[:, int(k * cw):int((k + 1) * cw)]
    ys, xs = np.nonzero(c > 0.06)
    if not len(xs): continue
    x0, x1, y0, y1 = min(x0, xs.min()), max(x1, xs.max()), min(y0, ys.min()), max(y1, ys.max())
x0, y0 = max(0, x0 - 4), max(0, y0 - 4)
x1, y1 = min(int(cw) - 1, x1 + 4), min(H - 1, y1 + 4)
bw, bh = x1 - x0 + 1, y1 - y0 + 1
rgba = np.dstack([im, a])
rgba = (rgba * 255).round().astype(np.uint8)
s = (H_OUT / bh) if H_OUT else 1
fw, fh = round(bw * s), round(bh * s)
out = Image.new('RGBA', (fw * n, fh), (0, 0, 0, 0))
for k in range(n):
    ox = int(k * cw)
    cell = Image.fromarray(rgba[y0:y1 + 1, ox + x0:ox + x1 + 1])
    # (premultiplied resize, so clear black never bleeds dark rims into the fire)
    if s != 1: cell = cell.resize((fw, fh), Image.LANCZOS, reducing_gap=None)
    out.paste(cell, (k * fw, 0))
out.save(dst)
print(dst, out.size, 'cell', fw, fh)
