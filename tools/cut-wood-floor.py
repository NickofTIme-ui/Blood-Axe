"""cut-wood-floor.py — Cuts the Gallows Wood floor-dressing painting (ChatGPT, eight pieces in a
2 x 4 grid on flat magenta) into the cut-outs the wood road lies on its mud
(assets/env/wood/floor_*.png; placed by data/stageWood.js `floorBits`, drawn by view/WoodView.js).

    python tools/cut-wood-floor.py <raw wood_floor_bits.png>

Keyed like tools/cut-wood-art.py (soft edge, the magenta fringe pulled to grey), split into its
two columns and then each column's rows by the empty bands between them, trimmed, and scaled
down to at most MAX_W px wide.
"""
import sys, importlib.util
from pathlib import Path
from PIL import Image
import numpy as np

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('cutwood', HERE / 'cut-wood-art.py')
cutwood = importlib.util.module_from_spec(spec); spec.loader.exec_module(cutwood)
OUT = HERE.parent / 'assets' / 'env' / 'wood'
MAX_W = 560

# left column top to bottom, then the right column
NAMES = [['floor_root_long', 'floor_puddle', 'floor_branch_pine', 'floor_snare_broken'],
         ['floor_roots', 'floor_puddle_rut', 'floor_branch_dead', 'floor_litter']]


def main(raw):
    img = cutwood.key(Image.open(raw))
    W = img.width
    for col, names in enumerate(NAMES):
        half = img.crop((col * W // 2, 0, (col + 1) * W // 2, img.height))
        al = np.asarray(half)[..., 3]
        rows = [s for s in cutwood.runs((al > 40).sum(1) > 2, 14) if s[1] - s[0] > 30]
        assert len(rows) == len(names), f'column {col}: {len(rows)} rows, want {len(names)}'
        for (y0, y1), name in zip(rows, names):
            p = half.crop((0, y0, half.width, y1))
            box = p.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
            p = p.crop((max(0, box[0] - 4), max(0, box[1] - 4), min(p.width, box[2] + 4), min(p.height, box[3] + 4)))
            if p.width > MAX_W: p = p.resize((MAX_W, round(p.height * MAX_W / p.width)), Image.LANCZOS)
            p.save(OUT / f'{name}.png', optimize=True)
            print(f'{name}.png {p.width}x{p.height}')


if __name__ == '__main__':
    main(sys.argv[1])
