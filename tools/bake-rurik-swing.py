"""Bake one of Rurik's painted five-pose combo strips (ChatGPT, white or transparent
background, five figures in a row facing right) into the game's two copies of it:

  * the strip   assets/sprites/strips/rurik-combo-v2/<key>-<n>.png   (2172x724, cut out)
  * the HD sheet assets/sprites/heroes-hd/rurik-<key>-<name>.png     (5 x 696x600)

and print the blade landmarks for both (data/rurikComboArt.js, data/heroHdAssets.js).

  python tools/bake-rurik-swing.py SPEC.json

SPEC: { "src": cut RGBA png (tools: white cut-out first), "key": "ulricOath", "n": 2,
        "name": "swingReturnV2", "scale": 0.64,
        "poses": [ {"feet": [fx, fy], "hilt": [x, y], "tip": [x, y]}, ... ] }
feet the point between his boots on the
ground; hilt the crossguard; tip the blade point (all source px). In the HD frame the feet
land on (348, 462), like the other combo sheets (originY 0.7667)."""
import json, sys
from PIL import Image
import numpy as np

spec = json.load(open(sys.argv[1]))
src = Image.open(spec['src']).convert('RGBA')
W, H = src.size
key, n, name, s = spec['key'], spec['n'], spec['name'], spec['scale']
FW, FH, FX, FY = 696, 600, 348, 462

# (spec "strip": false = an HD-only sheet, any number of poses: the V3 combo, 8 Dec)
strip_path = f'assets/sprites/strips/rurik-combo-v2/{key}-{n}.png' if spec.get('strip', True) else None
if strip_path: src.resize((2172, 724), Image.LANCZOS).save(strip_path, optimize=True)

# each figure = the painted pieces whose centre is nearest its feet (a blade tip or cape
# that reaches into the next figure's columns stays with its own man)
from scipy import ndimage
px = np.asarray(src)
lab, count = ndimage.label(px[..., 3] > 8)
# specks (a stray fleck of the cut-out white edge) belong to no one
sizes = ndimage.sum(np.ones(lab.shape), lab, range(1, count + 1))
for c, sz in enumerate(sizes, 1):
    if sz < 120: lab[lab == c] = 0
cents = ndimage.center_of_mass(np.ones(lab.shape), lab, range(1, count + 1))
owner = np.zeros(count + 1, int) - 1
feet_x = [p['feet'][0] for p in spec['poses']]
for c, (cy, cx) in enumerate(cents, 1):
    owner[c] = int(np.argmin([abs(cx - f) for f in feet_x]))
own = owner[lab]
# Where two figures touch (a blade tip into the next man's cape), split them at spec "cuts"
# (x between pose k and k+1); the glowing blade pixels just past a cut stay with the left man.
for k, cut in enumerate(spec.get('cuts', [])):
    if cut is None: continue
    xs = np.arange(px.shape[1])[None, :].repeat(px.shape[0], 0)
    both = (own == k) | (own == k + 1)
    blade = (px[..., 0] > 200) & (px[..., 1] > 150) & (np.abs(xs - cut) < 14)
    own[both & (xs < cut)] = k
    own[both & (xs >= cut)] = k + 1
    own[both & blade & (xs >= cut)] = k
sheet = Image.new('RGBA', (FW * len(spec['poses']), FH), (0, 0, 0, 0))
swords, norm = [], []
for i, p in enumerate(spec['poses']):
    cell = np.where(((own == i) & (lab > 0))[..., None], px, 0).astype(np.uint8)
    fig = Image.fromarray(cell, 'RGBA')
    big = fig.resize((round(W * s), round(H * s)), Image.LANCZOS)
    fx, fy = p['feet']
    dx, dy = round(FX - fx * s), round(FY - fy * s)
    frame = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    frame.alpha_composite(big, (dx, dy)) if dx >= 0 and dy >= 0 else frame.paste(big, (dx, dy), big)
    a = np.asarray(frame)[..., 3]
    ys, xs = np.where(a > 32)
    assert xs.min() > 0 and xs.max() < FW - 1 and ys.min() > 0, f'pose {i} clips the frame'
    sheet.alpha_composite(frame, (i * FW, 0))
    tr = lambda q: {'x': round(q[0] * s + dx, 2), 'y': round(q[1] * s + dy, 2)}
    swords.append({'hilt': tr(p['hilt']), 'tip': tr(p['tip'])})
    # strip landmarks are kept in the 2048x683 space of data/rurikComboArt.js
    k = (2048 / W, 683 / H)
    norm.append([round(p['hilt'][0] * k[0]), round(p['hilt'][1] * k[1]), round(p['tip'][0] * k[0]), round(p['tip'][1] * k[1])])
hd_path = f'assets/sprites/heroes-hd/rurik-{key}-{name}.png'
sheet.save(hd_path, optimize=True)
print(json.dumps({'strip': strip_path, 'hd': hd_path, 'swords': swords, 'normalized': norm}))
