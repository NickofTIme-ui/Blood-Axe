#!/usr/bin/env python3
"""build-release.py - the cloud (Linux/macOS) twin of build-release.ps1.

Packages the game for the web (itch.io): release/stage (the files) and
release/blood-axe-web.zip (forward-slash paths, index.html at the top).
Same rules as the PowerShell script: stamp window.BUILD_TIME, copy src/lib/assets
(minus any 'incoming' folder) and the sprite palette, re-encode big opaque PNGs as
JPEG under the same name (but black-backed character strips are cut out first and saved as see-through WebP), and leave alone the flee/cower strips, the magenta
parallax layers, the Warlord strips and the earth-wall strip.

Needs Pillow (pip install pillow).  Usage: python3 tools/build-release.py [--quality 93] [--no-webp]
"""
import argparse, hashlib, io, json, math, os, re, shutil, time, zipfile
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ITCH_FILE_LIMIT = 1000  # itch.io refuses to unpack an HTML zip with more files
ITCH_SIZE_LIMIT_MB = 500  # ...or one that unpacks to more than this
NO_WEBP = False  # (set from --no-webp in main; the worker processes get it with each job)

# Files the game never loads (checked 2026-11-24 against every request the game makes
# up to the title screen and against every path in dist/game.js): notes, review sheets
# and superseded art. Kept in the repo, left out of the build.
DROP = [
    'assets/sprites/old',
    'assets/sprites/strips/rurik-combo-v3',
    'assets/sprites/strips/rurik-combo-v2/imported-review.png',
    'assets/sprites/strips/rurik-combo-v2/prompts.json',
    'assets/enemies/strips/_bandaged',
    'assets/env/options/ground-option4-clean.png',
    # (the Ascent's scenes: the game loads the strip baked from them, tools/bake-ascent-strip.py)
    *[f'assets/env/ascent/scene_{n}.png' for n in ('road', 'road_b', 'road_c', 'refuge', 'causeway', 'battery', 'camp_b', 'camp', 'pass')],
    'assets/audio/sfx/bow-shot-1.wav',   # the game plays the -audible versions
    'assets/audio/sfx/bow-shot-2.wav',
    'lib/README.txt',
]
# ...and every picture and sound the game never asks for, as tools/release-drop.mjs lists them
# (1 January 2027: 170 files; tests/release-drop-test.js proves none of them is loaded)
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'release-drop.json'), encoding='utf-8') as _f:
    DROP += json.load(_f)

# Folders whose files are glued into one assets/packs/<name>.pack each, to stay well
# under itch's file limit. tools/asset-packs.js (inlined into index.html) cuts them back
# apart in the browser, so the game still asks for e.g. assets/audio/sfx/hero-roll.wav.
# Only for files the game loads through Phaser's loader (this.load.audio/.image).
PACKS = {
    'sfx': ['assets/audio/sfx'],
    'ui': ['assets/ui/portraits', 'assets/ui/skilltree/icons'],
    'env': ['assets/env/wood', 'assets/env/mine', 'assets/env/ascent', 'assets/env/village',
            'assets/env/gates', 'assets/env/keep', 'assets/env/gallows', 'assets/env/props2'],
    'fx': ['assets/fx', 'assets/fx/smear'], # (24 December 2026: 1002 files without it)
    # (1 January 2027: 1099 files without these two, and the game had grown past 500 MB)
    'people': ['assets/sprites/npc', 'assets/sprites/npc/folk', 'assets/npcs', 'assets/npcs/mill-rescue'],
    'scenes': ['assets/cinematics', 'assets/enemies', 'assets/enemies/crusher'],
    # (the hero sheets, as AVIF: see hero_avif. In a pack so each comes to the game as image/avif
    # whatever its .png name, and 184 files fewer)
    'heroes': ['assets/sprites/heroes-hd'],
}
PACK_TYPES = {'.avif': 'image/avif', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
              '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp'}

def src_hash(root):
    """Same fingerprint as tools/src-hash.mjs (line endings ignored)."""
    src = os.path.join(root, 'src')
    files = []
    for dirpath, _, names in os.walk(src):
        for n in names:
            files.append(os.path.relpath(os.path.join(dirpath, n), src).replace(os.sep, '/'))
    h = hashlib.sha256()
    for rel in sorted(files):
        h.update((rel + '\n').encode())
        with open(os.path.join(src, rel), encoding='utf-8', newline='') as f:
            h.update(f.read().replace('\r\n', '\n').encode())
        h.update(b'\n\0\n')
    return h.hexdigest()


def skip(name, size):
    return (size < 200 * 1024
            or re.search(r'_(flee|cower)[BFN]\.png$', name, re.I)
            or re.match(r'^plx_(far|mid|near|fg)\.png$', name, re.I)
            or re.match(r'^warlord_', name, re.I)
            or name.lower() == 'earthwall-strip.png')

def _psnr(a, b):
    """How close b is to a (RGB, same size): higher is closer. Pillow only (no numpy)."""
    diff = ImageChops.difference(a, b)
    sq = sum(n * (i % 256) ** 2 for i, n in enumerate(diff.histogram()))
    mse = sq / (a.size[0] * a.size[1] * 3)
    return 99.0 if mse == 0 else 10 * math.log10(255 ** 2 / mse)

def jpeg(path, quality):
    """True if the PNG was replaced by a JPEG, or by a lossy WebP (same path).

    An opaque picture goes JPEG at --quality as ever. Since 1 January 2027 it is also saved as
    WebP (q94) and that is shipped instead, but only if it is smaller AND at least as close to the
    original as the JPEG would have been (measured on every picture): on the level art that is
    about 15% smaller for the same or better detail, which keeps the build under itch's 500 MB."""
    src = open(path, 'rb').read()
    with Image.open(io.BytesIO(src)) as im:
        rgba = im.convert('RGBA')
    if rgba.getchannel('A').getextrema()[0] < 250:
        return False  # has transparency: keep the PNG
    rgb = rgba.convert('RGB')
    out = io.BytesIO()
    rgb.save(out, 'JPEG', quality=quality)
    best = out.getvalue()
    if not NO_WEBP:
        w = io.BytesIO()
        rgb.save(w, 'WEBP', quality=94, method=6)
        if w.tell() < len(best):
            with Image.open(io.BytesIO(best)) as j, Image.open(io.BytesIO(w.getvalue())) as k:
                if _psnr(rgb, k.convert('RGB')) >= _psnr(rgb, j.convert('RGB')):
                    best = w.getvalue()
    if len(best) >= len(src) * 0.8:
        return False  # not worth it
    with open(path, 'wb') as f:
        f.write(best)
    return True

def webp(path):
    """True if the PNG was replaced by a lossless WebP (same path, same pixels)."""
    src = open(path, 'rb').read()
    if src[:4] != b'\x89PNG' or len(src) < 64 * 1024:
        return False
    with Image.open(io.BytesIO(src)) as im:
        im.load()
        if max(im.size) > 16383:
            return False  # past WebP's size limit
        mode = 'RGBA' if im.mode in ('RGBA', 'LA', 'P', 'PA') else 'RGB'
        img = im.convert(mode)
    out = io.BytesIO()
    img.save(out, 'WEBP', lossless=True, exact=True, quality=80, method=4)
    if out.tell() >= len(src) * 0.95:
        return False
    with open(path, 'wb') as f:
        f.write(out.getvalue())
    return True

# Character strips painted on black (enemies, heroes, folk). The game cuts the figure out
# in the browser by flooding the near-black background in from the edges
# (src/view/stripImporter.js backgroundMask; enemies with a cut-off as low as 3 since
# 28 November). A JPEG of such a sheet rings: the black around every outline and in the
# gaps between legs and arms turns into dark specks just above the cut-off, the flood
# stops short, and every figure gets a black rim (itch build of 30 November). So these are
# cut out here, on the original pixels, with the same rule as the game: the background
# becomes see-through (which the game always treats as background), and only then is the
# sheet saved small (lossy WebP, alpha kept exact). Dark pockets fully closed in by a
# figure (the gap under an arm) that are still pure background black go see-through too.
CUTOUT_DIRS = ('assets/enemies/strips', 'assets/sprites/strips', 'assets/sprites/npc')

def black_level(mx):
    """stripImporter.js blackLevel: just above the black along the sheet's edges."""
    W, H = mx.size
    px = mx.load()
    v = []
    for x in range(0, W, 2):
        for y in (0, 1, 2, H - 3, H - 2, H - 1):
            v.append(px[x, y])
    for y in range(0, H, 2):
        for x in (0, 1, 2, W - 3, W - 2, W - 1):
            v.append(px[x, y])
    v.sort()
    return max(3, min(14, v[int(len(v) * 0.9)] + 3))

def cutout(path, rel, quality):
    """True if a black-background strip was cut out and saved as see-through WebP."""
    if not rel.startswith(CUTOUT_DIRS):
        return False
    src = open(path, 'rb').read()
    with Image.open(io.BytesIO(src)) as im:
        im.load()
        if im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] < 250:
            return False  # already see-through
        rgb = im.convert('RGB')
    W, H = rgb.size
    if max(W, H) > 16383 or W < 8 or H < 8:
        return False
    if max(max(rgb.getpixel(c)) for c in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1))) > 24:
        return False  # not painted on black
    r, g, b = rgb.split()
    mx = ImageChops.lighter(ImageChops.lighter(r, g), b)
    # enemies: bgLevel 'auto' (BootScene); everyone else: the importer's default 14
    level = black_level(mx) if rel.startswith('assets/enemies/') else 14
    m = mx.point(lambda v: 0 if v < level else 255)
    p = m.load()
    for x in range(W):
        for y in (0, H - 1):
            if p[x, y] == 0:
                ImageDraw.floodfill(m, (x, y), 128, thresh=0)
    for y in range(H):
        for x in (0, W - 1):
            if p[x, y] == 0:
                ImageDraw.floodfill(m, (x, y), 128, thresh=0)
    # closed-in pockets of pure background black: any left-over dark region holding a
    # solid 9x9 block of it (paint never is that flat; a speck in the shading is smaller)
    pure = min(level, 6)
    blocks = ImageChops.multiply(m.point(lambda v: 255 if v == 0 else 0),
                                 mx.point(lambda v: 255 if v < pure else 0)).filter(ImageFilter.MinFilter(9))
    data = blocks.tobytes()
    i = data.find(b'\xff')
    while i >= 0:
        xy = (i % W, i // W)
        if p[xy] == 0:
            ImageDraw.floodfill(m, xy, 128, thresh=0)
        i = data.find(b'\xff', i + 1)
    alpha = m.point(lambda v: 0 if v == 128 else 255)
    black = Image.new('RGB', (W, H))
    rgba = Image.composite(rgb, black, alpha)
    rgba.putalpha(alpha)
    out = io.BytesIO()
    rgba.save(out, 'WEBP', quality=quality, alpha_quality=100, method=4)
    if out.tell() >= len(src):
        rgba.save(out := io.BytesIO(), 'WEBP', lossless=True, exact=False, method=4)
    with open(path, 'wb') as f:
        f.write(out.getvalue())
    return True

# The level art (assets/env, minus the parallax layers) as WebP with the see-through edges
# kept exact but the colour lossy at q93: lossless left the build over itch's 500 MB
# (30 November, 532 MB -> 469 MB). Opaque level art still goes JPEG first.
def env_webp(path, rel):
    if not rel.startswith('assets/env/') or re.match(r'^plx_', os.path.basename(rel), re.I) \
            or rel.startswith('assets/env/parallax/'):
        return False
    src = open(path, 'rb').read()
    if src[:4] != b'\x89PNG' or len(src) < 64 * 1024:
        return False
    with Image.open(io.BytesIO(src)) as im:
        im.load()
        if max(im.size) > 16383:
            return False
        img = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P', 'PA') else 'RGB')
    out = io.BytesIO()
    img.save(out, 'WEBP', quality=93, alpha_quality=100, exact=True, method=4)
    if out.tell() >= len(src) * 0.95:
        return False
    with open(path, 'wb') as f:
        f.write(out.getvalue())
    return True

# Character strips that were painted see-through already (the finisher poses: impaled,
# throat, scruff, fly...) skip the cut-out above and would otherwise go lossless: 125 MB
# on 18 December, over itch's 500 MB. Saved like the cut-outs instead: lossy colour, exact
# alpha. Not the flee/cower strips (magenta markers) or the other exceptions in skip().
def strip_webp(path, rel, quality):
    if not rel.startswith(CUTOUT_DIRS) or skip(os.path.basename(rel), 1 << 30):
        return False
    src = open(path, 'rb').read()
    if src[:4] != b'\x89PNG' or len(src) < 64 * 1024:
        return False
    with Image.open(io.BytesIO(src)) as im:
        im.load()
        if max(im.size) > 16383:
            return False
        img = im.convert('RGBA')
    out = io.BytesIO()
    img.save(out, 'WEBP', quality=quality, alpha_quality=100, method=4)
    if out.tell() >= len(src) * 0.95:
        return False
    with open(path, 'wb') as f:
        f.write(out.getvalue())
    return True


# The heroes' HD sheets (assets/sprites/heroes-hd, 184 of them) were lossless WebP: 75 MB, too
# much for itch's 500 MB once the game grew (1 January 2027). Lossy WebP dulls their gold trim
# and red cloth (WebP always halves the colour detail), so they go AVIF with full colour detail
# (4:4:4) at q90 instead: half the size, no visible change even at 4x zoom (about 46 dB against
# the original over a background, alpha within 14/255 and no new visible pixels). They ride in
# the 'heroes' pack, which hands the game each sheet as image/avif. Needs a Pillow with AVIF
# (11.3 or newer: pip install -U pillow); without it they stay lossless WebP.
AVIF_DIRS = ('assets/sprites/heroes-hd/', 'assets/npcs/')  # (the story's people: 'people' pack, 9 MB less)
# (only folders that are packed: a loose .png holding AVIF would depend on the browser sniffing it)
try:
    from PIL import features as _features
    HAS_AVIF = bool(_features.check('avif'))
except Exception:
    HAS_AVIF = False

def hero_avif(path, rel):
    if not HAS_AVIF or not rel.startswith(AVIF_DIRS):
        return False
    src = open(path, 'rb').read()
    with Image.open(io.BytesIO(src)) as im:
        im.load()
        img = im.convert('RGBA')
    out = io.BytesIO()
    img.save(out, 'AVIF', quality=90, subsampling='4:4:4', speed=6)
    if out.tell() >= len(src):
        return False
    with open(path, 'wb') as f:
        f.write(out.getvalue())
    return True

def shrink_one(job):
    """Shrink one PNG of the stage in place (run in a worker process). Returns the counts."""
    p, rel, quality, no_webp = job
    global NO_WEBP
    NO_WEBP = no_webp
    name = os.path.basename(p)
    size = os.path.getsize(p)
    c = {'before': size, 'after': 0, 'cutouts': 0, 'n': 0, 'shrunk': 0, 'webps': 0, 'avifs': 0, 'log': []}
    if not no_webp:
        try:
            if hero_avif(p, rel):
                c['avifs'] = 1
                c['after'] = os.path.getsize(p)
                return c
        except Exception as e:
            c['log'].append(f'  kept {name} (no AVIF): {e}')
    if not no_webp:
        try:
            if cutout(p, rel, max(quality, 88)):
                c['cutouts'] = 1
                c['after'] = os.path.getsize(p)
                return c
        except Exception as e:
            c['log'].append(f'  kept {name} uncut: {e}')
    if not skip(name, size):
        try:
            if jpeg(p, quality):
                c['n'] = 1
        except Exception as e:
            c['log'].append(f'  kept {name}: {e}')
    # every PNG still a PNG (cut-outs with transparency, the exceptions above) gets a
    # lossless re-save: same pixels, about 7% smaller, which keeps the build under
    # itch's 500 MB unpacked limit (Nick, 2026-11-03)
    try:
        src = open(p, 'rb').read()
        if src[:4] == b'\x89PNG' and len(src) >= 64 * 1024:
            with Image.open(io.BytesIO(src)) as im:
                im.load()
                out = io.BytesIO()
                im.save(out, 'PNG', optimize=True)
            if out.tell() < len(src):
                with open(p, 'wb') as f:
                    f.write(out.getvalue())
                c['shrunk'] = 1
    except Exception as e:
        c['log'].append(f'  kept {name} as is: {e}')
    # a see-through PNG saved as WebP under the same name. Browsers go by the file's
    # contents, not its name (the JPEG pass above relies on the same thing).
    if not no_webp:
        try:
            if env_webp(p, rel) or strip_webp(p, rel, max(quality, 88)) or webp(p):
                c['webps'] = 1
        except Exception as e:
            c['log'].append(f'  kept {name} as PNG: {e}')
    c['after'] = os.path.getsize(p)
    return c

def sniff(data, name):
    if data[:4] == b'\x89PNG':
        return 'image/png'
    if data[:3] == b'\xff\xd8\xff':
        return 'image/jpeg'
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'image/webp'
    if data[4:12] in (b'ftypavif', b'ftypavis'):
        return 'image/avif'
    return PACK_TYPES.get(os.path.splitext(name)[1].lower(), 'application/octet-stream')


def main():
    packed = {f + '/' for fs in PACKS.values() for f in fs}
    for d in AVIF_DIRS:
        assert d in packed, f'{d} goes AVIF, so it must be in a pack (PACKS)'
    ap = argparse.ArgumentParser()
    ap.add_argument('--quality', type=int, default=93)
    ap.add_argument('--jobs', type=int, default=0, help='worker processes (default: one per core)')
    ap.add_argument('--no-webp', action='store_true',
                    help='keep see-through PNGs as PNG (bigger build; for testing old browsers)')
    args = ap.parse_args()

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    release = os.path.join(root, 'release')
    stage = os.path.join(release, 'stage')
    zip_path = os.path.join(release, 'blood-axe-web.zip')

    if os.path.isdir(stage):
        shutil.rmtree(stage)
    os.makedirs(stage)

    # stamp the build time (online play compares it: net/Link.js handshake)
    with open(os.path.join(root, 'index.html'), encoding='utf-8') as f:
        html = f.read()
    stamp = int(time.time() * 1000)
    if 'window.BUILD_TIME = 0;' not in html:
        raise SystemExit('index.html has no "window.BUILD_TIME = 0;" to stamp')
    html = html.replace('window.BUILD_TIME = 0;', f'window.BUILD_TIME = {stamp};')

    # Ship the one-file bundle dist/game.js (tools/bundle-game.mjs) instead of the ~190 files
    # of src/, which keeps the build under itch's 1000-file limit. Only if it was bundled
    # from this exact src/; otherwise fall back to src/ and say so.
    bundle = os.path.join(root, 'dist', 'game.js')
    use_bundle = False
    if os.path.exists(bundle):
        with open(bundle, encoding='utf-8') as f:
            first = f.readline().strip()
        use_bundle = first == f'// src-hash: {src_hash(root)}'
        if not use_bundle:
            print('WARNING: dist/game.js is older than src/ (re-run: npm run bundle). Shipping src/ instead.')
    if use_bundle:
        if 'src="src/main.js"' not in html:
            raise SystemExit('index.html has no src="src/main.js" to point at the bundle')
        html = html.replace('src="src/main.js"', 'src="game.js"')
        shutil.copy2(bundle, os.path.join(stage, 'game.js'))
        print('code: dist/game.js (one file)')
    for d in (('lib', 'assets') if use_bundle else ('src', 'lib', 'assets')):
        shutil.copytree(os.path.join(root, d), os.path.join(stage, d),
                        ignore=shutil.ignore_patterns('incoming'))
    # BootScene reads this palette at runtime when it cuts the character strips.
    os.makedirs(os.path.join(stage, 'tools', 'sprite-pipeline'))
    shutil.copy2(os.path.join(root, 'tools', 'sprite-pipeline', 'palette.png'),
                 os.path.join(stage, 'tools', 'sprite-pipeline', 'palette.png'))

    # web-sized copies that replace the originals in the build only (the repo keeps the
    # originals): tools/release-media/<same path>. The opening cinematic is re-encoded from
    # 10.6 to 5.6 Mbit/s (ffmpeg -c:v libx264 -preset slow -crf 25 -movflags +faststart),
    # which looks the same and saves 26 MB of itch's 500 MB. Re-make it if the film changes.
    # The music tracks that were 320 kbps are re-encoded to LAME VBR -V2 (about 190 kbps, which
    # sounds the same): ffmpeg -i in.mp3 -c:a libmp3lame -q:a 2 out.mp3. 18 MB less (1 January 2027).
    media = os.path.join(root, 'tools', 'release-media')
    # each web copy names the original it was made from (sources.json: its SHA-256). A changed
    # original ships as it is until its web copy is made again (the opening film was changed on
    # 13 December 2026 and the itch build kept showing the old one's ending, because the check
    # used to go by file dates, which a git checkout doesn't keep)
    with open(os.path.join(media, 'sources.json'), encoding='utf-8') as f:
        sources = json.load(f)
    for dirpath, _, files in os.walk(media):
        for name in files:
            if name == 'sources.json':
                continue
            rel = os.path.relpath(os.path.join(dirpath, name), media).replace(os.sep, '/')
            orig = os.path.join(root, rel)
            if not os.path.exists(orig):
                print(f'  release-media/{rel} has no original any more: skipped')
                continue
            with open(orig, 'rb') as f:
                digest = hashlib.sha256(f.read()).hexdigest()
            if sources.get(rel) != digest:
                print(f'  WARNING: {rel} changed after its web copy was made: shipping the new original '
                      '(make the web copy again and put its original\'s SHA-256 in tools/release-media/sources.json)')
            else:
                shutil.copy2(os.path.join(dirpath, name), os.path.join(stage, rel))
                print(f'web copy: {rel}')

    # leave out what the game never loads: unused art and every note/readme (licence and
    # credit .txt files stay)
    dropped = 0
    for rel in DROP:
        p = os.path.join(stage, rel)
        if os.path.isdir(p):
            dropped += sum(len(fs) for _, _, fs in os.walk(p))
            shutil.rmtree(p)
        elif os.path.exists(p):
            os.remove(p)
            dropped += 1
    for dirpath, _, files in os.walk(os.path.join(stage, 'assets')):
        for name in files:
            if name.lower().endswith('.md'):
                os.remove(os.path.join(dirpath, name))
                dropped += 1
    print(f'{dropped} unused files left out')

    # Shrink every PNG, one worker per processor core (about 4x faster than one at a time).
    jobs = []
    for dirpath, _, files in os.walk(os.path.join(stage, 'assets')):
        for name in files:
            if name.lower().endswith('.png'):
                p = os.path.join(dirpath, name)
                jobs.append((p, os.path.relpath(p, stage).replace(os.sep, '/'), args.quality, args.no_webp))
    tot = {'before': 0, 'after': 0, 'cutouts': 0, 'n': 0, 'shrunk': 0, 'webps': 0, 'avifs': 0}
    with ProcessPoolExecutor(max_workers=args.jobs or None) as pool:
        for i, c in enumerate(pool.map(shrink_one, jobs, chunksize=4), 1):
            for line in c['log']:
                print(line)
            for k in tot:
                tot[k] += c[k]
            if i % 200 == 0:
                print(f'  {i} / {len(jobs)} pictures', flush=True)
    print(f"{tot['cutouts']} black-backed strips cut out (see-through WebP), {tot['shrunk']} PNGs losslessly shrunk, {tot['webps']} saved as WebP, {tot['avifs']} hero sheets as AVIF")
    if not HAS_AVIF and not args.no_webp:
        print('WARNING: this Pillow has no AVIF, so the hero sheets stay lossless WebP (75 MB). pip install -U pillow')
    print(f"{tot['n']} PNGs re-encoded: {tot['before'] / 2**20:.1f} MB -> {tot['after'] / 2**20:.1f} MB")

    # glue the PACKS folders into one file each (see PACKS at the top)
    pack_index = {}
    os.makedirs(os.path.join(stage, 'assets', 'packs'), exist_ok=True)
    for pack, folders in PACKS.items():
        rel_file = f'assets/packs/{pack}.pack'
        entries, offset = {}, 0
        with open(os.path.join(stage, rel_file), 'wb') as out:
            for folder in folders:
                d = os.path.join(stage, folder)
                if not os.path.isdir(d):
                    continue
                for name in sorted(os.listdir(d)):
                    p = os.path.join(d, name)
                    ext = os.path.splitext(name)[1].lower()
                    if not os.path.isfile(p) or ext not in PACK_TYPES:
                        continue  # licences, credits: stay as they are
                    data = open(p, 'rb').read()
                    out.write(data)
                    entries[f'{folder}/{name}'] = [offset, len(data), sniff(data, name)]
                    offset += len(data)
                    os.remove(p)
        pack_index[pack] = {'file': rel_file, 'entries': entries}
        print(f'pack {rel_file}: {len(entries)} files, {offset / 2**20:.1f} MB')

    with open(os.path.join(root, 'tools', 'asset-packs.js'), encoding='utf-8') as f:
        pack_js = f.read()
    marker = '<script type="module"'
    if marker not in html:
        raise SystemExit('index.html has no <script type="module"> to put the asset-pack loader before')
    # Before the script that starts the game. Since 25 December 2026 index.html writes that
    # <script type="module"> from inside another script (the play-link host), so go back to the
    # <script> it sits in: pasted into the middle of it, the packs broke that script and no pack
    # was ever read (every sound, level picture and effect missing).
    at = html.index(marker)
    opened, closed = html.rfind('<script', 0, at), html.rfind('</script>', 0, at)
    if opened > closed:
        at = opened
    html = (html[:at] + '<script>window.ASSET_PACKS = ' + json.dumps(pack_index, separators=(',', ':'))
            + ';</script>\n  <script>\n' + pack_js + '</script>\n  ' + html[at:])
    with open(os.path.join(stage, 'index.html'), 'w', encoding='utf-8', newline='') as f:
        f.write(html)

    count = sum(len(files) for _, _, files in os.walk(stage))
    total_mb = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(stage) for f in fs) / 2**20
    print(f'{count} files (itch limit {ITCH_FILE_LIMIT}), {total_mb:.0f} MB unpacked (itch limit {ITCH_SIZE_LIMIT_MB} MB)')
    if count > ITCH_FILE_LIMIT:
        raise SystemExit(f'STOP: {count} files is over itch\'s {ITCH_FILE_LIMIT}-file limit; itch would '
                         'refuse to unpack this zip. Bundle the code (npm run bundle) or add folders to PACKS.')
    if total_mb > ITCH_SIZE_LIMIT_MB:
        raise SystemExit(f'STOP: {total_mb:.0f} MB is over itch\'s {ITCH_SIZE_LIMIT_MB} MB limit; lower --quality.')

    if os.path.exists(zip_path):
        os.remove(zip_path)
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for dirpath, _, files in os.walk(stage):
            for name in sorted(files):
                p = os.path.join(dirpath, name)
                z.write(p, os.path.relpath(p, stage).replace(os.sep, '/'))
    print(f'zip: {os.path.getsize(zip_path) / 2**20:.1f} MB  ({zip_path})')
    print(f'BUILD_TIME {stamp}')


if __name__ == '__main__':  # (the worker processes import this file: the build itself must not run again in them)
    main()
