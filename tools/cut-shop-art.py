"""cut-shop-art.py — cut the travelling shop's ChatGPT paintings into the game's sheets
(data/shop.js SHOP_ART): the trader's idle strip, the icons, the coin and the raven.

  python tools/cut-shop-art.py <kind> <painting.png> <out.png>
  kind: trader | icons | coin | raven
  python tools/cut-shop-art.py addrow <painting.png> <sheet.png> <icons across the painting>
    (a later painting of one row of icons, put on as the sheet's next row: 10-13, the belt's)

A strip's figures are found by the gaps of clear columns between them, then each is set in
a cell of the same size, feet on the same line, centred on its own middle, so nothing slides.
The icon grid is cut by equal cells (5 x 2) and each icon trimmed and centred.
"""
import os
import sys
from PIL import Image

CELLS = {'trader': (320, 480, 0.96), 'coin': (64, 64, 0.9), 'raven': (160, 128, 0.9)}
ICON = 256


def figures(im, alpha_min=24, gap=6):
    a = im.getchannel('A').point(lambda v: 255 if v > alpha_min else 0)
    w, h = im.size
    cols = [a.crop((x, 0, x + 1, h)).getbbox() is not None for x in range(w)]
    runs, x = [], 0
    while x < w:
        if cols[x]:
            s = x
            while x < w and (cols[x] or any(cols[x:x + gap])):
                x += 1
            runs.append((s, x))
        x += 1
    out = []
    for s, e in runs:
        if e - s < w * 0.03:
            continue
        piece = im.crop((s, 0, e, h))
        bb = piece.getchannel('A').point(lambda v: 255 if v > alpha_min else 0).getbbox()
        out.append(piece.crop(bb))
    return out


def strip(kind, src, dst):
    cw, ch, fill = CELLS[kind]
    im = Image.open(src).convert('RGBA')
    figs = figures(im)
    tallest = max(f.height for f in figs)
    widest = max(f.width for f in figs)
    k = min(ch * fill / tallest, cw * 0.98 / widest)
    sheet = Image.new('RGBA', (cw * len(figs), ch), (0, 0, 0, 0))
    for i, f in enumerate(figs):
        f = f.resize((max(1, round(f.width * k)), max(1, round(f.height * k))), Image.LANCZOS)
        # (a figure is centred on its feet, the bottom fifth of it, so a raven's head or a
        # bobbing hand never slides him sideways)
        feet = f.crop((0, int(f.height * 0.8), f.width, f.height)).getchannel('A')
        px = list(feet.getdata()); fw = feet.width
        tot = sum(px) or 1
        mid = sum((j % fw) * v for j, v in enumerate(px)) / tot if kind == 'trader' else f.width / 2
        x = i * cw + round(cw / 2 - mid)
        y = ch - f.height - (2 if kind == 'trader' else (ch - f.height) // 2)
        sheet.alpha_composite(f, (x, y))
    sheet.save(dst)
    print(kind, len(figs), 'frames', sheet.size)


def icons(src, dst, cols=5, rows=2):
    im = Image.open(src).convert('RGBA')
    w, h = im.size
    sheet = Image.new('RGBA', (ICON * cols, ICON * rows), (0, 0, 0, 0))
    for r in range(rows):
        for c in range(cols):
            cell = im.crop((c * w // cols, r * h // rows, (c + 1) * w // cols, (r + 1) * h // rows))
            bb = cell.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
            if not bb:
                continue
            cell = cell.crop(bb)
            k = ICON * 0.92 / max(cell.size)
            cell = cell.resize((max(1, round(cell.width * k)), max(1, round(cell.height * k))), Image.LANCZOS)
            sheet.alpha_composite(cell, (c * ICON + (ICON - cell.width) // 2, r * ICON + (ICON - cell.height) // 2))
    sheet.save(dst)
    print('icons', sheet.size)


def addrow(src, sheet, n, row=2):
    # (always the same row, so running it again changes nothing)
    row_path = sheet + '.row.png'
    icons(src, row_path, cols=n, rows=1)
    old, new = Image.open(sheet).convert('RGBA'), Image.open(row_path).convert('RGBA')
    out = Image.new('RGBA', (old.width, ICON * (row + 1)), (0, 0, 0, 0))
    out.paste(old.crop((0, 0, old.width, ICON * row)), (0, 0))
    out.paste(new, (0, ICON * row))
    out.save(sheet)
    os.remove(row_path)
    print('sheet', out.size)


if __name__ == '__main__':
    kind, src, dst = sys.argv[1:4]
    if kind == 'addrow':
        addrow(src, dst, int(sys.argv[4]))
        sys.exit()
    icons(src, dst) if kind == 'icons' else strip(kind, src, dst)
