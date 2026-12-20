# Build 2x2 grid inputs (4 of Oryn's frames per ChatGPT image) for every sheet.
# Each 416x480 cell is padded to 480x480 (x+32) on white and drawn at 720x720: grid 1440x1440.
import glob, json, os
from PIL import Image
os.makedirs('art/staff-hammer/grid-in', exist_ok=True)
plan = {}
for f in sorted(glob.glob('assets/sprites/heroes-hd/oryn-mage-*.png')):
    sheet = f.split('oryn-mage-')[1][:-4]; im = Image.open(f).convert('RGBA'); n = im.width // 416
    for g in range(0, n, 4):
        idx = list(range(g, min(n, g + 4)))
        grid = Image.new('RGB', (1440, 1440), 'white')
        for j, i in enumerate(idx):
            c = Image.new('RGBA', (480, 480), (255, 255, 255, 255)); c.alpha_composite(im.crop((i*416, 0, i*416+416, 480)), (32, 0))
            grid.paste(c.convert('RGB').resize((720, 720), Image.LANCZOS), ((j % 2) * 720, (j // 2) * 720))
        key = f'{sheet}-g{g//4}'; grid.save(f'art/staff-hammer/grid-in/{key}.png'); plan[key] = {'sheet': sheet, 'frames': idx}
json.dump(plan, open('art/staff-hammer/grid-in/plan.json', 'w'), indent=0)
print(len(plan), 'grids')
