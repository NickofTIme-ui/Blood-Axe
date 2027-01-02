# bake-dropcage.py: the Iron Gates' falling cages (Nick 2027-01-02, of the slanted gates: "sideways
# looking gate not even even with the ground"). Cuts ChatGPT's two pictures (on magenta, square on) into
#   dropcage.png       the spiked iron cage, spike tips on the picture's bottom edge
#   dropcage_mark.png  the smashed flagstones it lands on, darkened and feathered into the floor
# Kept at more than twice the size it's drawn at (view/GatesFoesView.js CAGE): never softer than
# the level round it.
# usage: python3 -I tools/bake-dropcage.py art/deadly-gates/cage-sheet-raw.png art/deadly-gates/cage-mark-raw.png assets/env/gates
import sys, numpy as np
from PIL import Image
src, marksrc, out = sys.argv[1:4]
def key(path):
  im = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
  m = np.clip(np.minimum(im[..., 0], im[..., 2]) - im[..., 1], 0, 255)
  a = np.clip(1 - (m - 30) / 150, 0, 1)
  aa = np.maximum(a, 1e-3)[..., None]
  col = np.clip((im - (1 - aa) * np.array([255, 0, 255], np.float32)) / aa, 0, 255)
  spill = np.clip(np.minimum(col[..., 0], col[..., 2]) - col[..., 1] - 4, 0, None)
  col[..., 0] -= spill; col[..., 2] -= spill
  a[a < 0.08] = 0
  return np.dstack([col, a * 255])
sheet = key(src)
# the cage: left of the widest empty run of columns
full = np.where((sheet[..., 3] > 76).sum(0) > 3)[0]
k = int(np.argmax(np.diff(full)))
L = (full[0], full[k] + 1) # (the floor strip painted beside it isn't used: the second picture is better)
def piece(x0, x1, sheet=sheet):
    p = sheet[:, max(0, x0 - 2):x1 + 2]
    rows = np.where((p[..., 3] > 76).sum(1) > 2)[0]
    return p[rows[0]:rows[-1] + 1].copy()
def save(arr, name, w):
    i = Image.fromarray(arr.clip(0, 255).astype(np.uint8), 'RGBA')
    h = round(i.height * w / i.width)
    i.resize((w, h), Image.LANCZOS).save(f'{out}/{name}', optimize=True)
    print(name, i.size, '->', (w, h))
# the cage is painted as one flat face: give it its back wall, so it reads as a box. The bars, bands
# and spikes again behind the front ones, further off (a little narrower, higher up) and in the dark.
front = piece(*L)
H, W = front.shape[:2]
CAP = round(H * 0.285)                     # (the bottom of the roof's rim: bars from here down)
body = Image.fromarray(front[CAP:].clip(0, 255).astype(np.uint8), 'RGBA')
bw, bh = round(W * 0.86), round((H - CAP) * 0.93)
body = np.asarray(body.resize((bw, bh), Image.LANCZOS)).astype(np.float32)
body[..., :3] *= 0.36
back = np.zeros_like(front)
bx, by = (W - bw) // 2, CAP - round(H * 0.02)
back[by:by + bh, bx:bx + bw] = body
back[:CAP, :, 3] = 0
box = Image.alpha_composite(Image.fromarray(back.clip(0, 255).astype(np.uint8), 'RGBA'), Image.fromarray(front.clip(0, 255).astype(np.uint8), 'RGBA'))
save(np.asarray(box).astype(np.float32), 'dropcage.png', 400)
ms = key(marksrc)
full = np.where((ms[..., 3] > 76).sum(0) > 3)[0]
mark = piece(full[0], full[-1] + 1, ms)
h, w = mark.shape[:2]
y, x = np.mgrid[0:h, 0:w]
# (worn away from the middle out, along a lumpy line, never a box: twelve of them lie on that floor)
ang = np.arctan2((y - h / 2) / h, (x - w / 2) / w)
r = np.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2))
lump = 0.93 + 0.09 * np.sin(ang * 5 + 1) + 0.06 * np.sin(ang * 11 + 2.2)
mark[..., 3] *= np.clip((lump - r) / 0.28, 0, 1)
mark[..., :3] *= 0.95
save(mark, 'dropcage_mark.png', 440)
