"""cut-ironbound-pair.py: Rurik's painted throat hold with the Ironbound in it (ChatGPT, 2 x 2 on
magenta, project files ironbound/raw/pairOath.png and pairSteel.png) into the 4 x 696x480 pair sheets
(data/throatArt.js PAIR_DRAWN). Rurik goes exactly where he stands in the Overseer's sheet: matched by
his boots' line, his own left edge at the thighs and his height.

  python3 tools/cut-ironbound-pair.py
"""
import importlib.util, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('ci', os.path.join(HERE, 'cut-ironbound.py'))
ci = importlib.util.module_from_spec(spec); spec.loader.exec_module(ci)
OUT = os.path.join(HERE, '..', 'assets', 'sprites', 'heroes-hd')


def box(a):
    ys = np.where((a > 90).sum(1) > 2)[0]
    return ys[0], ys[-1]


def cape(a, y0, y1):  # his cape's left edge, three quarters of the way down (no sword there but in pose 0)
    r = a[round(y0 + (y1 - y0) * .72):round(y0 + (y1 - y0) * .8)] > 90
    return float(np.median([np.argmax(l) for l in r if l.any()]))


def cut(raw, key):
    px = ci.key(os.path.join(ci.RAW, raw + '.png'))
    ref = np.asarray(Image.open(f'{OUT}/rurik-{key}-pair-overseer.png').convert('RGBA'))
    sheet = Image.new('RGBA', (696 * 4, 480))
    H, W = px.shape[0] // 2, px.shape[1] // 2
    cells = [px[(i // 2) * H:(i // 2 + 1) * H, (i % 2) * W:(i % 2 + 1) * W].copy() for i in range(4)]
    refs = [ref[:, i * 696:(i + 1) * 696, 3] for i in range(4)]
    # one scale for the four of them (he's the tallest thing in every pose)
    hs = [np.ptp(box(r)) / np.ptp(box(c[..., 3])) for r, c in zip(refs, cells)]
    k = float(np.median(hs)); print(raw, 'scale', np.round(hs, 3))
    for i, (c, r) in enumerate(zip(cells, refs)):
        lab, n = nd.label(c[..., 3] > 40)
        small = np.isin(lab, 1 + np.where(nd.sum(lab > 0, lab, range(1, n + 1)) < 60)[0])
        c[small] = 0
        y0, y1 = box(c[..., 3]); ry0, ry1 = box(r)
        a = c.astype(float); a[..., :3] *= a[..., 3:] / 255
        w, h = round(W * k), round(H * k)
        b = np.dstack([np.asarray(Image.fromarray(a[..., j].astype('float32'), 'F').resize((w, h), Image.LANCZOS)) for j in range(4)])
        al = np.clip(b[..., 3:], 0, 255); rgb = np.where(al > 1, b[..., :3] * 255 / np.maximum(al, 1), 0)
        im = Image.fromarray(np.clip(np.dstack([rgb, al]), 0, 255).round().astype('uint8'), 'RGBA')
        x = round(cape(r, ry0, ry1) - cape(c[..., 3], y0, y1) * k); y = round(ry1 - y1 * k)
        cell = Image.new('RGBA', (696, 480)); cell.paste(im, (x, y)); sheet.paste(cell, (i * 696, 0))
    sheet.save(f'{OUT}/rurik-{key}-pair-ironbound.png', optimize=True)


for raw, key in (('pairOath', 'ulricOath'), ('pairSteel', 'ulric')):
    if os.path.exists(os.path.join(ci.RAW, raw + '.png')): cut(raw, key)
