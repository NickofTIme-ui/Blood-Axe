#!/usr/bin/env python3
"""bake-siege.py - the archer tower's and the war onager's ChatGPT paintings (art/siege/raw,
2 January 2027) -> the game's see-through parts. Needs numpy, scipy, Pillow.

  python3 tools/siege/bake-siege.py

Every picture keeps the painting's own pixels (no resizing). The printed boxes are what
src/view/SiegeAnim.js places the moving parts by.
"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'archers'))
RAW = 'art/siege/raw/'
M = np.array([255.0, 0.0, 255.0])

def key(path, soft=(0.82, 0.42)):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    mag = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, 255) / 255.0
    alpha = np.clip((soft[0] - mag) / soft[1], 0, 1)
    lab, n = nd.label(alpha > 0.02)
    size = nd.sum(alpha > 0.02, lab, range(1, n + 1))
    alpha = np.where(np.isin(lab, 1 + np.where(size >= 30)[0]), alpha, 0)
    al = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip((a - (1 - al) * M) / al, 0, 255)
    # what magenta is left along the edges (and the faint pink in cracks) taken out
    rim = nd.binary_dilation(alpha < 1, iterations=3) & (alpha > 0)
    ex = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] - 6, 0, 255)
    deep = ex > 18  # (and the backdrop showing dimly through chains and spokes: nothing here is purple)
    for c in (0, 2):
        rgb[..., c] = np.where(rim | deep, rgb[..., c] - ex, rgb[..., c])
    # (still wine-coloured where a lot of magenta shone through: no redder than warm timber)
    wine = (ex > 4) & (rgb[..., 0] < 150)
    rgb[..., 0] = np.where(wine, np.minimum(rgb[..., 0], rgb[..., 1] * 1.2 + 6), rgb[..., 0])
    rgb[..., 2] = np.where(wine, np.minimum(rgb[..., 2], rgb[..., 1]), rgb[..., 2])
    out = np.dstack([rgb, alpha * 255]).round().astype(np.uint8)
    out[alpha == 0] = 0
    return out

def save(a, path):
    Image.fromarray(a, 'RGBA').save(path, optimize=True)
    print(path, a.shape[1], a.shape[0])

def bbox(a):
    ys, xs = np.where(a[..., 3] > 8)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

def parts(a, least=2500):
    """The separate pieces of a sheet, left to right, top row first."""
    lab, n = nd.label(nd.binary_dilation(a[..., 3] > 8, iterations=6))
    out = []
    for i, s in enumerate(nd.find_objects(lab)):
        p = a[s].copy(); p[lab[s] != i + 1] = 0
        if (p[..., 3] > 8).sum() < least: continue
        x0, y0, x1, y1 = bbox(p)
        out.append((s[1].start + x0, s[0].start + y0, p[y0:y1, x0:x1]))
    return out

def halves(a, box, names):
    """Both halves of a pair cut to one box, so they sit on each other exactly."""
    w = a.shape[1] // 2
    x0, y0, x1, y1 = box
    for i, n in enumerate(names):
        save(a[y0:y1, i * w + x0:i * w + x1], n)

if __name__ == '__main__':
    V = 'assets/env/village/'; A = 'assets/env/ascent/'; F = 'assets/fx/'
    t = key(RAW + 'ba-siege-tower-raw.png')
    # the painted flame over the fire basket goes: a live one burns there (view/TorchFlame.js)
    for ox in (0, 887):
        s = t[255:372, ox + 118:ox + 204]
        r, g, b = (s[..., i].astype(int) for i in range(3))
        fire = nd.binary_dilation((r > 120) & (r - b > 70), iterations=2)
        fire[345 - 255 + 12:] = False
        s[fire] = 0
        lab, n = nd.label(t[..., 3] > 8)
        for i in np.unique(lab[255:372, ox + 118:ox + 204]):  # (loose sparks)
            if i and (lab == i).sum() < 900: t[lab == i] = 0
    halves(t, (118, 0, 760, 884), [V + 'prop_tower.png', V + 'prop_tower_hurt.png'])
    w = key(RAW + 'ba-siege-towerwreck-raw.png')
    x0, y0, x1, y1 = bbox(w)
    save(w[y0:y1, x0:x1], V + 'prop_tower_wreck.png')
    c = key(RAW + 'ba-siege-catapult-raw.png')
    halves(c, (8, 168, 860, 826), [A + 'prop_onager.png', A + 'prop_onager_hurt.png'])
    if os.path.exists(RAW + 'ba-siege-parts-raw.png'):
        p = sorted(parts(key(RAW + 'ba-siege-parts-raw.png')), key=lambda q: (q[1] > 350, q[0]))
        for q in p: print('part', q[0], q[1], q[2].shape[1], q[2].shape[0])
        for q, n in zip(p, [A + 'onager_arm.png', F + 'siege-stone.png', A + 'onager_armbroken.png', A + 'onager_wheel.png', A + 'onager_barrel.png']): save(q[2], n)
    if os.path.exists(RAW + 'ba-siege-onagerwreck-raw.png'):
        w = key(RAW + 'ba-siege-onagerwreck-raw.png')
        x0, y0, x1, y1 = bbox(w)
        save(w[y0:y1, x0:x1], A + 'prop_onager_wreck.png')
    # the stone's blast: six frames, each one's fire on the middle of its cell, all on one foot
    b = key(RAW + 'ba-siege-blast-raw.png')
    cw, H, foot = 360, 800, 802
    strip = np.zeros((H, cw * 6, 4), np.uint8)
    edges = [0, 288, 560, 884, 1160, 1440, 1774]
    for i, cx in enumerate([157, 424, 713, 1010, 1296, 1592]):
        x0, x1 = max(edges[i], cx - cw // 2), min(edges[i + 1], cx + cw // 2)
        at = i * cw + cw // 2 + (x0 - cx)
        strip[:, at:at + x1 - x0] = b[foot - H:foot, x0:x1]
    # (its smoke came out wine-purple off the magenta: cold grey-brown instead; fire stays fire)
    f = strip[..., :3].astype(np.float32); lum = f @ np.array([.3, .5, .2])
    smoke = (f[..., 2] > f[..., 1] * 0.92) | ((f[..., 0] < 110) & (f[..., 0] - f[..., 1] < 40))
    k = nd.gaussian_filter(smoke.astype(np.float32), 1.2)[..., None]
    strip[..., :3] = (f * (1 - k) + np.stack([lum * 1.05, lum * 0.98, lum * 0.92], -1) * k).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(strip, 'RGBA').resize((cw * 6 * 3 // 4, H * 3 // 4), Image.LANCZOS)
    im.save(F + 'siege-blast-strip.png', optimize=True); print('blast', im.size)
