#!/usr/bin/env python3
"""match-rurik-combo-v3.py - make Rurik's light-combo poses look like the rest of him.

Nick, 2026-12-10: Rurik changes appearance the moment his light combo starts. The combo V3
sheets (rurik-*-swing{Sweep,Back,Finish}V3.png) were graded once (contrast x1.18, colour
x1.15) on top of raws that were already lighter, so beside his ready stance (combo1, the
idle) and every other sheet he flashed about 30% brighter, harder and redder, with a pale
rim round his hair and cape (24-27% of outline pixels near-white, against about 5% on the
older sheets).

1. The pale rim: outline pixels much lighter than the paint just inside them take that
   paint's colour (the blade's own edge is bright inside too, so it is left alone).
2. Tone: each colour channel of the painted pixels is mapped (mean and spread) to the
   ready-stance sheets combo1/2/3 of the same sword set.
3. Detail: an alpha-weighted unsharp mask brings the edge detail back up to at least the
   ready stance's (SHARPNESS RULE: never softer than the art around it).
Alpha is never touched, so size and outline stay exactly as they were.

Run once from the repo root: python3 tools/match-rurik-combo-v3.py
Running it twice grades twice: re-run only from the sheets in git history (072fdae).
"""
import numpy as np
from PIL import Image, ImageFilter

HD = 'assets/sprites/heroes-hd'
V3 = ['swingSweepV3', 'swingBackV3', 'swingFinishV3']
REF = ['combo1', 'combo2', 'combo3']


def gauss(img, sigma):
    r = max(1, int(sigma * 3))
    x = np.arange(-r, r + 1)
    k = np.exp(-x * x / (2 * sigma * sigma)); k /= k.sum()
    out = img
    for axis in (0, 1):
        pad = [(0, 0)] * out.ndim; pad[axis] = (r, r)
        p = np.pad(out, pad, mode='edge')
        acc = np.zeros_like(out)
        for i, w in enumerate(k):
            sl = [slice(None)] * out.ndim; sl[axis] = slice(i, i + out.shape[axis])
            acc += w * p[tuple(sl)]
        out = acc
    return out


def load(name):
    return np.array(Image.open(f'{HD}/{name}.png').convert('RGBA')).astype(np.float64)


def edge_score(a):
    al = a[..., 3] > 128
    g = np.array(Image.fromarray(a[..., :3].clip(0, 255).astype('uint8')).convert('L').filter(ImageFilter.FIND_EDGES)).astype(float)
    return g[al].mean()


def interior_colour(a, solid):
    """the colour of the paint just inside each pixel (alpha-weighted blur of the interior)"""
    inner = np.array(Image.fromarray((solid * 255).astype('uint8')).filter(ImageFilter.MinFilter(5))) > 0
    w = inner.astype(float)
    num = gauss(a[..., :3] * w[..., None], 2.5)
    den = gauss(w, 2.5)[..., None]
    return num / np.maximum(den, 1e-6), den[..., 0] > 0.05, inner


def defringe(a):
    alpha = a[..., 3]
    solid = alpha > 0
    col, ok, inner = interior_colour(a, alpha > 128)
    rim = solid & ~inner & ok
    L = a[..., :3].mean(-1); Li = col.mean(-1)
    pale = rim & (L > Li + 45)
    # blend by how much paler it is, so the fix has no hard step of its own
    t = np.clip((L - Li - 45) / 40, 0, 1)[..., None] * pale[..., None]
    a[..., :3] = a[..., :3] * (1 - t) + col * t
    return int(pale.sum())


def stats(arrs):
    px = np.concatenate([x[..., :3][x[..., 3] > 128] for x in arrs])
    return px.mean(0), px.std(0)


def sharpen(a, amount, radius=1.2):
    w = a[..., 3:4] / 255
    blur = gauss(a[..., :3] * w, radius) / np.maximum(gauss(w[..., 0], radius)[..., None], 1e-6)
    out = a.copy()
    out[..., :3] = a[..., :3] + amount * (a[..., :3] - blur)
    return out


for key in ['ulric', 'ulricOath']:
    refs = [load(f'rurik-{key}-{n}') for n in REF]
    rm, rs = stats(refs)
    ref_edge = np.mean([edge_score(r) for r in refs])
    for n in V3:
        name = f'rurik-{key}-{n}'
        a = load(name)
        pale = defringe(a)
        m, s = stats([a])
        body = a[..., 3] > 0
        a[..., :3] = np.where(body[..., None], (a[..., :3] - m) / s * rs + rm, a[..., :3])
        a[..., :3] = a[..., :3].clip(0, 255)
        amt = 0.0
        while edge_score(a if amt == 0 else sharpen(a, amt)) < ref_edge * 1.05 and amt < 2.0:
            amt += 0.1
        if amt: a = sharpen(a, amt)
        a[..., :3] = a[..., :3].clip(0, 255)
        Image.fromarray(a.round().astype('uint8'), 'RGBA').save(f'{HD}/{name}.png', optimize=True)
        print(f'{name}: {pale} pale rim px recoloured, sharpen {amt:.1f}, edge {edge_score(a):.1f} (ready stance {ref_edge:.1f})')
