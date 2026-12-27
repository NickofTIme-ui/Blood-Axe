# Cut ChatGPT's Ore Crusher parts (art-incoming/crusher/, Nick 2026-12-27: "the art and
# animation on the spinning wheels is terrible ... changes size a lot") into the pieces
# view/CrusherView.js puts together, magenta keyed out, all at ONE scale (SCALE of the raw
# paintings), so the machine never changes size whatever it is doing:
#   assets/enemies/crusher/hull.png    the body (furnace, chimney, skull plates, steam vents)
#   assets/enemies/crusher/wreck.png   the same body wrecked (cross-faded in as it dies)
#   assets/enemies/crusher/wheel.png   the rear spoked wheel, a disc (spun in code)
#   assets/enemies/crusher/drum.png    the spiked grinding drum, centred on its hub (spun)
#   assets/enemies/crusher/arm.png     the boom and its toothed ore bucket (swung on its pivot)
# Prints each piece's size and the hull crop's offset, and the arm's pivot, in output pixels:
# CrusherView's RIG constants are in those.
#   python3 tools/cut-crusher-parts.py
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = 'art-incoming/crusher'
OUT = 'assets/enemies/crusher'
SCALE = 0.45
os.makedirs(OUT, exist_ok=True)


def keyed(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (r > 140) & (b > 140) & (g < 120)
    fg = ~bg
    fg = np.asarray(Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 0
    # (pink spill on the edge pixels taken back out)
    ex = np.clip(np.minimum(r, b) - g, 0, None)
    ex = np.where(fg, np.minimum(ex, 60), ex)
    a2 = a.copy(); a2[..., 0] = r - ex; a2[..., 2] = b - ex
    return Image.fromarray(np.dstack([np.clip(a2, 0, 255), np.where(fg, 255, 0)]).astype(np.uint8), 'RGBA'), fg


def bbox(fg, x0=0, y0=0, x1=None, y1=None):
    m = fg[y0:y1, x0:x1]
    ys = np.where(m.any(1))[0]; xs = np.where(m.any(0))[0]
    return x0 + xs[0], y0 + ys[0], x0 + xs[-1] + 1, y0 + ys[-1] + 1


def save(img, name):
    w, h = img.size
    out = img.resize((round(w * SCALE), round(h * SCALE)), Image.LANCZOS)
    out.save(f'{OUT}/{name}.png')
    return out.size


# the hull
hull, fg = keyed(f'{SRC}/hull_raw.png')
hb = bbox(fg)
print('hull', save(hull.crop(hb), 'hull'), 'raw box', hb)

# the wreck: the same body, laid over the hull's box by its own box (bottom-centred, same width)
if os.path.exists(f'{SRC}/wreck_raw.png'):
    wreck, wfg = keyed(f'{SRC}/wreck_raw.png')
    wb = bbox(wfg)
    piece = wreck.crop(wb)
    k = (hb[2] - hb[0]) / (wb[2] - wb[0])
    piece = piece.resize((hb[2] - hb[0], round((wb[3] - wb[1]) * k)), Image.LANCZOS)
    canvas = Image.new('RGBA', (hb[2] - hb[0], max(hb[3] - hb[1], piece.size[1])), (0, 0, 0, 0))
    canvas.paste(piece, (0, canvas.size[1] - piece.size[1]), piece)
    print('wreck', save(canvas, 'wreck'), 'raw box', wb, 'extra top', canvas.size[1] - (hb[3] - hb[1]))

# the wheel and the drum: each centred on its hub in a square
wh, wfg = keyed(f'{SRC}/wheels_raw.png')
W = wfg.shape[1]
for name, (x0, x1) in (('wheel', (0, W // 2)), ('drum', (W // 2, W))):
    b = bbox(wfg, x0, 0, x1, None)
    cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    r = max(b[2] - b[0], b[3] - b[1]) / 2
    sq = wh.crop((round(cx - r), round(cy - r), round(cx + r), round(cy + r)))
    if name == 'wheel':
        # (a round mask: nothing of the background in its corners)
        d = sq.size[0]
        mask = Image.new('L', (d, d), 0)
        ImageDraw.Draw(mask).ellipse((1, 1, d - 2, d - 2), fill=255)
        sq.putalpha(Image.fromarray(np.minimum(np.asarray(sq.getchannel('A')), np.asarray(mask))))
    print(name, save(sq, name))

# the boom and bucket; its pivot = the middle of the bolt hole at its left end (the background
# shut in by the ring)
arm, afg = keyed(f'{SRC}/bucket_raw.png')
ab = bbox(afg)
# (the ring at the far left is round: its height across its first 200 columns (the boom joins it further right) gives its middle)
cols = afg[:, ab[0]:ab[0] + 200]
ys = np.where(cols.any(1))[0]
ry0, ry1 = ys[0], ys[-1] + 1
best = (ab[0] + (ry1 - ry0) / 2, (ry0 + ry1) / 2)
size = save(arm.crop(ab), 'arm')
print('arm', size, 'pivot', round((best[0] - ab[0]) * SCALE, 1), round((best[1] - ab[1]) * SCALE, 1))
