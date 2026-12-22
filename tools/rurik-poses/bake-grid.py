# Cuts ChatGPT's 2x2 pose grids of Rurik (art/rurik-poses/) into his 696x600 frames.
# The grids were painted over guides drawn by tools/rurik-poses/guide.js, each cell one crop
# (X, Y, size) of the frame, so a cell goes straight back where the guide put it.
#   python3 tools/rurik-poses/bake-grid.py <out.png> <cols> <ref.png> <grid.png@X,Y,S>...
#   --dip 1,4,2,...  sinks the upper body this many pixels onto the legs, pose by pose: the
#                    weight coming down on the front foot (Muybridge, animators' "down" pose)
# White is keyed from the outside in (white glints on the blade stay solid), the soles are
# set on y=462, the colours are matched to the reference sheet and the detail is brought up
# to (never past) the reference's.
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
FW, FH, GROUND = 696, 600, 462
FEET = 465  # nothing right of this is a boot (a lowered sword's tip)

def key(rgb):
    a = rgb.astype(np.float32); d = 255 - a.min(2)
    white = d < 10
    lab, n = nd.label(white)
    size = np.bincount(lab.ravel())
    edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])
    out = np.isin(lab, edge[edge > 0])
    sat = (a.max(2) - a.min(2)) / (a.max(2) + 1)
    for i, box in enumerate(nd.find_objects(lab), 1):
        if out[box][lab[box] == i].any(): continue
        # white shut in by paint: a gap (between his legs, in hair and cape, the blade's arch) is
        # big or ringed with strong colour; ringed with grey it is a glint on steel, and stays
        big = tuple(slice(max(0, b.start - 4), b.stop + 4) for b in box); blob = lab[big] == i
        ring = nd.binary_dilation(blob, iterations=4) & ~nd.binary_dilation(blob, iterations=1)
        around = np.median(sat[big][ring]); flat = np.percentile(d[big][blob], 90) < 5
        if size[i] > 150 or around > .45 or (flat and size[i] > 12 and around > .4): out[big] |= blob
    # the off-white dregs of gaps between strands of hair and the cape's tatters
    lab, n = nd.label((d < 45) & (sat < .12) & ~out)
    for i, box in enumerate(nd.find_objects(lab), 1):
        big = tuple(slice(max(0, b.start - 4), b.stop + 4) for b in box); blob = lab[big] == i
        ring = nd.binary_dilation(blob, iterations=4) & ~nd.binary_dilation(blob, iterations=1) & ~out[big]
        if blob.sum() > 5 and ring.any() and np.median(sat[big][ring]) > .58: out[big] |= blob
    near = nd.binary_dilation(out, iterations=3)
    al = np.where(out, 0, np.where(near, np.clip((d - 8) / 60, 0, 1), 1))
    k = np.maximum(al[..., None], .08)
    col = np.where((al[..., None] > 0) & (al[..., None] < 1), (a - 255 * (1 - al[..., None])) / k, a).clip(0, 255)
    # colour under the clear pixels: the nearest painted one (no white creeping in on resize)
    idx = nd.distance_transform_edt(al < .5, return_indices=True, return_distances=False)
    col = np.where(al[..., None] < .5, col[idx[0], idx[1]], col)
    # no pale rim: an edge pixel lighter than the paint just inside it takes that paint's colour
    dist = nd.distance_transform_edt(al > .5)
    idx = nd.distance_transform_edt(dist < 3, return_indices=True, return_distances=False)
    inner = col[idx[0], idx[1]]; rim = (dist < 3) & (col.mean(2) > inner.mean(2) + 18)
    col = np.where(rim[..., None], inner, col)
    lab, n = nd.label(al > .3)                      # drop crumbs
    size = np.bincount(lab.ravel()); al[(lab > 0) & (size[lab] < 60)] = 0
    return np.dstack([col, al * 255]).round().astype(np.uint8)

def body(A):
    mx, mn = A[..., :3].max(-1).astype(int), A[..., :3].min(-1).astype(int)
    return (A[..., 3] > 200) & ((mx - mn) / (mx + 1) > .3)

def detail(im):
    A = np.asarray(im).astype(np.float32); g = A[..., :3].mean(-1); m = nd.binary_erosion(A[..., 3] > 200, iterations=2)
    return np.abs(nd.laplace(g))[m].mean()

HIP = 330
def dip(f, n):
    if not n: return f
    legs = f.crop((0, HIP, FW, GROUND)).resize((FW, GROUND - HIP - n), Image.LANCZOS)
    o = f.copy(); o.paste(f.crop((0, 0, FW, HIP)), (0, n)); o.paste(Image.new('RGBA', (FW, n)), (0, 0))
    o.paste(legs, (0, HIP + n)); return o

def main():
    dips = []
    if '--dip' in sys.argv:
        i = sys.argv.index('--dip'); dips = [int(v) for v in sys.argv[i + 1].split(',')]; del sys.argv[i:i + 2]
    out, cols, ref = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    R = Image.open(ref).convert('RGBA'); rA = np.asarray(R); rb = rA[body(rA)][:, :3].astype(np.float32)
    rm, rs = rb.mean(0), rb.std(0); rd = detail(R)
    frames = []
    for arg in sys.argv[4:]:
        f, _, crop = arg.partition('@'); crop = [int(v) for v in crop.split(',')]
        g = Image.open(f).convert('RGB'); w = g.width / 2; X, Y, S = crop
        K = Image.fromarray(key(np.asarray(g)), 'RGBA')
        for c in range(4):
            cell = K.crop((round(c % 2 * w), round(c // 2 * w), round(c % 2 * w + w), round(c // 2 * w + w))).resize((S, S), Image.LANCZOS)
            # soles on the ground line: the lowest painted row under his body (not the sword's tip)
            A = np.asarray(cell); brown = body(A); brown[:, :max(0, 200 - X)] = 0; brown[:, max(0, FEET - X):] = 0
            low = np.nonzero(brown.sum(1) > 6)[0].max() + 1
            print(len(frames), 'moved', GROUND - low - Y, end=' '); t = Image.new('RGBA', (FW * 3, FH * 3)); t.paste(cell, (FW + X, FH + GROUND - low))
            frames.append(t.crop((FW, FH, 2 * FW, 2 * FH)))
    if dips: frames = [dip(f, n) for f, n in zip(frames, dips, strict=True)]
    allb = np.concatenate([np.asarray(f)[body(np.asarray(f))][:, :3] for f in frames]).astype(np.float32)
    m, s = allb.mean(0), allb.std(0)               # one match for the whole set: no flicker
    sheet = Image.new('RGBA', (FW * cols, FH * -(-len(frames) // cols)))
    done = []
    for f in frames:
        A = np.asarray(f).astype(np.float32).copy(); sat = (A[..., :3].max(-1) - A[..., :3].min(-1)) / (A[..., :3].max(-1) + 1)
        w = np.clip((sat - .15) / .15, 0, 1)[..., None]
        A[..., :3] = A[..., :3] * (1 - w) + ((A[..., :3] - m) / s * rs + rm) * w
        done.append(Image.fromarray(A.clip(0, 255).round().astype(np.uint8), 'RGBA'))
    d0 = np.mean([detail(f) for f in done]); amt = 0
    sharp = lambda f, p: (lambda q: (q.putalpha(f.getchannel('A')), q)[1])(f.convert('RGB').filter(ImageFilter.UnsharpMask(1, p, 2)).convert('RGBA')) if p else f
    while amt < 20 and np.mean([detail(sharp(f, amt)) for f in done]) < rd * .98: amt += 10
    for i, f in enumerate(done):
        f = sharp(f, amt); sheet.paste(f, (i % cols * FW, i // cols * FH))
        ys, xs = np.nonzero(np.asarray(f)[..., 3] > 128); print('\n', i, 'box', xs.min(), ys.min(), xs.max(), ys.max())
    print('detail', round(d0, 1), 'ref', round(rd, 1), 'sharpen', amt)
    sheet.save(out)
if __name__ == '__main__': main()
