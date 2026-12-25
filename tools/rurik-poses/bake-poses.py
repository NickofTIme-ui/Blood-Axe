# Cuts the V5 swing paintings (art/rurik-poses/v5/pose<key>.png, one 1254 px picture per pose)
# into one sheet of 760x640 frames, feet at 380,502.
#   python3 tools/rurik-poses/bake-poses.py <v5|v5-steel> <out.png> <cols> <key@X,Y,S>...
# v5 = Graveoath, v5-steel = the starter sword, v5-air / v5-air-steel = jump, jump attack, Y smash,
# v5-walk / v5-walk-steel = the walk.
# X,Y,S = the crop of the old 696x600 frame the picture shows (guide crops: v5/crops.json).
# Unlike bake-grid.py nothing here recolours pale edge pixels: that pass ate the sword's silver
# edge. White is taken out from the outside in, the edge is unmixed from white, and that is all.
import json, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
A5, REF = f'art/rurik-poses/{sys.argv[1]}/', 'assets/sprites/heroes-hd/rurik-ulricOath-idleHD.png'
# poses whose blade has hair or cape right behind it: no straight edge to follow there
BEHIND = {'v5-steel': ('1', '9', '10'), 'v5-air-steel': ('crouch', 'rise', 'fall'),
          'v5-walk-steel': tuple(map(str, range(12)))}.get(sys.argv[1], ('9', '10'))
FW, FH, GROUND, OX, OY = 760, 640, 502, 32, 40

def blade_edges(d, guard, tip, point=False):
    # the painted steel edge can be as pale as the paper: follow the blade's two outer edges along
    # its line and hold them where most of the blade says they are, so no bite is taken out
    g, t = np.array(guard, float), np.array(tip, float); L = np.hypot(*(t - g)); v = (t - g) / L
    yy, xx = np.mgrid[:d.shape[0], :d.shape[1]]; a = (xx - g[0]) * v[0] + (yy - g[1]) * v[1]; n = -(xx - g[0]) * v[1] + (yy - g[1]) * v[0]
    keep = np.zeros(d.shape, bool); T = np.arange(int(.22 * L), int(.79 * L)); band = (a > T[0]) & (a < T[-1]) & (np.abs(n) < 48)
    ai = np.round(a).astype(int); ink = band & (d > 16)
    fits = {}
    for side in (1, -1):
        e = np.zeros(int(L) + 2); np.maximum.at(e, ai[ink & (n * side > 0)], (n * side)[ink & (n * side > 0)])
        fit = np.median(e[T]); ok = np.abs(e[T] - fit) < 8
        k = np.polyfit(T[ok], e[T][ok], 1) if ok.sum() > 40 else (0, fit)
        fits[side] = k; edge = np.polyval(k, a); keep |= band & (n * side > edge * .5) & (n * side <= edge)
    if point:   # the tapering point: its two sides mirror each other about the blade's own middle line,
        # so a pale side follows the darker one, and it never stands out past the straight part's edge
        up, dn = np.polyval(fits[1], a), np.polyval(fits[-1], a); off = np.abs(n - (up - dn) / 2); half = (up + dn) / 2
        P = np.arange(int(.77 * L), int(L)); tail = (a > P[0]) & (a < P[-1]); on = tail & (off <= half + 1) & (d > 16); w = np.zeros(int(L) + 2)
        np.maximum.at(w, ai[on], off[on]); fit = nd.median_filter(w[P], 9)
        keep |= tail & (off <= np.minimum(half, fit[np.clip(ai - P[0], 0, len(P) - 1)] - .5))
    else:   # the smash's point is buried: the floor cuts the blade off level, so nothing pale is held below that
        sunk = (a > .8 * L) & (a < L * 1.05) & (np.abs(n) < 48) & (d > 150)
        if sunk.any() and v[1] > 0: keep &= yy <= yy[sunk].max() + 1
    return keep

def key(rgb, line=None, point=False):
    a = rgb.astype(np.float32); d = 255 - a.min(2); sat = (a.max(2) - a.min(2)) / (a.max(2) + 1)
    white = d < 14
    lab, n = nd.label(white); size = np.bincount(lab.ravel())
    edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); keep = np.zeros(n + 1, bool); keep[edge] = True
    # shut-in white: a gap (legs, hair, the blade's open arch) is big, or ringed with strong colour
    for i, box in enumerate(nd.find_objects(lab), 1):
        if keep[i] or size[i] < 4: continue
        big = tuple(slice(max(0, b.start - 5), b.stop + 5) for b in box); blob = lab[big] == i
        ring = nd.binary_dilation(blob, iterations=5) & ~nd.binary_dilation(blob, iterations=2)
        keep[i] = size[i] > 150 or np.median(sat[big][ring]) > .5
    keep[0] = False; out = keep[lab]
    # the off-white dregs between strands of hair and the cape's tatters, touching or shut in by colour
    lab, n = nd.label((d < 70) & (sat < .14) & ~out); hair = nd.uniform_filter(np.where(sat > .55, 1., 0.), 25) > .3
    for i, box in enumerate(nd.find_objects(lab), 1):
        big = tuple(slice(max(0, b.start - 4), b.stop + 4) for b in box); blob = lab[big] == i
        ring = nd.binary_dilation(blob, iterations=3) & ~blob & ~out[big]
        if 2 < blob.sum() < 120 and hair[big][blob].mean() > .5 and ring.any() and np.median(sat[big][ring]) > .5 and a.min(2)[big][blob].max() > 225: out[big] |= blob
    if line: blade = blade_edges(d, *line, point); out &= ~blade
    near = nd.binary_dilation(out, iterations=2)
    al = np.where(out, 0, np.where(near, np.clip((d - 6) / 70, 0, 1), 1))
    # a pale steel edge is solid metal, not haze: only its outermost pixel may be soft
    steel = near & ~out & (sat < .16) & (nd.uniform_filter((d > 25).astype(np.float32), 9) > .45)
    al = np.where(steel, np.maximum(al, .55), al)
    if line: al = np.where(blade & ~nd.binary_dilation(out, iterations=1), 1, al)
    m = al[..., None]; col = np.where((m > 0) & (m < 1), (a - 255 * (1 - m)) / np.maximum(m, .1), a).clip(0, 255)
    idx = nd.distance_transform_edt(al < .5, return_indices=True, return_distances=False)
    col = np.where(al[..., None] < .5, col[idx[0], idx[1]], col)
    lab, n = nd.label(al > .3); size = np.bincount(lab.ravel()); al[(lab > 0) & (size[lab] < 200)] = 0
    return np.dstack([col, al * 255]).round().astype(np.uint8)

def shrink(im, s):  # premultiplied, so no colour creeps in from the clear pixels
    A = np.asarray(im).astype(np.float32); A[..., :3] *= A[..., 3:] / 255
    B = np.dstack([np.asarray(Image.fromarray(A[..., c]).resize((s, s), Image.LANCZOS)) for c in range(4)])
    B[..., :3] = B[..., :3] / np.maximum(B[..., 3:], 1) * 255
    return Image.fromarray(B.clip(0, 255).round().astype(np.uint8), 'RGBA')

def armour(A):
    mx, mn = A[..., :3].max(-1).astype(int), A[..., :3].min(-1).astype(int)
    return (A[..., 3] > 200) & ((mx - mn) / (mx + 1) > .3)

def detail(im):
    A = np.asarray(im).astype(np.float32); m = nd.binary_erosion(A[..., 3] > 200, iterations=2)
    return np.abs(nd.laplace(A[..., :3].mean(-1)))[m].mean()

def sharp(f, p):
    if not p: return f
    q = f.convert('RGB').filter(ImageFilter.UnsharpMask(1, p, 2)).convert('RGBA'); q.putalpha(f.getchannel('A')); return q

def main():
    out, cols = sys.argv[2], int(sys.argv[3]); R = Image.open(REF).convert('RGBA'); rA = np.asarray(R)
    L = json.load(open(A5 + 'lines.json')); lines = {str(p['key']): (p['guard'], p['tip']) for p in L}
    AIR = {str(p['key']) for p in L if p.get('air')}   # off the ground: stays where it was painted
    rb = rA[armour(rA)][:, :3].astype(np.float32); frames = []
    for arg in sys.argv[4:]:
        k, _, c = arg.partition('@'); X, Y, S = map(int, c.split(','))
        im = shrink(Image.fromarray(key(np.asarray(Image.open(f'{A5}pose{k}.png').convert('RGB')), lines.get(k) if k not in BEHIND else None, sys.argv[1] in ('v5-air', 'v5-walk') and k != 'smash'), 'RGBA'), S)
        b = armour(np.asarray(im)); b[:, int(465 - X) if X < 465 else S:] = False  # his boots, not the sword's tip
        low = np.nonzero(b.sum(1) > 6)[0].max() + 1
        if k in AIR: low = GROUND - Y - OY
        f = Image.new('RGBA', (FW, FH)); f.paste(im, (X + OX, GROUND - low)); frames.append(f)
        print(k, 'soles moved', GROUND - low - (Y + OY))
    px = np.concatenate([np.asarray(f)[armour(np.asarray(f))][:, :3] for f in frames]).astype(np.float32)
    m, s, rm, rs = px.mean(0), px.std(0), rb.mean(0), rb.std(0); print('colour', m.round(), 'to', rm.round())
    done = []
    for f in frames:  # one match for the whole set, so nothing flickers
        A = np.asarray(f).astype(np.float32); mx = A[..., :3].max(-1); sat = (mx - A[..., :3].min(-1)) / (mx + 1)
        w = np.clip((sat - .15) / .15, 0, 1)[..., None]
        C = A.copy(); C[..., :3] = A[..., :3] * (1 - w) + ((A[..., :3] - m) / s * rs + rm) * w
        C[..., :3] *= 1 - .2 * (1 - w)  # the steel down to his standing art's tone, not a flash
        done.append(Image.fromarray(C.clip(0, 255).round().astype(np.uint8), 'RGBA'))
    rd = detail(R); d0 = np.mean([detail(f) for f in done]); amt = 0
    while amt < 60 and np.mean([detail(sharp(f, amt)) for f in done]) < rd: amt += 10
    print('detail', d0.round(1), 'his standing art', rd.round(1), 'sharpen', amt)
    sheet = Image.new('RGBA', (FW * cols, FH * -(-len(done) // cols)))
    for i, f in enumerate(done): sheet.paste(sharp(f, amt), (i % cols * FW, i // cols * FH))
    sheet.save(out)
main()
