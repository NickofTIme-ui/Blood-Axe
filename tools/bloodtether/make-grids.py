# Build 2x2 grid inputs (4 of Vexa's frames per ChatGPT image) for every sheet, for the
# Bloodtether repaint (her daggers -> design 1 chain daggers). Same layout as the staff-hammer
# grids: each 416x480 cell padded to 480x480 (x+32) on white, drawn at 720x720: grid 1440x1440.
import glob, json, os
from PIL import Image
os.makedirs('art/bloodtether/grid-in', exist_ok=True)
plan = {}
for f in sorted(glob.glob('assets/sprites/heroes-hd/vexa-rogue-*.png')):
    sheet = f.split('vexa-rogue-')[1][:-4]; im = Image.open(f).convert('RGBA'); n = im.width // 416
    if im.height != 480: print('skip', sheet, im.size); continue
    for g in range(0, n, 4):
        idx = list(range(g, min(n, g + 4)))
        grid = Image.new('RGB', (1440, 1440), 'white')
        for j, i in enumerate(idx):
            c = Image.new('RGBA', (480, 480), (255, 255, 255, 255)); c.alpha_composite(im.crop((i*416, 0, i*416+416, 480)), (32, 0))
            grid.paste(c.convert('RGB').resize((720, 720), Image.LANCZOS), ((j % 2) * 720, (j // 2) * 720))
        key = f'{sheet}-g{g//4}'; grid.save(f'art/bloodtether/grid-in/{key}.png'); plan[key] = {'sheet': sheet, 'frames': idx}
json.dump(plan, open('art/bloodtether/grid-in/plan.json', 'w'), indent=0)
print(len(plan), 'grids', sum(len(p['frames']) for p in plan.values()), 'frames')
