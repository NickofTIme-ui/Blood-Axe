# Rurik's walk (Nick 2026-12-26 picked "Dec 22 walk, body moving"): the 22 Dec 12-pose walk
# (legs Nick called "the best ive seen from the footwork"), with the upper body brought to life by
# code, as Gemini's brief asked: he leans into the walk, the chest rocks forward most on the
# passing pose, and the shoulders and sword dip after each footfall. Only the body above the
# belt moves (blended to nothing across the belt), so the painted legs stay to the pixel.
#   python3 tools/rurik-poses/walk12-sway.py <in.png> <out.png>   (696x600 cells, 4 columns)
import math, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
BELT = [(360, y) for y in (310, 312, 301, 292, 290, 295, 301, 306, 300, 290, 289, 293)]   # belt middle per pose
LEAN, ROCK, DIP = 4.0, 2.5, 9.0     # degrees forward, degrees of rock, px the shoulders drop on a footfall
DOWN = (1, 7)                        # the poses where the weight lands
def sway(cell, i):
    A = np.asarray(cell).astype(np.float32); h, w = A.shape[:2]; a = A[..., 3:] / 255
    P = np.dstack([A[..., :3] * a, A[..., 3:]])                       # premultiplied, so edges don't darken
    yy, xx = np.mgrid[:h, :w].astype(np.float32); cx, cy = BELT[i]
    wt = np.clip((cy + 25 - yy) / 70, 0, 1)                           # 1 above the chest, 0 below the belt
    th = math.radians(LEAN + ROCK * math.cos(2 * math.pi * (i - 4) / 6)) * wt
    dy = DIP * max(0, math.cos(2 * math.pi * (i - DOWN[0]) / 6)) * wt
    px, py = xx - cx, yy - cy - dy; c, s = np.cos(th), np.sin(th)
    sx, sy = cx + c * px + s * py, cy - s * px + c * py
    O = np.dstack([nd.map_coordinates(P[..., k], [sy, sx], order=3, mode='constant') for k in range(4)])
    al = np.clip(O[..., 3], 0, 255); rgb = np.where(al[..., None] > 0, O[..., :3] / np.maximum(al[..., None], 1) * 255, 0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), al]).astype(np.uint8), 'RGBA')
src = Image.open(sys.argv[1]).convert('RGBA'); out = Image.new('RGBA', src.size)
for i in range(12):
    box = (i % 4 * 696, i // 4 * 600, i % 4 * 696 + 696, i // 4 * 600 + 600)
    out.paste(sway(src.crop(box), i), box[:2])
out.save(sys.argv[2])
