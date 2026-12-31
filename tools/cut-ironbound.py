#!/usr/bin/env python3
"""Cut the Ironbound's ChatGPT sheets (flat magenta, rows of poses) into the game's strips.

    python3 tools/cut-ironbound.py            every sheet in SHEETS whose picture is there
    python3 tools/cut-ironbound.py swing1     just these sheets

Raws (kept out of git, in the project's files): /mnt/project-files/ironbound/raw/<sheet>.png. Each is keyed to soft alpha (magenta taken out of the
edges), parted into poses, scaled so his ready stance is STAND px tall, and laid one pose to a
cell with his hips on the cell's centre line and his row's ground on one line. So every strip
he has is one size and one sharpness, and `centers` in data/enemyStrips.js is simply (k+.5)/n.
Stumps are painted flat green (magenta is the background) and turned to the magenta marker
patches view/woundPaint.js paints raw.  Needs numpy, scipy, Pillow.
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RAW = os.environ.get('IRONBOUND_RAW', '/mnt/project-files/ironbound/raw')
OUT = os.path.join(ROOT, 'assets/enemies/strips')
STAND, CW, GROUND, CH = 380, 640, 600, 660
TONE = np.array([62.0, 50.5, 47.0])  # (mean colour of the swing sheets)

from ironbound_sheets import SHEETS, STRIPS  # (which pose is which)


def key(path):
    im = Image.open(path)
    a = np.asarray(im.convert('RGB')).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    wound = (g > 150) & (g - np.maximum(r, b) > 70)
    m = np.clip(np.minimum(r, b) - g, 0, 255)
    al = np.where(m > 14, 1 - m / 250, 1.0)
    al = np.clip(al, 0, 1)
    al[al < 0.14] = 0
    safe = np.maximum(al, 0.14)[..., None]
    c = (a - (1 - al)[..., None] * np.array([255, 0, 255])) / safe
    c = np.clip(c, 0, 255)
    sp = np.clip(np.minimum(c[..., 0], c[..., 2]) - c[..., 1], 0, 255)
    c[..., 0] -= sp; c[..., 2] -= sp
    # green bled into the pixels round a stump
    rim = nd.binary_dilation(wound, iterations=2) & ~wound
    c[..., 1] = np.where(rim, np.minimum(c[..., 1], np.maximum(c[..., 0], c[..., 2])), c[..., 1])
    c[wound] = [255, 0, 255]; al = np.where(wound, 1.0, al)
    return np.dstack([c, al * 255]).round().astype('uint8')


def figures(px, rows):
    fg = px[..., 3] > 90
    lab, n = nd.label(nd.binary_dilation(fg, iterations=2))
    lab = np.where(px[..., 3] > 0, lab, 0)
    idx = np.arange(1, n + 1)
    size = nd.sum(fg, lab, idx)
    boxes = nd.find_objects(lab, n)
    want = sum(rows)
    big = sorted(np.argsort(-size)[:want] + 1, key=lambda i: boxes[i - 1][0].stop)
    if size[big].min() if False else min(size[i - 1] for i in big) < 0.25 * np.median([size[i - 1] for i in big]):
        raise SystemExit('fewer poses than expected (two touching?)')
    out, k = [], 0
    for cnt in rows:
        row = sorted(big[k:k + cnt], key=lambda i: boxes[i - 1][1].start + boxes[i - 1][1].stop); k += cnt
        out.append(row)
    flat = [i for r in out for i in r]
    cen = {i: ((boxes[i - 1][1].start + boxes[i - 1][1].stop) / 2, (boxes[i - 1][0].start + boxes[i - 1][0].stop) / 2) for i in flat}
    own = {i: [i] for i in flat}
    for i in idx:
        if i in own or size[i - 1] < 12 or boxes[i - 1] is None:
            continue
        s = boxes[i - 1]; x, y = (s[1].start + s[1].stop) / 2, (s[0].start + s[0].stop) / 2
        near = min(flat, key=lambda j: max(boxes[j - 1][1].start - x, x - boxes[j - 1][1].stop, 0) + max(boxes[j - 1][0].start - y, y - boxes[j - 1][0].stop, 0))
        own[near].append(i)
    figs = []
    for row in out:
        for i in row:
            m = np.isin(lab, own[i]); ys, xs = np.where(m)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            f = px[y0:y1, x0:x1].copy(); f[~m[y0:y1, x0:x1]] = 0
            figs.append(dict(img=f, x0=x0, y0=y0, y1=y1, row=out.index(row)))
    return figs


def hips(f):
    """x of his hips in the picture: the middle of his black cloth from the belt down."""
    v = f[..., :3].max(2); dark = (f[..., 3] > 200) & (v < 70)
    ys, xs = np.where(dark)
    if len(xs) < 50:
        return f.shape[1] / 2
    lo, hi = np.percentile(ys, [45, 85]); k = (ys >= lo) & (ys <= hi)
    return float(np.median(xs[k]))


def toned(f, gain):
    out = f.astype(float)
    mark = (out[..., 0] > 250) & (out[..., 1] < 5) & (out[..., 2] > 250)
    out[..., :3] = np.clip(out[..., :3] * gain, 0, 255)
    out[mark] = f[mark]
    return out.round().astype('uint8')


def sheet(name):
    s = SHEETS[name]
    px = key(os.path.join(RAW, s.get('file', name) + '.png'))
    # stumps the sheet forgot: (x, y, half width, half height) on the raw picture, only ever on him
    for x, y, rx, ry in s.get('mark', ()):
        yy, xx = np.mgrid[:px.shape[0], :px.shape[1]]
        px[(((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2 < 1) & (px[..., 3] > 200)] = [255, 0, 255, 255]
    figs = figures(px, s['rows'])
    ref = s.get('stand', 0)
    tall = lambda i: figs[i]['y1'] - figs[i]['y0']
    h = tall(ref) if isinstance(ref, int) else ref[1] if ref[0] == 'px' else tall(ref[0]) / ref[1]
    # one tone for all of them: each sheet's own warmth and brightness eased to TONE
    # (the stump markers are no part of his colour)
    mark = (px[..., 0] > 250) & (px[..., 1] < 5) & (px[..., 2] > 250)
    solid = px[(px[..., 3] > 250) & ~mark][:, :3].astype(float).mean(0)
    gain = np.clip(TONE / solid, 0.8, 1.3)
    k = STAND / h
    ground = {}
    for r in range(len(s['rows'])):
        ground[r] = s.get('ground', {}).get(r) or np.median([f['y1'] for f in figs if f['row'] == r])
    cells = []
    for n, f in enumerate(figs):
        im = Image.fromarray(toned(f['img'], gain))
        # (premultiplied, so clear pixels don't bleed into the edge)
        a = np.asarray(im).astype(float); a[..., :3] *= a[..., 3:] / 255
        w, hh = max(1, round(im.width * k)), max(1, round(im.height * k))
        ch = [np.asarray(Image.fromarray(a[..., c].astype('float32'), 'F').resize((w, hh), Image.LANCZOS)) for c in range(4)]
        b = np.dstack(ch); al = np.clip(b[..., 3:], 0, 255)
        b[..., :3] = np.where(al > 1, b[..., :3] * 255 / np.maximum(al, 1), 0); b[..., 3:] = al
        # (view/woundPaint.js takes near-black for open air and would leave a stump with a black
        # outline as a black hole, so the pixels round one are lifted just off black)
        near = nd.binary_dilation((b[..., 0] > 200) & (b[..., 1] < 60) & (b[..., 2] > 200), iterations=9) & (b[..., 3] > 24)
        b[near, :3] = np.maximum(b[near, :3], [19, 16, 16])
        im = Image.fromarray(np.clip(b, 0, 255).round().astype('uint8'), 'RGBA')
        cx = s.get('hips', {}).get(n); cx = hips(f['img']) if cx is None else cx - f['x0']
        low = GROUND + (0 if n in s.get('land', ()) else round((f['y1'] - ground[f['row']]) * k))
        cell = Image.new('RGBA', (CW, CH))
        x = round(CW / 2 - cx * k)
        if x < 2 or x + w > CW - 2 or low - hh < 0:
            print(f'  {name} pose {n}: reaches the edge of its cell (x {x}..{x + w}, top {low - hh})')
        cell.paste(im, (x, low - hh)); cells.append(cell)
    return cells


def heights():
    for strip in STRIPS:
        p = os.path.join(OUT, f'ironbound_{strip}.png')
        if os.path.exists(p):
            a = np.asarray(Image.open(p))[..., 3] > 128
            hs = [np.where(a[:, i * CW:(i + 1) * CW].any(1))[0] for i in range(a.shape[1] // CW)]
            print(strip, [round((h[-1] + 1 - h[0]) / STAND, 3) for h in hs])


def main():
    if '--heights' in sys.argv:
        return heights()
    names = sys.argv[1:] or list(SHEETS)
    have = {}
    for n in SHEETS:
        if os.path.exists(os.path.join(RAW, SHEETS[n].get('file', n) + '.png')):
            if any(n == s for st in STRIPS.values() for s, _ in st) and (n in names or any(n == s and any(q in names for q, _ in st) for st in STRIPS.values() for s, _ in st)):
                have[n] = sheet(n)
    for strip, poses in STRIPS.items():
        if not all(s in have for s, _ in poses):
            continue
        im = Image.new('RGBA', (CW * len(poses), CH))
        for i, (s, k) in enumerate(poses):
            im.paste(have[s][k], (i * CW, 0))
        im.save(os.path.join(OUT, f'ironbound_{strip}.png'), optimize=True)
        print(f'ironbound_{strip}.png  {len(poses)} poses')


if __name__ == '__main__':
    main()
