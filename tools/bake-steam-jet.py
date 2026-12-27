# Cuts ChatGPT's steam-jet sheet (8 frames in a row, white steam painted on flat black) into a
# transparent strip for FX_STRIPS.steamjet (view/SteamJet.js). Steam is soft-edged, so its alpha
# comes from how bright each pixel is (and the black taken back out of the colour). Each frame is
# cut round its own jet's foot (the brightest point along the bottom), so the jet never hops
# sideways on the grate; the tops fade out so it tears away into the dark instead of ending on a line.
#   python tools/bake-steam-jet.py art/steam-jet/raw-chatgpt.png assets/fx/steam-jet-strip.png
import sys
from PIL import Image
import numpy as np

src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
N = 8
cw = W / N
half = int(cw // 2)
pad = np.zeros((H, W + half * 2, 3), np.float32)
pad[:, half:half + W] = im
frames = []
for i in range(N):
    x0, x1 = int(i * cw), int((i + 1) * cw)
    lum = im.max(axis=2)
    # the foot: the brightest columns in the bottom tenth of this cell
    band = lum[int(H * 0.88):, x0:x1].sum(axis=0)
    foot = x0 + int(np.argmax(np.convolve(band, np.ones(9) / 9, mode='same')))
    cell = pad[:, foot:foot + half * 2].copy()  # (pad offsets by half: centred on the foot)
    # keep only this jet: fade out anything past the cell's own edges (a neighbour's wisps)
    xs = np.arange(half * 2) + foot - half
    edge = np.clip(np.minimum(xs - (x0 - 6), (x1 + 6) - xs) / 10, 0, 1)
    hi = cell.max(axis=2)
    a = np.clip((hi - 14) / 150, 0, 1) * edge[None, :]
    a[a < 0.02] = 0
    rgb = np.where(a[..., None] > 0, np.clip(cell / np.maximum(a[..., None], 1e-3), 0, 255), 0)
    ramp = np.clip(np.arange(H) / (H * 0.10), 0, 1)
    ramp = ramp * ramp * (3 - 2 * ramp)
    a = a * ramp[:, None]
    frames.append(np.dstack([rgb, a * 255]).astype(np.uint8))
strip = np.concatenate(frames, axis=1)
Image.fromarray(strip, 'RGBA').save(out)
print('frames', N, 'cell', half * 2, 'x', H, '->', out)
