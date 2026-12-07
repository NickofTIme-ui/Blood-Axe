"""Cut a ChatGPT-painted sword smear (one horizontal band on flat black: tail on the left,
leading edge on the right, the blade's edge along the top) into a game texture.

  python tools/cut-smear-art.py RAW.png assets/fx/smear/NAME.png

The black is turned into alpha (a = brightest channel, colour un-premultiplied), so the
same texture can be drawn additively (the glow) and black-tinted (the shadow under it).
The band is cropped to what was painted and resized to 1024 px wide (view/PaintedSmear.js
stretches it along the arc of the swing)."""
import sys
from PIL import Image
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
lum = im.max(axis=2)
lum = np.clip((lum - 0.035) / 0.965, 0, 1)          # the black ground is never quite 0
ys, xs = np.where(lum > 0.06)
x0, x1 = max(0, xs.min() - 8), min(im.shape[1], xs.max() + 8)
y0, y1 = max(0, ys.min() - 8), min(im.shape[0], ys.max() + 8)
a = lum[y0:y1, x0:x1]
rgb = im[y0:y1, x0:x1] / np.maximum(a[..., None], 1e-3)
rgb = np.clip(rgb, 0, 1)
out = np.dstack([rgb, a]) * 255
img = Image.fromarray(out.astype(np.uint8), 'RGBA')
w = 1024
img = img.resize((w, max(8, round(img.height * w / img.width))), Image.LANCZOS)
img.save(dst, optimize=True)
print(dst, img.size, 'crop', (x0, y0, x1, y1))
