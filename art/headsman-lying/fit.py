"""Put the headsman's painted lying pose (ChatGPT, 2026-12-24: source.png, one figure and his
axe on black) into frame 5 of his react strip. That slot held a standing pose, so he died on
his feet. Run from the repo root: python3 art/headsman-lying/fit.py"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

STRIP = 'assets/enemies/strips/headsman_react.png'
BODY_W, AXE_W, AXE_FLAT = 350, 312, 0.78   # his length lying (he stands 332 tall, knees bent); the axe near as long as in his
# hands, seen flatter on the ground
GROUND, BODY_UP = 526, 12  # the strip's sole line; he lies a little behind the axe
src = np.asarray(Image.open('art/headsman-lying/source.png').convert('RGB'))
seen = src.max(2) > 4
ys, xs = np.mgrid[:src.shape[0], :src.shape[1]]
low = ys > np.where(xs < 1180, 600, 536)  # the bare gap between him and the axe

DARK = np.array([34, 27, 28])  # the game takes near-black at the edge for background: keep him just above it

def piece(part, width, flat=1):
    m = nd.binary_opening(part & seen, iterations=1)
    m = nd.binary_fill_holes(nd.binary_closing(m, iterations=12))
    y, x = np.where(m)
    box = (x.min(), y.min(), x.max() + 1, y.max() + 1)
    im = Image.fromarray(np.where(m[..., None], np.maximum(src, DARK), 0).astype('uint8')).crop(box)
    al = Image.fromarray((m * 255).astype('uint8')).crop(box)
    to = (width, round(im.height * width / im.width * flat))
    return im.resize(to, Image.LANCZOS), al.resize(to, Image.LANCZOS)

body, axe = piece(~low, BODY_W), piece(low, AXE_W, AXE_FLAT)
strip = Image.open(STRIP).convert('RGB')
fw = strip.width / 6
x0 = round(fw * 5)
strip.paste((0, 0, 0), (x0, 0, strip.width, strip.height))
at = (x0 + 6, GROUND - BODY_UP - body[0].height)
strip.paste(body[0], at, body[1])
ax = (x0 + 16, GROUND + 27 - axe[0].height)
strip.paste(axe[0], ax, axe[1])
if '--mark' in sys.argv:  # (to find the axe in the game's own frame coordinates, for data/ragdollGear.js)
    strip.paste((0, 255, 0), ax, axe[1].point(lambda v: 255 * (v > 128)))
    STRIP = '/tmp/marked.png'
strip.save(STRIP)
print('body', at, body[0].size, 'axe', ax, axe[0].size)
