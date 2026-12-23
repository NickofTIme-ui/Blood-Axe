# Turn ChatGPT's 3x3 Bloodtether grids into Vexa's game sheets.
# usage: process.py <downloads dir> [grid keys...]   (default: every grid downloaded so far)
# Each cell is keyed off its white, lined up with her old frame by silhouette, matched to its
# colours, sharpened up to the old frame's detail (never past it) and its pale rim replaced.
# The whole painted figure is used: the old frames had see-through holes in her body.
# Always starts from art/bloodtether/old/, so it can be run again.
import json, os, shutil, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
W = 340; OLD = 'art/bloodtether/old'; LIVE = 'assets/sprites/heroes-hd'; OUT = 'art/bloodtether/out'
P = json.load(open('art/bloodtether/grid-in/plan.json'))

def key(img, was=None):
    a = np.asarray(img.convert('RGB')).astype(np.float32); d = 255 - a.min(2)
    al = np.clip((d - 12) / 40, 0, 1)
    lab, n = ndimage.label(al < 0.9)          # small pale pockets inside her: painted over from beside them
    if n:
        sz = ndimage.sum(np.ones_like(al), lab, range(1, n+1)); edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])
        k = np.zeros(n+1, bool)
        for i, z in enumerate(sz, 1): k[i] = i not in edge and z < 140
        k[0] = False
        if was is not None:                   # see-through before (inside a chain loop, under an arm): still see-through
            sh = ndimage.mean(was, lab, range(1, n+1)); mn = ndimage.mean(a.min(2), lab, range(1, n+1))
            for i in range(1, n+1): k[i] &= not (sh[i-1] < 0.4 and mn[i-1] > 225 and sz[i-1] > 12)
        white = np.r_[False, (ndimage.mean(a.min(2), lab, range(1, n+1)) > 222) & (sz > 8)]
        out = ndimage.distance_transform_edt(~np.isin(lab, edge[edge > 0]))   # a gap near her outline (hair, cloak, under a chain) is just a gap
        near = np.r_[False, ndimage.minimum(out, lab, range(1, n+1)) < 16]
        k &= ~(white & near)
        for m, solid, grow in ((k & ~white, al >= 0.9, 0), (k & white, (al >= 0.9) & (a.min(2) <= 95), 2)):
            fill = m[lab]                     # (a white gap takes solid paint and its pale edge goes too; a glint just its neighbours)
            if grow: fill = ndimage.binary_dilation(fill, iterations=grow) & (a.min(2) > 95)
            ix = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
            a = np.where(fill[..., None], a[ix[0], ix[1]], a); al = np.where(fill, 1, al)
    lab, n = ndimage.label(al > 0.3)          # specks, and bits of the next cell
    if n:
        sz = ndimage.sum(np.ones_like(al), lab, range(1, n+1)); al = np.where(np.isin(lab, 1+np.nonzero(sz > 60)[0]), al, 0)
    # the rim: any pixel within 2 px of the outside takes the colour of the solid paint behind it
    inner = ndimage.distance_transform_edt(al > 0.95) > 2
    if inner.any():
        ix = ndimage.distance_transform_edt(~inner, return_distances=False, return_indices=True)
        near = ndimage.distance_transform_edt(~inner) < 7
        pale = a.min(2) > a[ix[0], ix[1]].min(2) + 8
        rim = (al > 0) & ~inner & near & pale
        a = np.where(rim[..., None], a[ix[0], ix[1]], a)
    # wisps of hair and cloak too thin to have solid paint behind them: the white mixed into
    # them taken out (their nearest full-coloured pixel, see-through as far as they were white)
    mn = a.min(2); full = (al > 0.5) & (mn < 85)
    if full.any():
        d, ix = ndimage.distance_transform_edt(~full, return_indices=True); ref = a[ix[0], ix[1]]
        sat = (ref.max(2) - ref.min(2)) / (ref.max(2) + 1)
        wisp = (al > 0) & (mn > 105) & (d < 7) & (sat > 0.45) & (ref.max(2) > 60) & (ndimage.distance_transform_edt(al > 0.05) < 7) & (a[..., 1] - a[..., 2] < 40)
        al = np.where(wisp, al * np.clip((255 - mn) / (255 - ref.min(2)), 0, 1), al)
        a = np.where(wisp[..., None], ref, a)
    return np.dstack([a, al * 255])

def resize(A, s):
    pm = A.copy(); pm[..., :3] *= A[..., 3:] / 255; h, w = A.shape[:2]
    ch = [np.asarray(Image.fromarray(pm[..., c]).resize((s, s), Image.LANCZOS)) for c in range(4)]
    R = np.dstack(ch); al = R[..., 3:].clip(0, 255); R[..., :3] = R[..., :3] / np.maximum(al, 1) * 255; R[..., 3:] = al
    return R.clip(0, 255)

def detail(A):
    L = A[..., :3].mean(2); m = A[..., 3] > 200
    return np.abs(np.diff(L, axis=1))[m[:, 1:] & m[:, :-1]].mean() + np.abs(np.diff(L, axis=0))[m[1:] & m[:-1]].mean()

def one(job):
    f, j, p = job
    g = Image.open(f); S = g.width / 3
    # (a margin round the cell: a blade may poke a little over the line)
    c = g.crop((round(j % 3 * S), round(j // 3 * S), round((j % 3 + 1) * S), round((j // 3 + 1) * S)))
    K = key(c)
    old = Image.open(f"{OLD}/vexa-rogue-{p['sheet']}.png").convert('RGBA').crop((p['i']*416, 0, p['i']*416+416, 480))
    O = np.asarray(old.crop((p['x'], p['y'], p['x']+W, p['y']+W))).astype(np.float32); o = O[..., 3] > 128
    best = (-1,)
    for s in range(W-14, W+15, 4):
        m = np.asarray(Image.fromarray(K[..., 3].astype(np.uint8)).resize((s, s), Image.BILINEAR)) > 128
        full = np.zeros((W+60, W+60), bool); q = 30 + (W-s)//2; full[q:q+s, q:q+s] = m
        F = np.fft.irfft2(np.fft.rfft2(full, (400, 400)) * np.conj(np.fft.rfft2(o, (400, 400))), (400, 400))
        v = F[10:51, 10:51]; k = np.unravel_index(v.argmax(), v.shape); iou = v.max() / (o.sum() + m.sum() - v.max())
        if iou > best[0]: best = (iou, s, 30-(k[1]+10), 30-(k[0]+10))
    iou, s, dx, dy = best
    # her old silhouette in this cell's pixels, to settle the pockets
    q = (W-s)//2; big = np.zeros((W+80, W+80), bool); big[40:40+W, 40:40+W] = o
    was = np.asarray(Image.fromarray(big[40+q+dy:40+q+dy+s, 40+q+dx:40+q+dx+s]).resize((K.shape[1], K.shape[0]))).astype(float)
    N = resize(key(c, was), s)
    for c3 in range(3):                       # her old colours, gently
        a = N[..., c3][N[..., 3] > 200]; b = O[..., c3][o]; N[..., c3] = (N[..., c3] - a.mean()) * (0.6 * b.std() / a.std() + 0.4) + a.mean() + (b.mean() - a.mean()) * 0.7
    N = N.clip(0, 255); target = detail(O); d0 = detail(N); R = N
    im = Image.fromarray(N[..., :3].astype(np.uint8))
    for pc in range(15, 200, 15):
        if detail(R) >= target: break
        R = np.dstack([np.asarray(im.filter(ImageFilter.UnsharpMask(1, pc, 2))).astype(np.float32), N[..., 3]])
    cell = Image.new('RGBA', (416, 480)); q = (W-s)//2
    cell.paste(Image.fromarray(R.astype(np.uint8), 'RGBA'), (p['x']+q+dx, p['y']+q+dy))
    cell.save(f"{OUT}/{p['sheet']}-{p['i']:02d}.png")
    return f"{p['sheet']}-{p['i']:02d} iou {iou:.2f} size {s/W:.3f} move {dx},{dy} detail {d0:.0f}->{detail(R):.0f}/{target:.0f}" + ('   <-- CHECK' if iou < 0.72 else '')

if __name__ == '__main__':
    dl = sys.argv[1]; keys = sys.argv[2:] or [k for k in P['grids'] if os.path.exists(f'{dl}/bt-{k}.png')]
    os.makedirs(OUT, exist_ok=True); os.makedirs(OLD, exist_ok=True); jobs = []
    for k in keys:
        for j, p in enumerate(P['grids'][k]):
            o = f"{OLD}/vexa-rogue-{p['sheet']}.png"
            if not os.path.exists(o): shutil.copy(f"{LIVE}/vexa-rogue-{p['sheet']}.png", o)
            jobs.append((f'{dl}/bt-{k}.png', j, p))
    with ProcessPoolExecutor() as ex:
        for r in ex.map(one, jobs): print(r)
    for sheet in sorted({p['sheet'] for _, _, p in jobs}):
        sh = Image.open(f'{OLD}/vexa-rogue-{sheet}.png').convert('RGBA'); n = sh.width // 416
        fs = [f'{OUT}/{sheet}-{i:02d}.png' for i in range(n)]
        if not all(map(os.path.exists, fs)): print('waiting for the rest of', sheet); continue  # never a sheet half old, half new
        for i, f in enumerate(fs): sh.paste(Image.open(f), (i*416, 0))
        sh.save(f'{LIVE}/vexa-rogue-{sheet}.png'); print('sheet', sheet)
