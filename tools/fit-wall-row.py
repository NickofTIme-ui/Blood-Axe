import sys
from PIL import Image
import numpy as np
src, ref, out = sys.argv[1:4]
im = Image.open(src).convert('RGB')
a = np.array(im).astype(int)
mag = (abs(a[...,0]-255)+a[...,1]+abs(a[...,2]-255)) < 120
rows = (~mag).mean(1)
ys = [y for y in range(len(rows)) if rows[y] > 0.5]
top, bot = ys[0], ys[-1]
r = np.array(Image.open(ref).convert('RGBA')).astype(int)
rm = ((abs(r[...,0]-255)+r[...,1]+abs(r[...,2]-255)) < 120) | (r[...,3] < 20)
rr = (~rm).mean(1)
rys = [y for y in range(len(rr)) if rr[y] > 0.5]
rtop, rbot = rys[0], rys[-1]
k = (rbot-rtop)/(bot-top)
W, H = Image.open(ref).size
if im.width*k < W: k = W/im.width
big = im.resize((round(im.width*k), round(im.height*k)), Image.LANCZOS)
canvas = Image.new('RGB', (W, H), (255, 0, 255))
ox = (W - big.width)//2
oy = round(rbot - bot*k)
canvas.paste(big, (ox, oy))
canvas.save(out)
print('k', round(k,3), 'top/bot', top, bot, '->', rtop, rbot, 'ox', ox, 'oy', oy)
