# Build 760x700 heavy-move sheets from s3-out frames; sharpen up to old 416x480 frame detail; detect sword landmarks.
import numpy as np, os, sys, json, subprocess
from PIL import Image, ImageFilter
exec(open('/tmp/sw/measure.py').read().split('idle=Image')[0])
moves={'cleave':6,'launcher':5,'thrust':6,'leapsmash':6}
FW,FH,OX,OY=760,700,172,100
# old cleave/launcher art was drawn ~25% bigger than idle/walk: shrink about the feet so he never jumps in size
SCALE={'cleave':0.80,'launcher':0.80}
def rescale(im,k):
    if k==1: return im
    w,h=im.size; r=im.resize((round(w*k),round(h*k)),Image.LANCZOS); o=Image.new('RGBA',(w,h),(0,0,0,0))
    o.alpha_composite(r,(round(380-380*k),round(560-560*k))); return o
p='src/data/heroHdAssets.js'; lines=open(p).read().split('\n'); pre='export const HERO_HD='
li=[k for k,l in enumerate(lines) if l.startswith(pre)][0]; d=json.loads(lines[li][len(pre):].rstrip().rstrip(';'))
for mv,fr in moves.items():
    if mv not in sys.argv[1:]: continue
    fs=[f'art/greatsword/s3-out/{mv}-{i:02d}.png' for i in range(fr)]
    if not all(os.path.exists(f) for f in fs): print('missing',mv); continue
    old=Image.open(f'assets/sprites/heroes-hd/rurik-ulricOath-{mv}.png').convert('RGBA')
    out=Image.new('RGBA',(FW*fr,FH),(0,0,0,0)); swords=[]
    for i,f in enumerate(fs):
        o=old.crop((i*416,0,i*416+416,480)); t=stats(o)
        im=rescale(Image.open(f).convert('RGBA'),SCALE.get(mv,1)); best=im
        for q in range(10,90,10):
            if stats(best)[2]>=t[2]*0.99: break
            a=im.split()[3]; best=im.filter(ImageFilter.UnsharpMask(radius=1,percent=q,threshold=2)); best.putalpha(a)
        s=stats(best); print(mv,i,'h',t[0],'->',s[0],'sharp',round(t[2],1),'->',round(s[2],1))
        out.alpha_composite(best,(i*FW,0))
        r=json.loads(subprocess.check_output(['python3','-I','tools/greatsword/detect-sword.py',f]))[f]
        k=SCALE.get(mv,1)
        if r: r=[380+(r[0]-380)*k,560+(r[1]-560)*k,380+(r[2]-380)*k,560+(r[3]-560)*k]
        swords.append({'hilt':{'x':round(r[0]),'y':round(r[1])},'tip':{'x':round(r[2]),'y':round(r[3])}} if r else None)
    name=f'rurik-ulricOath-{mv}-gs'
    out.save(f'assets/sprites/heroes-hd/{name}.png',optimize=True)
    for sh in d['sheets']:
        if sh['id']==f'rurik-ulricOath-{mv}':
            sh.update(file=f'assets/sprites/heroes-hd/{name}.png',fw=FW,fh=FH,cols=fr,frames=fr,originX=0.5,originY=0.8,swords=swords)
lines[li]=pre+json.dumps(d,separators=(',',':'))+';'
open(p,'w').write('\n'.join(lines))
