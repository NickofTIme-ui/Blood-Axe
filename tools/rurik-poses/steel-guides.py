# Starter-sword guides for the V5 swing: each finished Graveoath pose with the big sword rubbed out
# and the plain steel longsword (v5-steel/sword.png) laid on the very same line. ChatGPT then paints
# each one over (v5-steel/prompt.txt). Run from the repo root.
import json, math
import numpy as np
from PIL import Image
V, D = 'art/rurik-poses/v5/', 'art/rurik-poses/v5-steel/'
BLADE, GX, TIP, AY = 330, 430, 1213, 627   # blade length in the 1254 px picture; guard, tip, axis in sword.png
M = Image.open(D + 'sword.png').convert('RGB'); a = np.asarray(M).astype(int)
al = np.where(a.min(2) > 243, 0, 255).astype(np.uint8)
S = M.convert('RGBA'); S.putalpha(Image.fromarray(al))
POMMEL = {1: (876, 843), 3: (872, 692), 9: (465, 810), 10: (705, 857), 'idle': (567, 948)}  # where the old pommel shows
k = BLADE / (TIP - GX); lines = []
def lay(im, part, at, ang, sx, sy, origin):
    p = part.resize((round(part.width * sx), round(part.height * sy)), 3); R = 1400
    pad = Image.new('RGBA', (2 * R, 2 * R)); pad.alpha_composite(p, (round(R - origin[0] * sx), round(R - origin[1] * sy)))
    pad = pad.rotate(-math.degrees(ang), resample=3); im.paste(pad, (round(at[0] - R), round(at[1] - R)), pad)
# his ready stance, cut out of the game's own sheet (crop 124,-42,520 of the 696x600 frame)
I = Image.open('assets/sprites/heroes-hd/rurik-ulricOath-idleHD.png').convert('RGBA')
W = Image.new('RGBA', (520, 520), 'white'); c = I.crop((124, 0, 644, 478)); W.alpha_composite(c, (0, 42))
IDLE = W.convert('RGB').resize((1254, 1254), 3)
POSES = json.load(open(V + 'lines.json')) + [{'key': 'idle', 'crop': [124, -42, 520], 'guard': [728, 755], 'tip': [1030, 328]}]
for p in POSES:
    im = IDLE if p['key'] == 'idle' else Image.open(f"{V}pose{p['key']}.png").convert('RGB'); A = np.array(im)
    g, t = np.array(p['guard'], float), np.array(p['tip'], float); v = (t - g) / np.hypot(*(t - g)); L = np.hypot(*(t - g))
    if p['key'] == 9: L += 20
    yy, xx = np.mgrid[:1254, :1254]; al_ = (xx - g[0]) * v[0] + (yy - g[1]) * v[1]; n = np.abs(-(xx - g[0]) * v[1] + (yy - g[1]) * v[0])
    if p['key'] != 10: A[(al_ > 14) & (al_ < L + 30) & (n < 64)] = 255
    else: A[(al_ > 238) & (n < 62)] = 255
    im = Image.fromarray(A); ang = math.atan2(v[1], v[0])
    if p['key'] in POMMEL: lay(im, S.crop((36, 580, 108, 674)), POMMEL[p['key']], ang, .62, .62, (36, 47))
    lay(im, S.crop((GX - 25, 440, 1254, 810)), g, ang, k, k * 1.12, (25, AY - 440))
    if p['key'] == 10:  # this blade runs behind his shoulder and hair
        B = np.array(im); back = (al_ > 24) & (al_ <= 238); B[back] = A[back]; im = Image.fromarray(B)
    im.save(f"{D}guide{p['key']}.png")
    q = dict(p); q['tip'] = [round(float(c), 1) for c in g + v * BLADE]; 
    if p['key'] != 'idle': lines.append(q)
json.dump(lines, open(D + 'lines.json', 'w'))
o = Image.new('RGB', (2000, 800))
for i in range(10): o.paste(Image.open(f'{D}guide{i+1}.png').resize((400, 400), 3), (i % 5 * 400, i // 5 * 400))
o.save('/tmp/steel-guides.png')
