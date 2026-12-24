#!/usr/bin/env python3
"""fill-hound-fur.py — Puts the war hounds' black fur back.

Their strips were painted on black and keyed, and the deepest black of the fur (the throat, the
belly, inside the haunch) went with the background: on the ground they looked see-through. Gaps
no wider than 2 x REACH px inside a hound's outline are closed and painted with the fur round
them, darkened, so they read as shadow. Gaps between the legs are wider and stay open.

    python3 tools/fill-hound-fur.py assets/enemies/strips/hound_*.png
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

REACH = 13   # px (strip pixels)
DARK = 0.42  # the fill, against the fur round it

yy, xx = np.mgrid[-REACH:REACH + 1, -REACH:REACH + 1]
DISC = xx * xx + yy * yy <= REACH * REACH

for path in sys.argv[1:]:
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    if a[2, 2, 3] > 200:  # (still on its black: cut out first, the black that reaches the edge)
        lum = a[..., :3].max(-1)
        lab, _ = nd.label(lum < 14)
        rim = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
        out = np.isin(lab, rim[rim > 0])
        # (and a big pocket of pure black closed off between his legs)
        pl, pn = nd.label(lum < 5)
        if pn:
            ps = nd.sum(lum < 5, pl, range(1, pn + 1))
            out |= np.isin(pl, [i + 1 for i, q in enumerate(ps) if q > 700])
        a[..., 3] = 255 * (1 - nd.gaussian_filter(out.astype(np.float32), 0.6))
        a[..., 3][out] = 0
    alpha = a[..., 3]
    solid = np.pad(alpha > 110, REACH + 2)
    closed = nd.binary_closing(solid, DISC)
    holes = nd.binary_fill_holes(closed) & ~closed
    lab, n = nd.label(holes)
    if n:  # (only small ones: the daylight under him between the legs isn't fur)
        size = nd.sum(holes, lab, range(1, n + 1))
        closed |= np.isin(lab, [i + 1 for i, s in enumerate(size) if s < 900])
    p = REACH + 2
    closed = closed[p:-p, p:-p]
    # soft where it meets the outside, solid inside
    cover = nd.gaussian_filter(closed.astype(np.float32), 0.8)
    cover = np.clip((cover - 0.25) / 0.6, 0, 1) * 255
    w = np.clip(alpha / 255, 0, 1)
    blur = lambda q, s: nd.gaussian_filter(q, s)
    base = np.stack([blur(a[..., c] * w, 7) / np.maximum(blur(w, 7), 1e-3) for c in range(3)], -1)
    # a little of the coat's own grain, so the fill isn't a flat patch
    grain = nd.gaussian_filter(np.random.default_rng(7).normal(0, 1, alpha.shape), (1.6, 0.7))
    fill = base * DARK * (1 + 0.55 * grain[..., None])
    out_a = np.maximum(alpha, cover)
    k = (alpha / np.maximum(out_a, 1))[..., None]
    rgb = a[..., :3] * k + fill * (1 - k)
    out = np.dstack([np.clip(rgb, 0, 255), out_a]).round().astype(np.uint8)
    # (the game's cutter takes anything under 14 that touches the outside for background)
    dark = (out[..., 3] > 24) & (out[..., :3].max(-1) < 18)
    out[dark, :3] = (18, 15, 15)
    out[out[..., 3] == 0] = 0
    Image.fromarray(out).save(path)
    print(path, 'filled', int(((out_a - alpha) > 100).sum()), 'px')
