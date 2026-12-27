# Starter-sword guides for the jump, jump attack and Y smash: each finished Graveoath pose
# (art/rurik-poses/v5-air/) with the big sword rubbed out and the plain steel longsword laid on the
# same line, for ChatGPT to paint over (v5-air-steel/prompt.txt). Same idea as steel-guides.py.
# Run from the repo root.
# steel-air-guides.py v5-walk does the same for the walk (v5-walk-steel/).
import json, math, os, sys
import numpy as np
from PIL import Image
SET = sys.argv[1] if len(sys.argv) > 1 else 'v5-air'
V, S, D = f'art/rurik-poses/{SET}/', 'art/rurik-poses/v5-steel/', f'art/rurik-poses/{SET}-steel/'
BLADE, GX, TIP, AY, FLOOR = 330, 430, 1213, 627, 1208   # as in steel-guides.py
os.makedirs(D, exist_ok=True)
M = Image.open(S + 'sword.png').convert('RGB'); al = np.where(np.asarray(M).min(2) > 243, 0, 255).astype(np.uint8)
SW = M.convert('RGBA'); SW.putalpha(Image.fromarray(al)); k = BLADE / (TIP - GX); lines = []
def lay(im, part, at, ang, sx, sy, origin):
    p = part.resize((round(part.width * sx), round(part.height * sy)), 3); R = 1400
    pad = Image.new('RGBA', (2 * R, 2 * R)); pad.alpha_composite(p, (round(R - origin[0] * sx), round(R - origin[1] * sy)))
    pad = pad.rotate(-math.degrees(ang), resample=3); im.paste(pad, (round(at[0] - R), round(at[1] - R)), pad)
for p in json.load(open(V + 'lines.json')):
    if not os.path.exists(f"{V}pose{p['key']}.png"): print('no picture yet:', p['key']); continue
    A = np.array(Image.open(f"{V}pose{p['key']}.png").convert('RGB').resize((1254, 1254)))
    g, t = np.array(p['guard'], float), np.array(p['tip'], float); L = np.hypot(*(t - g)); v = (t - g) / L
    yy, xx = np.mgrid[:1254, :1254]; a = (xx - g[0]) * v[0] + (yy - g[1]) * v[1]; n = np.abs(-(xx - g[0]) * v[1] + (yy - g[1]) * v[0])
    A[(a > 14) & (a < L + 34) & (n < 64)] = 255
    im = Image.fromarray(A); ang = math.atan2(v[1], v[0])
    if SET == 'v5-walk' or p['key'] in ('crouch', 'rise', 'fall', 'peak', 'wind'):   # where the old pommel shows
        lay(im, SW.crop((36, 580, 108, 674)), g - v * (238 if SET == 'v5-walk' else 200), ang, .62, .62, (36, 47))
    lay(im, SW.crop((GX - 25, 440, 1254, 810)), g, ang, k, k * 1.12, (25, AY - 440))
    im.save(f"{D}guide-{p['key']}.png")
    q = dict(p); q['tip'] = [round(float(c), 1) for c in g + v * BLADE]; lines.append(q)
json.dump(lines, open(D + 'lines.json', 'w'))
