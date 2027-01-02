# (2027-01-02: only its chain is still in the game; the cages are tools/bake-dropcage.py)
# bake-dropgate.py: the Iron Gates' killing gates (Nick 2027-01-01 "the art looks bad, it doesnt feel
# dangerous, the falling cages must feel impactful"). Cuts ChatGPT's sheet
# (art/deadly-gates/gate-sheet-raw.png, on magenta, one oblique view: a spiked portcullis, a stone
# gate frame, a floor slot) into the game's pieces, all fitted to the gate's own geometry (the
# line its spikes land on runs LEAN px right over the lane's DEPTH, stage/GatesTraps.js):
#   dropgate_grille.png  the portcullis, warped (one perspective map) so its spike tips lie along
#                        that line, its near end taller than its far end as painted
#   dropgate_slot.png    the iron-lined trench in the floor the spikes drop into, laid along
#                        the same line, its stone border feathered into the floor
#   dropgate_chain.png   one repeat of the painted chain it hangs by (tiled up off screen)
#   (printed)            where each sits relative to the gate's back foot (x - lean/2, lane
#                        back): paste it into view/GatesFoesView.js GATE_FIT
# Only ever scaled DOWN from the painting: as sharp as the rest of the level.
# usage: python3 -I tools/bake-dropgate.py art/deadly-gates/gate-sheet-raw.png assets/env/gates
import sys, json, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
S = 0.854              # art px -> game px
LEAN, DEPTH = 230, 286  # the landing line, game px (GatesTraps DROPGATE.lean; the lane's depth)
GATE_L, GATE_R = 165, 250  # the gate's height at its far and near ends, game px
SLOT_HALF = 30         # the slot's half width across the line, game px

sheet = Image.open(src).convert('RGB')
def key(img):
    im = np.asarray(img).astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    m = np.clip(np.minimum(r, b) - g, 0, 255)
    a = np.clip(1 - (m - 30) / 140, 0, 1)
    mag = np.array([255, 0, 255], np.float32)
    aa = np.maximum(a, 1e-3)[..., None]
    col = np.clip((im - (1 - aa) * mag) / aa, 0, 255)
    mx = np.minimum(col[..., 0], col[..., 2])
    spill = np.clip(mx - col[..., 1] - 8, 0, None)
    col[..., 0] -= spill; col[..., 2] -= spill
    a[a < 0.08] = 0
    return np.dstack([col, a * 255]).astype(np.uint8)

grille = key(sheet.crop((41, 7, 388, 883)))
frame = key(sheet.crop((487, 3, 1101, 883)))
slot = key(sheet.crop((1139, 443, 1751, 855)))

def homography(srcq, dstq):
    # coefficients mapping OUTPUT (dst) points to INPUT (src) points, for PIL PERSPECTIVE
    A = []; B = []
    for (x, y), (u, v) in zip(dstq, srcq):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()

def warp(arr, srcq, dstq):
    # dstq in game px (origin: the back foot); works at 1/S of it, then scales down (sharp)
    d_art = [(x / S, y / S) for x, y in dstq]
    xs = [p[0] for p in d_art]; ys = [p[1] for p in d_art]
    x0, y0 = int(np.floor(min(xs))) - 2, int(np.floor(min(ys))) - 2
    x1, y1 = int(np.ceil(max(xs))) + 2, int(np.ceil(max(ys))) + 2
    d = [(p[0] - x0, p[1] - y0) for p in d_art]
    img = Image.fromarray(arr, 'RGBA')
    w = img.transform((x1 - x0, y1 - y0), Image.PERSPECTIVE, homography(srcq, d), Image.BICUBIC)
    bb = w.getbbox(); w = w.crop(bb)
    gx, gy = (x0 + bb[0]) * S, (y0 + bb[1]) * S
    return w.resize((max(1, round(w.width * S)), max(1, round(w.height * S))), Image.LANCZOS), (round(gx, 1), round(gy, 1))

# the portcullis: its corners as painted (far edge top/bottom, near edge top/bottom at the spike tips)
gsrc = [(5, 5), (345, 262), (345, 870), (5, 868)]
gdst = [(0, -GATE_L), (LEAN, DEPTH - GATE_R), (LEAN, DEPTH), (0, 0)]
gimg, goff = warp(grille, gsrc, gdst)

# the slot: the painted strip's corners (upper long edge A-B, lower C-D), pulled in towards the
# trench so only a thin stone border comes with it, laid along the landing line
A, B, C, D = map(np.array, [(95, 0), (612, 345), (560, 410), (0, 22)])
k = 0.2
A2, D2 = A + (D - A) * k, D + (A - D) * k
B2, C2 = B + (C - B) * k, C + (B - C) * k
ssrc = [tuple(A2), tuple(B2), tuple(C2), tuple(D2)]
sdst = [(SLOT_HALF, -4), (LEAN + SLOT_HALF, DEPTH + 4), (LEAN - SLOT_HALF, DEPTH + 4), (-SLOT_HALF, -4)]
simg, soff = warp(slot, ssrc, sdst)
# feather: the stone border fades into the floor it's cut in; the ends too
sa = np.asarray(simg).astype(np.float32)
h, w = sa.shape[:2]
ys, xs = np.mgrid[0:h, 0:w]
gx = xs * 1.0 + soff[0]; gy = ys * 1.0 + soff[1]
u = np.clip(gy / DEPTH, -0.1, 1.1)                 # along the line
across = np.abs(gx - u * LEAN) / SLOT_HALF          # 0 on the line, 1 at the border's edge
fade = np.clip((1 - across) / 0.45, 0, 1) * np.clip(np.minimum(u + 0.02, 1.02 - u) / 0.08, 0, 1)
sa[..., 3] *= fade
sa[..., :3] *= 0.78  # (a shade darker than painted: it sits in the level's dim floor, not lit like a prop)
simg = Image.fromarray(sa.astype(np.uint8), 'RGBA')

# the chain: one repeat (38 art px, found by matching the links) of the painted chain over the
# near pulley
chain = Image.fromarray(frame[110:148, 486:524], 'RGBA')
chain = chain.crop(chain.getbbox() and (chain.getbbox()[0], 0, chain.getbbox()[2], 38))
chain = chain.resize((max(1, round(chain.width * S)), round(38 * S)), Image.LANCZOS)

meta = {'lean': LEAN, 'depth': DEPTH, 'gate': [GATE_L, GATE_R]}
for name, img, off in [('grille', gimg, goff), ('slot', simg, soff), ('chain', chain, (0, 0))]:
    img.save(f'{out}/dropgate_{name}.png', optimize=True)
    meta[name] = {'x': off[0], 'y': off[1], 'w': img.width, 'h': img.height}
print(json.dumps(meta))
