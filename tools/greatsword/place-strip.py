# Place cut poses on the game canvas: scale so pose 0 matches the idle body height, feet on the ground line,
# torso centroid matched to the reference frames.
import numpy as np, sys, json
from PIL import Image
exec(open('/tmp/sw/measure.py').read().split('idle=Image')[0])
def bodybox(im):
    m=body(im); ys,xs=np.nonzero(m); return ys.min(),ys.max(),xs.mean()
pre,n,refpat,W,H,ground,outpat=sys.argv[1],int(sys.argv[2]),sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]),sys.argv[7]
idle=Image.open('art/greatsword/idle-s3.png').convert('RGBA'); it,ib,_=bodybox(idle); ih=ib-it
p0=Image.open(f'{pre}-0.png').convert('RGBA'); t0,b0,_=bodybox(p0); k=ih/(b0-t0)
print('scale',k)
for i in range(n):
    p=Image.open(f'{pre}-{i}.png').convert('RGBA'); p=p.resize((round(p.width*k),round(p.height*k)),Image.LANCZOS)
    t,b,cx=bodybox(p)
    ref=Image.open(refpat%i).convert('RGBA'); _,_,rcx=bodybox(ref)
    c=Image.new('RGBA',(W,H),(0,0,0,0)); c.alpha_composite(p,(round(rcx-cx),round(ground-b)))
    c.save(outpat%i); print(i,'h',b-t)
