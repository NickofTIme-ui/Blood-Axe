# register a ChatGPT walk frame back onto the original frame by body (x<cut) bbox, then colour-match to original
import sys, numpy as np
from PIL import Image
i=int(sys.argv[1]); src=sys.argv[2]
orig=Image.open(f'/tmp/sw/sprint_orig_{i}.png').convert('RGBA')
g=Image.open(src).convert('RGB').resize((1248,1050),Image.LANCZOS)
a=np.array(g).astype(np.float32); d=255-a.min(2); al=np.clip((d-8)/28,0,1)
rgb=np.where(al[...,None]>0.05,(a-255*(1-al[...,None]))/np.maximum(al[...,None],0.05),a).clip(0,255)
small=Image.fromarray(np.dstack([rgb,al*255]).astype(np.uint8),'RGBA').resize((416,350),Image.LANCZOS)
raw=Image.new('RGBA',(416,480)); raw.alpha_composite(small,(0,130))
def bb(im,xmin=200):
    A=np.array(im)[...,3]>100; A[:,:xmin]=False; ys,xs=np.where(A); return xs.max(),ys.min(),ys.max()
o=bb(orig); r=bb(raw)
s=(o[2]-o[1])/max(1,(r[2]-r[1]))
big=raw.resize((round(416*s),round(480*s)),Image.LANCZOS)
ox=o[0]-r[0]*s; oy=o[2]-r[2]*s
fr=Image.new('RGBA',(416,480)); fr.paste(big,(round(ox),round(oy)),big)
# colour match (mean/std per channel in Lab-ish: use RGB) on opaque body pixels left of x 232, excluding sword-grey
A=np.array(fr).astype(np.float32); O=np.array(orig).astype(np.float32)
mA=(A[...,3]>200); mA[:,:200]=False; mO=(O[...,3]>200); mO[:,:200]=False
for c in range(3):
    ma,sa=A[...,c][mA].mean(),A[...,c][mA].std(); mo,so=O[...,c][mO].mean(),O[...,c][mO].std()
    A[...,c]=np.where(A[...,3]>0,(A[...,c]-ma)*(so/sa)*0.7+(A[...,c]-ma)*0.3+mo,A[...,c])
fr=Image.fromarray(A.clip(0,255).astype(np.uint8),'RGBA')
fr.save(f'/tmp/sw/sprint_new_{i}.png'); print(i,'scale',round(s,3),'off',round(ox,1),round(oy,1),bb(fr),o)
