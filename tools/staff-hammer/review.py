# Old row over new row for the given sheets, on a dark ground: /tmp/hm/review-<sheets>.png
import sys
from PIL import Image
for sheet in sys.argv[1:]:
    o = Image.open(f'art/staff-hammer/old/oryn-mage-{sheet}.png'); n = Image.open(f'assets/sprites/heroes-hd/oryn-mage-{sheet}.png')
    c = Image.new('RGBA', (o.width, 760), (60, 60, 70, 255)); c.alpha_composite(o.crop((0, 100, o.width, 480)), (0, 0)); c.alpha_composite(n.crop((0, 100, n.width, 480)), (0, 380))
    w = min(o.width, 2000); c = c.resize((w, round(760 * w / o.width)), Image.LANCZOS); c.save(f'/tmp/hm/review-{sheet}.png')
