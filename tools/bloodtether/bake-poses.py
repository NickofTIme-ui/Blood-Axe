# Vexa's own Bloodtether poses (ChatGPT, art/bloodtether/raw/poses.png, 3x3) -> the 'tether'
# sheet (416x480 cells, feet on y 460) and, printed, where her chain hand is in each.
import sys; sys.path.insert(0, 'tools/bloodtether')
import numpy as np
from PIL import Image, ImageFilter
from process import key, resize, detail
SRC = Image.open('art/bloodtether/raw/poses.png'); S = SRC.width / 3
SCALE = 0.665                      # source px -> sheet px: her head the size it is in her idle
#        ground line, body centre x (source px in the whole image), lift off the ground (sheet px), chain hand
POSE = [(352, 215, 0, (92, 195)), (352, 610, 0, (795, 142)), (352, 1055, 0, (1115, 150)),
        (774, 225, 0, (140, 612)), (700, 640, 50, (808, 570)), (774, 990, 0, (1000, 655)),
        (1190, 215, 0, (100, 900)), (1190, 640, 0, (590, 965)), (1190, 1060, 0, (930, 1055))]
sheet = Image.new('RGBA', (416*9, 480)); hands = []
ref = np.asarray(Image.open('art/bloodtether/old/vexa-rogue-breath.png').convert('RGBA').crop((0, 0, 416, 480))).astype(np.float32)
for i, (gy, cx, lift, hand) in enumerate(POSE):
    x0, y0 = round(i % 3 * S), round(i // 3 * S); n = round(S)
    K = key(SRC.crop((x0, y0, x0+n, y0+n))); s = round(n * SCALE); N = resize(K, s); R = N
    im = Image.fromarray(N[..., :3].astype(np.uint8))
    for pc in range(15, 200, 15):
        if detail(R) >= detail(ref): break
        R = np.dstack([np.asarray(im.filter(ImageFilter.UnsharpMask(1, pc, 2))).astype(np.float32), N[..., 3]])
    at = lambda x, y: (208 + (x - cx) * SCALE, 460 - lift + (y - gy) * SCALE)
    cell = Image.new('RGBA', (416, 480)); ox, oy = at(x0, y0); cell.paste(Image.fromarray(R.astype(np.uint8), 'RGBA'), (round(ox), round(oy)))
    hx, hy = at(*hand)
    if i == 8: cell = cell.transpose(Image.FLIP_LEFT_RIGHT); hx = 416 - hx   # (the game turns her: every sheet faces right)
    sheet.paste(cell, (i*416, 0)); hands.append([round((hx-208)/2), round((460-hy)/2)])
    print(i, cell.getbbox(), round(detail(N)), round(detail(R)), round(detail(ref)))
sheet.save('assets/sprites/heroes-hd/vexa-rogue-tether.png'); print('hands', hands)
