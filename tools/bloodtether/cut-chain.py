# The painted chain and thrown dagger (ChatGPT, on magenta) -> assets/fx/bloodtether-*.png
from PIL import Image
import numpy as np
im = Image.open('art/bloodtether/raw/chain.png').convert('RGB')
a = np.asarray(im).astype(int); fg = np.hypot(np.hypot(a[..., 0]-255, a[..., 1]), a[..., 2]-255) > 150
row = fg[682:694].any(0)                         # only the face-on links reach this high
e = np.nonzero(np.diff(row.astype(int)))[0]
mid = [(e[i]+e[i+1])/2 for i in range(len(e)-1) if not row[(e[i]+e[i+1])//2]]   # centres of the edge-on links
ys = np.nonzero(fg[600:].any(1))[0] + 600
# (the steel lit up a good step: it is seen a few pixels high, over dark floors)
A = np.asarray(im).astype(float); steel = fg & (A.max(2) > 45)
A[steel] = np.minimum(A[steel] * 1.55 + 14, 245); im = Image.fromarray(A.astype(np.uint8))
im.crop((round(mid[2]), ys.min()-6, round(mid[3]), ys.max()+7)).save('assets/fx/bloodtether-chain.png')
xs = np.nonzero(fg[:600].any(0))[0]; yy = np.nonzero(fg[:600].any(1))[0]
b = Image.open('art/bloodtether/raw/chain.png').convert('RGB').crop((xs.min()-8, yy.min()-8, xs.max()+9, yy.max()+9)); b.resize((690, round(b.height*690/b.width)), Image.LANCZOS).save('assets/fx/bloodtether-blade.png')
print('repeat', mid[3]-mid[2])
