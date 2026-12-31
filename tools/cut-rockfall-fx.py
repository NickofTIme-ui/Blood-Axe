# cut-rockfall-fx.py: cut ChatGPT's rockfall warning sheet (art/rockfall-fx/, on magenta) into
# assets/fx/rockfall-grit-strip.png, rockfall-patch-strip.png and rockfall-bits-strip.png
# (transparent; leftover magenta tint in the sand pulled to warm grey-brown).
# usage: python3 -I tools/cut-rockfall-fx.py art/rockfall-fx/rockfall-warning-fx-raw.png assets/fx
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.int16)
r,g,b = im[...,0],im[...,1],im[...,2]
m = np.clip(np.minimum(r,b)-g, 0, 255).astype(np.float32)   # how magenta
a = np.clip(1 - (m-25)/150, 0, 1)                              # alpha
mag = np.array([255,0,255],np.float32)
f = im.astype(np.float32)
aa = np.maximum(a,1e-3)[...,None]
col = (f - (1-aa)*mag)/aa
# despill leftover: pull r,b down to g + small
col = np.clip(col,0,255)
mx = np.minimum(col[...,0],col[...,2])
spill = np.clip(mx - col[...,1] - 10, 0, None)
col[...,0]-=spill; col[...,2]-=spill
a[a<0.06]=0
L = (0.3*col[...,0]+0.59*col[...,1]+0.11*col[...,2])
off = ~((col[...,0] >= col[...,1]-2) & (col[...,1] >= col[...,2]+4))
tone = np.array([1.06,0.95,0.80],np.float32)
col = np.where(off[...,None], L[...,None]*tone, col)
rgba = np.dstack([np.clip(col,0,255), a*255]).astype(np.uint8)
H,W = a.shape
def save(arr, name): Image.fromarray(arr).save(f'{out}/{name}')
# row 1: grit stream, 8 equal cells
save(rgba[0:490], 'rockfall-grit-strip.png')
# row 3: 3 patches, equal cells
save(rgba[700:860], 'rockfall-patch-strip.png')
# row 2: components
band = a[500:640] > 0.3
cols = band.any(0)
objs=[]; x=0
while x < W:
    if cols[x]:
        x1=x
        while x1 < W and cols[x1:x1+10].any(): x1+=1
        rows=np.where(band[:,x:x1].any(1))[0]
        if x1-x>6: objs.append((slice(rows[0],rows[-1]+1),slice(x,x1)))
        x=x1
    else: x+=1
print('bits', len(objs))
CW, CH = 130, 120
strip = np.zeros((CH, CW*len(objs), 4), np.uint8)
for i,o in enumerate(objs):
    piece = rgba[500+o[0].start-2:500+o[0].stop+2, o[1].start-2:o[1].stop+2]
    ph,pw = piece.shape[:2]
    y0=(CH-ph)//2; x0=i*CW+(CW-pw)//2
    strip[y0:y0+ph, x0:x0+pw] = piece
save(strip, 'rockfall-bits-strip.png')
