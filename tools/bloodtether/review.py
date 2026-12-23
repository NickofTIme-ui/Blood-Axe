# Old frames over new ones for a look: review.py <out.png> <grid key>
import json, sys
from PIL import Image
P = json.load(open('art/bloodtether/grid-in/plan.json'))['grids'][sys.argv[2]]
S = Image.new('RGBA', (len(P)*220, 500), (105, 105, 110, 255))
for j, p in enumerate(P):
    b = (p['x']+50, p['y']+45, p['x']+290, p['y']+295)
    o = Image.open(f"art/bloodtether/old/vexa-rogue-{p['sheet']}.png").convert('RGBA').crop((p['i']*416, 0, p['i']*416+416, 480)).crop(b)
    n = Image.open(f"art/bloodtether/out/{p['sheet']}-{p['i']:02d}.png").crop(b)
    S.alpha_composite(o.crop((10, 0, 230, 250)), (j*220, 0)); S.alpha_composite(n.crop((10, 0, 230, 250)), (j*220, 250))
S.convert('RGB').save(sys.argv[1])
