#!/usr/bin/env python3
"""cut-ledge-kit.py - cut ChatGPT's ledge-kit sheet (Nick's old-art sweep, 2026-12-14) into the
four pieces TerrainView.ledgeKit draws over a raised stone block: the coping lip (top band),
then the broken left end, a rubble pile and the broken right end (bottom band), on magenta.
Keys the magenta out (alpha), softens the magenta fringe, and fades each end's inner side and
the lip's bottom so they melt into the block's own painted stone.

  python tools/cut-ledge-kit.py <sheet.png> <theme> [kit=ledge]   -> assets/env/<theme>/surf_<kit>_*.png
  (kit 'siege': the Ascent's battery rampart, TerrainView.ledgeKit's second kit)
"""
import sys
import numpy as np
from PIL import Image

src, theme = sys.argv[1], sys.argv[2]
kit = sys.argv[3] if len(sys.argv) > 3 else 'ledge'
a = np.asarray(Image.open(src).convert('RGBA')).astype(float)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
mag = (r > 150) & (b > 150) & (g < 120)
a[mag, 3] = 0
sp = (r > g + 40) & (b > g + 40) & ~mag
a[sp, 0] = g[sp] + (r[sp] - g[sp]) * 0.5
a[sp, 2] = g[sp] + (b[sp] - g[sp]) * 0.5
fg = a[..., 3] > 0


def runs(mask, gap=5):
    idx = np.where(mask)[0]
    out, s, p = [], idx[0], idx[0]
    for x in idx[1:]:
        if x > p + gap:
            out.append((s, p)); s = x
        p = x
    out.append((s, p))
    return out


bands = [bd for bd in runs(fg.any(1)) if bd[1] - bd[0] > 40]
assert len(bands) == 2, f'expected a top and a bottom band, got {bands}'
(ty0, ty1), (by0, by1) = bands


def crop(x0, x1, y0, y1):
    sub = fg[y0:y1 + 1, x0:x1 + 1]
    ys = np.where(sub.any(1))[0]; xs = np.where(sub.any(0))[0]
    return a[y0 + ys[0]:y0 + ys[-1] + 1, x0 + xs[0]:x0 + xs[-1] + 1].copy()


tx = runs(fg[ty0:ty1 + 1].any(0))
lip = crop(tx[0][0], tx[-1][1], ty0, ty1)
parts = [p for p in runs(fg[by0:by1 + 1].any(0)) if p[1] - p[0] > 40]
assert len(parts) == 3, f'expected three bottom pieces, got {parts}'
endL, rubble, endR = (crop(x0, x1, by0, by1) for x0, x1 in parts)
H = lip.shape[0]; f = int(H * 0.35)
lip[H - f:, :, 3] *= np.linspace(1, 0, f)[:, None]
for end, inner in ((endL, 'right'), (endR, 'left')):
    W = end.shape[1]; f = int(W * 0.4); ramp = np.linspace(1, 0, f)
    if inner == 'right': end[:, W - f:, 3] *= ramp[None, :]
    else: end[:, :f, 3] *= ramp[::-1][None, :]
for name, img in (('lip', lip), ('endL', endL), ('endR', endR), ('rubble', rubble)):
    out = f'assets/env/{theme}/surf_{kit}_{name}.png'
    Image.fromarray(img.clip(0, 255).astype('uint8')).save(out)
    print(out, img.shape[1], 'x', img.shape[0])
