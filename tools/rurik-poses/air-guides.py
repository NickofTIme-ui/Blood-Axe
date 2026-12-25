# Pose guides for Rurik's jump, jump attack and Y smash (art/rurik-poses/v5-air/), made from the
# finished V5 swing pictures so he stays the same man at the same size: the torso, arms and sword of
# one pose, with the legs of pose 4 cut into thigh / shin / boot and bent to fit. ChatGPT then paints
# each one over (v5-air/prompt.txt). Run from the repo root.
import json, math
from PIL import Image, ImageDraw
V, D = 'art/rurik-poses/v5/', 'art/rurik-poses/v5-air/'
FLOOR, S = 1208, 1254
BELT = {1: (727, 890), 3: (785, 870), 4: (685, 865), 5: (510, 855), 6: (425, 885), 7: (420, 925)}
B4 = BELT[4]
SWORD = {p['key']: (p['guard'], p['tip']) for p in json.load(open(V + 'lines.json'))}
lines = []
# pose 4's legs in its own picture: hip, knee, ankle, toe, and half widths
FRONT = [(730, 905), (838, 1000), (826, 1150), (925, 1205)]
BACK = [(625, 925), (545, 1035), (425, 1150), (385, 1205)]
TABARD = [(655, 880), (722, 880), (722, 1030), (690, 1070), (640, 1040)]
HIPS = [(575, 850), (755, 850), (790, 930), (700, 960), (560, 985)]

def pic(k):
    im = Image.open(f'{V}pose{k}.png').convert('RGB').resize((S, S))
    a = im.convert('L').point(lambda v: 0 if v > 246 else 255)
    im = im.convert('RGBA'); im.putalpha(a); return im
P4 = pic(4)

def capsule(d, a, b, w, fill=255):
    d.line([a, b], fill=fill, width=2 * w)
    for x, y in (a, b): d.ellipse((x - w, y - w, x + w, y + w), fill=fill)

def part(draw):
    m = Image.new('L', (S, S)); draw(ImageDraw.Draw(m))
    o = Image.new('RGBA', (S, S)); o.paste(P4, (0, 0), Image.composite(P4.getchannel('A'), Image.new('L', (S, S)), m)); return o

def put(im, piece, frm, to, turn):
    # turn the piece about frm, then carry frm to `to`
    q = piece.rotate(turn, resample=Image.BICUBIC, center=frm, translate=(round(to[0] - frm[0]), round(to[1] - frm[1])))
    im.alpha_composite(q)

def down(a, b): return math.degrees(math.atan2(b[0] - a[0], b[1] - a[1]))   # 0 = straight down, + = forward
def step(p, ang, n): return (p[0] + n * math.sin(math.radians(ang)), p[1] + n * math.cos(math.radians(ang)))

def leg(im, L, hip, thigh, shin, foot):
    h, k, a, _ = L; w = 62
    T = part(lambda d: capsule(d, h, k, w)); C = part(lambda d: capsule(d, k, a, 50))
    F = part(lambda d: d.polygon([(a[0] - 60, a[1] - 22), (a[0] + 50, a[1] - 22), (a[0] + 115, S), (a[0] - 90, S)], fill=255))
    knee = step(hip, thigh, math.dist(h, k)); ankle = step(knee, shin, math.dist(k, a))
    put(im, F, a, ankle, foot); put(im, C, k, knee, shin - down(k, a)); put(im, T, h, hip, thigh - down(h, k))
    return ankle[1]

def guide(name, src, front, back, lean=0, drop=0, ground=False, shift=0):
    bx, by = BELT[src]; dx, dy = bx - B4[0], by - B4[1]
    body = pic(src); keep = Image.new('L', (S, S), 255); d = ImageDraw.Draw(keep)
    mv = lambda pts: [(x + dx, y + dy) for x, y in pts]
    for L in (mv(FRONT), mv(BACK)):
        capsule(d, L[0], L[1], 58, 0); capsule(d, L[1], L[2], 52, 0); capsule(d, L[2], L[3], 60, 0)
    d.rectangle((0, 1112, S, S), fill=0)   # his old boots
    if src == 7:   # the sword and the hands lie over the leg here: leave them
        d.line([(400, 965), (1230, 1190)], fill=255, width=104)
    body.putalpha(Image.composite(body.getchannel('A'), Image.new('L', (S, S)), keep))
    body = body.rotate(-lean, resample=Image.BICUBIC, center=(bx, by), translate=(0, drop))
    legs = Image.new('RGBA', (S, S))
    fh, bh = (FRONT[0][0] + dx, FRONT[0][1] + dy + drop), (BACK[0][0] + dx, BACK[0][1] + dy + drop)
    leg(legs, FRONT, fh, *front); leg(legs, BACK, bh, *back)
    put(legs, part(lambda d: d.polygon(HIPS, fill=255)), B4, (bx, by + drop), -lean)
    put(legs, part(lambda d: d.polygon(TABARD, fill=255)), B4, (bx, by + drop), -lean / 2)
    im = Image.new('RGBA', (S, S), 'white')
    order = (legs, body) if src == 7 else (body, legs)
    for l in order: im.alpha_composite(l)
    if shift: im = im.transform(im.size, Image.AFFINE, (1, 0, -shift, 0, 1, 0), fillcolor='white')
    if ground: im.paste('white', (0, FLOOR, S, S))
    im.convert('RGB').save(f'{D}guide-{name}.png')
    # where the blade ended up
    c, n = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    at = lambda q: [round(bx + (q[0] - bx) * c - (q[1] - by) * n + shift, 1), round(by + (q[0] - bx) * n + (q[1] - by) * c + drop, 1)]
    crop = {p['key']: p['crop'] for p in json.load(open(V + 'lines.json'))}[src]
    lines.append({'key': name, 'crop': [crop[0] - round(shift * 520 / S), *crop[1:]], 'air': not ground, 'guard': at(SWORD[src][0]), 'tip': at(SWORD[src][1])})

# name, whose torso, (thigh, shin, boot turn) front and back
guide('crouch', 1, (82, -14, 0), (34, -72, -48), lean=8, drop=72, ground=True)
guide('rise', 1, (62, -38, -30), (-22, -52, -50), lean=4)
guide('peak', 3, (84, -48, -30), (30, -78, -55))
guide('fall', 1, (42, 4, -12), (2, -38, -40), lean=-3)
guide('top', 4, (80, -44, -30), (12, -84, -60))
guide('over', 5, (62, -30, -25), (-12, -76, -60), lean=8)
guide('low', 7, (40, -12, -20), (-28, -66, -55), drop=-60)
guide('smash', 7, (88, -6, 0), (-42, -76, -40), drop=48, ground=True, shift=34)
# Y's wind-up: rocked back on the rear leg, the blade hauled over behind him
guide('wind', 3, (42, 10, 6), (10, -50, -8), lean=-16, drop=-12, ground=True)
json.dump(lines, open(D + 'lines.json', 'w'))
