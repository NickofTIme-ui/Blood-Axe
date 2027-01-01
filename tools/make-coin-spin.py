"""make-coin-spin.py - the coins' spinning sheet (assets/ui/shop-coin.png) from their painted faces.

ChatGPT painted each coin flat, front and back (3 across: great crown, gold piece, silver penny;
front over back). Turning them here keeps every frame of the spin the same sharp coin: the face
narrows with the turn, the milled edge shows its thickness, and the light flares as it passes.
Two captures of the painting, on black and on white, give its exact cut-out.

  python3 tools/make-coin-spin.py <on-black> <on-white> assets/ui/shop-coin.png
"""
import math, sys
import numpy as np
from PIL import Image
FRAMES, CELL, DISC = 12, 128, 116
LIFT = [(1.22, 1.12), (1.25, 1.12), (1.5, 1.0)]   # brightness, colour: crown, gold, silver

def faces(black, white):
    b = np.asarray(Image.open(black).convert('RGB')).astype(float); w = np.asarray(Image.open(white).convert('RGB')).astype(float)
    a = np.clip(1 - (w - b).mean(2) / 255, 0, 1)
    a[a < 0.06] = 0; a[a > 0.94] = 1
    on = a > 0.5
    def runs(v):
        e = np.flatnonzero(np.diff(np.r_[0, v.astype(int), 0])); return [(s, t) for s, t in zip(e[::2], e[1::2]) if t - s > 60]
    out = []
    for r0, r1 in runs(on.any(1))[:2]:
        row = []
        for c0, c1 in runs(on[r0:r1].any(0))[:3]:
            box = np.s_[r0 - 1:r1 + 1, c0 - 1:c1 + 1]; al = a[box]
            rgb = np.clip(b[box] / np.maximum(al, 0.05)[..., None], 0, 255)
            row.append(Image.fromarray(np.dstack([rgb, al * 255]).round().astype('uint8'), 'RGBA'))
        out.append(row)
    return out

def grade(im, gain, sat):
    p = np.asarray(im).astype(float); c = p[..., :3] / 255; g = c.mean(2, keepdims=True)
    c = np.clip(g + (c - g) * sat, 0, 1); c = 1 - (1 - c) ** gain
    return Image.fromarray(np.dstack([np.clip(c, 0, 1) * 255, p[..., 3]]).round().astype('uint8'), 'RGBA')

def turned(front, back, t, thick):
    c, s = math.cos(t), math.sin(t)
    S = 3; D = DISC * S; W = CELL * S
    face = (front if c >= 0 else back).resize((D, D), Image.LANCZOS)
    fw = max(2, round(D * abs(c))); th = thick * S * abs(s)
    canvas = Image.new('RGBA', (W, W), (0, 0, 0, 0)); y = (W - D) // 2
    side = 1 if s * c >= 0 else -1                     # which way the edge shows
    # the edge: the disc's outline pushed back, milled with light and dark ticks
    mask = face.getchannel('A').resize((fw, D), Image.LANCZOS)
    tone = np.asarray(front.convert('RGBA')).astype(float); tone = tone[tone[..., 3] > 200][:, :3]; tone = tone[tone.mean(1) > np.percentile(tone.mean(1), 55)].mean(0)
    rows = np.arange(D); u = np.clip((rows - D / 2) / (D / 2), -0.999, 0.999)
    mill = 0.52 + 0.34 * (np.sin(np.arcsin(u) * 46) > 0) + 0.25 * np.clip(-u, 0, 1)
    edge = np.zeros((D, fw, 4), 'uint8'); edge[..., :3] = np.clip(tone[None, None] * mill[:, None, None], 0, 255)
    x0 = (W - fw) / 2
    for k in range(int(th), -1, -1):
        e = edge.copy(); e[..., 3] = np.asarray(mask)
        if k > th - 2: e[..., :3] = e[..., :3] // 3    # (its far rim, dark)
        canvas.alpha_composite(Image.fromarray(e, 'RGBA'), (round(x0 + side * (k - th / 2)), y))
    f = np.asarray(face.resize((fw, D), Image.LANCZOS)).astype(float)
    flare = 1 + 0.4 * max(0, math.cos(2 * (t - math.radians(35)))) ** 6 - 0.18 * abs(s)
    f[..., :3] = np.clip(f[..., :3] * flare + (flare > 1) * (flare - 1) * 30, 0, 255)
    canvas.alpha_composite(Image.fromarray(f.round().astype('uint8'), 'RGBA'), (round(x0 - side * th / 2), y))
    return canvas.resize((CELL, CELL), Image.LANCZOS)

if __name__ == '__main__':
    fs = faces(sys.argv[1], sys.argv[2])
    sheet = Image.new('RGBA', (CELL * FRAMES, CELL * 3), (0, 0, 0, 0))
    for r in range(3):
        fr, bk = (grade(fs[k][r], *LIFT[r]) for k in (0, 1))
        for i in range(FRAMES):
            sheet.paste(turned(fr, bk, 2 * math.pi * i / FRAMES, (17, 13, 9)[r]), (i * CELL, r * CELL))
    sheet.save(sys.argv[3]); print(sheet.size)
