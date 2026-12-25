#!/usr/bin/env python3
"""key-magenta.py - a ChatGPT strip painted on magenta -> see-through PNG for the game.

  python3 tools/archers/key-magenta.py RAW.png OUT.png [TONE.png]

Every magenta pixel goes (also the closed-in gaps between bow and string); the soft
magenta rim along the dark outline is un-blended back to the paint's own colour, so no
pink fringe is left. Specks of under 40 px are dropped. TONE (an already keyed strip of the
same man, e.g. his walk): each colour channel of the figure is scaled to its mean
there, so one strip that came back lighter (yellow trousers) sits with the rest. Needs numpy, scipy, Pillow.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

M = np.array([255.0, 0.0, 255.0])

def key(src, dst, tone=None):
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    # how far from magenta, measured on what makes magenta magenta: R and B high, G low
    mag = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, 255) / 255.0
    alpha = np.clip((0.82 - mag) / 0.42, 0, 1)  # >= 0.82 pure background, <= 0.40 paint
    keep = alpha > 0.02
    lab, n = nd.label(keep)
    if n:
        size = nd.sum(keep, lab, range(1, n + 1))
        keep &= np.isin(lab, 1 + np.where(size >= 40)[0])
    alpha = np.where(keep, alpha, 0)
    al = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip((a - (1 - al) * M) / al, 0, 255)
    # whatever magenta tint is left on the rim (and in its next ring): take the magenta part
    # out, i.e. what R and B share above G (a red cloak has low B, so it keeps its red)
    rim = nd.binary_dilation((alpha > 0) & (alpha < 1), iterations=2) & (alpha > 0)
    ex = np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] - 6, 0, 255)
    for c in (0, 2):
        rgb[..., c] = np.where(rim, rgb[..., c] - ex, rgb[..., c])
    if tone:
        t = np.asarray(Image.open(tone).convert('RGBA')).astype(np.float32)
        tm = t[..., 3] > 250; sm = alpha > 0.98
        for c in range(3):
            mu, sd = rgb[..., c][sm].mean(), rgb[..., c][sm].std() + 1e-3
            tmu, tsd = t[..., c][tm].mean(), t[..., c][tm].std()
            # a gain, not a shift: the outline stays black (matching the spread too turned cloaks pink)
            rgb[..., c] = np.clip(rgb[..., c] * np.clip(tmu / mu, 0.7, 1.5), 0, 255)
    out = np.dstack([rgb, alpha * 255]).round().astype(np.uint8)
    out[alpha == 0] = 0
    Image.fromarray(out, 'RGBA').save(dst)

if __name__ == '__main__':
    key(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None)
