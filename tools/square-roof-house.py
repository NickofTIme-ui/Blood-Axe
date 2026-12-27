#!/usr/bin/env python3
"""square-roof-house.py - the burning house roof (roof_house.png) is painted as a trapezoid, its
slope narrowing to the ridge. In the game that slope is the top you walk on, a rectangle as wide
as the block, so at the back corners heroes and the chimney steps stood out over the sky beside
the gable trim (Nick 2026-12-27, "the chimney is floating"). This widens each row of the slope
(ridge, finials and ridge fire with it) so its gable edges run straight down from the ridge to the
eave: the ridge as wide as the wall (WALL), the eave as painted. Rows from the eave down are kept.

  python tools/square-roof-house.py [in.png] [out.png]   (default: assets/env/village/roof_house.png in place)
"""
import sys
import numpy as np
from PIL import Image

src = sys.argv[1] if len(sys.argv) > 1 else 'assets/env/village/roof_house.png'
dst = sys.argv[2] if len(sys.argv) > 2 else src
RIDGE, SPLIT, WALL = 210, 975, (60, 1021)  # (as TerrainView.paintedRoof)
im = Image.open(src).convert('RGBA')
a = np.asarray(im).astype(np.float32)
H, W = a.shape[:2]
A = a[..., 3]
# the slope's painted edges, fitted straight (the barge boards are ragged)
ys = np.arange(RIDGE + 40, SPLIT - 30)
L = np.array([np.where(A[y] > 128)[0].min() for y in ys]); R = np.array([np.where(A[y] > 128)[0].max() for y in ys])
lf = np.polyfit(ys, L, 1); rf = np.polyfit(ys, R, 1)
eL, eR = np.polyval(lf, SPLIT), np.polyval(rf, SPLIT)
pm = a.copy(); pm[..., :3] *= pm[..., 3:4] / 255  # (premultiplied, so no dark fringe)
out = np.zeros_like(pm)
out[SPLIT:] = pm[SPLIT:]
for y in range(SPLIT):
  yy = max(y, RIDGE); t = (yy - RIDGE) / (SPLIT - RIDGE)
  sl, sr = np.polyval(lf, yy), np.polyval(rf, yy)  # painted
  tl, tr = WALL[0] + (eL - WALL[0]) * t, WALL[1] + (eR - WALL[1]) * t  # wanted
  s = (tr - tl) / (sr - sl)
  xt = np.arange(W, dtype=np.float32); xs = sl + (xt - tl) / s  # where each output px reads from
  for c in range(4): out[y, :, c] = np.interp(xs, np.arange(W), pm[y, :, c], left=0, right=0)
al = out[..., 3:4]
out[..., :3] = np.where(al > 0, out[..., :3] * 255 / np.maximum(al, 1e-3), 0)
Image.fromarray(np.clip(out, 0, 255).round().astype(np.uint8)).save(dst)
print('wrote', dst, 'ridge stretch', round((WALL[1] - WALL[0]) / (np.polyval(rf, RIDGE) - np.polyval(lf, RIDGE)), 3))
