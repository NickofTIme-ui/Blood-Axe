# Cut a ChatGPT white-background strip into poses with clean alpha.
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
def key_white(im):
    a=np.asarray(im.convert('RGB')).astype(float)
    mn=a.min(-1); nearw=mn>228
    lab,n=nd.label(nearw); border=set(np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]))-{0}
    bg=np.isin(lab,list(border))
    # soft edge: 2px band around fg, alpha from whiteness
    fg=~bg; band=nd.binary_dilation(fg,iterations=2)&bg | (fg&~nd.binary_erosion(fg,iterations=1))
    al=np.where(bg,0.0,1.0)
    wv=np.clip((255-mn)/60,0,1)
    al[band]=np.maximum(al[band]*0, wv[band]) if True else al[band]
    al[fg&~band]=1
    # un-mix white from edge colour
    A=al[...,None]; rgb=np.where(A>0.02,(a-255*(1-A))/np.maximum(A,1e-3),0)
    out=np.dstack([np.clip(rgb,0,255),al*255]).astype(np.uint8)
    return Image.fromarray(out,'RGBA')
def split(im,n):
    a=np.asarray(im)[...,3]>40; cols=a.any(0)
    xs=np.nonzero(cols)[0]
    # gaps
    runs=[];start=None
    for x in range(a.shape[1]):
        if cols[x] and start is None: start=x
        if not cols[x] and start is not None: runs.append([start,x]); start=None
    if start is not None: runs.append([start,a.shape[1]])
    runs=[r for r in runs if r[1]-r[0]>8]
    while len(runs)>n:  # merge smallest gap
        g=[runs[i+1][0]-runs[i][1] for i in range(len(runs)-1)]; i=int(np.argmin(g)); runs[i]=[runs[i][0],runs[i+1][1]]; del runs[i+1]
    cnt=a.sum(0)
    while len(runs)<n:  # split widest run at its thinnest column (middle 60%)
        i=max(range(len(runs)),key=lambda k:runs[k][1]-runs[k][0]); x0,x1=runs[i]; L=x1-x0
        m=x0+int(L*0.2)+int(np.argmin(cnt[x0+int(L*0.2):x0+int(L*0.8)])); runs[i:i+1]=[[x0,m],[m,x1]]
    return runs
if __name__=='__main__':
    src,n,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
    im=key_white(Image.open(src)); im.save(out+'-keyed.png')
    r=split(im,n); print(r)
    A=np.asarray(im); lab,k=nd.label(A[...,3]>10)
    cx=nd.center_of_mass(np.ones_like(lab),lab,range(1,k+1))
    own=np.zeros(k+1,int)-1
    for j,(cy,cxx) in enumerate(cx,1):
        own[j]=min(range(len(r)),key=lambda q:0 if r[q][0]<=cxx<r[q][1] else min(abs(cxx-r[q][0]),abs(cxx-r[q][1])))
    for i in range(len(r)):
        m=own[lab]==i; ys,xs=np.nonzero(m); B=A.copy(); B[~m]=0
        Image.fromarray(B).crop((xs.min(),0,xs.max()+1,im.height)).save(f'{out}-{i}.png')
