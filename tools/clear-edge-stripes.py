"""clear-edge-stripes.py: Rubs out the faint 1-3 px stripes left along the edges of cut-out
paintings.

    python tools/clear-edge-stripes.py            (report only)
    python tools/clear-edge-stripes.py --write    (fix the files in place)

When the ChatGPT paintings were cut out of their magenta key, the outermost rows and columns
kept a faint lavender wash (alpha ~10-45). Drawn in the game that's a ruled hairline: right
across the night sky along the top of the far hills in levels 1 and 2 (Nick, 2026-12-07:
"there's a line going through the sky"), and under or beside props whose painting ends on the
ground (well, stables, carts, kennels, the hanging tree). A pixel within 3 px of the picture's
edge is cleared when it is faint (alpha < 64) and the picture 6 px further in, straight in from
that edge, is clear too: so the stripe goes, and nothing painted that runs off the edge is
touched (a tiled layer's ground, a wall's foot).
"""
import sys
from pathlib import Path
from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parent.parent / 'assets' / 'env'  # (the scenery: characters and UI keep theirs)
DEPTH, IN, FAINT = 3, 6, 64

def clean(a):
    al = a[..., 3]
    H, W = al.shape
    kill = np.zeros_like(al, bool)
    if H <= 2 * (DEPTH + IN) or W <= 2 * (DEPTH + IN): return kill
    for d in range(DEPTH):
        # top / bottom rows, left / right columns: faint here, and clear further in
        kill[d] |= (al[d] < FAINT) & (al[d + IN] < FAINT) & (al[d] > 0)
        kill[H - 1 - d] |= (al[H - 1 - d] < FAINT) & (al[H - 1 - d - IN] < FAINT) & (al[H - 1 - d] > 0)
        kill[:, d] |= (al[:, d] < FAINT) & (al[:, d + IN] < FAINT) & (al[:, d] > 0)
        kill[:, W - 1 - d] |= (al[:, W - 1 - d] < FAINT) & (al[:, W - 1 - d - IN] < FAINT) & (al[:, W - 1 - d] > 0)
    return kill

def main():
    write = '--write' in sys.argv
    n = 0
    for f in sorted(list(ROOT.rglob('*.png')) + list(ROOT.rglob('*.webp'))):
        im = Image.open(f)
        if im.mode not in ('RGBA', 'LA', 'P', 'PA'): continue
        if im.mode == 'P' and 'transparency' not in im.info: continue
        a = np.array(im.convert('RGBA'))
        k = clean(a)
        # only a stripe worth the name: 1/8 of an edge or more
        H, W = k.shape
        edge = max(k[:DEPTH].sum(), k[-DEPTH:].sum(), k[:, :DEPTH].sum() * W / H, k[:, -DEPTH:].sum() * W / H)
        if edge < W / 8: continue
        n += 1
        print(f.relative_to(ROOT.parent.parent), int(k.sum()), 'px')
        if write:
            a[k, 3] = 0
            out = Image.fromarray(a, 'RGBA')
            if f.suffix == '.webp': out.save(f, lossless=True)
            else: out.save(f, optimize=True)
    print(n, 'pictures', 'fixed' if write else 'to fix (run with --write)')

if __name__ == '__main__':
    main()
