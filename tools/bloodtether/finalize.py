# Turn ChatGPT's 2x2 Bloodtether grids into Vexa's game sheets.
# usage: finalize.py <downloads dir> [grid keys...]  (default: every grid with a download)
# Each quadrant goes through process.py (key, align, colour match, sharpen to the old detail),
# then is cut back to the 416x480 cell and pasted over the old frame. Frames are also kept in
# art/bloodtether/out/<sheet>-NN.png. Re-running is safe: it always starts from git's old
# sheet in art/bloodtether/old/ (copied the first time).
import json, os, shutil, subprocess, sys
from PIL import Image
dl = sys.argv[1]; plan = json.load(open('art/bloodtether/grid-in/plan.json'))
keys = sys.argv[2:] or [k for k in plan if os.path.exists(f'{dl}/bt-{k}.png')]
os.makedirs('art/bloodtether/old', exist_ok=True); os.makedirs('art/bloodtether/out', exist_ok=True)
sheets = {}
for k in keys:
    p = plan[k]; sheet = p['sheet']; live = f'assets/sprites/heroes-hd/vexa-rogue-{sheet}.png'; old = f'art/bloodtether/old/vexa-rogue-{sheet}.png'
    if not os.path.exists(old): shutil.copy(live, old)
    for j, i in enumerate(p['frames']):
        out = f'art/bloodtether/out/{sheet}-{i:02d}.png'
        r = subprocess.run([sys.executable, '-I', 'tools/bloodtether/process.py', f'{dl}/bt-{k}.png', sheet, str(i), out, str(j)], capture_output=True, text=True, env={**os.environ, 'VEXA_OLD': old})
        print(r.stdout.strip() or r.stderr.strip()[-300:])
    sheets[sheet] = old
for sheet, old in sheets.items():
    sh = Image.open(old).convert('RGBA'); n = sh.width // 416
    for i in range(n):
        f = f'art/bloodtether/out/{sheet}-{i:02d}.png'
        if not os.path.exists(f): continue
        cell = Image.open(f).crop((32, 0, 448, 480))
        sh.paste((0, 0, 0, 0), (i*416, 0, i*416+416, 480)); sh.alpha_composite(cell, (i*416, 0))
    sh.save(f'assets/sprites/heroes-hd/vexa-rogue-{sheet}.png', optimize=True); print('sheet', sheet)
