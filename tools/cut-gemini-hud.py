# cut-gemini-hud.py — the hero HUD (Nick's Gemini design, 2 Jan 2027) cut into the pieces the
# game layers: art/gemini-hud/hud-painting.jpeg -> assets/ui/hud-chassis.png, one sheet.
# Needs numpy, scipy, opencv, Pillow. Prints the table view/hudArt.js keeps (PARTS).
#
# All measurements are in "design px": the 2688 px painting seen 1500 wide, 4 of them to one
# world px, so the sheet is 1:1 on a 4K screen. Pieces:
#   frame    the whole iron, every belt socket LOCKED, with holes for the face and the two bars
#   health / magic          each bar's glowing fill, full length
#   healthEmpty / magicEmpty  the dark glass behind it
#   open     an unlocked socket, laid over a locked one
#   coin     the lion coin, to bump over the painted one
import sys
import cv2
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

im = np.asarray(Image.open('art/gemini-hud/hud-painting.jpeg').convert('RGB')).astype(float)
H, W, _ = im.shape
S = W / 1500
px = lambda v: int(round(v * S))

# ---- the backdrop: a smooth dark gradient, fitted and keyed out
yy, xx = np.mgrid[0:H, 0:W]
u, v = xx / W * 2 - 1, yy / H * 2 - 1
A = np.stack([u**i * v**j for i in range(6) for j in range(6 - i)], -1)
bare = np.ones((H, W), bool)
bare[px(150):px(690), px(75):px(1450)] = False
bare[px(520):px(680), px(1060):px(1440)] = True
at = np.argwhere(bare)[::97]
c, *_ = np.linalg.lstsq(A[at[:, 0], at[:, 1]], im[at[:, 0], at[:, 1]], rcond=None)
diff = np.abs(nd.gaussian_filter(im, (1, 1, 0)) - A @ c).max(-1)
flat = diff < 9
lab, _n = nd.label(flat)
solid = lab != lab[5, 5]
# the gaps in the tracery between the plaque and the belt
sizes = np.bincount(lab.ravel())
for i in np.unique(lab[px(480):px(650), px(418):px(512)]):
    if i and sizes[i] > 250: solid &= lab != i
solid = nd.binary_opening(solid, iterations=2)
l2, _n = nd.label(solid); solid = l2 == l2[px(579), px(214)]
alpha = np.clip(nd.gaussian_filter(nd.binary_erosion(solid).astype(float), 1.1), 0, 1)

# ---- the two channels, by their colour
def channel(kind):
    r, g, b = [nd.gaussian_filter(im[..., i], .7) for i in range(3)]
    m = np.zeros((H, W), bool)
    x0, y0, x1, y1, sy = (566, 278, 1296, 350, 330) if kind == 'health' else (566, 399, 1216, 457, 440)
    box = (slice(px(y0), px(y1)), slice(px(x0), px(x1)))
    m[box] = ((r - (g + b) / 2 > 22) if kind == 'health' else (b - r > 22))[box]
    m = nd.binary_opening(m, iterations=2)
    l, _ = nd.label(m); m = l == l[px(sy), px(700)]
    if kind == 'magic':  # (painted three quarters full: the empty end by hand)
        pic = Image.new('L', (W, H)); d = ImageDraw.Draw(pic)
        d.polygon([(px(x), px(y)) for x, y in [(1060, 404.8), (1195.5, 404.8), (1213.5, 428.3), (1195.5, 452.4), (1060, 452.4)]], fill=255)
        m |= np.asarray(pic) > 0
    m = nd.binary_fill_holes(nd.binary_closing(m, iterations=8))
    # the four-pointed star over its left end
    Z = lambda X, Y: (px(430 + X / 3.584), px(190 + Y / 3.584))
    top, tip, low, k1, k2 = ((503, 288), (600, 437), (503, 584), (518, 423), (518, 454)) if kind == 'health' else ((497, 688), (596, 842), (497, 977), (512, 828), (512, 858))
    bez = lambda a, k, b: [((1-t)**2*a[0]+2*t*(1-t)*k[0]+t*t*b[0], (1-t)**2*a[1]+2*t*(1-t)*k[1]+t*t*b[1]) for t in np.linspace(0, 1, 20)]
    pic = Image.new('L', (W, H)); d = ImageDraw.Draw(pic)
    d.polygon([Z(*p) for p in bez(top, k1, tip) + bez(tip, k2, low) + [(300, 584 if kind == 'health' else 977), (300, top[1])]], fill=255)
    # (what the colour missed beside the star is channel too)
    y0, y1 = (281.2, 346.6) if kind == 'health' else (405, 452)
    m[px(y0):px(y1), px(572):px(606)] = True
    m &= np.asarray(pic) == 0
    return m

chan = {k: channel(k) for k in ('health', 'magic')}
fills, empties = {}, {}
# empty glass: the magic bar's own empty stretch, run back along the bar
ex0, ex1 = px(1092), px(1172)
ey0, ey1 = px(403), px(454)
def glass(w, h, tint):
    t = im[ey0:ey1, ex0:ex1]
    t = np.concatenate([t, t[:, ::-1]], 1)
    row = cv2.GaussianBlur(t, (0, 0), 14, borderType=cv2.BORDER_REFLECT) * .5 + t * .5
    row = cv2.resize(np.tile(row, (1, w // row.shape[1] + 1, 1))[:, :w], (w, h), interpolation=cv2.INTER_CUBIC)
    g = row.mean(-1, keepdims=True)
    return np.clip(g * np.array(tint), 0, 255)
for k, m in chan.items():
    ys, xs = np.where(m)
    bx = (xs.min() - 3, ys.min() - 3, xs.max() + 4, ys.max() + 4)
    p = im.copy()
    if k == 'magic':
        # the missing quarter: a stretch of the same fire without runes, melted in
        a, b = px(1040), bx[2]
        n = b - a; src = im[:, px(628):px(628) + n]
        if px(628) + n > px(790): src = np.concatenate([im[:, px(628):px(790)], im[:, px(628):px(790)][:, ::-1]], 1)[:, :n]
        src = src[:, ::-1]
        w = np.clip(np.arange(n) / px(24), 0, 1)[None, :, None]
        p[:, a:b] = p[:, a:b] * (1 - w) + src * w
    fills[k] = (p, m, bx)
    e = np.zeros_like(im)
    e[bx[1]:bx[3], bx[0]:bx[2]] = glass(bx[2] - bx[0], bx[3] - bx[1], (.95, .62, .62) if k == 'health' else (.62, .8, 1.15))
    empties[k] = (e, m, bx)

# ---- the frame: numeral out, holes cut, a fourth socket
frame = im.copy()
pic = Image.new('L', (W, H)); ImageDraw.Draw(pic).ellipse([px(286), px(542), px(341), px(614)], fill=255)
frame = cv2.inpaint(frame.astype('uint8'), np.asarray(pic), 9, cv2.INPAINT_TELEA).astype(float)
grain = (im - nd.gaussian_filter(im, (4, 4, 0)))[px(600):px(600) + px(30), px(300):px(300) + px(30)]
hole = np.zeros((H, W))
hole[px(211):px(482), px(130):px(401)] = 1
for m in chan.values(): hole = np.maximum(hole, m)
fa = alpha * (1 - np.clip(nd.gaussian_filter(hole, .8), 0, 1))
pitch = 283                       # painting px between two sockets (measured)
cut, top = px(848), px(484)       # the tray is parted here, below this row
wide = np.concatenate([np.concatenate([frame, fa[..., None] * 255], -1), np.zeros((H, 0, 4))], 1)
rgba = wide.copy()
tail = wide[top:, cut:W - pitch].copy()
rgba[top:, cut:cut + pitch] = wide[top:, cut - pitch:cut]
rgba[top:, cut + pitch:] = tail
l3, _n = nd.label(rgba[..., 3] > 0)  # (crumbs of backdrop carried along with it)
rgba[l3 != l3[px(579), px(214)], 3] = 0

def out(a, box):                  # box in design px
    x0, y0, x1, y1 = box
    i = Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA').crop((px(x0), px(y0), px(x1), px(y1)))
    # premultiplied, so no backdrop creeps into the edges
    q = np.asarray(i).astype(float); q[..., :3] *= q[..., 3:] / 255
    w, h = round(x1 - x0), round(y1 - y0)
    q = cv2.resize(q, (w, h), interpolation=cv2.INTER_AREA)
    q[..., :3] = q[..., :3] * 255 / np.maximum(q[..., 3:], 1)
    return Image.fromarray(np.clip(q, 0, 255).astype('uint8'), 'RGBA')
def layer(src):
    p, m, bx = src
    grown = nd.binary_dilation(m, iterations=2)  # (runs a hair under the iron)
    # the colour past the edge is the edge's own, never the iron's
    i = nd.distance_transform_edt(~nd.binary_erosion(m, iterations=2), return_distances=False, return_indices=True)
    q = p[i[0], i[1]]
    box = [np.floor(bx[0] / S), np.floor(bx[1] / S), np.ceil(bx[2] / S), np.ceil(bx[3] / S)]
    return np.concatenate([q, grown[..., None] * 255.], -1), [int(t) for t in box]
disc = Image.new('L', (W, H)); ImageDraw.Draw(disc).ellipse([px(168.5), px(533.5), px(259), px(624)], fill=255)
coin = np.concatenate([im, nd.gaussian_filter(np.asarray(disc).astype(float), .8)[..., None]], -1)
sock = np.concatenate([im, np.full((H, W, 1), 255.)], -1)
parts = {'frame': (rgba, [82, 160, 1446, 678])}
for k in ('health', 'magic'): parts[k] = layer(fills[k]); parts[k + 'Empty'] = layer(empties[k])
parts['open'] = (sock, [552, 512, 687, 645])
parts['coin'] = (coin, [167, 532, 261, 626])

# (the iron a touch brighter: it has to read small, over dark walls)
for n in ('frame', 'open'): parts[n] = (parts[n][0] * np.array([1.16, 1.16, 1.16, 1]), parts[n][1])

# ---- one sheet
SW = 1364
sheet = Image.new('RGBA', (SW, 1000)); y = 0; x = 0; rowh = 0
print('// name: [x, y, w, h in the sheet, x, y in the frame] (tools/cut-gemini-hud.py)')
for n, (a, box) in parts.items():
    i = out(a, box)
    if x + i.width > SW: x = 0; y += rowh + 2; rowh = 0
    sheet.paste(i, (x, y)); rowh = max(rowh, i.height)
    print(f"  {n}: [{x}, {y}, {i.width}, {i.height}, {box[0] - 82}, {box[1] - 160}],")
    x += i.width + 2
sheet = sheet.crop((0, 0, SW, y + rowh))
sheet.save('assets/ui/hud-chassis.png', optimize=True)
print(sheet.size)
