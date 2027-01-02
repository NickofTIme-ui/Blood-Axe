# neck-graveoath.py — puts Graveoath in Rurik's hand in his neck-grip strip (it still had the
# old gold sword). The blade and guard are lifted from his own swing art (swingV5, frame 5),
# turned and laid on the old sword in every frame; the old one is painted out underneath.
#   python tools/neck-graveoath.py <original strip> <out strip>
import sys, numpy as np, cv2
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
FW, FH = 696, 480
strip = np.asarray(Image.open(src).convert('RGBA')).copy()
v5 = Image.open('assets/sprites/heroes-hd/rurik-ulricOath-swingV5.png').convert('RGBA')
GUARD = (501, 640 + 323.5)                          # where the grip meets the guard
blade = v5.crop((500, 640 + 290, 724, 640 + 357))   # guard + blade, pointing right
K = 1 / 1.15                                        # the strip is drawn 1.15x (spriteStrips V2_SCALE)
# the old sword in frame 1 (frame px): the grip's end at the guard, its tip, and what to paint out
G, T = np.array([306.0, 337.0]), np.array([244.0, 370.0])
POLY = np.array([[300, 312], [318, 314], [316, 326], [310, 336], [322, 346], [320, 358], [308, 358], [306, 348], [270, 372], [240, 373], [240, 366], [262, 348], [300, 325]], np.int32)
# frame 6 (wound up) holds it steeper: its own shift and turn
FIX = {6: (-5, 1, -13)}
ang = np.degrees(np.arctan2(T[1] - G[1], T[0] - G[0]))
f1 = strip[:FH, FW:FW * 2]
tx, ty, tw, th = 240, 310, 84, 64
tpl = f1[ty:ty + th, tx:tx + tw, :3].copy()
for i in range(8):
    ox, oy = (i % 4) * FW, (i // 4) * FH
    fr = strip[oy:oy + FH, ox:ox + FW].copy()
    m = cv2.matchTemplate(fr[250:440, 180:400, :3].copy(), tpl, cv2.TM_CCOEFF_NORMED)
    _, score, _, (mx, my) = cv2.minMaxLoc(m)
    dx, dy = mx + 180 - tx, my + 250 - ty
    print(i, 'shift', dx, dy, 'match', round(score, 3))
    turn = 0
    if i in FIX: dx, dy, turn = FIX[i]
    mask = np.zeros((FH, FW), np.uint8)
    cr, sr = np.cos(np.radians(turn)), np.sin(np.radians(turn))
    poly = (POLY - G) @ np.array([[cr, sr], [-sr, cr]]) + G + [dx, dy]
    cv2.fillPoly(mask, [np.round(poly).astype(np.int32)], 255)
    hsv = cv2.cvtColor(fr[..., :3].copy(), cv2.COLOR_RGB2HSV)
    a = fr[..., 3]
    # only the sword's own pixels go: gold guard and pale blade, not the red cape
    sword = (mask > 0) & (a > 0) & (((hsv[..., 0] > 12) & (hsv[..., 0] < 40) & (hsv[..., 2] > 90)) | ((hsv[..., 1] < 110) & (hsv[..., 2] > 70)) | (hsv[..., 2] > 170))
    sword = cv2.dilate(sword.astype(np.uint8) * 255, np.ones((3, 3), np.uint8)) & mask
    rgb = cv2.inpaint(fr[..., :3].copy(), cv2.bitwise_or(sword, ((a < 40) * 0).astype(np.uint8)), 4, cv2.INPAINT_TELEA)
    fr[..., :3] = rgb
    base = Image.fromarray(fr, 'RGBA')
    # Graveoath, turned about the guard
    big = 4
    lay = Image.new('RGBA', (FW * big, FH * big))
    k = K * big
    gx, gy = (G[0] + dx) * big, (G[1] + dy) * big
    c, s = np.cos(np.radians(ang + turn)), np.sin(np.radians(ang + turn))
    px, py = GUARD[0] - 500, GUARD[1] - (640 + 290)
    inv = (c / k, s / k, px - (c * gx + s * gy) / k, -s / k, c / k, py - (-s * gx + c * gy) / k)
    lay = blade.transform(lay.size, Image.AFFINE, inv, Image.BICUBIC).resize((FW, FH), Image.LANCZOS)
    base.alpha_composite(lay)
    strip[oy:oy + FH, ox:ox + FW] = np.asarray(base)
Image.fromarray(strip, 'RGBA').save(out, optimize=True)
