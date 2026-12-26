# Guides for Rurik's walk seen from the back, the front and the two three-quarter views (walkU, walkD, walkUD, walkDD),
# to match his side walk (walkV5). A plain 3D mannequin at his size walks the side walk's own gait,
# seen a little from above like the game's floor; ChatGPT paints the real man over it.
#   python3 tools/rurik-poses/turn-guides.py master    one guide per view, painted first
# Run from the repo root. Pictures show a 475 px crop of the frame at 1254 px, as in walk-guides.py.
import math, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
D = 'art/rurik-poses/v5-turn/'
N, S = 1254, 475
K = N / S
FOOT = (237, 415)                       # the point on the floor under his hips, in the crop
PITCH = math.radians(20)                # how far we look down on him
TURN = {'D': 90, 'DD': 45, 'UD': -45, 'U': -90}     # 0 = walking right, 90 = at us, -90 = away
BLADE = {'D': (62, 46), 'DD': (20, 32), 'UD': (-42, 34), 'U': (62, 46)}      # how far the blade swings out from straight back, and how steep it lies, so it reads in each view
CYCLE, STANCE = 290, .6                 # floor covered in a cycle (frame px), and the share of it a foot is down
HIP, THIGH, SHIN, ANKLE = 134, 64, 62, 13

def foot(p):  # one foot at phase p: how far ahead of the hips, ankle height, how far it is tipped (toes up +)
    p %= 1
    if p < STANCE:
        x = 74 - p * CYCLE
        if p < .08: return x, ANKLE + 3 * (1 - p / .08), 20 * (1 - p / .08)
        lift = max(0, (p - .36) / (STANCE - .36)); return x + 10 * lift, ANKLE + 24 * lift ** 1.4, -48 * lift ** 1.2
    q = (p - STANCE) / (1 - STANCE); e = q * q * (3 - 2 * q); a, b = 74 - STANCE * CYCLE + 10, 74
    return a + (b - a) * e, ANKLE + 3 * q + 24 * (1 - q) + 15 * math.sin(math.pi * q), -48 * (1 - q) ** 1.5 + 20 * q ** 2

def pose(p):  # joints: x ahead, y to his right, z up; p = phase of his right (sword side) leg
    bob = 4 * math.cos(4 * math.pi * (p - .28)); hz = HIP - 4 + bob; J = {}
    for s, q in ((1, p), (-1, p + .5)):
        fx, az, tip = foot(q); h = np.array([3 * s * math.cos(2 * math.pi * p), 21. * s, hz]); a = np.array([fx, 20. * s, az])
        v = a - h; d = np.linalg.norm(v); m = min(d, THIGH + SHIN - .5); a2 = h + v / d * m
        c = (THIGH ** 2 + m * m - SHIN ** 2) / (2 * m); up = v / d; fwd = np.array([1., .12 * s, 0]); fwd -= up * fwd.dot(up); fwd /= np.linalg.norm(fwd)
        k = h + up * c + fwd * math.sqrt(max(0, THIGH ** 2 - c * c)); t = math.radians(tip)
        J[s] = dict(hip=h, knee=k, ankle=a2, heel=a2 + [-9, 0, -9], toe=a2 + [27 * math.cos(t), 3 * s, 27 * math.sin(t) - 6])
    return J, hz, bob

def draw(view, p, legs_only=False):
    th = math.radians(TURN[view]); J, hz, bob = pose(p); items = []
    def P(v):  # frame px on screen, and how near it is
        x, y, z = v; r = x * math.cos(th) - y * math.sin(th); n = x * math.sin(th) + y * math.cos(th)
        return FOOT[0] + r, FOOT[1] + n * math.sin(PITCH) - z * math.cos(PITCH), n * math.cos(PITCH) + z * math.sin(PITCH)
    def cap(a, b, ra, rb, col, push=0): items.append((P((np.array(a) + b) / 2)[2] + push, 'c', P(a), P(b), ra, rb, col))
    for s, c1, c2 in ((1, (70, 120, 210), (110, 160, 235)), (-1, (60, 150, 90), (110, 195, 135))):
        j = J[s]; cap(j['hip'], j['knee'], 19, 14, c1); cap(j['knee'], j['ankle'], 14, 10, c2); cap(j['heel'], j['toe'], 9, 8, tuple(int(v * .7) for v in c1))
    if not legs_only:
        tw = 5 * math.cos(2 * math.pi * p); z = lambda h: h + bob
        cap([0, -14, z(140)], [0, 14, z(140)], 24, 24, (150, 150, 160)); cap([2, 0, z(152)], [3, 0, z(205)], 33, 40, (170, 170, 180))
        sh = {s: np.array([2 - s * tw, 45. * s, z(214)]) for s in (1, -1)}
        for s in sh: cap(sh[s], sh[s] + [0, 0, -4], 20, 18, (185, 185, 195))
        cap([5, 0, z(230)], [8, 0, z(256)], 12, 21, (225, 180, 150))
        nose = [30, 0, z(252)]; cap([26, 0, z(252)], nose, 4, 3, (200, 80, 60), 5)
        # sword arm: the fist in front of his right shoulder, the blade lying on that shoulder
        e = sh[1] + [12, 14, -44]; cap(sh[1], e, 16, 13, (70, 120, 210))
        b, el = map(math.radians, BLADE[view]); u = np.array([-math.cos(b) * math.cos(el), math.sin(b) * math.cos(el), math.sin(el)])
        rest = sh[1] + [0, -4, 20]; f2 = rest - u * 48
        cap(e, f2, 13, 11, (110, 160, 235)); cap(f2, f2 + [1, 0, 0], 13, 13, (50, 80, 150), 6)
        cap(f2 - u * 18, rest - u * 6, 4, 4, (30, 30, 30), 3); cap(rest - u * 6, rest + u * 204, 13, 8, (120, 120, 130), 0)
        a = .35 * math.cos(2 * math.pi * p) + .12   # the free arm goes with the right leg
        e = sh[-1] + [44 * math.sin(a), -9, -44 * math.cos(a)]; f = e + [40 * math.sin(a + .45), 3, -40 * math.cos(a + .45)]
        cap(sh[-1], e, 16, 13, (60, 150, 90)); cap(e, f, 13, 11, (110, 195, 135)); cap(f, f + [1, 0, -4], 12, 11, (40, 100, 60))
    im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im)
    for _, _, a, b, ra, rb, col in sorted(items, key=lambda i: i[0]):
        for w, c in ((1.2, tuple(int(v * .45) for v in col)), (0, col)):
            for t in np.linspace(0, 1, 40):
                x, y, r = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ra + (rb - ra) * t + w
                d.ellipse([(x - r) * K, (y - r) * K, (x + r) * K, (y + r) * K], fill=c + (255,))
    return im

if __name__ == '__main__' and sys.argv[1] == 'master':    # the one body per view that ChatGPT paints first
    for v in TURN: o = Image.new('RGB', (N, N), 'white'); m = draw(v, 1 / 12); o.paste(m, (0, 0), m); o.save(D + f'guide-{v}.png')

# THE STEPS. His body, sword and cape are one painting per view (master-*.png) and stay the same in all 12
# steps, so nothing above the belt can flicker; only the legs are painted step by step, under it.
WAIST = (627, 740)                      # the belt buckle in the masters
STEPS = {'D': range(6), 'U': range(6), 'DD': range(12), 'UD': range(12)}    # seen square on, the other six are these mirrored
KEEP = {'D': [[(0, 0), (N, 0), (N, 690), (0, 690)], [(515, 690), (718, 690), (722, 880), (660, 890), (655, 905), (627, 958), (600, 905), (600, 885), (505, 885)], [(705, 640), (795, 640), (800, 850), (718, 850)]],
        'DD': [[(0, 0), (N, 0), (N, 690), (0, 690)], [(500, 690), (720, 690), (722, 830), (690, 850), (697, 905), (680, 972), (655, 930), (640, 868), (505, 835)], [(740, 690), (900, 690), (900, 800), (740, 800)]],
        'U': [[(0, 0), (N, 0), (N, 905), (0, 905)]], 'UD': [[(0, 0), (N, 0), (N, 760), (735, 760), (725, 805), (668, 815), (668, 905), (0, 905)]]}

def white_out(im):  # the paper white around a painting (and the closed-in patches of it) made clear
    rgb = np.asarray(im.convert('RGB').resize((N, N))); lab, n = nd.label(rgb.min(2) > 241); size = np.bincount(lab.ravel())
    edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); out = np.isin(lab, edge[edge > 0]) | ((lab > 0) & (size[lab] > 150))
    return np.dstack([rgb, np.where(nd.binary_dilation(out), 0, 255).astype(np.uint8)])

def cut(im, polys):
    A = white_out(im); m = Image.new('1', (N, N))
    for q in polys: ImageDraw.Draw(m).polygon(q, fill=1)
    A[..., 3][~np.asarray(m)] = 0; return Image.fromarray(A)

def rise(i, i0=1): return round(-4 * (math.cos(4 * math.pi * (i / 12 - .28)) - math.cos(4 * math.pi * (i0 / 12 - .28))) * K)   # px the body moves down from the master

def man_legs(view, i, s=1.06):
    n = round(N * s); o = Image.new('RGBA', (N, N)); o.paste(draw(view, i / 12, True).resize((n, n)), (round(WAIST[0] * (1 - s)) - (14 if view == 'UD' else 0), round(WAIST[1] * (1 - s)))); return o

if __name__ == '__main__' and sys.argv[1] == 'legs':
    for v in sys.argv[2:]:
        body = cut(Image.open(D + f'master-{v}.png'), KEEP[v])
        if v in ('D', 'DD'):     # no cape: the legs must stand clear of it
            A = np.asarray(body).copy(); r, g, b = (A[..., c].astype(int) for c in range(3)); yy, xx = np.mgrid[:N, :N]
            red = (r > 60) & (g < .27 * r) & (b < .36 * r); lab, n = nd.label(nd.binary_closing(red, iterations=2)); size = np.bincount(lab.ravel()); size[0] = 0
            A[..., 3][nd.binary_dilation((size[lab] > 400) & (yy > 600) & ((xx < 505) | (xx > 700)), iterations=3)] = 0
            if v == 'DD': A[..., 3][(yy > 640) & (xx < 480)] = 0
            body = Image.fromarray(A)
        for i in STEPS[v]:
            f = Image.new('RGB', (N, N), 'white'); m = man_legs(v, i); f.paste(m, (0, 0), m); f.paste(body, (0, rise(i)), body); f.save(D + f'guide-{v}{i}.png')

if __name__ == '__main__' and sys.argv[1] == 'sheet':     # a look at all of them
    o = Image.new('RGB', (12 * 300, 4 * 300), 'white')
    for r, v in enumerate(TURN):
        for i in range(12): m = draw(v, i / 12).resize((300, 300)); o.paste(m, (i * 300, r * 300), m)
    o.save('/tmp/w/n/mann.png')
