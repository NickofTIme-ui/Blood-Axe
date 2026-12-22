# Writes the sheet table (with each pose's blade line) into src/data/rurikCombo.js. Blade lines
# are guard x, y, angle, length: the guides' own (tools/rurik-poses/guide.js), re-measured where
# the regripped art came back a little off them, then moved by what
# bake-grid.py moved each pose to stand it on the ground line.
import json, math, re
POSES = [(296,232,-148,205),(336,174,-90,168),(255,358,156,177),(426,356,33,196),(412,166,-48,205),(462,284,6,205),(458,370,47,196),(412,206,-60,205)]
MOVED = [-7, -6, -6, -7, -14, -14, -20, -20]
greatsword = []
for (x, y, a, n), m in zip(POSES, MOVED):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    greatsword.append({'hilt': {'x': x, 'y': y + m}, 'tip': {'x': round(x + n * c, 1), 'y': max(0, round(y + m + n * s, 1))}})
# the starter sword, measured on its own baked sheet: guard, tip
STEEL = [(258,211,177,145),(348,159,348,45),(255,355,157,397),(426,360,516,415),(412,149,492,64),(468,270,584,280),(462,351,540,440),(414,172,480,65)]
steel = [{'hilt': {'x': a, 'y': b}, 'tip': {'x': c, 'y': d}} for a, b, c, d in STEEL]
out = [{'id': f'rurik-{key}-swingV4', 'hero': 'rurik', 'key': key, 'name': 'swingV4', 'file': f'assets/sprites/heroes-hd/rurik-{key}-swingV4.png',
        'frames': 8, 'fw': 696, 'fh': 600, 'cols': 4, 'originX': .5, 'originY': 460 / 600, 'swords': sw}
       for key, sw in (('ulricOath', greatsword), ('ulric', steel))]
f = 'src/data/rurikCombo.js'; t = open(f).read()
open(f, 'w').write(re.sub(r'(export const RURIK_COMBO_SHEETS=).*?;\n', lambda m: m[1] + json.dumps(out, separators=(',', ':')) + ';\n', t, flags=re.S))
