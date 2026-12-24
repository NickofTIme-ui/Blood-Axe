# Writes Graveoath's V5 swing sheet (with each pose's blade line) into src/data/rurikCombo.js.
# guard and tip are read off the paintings (1254 px), key order = frame order in the sheet.
import json, re
X = json.load(open('art/rurik-poses/v5/lines.json'))
FW, FH, OX, OY = 760, 640, 32, 40
sw = []
for p in X:
    (cx, cy, s), k = p['crop'], p['crop'][2] / 1254
    f = lambda q: {'x': round(min(FW - 1, max(0, q[0] * k + cx + OX)), 1), 'y': round(min(FH - 1, max(0, q[1] * k + cy + OY + p.get('moved', 0))), 1)}
    sw.append({'hilt': f(p['guard']), 'tip': f(p['tip'])})
f = 'src/data/rurikCombo.js'; t = open(f).read()
m = re.search(r'export const RURIK_COMBO_SHEETS=(.*?);\n', t, re.S); L = [s for s in json.loads(m[1]) if s['key'] != 'ulricOath']
L.insert(0, {'id': 'rurik-ulricOath-swingV5', 'hero': 'rurik', 'key': 'ulricOath', 'name': 'swingV5', 'file': 'assets/sprites/heroes-hd/rurik-ulricOath-swingV5.png',
             'frames': len(X), 'fw': FW, 'fh': FH, 'cols': 5, 'originX': .5, 'originY': 500 / 640, 'swords': sw})
open(f, 'w').write(t[:m.start(1)] + json.dumps(L, separators=(',', ':')) + t[m.end(1):])
