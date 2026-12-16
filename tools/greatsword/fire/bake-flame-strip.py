# The painted flame tongue that rides Oathkeeper (view/BladeFire.js): one looping tongue,
# 24 frames of 96x192 (base at the bottom centre), plus an ember and a soft light.
# Same fire as the preview Nick approved (tools/greatsword/fire/fire.py).
import numpy as np, math, os
from PIL import Image
from scipy import ndimage as nd
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','..'))
rng=np.random.default_rng(11)
def fbm(n=256,oct=5):
    # periodic (tiles seamlessly): white noise shaped to 1/f in the frequency domain
    w=rng.standard_normal((n,n)); F=np.fft.fft2(w)
    fy=np.fft.fftfreq(n)[:,None]; fx=np.fft.fftfreq(n)[None,:]; f=np.hypot(fx,fy); f[0,0]=1
    lo=1/n*4; amp=1/np.maximum(f,lo)**1.6; amp*=np.exp(-(f*n/2**(oct+1))**2)
    out=np.real(np.fft.ifft2(F*amp)).astype(np.float32)
    return (out-out.min())/(out.max()-out.min())
N1=fbm(); N2=fbm(); NW=fbm(oct=3)
def samp(T,x,y):
    x,y=np.broadcast_arrays(x,y); return nd.map_coordinates(T,[y%256,x%256],order=1,mode='wrap')
RAMP=np.array([[0,0,0],[90,8,2],[190,40,6],[245,110,20],[255,180,60],[255,235,170],[255,255,235]],np.float32)
RP=np.array([0,.15,.35,.55,.72,.88,1.0])
def ramp(I):
    out=np.zeros(I.shape+(3,),np.float32)
    for c in range(3): out[...,c]=np.interp(np.clip(I,0,1),RP,RAMP[:,c])
    return out
W,H=96,192; T=1.0; NF=24
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
S=np.clip((H-10)-yy,0,None)                      # height above the base
lat=np.abs(xx-W/2)
def field(t):
    wx=(samp(NW,xx*0.8,yy*0.5+t*40)-0.5)*16
    n1=samp(N1,(xx+wx)*2.4,yy*0.75+t*120)
    n2=samp(N2,(xx-wx)*4.5+50,yy*1.4+t*190)
    N=0.6*n1+0.4*n2; N=np.clip((N-0.5)/0.12*0.22+0.5,0,1)
    sway=(samp(NW,xx*0.35+77,yy*0.25+t*70)-0.5)*2.0*np.clip(S,0,150)*0.35+(n2-0.5)*5
    L=140.0
    dx=xx-W/2+sway
    wid=(22*np.clip(1-S/L,0,1)**0.6+3)*(0.75+0.5*samp(N2,xx*0.5+30,yy*0.6+t*150))
    shape=np.exp(-(dx/wid)**2*1.6)
    I=(N*1.6-0.15)*shape - S/L*0.9
    I=nd.gaussian_filter(I,0.6)
    return np.clip(I*1.6,0,1)
frames=[]
for k in range(NF):
    t=k*T/NF; a=k/NF
    I=(1-a)*field(t)+a*field(t-T)
    I*=np.clip((H-4-yy)/14,0,1)**1.5                  # soft base
    col=ramp(np.clip(I*1.25,0,1)); al=np.clip(I*1.6,0,1)
    f=np.zeros((H,W,4),np.uint8); f[...,:3]=col.astype(np.uint8); f[...,3]=(al*255).astype(np.uint8)
    frames.append(Image.fromarray(f))
strip=Image.new('RGBA',(W*NF,H))
for k,f in enumerate(frames): strip.paste(f,(k*W,0))
strip.save(os.path.join(ROOT,'assets/fx/blade-flame-strip.png'),optimize=True)
# ember (hot core, soft rim) and the warm light the blade throws
r=np.hypot(*np.mgrid[-8:8,-8:8]+0.5)
e=np.zeros((16,16,4),np.uint8); e[...,0]=255; e[...,1]=(200*np.clip(1-r/5,0,1)+120).clip(0,255); e[...,2]=(140*np.clip(1-r/3,0,1)+40).clip(0,255); e[...,3]=(255*np.clip(1-r/7.5,0,1)**1.6).astype(np.uint8)
Image.fromarray(e).save(os.path.join(ROOT,'assets/fx/blade-ember.png'))
r=np.hypot(*np.mgrid[-64:64,-64:64]+0.5)/64
g=np.zeros((128,128,4),np.uint8); g[...,0]=255; g[...,1]=120; g[...,2]=30; g[...,3]=(255*np.clip(1-r,0,1)**2.2).astype(np.uint8)
Image.fromarray(g).save(os.path.join(ROOT,'assets/fx/blade-light.png'))
# a look at it
v=Image.new('RGBA',(W*8,H),(30,26,26,255))
for k in range(8): v.alpha_composite(frames[k*3],(k*W,0))
v.convert('RGB').save('/tmp/fire/strip_view.png')
