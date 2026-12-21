"""Cut the Mage's IMPALING SPIRES art (ChatGPT 2026-12-21, art/spire-finisher/) into
effects strips: keys the magenta, despills the fringe, and packs each piece into its own
equal cell (transparent background, so the strip importer keeps the soft edges).

  spires  -> assets/fx/mage-spire-strip.png    4 spires, feet on the cell's bottom
  chunks  -> assets/fx/mage-spire-chunks.png   12 rubble pieces, centred, 4 x 3
  fissure -> assets/fx/mage-spire-fissure.png  3 floor cracks, one per row
  blood   -> assets/fx/mage-spire-blood.png    6 runs of blood, tops on one line, darkened

python tools/cut-spire-art.py
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art' / 'spire-finisher'
OUT = ROOT / 'assets' / 'fx'


def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # how magenta a pixel is: red and blue both well above green
    m = np.minimum(r, b) - g
    alpha = np.clip(1 - (m - 40) / 120.0, 0, 1)
    alpha[m < 40] = 1
    # despill: pull red/blue down toward green where the magenta tinted the fringe
    spill = np.clip(np.minimum(r, b) - g, 0, None) * (1 - alpha)
    out = a.copy()
    lim = np.maximum(g, (r + b) // 2 - spill)
    out[..., 0] = np.where(alpha < 1, np.minimum(r, lim), r)
    out[..., 2] = np.where(alpha < 1, np.minimum(b, lim), b)
    # a little more cut so no pink halo survives at the edge
    alpha = np.clip((alpha - 0.12) / 0.88, 0, 1)
    rgba = np.dstack([np.clip(out, 0, 255), (alpha * 255)]).astype(np.uint8)
    return rgba


def pieces(rgba, min_px=800):
    solid = rgba[..., 3] > 40
    lab, n = ndimage.label(ndimage.binary_dilation(solid, iterations=4))
    boxes = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if sl is None:
            continue
        if (lab[sl] == i + 1).sum() < min_px:
            continue
        boxes.append((sl[0].start, sl[0].stop, sl[1].start, sl[1].stop, i + 1))
    return lab, boxes


def crop(rgba, lab, b, pad=2):
    y0, y1, x0, x1, i = b
    c = rgba[y0:y1, x0:x1].copy()
    c[..., 3] = np.where(lab[y0:y1, x0:x1] == i, c[..., 3], 0)
    return Image.fromarray(c)


def pack(imgs, cols, rows, align):
    cw = max(i.width for i in imgs) + 8
    ch = max(i.height for i in imgs) + 8
    sheet = Image.new('RGBA', (cw * cols, ch * rows), (0, 0, 0, 0))
    for k, im in enumerate(imgs):
        cx, cy = (k % cols) * cw, (k // cols) * ch
        x = cx + (cw - im.width) // 2
        y = cy + (ch - im.height - 2 if align == 'bottom' else (ch - im.height) // 2)
        sheet.alpha_composite(im, (x, y))
    return sheet


def main():
    # (Nick 2026-12-21 "i like it spiky but high quality and resolution": the thorned
    # spires, two to a tall portrait so each is ~1450 px tall; rs-spires-1 was the smooth set)
    spires = []
    for name in ('rs-spiky-a.png', 'rs-spiky-b.png'):
        rgba = key(SRC / name)
        lab, boxes = pieces(rgba, 20000)
        boxes.sort(key=lambda b: b[2])
        spires += [crop(rgba, lab, b) for b in boxes]
    assert len(spires) == 4, len(spires)
    h = max(i.height for i in spires)  # (all to one height, so they read as one set)
    spires = [i.resize((round(i.width * h / i.height), h), Image.LANCZOS) for i in spires]
    pack(spires, 4, 1, 'bottom').save(OUT / 'mage-spire-strip.png')

    rgba = key(SRC / 'rs-chunks-1.png')
    lab, boxes = pieces(rgba, 3000)
    boxes.sort(key=lambda b: (round(b[0] / 300), b[2]))
    chunks = [crop(rgba, lab, b) for b in boxes]
    assert len(chunks) == 12, len(chunks)
    pack(chunks, 4, 3, 'centre').save(OUT / 'mage-spire-chunks.png')

    f = SRC / 'rs-fissure-1.png'
    if f.exists():
        rgba = key(f)
        lab, boxes = pieces(rgba, 8000)
        boxes.sort(key=lambda b: b[0])
        cracks = [crop(rgba, lab, b) for b in boxes][:3]
        pack(cracks, 1, len(cracks), 'centre').save(OUT / 'mage-spire-fissure.png')
    rgba = key(SRC / 'rs-blood-1.png')
    # darker and less pink, to sit on black stone like the game's other blood
    c = rgba[..., :3].astype(np.float32)
    c[..., 0] *= 0.62; c[..., 1] *= 0.45; c[..., 2] *= 0.38
    rgba[..., :3] = np.clip(c, 0, 255).astype(np.uint8)
    lab, boxes = pieces(rgba, 8000)
    boxes.sort(key=lambda b: b[2])
    runs = [crop(rgba, lab, b) for b in boxes]
    assert len(runs) == 6, len(runs)
    sheet = pack(runs, 6, 1, 'centre')
    sheet.save(OUT / 'mage-spire-blood.png')
    print('ok', len(spires), len(chunks), len(runs))


if __name__ == '__main__':
    sys.exit(main())
