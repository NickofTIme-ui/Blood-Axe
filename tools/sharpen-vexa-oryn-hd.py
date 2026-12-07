#!/usr/bin/env python3
"""sharpen-vexa-oryn-hd.py - bring Vexa's and Oryn's later painted poses up to the
crispness of their own first (October) sheets.

Nick, 2026-12-07: "vexa and oryn ... they dont seem as sharp". Their October sheets
(vexa idle/run/combo1, oryn idle/hover/combo1) measure ~85-98 on the edge-detail score
below; the poses baked in later from ChatGPT strips (Nov 4-26: Vexa's breathing idle,
rush, cuts...; Oryn's finishers, bolt, hoverU/D...) score ~48-78, and Rurik's sharpened
sheets ~86-104, so beside him they read soft. Same alpha-weighted unsharp mask as
tools/sharpen-rurik-hd.py, minus its magenta defringe (it would eat Vexa's purple cape
and Oryn's purple sparks), with the amount chosen per sheet so each lands on TARGET.
Sheets already at or above SKIP are left alone. Alpha is never touched.

Run once from the repo root. Re-running does nothing to sheets already raised past SKIP.
"""
import glob
import numpy as np
from PIL import Image

TARGET, SKIP, RADIUS = 90.0, 80.0, 1.4

def gauss(img, sigma):
    r = max(1, int(sigma * 3)); x = np.arange(-r, r + 1)
    k = np.exp(-x * x / (2 * sigma * sigma)); k /= k.sum(); out = img
    for axis in (0, 1):
        pad = [(0, 0)] * out.ndim; pad[axis] = (r, r)
        p = np.pad(out, pad, mode='edge'); acc = np.zeros_like(out)
        for i, w in enumerate(k):
            sl = [slice(None)] * out.ndim; sl[axis] = slice(i, i + out.shape[axis]); acc += w * p[tuple(sl)]
        out = acc
    return out

def score(rgb, alpha):
    g = rgb.mean(-1); al = alpha > 250
    lap = np.abs(4 * g[1:-1, 1:-1] - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:])
    m = al[1:-1, 1:-1] & al[:-2, 1:-1] & al[2:, 1:-1] & al[1:-1, :-2] & al[1:-1, 2:]
    return float(lap[m].mean()) if m.any() else 0.0

files = sorted(glob.glob('assets/sprites/heroes-hd/vexa-*.png') + glob.glob('assets/sprites/heroes-hd/oryn-*.png'))
for f in files:
    a = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)
    rgb, A = a[..., :3], a[..., 3]; al = A[..., None] / 255.0
    s0 = score(rgb, A)
    if s0 >= SKIP:
        print(f'keep      {f} {s0:.1f}'); continue
    ba = gauss(al, RADIUS); detail = rgb - gauss(rgb * al, RADIUS) / np.maximum(ba, 1e-4)
    lo, hi = 0.0, 3.0
    for _ in range(18):  # bisect the amount that lands on TARGET
        amt = (lo + hi) / 2
        out = np.where(al > 0, np.clip(rgb + amt * detail, 0, 255), rgb)
        if score(out, A) < TARGET: lo = amt
        else: hi = amt
    out = np.where(al > 0, np.clip(rgb + hi * detail, 0, 255), rgb)
    res = np.concatenate([out, a[..., 3:4]], -1).round().astype(np.uint8)
    Image.fromarray(res, 'RGBA').save(f, optimize=True)
    print(f'sharpened {f} {s0:.1f} -> {score(out, A):.1f} (amount {hi:.2f})')
