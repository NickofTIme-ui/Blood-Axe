import numpy as np
from PIL import Image
from scipy import ndimage as nd
def blade_mask(fr):
    a=np.asarray(fr.convert('RGBA')).astype(np.float32)
    rgb=a[...,:3]; al=a[...,3]>120
    mx=rgb.max(-1); mn=rgb.min(-1); sat=(mx-mn)/(mx+1)
    m=al&(sat<0.22)&(mx>45)
    m=nd.binary_closing(m,iterations=2)
    lab,n=nd.label(m)
    best=None
    for i in range(1,n+1):
        ys,xs=np.nonzero(lab==i)
        if len(ys)<300: continue
        P=np.stack([xs,ys],1).astype(np.float32); c=P.mean(0); U,S,V=np.linalg.svd(P-c,full_matrices=False)
        elong=S[0]/(S[1]+1e-3); score=len(ys)*min(elong,8)
        if best is None or score>best[0]: best=(score,i,c,V[0],P)
    _,i,c,v,P=best
    t=(P-c)@v; p0=c+v*t.min(); p1=c+v*t.max()
    M=nd.binary_fill_holes(lab==i)
    return M,p0,p1
