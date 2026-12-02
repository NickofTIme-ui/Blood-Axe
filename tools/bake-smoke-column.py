# Cuts ChatGPT's smoke-column sheet (8 frames, 4 x 2, painted on flat white) into a
# transparent strip for FX_STRIPS.smokecolumn (view/SmokeColumn.js). Smoke is soft-edged,
# so instead of a hard key its alpha comes from how far each pixel is from white (and the
# white taken back out of the colour); the cell tops, where the plume ran off the painting,
# are faded out so the column thins into the sky instead of ending on a line.
#   python tools/bake-smoke-column.py <raw sheet> assets/fx/smoke-column-strip.png
import sys
from PIL import Image
import numpy as np

src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
cols, rows = 4, 2
cw, ch = W // cols, H // rows
CELL_W, CELL_H = 320, 256  # each frame, downscaled
frames = []
for r in range(rows):
    for c in range(cols):
        cell = im[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
        lo = cell.min(axis=2)
        a = np.clip((250 - lo) / 110, 0, 1)
        a[a < 0.04] = 0
        safe = np.maximum(a, 1e-3)[..., None]
        rgb = np.clip((cell - (1 - a[..., None]) * 255) / safe, 0, 255)
        # the top: faded out over its upper 30%
        h = cell.shape[0]
        ramp = np.clip(np.arange(h) / (h * 0.30), 0, 1)
        ramp = ramp * ramp * (3 - 2 * ramp)
        a = a * ramp[:, None]
        rgba = np.dstack([rgb, a * 255]).astype(np.uint8)
        frames.append(Image.fromarray(rgba, 'RGBA').resize((CELL_W, CELL_H), Image.LANCZOS))
sheet = Image.new('RGBA', (CELL_W * cols, CELL_H * rows), (0, 0, 0, 0))
for k, f in enumerate(frames):
    sheet.paste(f, ((k % cols) * CELL_W, (k // cols) * CELL_H))
sheet.save(out, optimize=True)
print(sheet.size)
