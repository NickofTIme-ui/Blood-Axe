# Cut ChatGPT's scorpion kit (art-incoming/scorpion-kit/scorpion_kit_raw.png: the cart
# loaded, the cart just fired, both without their near wheels, and the near wheel face-on)
# into the game's pieces, magenta keyed out:
#   assets/sprites/npc/scorpion_cart.png   two frames side by side: loaded, fired
#   assets/sprites/npc/scorpion_wheel.png  the near wheel (view/VincentView.js spins it)
# Prints where the axle hubs sit in a frame (fractions), for VincentView's CART constants.
import sys
import numpy as np
from PIL import Image, ImageFilter

src = sys.argv[1] if len(sys.argv) > 1 else 'art-incoming/scorpion-kit/scorpion_kit_raw.png'
a = np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
fg = ~((r > 140) & (b > 140) & (g < 120))
fg = np.asarray(Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 0
ex = np.clip(np.minimum(r, b) - g, 0, None)
a2 = a.copy(); a2[..., 0] = r - ex; a2[..., 2] = b - ex
rgba = Image.fromarray(np.dstack([a2, np.where(fg, 255, 0)]).astype(np.uint8), 'RGBA')

def bbox(x0, y0, x1, y1):
    m = fg[y0:y1, x0:x1]
    ys = np.where(m.any(1))[0]; xs = np.where(m.any(0))[0]
    return x0 + xs[0], y0 + ys[0], x0 + xs[-1] + 1, y0 + ys[-1] + 1

H = a.shape[0]; mid = H // 2
top = bbox(0, 0, 1180, mid); bot = bbox(0, mid, 1180, H)
w = max(top[2] - top[0], bot[2] - bot[0]); h = max(top[3] - top[1], bot[3] - bot[1])
sheet = Image.new('RGBA', (w * 2, h), (0, 0, 0, 0))
for i, bx in enumerate((top, bot)):
    # both cut from their left and bottom edges (the push-bar and the far wheels' feet)
    piece = rgba.crop((bx[0], bx[3] - h, bx[0] + w, bx[3]))
    sheet.paste(piece, (i * w, 0), piece)
sheet.save('assets/sprites/npc/scorpion_cart.png')
wb = bbox(1180, 0, a.shape[1], mid)
wheel = rgba.crop(wb)
# (a round mask: nothing of the background in its corners)
d = min(wheel.size); wheel = wheel.resize((d, d))
mask = Image.new('L', (d, d), 0)
from PIL import ImageDraw
ImageDraw.Draw(mask).ellipse((0, 0, d - 1, d - 1), fill=255)
wheel.putalpha(Image.fromarray(np.minimum(np.asarray(wheel.getchannel('A')), np.asarray(mask))))
wheel.save('assets/sprites/npc/scorpion_wheel.png')
print('frame', w, h, 'wheel', d, 'top bbox', top)
