#!/usr/bin/env python3
"""build-enemy-strip.py - cut a ChatGPT-painted row of poses into the game's enemy strips
(Nick's enemy plan, phase 2, 2026-12-25: idle, taunt, hurt, knock-down).

  python3 tools/build-enemy-strip.py ID RAW.png --count 8 --stance 0 \
      --out idle=0,1,2,3 --out taunt=4,5,6,7

RAW holds COUNT figures in a row (left to right, numbered from 0). STANCE is the one standing
in his ready stance: the new drawings are scaled so it stands exactly as tall as his old
ready stance (pose 0 of assets/enemies/strips/ID_react.png) and toned to the old art's light.
Each --out NAME=list writes assets/enemies/strips/ID_NAME.png: his OLD ready stance first
(cell 0, so the game sizes the strip off the same drawing as every other strip of his),
then the listed new poses, all on one ground line, evenly spaced. Needs numpy, scipy, Pillow.
"""
import argparse
import importlib.util
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('bfs', os.path.join(HERE, 'build-full-swing.py'))
bfs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bfs)
STRIPS = os.path.join(HERE, '..', 'assets', 'enemies', 'strips')


def off_magenta(path):
    """A strip painted on magenta (the archers), as the cutter wants it: background black, and
    the figure's own near-black outline lifted just above black so it isn't taken for background."""
    import tempfile
    im = Image.open(path).convert('RGBA')  # (the archers' strips in the game are keyed already)
    a = np.asarray(im).astype(np.int16)
    bg = (np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 150) | (a[..., 3] < 128)
    a = a[..., :3]
    a = np.where(bg[..., None], 0, np.maximum(a, bfs.LIT + 2)).astype(np.uint8)
    out = tempfile.NamedTemporaryFile(suffix='.png', delete=False).name
    Image.fromarray(a).save(out)
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument('id'); p.add_argument('raw')
    p.add_argument('--count', type=int, default=8)
    p.add_argument('--bg', default='black', help="'magenta': raw, old strip and output all on magenta (the archers)")
    p.add_argument('--react', help='his old react strip, if not assets/enemies/strips/ID_react.png (the executioner)')
    p.add_argument('--stance', type=int, default=0, help='which new pose is his ready stance')
    p.add_argument('--near', type=int, default=5)
    p.add_argument('--grow', type=float, default=1.0, help='extra size on top of the stance match')
    p.add_argument('--no-old', action='store_true', help="don't put his old stance in cell 0")
    p.add_argument('--out', action='append', required=True, help='NAME=i,j,k')
    p.add_argument('--drop', default='', help='poses painted in the air (flung, leaping) set down on the ground line: '
                   'the game lifts him itself, so drawn height would lift him twice')
    o = p.parse_args()
    mg = o.bg == 'magenta'
    react = o.react or os.path.join(STRIPS, f'{o.id}_react.png')
    old = bfs.poses(off_magenta(react) if mg else react, 6, 2)[0]
    new = bfs.poses(off_magenta(o.raw) if mg else o.raw, o.count, o.near)
    k = old[1] / new[o.stance][1] * o.grow  # (foot-to-top of the two ready stances)
    gain = np.clip(bfs.tone([old]) / bfs.tone([new[o.stance]]), 0.8, 1.25)
    drop = {int(i) for i in o.drop.split(',') if i}
    scaled = []
    for j, (im, foot, cx) in enumerate(new):
        if j in drop:
            foot = im.height
        a0 = np.asarray(im)
        a = np.clip(a0 * gain, 0, 255).astype(np.uint8)
        if mg:  # (a darkening tone must not push the lifted outline back under LIT: it would be keyed away)
            a = np.where((a0.max(2) > bfs.LIT)[..., None], np.maximum(a, bfs.LIT + 2), a).astype(np.uint8)
        im = Image.fromarray(a).resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        if mg:  # (and again after the resize, whose ringing dips dark paint under LIT)
            r = np.asarray(im)
            im = Image.fromarray(np.where((r.max(2) > bfs.LIT // 2)[..., None], np.maximum(r, bfs.LIT + 2), r).astype(np.uint8))
        scaled.append((im, foot * k, cx * k))
    for spec_ in o.out:
        name, ids = spec_.split('=')
        row = ([] if o.no_old else [old]) + [scaled[int(i)] for i in ids.split(',')]
        half = max(max(cx, im.width - cx) for im, _, cx in row) + 8
        up = max(f for _, f, _ in row) + 8
        cell, H = int(np.ceil(half * 2)), int(np.ceil(up + 24))
        sheet = Image.new('RGB', (cell * len(row), H))
        for i, (im, foot, cx) in enumerate(row):
            sheet.paste(im, (round(cell * i + cell / 2 - cx), round(up - foot)))
        if mg:  # (black left round the figures goes back to magenta: key it with tools/archers/key-magenta.py)
            a = np.asarray(sheet).copy()
            a[a.max(2) <= bfs.LIT] = (255, 0, 255)
            sheet = Image.fromarray(a)
        path = os.path.join(STRIPS, f'{o.id}_{name}.png')
        sheet.save(path)
        print(path, sheet.size, 'poses', len(row), 'scale', round(k, 3), 'tone', gain.round(2))


if __name__ == '__main__':
    main()
