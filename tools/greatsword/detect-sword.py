# find old stand-in greatsword (guard, tip) in finished frames
import numpy as np, sys, json
from PIL import Image
from scipy import ndimage as nd
def detect(path):
    F=np.asarray(Image.open(path).convert('RGBA')).astype(float)
    rgb=F[...,:3]; mx=rgb.max(-1); mn=rgb.min(-1); sat=(mx-mn)/(mx+1)
    m=(F[...,3]>128)&(sat<0.22)&(mx>85)
    lab,n=nd.label(m)
    best=None
    for k in range(1,n+1):
        ys,xs=np.nonzero(lab==k)
        if len(xs)<150: continue
        P=np.stack([xs,ys],1).astype(float); c=P.mean(0); U,S,V=np.linalg.svd(P-c,full_matrices=False)
        el=S[0]/max(S[1],1e-3)
        sc=len(xs)*min(el,12)
        if el>3.5 and (best is None or sc>best[0]): best=(sc,P,c,V[0])
    if best is None: return None
    _,P,c,u=best; pr=(P-c)@u; lo,hi=np.percentile(pr,0.5),np.percentile(pr,99.5)
    R,G,B,A=[F[...,k] for k in range(4)]; gold=(R>130)&(G>85)&(B<110)&(R-B>60)&(A>128)
    gy,gx=np.nonzero(gold); Q=np.stack([gx,gy],1).astype(float)
    def goldnear(p): 
        d=np.linalg.norm(Q-p,axis=1); return (d<14).sum()
    e1=c+lo*u; e2=c+hi*u
    body=(F[...,3]>128)&(sat>0.3); by,bx=np.nonzero(body); bc=np.array([bx.mean(),by.mean()])
    if np.linalg.norm(e1-bc)<=np.linalg.norm(e2-bc): g,t,ud=e1,e2,u
    else: g,t,ud=e2,e1,-u
    H,W=F.shape[:2]; XY=np.stack(np.meshgrid(np.arange(W),np.arange(H)),-1).astype(float); v=np.array([-ud[1],ud[0]])
    best=(0,None)
    for s_ in np.arange(-20,120,1.0):
        q=g-s_*ud; r=XY-q; cnt=(gold&(np.abs(r@ud)<1.5)&(np.abs(r@v)<26)).sum()
        if cnt>best[0]: best=(cnt,q)
    g=best[1] if best[1] is not None else g
    t=g+176*ud
    return [round(g[0],1),round(g[1],1),round(t[0],1),round(t[1],1)]
if __name__=='__main__':
    out={p:detect(p) for p in sys.argv[1:]}
    print(json.dumps(out))
