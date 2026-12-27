# Cut the ChatGPT oath sigil (art/death-sigil/chatgpt-sigil.png, flat magenta back, chat
# "Create Oath Sigil Image", 2026-12-27) into assets/ui/death-sigil.png for the death screen
# (view/DeathScreen.js: it slams down and snaps in two). Keys the magenta with a soft edge,
# pulls the magenta spill out of the fringe, trims, and scales to OUT_H tall.
from PIL import Image, ImageFilter
import numpy as np

OUT_H = 640
a = np.array(Image.open('art/death-sigil/chatgpt-sigil.png').convert('RGB')).astype(np.int16)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
spill = np.minimum(r, b) - g                          # how magenta a pixel is
alpha = np.clip(1 - (spill - 40) / 80, 0, 1)
s = np.maximum(spill, 0)
out = np.dstack([r - s, g, b - s]).clip(0, 255).astype('uint8')
al = Image.fromarray((alpha * 255).astype('uint8')).filter(ImageFilter.MinFilter(3))
im = Image.fromarray(out).convert('RGBA'); im.putalpha(al)
im = im.crop(im.getbbox())
if im.height > OUT_H: im = im.resize((round(im.width * OUT_H / im.height), OUT_H), Image.LANCZOS)
im.save('assets/ui/death-sigil.png')
print(im.size)
