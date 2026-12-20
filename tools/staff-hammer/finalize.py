# Turn ChatGPT's 2x2 staff-hammer grids into Oryn's game sheets.
# usage: finalize.py <downloads dir> [grid keys...]  (default: every grid with a download)
# Each quadrant goes through process.py (key, align, colour match, sharpen to the old detail),
# then is cut back to the 416x480 cell and pasted over the old frame. Frames are also kept in
# art/staff-hammer/out/<sheet>-NN.png. Re-running is safe: it always starts from git's old
# sheet in art/staff-hammer/old/ (copied the first time).
import json, os, shutil, subprocess, sys
from PIL import Image
dl = sys.argv[1]; plan = json.load(open('art/staff-hammer/grid-in/plan.json'))
keys = sys.argv[2:] or [k for k in plan if os.path.exists(f'{dl}/sh-{k}.png')]
os.makedirs('art/staff-hammer/old', exist_ok=True); os.makedirs('art/staff-hammer/out', exist_ok=True)
sheets = {}
for k in keys:
    p = plan[k]; sheet = p['sheet']; live = f'assets/sprites/heroes-hd/oryn-mage-{sheet}.png'; old = f'art/staff-hammer/old/oryn-mage-{sheet}.png'
    if not os.path.exists(old): shutil.copy(live, old)
    for j, i in enumerate(p['frames']):
        out = f'art/staff-hammer/out/{sheet}-{i:02d}.png'
        r = subprocess.run([sys.executable, '-I', 'tools/staff-hammer/process.py', f'{dl}/sh-{k}.png', sheet, str(i), out, str(j)], capture_output=True, text=True, env={**os.environ, 'ORYN_OLD': old})
        print(r.stdout.strip() or r.stderr.strip()[-300:])
    sheets[sheet] = old
for sheet, old in sheets.items():
    sh = Image.open(old).convert('RGBA'); n = sh.width // 416
    for i in range(n):
        f = f'art/staff-hammer/out/{sheet}-{i:02d}.png'
        if not os.path.exists(f): continue
        cell = Image.open(f).crop((32, 0, 448, 480))
        sh.paste((0, 0, 0, 0), (i*416, 0, i*416+416, 480)); sh.alpha_composite(cell, (i*416, 0))
    sh.save(f'assets/sprites/heroes-hd/oryn-mage-{sheet}.png', optimize=True); print('sheet', sheet)
