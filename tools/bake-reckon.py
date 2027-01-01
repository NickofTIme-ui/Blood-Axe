# bake-reckon.py — Rurik's RECKONING sheets (stage/Sentence.js RECKON; Nick 2027-01-01): the
# king dragged out in front of the people (ChatGPT pair pictures, one canvas, both men in
# them) and the overhead judgment. Keys the magenta (and its spill), scales the canvas into
# his swingV5 sheet size (grow 1, data/spriteStrips.js) and lays the frames out.
#   python -I tools/bake-reckon.py <raw dir> <out dir>
# Raw: rk-out-<name>.png, 1536x1024, as ChatGPT gave them (art/reckoning/raw/).
import sys, json, numpy as np
from PIL import Image

RAW, OUT = sys.argv[1], sys.argv[2]
# the canvas point under Rurik's feet (the same in every picture: each one was edited from the last)
SHEETS = {
    'reckon': dict(frames=['grab', 'haul', 'drag-a', 'drag-pass', 'drag-b', 'fling'], anchor=(960, 908), box=(750, 450, 700, 24)),
    'judge': dict(frames=['judge-lift', 'judge-high', 'judge-down', 'judge-hit', 'judge-lean'], anchor=(768, 908), box=(560, 560, 760, 24)),
}
S = 0.65
# until a pose is painted, the nearest one that is stands in for it
STAND_IN = {'grab': 'drag-a', 'haul': 'drag-a', 'drag-pass': 'drag-b', 'fling': 'drag-b'}
import os  # ChatGPT canvas px -> swingV5 sheet px (his height in the drag / his lunge in V5)

def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    alpha = np.clip((170 - m) / 90, 0, 1)
    alpha[(r > 200) & (b > 200) & (g < 90)] = 0
    spill = np.clip(m, 0, None)
    k = np.clip(spill / 60, 0, 1)
    out = np.stack([r - spill * k * 0.95, g, b - spill * k * 0.95, alpha * 255], -1)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')

meta = {}
for name, d in SHEETS.items():
    ax, ay = d['anchor']; L, R, U, D = d['box']
    fw, fh = round((L + R) * S), round((U + D) * S)
    src = {f: (f if os.path.exists(f'{RAW}/rk-out-{f}.png') else STAND_IN.get(f)) for f in d['frames']}
    if not any(v and os.path.exists(f'{RAW}/rk-out-{v}.png') for v in src.values()): print('no art yet:', name); continue
    have = d['frames']
    cols = 3; rows = -(-len(have) // cols)
    sheet = Image.new('RGBA', (fw * cols, fh * rows))
    for i, f in enumerate(have):
        if not src[f] or not os.path.exists(f'{RAW}/rk-out-{src[f]}.png'): print('missing', f); continue
        im = key(f'{RAW}/rk-out-{src[f]}.png')
        im = im.crop((ax - L, ay - U, ax + R, ay + D)).resize((fw, fh), Image.LANCZOS)
        sheet.paste(im, ((i % cols) * fw, (i // cols) * fh))
    sheet.save(f'{OUT}/rurik-ulricOath-{name}.png', optimize=True)
    meta[name] = dict(frames=len(have), fw=fw, fh=fh, cols=cols, originX=round(L / (L + R), 4), originY=round(U / (U + D), 4))
print(json.dumps(meta))
