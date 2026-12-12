import numpy as np, importlib.util, math
from PIL import Image
from scipy import ndimage as nd
spec=importlib.util.spec_from_file_location('pg','/home/user/Blood-Axe/tools/place-greatsword.py'); pg=importlib.util.module_from_spec(spec); spec.loader.exec_module(pg)
m0=Image.open(pg.MASTER).convert('RGBA'); bm=m0.copy(); bm.paste((0,0,0,0),(0,0,pg.BLADE_X0,m0.height)); pg._master=lambda part: bm
G={0:(191,362),1:(186,360),2:(189,366),3:(189,361),4:(185,355),5:(182,356),6:(186,362),7:(187,359)}
d=np.array([-0.93,0.37]); d/=np.linalg.norm(d); p=np.array([-d[1],d[0]])
XY=np.stack(np.meshgrid(np.arange(416),np.arange(480)),-1).astype(float)
import sys
for i in [int(a) for a in sys.argv[1:]]:
    F=np.asarray(Image.open(f'sprint_new_{i}.png').convert('RGBA'),float)
    g=np.array(G[i],float)+18*d; rel=XY-g; al=rel@d; pe=rel@p
    zone=(al>4)&(al<200)&(np.abs(pe)<22)&(F[...,3]>128)
    rgb=F[...,:3]; mx=rgb.max(-1); mn=rgb.min(-1); sat=(mx-mn)/(mx+1)
    grey=zone&(sat<0.35); lab,n=nd.label(grey); sizes=nd.sum(grey,lab,range(1,n+1)); m=lab==(np.argmax(sizes)+1)
    m=nd.binary_fill_holes(nd.binary_closing(m,iterations=3)&zone)
    ys,xs=np.nonzero(m); P=np.stack([xs,ys],1).astype(float); c=P.mean(0)
    u=np.linalg.svd(P-c)[2][0]; u=u if u@d>0 else -u; v=np.array([-u[1],u[0]])
    lo=np.percentile((P-c)@u,0.5); start=c+lo*u
    R,Gc,B,A=[F[...,k] for k in range(4)]; gold=(R>140)&(Gc>95)&(B<100)&(R-B>70)&(A>128)
    gp=None
    for s_ in np.arange(-10,45,0.5):
        q=start-s_*u; r2=XY-q
        if (gold&(np.abs(r2@u)<1.5)&(np.abs(r2@v)<20)).sum()>=14: gp=q+1.5*u; break
    if gp is None: gp=start-5*u; print(i,'no guard')
    bstart=gp+1.5*u; gA=bstart-(pg.BLADE_X0-pg.GUARD[0])*u; t=gA+(pg.TIP[0]-pg.GUARD[0])*u
    r3=XY-bstart; er=((r3@u)>0)&((r3@u)<220)&(np.abs(r3@v)<22)
    F2=F.copy(); F2[er,3]=0
    out=np.asarray(pg.place(Image.fromarray(F2.astype(np.uint8),'RGBA'),tuple(gA),tuple(t),'blade'),float).copy()
    out[out[...,3]<40]=0
    lab,n=nd.label(out[...,3]>0); sz=nd.sum(np.ones_like(lab),lab,range(1,n+1))
    for k in range(n):
        if sz[k]<25: out[lab==k+1]=0
    Image.fromarray(out.astype(np.uint8),'RGBA').save(f'sprint_bs_{i}.png'); print(i,'ang',round(math.degrees(math.atan2(u[1],u[0])),1),'gap',round(float((start-gp)@u),1))
