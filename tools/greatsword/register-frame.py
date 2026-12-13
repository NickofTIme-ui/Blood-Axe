# register ChatGPT air frame onto padded 760x700 original by body-mask IoU search, then colour match
import sys, numpy as np
from PIL import Image
name=sys.argv[1]; i=int(sys.argv[2]); src=sys.argv[3]
CW,CH,X0,Y0,SZ=[int(v) for v in sys.argv[4:9]] if len(sys.argv)>8 else (760,700,30,0,700)
ORIG=sys.argv[9] if len(sys.argv)>9 else f'/tmp/sw/{name}_orig_{i}.png'
orig=Image.open(ORIG).convert('RGBA')
g=Image.open(src).convert('RGB').resize((1260,1260),Image.LANCZOS)
a=np.array(g).astype(np.float32); d=255-a.min(2); al=np.clip((d-8)/28,0,1)
rgb=np.where(al[...,None]>0.05,(a-255*(1-al[...,None]))/np.maximum(al[...,None],0.05),a).clip(0,255)
small=Image.fromarray(np.dstack([rgb,al*255]).astype(np.uint8),'RGBA').resize((SZ,SZ),Image.LANCZOS)
raw=Image.new('RGBA',(CW,CH)); raw.alpha_composite(small,(X0,Y0))
def body(im):
    A=np.asarray(im).astype(float); rgb=A[...,:3]; mx=rgb.max(-1); mn=rgb.min(-1); sat=(mx-mn)/(mx+1)
    return (A[...,3]>128)&(sat>0.3)
O=body(orig); best=None
for s in np.arange(0.96,1.045,0.01):
    big=raw.resize((round(CW*s),round(CH*s)),Image.LANCZOS)
    for dx in range(-14,15,2):
      for dy in range(-14,15,2):
        cx=CW/2-CW/2*s+dx; cy=CH/2-CH/2*s+dy
        fr=Image.new('RGBA',(CW,CH)); fr.paste(big,(round(cx),round(cy)),big)
        B=body(fr); iou=(O&B).sum()/max(1,(O|B).sum())
        if best is None or iou>best[0]: best=(iou,s,dx,dy)
iou,s,dx,dy=best
# refine 1px
for ddx in (-1,0,1):
  for ddy in (-1,0,1):
    big=raw.resize((round(CW*s),round(CH*s)),Image.LANCZOS); cx=CW/2-CW/2*s+dx+ddx; cy=CH/2-CH/2*s+dy+ddy
    fr=Image.new('RGBA',(CW,CH)); fr.paste(big,(round(cx),round(cy)),big); B=body(fr); v=(O&B).sum()/max(1,(O|B).sum())
    if v>best[0]: best=(v,s,dx+ddx,dy+ddy)
iou,s,dx,dy=best
big=raw.resize((round(CW*s),round(CH*s)),Image.LANCZOS); fr=Image.new('RGBA',(CW,CH)); fr.paste(big,(round(CW/2-CW/2*s+dx),round(CH/2-CH/2*s+dy)),big)
A=np.array(fr).astype(np.float32); Oa=np.array(orig).astype(np.float32)
mA=body(fr); mO=O
_mx=A[...,:3].max(-1); _mn=A[...,:3].min(-1); _sat=(_mx-_mn)/(_mx+1); _w=np.clip((_sat-0.15)/0.15,0,1)
for c in range(3):
    ma,sa=A[...,c][mA].mean(),A[...,c][mA].std(); mo,so=Oa[...,c][mO].mean(),Oa[...,c][mO].std()
    T=(A[...,c]-ma)*(so/sa)*0.7+(A[...,c]-ma)*0.3+mo
    A[...,c]=np.where(A[...,3]>0,A[...,c]*(1-_w)+T*_w,A[...,c])
Image.fromarray(A.clip(0,255).astype(np.uint8),'RGBA').save(f'/tmp/sw/{name}_new_{i}.png'); print(i,'iou',round(iou,3),'s',round(s,3),dx,dy)
