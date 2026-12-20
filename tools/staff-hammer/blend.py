# Keep Oryn's ORIGINAL painted body and take only the new hammer (and the hands on it) from
# ChatGPT's frame, so the body stays pixel-identical (sharpness rule) and colour drift,
# stray marks ChatGPT added elsewhere, etc. are thrown away.
#   mask = the pixels that changed, kept only where they touch the staff's line (a corridor
#   fitted through the biggest change: the haft), plus the whole corridor itself, closed,
#   hole-filled, grown 3 px and feathered.
import numpy as np
from scipy import ndimage
def hammer_mask(O, N):
    oa = O[..., 3] / 255; na = N[..., 3] / 255
    d = np.abs(O[..., :3] * oa[..., None] - N[..., :3] * na[..., None]).max(-1)
    ch = (d > 70) | (np.abs(oa - na) > 0.5)
    ch2 = ndimage.binary_opening(ch, np.ones((2, 2)))
    lab, n = ndimage.label(ndimage.binary_closing(ch2, np.ones((5, 5))))
    if n == 0: return np.zeros(ch.shape)
    sz = ndimage.sum(np.ones_like(oa), lab, range(1, n + 1)); big = lab == (np.argmax(sz) + 1)
    # the haft: the straight line through the most changed pixels (RANSAC: the old twisted
    # staff and the new haft differ all along it, while the robe's drift is scattered)
    ys, xs = np.nonzero(ch2); P = np.stack([xs, ys], 1).astype(float)
    rng = np.random.default_rng(1); bestn = -1
    for _ in range(600):
        a, b = P[rng.integers(len(P), size=2)]
        dv = b - a; L = np.hypot(*dv)
        if L < 40: continue
        dv /= L; nv = np.array([-dv[1], dv[0]])
        k = (np.abs((P - a) @ nv) < 3).sum()
        if k > bestn: bestn, c, v = k, a, dv
    nrm = np.array([-v[1], v[0]])
    H, W = oa.shape; yy, xx = np.mgrid[0:H, 0:W]; Q = np.stack([xx - c[0], yy - c[1]], -1)
    t = Q @ v; dist = np.abs(Q @ nrm)
    near = dist < 10
    tt = t[(ch2 | big) & near]
    corridor = near & (t > tt.min() - 4) & (t < tt.max() + 4)
    seed = corridor | big
    # changes close to the staff (the hands on it, the head's flanges, old charms) belong
    # to it; changes further off (ChatGPT drift on the robe) don't
    far = ndimage.distance_transform_edt(~seed)
    m = (ch2 & (far < 22)) | big | (corridor & ((oa > 0.1) | (na > 0.1)))
    m = ndimage.binary_closing(m, np.ones((5, 5))); m = ndimage.binary_fill_holes(m)
    m = ndimage.binary_dilation(m, iterations=2)
    return ndimage.gaussian_filter(m.astype(float), 1.0)
def blend(O, N):
    m = hammer_mask(O, N)[..., None]
    return O * (1 - m) + N * m
