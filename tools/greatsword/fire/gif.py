import sys; sys.path.insert(0,'/tmp/fire'); from fire import render
from PIL import Image
import numpy as np
idle=Image.open('/tmp/fire/idle.png'); st=[Image.open(f'/tmp/fire/strut{i:02d}.png') for i in range(12)]
seq=[0,1,2,3,4,6,7,8,9,10]
frames=[]; N=44
for k in range(N):
    t=k*0.05
    a=Image.fromarray(render(idle,t,(0,-1))).crop((16,40,416,440))
    w=st[seq[int(t*11)%len(seq)]]
    b=Image.fromarray(render(w,t,(-0.42,-0.9))).crop((110,20,560,480)).resize((391,400),Image.LANCZOS)
    W=Image.new('RGB',(820,400),(34,30,30)); W.paste(a,(0,0)); W.paste(b,(410,0)); frames.append(W)
    if k==8: W.save('/tmp/fire/still.png')
    print(k,end=' ',flush=True)
pal=[f.quantize(colors=255,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE) for f in frames]
pal[0].save('/tmp/fire/fire-preview.gif',save_all=True,append_images=pal[1:],duration=50,loop=0)
