import numpy as np, sys, json
from PIL import Image, ImageDraw
from scipy import ndimage as nd
out={}
import sys
for name,n in [(a.split(':')[0],int(a.split(':')[1])) for a in sys.argv[1:]]:
    im=Image.open(f'assets/sprites/heroes-hd/rurik-ulricOath-{name}.png').convert('RGBA')
    W=Image.new('RGBA',(416*n,480),(58,52,48,255)); res=[]
    for i in range(n):
        f=im.crop((i*416,0,i*416+416,480)); F=np.asarray(f,float)
        R,G,B,A=[F[...,k] for k in range(4)]
        pale=(A>128)&(np.minimum(np.minimum(R,G),B)>150)
        lab,k=nd.label(nd.binary_closing(pale,iterations=2)); sz=nd.sum(pale,lab,range(1,k+1)); m=lab==(np.argmax(sz)+1)
        ys,xs=np.nonzero(m); P=np.stack([xs,ys],1).astype(float); c=P.mean(0); u=np.linalg.svd(P-c)[2][0]
        al=(P-c)@u; e1=c+np.percentile(al,1)*u; e2=c+np.percentile(al,99)*u
        ay,ax=np.nonzero(A>128); body=np.array([ax.mean(),ay.mean()])
        # guard end: the end with more gold nearby
        gold=(A>128)&(R>170)&(G>110)&(B<90)
        def goldnear(e): x,y=e.round().astype(int); return gold[max(0,y-14):y+15,max(0,x-14):x+15].sum()
        g,t=(e1,e2) if goldnear(e1)>=goldnear(e2) else (e2,e1)
        res.append(([round(g[0]),round(g[1])],[round(t[0]),round(t[1])]))
        c2=Image.new('RGBA',(416,480),(58,52,48,255)); c2.alpha_composite(f); d=ImageDraw.Draw(c2); d.line([tuple(g),tuple(t)],fill=(0,255,0),width=2); d.ellipse([g[0]-4,g[1]-4,g[0]+4,g[1]+4],outline=(255,0,255),width=2)
        W.paste(c2,(i*416,0))
    out[name]=res; W.crop((0,150,416*n,480)).save(f'/tmp/sw/{name}_det.png')
json.dump(out,open('/tmp/sw/swords2.json','w')); print(out)
