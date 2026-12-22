# Oathkeeper's fire (Nick 15 Dec 2026: "enchanted in fire", "well implemented", a shimmer
# normally and a blaze for a second after magic). For every ulricOath sheet this finds the
# blade in each pose and bakes:
#  - <sheet>-fire.png: the molten glow of the knotwork + the hot rim, same frame grid,
#    drawn additively over the pose by view/BladeFire.js
#  - src/data/bladeFire.js: per pose [guardX, guardY, tipX, tipY, halfWidth] (sheet px)
#    where the painted flames and embers ride.
# Usage: python3 -I tools/greatsword/fire/bake-blade-fire.py [--check out.png] [--only swingV4,walk12] (the other sheets keep their lines)
import json, re, sys, os, math
import numpy as np
from PIL import Image
from scipy import ndimage as nd
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from blade import blade_mask
ROOT=os.path.abspath(os.path.join(HERE,'..','..','..'))
def sheets():
    out=[]
    for f,var in [('src/data/heroHdAssets.js','HERO_HD'),('src/data/rurikCombo.js','RURIK_COMBO_SHEETS'),('src/data/rurikIdle.js','RURIK_IDLE_SHEETS')]:
        t=open(os.path.join(ROOT,f)).read()
        m=re.search(r'export const '+var+r'\s*=\s*(.*?);\s*$',t,re.M|re.S); j=json.loads(m.group(1).split('\n')[0].rstrip(';'))
        out+= j['sheets'] if isinstance(j,dict) else j
    return [s for s in out if s['key']=='ulricOath' and s.get('baseFirst') is None]
RAMP=np.array([[0,0,0],[120,20,2],[220,70,10],[255,140,35],[255,205,110],[255,245,215]],np.float32)
RP=np.array([0,.2,.42,.62,.82,1.0])
def ramp(I):
    out=np.zeros(I.shape+(3,),np.float32)
    for c in range(3): out[...,c]=np.interp(np.clip(I,0,1),RP,RAMP[:,c])
    return out
def thin_part(al):
    # the old gold sword (and blades the colour test misses): the longest thin straight
    # part of the silhouette, what an opening with a disc wider than the blade takes away
    y,x=np.mgrid[-7:8,-7:8]; disc=(x*x+y*y)<=49
    body=nd.binary_opening(al,structure=disc)
    thin=al&~nd.binary_dilation(body,iterations=2)
    lab,n=nd.label(thin); best=None
    for i in range(1,n+1):
        ys,xs=np.nonzero(lab==i)
        if len(ys)<150: continue
        P=np.stack([xs,ys],1).astype(np.float32); c=P.mean(0); U,S,V=np.linalg.svd(P-c,full_matrices=False)
        sd=S/np.sqrt(len(ys)); length=4*sd[0]
        if sd[1]>4.5 or length<70: continue
        if best is None or length>best[0]: best=(length,i,c,V[0],P)
    if best is None: return None
    _,i,c,v,P=best; t=(P-c)@v
    return lab==i, c+v*t.min(), c+v*t.max()
def find(fr):
    a=np.asarray(fr).astype(np.float32); al=a[...,3]>100
    if al.sum()<500: return None
    r=None
    try:
        M,p0,p1=blade_mask(fr); L=float(np.linalg.norm(p1-p0))
        if M.sum()>=250 and L>=70: r=(M,p0,p1)
    except Exception: pass
    if r is None: r=thin_part(al)
    if r is None: return None
    M,p0,p1=r; L=float(np.linalg.norm(p1-p0))
    mx=a[...,:3].max(-1); mn=a[...,:3].min(-1); sat=(mx-mn)/(mx+1)
    H,W=al.shape; yy,xx=np.mgrid[0:H,0:W]
    cy,cx=[c.mean() for c in np.nonzero(al)]
    v=(p1-p0)/L; n=np.array([-v[1],v[0]])
    ys,xs=np.nonzero(M); dm=np.abs((xs-p0[0])*n[0]+(ys-p0[1])*n[1]); hw=float(np.percentile(dm,92)+1.5)
    if hw>L/4: return None     # not a blade (a blob)
    # guard end = the end nearer his hands (the body), tip the far one
    if np.hypot(p0[0]-cx,p0[1]-cy)>np.hypot(p1[0]-cx,p1[1]-cy): p0,p1=p1,p0; v=-v; n=-n
    t=(xx-p0[0])*v[0]+(yy-p0[1])*v[1]; d=np.abs((xx-p0[0])*n[0]+(yy-p0[1])*n[1])
    B=al&(d<=hw)&(t>=-2)&(t<=L+2)&((sat<0.45)|M)
    B=nd.binary_opening(B,iterations=1)|M
    lab,k=nd.label(B)
    if k>1: B=lab==(1+int(np.argmax(nd.sum(B,lab,range(1,k+1)))))
    return B,p0,p1,hw,t/L
def glow(fr,B,tt):
    # the hot blade, drawn OVER the pose (normal blend): the steel a touch darker and warmer,
    # the knotwork molten, the rim hot, and a faint halo round it (as the approved preview)
    a=np.asarray(fr).astype(np.float32); rgb=a[...,:3]; Bf=B.astype(np.float32)
    lum=rgb.mean(-1); hp=lum-nd.gaussian_filter(lum,2.2)
    inner=nd.binary_erosion(B,iterations=1)
    inl=np.clip((hp-6)/20,0,1)*inner
    edge=Bf-nd.binary_erosion(B,iterations=2).astype(np.float32)
    col=rgb*np.array([0.72,0.6,0.54])
    inl=np.clip(inl*1.25,0,1)
    col=col*(1-inl[...,None]*0.92)+ramp(np.clip(0.42+inl*0.45,0,1))*inl[...,None]*1.05
    col+=edge[...,None]*np.array([190,70,10])*0.45
    col+=Bf[...,None]*np.array([40,12,0])*np.clip(0.3+tt,0,1.2)[...,None]*0.5
    halo=np.clip(nd.gaussian_filter(Bf,3.5)*(1-Bf)*0.9,0,1)
    out=np.zeros(a.shape,np.float32)
    out[...,:3]=np.where(B[...,None],np.clip(col,0,255),np.array([255,120,30]))
    out[...,3]=np.where(B,255*(a[...,3]/255),halo*150)
    return out.astype(np.uint8)
def main():
    check='--check' in sys.argv
    data={}; thumbs=[]; only=sys.argv[sys.argv.index('--only')+1].split(',') if '--only' in sys.argv else None
    if only:
        had=json.loads(re.search(r'BLADE_FIRE=(.*);',open(os.path.join(ROOT,'src/data/bladeFire.js')).read())[1])
        data={s['name']:had.get(s['name']) for s in sheets()}
    for s in sheets():
        if only and s['name'] not in only: continue
        im=Image.open(os.path.join(ROOT,s['file'])).convert('RGBA')
        G=Image.new('RGBA',im.size,(0,0,0,0)); blades=[]
        for i in range(s['frames']):
            box=((i%s['cols'])*s['fw'],(i//s['cols'])*s['fh']); fr=im.crop((box[0],box[1],box[0]+s['fw'],box[1]+s['fh']))
            r=find(fr)
            if r is None: blades.append(None); continue
            B,p0,p1,hw,tt=r
            G.paste(Image.fromarray(glow(fr,B,tt)),box)
            blades.append([round(float(p0[0]),1),round(float(p0[1]),1),round(float(p1[0]),1),round(float(p1[1]),1),round(hw,1)])
            if check:
                c=Image.new('RGBA',fr.size,(30,26,26,255)); c.alpha_composite(fr)
                g=np.asarray(c).astype(np.float32); gl=np.asarray(G.crop((box[0],box[1],box[0]+s['fw'],box[1]+s['fh']))).astype(np.float32)
                g[...,:3]=g[...,:3]*(1-gl[...,3:4]/255)+gl[...,:3]*(gl[...,3:4]/255); c=Image.fromarray(np.clip(g,0,255).astype(np.uint8))
                from PIL import ImageDraw; d=ImageDraw.Draw(c); d.line([tuple(p0),tuple(p1)],fill=(0,255,0,255),width=2); d.ellipse([p1[0]-5,p1[1]-5,p1[0]+5,p1[1]+5],outline=(0,255,255,255),width=2)
                d.text((6,6),f"{s['name']} {i}",fill=(255,255,255,255))
                thumbs.append(c.convert('RGB').resize((s['fw']*240//s['fh'],240)))
        # a pose where the blade can't be found holds the nearest found pose's line (the
        # flames stay on instead of blinking out); its glow stays empty
        found=[k for k,b in enumerate(blades) if b and not b[-1:]==['held']]
        if found:
            for k in range(len(blades)):
                if blades[k] is None:
                    j=min(found,key=lambda j:min(abs(j-k),len(blades)-abs(j-k)))
                    blades[k]=blades[j][:5]+[1]
        out=s['file'].replace('.png','-fire.png'); G.save(os.path.join(ROOT,out),optimize=True)
        data[s['name']]={'glow':out,'blades':blades}
        print(s['name'],sum(b is not None for b in blades),'/',s['frames'],flush=True)
    js=('// Oathkeeper\'s fire, baked by tools/greatsword/fire/bake-blade-fire.py (do not edit by hand):\n'
        '// per sheet the additive glow sheet and per pose [guardX, guardY, tipX, tipY, halfWidth, held?]\n'
        '// in sheet px (held = 1: blade not found in that pose, the nearest pose\'s line). Drawn by view/BladeFire.js.\n'
        'export const BLADE_FIRE='+json.dumps(data,separators=(',',':'))+';\n')
    open(os.path.join(ROOT,'src/data/bladeFire.js'),'w').write(js)
    if check:
        cols=8; rows=math.ceil(len(thumbs)/cols); w=max(t.width for t in thumbs)
        S=Image.new('RGB',(cols*w,rows*240))
        for k,t in enumerate(thumbs): S.paste(t,((k%cols)*w,(k//cols)*240))
        S.save(sys.argv[sys.argv.index('--check')+1])
main()
