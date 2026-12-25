# cut-hurt-portraits.py — the heroes' hurt faces (ChatGPT, 2026-12-25) into the HUD sheet.
# Each art/hurt-portraits/oath-hurt-<hero>.png is one row of five equal portraits (2172 x 724).
# Out: assets/ui/hud-hurt.webp, 128 px squares, a row per hero (Rurik, Vexa, Oryn) x 5 faces.
import sys
from PIL import Image, ImageFilter
S = 128
heroes = ['rurik', 'vexa', 'oryn']
out = Image.new('RGB', (S * 5, S * len(heroes)))
for r, h in enumerate(heroes):
    im = Image.open(f'art/hurt-portraits/oath-hurt-{h}.png').convert('RGB')
    w = im.width / 5
    side = round(w)
    top = 96
    for i in range(5):
        x0 = round(i * w)
        tile = im.crop((x0, top, x0 + side, top + side)).resize((S, S), Image.LANCZOS)
        tile = tile.filter(ImageFilter.UnsharpMask(radius=0.8, percent=40, threshold=2))
        out.paste(tile, (i * S, r * S))
out.save('assets/ui/hud-hurt.webp', quality=92, method=6)
out.save('/tmp/hud-hurt-preview.png')
print('ok', out.size)
