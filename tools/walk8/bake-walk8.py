# Rurik's 8-pose walks (Nick 2026-12-20 spec: Contact/Down/Passing/Up A, then B; far leg
# 25-30% darker). Each pose is a ChatGPT edit of one of his older walk frames
# (art/walk8/plan.json, in-<tag>-<k>.png), keyed off white, fitted back onto that frame
# (colours matched to it) and baked into a 696x600 sheet, feet at
# 348,460 like the strut: assets/sprites/heroes-hd/rurik-<key>-walk8.png (8 frames, 4 cols).
# Usage: python3 -I tools/walk8/bake-walk8.py <dir with walk8-<tag>-<k>.png> [gs|old] --match --sharpen
import json, os, sys
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SRC = sys.argv[1]
plan = json.load(open(os.path.join(ROOT, 'art/walk8/plan.json')))
os.makedirs('/tmp/sw', exist_ok=True)
import numpy as np

def body(A):
    rgb = A[..., :3]; mx = rgb.max(-1); mn = rgb.min(-1); sat = (mx - mn) / (mx + 1)
    return (A[..., 3] > 128) & (sat > 0.3)

def place(src, orig, X0, Y0, SZ):
    # ChatGPT keeps the framing, so the pose goes back exactly where it was painted (the
    # Down frames' drop stays in): key off the white, scale back to the crop, then match
    # the colours to the original frame's (as tools/greatsword/register-frame.py does)
    g = Image.open(src).convert('RGB').resize((1260, 1260), Image.LANCZOS)
    a = np.array(g).astype(np.float32); d = 255 - a.min(2); al = np.clip((d - 8) / 28, 0, 1)
    rgb = np.where(al[..., None] > 0.05, (a - 255 * (1 - al[..., None])) / np.maximum(al[..., None], 0.05), a).clip(0, 255)
    small = Image.fromarray(np.dstack([rgb, al * 255]).astype(np.uint8), 'RGBA').resize((SZ, SZ), Image.LANCZOS)
    fr = Image.new('RGBA', orig.size); tmp = Image.new('RGBA', (orig.width + 2 * SZ, orig.height + 2 * SZ))
    tmp.alpha_composite(small, (X0 + SZ, Y0 + SZ)); fr = tmp.crop((SZ, SZ, SZ + orig.width, SZ + orig.height))
    A = np.array(fr).astype(np.float32); O = np.array(orig).astype(np.float32)
    # gentle tone match to the original pose (all of the figure, 60%): ChatGPT drifts the
    # cape oranger or the armour golder from frame to frame
    mA, mO = A[..., 3] > 200, O[..., 3] > 200
    for c in range(3 if MATCH else 0):
        ma, sa = A[..., c][mA].mean(), A[..., c][mA].std(); mo, so = O[..., c][mO].mean(), O[..., c][mO].std()
        T = (A[..., c] - ma) * (so / sa) + mo
        A[..., c] = np.where(A[..., 3] > 0, A[..., c] * 0.4 + T * 0.6, A[..., c])
    return Image.fromarray(A.clip(0, 255).astype(np.uint8), 'RGBA')
MATCH = '--match' in sys.argv
TAGS = [a for a in sys.argv[2:] if not a.startswith('--')] or ['gs', 'old']
for tag, key in [(t, k) for t, k in (('gs', 'ulricOath'), ('old', 'ulric')) if t in TAGS]:
    sheet = Image.new('RGBA', (696 * 4, 600 * 2))
    for k in range(8):
        p = plan[f'{tag}-{k}']
        src = Image.open(os.path.join(ROOT, 'assets/sprites/heroes-hd', p['src'])).convert('RGBA')
        fw, fh, i = p['fw'], p['fh'], p['frame']
        fr = src.crop(((i % 6) * fw, (i // 6) * fh, (i % 6) * fw + fw, (i // 6) * fh + fh))
        ox = (696 - fw) // 2; oy = 460 - round(fh * (460 / 600 if fh == 600 else 460 / 480))  # feet onto 460
        canvas = Image.new('RGBA', (696, 600)); canvas.alpha_composite(fr, (ox, oy))
        orig = f'/tmp/sw/walk8_{tag}_orig_{k}.png'; canvas.save(orig)
        X0, Y0 = p['X0'] + ox, p['Y0'] + oy
        new = place(os.path.join(SRC, f'walk8-{tag}-{k}.png'), canvas, X0, Y0, p['SZ'])
        sheet.alpha_composite(new, ((k % 4) * 696, (k // 4) * 600))
    out = os.path.join(ROOT, f'assets/sprites/heroes-hd/rurik-{key}-walk8.png')
    if '--sharpen' in sys.argv and tag == 'old':
        # the old-sword repaints came out ~8% softer than his walk2 frames: a light unsharp
        # brings them level (measured: mean |laplacian| inside the body, 76 vs 79 after)
        from PIL import ImageFilter
        a = sheet.getchannel('A'); sheet = sheet.convert('RGB').filter(ImageFilter.UnsharpMask(1.0, 18, 2)).convert('RGBA'); sheet.putalpha(a)
    sheet.save(out); print(out)
