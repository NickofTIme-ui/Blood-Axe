import numpy as np, importlib.util, math, sys
from PIL import Image
from scipy import ndimage as nd
exec(open('blade_norm.py').read().split('fr={i')[0])
spec=importlib.util.spec_from_file_location('pg','/home/user/Blood-Axe/tools/place-greatsword.py'); pg=importlib.util.module_from_spec(spec); spec.loader.exec_module(pg)
m0=Image.open(pg.MASTER).convert('RGBA'); bm=m0.copy(); bm.paste((0,0,0,0),(0,0,pg.BLADE_X0,m0.height))
pg._master=lambda part: bm
XY=np.stack(np.meshgrid(np.arange(416),np.arange(480)),-1).astype(float)
for i in range(12):
    F=np.asarray(Image.open(f'walk_new_{i}.png').convert('RGBA'),float)
    m,zone=blade_mask(F,i)
    ys,xs=np.nonzero(m); P=np.stack([xs,ys],1).astype(float); c=P.mean(0)
    u=np.linalg.svd(P-c)[2][0]; u=u if u@d>0 else -u; v=np.array([-u[1],u[0]])
    lo=np.percentile((P-c)@u,0.5); start=c+lo*u
    R,G,B,A=[F[...,k] for k in range(4)]; gold=(R>140)&(G>95)&(B<100)&(R-B>70)&(A>128)
    gp=None
    for s_ in np.arange(-10,45,0.5):
        q=start-s_*u; rel=XY-q; al=rel@u; pe=rel@v
        cnt=(gold&(np.abs(al)<1.5)&(np.abs(pe)<20)).sum()
        if cnt>=14: gp=q+1.5*u; break
    if gp is None: gp=start-5*u; print(i,'no guard found')
    bstart=gp+1.5*u
    g=bstart-(pg.BLADE_X0-pg.GUARD[0])*u; t=g+(pg.TIP[0]-pg.GUARD[0])*u
    rel=XY-bstart; al=rel@u; pe=rel@v
    er=(al>0)&(al<220)&(np.abs(pe)<22)
    F2=F.copy(); F2[er,3]=0
    out=np.asarray(pg.place(Image.fromarray(F2.astype(np.uint8),'RGBA'),tuple(g),tuple(t),'blade'),float).copy()
    out[(out[...,3]<40)]=0
    # drop specks: small alpha components touching the erase zone
    lab,n=nd.label(out[...,3]>0); sz=nd.sum(np.ones_like(lab),lab,range(1,n+1))
    for k in range(n):
        if sz[k]<25: out[lab==k+1]=0
    Image.fromarray(out.astype(np.uint8),'RGBA').save(f'walk_bs_{i}.png'); print(i,'guard gap',round(float((start-gp)@u),1))
