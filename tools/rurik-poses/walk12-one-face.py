# One face for Rurik's whole walk (Nick 2027-01-02: "ruriks head is blinking"). Each of the 12
# poses came with its own face: some grim, some baring his teeth, and the cut-out had eaten
# see-through holes round the eye and cheek of most, so his face flickered with every step.
#   1. the holes inside him are made solid again (the paint is still there under them);
#   2. the head of one clean pose (DONOR), from the ear forward, is laid over every other pose:
#      found by matching it (shift + tilt) to the head already there, blended in at the hair.
# Everything else (hair streaming behind, body, legs, sword) is left to the pixel.
#   python3 tools/rurik-poses/walk12-one-face.py <walk12.png> <out.png>   (696x600 cells, 4 columns)
#   python3 tools/rurik-poses/walk12-one-face.py --solid <sheet.png>...   (step 1 only, in place)
# Run it LAST, after walk12-sway.py / walk12-hand.py.
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import cv2
W, H, COLS, N, DONOR = 696, 600, 4, 12, 6

def solid(c, skin_only=False):
    """holes closed in by the figure: back to solid, except real gaps (dark or empty paint between locks of hair)"""
    c = c.copy(); a = c[..., 3]
    lab, n = nd.label(a < 235)
    filled = 0
    for i, s in enumerate(nd.find_objects(lab), 1):
        m = lab[s] == i
        if m.sum() > 260 or 0 in (s[0].start, s[1].start) or s[0].stop == a.shape[0] or s[1].stop == a.shape[1]: continue
        big = tuple(slice(max(0, q.start - 2), q.stop + 2) for q in s)
        M = lab[big] == i; ring = nd.binary_dilation(M, iterations=2) & ~M
        r = c[big][ring][:, :3].astype(float).mean(0)
        if r.max() < 105 or (r[0] > 2.2 * max(r[1], 1)): continue      # hair or cape round it: a real gap
        # (on the other sheets only specks in skin: the gaps in the Graveoath's guard are real)
        if skin_only and (m.sum() > 40 or not (r[0] > 150 and 1.15 * r[1] < r[0] < 2.1 * r[1] and r[1] > 1.15 * r[2])): continue
        rgb = c[big][..., :3].copy()
        # paint still under the hole is kept; where none is left it's drawn in from round it
        gone = M & (rgb.max(2) < 40)
        rgb = np.where(gone[..., None], cv2.inpaint(rgb, gone.astype(np.uint8), 2, cv2.INPAINT_TELEA), rgb)
        sub = c[big]; sub[M, :3] = rgb[M]; sub[M, 3] = 255; filled += 1
    return c, filled

def head_box(c):
    a = c[..., 3] > 128
    x1 = max(np.where(a[y])[0].max() for y in range(160, 205) if a[y].any())   # brow / nose / fringe
    x1 = min(x1, W - 20)
    top = np.where(a[:, x1 - 25])[0].min()
    return x1, top

def main(src, out):
    sheet = np.array(Image.open(src).convert('RGBA'))
    cells = [sheet[i // COLS * H:i // COLS * H + H, i % COLS * W:i % COLS * W + W] for i in range(N)]
    done = [solid(c) for c in cells]; cells = [d[0] for d in done]
    print('holes closed', [d[1] for d in done])
    D = cells[DONOR].astype(np.float32); dx1, dtop = head_box(cells[DONOR])
    # the head from the ear forward, down to the beard: soft at the hair behind and the neck below
    yy, xx = np.mgrid[:H, :W].astype(np.float32)
    back = np.clip((xx - (dx1 - 44)) / 8, 0, 1)
    under = np.clip(((dtop + 62 - 0.0 * xx) - yy) / 5, 0, 1)
    neck = np.clip(((xx - (dx1 - 36)) * 1.0 + (dtop + 46 - yy)) / 6, 0, 1)      # behind the jaw: his own neck
    lim = np.clip((yy - (dtop - 12)) / 3, 0, 1)
    mask = (back * under * neck * lim).astype(np.float32)
    P = np.dstack([D[..., :3] * D[..., 3:] / 255, D[..., 3]])
    gray = lambda c: cv2.GaussianBlur((c[..., :3].astype(np.float32).mean(2) * (c[..., 3] / 255) + 90 * (1 - c[..., 3] / 255)), (0, 0), 1.2)
    gD = gray(cells[DONOR]); ctr = (dx1 - 22.0, dtop + 28.0)
    def find(c, angs):
        g = gray(c); x1, top = head_box(c); best = None
        box = (slice(int(ctr[1]) - 34, int(ctr[1]) + 34), slice(int(ctr[0]) - 34, int(ctr[0]) + 30))
        for ang in angs:
            M = cv2.getRotationMatrix2D(ctr, float(ang), 1)
            T = cv2.warpAffine(gD, M, (W, H), borderValue=90)[box]
            y0, x0 = int(ctr[1]) + top - dtop, int(ctr[0]) + x1 - dx1
            S = g[y0 - 34 - 12:y0 + 34 + 12, x0 - 34 - 12:x0 + 30 + 12]
            r = cv2.matchTemplate(S.astype(np.float32), T.astype(np.float32), cv2.TM_CCOEFF_NORMED)
            _, v, _, loc = cv2.minMaxLoc(r)
            if best is None or v > best[0]: best = (v, ang, x0 + loc[0] - 12 - int(ctr[0]), y0 + loc[1] - 12 - int(ctr[1]))
        return best
    # (the tilts eased along the stride, so his head nods with the step and never twitches)
    tilt = [0 if i == DONOR else find(c, np.arange(-8, 8.1, 1))[1] for i, c in enumerate(cells)]
    tilt = [0.25 * tilt[i - 1] + 0.5 * tilt[i] + 0.25 * tilt[(i + 1) % N] for i in range(N)]
    res = []
    for i, c in enumerate(cells):
        if i == DONOR: res.append(c); continue
        v, ang, dx, dy = find(c, [tilt[i]])
        M = cv2.getRotationMatrix2D(ctr, float(ang), 1); M[:, 2] += (dx, dy)
        Q = np.dstack([cv2.warpAffine(P[..., k], M, (W, H), flags=cv2.INTER_CUBIC if ang else cv2.INTER_NEAREST) for k in range(4)])
        m = cv2.warpAffine(mask, M, (W, H))[..., None]
        C = c.astype(np.float32); pc = np.dstack([C[..., :3] * C[..., 3:] / 255, C[..., 3]])
        O = np.clip(pc * (1 - m) + Q * m, 0, 255); al = O[..., 3:]
        rgb = np.where(al > 0, O[..., :3] * 255 / np.maximum(al, 1), C[..., :3])
        o = np.dstack([np.clip(rgb, 0, 255), al]).round().astype(np.uint8)
        o = np.where(m > 0, o, c)
        print(i, 'match %.2f tilt %d shift %d,%d' % (v, ang, dx, dy)); res.append(o)
    for i, c in enumerate(res): sheet[i // COLS * H:i // COLS * H + H, i % COLS * W:i % COLS * W + W] = c
    Image.fromarray(sheet).save(out, optimize=True)
if __name__ == '__main__':
    if sys.argv[1] == '--solid':            # any other sheet: only the see-through specks in his skin closed, in place
        for f in sys.argv[2:]:
            c, n = solid(np.array(Image.open(f).convert('RGBA')), True)
            Image.fromarray(c).save(f, optimize=True); print(f, n)
    else: main(*sys.argv[1:3])
