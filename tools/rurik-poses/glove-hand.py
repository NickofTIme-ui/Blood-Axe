# The first walk grid came back with his free hand bare in three poses while every other pose wears
# the gauntlet, so it blinked as he walked. Brings those three down to the glove's brown.
#   python3 tools/rurik-poses/glove-hand.py <in.png> <out.png>
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HANDS = [(0, 351, 404), (1, 339, 404), (2, 311, 404)]
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32).copy()
yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
for i, x, y in HANDS:
    d = np.hypot(xx - (i % 2 * 627 + x), yy - (i // 2 * 627 + y))
    skin = (d < 34) & (a[..., 0] > 95) & (a[..., 0] - a[..., 2] > 45) & (a.min(2) < 215) & (a[..., 1] > a[..., 0] * .42)
    lab, n = nd.label(nd.binary_closing(skin, iterations=1)); core = np.bincount(lab[skin]).argmax()
    w = nd.gaussian_filter((lab == core).astype(np.float32), .7)[..., None]
    a = a * (1 - w * (1 - np.array([.66, .58, .55], np.float32)))
    print(i, int((lab == core).sum()))
Image.fromarray(a.clip(0, 255).round().astype(np.uint8)).save(sys.argv[2])
