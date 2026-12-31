#!/usr/bin/env python3
"""cut-gate-art.py - the mine's gate counterweight and portcullis (ChatGPT 2026-12-27) -> game art.

  python3 tools/mine-gate/cut-gate-art.py counterweight RAW.png assets/env/mine/prop_counterweight.png
  python3 tools/mine-gate/cut-gate-art.py portcullis RAW.png assets/env/mine/portcullis.png

counterweight: RAW is the whole machine on the left, the smashed one on the right, on magenta.
Both are keyed, cut out on one shared box (same size, same ground line: the bottom edge is the
foot) and laid side by side, whole | broken, as levelArt.js `pair` props are split.
portcullis: the gate straight on, keyed and trimmed (TerrainView.drawPortcullis shears it
across the lane). Needs numpy, scipy, Pillow.
"""
import sys, os, importlib.util
import numpy as np
from PIL import Image

spec = importlib.util.spec_from_file_location('km', os.path.join(os.path.dirname(__file__), '..', 'archers', 'key-magenta.py'))
km = importlib.util.module_from_spec(spec); spec.loader.exec_module(km)

def keyed(src):
    tmp = '/tmp/_keyed.png'
    km.key(src, tmp)
    return np.asarray(Image.open(tmp).convert('RGBA'))

def box(a):
    ys, xs = np.where(a[..., 3] > 8)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

def main(kind, src, dst):
    a = keyed(src)
    if kind == 'portcullis':
        x0, y0, x1, y1 = box(a)
        Image.fromarray(a[y0:y1, x0:x1]).save(dst)
        return
    mid = a.shape[1] // 2
    L, R = a[:, :mid], a[:, mid:]
    bl, br = box(L), box(R)
    w = max(bl[2] - bl[0], br[2] - br[0]); top = min(bl[1], br[1]); bot = max(bl[3], br[3])
    pad = 16
    out = np.zeros((bot - top + pad, 2 * (w + 2 * pad), 4), np.uint8)
    for i, (part, b) in enumerate(((L, bl), (R, br))):
        # each on its own half, the base centred under it, both standing on the bottom edge
        piece = part[top:bot, b[0]:b[2]]
        ox = i * (w + 2 * pad) + pad + (w - (b[2] - b[0])) // 2
        out[pad:pad + piece.shape[0], ox:ox + piece.shape[1]] = piece
    Image.fromarray(out).save(dst)

if __name__ == '__main__':
    main(*sys.argv[1:4])
