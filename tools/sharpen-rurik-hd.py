#!/usr/bin/env python3
"""sharpen-rurik-hd.py - give Rurik's HD sheets back the crispness the other heroes have.

Rurik's sheets in assets/sprites/heroes-hd (rurik-*.png, both sword sets and the base
sheet) were scaled up from small ChatGPT figures when they were compiled
(tools/compile-hero-hd.mjs), so at game size he carries about half the fine detail of
Vexa or Oryn and reads blurry beside them (Nick, 2026-12-06: "rurik is looking blurry").
First the pink-purple fringe some sheets carry round his outline (left over from the
magenta background the poses were cut from) is recoloured from the paint just inside it.
Then it lays an unsharp mask over the painted colour only: the blur it subtracts is
weighted by alpha (so the see-through background never bleeds a dark or light halo into
his outline), and the alpha channel itself is left exactly as it was.

Run once from the repo root: python3 tools/sharpen-rurik-hd.py [--amount 0.8] [--radius 1.4]
Running it twice sharpens twice: re-run only from the sheets in git history.
"""
import argparse, glob, sys
import numpy as np
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument('--amount', type=float, default=0.8)
ap.add_argument('--radius', type=float, default=1.4)
ap.add_argument('--files', nargs='*', default=None)
args = ap.parse_args()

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

files = args.files or sorted(glob.glob('assets/sprites/heroes-hd/rurik-*.png'))
for f in files:
    im = Image.open(f).convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3:4] / 255.0
    # the magenta fringe: outline pixels (near see-through) that are pink-purple
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mag = (r - g > 50) & (b - g > 40)
    edge = (np.asarray(im.getchannel('A').filter(ImageFilter.MinFilter(5))) < 200) & (a[..., 3] > 0)
    fringe = mag & edge
    if fringe.any():
        w = ((a[..., 3] > 200) & ~mag).astype(np.float32)[..., None]
        fill = gauss(rgb * w, 2.5) / np.maximum(gauss(w, 2.5), 1e-4)
        ok = fringe & (gauss(w, 2.5)[..., 0] > 0.02)
        rgb = np.where(ok[..., None], fill, rgb)
    blur_a = gauss(al, args.radius)
    blur_rgb = gauss(rgb * al, args.radius) / np.maximum(blur_a, 1e-4)
    sharp = rgb + args.amount * (rgb - blur_rgb)
    out = np.where(al > 0, np.clip(sharp, 0, 255), rgb)
    res = np.concatenate([out, a[..., 3:4]], -1).round().astype(np.uint8)
    Image.fromarray(res, 'RGBA').save(f, optimize=True)
    print('sharpened', f)
