# Rurik's walk (Nick 2026-12-26 picked "Dec 22 walk, body moving"): the 22 Dec 12-pose walk
# (legs Nick called "the best ive seen from the footwork"), with the upper body brought to life by
# code, as Gemini's brief asked: he leans into the walk, the chest rocks forward most on the
# passing pose, and the shoulders and sword dip after each footfall. Only the body above the
# belt moves (blended to nothing across the belt), so the painted legs stay to the pixel.
# Gemini's follow-up (Nick 2026-12-27 "Both, walk then swing"): the cape and hair behind him now
# trail the body by two poses and billow, and the sword with its hand settles a few px one pose
# after each footfall, instead of riding glued to the collarbone. The blade moves rigidly (never bends).
#   python3 tools/rurik-poses/walk12-sway.py <in.png> <out.png>   (696x600 cells, 4 columns)
import math, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
BELT = [(360, y) for y in (310, 312, 301, 292, 290, 295, 301, 306, 300, 290, 289, 293)]   # belt middle per pose
LEAN, ROCK, DIP = 4.0, 2.5, 9.0     # degrees forward, degrees of rock, px the shoulders drop on a footfall
DOWN = (1, 7)                        # the poses where the weight lands
CAPE_LAG, CAPE_SWING = 2, 3.5        # poses the cape trails by, degrees it billows back and forth
BOB = 3.0                            # px the sword settles one pose after a footfall
def params(i):
    th = math.radians(LEAN + ROCK * math.cos(2 * math.pi * (i - 4) / 6))
    dy = DIP * max(0, math.cos(2 * math.pi * (i - DOWN[0]) / 6))
    return th, dy
def warp(xx, yy, cx, cy, th, dy):
    px, py = xx - cx, yy - cy - dy; c, s = np.cos(th), np.sin(th)
    return cx + c * px + s * py, cy - s * px + c * py
def sword_mask(A, cy):
    a = A[..., 3]; mx = A[..., :3].max(2); mn = A[..., :3].min(2)
    st = (a > 200) & (mx > 110) & (mx - mn < 40); st[int(cy) - 40:] = False
    ys, xs = np.nonzero(st)
    if len(xs) < 100: return np.zeros(a.shape, np.float32)
    k, m = np.polyfit(xs, ys, 1)                                       # the blade's line
    keep = np.abs(ys - (k * xs + m)) < 12; xs, ys = xs[keep], ys[keep]
    x0, x1 = xs.min() - 6, xs.max() + 45                               # tip to past the pommel
    h, w = a.shape; yy, xx = np.mgrid[:h, :w].astype(np.float32)
    d = np.abs(yy - (k * xx + m)) / math.sqrt(1 + k * k)
    inx = np.clip((xx - x0) / 6, 0, 1) * np.clip((x1 - xx) / 6, 0, 1)
    msk = np.clip((22 - d) / 6, 0, 1) * inx
    return msk.astype(np.float32)
def sway(cell, i):
    A = np.asarray(cell).astype(np.float32); h, w = A.shape[:2]; a = A[..., 3:] / 255
    P = np.dstack([A[..., :3] * a, A[..., 3:]])                       # premultiplied, so edges don't darken
    yy, xx = np.mgrid[:h, :w].astype(np.float32); cx, cy = BELT[i]
    wt = np.clip((cy + 25 - yy) / 70, 0, 1)                           # 1 above the chest, 0 below the belt
    th, dy = params(i); sx, sy = warp(xx, yy, cx, cy, th * wt, dy * wt)
    # cape: the body's motion from CAPE_LAG poses ago, plus a billow that grows toward its hem
    thc, dyc = params((i - CAPE_LAG) % 12)
    cxs, cys = warp(xx, yy, cx, cy, thc * wt, dyc * wt)
    ax, ay = cx - 20, cy - 75                                          # where it hangs from the shoulders
    rr = np.hypot(xx - ax, yy - ay); bil = math.radians(CAPE_SWING * math.sin(2 * math.pi * (i - DOWN[0] - CAPE_LAG) / 6)) * np.clip(rr / 140, 0, 1)
    c, s = np.cos(bil), np.sin(bil); qx, qy = cxs - ax, cys - ay
    cxs, cys = ax + c * qx - s * qy, ay + s * qx + c * qy
    cape = np.clip((cx - 32 - xx) / 14, 0, 1) * np.clip((yy - (cy - 95)) / 12, 0, 1)
    sx, sy = sx + (cxs - sx) * cape, sy + (cys - sy) * cape
    # sword and its hand: settle BOB px one pose after each footfall (rigid shift, the blade never bends)
    bob = BOB * max(0, math.cos(2 * math.pi * (i - DOWN[0] - 1) / 6)) ** 2
    sm = sword_mask(A, cy)
    sy = sy - bob * sm
    O = np.dstack([nd.map_coordinates(P[..., k], [sy, sx], order=3, mode='constant') for k in range(4)])
    al = np.clip(O[..., 3], 0, 255); rgb = np.where(al[..., None] > 0, O[..., :3] / np.maximum(al[..., None], 1) * 255, 0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).astype(np.uint8), 'RGBA')
src = Image.open(sys.argv[1]).convert('RGBA'); out = Image.new('RGBA', src.size)
for i in range(12):
    box = (i % 4 * 696, i // 4 * 600, i % 4 * 696 + 696, i // 4 * 600 + 600)
    out.paste(sway(src.crop(box), i), box[:2])
out.save(sys.argv[2])
