# Fill blade landmarks (hilt, tip) for every ulricOath HD sheet frame that has none, by detect-sword.
import json, sys, importlib.util, os, tempfile
from PIL import Image
spec=importlib.util.spec_from_file_location('ds','tools/greatsword/detect-sword.py'); ds=importlib.util.module_from_spec(spec)
src=open('tools/greatsword/detect-sword.py').read().split("if __name__")[0]
exec(src.replace("    out={p:detect(p) for p in sys.argv[1:]}",""), ds.__dict__)
p='src/data/heroHdAssets.js'; L=open(p).read().split('\n'); pre='export const HERO_HD='
li=[k for k,l in enumerate(L) if l.startswith(pre)][0]; d=json.loads(L[li][len(pre):].rstrip().rstrip(';'))
tot=ok=0
for sh in d['sheets']:
    if sh['key']!='ulricOath': continue
    sw=sh.get('swords') or []
    sw=sw+[None]*(sh['frames']-len(sw))
    im=Image.open(sh['file']).convert('RGBA')
    for i in range(sh['frames']):
        if sw[i]: continue
        tot+=1
        f=im.crop(((i%sh['cols'])*sh['fw'],(i//sh['cols'])*sh['fh'],(i%sh['cols'])*sh['fw']+sh['fw'],(i//sh['cols'])*sh['fh']+sh['fh']))
        t=tempfile.mktemp(suffix='.png'); f.save(t)
        try: r=ds.detect(t)
        except Exception as e: r=None
        os.remove(t)
        if r: ok+=1; sw[i]={'hilt':{'x':round(r[0]),'y':round(r[1])},'tip':{'x':round(r[2]),'y':round(r[3])}}
    sh['swords']=sw
    print(sh['name'],sum(1 for s in sw if s),'/',sh['frames'])
print('filled',ok,'of',tot)
if '--write' in sys.argv:
    L[li]=pre+json.dumps(d,separators=(',',':'))+';'; open(p,'w').write('\n'.join(L))
