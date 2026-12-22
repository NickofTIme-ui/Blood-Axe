# ChatGPT painted the starter sword a different length in each walk grid (161 to 209 px), so it
# would grow and shrink as he walks, and from walk to swing. Lays the blade of pose 9, cut to the
# length it has in his swings, over every pose along its own sword line.
#   python3 tools/rurik-poses/match-blade.py   (steel-walk-*.png -> steel-walk-*-m.png)
import numpy as np
from PIL import Image
from scipy import ndimage as nd
C = 627
LENGTH = 170  # 123 px in the game's frame, as in rurik-ulric-swingV4
# (where the blade meets the guard, the tip) in each pose's cell
LINES = [((280, 300), (143, 215)), ((280, 300), (144, 214)), ((283, 292), (147, 209)), ((283, 287), (151, 208)),
         ((274, 292), (106, 194)), ((276, 297), (110, 198)), ((275, 301), (106, 200)), ((280, 302), (110, 202)),
         ((273, 297), (101, 178)), ((273, 291), (102, 177)), ((272, 290), (101, 176)), ((275, 294), (103, 185))]
grids = {c: Image.open(f'art/rurik-poses/steel-walk-{c}.png').convert('RGB') for c in 'abc'}
cell = lambda i: np.asarray(grids['abc'[i // 4]])[i % 4 // 2 * C:i % 4 // 2 * C + C, i % 4 % 2 * C:i % 4 % 2 * C + C].astype(np.float32)

def frame(line):
    (gx, gy), (tx, ty) = line
    L = np.hypot(tx - gx, ty - gy); return np.array([gx, gy], float), np.array([tx - gx, ty - gy]) / L, L

g0, u0, L0 = frame(LINES[9]); n0 = np.array([-u0[1], u0[0]])
src = cell(9)
yy, xx = np.mgrid[0:C, 0:C].astype(np.float32)
along = (xx - g0[0]) * u0[0] + (yy - g0[1]) * u0[1]; across = (xx - g0[0]) * n0[0] + (yy - g0[1]) * n0[1]
sat = (src.max(2) - src.min(2)) / (src.max(2) + 1)
strip = (along > 6) & (along < L0 + 2) & (np.abs(across) < 11)
steel = strip & (sat < .22) & (src.min(2) < 246)
steel = nd.binary_fill_holes(nd.binary_closing(steel, iterations=3)) & strip
lab, k = nd.label(steel); steel = lab == np.bincount(lab.ravel())[1:].argmax() + 1
print('blade px', steel.sum(), 'half width', np.abs(across[steel]).max())
out = {c: np.asarray(grids[c]).astype(np.float32).copy() for c in 'abc'}
for i in range(12):
    g, u, L = frame(LINES[i]); n = np.array([-u[1], u[0]])
    a = (xx - g[0]) * u[0] + (yy - g[1]) * u[1]; k = np.where(a > 0, a * L0 / LENGTH, a); b = (xx - g[0]) * n[0] + (yy - g[1]) * n[1]
    sy, sx = g0[1] + k * u0[1] + b * n0[1], g0[0] + k * u0[0] + b * n0[0]
    m = nd.map_coordinates(steel.astype(np.float32), [sy, sx], order=1)[..., None]
    new = np.dstack([nd.map_coordinates(src[..., c], [sy, sx], order=3, mode='nearest') for c in range(3)]).clip(0, 255)
    sl = np.s_[i % 4 // 2 * C:i % 4 // 2 * C + C, i % 4 % 2 * C:i % 4 % 2 * C + C]
    O = out['abc'[i // 4]]; old = O[sl]
    # what the old blade leaves showing past the new one, out where there is only white behind it
    old[(np.abs(b) < 14) & (a > 95) & ((old.max(2) - old.min(2)) / (old.max(2) + 1) < .3) & (m[..., 0] < .5)] = 255
    O[sl] = O[sl] * (1 - m) + new * m
out['a'][1007:1025, 919:946] = 255  # a stray brush tick off his belt
for c in 'abc': Image.fromarray(out[c].round().astype(np.uint8)).save(f'art/rurik-poses/steel-walk-{c}-m.png')
