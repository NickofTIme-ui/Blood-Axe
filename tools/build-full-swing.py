#!/usr/bin/env python3
"""build-full-swing.py - one eight-pose swing out of a foe's old five drawings and the four
in-betweens painted for it (docs/enemy-full-swing-art-prompts.md).

  python3 tools/build-full-swing.py OLD.png MID.png OUT.png [--order o0,a,b,o1,c,o2,o3,d]

OLD: the five-pose strip (ready, wind-up, landing, follow-through, ready). MID: the four new
poses (a weight back, b rising, c smear, d gathering). Each pose is cut out whole (by its own
pixels, so a long blade never loses its tip), the new ones are scaled to the old ones' helmet
to ground height, and all eight are laid on one ground line, evenly spaced. Needs numpy, scipy, Pillow.
"""
import argparse
import numpy as np
from PIL import Image
from scipy import ndimage as nd

LIT = 16  # a pixel brighter than this belongs to somebody


def part(a, x, reach=60, gap=40):
    """Two men who touch near column x, moved apart: split down the darkest path between them."""
    H, W, _ = a.shape
    x0 = max(1, x - reach); lum = a[:, x0:x + reach].max(2).astype(float) + 0.01
    cost = lum.copy()
    for y in range(1, H):
        up = np.pad(cost[y - 1], 1, constant_values=1e9)
        cost[y] += np.minimum(np.minimum(up[:-2], up[1:-1]), up[2:])
    out = np.zeros((H, W + gap, 3), a.dtype)
    c = int(cost[-1].argmin())
    for y in range(H - 1, -1, -1):
        if y < H - 1:
            lo = max(0, c - 1); c = lo + int(cost[y, lo:c + 2].argmin())
        s = x0 + c
        out[y, :s] = a[y, :s]; out[y, s + gap:] = a[y, s:]
    return out


def poses(path, n, near=5, seams=()):
    """The n figures of a strip, left to right: (cut-out RGB on black, foot line, body centre x)."""
    a = np.asarray(Image.open(path).convert('RGB'))
    for x in sorted(seams, reverse=True):
        a = part(a, x)
    lab, k = nd.label(nd.binary_dilation(a.max(2) > LIT, iterations=near) if near else a.max(2) > LIT)
    size = nd.sum(np.ones_like(lab), lab, range(1, k + 1))
    big = sorted(range(1, k + 1), key=lambda i: -size[i - 1])[:n]
    if len(big) < n:
        raise SystemExit(f'{path}: found {len(big)} figures, wanted {n}')
    cx = {i: nd.center_of_mass(lab == i)[1] for i in big}
    own = {i: [i] for i in big}
    for i in range(1, k + 1):  # (a loose spark or the end of a streak goes with the nearest man)
        if i not in own and size[i - 1] > 60:
            x = nd.center_of_mass(lab == i)[1]
            own[min(big, key=lambda b: abs(cx[b] - x))].append(i)
    # one ground for the whole picture: flying stones and a man on his toes don't move it
    lit = a.max(2) > LIT
    ground = int(np.median([np.where((lit & np.isin(lab, own[i])).any(1))[0].max() + 1 for i in big]))
    out = []
    for i in sorted(big, key=cx.get):
        m = np.isin(lab, own[i]) & lit
        xs = np.where(m.any(0))[0]; ys = np.where(m.any(1))[0]
        y0, x0, x1 = ys.min(), xs.min(), xs.max() + 1
        cut = np.where(m[..., None], a, 0)[y0:ys.max() + 1, x0:x1]
        body = np.where(m[:ground].sum(0) > 0.12 * (ground - y0))[0] - x0  # (his body, not a thin blade)
        out.append((Image.fromarray(cut), ground - y0, (np.percentile(body, 5) + np.percentile(body, 95)) / 2))
    return out


def tone(cuts):
    """The mean colour of what's lit in these cut-outs."""
    px = np.concatenate([(lambda a: a[a.max(2) > 30])(np.asarray(im)) for im, _, _ in cuts])
    return px.mean(0)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('old'); p.add_argument('mid'); p.add_argument('out')
    p.add_argument('--order', default='o0,a,b,o1,c,o2,o3,d')
    p.add_argument('--count', type=int, default=5, help='how many poses OLD holds')
    p.add_argument('--near', type=int, default=5, help='px between two bits of one man; less when two men nearly touch')
    p.add_argument('--part', type=int, nargs='*', default=[], help='columns of OLD where two men touch')
    p.add_argument('--grow', type=float, default=1.0, help='size of the new poses against the old')
    o = p.parse_args()
    old, mid = poses(o.old, o.count, o.near, o.part), poses(o.mid, 4)
    gain = np.clip(tone(old) / tone(mid), 0.8, 1.25)  # (the new drawings in the old ones' light)
    mid = [(Image.fromarray(np.clip(np.asarray(im) * gain, 0, 255).astype(np.uint8)), f, c) for im, f, c in mid]
    pick = {**{f'o{i}': (v, 1.0) for i, v in enumerate(old)}, **{c: (v, o.grow) for c, v in zip('abcd', mid)}}
    row = []
    for name in o.order.split(','):
        (im, foot, cx), k = pick[name]
        if k != 1:
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        row.append((im, foot * k, cx * k))
    half = max(max(cx, im.width - cx) for im, _, cx in row) + 8
    up = max(f for _, f, _ in row) + 8
    cell, H = int(np.ceil(half * 2)), int(np.ceil(up + 44))
    sheet = Image.new('RGB', (cell * len(row), H))
    for i, (im, foot, cx) in enumerate(row):
        sheet.paste(im, (round(cell * i + cell / 2 - cx), round(up - foot)))
    sheet.save(o.out)
    print(o.out, sheet.size, 'cell', cell, 'tone', gain.round(2))


if __name__ == '__main__':
    main()
