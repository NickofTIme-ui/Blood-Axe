# Sharpen each new frame up to (never past ~old) the old frame's detail, then build game sheets.
import numpy as np, os, sys
from PIL import Image, ImageFilter
sys.path.insert(0,'/tmp/sw')
exec(open('/tmp/sw/measure.py').read().split('idle=Image')[0])
done=[]
for mv,(n,fr,cols,W,H) in sheets.items():
    path=f'assets/sprites/heroes-hd/rurik-ulricOath-{n}.png'
    sh=Image.open(path).convert('RGBA')
    fs=[f'art/greatsword/s3-out/{mv}-{i:02d}.png' for i in range(fr)]
    if mv in sys.argv[1:] and all(os.path.exists(f) for f in fs):
        out=sh.copy()
        for i,f in enumerate(fs):
            old=sh.crop(((i%cols)*W,(i//cols)*H,(i%cols)*W+W,(i//cols)*H+H)); target=stats(old)[2]
            im=Image.open(f).convert('RGBA'); best=im
            for p in range(10,90,10):
                if stats(best)[2]>=target*0.99: break
                a=im.split()[3]; best=im.filter(ImageFilter.UnsharpMask(radius=1,percent=p,threshold=2)); best.putalpha(a)
            print(mv,i,round(stats(im)[2],1),'->',round(stats(best)[2],1),'target',round(target,1))
            out.paste((0,0,0,0),((i%cols)*W,(i//cols)*H,(i%cols)*W+W,(i//cols)*H+H)); out.alpha_composite(best,((i%cols)*W,(i//cols)*H))
        out.save(path,optimize=True); done.append(mv)
print('built',done)
