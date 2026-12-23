# Build the ChatGPT inputs for Vexa's Bloodtether repaint: 3x3 grids, nine of her frames per
# image. Each frame is a 340x340 window round her (plan.json remembers where) on white,
# drawn at 480x480, so she is painted larger than she is in the game's sheets.
import glob, hashlib, json, os
from PIL import Image
OUT = 'art/bloodtether/grid-in'; W = 340; os.makedirs(OUT, exist_ok=True)
FIRST = 'breath idle run sprint combo1 combo2 combo3 combo4 viper knifethrow rush jump air airattack flip dodge react block runU runD kick roundhouse dive moves2 moves backstab cuts fade grab night rollUp rollDown finPhantom finLotus finScarlet'.split()
sheets = [f.split('vexa-rogue-')[1][:-4] for f in glob.glob('assets/sprites/heroes-hd/vexa-rogue-*.png')]
assert sorted(sheets) == sorted(FIRST), set(sheets) ^ set(FIRST)
frames, same, seen = [], [], {}
for sheet in FIRST:
    old = f'art/bloodtether/old/vexa-rogue-{sheet}.png'
    im = Image.open(old if os.path.exists(old) else f'assets/sprites/heroes-hd/vexa-rogue-{sheet}.png').convert('RGBA')
    for i in range(im.width // 416):
        c = im.crop((i*416, 0, i*416+416, 480)); b = c.getbbox()
        if not b: continue
        h = hashlib.md5(c.tobytes()).hexdigest()
        if h in seen: same.append({'sheet': sheet, 'i': i, 'of': seen[h]}); continue
        seen[h] = [sheet, i]
        frames.append((c, {'sheet': sheet, 'i': i, 'x': (b[0]+b[2])//2 - W//2, 'y': (b[1]+b[3])//2 - W//2}))
plan = {}
for g in range(0, len(frames), 9):
    grid = Image.new('RGB', (1440, 1440), 'white'); key = f'v{g//9:02d}'
    for j, (c, p) in enumerate(frames[g:g+9]):
        cell = Image.new('RGBA', (W, W), 'white'); src = c.crop((p['x'], p['y'], p['x']+W, p['y']+W)); cell.alpha_composite(src)
        grid.paste(cell.convert('RGB').resize((480, 480), Image.LANCZOS), ((j % 3)*480, (j//3)*480))
    grid.save(f'{OUT}/{key}.png'); plan[key] = [p for _, p in frames[g:g+9]]
json.dump({'grids': plan, 'same': same}, open(f'{OUT}/plan.json', 'w'), indent=0)
print(len(plan), 'grids', len(frames), 'frames', len(same), 'duplicates')
