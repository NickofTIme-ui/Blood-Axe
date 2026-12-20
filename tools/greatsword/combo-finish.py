# Put the ChatGPT-repainted combo frames (art/greatsword/combo-out/<sheet>-NN.png) back into
# the ulricOath swing sheets: register each onto its old frame (tools/greatsword/register-frame.py),
# sharpen it up to (never past) the old frame's detail, paste, and find the new blade's hilt
# and tip (match-blade.py) for the sword data in src/data/heroHdAssets.js.
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, 'tools/greatsword')
H = {'sheets': json.load(open('/tmp/v3.json'))}
plan = json.load(open('art/greatsword/combo-in/plan.json'))
def detail(im):
    A = np.asarray(im.convert('RGBA')).astype(np.float32)
    g = A[..., :3].mean(-1); m = A[..., 3] > 200
    lap = np.abs(4 * g[1:-1, 1:-1] - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:])
    return lap[m[1:-1, 1:-1]].mean()
class _MB: pass
mb = _MB(); _ns = {}
exec(open('tools/greatsword/match-blade.py').read().split('if __name__')[0], _ns); mb.match = _ns['match']
swords = {}
for name in (sys.argv[1:] or ['swingSweepV3', 'swingBackV3', 'swingFinishV3']):
    sh = next(s for s in H['sheets'] if s['key'] == 'ulricOath' and s['name'] == name)
    path = sh['file']; W, Hh, cols = sh['fw'], sh['fh'], sh['cols']
    sheet = Image.open(path).convert('RGBA'); out = sheet.copy(); sw = []
    for i in range(sh['frames']):
        key = f'{name}-{i:02d}'; f = f'art/greatsword/combo-out/{key}.png'
        box = ((i % cols) * W, (i // cols) * Hh, (i % cols + 1) * W, (i // cols + 1) * Hh)
        if not os.path.exists(f): sw.append(sh['swords'][i]); continue
        old = sheet.crop(box); old.save(f'/tmp/sw/{key}_orig.png')
        c = plan[key]['crop']
        subprocess.run(['python3', 'tools/greatsword/register-frame.py', key, '0', f, str(W), str(Hh), str(c[0]), str(c[1]), str(c[2] - c[0]), f'/tmp/sw/{key}_orig.png'], check=True)
        im = Image.open(f'/tmp/sw/{key}_new_0.png').convert('RGBA'); best = im; target = detail(old)
        for p in range(10, 130, 10):
            if detail(best) >= target * 0.99: break
            a = im.split()[3]; best = im.filter(ImageFilter.UnsharpMask(radius=1, percent=p, threshold=2)); best.putalpha(a)
        print(key, 'detail', round(detail(im), 1), '->', round(detail(best), 1), 'old', round(target, 1))
        out.paste((0, 0, 0, 0), box); out.alpha_composite(best, box[:2])
        v, (hx, hy, tx, ty) = mb.match(best)
        print('  blade match', round(v, 2), [round(hx), round(hy), round(tx), round(ty)])
        sw.append({'hilt': {'x': round(hx, 1), 'y': round(hy, 1)}, 'tip': {'x': round(tx, 1), 'y': round(ty, 1)}} if v > 0.35 else {'hilt': {'x': plan[key]['hilt'][0], 'y': plan[key]['hilt'][1]}, 'tip': {'x': round(plan[key]['tip'][0], 1), 'y': round(plan[key]['tip'][1], 1)}})
    out.save(path, optimize=True); swords[name] = sw
json.dump(swords, open('/tmp/sw/combo-swords-' + '-'.join(swords) + '.json', 'w'))
