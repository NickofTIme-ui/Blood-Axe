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

for name, k in (('trap_pine_stump', stump_k), ('trap_pine_top', top_k)):
    out = src.copy()
    out = torn_wood(out, k > 0)
    out[..., 3] = src[..., 3] * k
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA').save(WOOD / f'{name}.png', optimize=True)
    print('wrote', name, 'break row', round(cut, 1), 'trunk', x0, x1)
