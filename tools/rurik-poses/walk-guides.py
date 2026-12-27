# Guides for Rurik's repainted walk (sheet walkV5): the legs of walk12 (the 22 Dec sheet, kept beside the guides), pose for pose, untouched
# (Nick: "the best ive seen from the footwork"), under the broad upper body of his V5 swings.
#   python3 tools/rurik-poses/walk-guides.py master   the one body everything is built from
#   python3 tools/rurik-poses/walk-guides.py poses    12 guides, once ChatGPT has painted posemaster.png
# The sword arm carries the blade on his shoulder; the far arm swings from the far shoulder, always
# in front of or behind the chest, never on top of the cape (that was the bad left arm).
# Run from the repo root. Every guide shows the crop X,Y,S of the 696x600 walk frame.
import json, math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
H, D = 'assets/sprites/heroes-hd/', 'art/rurik-poses/v5-walk/'
X, Y, S, N = 150, 5, 475, 1254
LEAN = 5                          # degrees: chest up and head high, where the jump pose hunches
BELT_AIR = (370, 367)             # the middle of his belt in airV5's "fall" frame
BELT = [(360, y) for y in (310, 312, 301, 292, 290, 295, 301, 306, 300, 290, 289, 293)]   # and in walk12
W = Image.open(D + 'walk12.png').convert('RGBA')
cell = lambda i: W.crop((i % 4 * 696, i // 4 * 600, i % 4 * 696 + 696, i // 4 * 600 + 600))

def parts(A):  # solid paint, and the cape and belt cloth (true red, in big pieces; brown armour is not)
    r, g, b = (A[..., c].astype(int) for c in range(3)); red = (A[..., 3] > 60) & (r > 70) & (g < .27 * r) & (b < .36 * r)
    lab, n = nd.label(nd.binary_closing(red, iterations=3)); size = np.bincount(lab.ravel()); size[0] = 0
    return A[..., 3] > 60, (size[lab] > 500)

def legs(i):  # below the belt: armour, boots and belt cloth; no cape, no free hand
    A = np.asarray(cell(i)).copy(); solid, red = parts(A); yy, xx = np.mgrid[:600, :696]; x, y = BELT[i]
    cape = nd.binary_dilation(red & (xx < x - 20), iterations=7) & (xx < x - 28)
    A[..., 3][(yy < y - 6) | cape | ((xx < x - 37) & (yy < y + 45)) | ((xx > x + 38) & (yy < y + 36))] = 0
    if i == 2: A[..., 3][(xx > x + 26) & (yy < y + 50)] = 0     # walk12's hand hung low here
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

K = N / S
SHOULDER = (633, 640)                                # his far shoulder in posemaster.png
ARM = [(640, 742), (700, 735), (775, 850), (768, 918), (695, 908), (690, 866), (652, 806)]   # and what shows of that arm
swing = lambda i: math.cos(2 * math.pi * i / 12)     # +1 the free arm is furthest forward (pose 0), -1 furthest back (pose 6)

def master():  # the painted body in layers: cape, free arm, the rest above the belt
    rgb = np.asarray(Image.open(D + 'posemaster.png').convert('RGB').resize((N, N))); d = 255 - rgb.min(2)
    lab, n = nd.label(d < 14); size = np.bincount(lab.ravel()); edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])
    out = np.isin(lab, edge[edge > 0]) | ((lab > 0) & (size[lab] > 150)); A = np.dstack([rgb, np.where(nd.binary_dilation(out), 0, 255)]).astype(np.uint8)
    yy, xx = np.mgrid[:N, :N]; bx, by = round((BELT[1][0] - X) * K), round((BELT[1][1] - Y) * K)
    m = Image.new('1', (N, N)); ImageDraw.Draw(m).polygon(ARM, fill=1); arm = np.asarray(m)
    solid, red = parts(A); cape = nd.binary_dilation(red & (xx < bx - 55), iterations=5) & (A[..., 3] > 0) & (yy > 560) & (xx < bx - 50)
    lab, n = nd.label(cape); size = np.bincount(lab.ravel()); size[0] = 0; cape = nd.binary_fill_holes(lab == size.argmax())
    cut = lambda k: Image.fromarray(np.dstack([rgb, np.where(k, A[..., 3], 0).astype(np.uint8)]))
    return cut(cape), cut(arm), cut(~arm & ~cape & (yy < by + 24)), (bx, by)

def sway(cape, i):  # heavy cloth: the hem lags behind each footfall, the shoulder end stays put
    yy, xx = np.mgrid[:N, :N].astype(np.float32); far = np.clip(np.hypot(xx - 430, yy - 640) / 420, 0, 1) ** 1.5
    t = 2 * math.pi * i / 6; dy = 20 * far * np.sin(t - 2.2 * far); dx = 14 * far * np.sin(t - 1.2 - 2.2 * far); A = np.asarray(cape)
    return Image.fromarray(np.dstack([nd.map_coordinates(A[..., c], [yy - dy, xx - dx], order=1, mode='nearest' if c < 3 else 'constant') for c in range(4)]))

if __name__ == '__main__' and sys.argv[1] == 'poses':
    cape, arm, body, (bx, by) = master(); lines = []
    for i in range(12):
        off = (round((BELT[i][0] - BELT[1][0]) * K), round((BELT[i][1] - BELT[1][1]) * K)); turn = 1.3 * math.cos(2 * math.pi * i / 6)
        c, q = math.cos(math.radians(turn)), math.sin(math.radians(turn))   # where the turned sword lies, for the cutter and the starter sword
        at = lambda x, y: [round(bx + c * (x - bx) + q * (y - by) + off[0], 1), round(by - q * (x - bx) + c * (y - by) + off[1], 1)]
        lines.append({'key': str(i), 'crop': [X, Y, S], 'guard': at(540, 633), 'tip': at(44, 384)})
        up = lambda im: im.rotate(turn, resample=Image.BICUBIC, center=(bx, by), translate=off)
        f = Image.new('RGBA', (N, N)); f.alpha_composite(up(sway(cape, i)))
        a = arm.copy(); ImageDraw.Draw(a).line([SHOULDER, (668, 760)], fill=(92, 58, 44, 255), width=52)
        f.alpha_composite(up(a.rotate(28 + 11 * swing(i) - 32, resample=Image.BICUBIC, center=SHOULDER)))   # 32: how far forward it is in the master
        f.alpha_composite(legs(i).crop((X, Y, X + S, Y + S)).resize((N, N), Image.LANCZOS)); f.alpha_composite(up(body))
        o = Image.new('RGB', (N, N), 'white'); o.paste(f, (0, 0), f); o.save(D + f'guide-{i}.png')
    json.dump(lines, open(D + 'lines.json', 'w'))

# python3 tools/rurik-poses/walk-guides.py steel   the starter sword's 12 poses. ChatGPT painted one
# (v5-walk-steel/posemaster.png, step 1); above the forearm he is the same in every step, only turned
# and moved, so that part is laid over each finished Graveoath pose and the sword never flickers.
TOP = [(0, 0), (N, 0), (N, 775), (800, 775), (740, 768), (719, 745), (694, 742), (650, 748), (430, 722), (398, 668), (275, 742), (0, 752)]
if __name__ == '__main__' and sys.argv[1] == 'steel':
    T = 'art/rurik-poses/v5-walk-steel/'; m = Image.new('L', (N, N)); ImageDraw.Draw(m).polygon(TOP, fill=255); m = m.filter(ImageFilter.GaussianBlur(1.5))
    one = Image.open(T + 'posemaster.png').convert('RGB').resize((N, N)); lines = []; BLADE = 330     # guard to tip, as in steel-guides.py
    bx, by = round((BELT[1][0] - X) * K), round((BELT[1][1] - Y) * K); tilt = lambda i: 1.3 * math.cos(2 * math.pi * i / 6)
    for i, p in enumerate(json.load(open(D + 'lines.json'))):
        how = dict(center=(bx, by), translate=(0, round((BELT[i][1] - BELT[1][1]) * K))); turn = tilt(i) - tilt(1)
        f = Image.open(D + f'pose{i}.png').convert('RGB').resize((N, N))
        f.paste(one.rotate(turn, resample=Image.BICUBIC, fillcolor='white', **how), (0, 0), m.rotate(turn, **how))
        g, t = np.array(p['guard']), np.array(p['tip']); q = dict(p); q['tip'] = [round(float(c), 1) for c in g + (t - g) / np.hypot(*(t - g)) * BLADE]
        lines.append(q); f.save(T + f'pose{i}.png')
    json.dump(lines, open(T + 'lines.json', 'w'))
