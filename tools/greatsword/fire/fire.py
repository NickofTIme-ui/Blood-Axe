import numpy as np, json, math, sys
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0,'/tmp/fire'); from blade import blade_mask
rng=np.random.default_rng(7)
def fbm(n=256,oct=5):
    out=np.zeros((n,n),np.float32); amp=1; tot=0
    for o in range(oct):
        g=2**(o+2); r=rng.random((g,g)).astype(np.float32)
        up=nd.zoom(np.tile(r,(3,3)),n/g,order=3)[n:2*n,n:2*n]
        out+=amp*up; tot+=amp; amp*=0.5
    out/=tot; return (out-out.min())/(out.max()-out.min())
N1=fbm(); N2=fbm(); NW=fbm(oct=3)
def samp(T,x,y):
    x,y=np.broadcast_arrays(x,y); return nd.map_coordinates(T,[y%256,x%256],order=1,mode="wrap")
def full_blade(fr):
    M,p0,p1=blade_mask(fr)
    a=np.asarray(fr).astype(np.float32); al=a[...,3]>100
    mx=a[...,:3].max(-1); mn=a[...,:3].min(-1); sat=(mx-mn)/(mx+1)
    H,W=al.shape; yy,xx=np.mgrid[0:H,0:W]
    cy,cx=[c.mean() for c in np.nonzero(al)]
    if np.hypot(p0[0]-cx,p0[1]-cy)>np.hypot(p1[0]-cx,p1[1]-cy): p0,p1=p1,p0
    v=(p1-p0)/np.linalg.norm(p1-p0); n=np.array([-v[1],v[0]])
    t=(xx-p0[0])*v[0]+(yy-p0[1])*v[1]; d=np.abs((xx-p0[0])*n[0]+(yy-p0[1])*n[1])
    ys,xs=np.nonzero(M); dm=np.abs((xs-p0[0])*n[0]+(ys-p0[1])*n[1]); hw=np.percentile(dm,92)+1.5
    L=np.linalg.norm(p1-p0)
    B=al&(d<=hw)&(t>=-2)&(t<=L+2)&((sat<0.45)|M)
    B=nd.binary_opening(B,iterations=1)|M
    lab,k=nd.label(B); 
    if k>1:
        sizes=nd.sum(B,lab,range(1,k+1)); B=lab==(1+int(np.argmax(sizes)))
    return B,p0,p1,t/L
RAMP=np.array([[0,0,0],[90,8,2],[190,40,6],[245,110,20],[255,180,60],[255,235,170],[255,255,235]],np.float32)
RP=np.array([0,.15,.35,.55,.72,.88,1.0])
def ramp(I):
    I=np.clip(I,0,1); out=np.zeros(I.shape+(3,),np.float32)
    for c in range(3): out[...,c]=np.interp(I,RP,RAMP[:,c])
    return out
def render(fr,time,wind,power=1.0,seed_off=0,bg=(34,30,30)):
    p=power
    a=np.asarray(fr.convert('RGBA')).astype(np.float32); H,W=a.shape[:2]
    B,p0,p1,tt=full_blade(fr); Bf=B.astype(np.float32)
    rgb=a[...,:3].copy(); al=a[...,3:4]/255.
    # molten inlay: bright highpass inside blade
    lum=rgb.mean(-1); hp=lum-nd.gaussian_filter(lum,2.2)
    inner=nd.binary_erosion(B,iterations=1)
    inl=np.clip((hp-7)/20,0,1)*inner
    pulse=0.78+0.22*math.sin(time*5.1)+0.08*math.sin(time*13.7)
    flow=samp(N2,np.arange(W)[None,:]*2.0-time*40,np.arange(H)[:,None]*2.0+time*10)  # heat flowing in the runes
    sheen_ph=(time*0.55)%1.6-0.3
    sheen=np.exp(-((tt-sheen_ph)/0.07)**2)*B
    inl=inl*(0.6+0.7*flow)*pulse*(0.62+0.38*p)+inl*sheen*0.9
    edge=Bf-nd.binary_erosion(B,iterations=2)
    # steel heated: darken + warm, edges glow
    rgb=np.where(B[...,None], rgb*np.array([0.97,0.9,0.86]) , rgb)
    rgb+=ramp(np.clip(inl*0.95,0,1))[...]*np.clip(inl,0,1)[...,None]*0.95
    rgb+=edge[...,None]*np.array([150,55,10])*(0.1+0.14*p)*pulse+edge[...,None]*np.array([255,200,120])*sheen[...,None]*0.35
    # flame field: smear the blade upward along wind with decay
    src=nd.gaussian_filter(Bf,1.2)
    # more fire along upper edge & toward tip, less at guard
    src=src*np.clip(0.35+0.9*tt,0,1.2)
    dx,dy=wind; Lh=12.0+46.0*p
    S=np.full(src.shape,999.0,np.float32)
    for st in range(0,int(Lh*1.6)+4):
        sh=nd.shift(src,(dy*st,dx*st),order=1,mode='constant')
        S=np.where((sh>0.35)&(S>998),st,S)
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    # rotate coords so noise is stretched along the wind (tall tongues)
    u=xx*(-dy)+yy*dx; w=xx*dx+yy*dy
    wx=(samp(NW,u*0.8,w*0.5+time*40)-0.5)*16
    n1=samp(N1,(u+wx)*2.4,w*0.75+time*120)
    n2=samp(N2,(u-wx)*4.5+50,w*1.4+time*190)
    N=0.6*n1+0.4*n2
    N=np.clip((N-N.mean())/(N.std()+1e-4)*0.22+0.5,0,1)
    tipw=np.clip(0.7+0.35*nd.gaussian_filter(np.where(B,tt,0),6)/np.maximum(nd.gaussian_filter(Bf,6),1e-3),0.5,1.0)
    S=np.where(S>998,Lh*3,S).astype(np.float32)
    S=nd.gaussian_filter(S,1.0)
    I=(N*(1.5+0.6*(1-p))-0.1-0.45*(1-p))*tipw - S/Lh
    # sway: push the field sideways (across the wind) by noise, more the higher it goes -> no straight edges
    sway=(samp(NW,u*0.35+77,w*0.35+time*55)-0.5)*2.0*np.clip(S,0,Lh)*0.55+(n2-0.5)*4.0
    I=nd.map_coordinates(I,[yy+dx*sway,xx-dy*sway],order=1,mode='nearest')
    I=nd.gaussian_filter(I,0.7)
    I=np.clip(I*1.45,0,1)*(0.5+0.5*p)
    I=np.where(B,I*0.35,I)
    core=np.clip(I*1.25,0,1)
    fcol=ramp(core)
    fa=np.clip(I*1.6,0,1)[...,None]
    # occlusion: fire behind body except on blade
    body=(al[...,0]>0.5)&~B
    fa_front=np.where(body[...,None],fa*0.45,fa)
    # warm light on Rurik near blade
    dist=nd.distance_transform_edt(~B)
    light=np.exp(-dist/(22+16*p))*(0.75+0.25*pulse)*(0.35+0.65*p)
    rgb=rgb*(1+light[...,None]*np.array([0.32,0.12,0.0]))+light[...,None]*np.array([14,4,0])*al
    # composite onto bg
    base=np.ones((H,W,3),np.float32)*np.array(bg,np.float32)
    bgl=nd.gaussian_filter(Bf*(0.25+0.25*p)+I*0.4,16)*1.3; base+=bgl[...,None]*np.array([120,45,8])
    out=base*(1-al)+rgb*al
    out=out*(1-fa_front)+fcol*fa_front
    # glow (additive)
    G=nd.gaussian_filter(I*0.6+inl*0.35+edge*0.25,4)
    out+=G[...,None]*np.array([200,85,15])*0.5
    # embers
    r=np.random.default_rng(seed_off)
    ys,xs=np.nonzero(B)
    er=np.random.default_rng(99)
    E=int(14+46*p); idx=er.integers(0,len(xs),E); ph=er.random(E); spd=er.uniform(40,90,E)*(0.5+0.5*p); dr=er.uniform(-1,1,E)
    for k in range(E):
        life=(time*0.9+ph[k])%1.0
        x=xs[idx[k]]+dx*spd[k]*life*1.3+dr[k]*14*math.sin(life*6+k)+ -0*life
        y=ys[idx[k]]+dy*spd[k]*life*1.3
        if 0<=x<W-2 and 0<=y<H-2 and life<0.95:
            b=(1-life)**1.3; xi,yi=int(x),int(y)
            out[yi:yi+2,xi:xi+2]+=np.array([255,170,60])*b
            out[max(0,yi-1):yi+3,max(0,xi-1):xi+3]+=np.array([90,30,5])*b*0.5
    return np.clip(out,0,255).astype(np.uint8)
