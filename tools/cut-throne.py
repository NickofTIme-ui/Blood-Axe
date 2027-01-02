"""cut-throne.py: the Ashen Throne (level 6), painted by ChatGPT on magenta, two to a picture:
A = empty | the King brooding, B = pointing | rising. Cuts each to the same canvas, lined up on
the throne itself (so swapping them in game moves only the King), keys the magenta out and
takes its spill off the edges. Use: cut-throne.py A.png B.png OUTDIR"""
import sys
import numpy as np
from scipy import ndimage
from PIL import Image

HALF, TOP, BOT = 440, 6, 905  # the canvas: this far either side of the spire, these rows
GAP = 850                      # the magenta gap between the two panels (x)

def key(rgb):
    """alpha from how magenta a pixel is; the magenta mixed into an edge taken back out"""
    c = rgb.astype(float)
    spill = np.minimum(c[..., 0], c[..., 2]) - c[..., 1]
    a = np.clip(1 - (spill - 60) / 150, 0, 1)
    k = np.array([253.0, 1.0, 250.0])
    out = np.where(a[..., None] > 0.02, (c - (1 - a[..., None]) * k) / np.maximum(a[..., None], 0.02), 0)
    out = np.clip(out, 0, 255)
    over = np.clip(np.minimum(out[..., 0], out[..., 2]) - out[..., 1] - 30, 0, None) * (a < 0.999)
    out[..., 0] -= over; out[..., 2] -= over
    # the two rows of pixels along every edge: no purple left in them at all
    near = ndimage.binary_dilation(a < 0.9, iterations=3)
    tint = np.clip(np.minimum(out[..., 0], out[..., 2]) - out[..., 1] - 4, 0, None) * near
    out[..., 0] -= tint; out[..., 2] -= tint
    return np.dstack([out, a * 255]).clip(0, 255).astype(np.uint8)

def warm(c, empty):
    """the brooding King's armour came out greyer than in the other pictures: the same dark
    bronze (only where he is, i.e. where this differs from the empty throne)"""
    d = np.abs(c[..., :3].astype(float) - empty[..., :3]).max(2) > 40
    d = ndimage.binary_opening(ndimage.binary_closing(d, iterations=4), iterations=3)
    m = ndimage.gaussian_filter(d.astype(float), 2)
    rgb = c[..., :3].astype(float)
    grey = np.clip(1 - (rgb.max(2) - rgb.min(2)) / np.maximum(rgb.max(2), 1) / 0.55, 0, 1)
    face = np.zeros_like(m); face[300:425, 480:575] = 1  # (his face and hair stay as painted)
    k = (m * grey * (1 - ndimage.gaussian_filter(face, 8)))[..., None]
    c[..., :3] = (rgb * (1 + k * (np.array([1.16, 0.93, 0.66]) - 1))).clip(0, 255)
    return c

def spire(p):
    """the throne's tip: the mean x of the first painted rows"""
    a = p[..., 3] > 128
    rows = np.where(a.sum(1) > 2)[0][:40]
    return int(round(np.mean([np.mean(np.where(a[y])[0]) for y in rows]))), rows[0]

def panels(path):
    k = key(np.array(Image.open(path).convert('RGB')))
    for x0, x1 in ((0, GAP), (GAP, k.shape[1])):
        p = k[:, x0:x1]
        cx, _ = spire(p)
        c = np.zeros((BOT - TOP, HALF * 2, 4), np.uint8)
        a, b = max(0, cx - HALF), min(p.shape[1], cx + HALF)
        c[:, a - cx + HALF:b - cx + HALF] = p[TOP:BOT, a:b]
        yield c, cx

def main():
    a, b, out = sys.argv[1:4]
    names = iter(('throne_empty', 'throne_sit', 'throne_point', 'throne_rise'))
    ref = None
    for path in (a, b):
        for c, cx in panels(path):
            n = next(names)
            if ref is None: ref = c
            # the crown of the back is the same in all four: slide each to fit it
            R = ref[0:260].astype(float)[..., :3].mean(2)
            best = min(((np.abs(np.roll(c, (dy, dx), (0, 1))[0:260].astype(float)[..., :3].mean(2) - R).mean(), dy, dx)
                        for dy in range(-6, 7) for dx in range(-8, 9)))
            c = np.roll(c, best[1:], (0, 1))
            if n == 'throne_sit': c = warm(c, ref)
            print(n, 'spire', cx, 'fit', best)
            Image.fromarray(c).save(f'{out}/{n}.png', optimize=True)

main()
