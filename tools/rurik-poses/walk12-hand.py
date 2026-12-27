# Nick 2026-12-27 "backwards hand": the free hand swinging back behind his hip in walk12 was painted
# turned the wrong way. ChatGPT repainted it on a close-up of the pose; this finds where that close-up
# sits in the pose (template match) and lays in only what changed (the hand), feathered.
#   python3 tools/rurik-poses/walk12-hand.py <sheet.png> <pose> <closeup.png> <square-input.png> [ref-sheet.png]
# ref-sheet: work out what changed against this sheet instead (the starter-sword sheet takes the
# Graveoath sheet's fixed hand: same body, same place).
# square-input = the 1024x1024 white-padded pose sent to ChatGPT (696x600 cell pasted at y 48, upscaled).
import sys, cv2, numpy as np
from PIL import Image
sheet, pose, closeup, square = sys.argv[1], int(sys.argv[2]), sys.argv[3], sys.argv[4]
ref = sys.argv[5] if len(sys.argv) > 5 else sheet
sq = cv2.imread(square); g = cv2.cvtColor(sq, cv2.COLOR_BGR2GRAY); cr = cv2.imread(closeup)
best = None
for s in np.arange(0.06, 0.40, 0.004):
    t = cv2.resize(cr, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    if t.shape[0] >= g.shape[0]: break
    _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, cv2.cvtColor(t, cv2.COLOR_BGR2GRAY), cv2.TM_CCOEFF_NORMED))
    if best is None or mv > best[0]: best = (mv, s, ml)
for s in np.arange(best[1] - .004, best[1] + .004, .0005):
    t = cv2.resize(cr, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(g, cv2.cvtColor(t, cv2.COLOR_BGR2GRAY), cv2.TM_CCOEFF_NORMED))
    if mv > best[0]: best = (mv, s, ml)
mv, s, (x, y) = best; print('match', round(mv, 3), 'scale', round(s, 4), 'at', x, y)
k = 696 / 1024; S = Image.open(sheet).convert('RGBA'); A = np.asarray(S).copy()
ox, oy = pose % 4 * 696, pose // 4 * 600
w = round(cr.shape[1] * s * k); h = round(cr.shape[0] * s * k); X = round(x * k); Y = round(y * k - 48)
new = cv2.resize(cr, (w, h), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32)
old = A[oy + Y:oy + Y + h, ox + X:ox + X + w].astype(np.float32)
R = np.asarray(Image.open(ref).convert('RGBA'))[oy + Y:oy + Y + h, ox + X:ox + X + w].astype(np.float32)
oldc = R[..., :3] * (R[..., 3:] / 255) + 255 * (1 - R[..., 3:] / 255)   # as on the white it was sent on
own = old[..., :3] * (old[..., 3:] / 255) + 255 * (1 - old[..., 3:] / 255)
d = np.maximum(np.abs(new - oldc).max(2), np.abs(new - own).max(2) * (np.abs(new - oldc).max(2) > 0));   # also wherever this sheet's own old hand shows
d = np.where(cv2.dilate((np.abs(new - oldc).max(2) > 28).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0, d, 0); m = (cv2.GaussianBlur(d, (0, 0), 2) > 28).astype(np.float32)
m = cv2.dilate(m, np.ones((5, 5), np.uint8)); m = cv2.GaussianBlur(m, (0, 0), 1.5)
inside = cv2.erode((np.maximum(old[..., 3], R[..., 3]) > 250).astype(np.uint8), np.ones((7, 7), np.uint8)).astype(np.float32)
m *= cv2.GaussianBlur(inside, (0, 0), 1)                     # only well inside his outline: edges stay as painted
m *= (new.min(2) < 200)                                      # never the white it was painted on
edge = np.ones_like(m); edge[:3] = edge[-3:] = 0; edge[:, :3] = edge[:, -3:] = 0; m *= cv2.GaussianBlur(edge, (0, 0), 1.5)
rgb = old[..., :3] * (1 - m[..., None]) + new * m[..., None]
old[..., :3] = rgb; old[..., 3] = np.maximum(old[..., 3], m * 255); A[oy + Y:oy + Y + h, ox + X:ox + X + w] = np.clip(old, 0, 255).astype(np.uint8)
Image.fromarray(A).save(sheet); print('changed px', int((m > .5).sum()))
