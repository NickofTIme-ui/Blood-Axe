#!/usr/bin/env python3
"""cut-gatehouse-climb.py - the Iron Gates' gatehouse steps (level 5) as one painting.

ChatGPT painted the two steps either side of the murder pit as two pictures on magenta
(2026-12-25). This cuts them out, lays each on the level's own ledges (every floor's front edge
exactly where feet land: data/stageGates.js `terrain`) and adds the shadow they throw on the
street. The pit between them stays clear: the game draws it, and the planks over it.

  python3 tools/cut-gatehouse-climb.py <left.png> <right.png> [out=assets/env/gates/climb_gatehouse.png]
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

left, right = sys.argv[1:3]
out = sys.argv[3] if len(sys.argv) > 3 else 'assets/env/gates/climb_gatehouse.png'
X0, X1, Y0, Y1 = 1630, 2970, 40, 580  # the stage's `climbs` rectangle
K, SS = 2, 2                          # px to one of the world (the game draws at 2x), supersampled
LANE = 232                            # the street's back edge on screen

# Per picture: x anchors (picture px -> world), and per ledge its y anchors: the floor's back
# edge, its front lip, the foot of the wall. The first ledge ends where the second starts.
PARTS = [
    (left, [(55, 1750), (600, 1950), (1155, 2150)],
     [[(258, 180), (1012, 460), (1243, 544)], [(67, 110), (810, 390), (1243, 544)]]),
    (right, [(50, 2360), (899, 2700), (1278, 2850)],
     [[(60, 110), (738, 390), (1134, 544)], [(237, 180), (918, 460), (1134, 544)]]),
]


def cut(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    pink = np.clip((np.minimum(r, b) - g) / 255, 0, 1)
    alpha = np.clip(1 - (pink - 0.10) / 0.5, 0, 1)
    lab, n = nd.label(alpha > 0.4)  # (only the ledges: no specks)
    main = 1 + int(np.argmax(nd.sum(alpha > 0.4, lab, range(1, n + 1))))
    alpha *= nd.binary_dilation(lab == main, iterations=2)
    spill = np.maximum(np.minimum(r, b) - g, 0)
    near = nd.binary_dilation(alpha < 0.95, iterations=4)
    rgb = np.stack([np.where(near, r - spill, r), g, np.where(near, b - spill, b)], -1)
    # the rim's colour from just inside, so no pink-dark line is left round the stone
    solid = nd.binary_erosion(alpha > 0.98, iterations=2)
    idx = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    rim = (~solid) & (nd.distance_transform_edt(~solid) < 5)
    rgb[rim] = rgb[idx[0][rim], idx[1][rim]] * 0.8
    return rgb, alpha


def extrap(v, anchors, i, j):  # piecewise linear, running on past both ends
    a = sorted((p[i], p[j]) for p in anchors)
    s, t = np.array([p[0] for p in a], float), np.array([p[1] for p in a], float)
    r = np.interp(v, s, t)
    r = np.where(v < s[0], t[0] + (v - s[0]) * (t[1] - t[0]) / (s[1] - s[0]), r)
    return np.where(v > s[-1], t[-1] + (v - s[-1]) * (t[-1] - t[-2]) / (s[-1] - s[-2]), r)


W, H = (X1 - X0) * K * SS, (Y1 - Y0) * K * SS
wx = X0 + (np.arange(W) + 0.5) / (K * SS)
wy = Y0 + (np.arange(H) + 0.5) / (K * SS)
P = np.zeros((H, W, 4), np.float32)  # premultiplied
for path, xs, ledges in PARTS:
    rgb, alpha = cut(path)
    lo, hi = xs[0][1] - 14, xs[-1][1] + 14
    cols = np.where((wx > lo) & (wx < hi))[0]
    sx = extrap(wx[cols], xs, 1, 0)
    # (the two ledges' heights run into each other over a few px at the step between them)
    t = np.clip((wx[cols] - xs[1][1] + 5) / 10, 0, 1)
    sy = extrap(wy, ledges[0], 1, 0)[:, None] * (1 - t) + extrap(wy, ledges[1], 1, 0)[:, None] * t
    at = [sy - 0.5, np.broadcast_to(sx - 0.5, sy.shape)]
    pa = nd.map_coordinates(alpha, at, order=1, cval=0)
    P[:, cols, 3] = np.maximum(P[:, cols, 3], pa)
    for c in range(3):
        P[:, cols, c] += nd.map_coordinates(rgb[..., c] * alpha, at, order=1, cval=0)
P = P.reshape(H // SS, SS, W // SS, SS, 4).mean((1, 3))
A = P[..., 3]
# the shadow on the street: close and dark along the stone, wider to the right (the fire is to
# the left), and none on the wall behind
h, w = A.shape
near = nd.gaussian_filter(A, (4 * K, 5 * K))
wide = nd.shift(nd.gaussian_filter(A, (9 * K, 16 * K)), (0, 9 * K))
shade = np.clip(near * 0.75 + wide * 0.6, 0, 0.8)
y = Y0 + np.arange(h) / K
shade *= np.clip((y - LANE) / 14, 0, 1)[:, None] * np.clip((Y1 - y) / 12, 0, 1)[:, None]
x = X0 + np.arange(w) / K
shade[:, (x > 2150) & (x < 2360)] = 0  # (the pit is black already)
oa = A + shade * (1 - A)
rgb = np.where(oa[..., None] > 0.004, P[..., :3] / np.maximum(oa, 0.004)[..., None], 0)
Image.fromarray(np.dstack([np.clip(rgb, 0, 255), oa * 255]).round().astype(np.uint8), 'RGBA').save(out)
print(out, w, h)
