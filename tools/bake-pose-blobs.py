# Bake a ChatGPT row of N poses on black into the game's one-row strip of N equal cells, like
# tools/bake-pose-row.py, but cutting each pose out by its own painted shape (connected blobs)
# instead of by columns, so an arm reaching over the next pose's column stays with its owner
# and the neighbour's arm doesn't come along. Used for Mira and her hostage hold at the well
# (stage/WellRescue.js):
#   python tools/bake-pose-blobs.py painted.png out.png N [anchor]
# anchor 'box' (default) centres each pose's box in its cell; 'feet' centres its lowest 6%
# (the feet), so the figure doesn't slide about as its arms swing; 'heel' puts the hindmost
# foot (the left end of that lowest 6%) at the same place in every cell (a pair: the man
# behind stays put while she struggles). Prints each pose's box.
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

src, out, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
anchor = sys.argv[4] if len(sys.argv) > 4 else 'box'
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(np.int32)
solid = a.max(2) > 28
grown = ndimage.binary_dilation(solid, iterations=3)
lab, k = ndimage.label(grown)
sizes = ndimage.sum(grown, lab, range(1, k + 1))
# the poses: every sizeable blob, left to right; two blobs whose boxes overlap or nearly touch
# are one pose (a figure painted in two pieces: a pair who've just come apart) till there are N
objs = ndimage.find_objects(lab)
groups = [[L] for L in range(1, k + 1) if sizes[L - 1] >= 1500]
span = lambda G: (min(objs[L - 1][1].start for L in G), max(objs[L - 1][1].stop for L in G))
groups.sort(key=lambda G: span(G)[0])
while len(groups) > n:
    j = min(range(len(groups) - 1), key=lambda j: span(groups[j + 1])[0] - span(groups[j])[1])
    groups[j:j + 2] = [groups[j] + groups[j + 1]]
assert len(groups) == n, f'expected {n} poses, found {len(groups)}'
owner = np.zeros_like(lab)
for j, G in enumerate(groups):
    for L in G: owner[lab == L] = j + 1
cents = [(sum(span(G)) / 2) for G in groups]
# (crumbs: a flying lock of hair, a spark: to the nearest pose)
taken = {L for G in groups for L in G}
for L in range(1, k + 1):
    if L in taken or sizes[L - 1] < 12: continue
    cx = (objs[L - 1][1].start + objs[L - 1][1].stop) / 2
    j = min(range(n), key=lambda j: abs(cents[j] - cx))
    owner[lab == L] = j + 1
boxes = []
for j in range(n):
    m = (owner == j + 1) & solid
    ys, xs = np.where(m)
    boxes.append((xs.min(), xs.max() + 1, ys.min(), ys.max() + 1, m))
fh = max(b[3] - b[2] for b in boxes) + 8
def lowest(x0, x1, y0, y1, m):  # (the columns of its lowest 6%: the feet)
    lo = m[y1 - max(4, int((y1 - y0) * 0.06)):y1, :]
    return np.where(lo.any(0))[0]
if anchor == 'feet':
    feet = [(lambda xs: (xs.min() + xs.max()) / 2)(lowest(*B)) for B in boxes]
    half = max(max(f - b[0], b[1] - f) for f, b in zip(feet, boxes))
    fw = int(2 * half) + 16
elif anchor == 'heel':
    feet = [lowest(*B).min() for B in boxes]
    left = max(f - b[0] for f, b in zip(feet, boxes)); right = max(b[1] - f for f, b in zip(feet, boxes))
    fw = int(left + right) + 16
else:
    fw = max(b[1] - b[0] for b in boxes) + 16
strip = np.zeros((fh, fw * n, 3), np.uint8)
for j, (x0, x1, y0, y1, m) in enumerate(boxes):
    piece = np.where(m[y0:y1, x0:x1, None], a[y0:y1, x0:x1], 0).astype(np.uint8)
    if anchor == 'feet': dx = j * fw + int(fw / 2 - (feet[j] - x0))
    elif anchor == 'heel': dx = j * fw + 8 + int(left - (feet[j] - x0))
    else: dx = j * fw + (fw - (x1 - x0)) // 2
    dy = fh - 4 - (y1 - y0)
    region = strip[dy:dy + (y1 - y0), dx:dx + (x1 - x0)]
    strip[dy:dy + (y1 - y0), dx:dx + (x1 - x0)] = np.where(m[y0:y1, x0:x1, None], piece, region)
    print(f'pose {j}: box {x0},{y0}-{x1},{y1}')
Image.fromarray(strip).save(out)
print(out, (fw * n, fh), 'cell', fw, fh)
