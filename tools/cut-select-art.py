"""Cut the character-select art (ChatGPT, 2026-12-06) into assets/ui/select/.

Originals (project files select-box-art/originals/): portrait-rurik/vexa/oryn.png
(1254 square busts), panel.png (the info box, transparent around it), logo.png (THE
OATHKEEPERS, transparent). Usage: python tools/cut-select-art.py <originals dir>

SelectScene.js places everything from the numbers printed here (PANEL_* there), so if
the panel is repainted, re-measure RECESS and re-run.
"""
import sys
from pathlib import Path
from PIL import Image

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'ui' / 'select'
OUT.mkdir(parents=True, exist_ok=True)

# the panel: trimmed to the painted frame (crest included) and kept at 2x its on-screen size
PANEL_CROP = (7, 48, 2166, 598)          # in panel.png pixels
PANEL_W = 690 * 2                        # SelectScene draws it 690 px wide (renderScale 2)
RECESS = (68, 176, 416, 538)             # the portrait recess inside panel.png
panel = Image.open(SRC / 'panel.png').convert('RGBA').crop(PANEL_CROP)
k = PANEL_W / panel.width
panel = panel.resize((PANEL_W, round(panel.height * k)), Image.LANCZOS)
panel.save(OUT / 'panel.png', optimize=True)
print('panel', panel.size, 'recess in cut px', [round((RECESS[0] - PANEL_CROP[0]) * k), round((RECESS[1] - PANEL_CROP[1]) * k), round((RECESS[2] - PANEL_CROP[0]) * k), round((RECESS[3] - PANEL_CROP[1]) * k)])

# portraits: a crop the recess's shape, face in the upper middle, at 2x+ the recess size
rw, rh = RECESS[2] - RECESS[0], RECESS[3] - RECESS[1]
FACE = {'warrior': ('rurik', -60, 0), 'rogue': ('vexa', 0, 0), 'mage': ('oryn', -60, 0)}  # (name, dx, dy) nudges
for hero, (name, dx, dy) in FACE.items():
    im = Image.open(SRC / f'portrait-{name}.png').convert('RGB')
    cw = 1040
    ch = round(cw * rh / rw)
    x0 = (im.width - cw) // 2 + dx
    y0 = 30 + dy
    im = im.crop((x0, y0, x0 + cw, y0 + ch)).resize((round(rw * k * 1.5), round(rh * k * 1.5)), Image.LANCZOS)
    im.save(OUT / f'portrait-{hero}.jpg', quality=90)
    print('portrait', hero, im.size)

logo = SRC / 'logo.png'
if logo.exists():
    im = Image.open(logo).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 24 else 0)
    im = im.crop(a.getbbox())
    W = 560 * 2
    im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    im.save(OUT / 'logo.png', optimize=True)
    print('logo', im.size)
