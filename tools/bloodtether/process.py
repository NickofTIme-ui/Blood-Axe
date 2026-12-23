# Register one ChatGPT Bloodtether frame back onto Vexa's original cell (from tools/staff-hammer/process.py).
# usage: process.py <chatgpt.png> <sheet> <index> <out.png> [quadrant 0-3 of a 2x2 grid]
# Input to ChatGPT was the 416x480 cell padded to 480x480 (x+32) on white, scaled to 960.
# Output: a 480x480 RGBA cell (boots anchor at x 240, y 460), keyed, aligned by body IoU to
# the original, colour-matched to it, sharpened up to the old frame's detail (never past).
import sys, numpy as np
from PIL import Image, ImageFilter
src, sheet, idx, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
S = 480
import os
orig = Image.open(os.environ.get('VEXA_OLD') or f'assets/sprites/heroes-hd/vexa-rogue-{sheet}.png').convert('RGBA').crop((idx*416, 0, idx*416+416, 480))
O_full = Image.new('RGBA', (S, S)); O_full.alpha_composite(orig, (32, 0))
g = Image.open(src).convert('RGB')
if len(sys.argv) > 5:
    q = int(sys.argv[5]); W, H = g.size; g = g.crop(((q % 2) * W // 2, (q // 2) * H // 2, (q % 2 + 1) * W // 2, (q // 2 + 1) * H // 2))
g = g.resize((S*2, S*2), Image.LANCZOS)
a = np.array(g).astype(np.float32); d = 255 - a.min(2); al = np.clip((d - 10) / 30, 0, 1)
# white bits INSIDE him (beard, highlights) are not background: near-white pockets that don't
# reach the edge and are small stay solid (big enclosed pockets are real gaps, e.g. arm/body)
from scipy import ndimage
lab, nl = ndimage.label(al < 0.5); sizes = ndimage.sum(np.ones_like(al), lab, range(1, nl + 1))
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
keep = np.zeros(nl + 1, bool)
oldBig = np.asarray(O_full.resize((S*2, S*2), Image.NEAREST)).astype(float)
oldA = oldBig[..., 3] > 128
solid = ndimage.mean((oldA & (oldBig[..., :3].min(-1) > 140)).astype(float), lab, range(1, nl + 1))  # old was pale and painted there too (beard, highlights)
for i, sz in enumerate(sizes, 1):
    # (only where the old frame was painted there too: a gap that was background, say
    #  between his raised arms where the old staff crossed, stays see-through)
    if i not in edge and sz < 900 and solid[i - 1] > 0.3: keep[i] = True
al = np.where(keep[lab], 1.0, al)
rgb = np.where(al[..., None] > 0.05, (a - 255 * (1 - al[..., None])) / np.maximum(al[..., None], 0.05), a).clip(0, 255)
raw = Image.fromarray(np.dstack([rgb, al * 255]).astype(np.uint8), 'RGBA').resize((S, S), Image.LANCZOS)
def body(im):
    A = np.asarray(im).astype(float); c = A[..., :3]; mx = c.max(-1); mn = c.min(-1); sat = (mx - mn) / (mx + 1)
    return (A[..., 3] > 128) & (sat > 0.35) & ((c[..., 0] > c[..., 1] * 1.6) | ((c[..., 2] > c[..., 1] * 1.3) & (c[..., 0] > c[..., 1] * 1.2)))  # red hair, purple cloak
O = body(O_full); best = None
def place(s, dx, dy):
    big = raw.resize((round(S*s), round(S*s)), Image.LANCZOS)
    fr = Image.new('RGBA', (S, S)); fr.paste(big, (round(S/2 - S/2*s + dx), round(S/2 - S/2*s + dy)), big); return fr
for s in np.arange(0.98, 1.025, 0.01):
    for dx in range(-4, 5, 2):
        for dy in range(-4, 5, 2):
            B = body(place(s, dx, dy)); v = (O & B).sum() / max(1, (O | B).sum())
            if best is None or v > best[0]: best = (v, s, dx, dy)
v, s, dx, dy = best
for ddx in (-1, 0, 1):
    for ddy in (-1, 0, 1):
        B = body(place(s, dx+ddx, dy+ddy)); w = (O & B).sum() / max(1, (O | B).sum())
        if w > best[0]: best = (w, s, dx+ddx, dy+ddy)
v, s, dx, dy = best
fr = place(s, dx, dy)
A = np.array(fr).astype(np.float32); Oa = np.array(O_full).astype(np.float32); mA = body(fr)
for c in range(3):  # gentle colour match on the hair and cloak
    ma, sa = A[..., c][mA].mean(), A[..., c][mA].std(); mo, so = Oa[..., c][O].mean(), Oa[..., c][O].std()
    A[..., c] = np.where(A[..., 3] > 0, (A[..., c] - ma) * (0.7 * so / sa + 0.3) + mo, A[..., c])
A[..., 3] = np.where(A[..., 3] < 20, 0, A[..., 3])
fr = Image.fromarray(A.clip(0, 255).astype(np.uint8), 'RGBA')
def detail(im):
    L = np.asarray(im.convert('L')).astype(float); m = np.asarray(im)[..., 3] > 200
    gx = np.abs(np.diff(L, axis=1))[m[:, 1:]].mean(); gy = np.abs(np.diff(L, axis=0))[m[1:, :]].mean(); return gx + gy
target = detail(O_full); bestim = fr
for p in range(10, 140, 10):
    if detail(bestim) >= target * 0.99: break
    alpha = fr.split()[3]; bestim = fr.filter(ImageFilter.UnsharpMask(radius=1, percent=p, threshold=2)); bestim.putalpha(alpha)
# keep her original painted body; take only the daggers, chains, bracers and hands from ChatGPT
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blend import dagger_mask
bestim.save(out.replace('.png', '-whole.png'))
m = dagger_mask(np.array(O_full).astype(float), np.array(fr).astype(float))[..., None]
res = np.array(O_full).astype(float) * (1 - m) + np.array(bestim).astype(float) * m
bestim = Image.fromarray(res.clip(0, 255).astype(np.uint8), 'RGBA')
bestim.save(out)
print(f'{sheet}-{idx:02d} iou {v:.3f} scale {s:.2f} dx {dx} dy {dy} detail {detail(fr):.1f}->{detail(bestim):.1f} target {target:.1f}')
