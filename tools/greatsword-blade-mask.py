import numpy as np
from PIL import Image
from scipy import ndimage as nd
H={0:(234,237),1:(237,236),2:(233,236),3:(232,234),4:(235,234),5:(235,236),6:(232,238),7:(227,238),8:(243,235),9:(234,232),10:(221,232),11:(240,235)}
d=np.array([22,-29.]); d/=np.linalg.norm(d); p=np.array([-d[1],d[0]])
def blade_mask(F,i):
    hx,hy=H[i]; g=np.array([hx+22,hy+96.])+18*d   # a bit above the guard
    yy,xx=np.mgrid[0:480,0:416]; rel=np.stack([xx-g[0],yy-g[1]],-1)
    al=rel@d; pe=rel@p
    zone=(al>4)&(al<200)&(np.abs(pe)<20)&(F[...,3]>128)
    rgb=F[...,:3]; mx=rgb.max(-1); mn=rgb.min(-1); sat=(mx-mn)/(mx+1)
    grey=zone&(sat<0.35)
    lab,n=nd.label(grey); 
    if n==0: return zone&False, zone
    sizes=nd.sum(grey,lab,range(1,n+1)); k=np.argmax(sizes)+1
    m=lab==k; m=nd.binary_closing(m,iterations=3)&zone
    m=nd.binary_fill_holes(m)
    return m, zone
fr={i:np.asarray(Image.open(f'walk_new_{i}.png').convert('RGBA'),float) for i in range(12)}
REF=0
mr,_=blade_mask(fr[REF],REF); ref=fr[REF][mr][:,:3]; rl=np.sort(ref.mean(1)); tint=ref.mean(0)/ref.mean()
for i in range(12):
    F=fr[i].copy(); m,_=blade_mask(F,i)
    rgb=F[...,:3]; lum=rgb.mean(-1)
    # speckle fix: saturated pixels inside blade -> median of grey neighbours
    mx=rgb.max(-1); mn=rgb.min(-1); sat=(mx-mn)/(mx+1)
    bad=m&(sat>0.3)
    l2=lum.copy(); l2[bad]=np.nan
    med=nd.generic_filter(np.where(np.isnan(l2),-1,l2),lambda v: np.median(v[v>=0]) if (v>=0).any() else 0,size=5)
    lum=np.where(bad,med,lum)
    # histogram match lum inside mask
    v=lum[m]; order=np.argsort(np.argsort(v)); q=order/(len(v)-1 if len(v)>1 else 1)
    newl=np.interp(q,np.linspace(0,1,len(rl)),rl)
    out=F.copy(); out[...,:3][m]=np.clip(newl[:,None]*tint[None,:],0,255)
    Image.fromarray(out.astype(np.uint8),'RGBA').save(f'walk_bn_{i}.png')
    print(i,m.sum(),bad.sum())
