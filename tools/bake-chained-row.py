# Bake a ChatGPT row of N chained poses on black into N equal cells, each figure placed so the
# iron cuff on its ankle sits on the cell's centre line; prints the cuff height above the cell bottom.
import sys, json
import numpy as np
from PIL import Image
src, out, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(int)
solid = a.max(2) > 28
def runs(v, gap, minlen):
    rs, s = [], None
    for i, c in enumerate(list(v) + [False]):
        if c and s is None: s = i
        if not c and s is not None: rs.append([s, i]); s = None
    m = []
    for r in rs:
        if m and r[0] - m[-1][1] < gap: m[-1][1] = r[1]
        else: m.append(r)
    return [r for r in m if r[1] - r[0] >= minlen]
cols = runs(solid.sum(0) > 1, 12, 20)
while len(cols) > n:
    k = min(range(len(cols) - 1), key=lambda i: cols[i + 1][0] - cols[i][1]); cols[k] = [cols[k][0], cols[k + 1][1]]; del cols[k + 1]
assert len(cols) == n, cols
r, g, b = a[..., 0], a[..., 1], a[..., 2]
grey = solid & (np.abs(r - g) < 10) & (np.abs(r - b) < 10) & (a.max(2) > 85) & (a.max(2) < 225)
boxes, cuffs = [], []
for x0, x1 in cols:
    rows = np.where(solid[:, x0:x1].sum(1) > 1)[0]; y0, y1 = rows[0], rows[-1] + 1
    lo = y1 - int((y1 - y0) * 0.3)
    m = grey[lo:y1, x0:x1]
    # biggest grey blob column cluster
    W = 36
    c = np.pad(m.astype(int).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    win = c[W:, W:] - c[:-W, W:] - c[W:, :-W] + c[:-W, :-W]
    wy, wx = np.unravel_index(np.argmax(win), win.shape)
    cx = int(wx + W // 2) + x0; cy = int(wy + W // 2) + lo
    boxes.append((x0, x1, y0, y1)); cuffs.append((cx, cy))
half = max(max(cx - x0, x1 - cx) for (x0, x1, _, _), (cx, _) in zip(boxes, cuffs)) + 10
fw = half * 2
top = min(b[2] for b in boxes); bot = max(b[3] for b in boxes); fh = bot - top + 8
strip = Image.new('RGB', (fw * n, fh), (0, 0, 0)); info = []
for i, ((x0, x1, y0, y1), (cx, cy)) in enumerate(zip(boxes, cuffs)):
    piece = im.crop((x0, y0, x1, y1))
    dx = i * fw + half - (cx - x0); dy = fh - 4 - (y1 - y0)
    strip.paste(piece, (dx, dy))
    info.append(round((fh - (dy + cy - y0)) / fh, 3))
strip.save(out)
# as the game's importer cuts it (view/stripImporter.js: anything brighter than 14, the union box over all cells)
S = np.asarray(strip).astype(int).max(2) >= 14
cells = [S[:, i*fw:(i+1)*fw] for i in range(n)]
U = np.zeros_like(cells[0])
for c in cells: U |= c
ys, xs = np.nonzero(U); X0, X1, Y0, Y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
cuffX = round((half - X0) / (X1 - X0), 3)
cuffUp = [round((Y1 - (fh - u * fh)) / (Y1 - Y0), 3) for u in info]
import sys as _s
if len(_s.argv) > 4:
    from PIL import ImageDraw
    d = ImageDraw.Draw(strip)
    for i, u in enumerate(info): d.ellipse((i*fw+half-12, fh-u*fh-12, i*fw+half+12, fh-u*fh+12), outline=(255,0,0), width=4)
    strip.resize((strip.width//3, strip.height//3)).save(_s.argv[4])
print(json.dumps(default=int, obj={'cuffX': cuffX, 'cuffUpBox': cuffUp, 'cell': [fw, fh], 'cuffUp': info, 'cuffs': cuffs, 'figH': [b[3] - b[2] for b in boxes]}))
