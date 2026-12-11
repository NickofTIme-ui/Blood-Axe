# Hand-built greatsword: exact geometry, lit cross-sections, brushed steel. Side view, point right.
import numpy as np
from PIL import Image, ImageFilter
S=4                      # supersample
L=1700; H=420            # canvas (final-res units)
W,Hh=L*S,H*S
yy,xx=np.mgrid[0:Hh,0:W].astype(np.float32)/S
cy=H/2
rgba=np.zeros((Hh,W,4),np.float32)
rng=np.random.default_rng(7)
def put(mask,col,a=1.0):
    m=mask[...,None]*a
    rgba[...,:3]=rgba[...,:3]*(1-m)+col*m
    rgba[...,3]=np.maximum(rgba[...,3],mask*a)
def lerp(a,b,t): return a+(b-a)*np.clip(t,0,1)[...,None]
# ---- layout (x along the sword)
px0=40          # pommel start
pom_r=30
grip0,grip1=px0+50,px0+330
guard_x=grip1; guard_w=34
bl0=guard_x+guard_w   # blade start
ric1=bl0+150          # ricasso end (flukes)
tipstart=bl0+1120; tip=bl0+1270
bw=74   # blade half-width
rw=56   # ricasso half-width
# blade half-width profile
x=xx
hw=np.where(x<ric1, rw, bw)
taper=np.clip((x-(bl0+450))/(tipstart-(bl0+450)),0,1)
hw=np.where(x>=ric1, bw-10*taper, hw)
tipt=np.clip((x-tipstart)/(tip-tipstart),0,1)
hw=np.where(x>=tipstart,(bw-10)*(1-tipt)**0.9,hw)
blade=(x>=bl0)&(x<=tip)&(np.abs(yy-cy)<=hw)
# soft AA edge
d=hw-np.abs(yy-cy)
aa=np.clip(d*S*0.5+0.5,0,1)*((x>=bl0)&(x<=tip))
v=(yy-cy)/np.maximum(hw,1e-3)    # -1 top edge .. 1 bottom edge
steel_hi=np.array([196,202,208.]); steel_mid=np.array([128,134,142.]); steel_lo=np.array([58,62,70.])
# lit cross-section: upper flat lit, lower flat in shade, bright edge bevels
base=np.where(v[...,None]<0, lerp(steel_mid,steel_hi,(-v)*0.6+0.25), lerp(steel_mid,steel_lo,v*0.9+0.1))
bev=np.abs(v)>0.82
base=np.where((bev&(v<0))[...,None], steel_hi*1.08, base)
base=np.where((bev&(v>0))[...,None], np.array([150,156,164.]), base)
# fuller from ricasso end to 55% of blade
fx=(x>ric1+20)&(x<bl0+880); fend=np.clip((bl0+880-x)/40,0,1)
fw=17*np.minimum(1,fend)
fm=fx&(np.abs(yy-cy)<fw)
fv=(yy-cy)/np.maximum(fw,1e-3)
fcol=lerp(np.array([70,74,82.]),np.array([170,176,184.]),(fv+1)/2)
base=np.where(fm[...,None],fcol,base)
# ricasso darker (unsharpened, blackened)
ric=(x>=bl0)&(x<ric1)
base=np.where(ric[...,None],base*0.72,base)
# brushed steel: streaks along the length
streak=rng.normal(0,1,(Hh,1)).astype(np.float32)
streak=np.repeat(streak,W,1)
nz=rng.normal(0,1,(Hh//S+1,W//(S*24)+2)).astype(np.float32)
nzi=np.array(Image.fromarray(nz).resize((W,Hh),Image.BICUBIC))
base=base*(1+0.035*streak[...,None]+0.05*nzi[...,None])
# a few honest edge nicks (small notches) on the bottom edge
nick=np.zeros_like(aa)
for nxp,depth in [(bl0+380,2.5),(bl0+610,3.2),(bl0+640,1.8),(bl0+930,2.6)]:
    nick+=((np.abs(x-nxp)<depth*1.2)&(yy-cy>hw-depth))
aa=aa*(nick==0)
put(aa,base)
# flukes at ricasso end
for s in (-1,1):
    fl=(np.abs(x-(ric1-4))<7)&((yy-cy)*s>rw-1)&((yy-cy)*s<bw+18-(np.abs(x-(ric1-4)))*1.5)
    put(fl.astype(np.float32),np.array([150,152,158.]))
# ---- guard: straight quillons flaring at the ends + quillon block
gold_hi=np.array([238,196,110.]); gold_mid=np.array([186,132,56.]); gold_lo=np.array([92,58,22.])
gx=guard_x+guard_w/2
qlen=175
gy=np.abs(yy-cy)
qhw=np.where(gy<qlen, 12+6*np.clip((gy-qlen+30)/30,0,1), 0)
quil=(np.abs(x-gx)<=qhw)&(gy<qlen)
qv=(x-gx)/np.maximum(qhw,1e-3)
qcol=lerp(gold_mid,gold_hi,(-qv*0.5+0.5))*np.where(qv[...,None]>0.5,0.7,1.0)
put(quil.astype(np.float32),qcol)
# quillon-end knobs
for s in (-1,1):
    kn=((x-gx)**2+(yy-(cy+s*(qlen+4)))**2)<15**2
    t=((x-gx)-(yy-(cy+s*(qlen+4))))/21
    put(kn.astype(np.float32),lerp(gold_hi,gold_lo,t*0.5+0.5))
blk=(np.abs(x-gx)<=guard_w/2+4)&(gy<64)
put(blk.astype(np.float32),lerp(gold_hi,gold_lo,(x-gx)/(guard_w)+0.5))
# sun boss
sr=np.hypot(x-gx,yy-cy); ang=np.arctan2(yy-cy,x-gx)
rays=sr<(24+7*(np.cos(ang*12)>0.3))
put(rays.astype(np.float32),gold_lo*1.1)
put((sr<19).astype(np.float32),lerp(gold_hi,gold_mid,(sr/19)+(x-gx)/24))
# ---- grip: crimson leather with diagonal wraps + gold ferrules
gr=(x>=grip0)&(x<grip1)&(gy<17-3*np.abs(((x-grip0)/(grip1-grip0))-0.5))
wrap=np.sin((x+ (yy-cy)*0.9)/7.0)
red=lerp(np.array([118,22,26.]),np.array([62,10,14.]),(yy-cy)/30+0.4)
red=red*(1+0.18*wrap[...,None])
put(gr.astype(np.float32),red)
for fxp in (grip0,grip1-8):
    fe=(np.abs(x-fxp-4)<5)&(gy<18)
    put(fe.astype(np.float32),lerp(gold_hi,gold_lo,(yy-cy)/36+0.5))
# ---- pommel: faceted pear
pcx=px0+34
pm=(((x-pcx)/38)**2+((yy-cy)/33)**2)<1
pt=((x-pcx)*0.4-(yy-cy))/30
put(pm.astype(np.float32),lerp(gold_hi,gold_lo,pt*0.6+0.5))
put(((x>px0+50)&(x<grip0)&(gy<9)).astype(np.float32),gold_mid)
put(((((x-pcx-6)/7)**2+((yy-cy+8)/5)**2)<1).astype(np.float32),np.array([255,236,180.]),0.8)
# thin dark outline (like the sprite art)
a=rgba[...,3]
im=Image.fromarray(np.clip(rgba,0,255).astype(np.uint8),'RGBA')
alpha=Image.fromarray((a*255).astype(np.uint8))
dil=alpha.filter(ImageFilter.MaxFilter(2*S+1))
out=Image.new('RGBA',im.size,(34,20,14,0)); out.putalpha(dil)
out.alpha_composite(Image.fromarray(np.dstack([rgba[...,:3].clip(0,255),a*255]).astype(np.uint8),'RGBA'))
big=out.resize((L,H),Image.LANCZOS)
big.save('/tmp/sw/sword_hand.png')
print(big.size)
