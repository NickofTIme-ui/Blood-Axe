"""split-pine-stump.py — Splits the painted notched pine (assets/env/wood/trap_pine.png,
ChatGPT) into the two pieces the game shows once it's felled: the stump that stays standing
(trap_pine_stump.png) and the trunk that falls (trap_pine_top.png).

    python tools/split-pine-stump.py

The game used to crop the one painting at the notch's row, so the standing stump ended on a
dead straight line (Nick, 2026-12-05: "can the edge of the tree look more natural not a
straight line"). Here the break follows the way a felled tree tears: across the axe's notch
it's a rough cut, and across the hinge wood behind it the fibres rip, leaving splinters
standing up out of the stump (and the matching sockets in the trunk's butt, so the two pieces
are one tree until it goes). The torn wood along the break is lightened toward the pale wood
of the painted notch, and the painting's leftover magenta key fringe is pulled to bark.

Both outputs are the painting's own size, so they hang off the same origin (view/WoodTrapsView.js).
"""
from pathlib import Path
from PIL import Image
import numpy as np

WOOD = Path(__file__).resolve().parent.parent / 'assets' / 'env' / 'wood'
# the notch's row in the painting: WoodTrapsView's SPOT.pine.y * height - PINE_HINGE / scale
# (scale = 430 / height): keep in step with those
FOOT_Y = 0.95
PINE_HINGE = 108
GAME_H = 430

src = np.array(Image.open(WOOD / 'trap_pine.png').convert('RGBA')).astype(np.float32)
H, W = src.shape[:2]
cut = FOOT_Y * H - PINE_HINGE / (GAME_H / H)

# the painting's leftover key fringe: purple-pink edge pixels pulled to the bark's dark brown
r, g, b, a = src[..., 0], src[..., 1], src[..., 2], src[..., 3]
fringe = (a > 0) & (((r > g + 40) & (b > g + 40)) | ((a < 250) & (r > g + 12) & (b > g + 12)))
lum = (0.3 * r + 0.59 * g + 0.11 * b)[fringe]
src[fringe, 0] = lum * 0.75
src[fringe, 1] = lum * 0.6
src[fringe, 2] = lum * 0.45

# THE BLAZE: the painting's pale patch up the trunk was smeared into vertical streaks with ruled
# sides, so once the pine lies across the stream it read as a pale box set into the log (Nick,
# 2026-12-07: "fix the straight lines on both sides of the tree"). It's painted out with the
# trunk's own bark from a hand's width lower down, over a feathered mask (the notch, cut in code,
# is what marks the tree to chop).
def blur(m, r):
    from PIL import ImageFilter
    im = Image.fromarray(np.clip(m * 255, 0, 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im, np.float32) / 255
lum_all = 0.3 * r + 0.59 * g + 0.11 * b
BLAZE = (200, 292, 128, 262)  # x0, x1, y0, y1 of the patch in the painting
pale = np.zeros((H, W), np.float32)
bx0, bx1, by0, by1 = BLAZE
pale[by0:by1, bx0:bx1] = ((lum_all > 120) & (r > b + 25))[by0:by1, bx0:bx1]
pale = np.clip(blur(pale, 4) * 3.5, 0, 1)
pale = np.clip(blur(pale, 2.5) * 1.3, 0, 1)
SHIFT = 112  # (the bark below it: plain trunk, no branch stubs in those rows)
fill = src[..., :3].copy()
fill[:H - SHIFT] = src[SHIFT:, :, :3]
src[..., :3] = src[..., :3] * (1 - pale[..., None]) + fill * pale[..., None]
r, g, b, a = src[..., 0], src[..., 1], src[..., 2], src[..., 3]

# the trunk's width at the break, and where the notch's pale face is (the side it falls to)
solid = np.where(a[int(cut)] > 128)[0]
x0, x1 = int(solid.min()) - 4, int(solid.max()) + 4
notch_x = 236  # the notch opens to the right in the painting: right of here it was axe-cut

rng = np.random.default_rng(7)
cols = np.arange(W, dtype=np.float32)
# the axe's cut across the notch: rough, a few px either way, dropping a little into its mouth;
# behind it, the torn hinge's ragged base line
base = cut + np.interp(cols, np.arange(0, W, 6), rng.uniform(-2.5, 2.5, len(range(0, W, 6))))
base += np.where(cols >= notch_x, (cols - notch_x) * 0.06, 0)
height = np.zeros(W, np.float32)  # how far a splinter stands up out of the stump, per column
# the hinge torn apart: tapering splinters of every height and width, leaning a little,
# tallest in the middle of the hinge, a few small ones fringing the axe cut
for _ in range(46):
    cx = rng.uniform(x0, notch_x + 10)
    u = (cx - x0) / max(1, notch_x - x0)
    mid = max(0.2, 1 - abs(u - 0.5) * 1.5) if cx < notch_x else 0.15
    h = rng.uniform(8, 48) * mid
    hw = rng.uniform(1.5, 5.5)
    lean = rng.uniform(-0.5, 0.5) * hw  # the tip off the splinter's centre
    tipx = cx + lean
    left = np.clip(1 - (tipx - cols) / (hw + max(0, lean)), 0, 1) * (cols <= tipx)
    right = np.clip(1 - (cols - tipx) / (hw - min(0, lean)), 0, 1) * (cols > tipx)
    height = np.maximum(height, h * (left + right) ** 1.4)
height[(cols < x0) | (cols > x1)] = 0
prof = base - height  # the break's row per column (stump below, trunk above)

rows = np.arange(H, dtype=np.float32)[:, None]
# stump: below the break (1 px soft edge); trunk: the rest, so the two meet without a gap
stump_k = np.clip(rows - prof[None, :] + 0.5, 0, 1)
stump_k[:, :x0] = (rows >= cut)[:, :1].repeat(x0, 1)
stump_k[:, x1 + 1:] = (rows >= cut)[:, :1].repeat(W - x1 - 1, 1)
# (the trunk, drawn in front, reaches 1.5 px past the break, so the standing tree shows no
# seam where the two soft edges meet)
top_k = np.clip(prof[None, :] - rows + 2.0, 0, 1)
top_k[:, :x0] = (rows < cut + 2)[:, :1].repeat(x0, 1)
top_k[:, x1 + 1:] = (rows < cut + 2)[:, :1].repeat(W - x1 - 1, 1)

def torn_wood(img, mask):
    """lighten the wood within a few px of the break toward the notch's pale fresh wood"""
    d = np.abs(rows - prof[None, :])
    near = np.clip(1 - d / 5, 0, 1) * (np.arange(W)[None, :] < notch_x) * (np.arange(W)[None, :] >= x0)
    near *= mask
    pale = np.array([222, 190, 140], np.float32)
    lumi = (0.3 * img[..., 0] + 0.59 * img[..., 1] + 0.11 * img[..., 2]) / 255
    target = pale[None, None, :] * (0.55 + 0.6 * lumi[..., None])
    k = (near * 0.6)[..., None]
    img[..., :3] = img[..., :3] * (1 - k) + np.minimum(255, target) * k
    return img

def torn_crown(img):
    """The painting stops at its top edge, on a ruled line straight across the trunk and the
    bough's needles: once the pine lies across the stream that was its far end, a sawn-off log
    and a bough cut on a vertical line (Nick, 2026-12-07). Here the trunk ends where it snapped
    as it came down, a ragged break with splinters standing out of it and pale torn wood behind,
    and the bough's needles thin out on a ragged line instead of stopping at the edge."""
    rng2 = np.random.default_rng(11)
    solid0 = np.where(img[30, :, 3] > 128)[0]
    tx0, tx1 = int(solid0.min()), 286  # the trunk's columns at the top (the bough right of it)
    brk = 22 + np.interp(cols, np.arange(0, W, 5), rng2.uniform(-6, 6, len(range(0, W, 5))))
    # the snap leans: deeper on the far side from the bough (which joins the trunk at ~row 35)
    brk += np.clip((tx1 - cols) / max(1, tx1 - tx0), 0, 1) * 12
    spl = np.zeros(W, np.float32)
    for _ in range(22):
        cx = rng2.uniform(tx0 + 4, tx1 - 4); h = rng2.uniform(6, 22); hw = rng2.uniform(1.5, 4.5)
        spl = np.maximum(spl, h * np.clip(1 - np.abs(cols - cx) / hw, 0, 1) ** 1.3)
    prof2 = brk - spl
    trunk = (cols >= tx0 - 3) & (cols <= tx1)
    k = np.clip(rows - prof2[None, :] + 0.5, 0, 1)
    # the bough's needles: a ragged fade over the top rows, not a ruled stop
    nfade = 8 + np.interp(cols, np.arange(0, W, 9), rng2.uniform(0, 30, len(range(0, W, 9))))
    nfade *= np.clip((cols - 292) / 30, 0, 1)  # (its stem, where it joins the trunk, stays whole)
    kb = np.clip((rows - nfade[None, :]) / 12, 0, 1)
    k = np.where(trunk[None, :], k, kb)
    # pale torn wood just under the break (the fibres ripped open)
    d = rows - prof2[None, :]
    near = np.clip(1 - np.abs(d - 2) / 6, 0, 1) * trunk[None, :] * (d > -1)
    paleW = np.array([214, 182, 134], np.float32)
    lumi = (0.3 * img[..., 0] + 0.59 * img[..., 1] + 0.11 * img[..., 2]) / 255
    target = paleW[None, None, :] * (0.5 + 0.7 * lumi[..., None])
    kk = (near * 0.65)[..., None]
    img[..., :3] = img[..., :3] * (1 - kk) + np.minimum(255, target) * kk
    img[..., 3] = img[..., 3] * k
    return img

for name, k in (('trap_pine_stump', stump_k), ('trap_pine_top', top_k)):
    out = src.copy()
    out = torn_wood(out, k > 0)
    out[..., 3] = src[..., 3] * k
    if name == 'trap_pine_top': out = torn_crown(out)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA').save(WOOD / f'{name}.png', optimize=True)
    print('wrote', name, 'break row', round(cut, 1), 'trunk', x0, x1)
