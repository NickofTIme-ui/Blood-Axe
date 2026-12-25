# bake-ascent-strip.py: lays the Shattered Ascent's painted scenes (assets/env/ascent/scene_*.png)
# end to end as ONE continuous painting, and saves it as scene_strip_0..4.jpg, which
# view/AscentPlates.js lays along the level. Run it again after repainting any scene:
#   pip install pillow numpy scipy;  python3 tools/bake-ascent-strip.py
#
# Why baked: faded over each other in the game, two scenes were both half there at every join
# (mountains showing through a cliff), the later one's soft top let the earlier one's far edge
# through as a ruled line in the sky, and the shorter scenes left the sky to the backdrop. Here
#   - the short scenes (battery, camps, pass) get more of the same painted sky above them;
#   - scenes follow each other open side to open side and cliff to cliff where they can;
#   - each join is cut along the path where the two paintings differ least (round the rocks, not
#     straight), hard for fine detail, wide and soft for light and colour. Nothing is see-through.
from PIL import Image
import numpy as np, os, sys
from scipy.ndimage import gaussian_filter as blur, gaussian_filter1d as blur1

ENV = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'env', 'ascent')
OUT = sys.argv[1] if len(sys.argv) > 1 else ENV
TOP, FOOT = -96, 450          # the strip, in world px (two pixels of paint to each)
X0, TILES, OVER = -180, 5, 2  # (OVER: world px each tile runs on under the next)
HAVE = lambda n: os.path.exists(f'{ENV}/scene_{n}.png')

# [left edge (world), its foot (world), painting, where the cut into it may run:
#  (from this height down, x from, x to), ...], and, where a cliff has to end against open sky,
#  the outline it ends on: (height, x) down it, cut hard along the painting's own rocks]
SPOTS = [
    (-180, 450, 'road', None),
    (700, 450, 'road_c', [(TOP, 720, 890)]),
    (1580, 450, 'road_b', [(TOP, 1600, 1770)]),
    (2340, 450, 'road', [(TOP, 2360, 2640), (200, 2470, 2540), (330, 2360, 2560)],
     [(-60, 2566), (-34, 2568), (-20, 2558), (2, 2566), (8, 2556), (40, 2560), (48, 2551), (84, 2556), (100, 2566), (130, 2575), (145, 2566), (160, 2545), (178, 2525), (190, 2515)]),
    (3217, 450, 'refuge', [(TOP, 3235, 3500)]),
    (3760, 450, 'road_c', [(TOP, 4095, 4290)]),
    (4757, 450, 'causeway', [(TOP, 4762, 4840)]),
    (5700, 450, 'road_b', [(TOP, 5715, 5830)]),
    (6200, 380, 'battery', [(TOP, 6215, 6770), (50, 6215, 6420)]),
    (6960, 450, 'road_c', [(TOP, 6970, 7270), (100, 7000, 7086)]),
    (7560, 450, 'camp_b', [(TOP, 7570, 7770), (140, 7570, 7740)],
     [(-24, 7603), (-4, 7624), (14, 7629), (20, 7652), (46, 7660), (52, 7684), (80, 7692), (88, 7714), (112, 7722), (120, 7742), (134, 7748)]),
    (8330, 450, 'camp', [(TOP, 8335, 8430)]),
    (8900, 450, 'pass', [(TOP, 8905, 9000)]),
]
H = (FOOT - TOP) * 2


def paint(n):
    return np.asarray(Image.open(f'{ENV}/scene_{n}.png').convert('RGB')).astype(np.float32)


def cut(ga, gb, allowed):
    """the least-difference path down two pictures (at 1/4 size), one x per row"""
    edge = lambda q: np.abs(np.gradient(q.sum(2), axis=1))
    cost = (np.abs(ga - gb).sum(2) * .5 + 2.2 * (edge(ga) + edge(gb)))[::4, ::4] + 3
    cost = np.where(allowed[::4, ::4], cost, 1e5)
    n = cost.shape[1]; back = np.zeros(cost.shape, int); steps = range(-3, 4)
    for y in range(1, len(cost)):
        c = np.stack([np.pad(cost[y - 1], 3, constant_values=1e9)[3 + s:3 + s + n] + abs(s) * 4 for s in steps])
        k = c.argmin(0); back[y] = k - 3; cost[y] += c[k, np.arange(n)]
    x = int(cost[-1].argmin()); path = [x]
    for y in range(len(cost) - 1, 0, -1):
        x = min(n - 1, max(0, x + back[y, x])); path.append(x)
    return np.repeat(np.array(path[::-1]) * 4 + 2, 4)


def blend(a, b, m, soft=(2, 7, 20, 46)):
    """b over a where m is 1: fine detail changes hard on the line, colour and light gently"""
    out = 0; pa, pb = a, b
    for s, f in zip((2, 8, 26, None), soft):
        la, lb = (blur(a, (s, s, 0), mode='nearest'), blur(b, (s, s, 0), mode='nearest')) if s else (0, 0)
        k = blur(m, (f, f, 0), mode='nearest')
        out = out + (pa - la) * (1 - k) + (pb - lb) * k; pa, pb = la, lb
    return np.clip(out, 0, 255)


def join(a, b, lap, windows=None, x0=0, crag=None):
    """b laid on the end of a, `lap` pixels of it over a"""
    ca, cb = a[:, -lap:], b[:, :lap]
    ok = np.zeros((len(a), lap), bool)
    for y, lo, hi in windows or [(TOP, x0 + 10, x0 + lap / 2 - 10)]:
        r = slice(max(0, int((y - TOP) * 2)), None); ok[r] = False
        ok[r, int((lo - x0) * 2):int((hi - x0) * 2)] = True
    if crag:
        rows = np.arange(int((crag[0][0] - TOP) * 2), int((crag[-1][0] - TOP) * 2))
        line = np.interp(rows / 2 + TOP, *zip(*crag))
        for r, x in zip(rows, line):
            ok[r] = False; ok[r, int((x - x0) * 2) - 8:int((x - x0) * 2) + 9] = True
    p = cut(blur(ca, (3, 3, 0)), blur(cb, (3, 3, 0)), ok)[:len(a)]
    p = blur1(np.pad(p, (0, len(a) - len(p)), mode='edge').astype(float), 2)
    m = (np.arange(lap)[None] > p[:, None]).astype(np.float32)[..., None]
    mid = blend(ca, cb, m)
    if crag: # (rock against sky: its outline is hard in light and colour too, or it hangs there in a haze)
        y = np.arange(len(a)); w = np.clip(np.minimum(y - rows[0], rows[-1] - y) / 24, 0, 1)[:, None, None]
        mid = mid * (1 - w) + blend(ca, cb, m, (1, 1.2, 1.6, 2)) * w
    # (and at the lap's two ends exactly the neighbours' own paint)
    x = np.arange(lap); e = np.clip(np.minimum(x, lap - 1 - x) / 40, 0, 1)[None, :, None]
    mid = mid * e + np.where(x[None, :, None] < lap / 2, ca, cb) * (1 - e)
    return np.concatenate([a[:, :-lap], mid, b[:, lap:]], 1)


def sky():
    """a wide stretch of open painted sky: the refuge's left half and the gorge's, half as big again"""
    big = lambda q: np.asarray(Image.fromarray(q.astype('uint8')).resize((q.shape[1] * 3 // 2, 480), Image.LANCZOS)).astype(np.float32)
    return join(big(paint('refuge')[:320, 0:960]), big(paint('causeway')[:320, 640:1700]), 240)


def full(n, foot, k):
    """a scene brought to the strip's height: more sky over a short one, more road under it"""
    a = paint(n); need = (foot - TOP) * 2 - len(a)
    if need > 0:
        s = SKY[:, ::-1] if k % 2 else SKY
        s = s[:need + 90, (k * 97) % (s.shape[1] - a.shape[1]):][:, :a.shape[1]]
        # (joined as two scenes are, on its side: a on top of the sky's foot, round its peaks)
        a = join(s.transpose(1, 0, 2), a.transpose(1, 0, 2), 90, [(TOP, 2, 43)]).transpose(1, 0, 2)
    a = a[-(foot - TOP) * 2:]
    under = H - len(a)
    if under > 0: # (the high pass's road, joined on round its stones; its own foot turned over made patterns)
        g = paint('pass')[-(under + 70):]
        a = join(a.transpose(1, 0, 2), g.transpose(1, 0, 2), 70, [(TOP, 4, 31)]).transpose(1, 0, 2)
    return a


if __name__ == '__main__':
    SKY = sky(); strip = None
    for k, (x, foot, n, win, *crag) in enumerate(SPOTS):
        b = full(n, foot, k)
        strip = b if strip is None else join(strip, b, strip.shape[1] - (x - X0) * 2, win, x, *crag)
    w = strip.shape[1] // TILES
    print('strip', strip.shape, 'tile width (world)', w / 2)
    im = Image.fromarray(strip.astype('uint8'))
    for i in range(TILES):
        im.crop((i * w, 0, min(strip.shape[1], (i + 1) * w + OVER * 2), H)).save(f'{OUT}/scene_strip_{i}.jpg', quality=90, subsampling=0)
