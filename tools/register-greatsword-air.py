# register ChatGPT air frame onto padded 696x600 original by body-mask IoU search, then colour match
import sys, numpy as np
from PIL import Image
i=int(sys.argv[1]); src=sys.argv[2]
orig=Image.open(f'/tmp/sw/air_orig_{i}.png').convert('RGBA')
g=Image.open(src).convert('RGB').resize((1250,1250),Image.LANCZOS)
a=np.array(g).astype(np.float32); d=255-a.min(2); al=np.clip((d-8)/28,0,1)
rgb=np.where(al[...,None]>0.05,(a-255*(1-al[...,None]))/np.maximum(al[...,None],0.05),a).clip(0,255)
small=Image.fromarray(np.dstack([rgb,al*255]).astype(np.uint8),'RGBA').resize((500,500),Image.LANCZOS)
raw=Image.new('RGBA',(696,600)); raw.alpha_composite(small,(98,100))
def body(im):
    A=np.asarray(im).astype(float); rgb=A[...,:3]; mx=rgb.max(-1); mn=rgb.min(-1); sat=(mx-mn)/(mx+1)
    return (A[...,3]>128)&(sat>0.3)
O=body(orig); best=None
for s in np.arange(0.96,1.045,0.01):
    big=raw.resize((round(696*s),round(600*s)),Image.LANCZOS)
    for dx in range(-14,15,2):
      for dy in range(-14,15,2):
        cx=348-348*s+dx; cy=300-300*s+dy
        fr=Image.new('RGBA',(696,600)); fr.paste(big,(round(cx),round(cy)),big)
        B=body(fr); iou=(O&B).sum()/max(1,(O|B).sum())
        if best is None or iou>best[0]: best=(iou,s,dx,dy)
iou,s,dx,dy=best
# refine 1px
for ddx in (-1,0,1):
  for ddy in (-1,0,1):
    big=raw.resize((round(696*s),round(600*s)),Image.LANCZOS); cx=348-348*s+dx+ddx; cy=300-300*s+dy+ddy
    fr=Image.new('RGBA',(696,600)); fr.paste(big,(round(cx),round(cy)),big); B=body(fr); v=(O&B).sum()/max(1,(O|B).sum())
    if v>best[0]: best=(v,s,dx+ddx,dy+ddy)
iou,s,dx,dy=best
big=raw.resize((round(696*s),round(600*s)),Image.LANCZOS); fr=Image.new('RGBA',(696,600)); fr.paste(big,(round(348-348*s+dx),round(300-300*s+dy)),big)
A=np.array(fr).astype(np.float32); Oa=np.array(orig).astype(np.float32)
mA=body(fr); mO=O
for c in range(3):
    ma,sa=A[...,c][mA].mean(),A[...,c][mA].std(); mo,so=Oa[...,c][mO].mean(),Oa[...,c][mO].std()
    A[...,c]=np.where(A[...,3]>0,(A[...,c]-ma)*(so/sa)*0.7+(A[...,c]-ma)*0.3+mo,A[...,c])
Image.fromarray(A.clip(0,255).astype(np.uint8),'RGBA').save(f'/tmp/sw/air_new_{i}.png'); print(i,'iou',round(iou,3),'s',round(s,3),dx,dy)
