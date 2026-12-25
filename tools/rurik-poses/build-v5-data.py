# Writes the V5 swing sheets and the jump / jump attack / Y smash sheets (airV5) and the walk (walkV5) (with each pose's blade line) into src/data/rurikCombo.js.
# guard and tip are read off the paintings (1254 px), key order = frame order in the sheet.
import json, re
FW, FH, OX, OY = 760, 640, 32, 40
def sheet(d, key, name='swingV5'):
    X, sw = json.load(open(f'art/rurik-poses/{d}/lines.json')), []
    for p in X:
        (cx, cy, s), k = p['crop'], p['crop'][2] / 1254
        f = lambda q: {'x': round(min(FW - 1, max(0, q[0] * k + cx + OX)), 1), 'y': round(min(FH - 1, max(0, q[1] * k + cy + OY + p.get('moved', 0))), 1)}
        sw.append({'hilt': f(p['guard']), 'tip': f(p['tip'])})
    return {'id': f'rurik-{key}-{name}', 'hero': 'rurik', 'key': key, 'name': name, 'file': f'assets/sprites/heroes-hd/rurik-{key}-{name}.png',
            'frames': len(X), 'fw': FW, 'fh': FH, 'cols': 5, 'originX': .5, 'originY': 500 / 640, 'swords': sw}
f = 'src/data/rurikCombo.js'; t = open(f).read()
m = re.search(r'export const RURIK_COMBO_SHEETS=(.*?);\n', t, re.S)
L = [sheet('v5', 'ulricOath'), sheet('v5-steel', 'ulric'), sheet('v5-air', 'ulricOath', 'airV5'), sheet('v5-air-steel', 'ulric', 'airV5'),
     sheet('v5-walk', 'ulricOath', 'walkV5'), sheet('v5-walk-steel', 'ulric', 'walkV5')]
open(f, 'w').write(t[:m.start(1)] + json.dumps(L, separators=(',', ':')) + t[m.end(1):])
