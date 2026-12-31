#!/usr/bin/env python3
"""build-chain-warden.py - ChatGPT's finished Chain Warden sheets (flat magenta, equal cells, one
scale: 423 px standing) -> his strips, assets/enemies/strips/warden_*.png.

  python3 tools/build-chain-warden.py <folder with Chain-Warden-*.png>

Magenta goes to alpha, and since nothing on him is purple any magenta cast left in the paint is
taken out too (no pink rim, no purple chain). The sheets came back in slightly different browns, so
the leather of each is scaled to the walk's; greys (mail, iron, stone) keep their colour. They
also came back far more orange and brighter than anyone else in the game (walk mean 128,63,44; the
forge-master's is 86,52,37), so grade() brings the browns down to the rest of the cast. The
four "life" strips start with his ready stance (the club jab's pose 0), as the game sizes by it.
Figures are packed close: the importer finds them by shape. Needs numpy, scipy, Pillow.
"""
import os
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'enemies', 'strips')
SHEETS = {'walk': ('Walk', 8), 'react': ('Hit', 6), 'atk1': ('Club-Jab', 5), 'atk2': ('Hook-Throw', 5),
          'heavy': ('Hook-Smash', 6), 'special': ('Chain-Lash', 6), 'kneel': ('Kneel-Unarmed', 3),
          'idle': ('Idle', 4), 'taunt': ('Taunt', 4), 'hurt': ('Hurt', 3), 'knock': ('Knockdown-Get-Up', 5)}
LIFE = ('idle', 'taunt', 'hurt', 'knock')
GAP = 28
LYING = 0.8


def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    cast = np.maximum(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0)
    alpha = np.clip((0.82 - cast / 255) / 0.42, 0, 1)
    lab, n = nd.label(alpha > 0.02)
    size = nd.sum(alpha > 0.02, lab, range(1, n + 1))
    alpha[~np.isin(lab, 1 + np.where(size >= 40)[0])] = 0
    # un-blend the soft rim from the magenta, then take out what cast is left
    al = np.maximum(alpha, 0.15)[..., None]
    rgb = np.clip((a - (1 - al) * np.array([255, 0, 255])) / al, 0, 255)
    ex = np.maximum(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0)
    rgb[..., 0] -= ex
    rgb[..., 2] -= ex
    return rgb, alpha


def leather(rgb):
    mx, mn = rgb.max(2), rgb.min(2)
    return np.clip(((mx - mn) / np.maximum(mx, 1) - 0.25) / 0.3, 0, 1)  # 0 grey .. 1 brown


def mean(rgb, alpha):
    w = leather(rgb) * (alpha > 0.98) * (rgb.max(2) > 40)
    return (rgb * w[..., None]).sum((0, 1)) / w.sum()


def grade(rgb):
    w = leather(rgb)[..., None]
    lum = (rgb @ np.array([0.3, 0.59, 0.11]))[..., None]
    calm = lum + (rgb - lum) * 0.62                   # less orange
    calm = 255 * (np.clip(calm, 0, 255) / 255) ** 1.2  # deeper shadows, highlights kept
    return rgb + (calm - rgb) * w


# The walk and the ready stance came back with his club slung on his back, every other set has it
# in his fist (it would jump there each time he stopped). So the slung handle comes off and the
# idle's club goes into the fist. Numbers read by eye off the cut figures (464 px tall cells):
# x of his sleeve's back edge at y 155, x of his fist's underside (at y FIST_Y).
HELD = {'walk': [(91, 87, 255), (71, 80, 255), (75, 80, 255), (83, 84, 255), (109, 106, 257),
                 (71, 78, 257), (75, 77, 257), (97, 94, 257)], 'react': [(90, 86, 258)]}
SLUNG = [(34, 106), (20, 121), (9, 134), (-4, 146), (-4, 163), (-10, 168), (-11, 196), (-20, 203), (-30, 212), (-40, 240)]
CLUB = [(74, 247), (84, 246), (88, 256), (90, 268), (96, 271), (98, 284), (104, 287), (105, 294), (109, 303),
        (110, 312), (114, 320), (118, 325), (118, 332), (123, 338), (122, 346), (118, 354), (110, 362), (104, 362),
        (97, 358), (90, 354), (84, 350), (82, 342), (80, 334), (81, 325), (79, 318), (74, 316), (76, 310), (76, 303),
        (72, 299), (73, 292), (71, 284), (69, 274), (74, 270), (74, 258)]


def poly(shape, pts):
    m = Image.new('L', (shape[1], shape[0]))
    ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    return np.asarray(m) > 0


def hold(fig, club, mask, sleeve, fist, under):
    fig = fig.copy()
    line = [(sleeve + dx, y) for dx, y in SLUNG]
    off = poly(fig.shape, line + [(-1, 240), (-1, 70), (sleeve + 16, 70), (sleeve + 23, 92), (sleeve + 29, 101)])
    fig[off] = 0
    rim = nd.binary_dilation(off, iterations=3) & ~off
    rim[205:] = False
    fig[rim, :3] = (fig[rim, :3] * 0.25).astype(np.uint8)  # the same dark outline as the rest of him
    dx, dy = fist - 80, under - 252
    ys, xs = np.where(mask)
    knuckles = np.zeros(mask.shape, bool)
    knuckles[:under - 2] = True
    ok = ~knuckles[ys + dy, 0]
    ys, xs = ys[ok], xs[ok]
    fig[ys + dy, xs + dx] = club[ys, xs]
    xs0 = np.where((fig[..., 3] > 0).any(0))[0]
    return fig[:, xs0[0]:xs0[-1] + 1]


def trim(c):
    xs = np.where((c[..., 3] > 0).any(0))[0]
    return c[:, xs[0]:xs[-1] + 1]


def main():
    src = sys.argv[1]
    want = None
    sets = {}
    for name, (file, n) in SHEETS.items():
        rgb, alpha = key(os.path.join(src, f'Chain-Warden-{file}.png'))
        m = mean(rgb, alpha)
        want = m if want is None else want
        gain = np.clip(want / m, 0.75, 1.35)
        w = leather(rgb)[..., None]
        rgb = np.clip(grade(np.clip(rgb * (1 + (gain - 1) * w), 0, 255)), 0, 255)
        im = np.dstack([rgb, alpha * 255]).round().astype(np.uint8)
        im[alpha == 0] = 0
        cw = im.shape[1] // n
        sets[name] = [trim(im[:, i * cw:(i + 1) * cw]) for i in range(n)]
    club = sets['idle'][0]
    mask = poly(club.shape, CLUB)
    for name, spots in HELD.items():
        for i, spot in enumerate(spots):
            sets[name][i] = hold(sets[name][i], club, mask, *spot)
    # his dead pose came back drawn a fifth longer than he stands: down to his standing size
    dead = Image.fromarray(sets['react'][5], 'RGBA').convert('RGBa')
    small = dead.resize([round(v * LYING) for v in dead.size], Image.LANCZOS).convert('RGBA')
    foot = np.where((sets['react'][5][..., 3] > 0).any(1))[0][-1]
    cell = np.zeros((sets['react'][5].shape[0], small.width, 4), np.uint8)
    top = foot - round(foot * LYING)
    cell[top:top + small.height] = np.asarray(small)[:cell.shape[0] - top]
    sets['react'][5] = trim(cell)
    for name, cut in sets.items():
        if name in LIFE:
            cut = [sets['atk1'][0]] + cut  # his ready stance, club in hand
        H = max(c.shape[0] for c in cut)
        sheet = np.zeros((H, sum(c.shape[1] for c in cut) + GAP * (len(cut) + 1), 4), np.uint8)
        x = GAP
        for c in cut:  # (all on one ground line, 20 px off the bottom)
            y = H - c.shape[0]
            sheet[y:y + c.shape[0], x:x + c.shape[1]] = c
            x += c.shape[1] + GAP
        Image.fromarray(sheet, 'RGBA').save(os.path.join(OUT, f'warden_{name}.png'), optimize=True)
        tall = [int(np.ptp(np.where((c[..., 3] > 0).any(1))[0])) + 1 for c in cut]
        print(name, sheet.shape[1], 'x', H, 'heights', tall)


if __name__ == '__main__':
    main()
