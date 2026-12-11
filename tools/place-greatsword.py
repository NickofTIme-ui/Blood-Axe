"""Place the father's greatsword (one master layer) into a sprite frame.

Usage as a library:
    from place_greatsword import place
    frame = place(frame_rgba, guard=(x, y), tip=(x, y), part='all'|'blade'|'hilt', scale=1.0)

guard = centre of the quillon block (where the blade meets the guard), tip = blade point, both in the
frame's own pixels (HD frames, res 2). The blade is stretched or shortened along its own axis only
(foreshortening when the distance is shorter than the master's), never in width, so the sword keeps
its exact shape in every pose. part='blade' pastes guard + blade only (put it OVER a painted pose so
the hands keep their grip on the painted handle); part='hilt' is grip + pommel only.

Master art: art/greatsword/master-sword-hd.png (249 x 114, point right; blade widened 1.5x to match the painted poses), anchors below.
CLI: python3 tools/place-greatsword.py in.png out.png gx gy tx ty [part] [scale]
"""
import sys, math
from pathlib import Path
from PIL import Image

MASTER = Path(__file__).resolve().parent.parent / 'art/greatsword/master-sword-hd.png'
GUARD = (71, 56)     # quillon block centre in the master
TIP = (247, 56)      # point
BLADE_X0 = 76        # first column of blade (right of the guard block)
GUARD_X = (64, 79)   # guard bars' columns

def _master(part):
    m = Image.open(MASTER).convert('RGBA')
    if part == 'blade':
        m = m.copy(); m.paste((0, 0, 0, 0), (0, 0, GUARD_X[0], m.height))
    elif part == 'hilt':
        m = m.copy(); m.paste((0, 0, 0, 0), (GUARD_X[0], 0, m.width, m.height))
    return m

def place(frame, guard, tip, part='all', scale=1.0):
    m = _master(part)
    if scale != 1.0:
        m = m.resize((round(m.width * scale), round(m.height * scale)), Image.LANCZOS)
    gx, gy = GUARD[0] * scale, GUARD[1] * scale
    master_len = (TIP[0] - GUARD[0]) * scale
    dx, dy = tip[0] - guard[0], tip[1] - guard[1]
    want = math.hypot(dx, dy)
    k = want / master_len if master_len else 1
    if abs(k - 1) > 0.01:
        # stretch only the blade side (right of the guard) along x; hilt keeps its size
        left = m.crop((0, 0, round(gx), m.height))
        right = m.crop((round(gx), 0, m.width, m.height))
        right = right.resize((max(1, round(right.width * k)), m.height), Image.LANCZOS)
        n = Image.new('RGBA', (left.width + right.width, m.height)); n.paste(left, (0, 0)); n.alpha_composite(right, (left.width, 0))
        m = n
    ang = math.degrees(math.atan2(dy, dx))
    # rotate about the guard anchor: pad so the anchor is the centre
    pad = max(m.width, m.height) * 2
    canvas = Image.new('RGBA', (pad, pad)); ox, oy = pad // 2 - round(gx), pad // 2 - round(gy)
    canvas.alpha_composite(m, (ox, oy))
    rot = canvas.rotate(-ang, resample=Image.BICUBIC, center=(pad // 2, pad // 2))
    out = frame.copy()
    out.alpha_composite(rot, (round(guard[0]) - pad // 2, round(guard[1]) - pad // 2)) if _fits(out, rot, guard, pad) else _paste_clipped(out, rot, guard, pad)
    return out

def _fits(out, rot, guard, pad):
    x, y = round(guard[0]) - pad // 2, round(guard[1]) - pad // 2
    return x >= 0 and y >= 0 and x + rot.width <= out.width and y + rot.height <= out.height

def _paste_clipped(out, rot, guard, pad):
    x, y = round(guard[0]) - pad // 2, round(guard[1]) - pad // 2
    big = Image.new('RGBA', out.size); big.paste(rot, (x, y), rot); out.alpha_composite(big)

if __name__ == '__main__':
    a = sys.argv[1:]
    f = Image.open(a[0]).convert('RGBA')
    part = a[6] if len(a) > 6 else 'all'; sc = float(a[7]) if len(a) > 7 else 1.0
    place(f, (float(a[2]), float(a[3])), (float(a[4]), float(a[5])), part, sc).save(a[1])
