# Find the design-3 blade in a frame by masked template matching of the master blade over rotations.
import numpy as np, cv2, sys, json, math
from PIL import Image
M=Image.open('art/greatsword/master-sword-hd.png').convert('RGBA')
GX,GY,TX=71,38,247
blade=np.asarray(M).astype(np.float32); blade[:, :GX+2, 3]=0  # blade only (hand covers the grip)
def rot(deg):
    h,w=blade.shape[:2]; P=max(w,h)*2+20
    canvas=np.zeros((P,P,4),np.float32); ox,oy=P//2-GX,P//2-GY; canvas[oy:oy+h,ox:ox+w]=blade
    R=cv2.getRotationMatrix2D((P/2,P/2),-deg,1.0)
    r=cv2.warpAffine(canvas,R,(P,P),flags=cv2.INTER_LINEAR)
    ys,xs=np.nonzero(r[...,3]>20); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    return r[y0:y1,x0:x1],(P/2-x0,P/2-y0)
CACHE={}
def match(frame, angles=None):
    F=np.asarray(frame.convert('RGBA')).astype(np.float32)
    g=cv2.cvtColor(F[...,:3],cv2.COLOR_RGB2GRAY)*(F[...,3]/255.)
    best=None
    for a in (angles if angles is not None else range(0,360,3)):
        if a not in CACHE: CACHE[a]=rot(a)
        t,(gx,gy)=CACHE[a]
        if t.shape[0]>=g.shape[0] or t.shape[1]>=g.shape[1]: continue
        tg=cv2.cvtColor(t[...,:3],cv2.COLOR_RGB2GRAY); m=(t[...,3]>128).astype(np.float32)
        r=cv2.matchTemplate(g,tg,cv2.TM_CCOEFF_NORMED,mask=m)
        r[~np.isfinite(r)]=0
        _,v,_,loc=cv2.minMaxLoc(r)
        if best is None or v>best[0]: best=(v,a,loc[0]+gx,loc[1]+gy)
    v,a,hx,hy=best
    # refine 1 degree
    for a2 in range(a-2,a+3):
        if a2 not in CACHE: CACHE[a2]=rot(a2)
        t,(gx,gy)=CACHE[a2]; tg=cv2.cvtColor(t[...,:3],cv2.COLOR_RGB2GRAY); m=(t[...,3]>128).astype(np.float32)
        r=cv2.matchTemplate(g,tg,cv2.TM_CCOEFF_NORMED,mask=m); r[~np.isfinite(r)]=0
        _,vv,_,loc=cv2.minMaxLoc(r)
        if vv>v: v,a,hx,hy=vv,a2,loc[0]+gx,loc[1]+gy
    L=TX-GX; tx=hx+L*math.cos(math.radians(a)); ty=hy+L*math.sin(math.radians(a))
    A=F[...,3]>128; mx=F[...,:3].max(-1); mn=F[...,:3].min(-1); sat=(mx-mn)/(mx+1)
    by,bx=np.nonzero(A&(sat>0.3)); c=(bx.mean(),by.mean())
    if math.hypot(tx-c[0],ty-c[1])<math.hypot(hx-c[0],hy-c[1]): hx,hy,tx,ty=tx,ty,hx,hy
    return v,[hx,hy,tx,ty]
if __name__=='__main__':
    for p in sys.argv[1:]: print(p, match(Image.open(p)))
