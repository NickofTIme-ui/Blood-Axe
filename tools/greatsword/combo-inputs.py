# Inputs for repainting Rurik's combo V3 swings with Graveoath (design 3): each frame of the
# ulricOath swingSweepV3 / swingBackV3 / swingFinishV3 sheets (the live combo) with the master sword laid along
# its old sword (guard on the old hilt, pointing at the old tip, a little longer), cropped
# (48, 0, 600 square) and scaled to 1254 on white: what ChatGPT edits.
import json, math
from PIL import Image
H = {'sheets': json.load(open('/tmp/v3.json'))}  # node: RURIK_COMBO_V3_SHEETS of src/data/rurikComboV3.js
M = Image.open('art/greatsword/master-sword-hd.png').convert('RGBA')
GX, GY, TX = 71, 38, 247
CROP = (48, 0, 648, 600)
plan = {}
FULL = 205  # Graveoath side-on, guard to tip, in these 696x600 frames (as long as in the kick and block sheets)
OLD = 135  # the old sword side-on in these sheets (swingSweepV3 pose 3)
K0 = FULL / 176
for name in ['swingSweepV3', 'swingBackV3', 'swingFinishV3']:
    sh = next(s for s in H['sheets'] if s['key'] == 'ulricOath' and s['name'] == name)
    sheet = Image.open(sh['file']).convert('RGBA')
    for i, sw in enumerate(sh['swords']):
        fr = sheet.crop(((i % sh['cols']) * sh['fw'], (i // sh['cols']) * sh['fh'], (i % sh['cols'] + 1) * sh['fw'], (i // sh['cols'] + 1) * sh['fh']))
        hx, hy, tx, ty = sw['hilt']['x'], sw['hilt']['y'], sw['tip']['x'], sw['tip']['y']
        L = min(FULL, max(FULL * 0.85, math.hypot(tx - hx, ty - hy) * FULL / OLD))  # (never a short blade: Nick, "small in the first frame and last")  # Graveoath's real size (Nick 2026-12-20: "the sword is small")
        ang = math.degrees(math.atan2(ty - hy, tx - hx))
        # (a blade pointed at the viewer is short in the picture: shortened along its length
        # only, as wide as a blade side-on, so it reads foreshortened and not a toy sword)
        k = L / (TX - GX); kw = max(k, K0) * 1.3  # (as broad as the painted greatsword in the kick)
        m = M.resize((round(M.width * k), round(M.height * kw)), Image.LANCZOS)
        gx, gy = GX * k, GY * kw
        P = int(max(m.size) * 2.4)
        cv = Image.new('RGBA', (P, P)); cv.alpha_composite(m, (round(P / 2 - gx), round(P / 2 - gy)))
        cv = cv.rotate(-ang, resample=Image.BICUBIC, center=(P / 2, P / 2))
        out = Image.new('RGBA', fr.size, (255, 255, 255, 255)); out.alpha_composite(fr)
        out.alpha_composite(cv, (round(hx - P / 2), round(hy - P / 2))) if 0 else out.paste(cv, (round(hx - P / 2), round(hy - P / 2)), cv)
        key = f'{name}-{i:02d}'
        out.convert('RGB').crop(CROP).resize((1254, 1254), Image.LANCZOS).save(f'art/greatsword/combo-in/{key}.png')
        plan[key] = {'sheet': name, 'frame': i, 'crop': CROP, 'hilt': [hx, hy], 'tip': [hx + L * math.cos(math.radians(ang)), hy + L * math.sin(math.radians(ang))]}
json.dump(plan, open('art/greatsword/combo-in/plan.json', 'w'), indent=1)
print(len(plan))
