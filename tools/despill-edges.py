#!/usr/bin/env python3
"""Takes the leftover magenta (the key colour ChatGPT's cut-outs are painted on) out of a
picture's rim: within a few pixels of see-through, purple is turned to the stone's own grey,
and pockets of flat dark magenta the key missed are cut out. In place:
    python3 tools/despill-edges.py assets/env/mine/surf_ledge_*.png
On pictures still on magenta (no see-through), --key treats the magenta itself as see-through
and darkens what's left of it to plain key colour."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

RIM = 11  # px round the edge

def main(files, key):
    for f in files:
        im = Image.open(f); mode = im.mode
        a = np.asarray(im.convert('RGBA')).astype(np.int16)
        r, g, b, al = (a[..., i] for i in range(4))
        spill = np.minimum(r, b) - g
        gone = al < 20
        if key:
            gone = (spill > 150) & (np.minimum(r, b) > 190)
        mask = Image.fromarray((~gone).astype(np.uint8) * 255)
        near = np.asarray(mask.filter(ImageFilter.MinFilter(RIM))) == 0
        # flat magenta pockets joined to the edge: strongly purple, hardly any green
        pocket = (spill > 34) & (g < np.minimum(r, b) * 0.45) & ~gone
        grown = gone.copy()
        for _ in range(60 if key else 6):
            n = np.asarray(Image.fromarray(grown.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3))) > 0
            new = (n & pocket) | grown
            if (new == grown).all():
                break
            grown = new
        cut = grown & ~gone
        rim = near & ~grown & (spill > 6)
        out = a.copy()
        out[..., 0] = np.where(rim, np.minimum(r, g + 7), r)
        out[..., 2] = np.where(rim, np.minimum(b, g + 5), b)
        if key:
            out[cut] = (255, 0, 255, 255)
        else:
            out[..., 3] = np.where(cut, 0, al)
        Image.fromarray(out.astype(np.uint8), 'RGBA').convert(mode).save(f)
        print(Path(f).name, 'cut', int(cut.sum()), 'rim', int(rim.sum()))

if __name__ == '__main__':
    args = sys.argv[1:]
    main([a for a in args if a != '--key'], '--key' in args)
