# Guides for Rurik's repainted walk (sheet walkV5): the legs of walk12, pose for pose, untouched
# (Nick: "the best ive seen from the footwork"), under the broad upper body of his V5 swings.
#   python3 tools/rurik-poses/walk-guides.py master   the one body everything is built from
#   python3 tools/rurik-poses/walk-guides.py poses    12 guides, once ChatGPT has painted posemaster.png
# The sword arm carries the blade on his shoulder; the far arm swings from the far shoulder, always
# in front of or behind the chest, never on top of the cape (that was the bad left arm).
# Run from the repo root. Every guide shows the crop X,Y,S of the 696x600 walk frame.
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
H, D = 'assets/sprites/heroes-hd/', 'art/rurik-poses/v5-walk/'
X, Y, S, N = 150, 5, 475, 1254
LEAN = 5                          # degrees: chest up and head high, where the jump pose hunches
BELT_AIR = (370, 367)             # the middle of his belt in airV5's "fall" frame
BELT = [(360, y) for y in (310, 312, 301, 292, 290, 295, 301, 306, 300, 290, 289, 293)]   # and in walk12
W = Image.open(H + 'rurik-ulricOath-walk12.png').convert('RGBA')
cell = lambda i: W.crop((i % 4 * 696, i // 4 * 600, i % 4 * 696 + 696, i // 4 * 600 + 600))

def parts(A):  # solid paint, and the cape and belt cloth (true red, in big pieces; brown armour is not)
    r, g, b = (A[..., c].astype(int) for c in range(3)); red = (A[..., 3] > 60) & (r > 70) & (g < .27 * r) & (b < .36 * r)
    lab, n = nd.label(nd.binary_closing(red, iterations=3)); size = np.bincount(lab.ravel()); size[0] = 0
    return A[..., 3] > 60, (size[lab] > 500)

def legs(i):  # below the belt: armour, boots and belt cloth; no cape, no free hand
    A = np.asarray(cell(i)).copy(); solid, red = parts(A); yy, xx = np.mgrid[:600, :696]; x, y = BELT[i]
    cape = nd.binary_dilation(red & (xx < x - 20), iterations=7) & (xx < x - 28)
    A[..., 3][(yy < y - 6) | cape | ((xx < x - 37) & (yy < y + 45)) | ((xx > x + 38) & (yy < y + 36))] = 0
    lab, n = nd.label(A[..., 3] > 60); size = np.bincount(lab.ravel()); size[0] = 0
    A[..., 3][size[lab] < 250] = 0
    return Image.fromarray(A)

def view(f, k=N / S):  # the guide's crop, on white
    o = Image.new('RGB', f.size, 'white'); o.paste(f, (0, 0), f)
    return o.crop((X, Y, X + S, Y + S)).resize((N, N), Image.LANCZOS)

def upper():  # above the belt, plus the cape beside the legs, moved so his belt sits at (0, 0) + BELT
    a = Image.open(H + 'rurik-ulricOath-airV5.png').convert('RGBA').crop((3 * 760, 0, 4 * 760, 640))
    A = np.asarray(a).copy(); solid, red = parts(A); yy, xx = np.mgrid[:640, :760]; bx, by = BELT_AIR
    cape = nd.binary_dilation(red & (xx < bx - 22), iterations=5) & (xx < bx - 20)
    A[..., 3][(yy > by + 9) & ~cape] = 0
    A[..., 3][(np.hypot(xx - 388, yy - 305) < 19) & (yy > 288)] = 0            # the far fist off the grip: this arm is free
    u = Image.fromarray(A); ImageDraw.Draw(u).line([(371, 304), (411, 326)], fill=(28, 24, 24, 255), width=11)
    return u.rotate(LEAN, resample=Image.BICUBIC, center=BELT_AIR)

if __name__ == '__main__' and sys.argv[1] == 'master':
    f = Image.new('RGBA', (696, 600)); t = f.copy(); t.paste(upper(), (BELT[1][0] - BELT_AIR[0], BELT[1][1] - BELT_AIR[1]))
    arm = np.asarray(cell(1)).copy(); yy, xx = np.mgrid[:600, :696]     # the free arm as walk12 has it here, moved out to the wider chest
    arm[..., 3][(xx < 385) | (yy < 280) | (yy > 350) | ((yy > 335) & (xx < 402))] = 0
    f.paste(Image.fromarray(arm), (6, -4)); cape = np.asarray(t).copy(); cape[..., 3][yy < BELT[1][1] + 9] = 0
    f.alpha_composite(Image.fromarray(cape)); f.alpha_composite(legs(1)); body = np.asarray(t).copy(); body[..., 3][yy >= BELT[1][1] + 9] = 0
    f.alpha_composite(Image.fromarray(body)); view(f).save(D + 'guide-master.png')
