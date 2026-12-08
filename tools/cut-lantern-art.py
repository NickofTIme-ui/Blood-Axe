"""cut-lantern-art.py — Cuts the lantern-post paintings (ChatGPT, on flat magenta, two posts
side by side) into the cut-outs the levels' `lanternPosts` load (data/lanternPosts.js).

    python tools/cut-lantern-art.py <raw.png> <theme> <left name> <right name>

Keyed and split as tools/cut-wood-art.py does (magenta to alpha, smoke de-purpled, split by
the empty columns between them, trimmed, at most MAX px tall), written to
assets/env/<theme>/<name>.png.
"""
import sys, importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location('cutwood', ROOT / 'tools' / 'cut-wood-art.py')
W = importlib.util.module_from_spec(spec); spec.loader.exec_module(W)
from PIL import Image

MAX = 720


def main(raw, theme, *names):
    img = W.key(Image.open(raw))
    # smoke painted purple-grey on the magenta made grey; not in the Black Keep, whose fire IS violet
    if theme != 'keep': img = W.depurple(img)
    for name, p in zip(names, W.split(img, len(names))):
        if p.height > MAX: p = p.resize((round(p.width * MAX / p.height), MAX), Image.LANCZOS)
        out = ROOT / 'assets' / 'env' / theme / f'{name}.png'
        p.save(out, optimize=True)
        print(f'{raw} -> {out.relative_to(ROOT)} {p.width}x{p.height}')


if __name__ == '__main__':
    main(*sys.argv[1:])
