// levelArt.js — Loads and prepares the campaign levels' painted art (data/levelArt.js), and
// draws it for a level's backdrop. Whatever isn't painted yet is simply absent: the
// backdrops ask `has()` and draw their own stand-in instead.

import { layFlat } from './floorDepth.js';
import { SETTINGS } from '../config/settings.js';
import { DEPTH } from './depths.js';
import { LEVEL_ART, SPRITE_SHEETS } from '../data/levelArt.js';
import { keyFigure, keyLayer, makeSeamless } from './envArt.js';
import { importFxStrip } from './stripImporter.js';

// the painted figures that loaded (data/levelArt.js SPRITE_SHEETS): name -> { key, count, fw, fh }
export const SPRITES = {};
// all of these painted? (a creature switches over only once every sheet it needs is in)
export const haveSprites = (...names) => names.every((n) => SPRITES[n]);

const src = (theme, name) => `lvlsrc-${theme}-${name}`;
export const artKey = (theme, name) => `lvl-${theme}-${name}`;

export function preloadLevelArt(scene) {
  for (const [theme, A] of Object.entries(LEVEL_ART)) {
    const load = (name, file) => scene.load.image(src(theme, name), `${A.dir}${file}`);
    for (const L of A.layers ?? []) load(L.name, `${L.name}.png`);
    if (A.wall) load('wall', 'wall.png');
    for (const w of A.wallMore ?? []) load(w, `${w}.png`);
    if (A.ground) load('ground', 'ground.png');
    for (const p of A.pieces ?? []) load(p, `${p}.png`);
    // (whole pictures, nothing to cut out: loaded straight under the name they're drawn by)
    for (const [k, file] of Object.entries(A.pictures ?? {})) scene.load.image(artKey(theme, k), `${A.dir}${file}`);
    for (const [k, p] of Object.entries(A.props ?? {})) load(`prop-${k}`, p.file);
    for (const [k, s] of Object.entries(A.strips ?? {})) load(`strip-${k}`, s.file);
    for (const k of Object.keys(A.surfaces ?? {})) load(`surf-${k}`, `surf_${k}.png`);
    for (const k of Object.keys(A.tiles ?? {})) load(`tile-${k}`, `tile_${k}.png`);
  }
  for (const [name, S] of Object.entries(SPRITE_SHEETS)) scene.load.image(`sprsrc-${name}`, S.file);
}

// (a missing file is expected: it simply hasn't been painted yet)
export const isLevelArtKey = (key) => key?.startsWith('lvlsrc-') || key?.startsWith('lvl-') || key?.startsWith('sprsrc-');

// Cut out, made seamless, split: every painted piece that loaded. Returns the keys made.
export function buildLevelArt(scene) {
  const made = [];
  const T = scene.textures;
  const keyed = (from, kind) => (kind === 'opaque' ? T.get(from).getSourceImage() : keyLayer(T.get(from).getSourceImage(), kind));
  const add = (key, canvas) => { if (T.exists(key)) T.remove(key); T.addCanvas(key, canvas); made.push(key); };
  // a canvas of part of an image
  const part = (img, x, w, y = 0, h = img.height) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h); return c; };
  for (const [theme, A] of Object.entries(LEVEL_ART)) {
    const have = (name) => T.exists(src(theme, name));
    try {
      for (const L of A.layers ?? []) {
        if (!have(L.name)) continue;
        const tmp = `${src(theme, L.name)}-cut`;
        if (T.exists(tmp)) T.remove(tmp);
        T.addCanvas(tmp, L.key === 'opaque' ? part(T.get(src(theme, L.name)).getSourceImage(), 0, T.get(src(theme, L.name)).getSourceImage().width) : keyed(src(theme, L.name), L.key));
        if (makeSeamless(scene, tmp, artKey(theme, L.name), 0.08)) made.push(artKey(theme, L.name));
      }
      // more rows of houses (`wallMore`, Nick's level 1 review 2026-11-03): the back wall
      // runs through every painted row in turn, cross-faded where one meets the next, so the
      // street doesn't repeat every few houses
      if (A.wall && have('wall') && (A.wallMore ?? []).some(have)) {
        const rows = ['wall', ...A.wallMore.filter(have)].map((n) => keyLayer(T.get(src(theme, n)).getSourceImage(), 'magenta'));
        // (one texture no wider than 4096, what every graphics card takes: the rows are drawn
        // at about the size the game shows them anyway)
        add(artKey(theme, 'wall'), chainSeamless(rows, A.wallFade ?? 0.06, 4096));
      }
      for (const [name, kind] of [['wall', 'magenta'], ['ground', 'opaque']]) {
        if (!A[name] || !have(name) || made.includes(artKey(theme, name))) continue;
        const tmp = `${src(theme, name)}-cut`;
        if (T.exists(tmp)) T.remove(tmp);
        const img = T.get(src(theme, name)).getSourceImage();
        T.addCanvas(tmp, kind === 'opaque' ? part(img, 0, img.width) : keyLayer(img, kind));
        if (makeSeamless(scene, tmp, artKey(theme, name), 0.08)) made.push(artKey(theme, name));
      }
      for (const [k, L] of Object.entries(A.tiles ?? {})) {
        if (!have(`tile-${k}`)) continue;
        const tmp = `${src(theme, `tile-${k}`)}-cut`;
        if (T.exists(tmp)) T.remove(tmp);
        const img = T.get(src(theme, `tile-${k}`)).getSourceImage();
        T.addCanvas(tmp, L.key === 'magenta' ? keyLayer(img, 'magenta') : part(img, 0, img.width));
        if (makeSeamless(scene, tmp, artKey(theme, `tile-${k}`), 0.08)) made.push(artKey(theme, `tile-${k}`));
      }
      for (const k of Object.keys(A.pictures ?? {})) if (T.exists(artKey(theme, k))) made.push(artKey(theme, k));
      for (const p of A.pieces ?? []) if (have(p)) add(artKey(theme, p), keyed(src(theme, p), 'magenta'));
      for (const [k, p] of Object.entries(A.props ?? {})) {
        if (!have(`prop-${k}`)) continue;
        const sourceKey = src(theme, `prop-${k}`);
        const c = p.alpha ? (() => { const im = T.get(sourceKey).getSourceImage(); return part(im, 0, im.width); })() : keyed(sourceKey, 'magenta'); // (cut out already: onto a canvas as it is)
        const tex = p.texture ?? `prop-${k}`;
        if (p.pair) { add(tex, part(c, 0, Math.floor(c.width / 2))); add(`${tex}-broken`, part(c, Math.floor(c.width / 2), Math.floor(c.width / 2))); } else add(tex, c);
      }
      for (const [k, s] of Object.entries(A.strips ?? {})) {
        if (!have(`strip-${k}`)) continue;
        const c = s.key === 'figure' ? keyFigure(T.get(src(theme, `strip-${k}`)).getSourceImage()) : keyed(src(theme, `strip-${k}`), s.key ?? 'black');
        if (s.grade) gradeSheet(c, s.grade);
        const w = Math.floor(c.width / s.frames);
        // (trim: the rows any frame uses, cut the same for all so they stay in step)
        const [y0, y1] = s.trim ? usedRows(c) : [0, c.height];
        for (let i = 0; i < s.frames; i++) add(`${k}-${i}`, part(c, i * w, w, y0, y1 - y0));
      }
      for (const k of Object.keys(A.surfaces ?? {})) {
        if (!have(`surf-${k}`)) continue;
        const img = T.get(src(theme, `surf-${k}`)).getSourceImage();
        add(artKey(theme, `surf-${k}`), A.surfaces[k].key === 'magenta' ? keyLayer(img, 'magenta') : part(img, 0, img.width));
      }
    } catch (err) {
      console.warn(`[boot] level art for ${theme} failed`, err);
    }
  }
  for (const [name, S] of Object.entries(SPRITE_SHEETS)) {
    if (!T.exists(`sprsrc-${name}`)) continue;
    try {
      const { canvas, count, fw, fh, outCols } = importFxStrip(T.get(`sprsrc-${name}`).getSourceImage(), { frames: S.frames, columns: S.columns, rows: S.rows, outCols: S.columns, height: S.height, bg: S.bg ?? 'black', centre: S.centre });
      if (S.grade) gradeSheet(canvas, S.grade);
      if (S.sharpen !== 0 && !NO_SHARPEN.test(name)) sharpenSheet(canvas, S.sharpen ?? 0.9);
      const key = `spr-${name}`;
      if (T.exists(key)) T.remove(key);
      const tex = T.addCanvas(key, canvas);
      for (let i = 0; i < count; i++) tex.add(`f${i}`, 0, (i % outCols) * fw, Math.floor(i / outCols) * fh, fw, fh);
      SPRITES[name] = { key, count, fw, fh };
      made.push(key);
    } catch (err) {
      console.warn(`[boot] sprite sheet ${name} failed`, err);
    }
  }
  return made;
}

// The rows of a cut-out canvas that have anything solid in them: [first, last + 1], with a
// few px to spare (for a strip's frames: the empty sky above and ground below cut away).
function usedRows(canvas) {
  const W = canvas.width; const H = canvas.height;
  const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  let y0 = H; let y1 = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 128) { if (y < y0) y0 = y; y1 = y; break; }
  }
  if (y1 < y0) return [0, H];
  return [Math.max(0, y0 - 6), Math.min(H, y1 + 7)];
}

// A sheet painted softer and duller than the heroes, graded to sit with them: more
// contrast and colour, a dark ink line round the figure (the heroes' strips have one), and
// a pale rim of light along the edges that face the sky.
//   grade: { contrast, saturation, outline (px, at the sheet's size), rim (0..1) }
// The painted people and animals (villagers, prisoners, Nicholas, hounds, horses...) came out
// of ChatGPT softer than the heroes, whose sheets measure ~85-95 on the edge-detail score in
// tools/sharpen-vexa-oryn-hd.py; most of these were 20-55 (Nick, 2026-12-07: "anything
// blurry or less detailed needs to be brought up to the same quality as the main characters").
// An alpha-weighted unsharp mask at cut time, the same as the heroes' sheets were given
// (tools/sharpen-rurik-hd.py): `amount` of the detail the blur takes away is added back.
// Effects (bolts, the shock wave) are left soft. A sheet can opt out with `sharpen: 0`.
const NO_SHARPEN = /^(scorpion-bolt|earthbreaker-wave)$/;
export function sharpenSheet(canvas, amount = 0.9, radius = 1.2) {
  const W = canvas.width; const H = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!W || !H || !('filter' in ctx)) return;
  // (premultiplied blur: draw blurred, so see-through edges don't bleed dark into the figure)
  const b = document.createElement('canvas'); b.width = W; b.height = H;
  const bctx = b.getContext('2d', { willReadFrequently: true });
  bctx.filter = `blur(${radius}px)`; bctx.drawImage(canvas, 0, 0); bctx.filter = 'none';
  const img = ctx.getImageData(0, 0, W, H); const d = img.data;
  const bl = bctx.getImageData(0, 0, W, H).data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3]; const ba = bl[i + 3];
    if (a < 8 || ba < 8) continue;
    for (let c = 0; c < 3; c++) {
      const v = d[i + c] + amount * (d[i + c] - bl[i + c]);
      d[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function gradeSheet(canvas, { contrast = 1, saturation = 1, gain = 1, outline = 0, rim = 0 }) {
  const W = canvas.width; const H = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 110;
  const inside = new Uint8Array(W * H);
  for (let p = 0; p < W * H; p++) inside[p] = d[p * 4 + 3] > 110 ? 1 : 0;
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x; const i = p * 4;
    if (!d[i + 3]) continue;
    let r = d[i]; let g = d[i + 1]; let b = d[i + 2];
    const L = 0.3 * r + 0.59 * g + 0.11 * b;
    r = L + (r - L) * saturation; g = L + (g - L) * saturation; b = L + (b - L) * saturation;
    r *= gain; g *= gain; b *= gain;
    r = (r - 110) * contrast + 110; g = (g - 110) * contrast + 110; b = (b - 110) * contrast + 110;
    // the rim: open sky (no figure) just above him, or up and to the side
    if (rim && inside[p]) {
      let open = 0;
      for (let k = 1; k <= 3; k++) if (!solid(x, y - k) || !solid(x - k, y - k)) { open = 4 - k; break; }
      if (open) { const a = rim * open / 3; r += (255 - r) * a * 0.55; g += (245 - g) * a * 0.5; b += (225 - b) * a * 0.45; }
    }
    d[i] = clamp(r); d[i + 1] = clamp(g); d[i + 2] = clamp(b);
  }
  if (outline) {
    // (ink just outside the figure, from the shape as it was)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x;
      if (inside[p]) continue;
      let near = false;
      for (let dy = -outline; dy <= outline && !near; dy++) for (let dx = -outline; dx <= outline; dx++) {
        if (dx * dx + dy * dy > outline * outline + 0.5) continue;
        const qx = x + dx; const qy = y + dy;
        if (qx >= 0 && qy >= 0 && qx < W && qy < H && inside[qy * W + qx]) { near = true; break; }
      }
      if (near) { const i = p * 4; const a = d[i + 3]; d[i] = 18; d[i + 1] = 12; d[i + 2] = 10; d[i + 3] = Math.max(a, 215); }
    }
  }
  ctx.putImageData(img, 0, 0);
}

// Pictures of the same height laid end to end into one strip that tiles: each fades in over
// the last `frac` of the one before it, and the first over the last (the wrap).
function chainSeamless(imgs, frac, maxW = Infinity) {
  const wide = imgs.reduce((a, im) => a + (im.width / im.height) * (1 - frac), 0); // (width per pixel of height)
  const h = Math.min(imgs[0].height, Math.floor(maxW / wide) - 2);
  const fit = imgs.map((im) => { // (the same height as the first)
    if (im.height === h) return im;
    const c = document.createElement('canvas'); c.width = Math.round(im.width * h / im.height); c.height = h;
    c.getContext('2d').drawImage(im, 0, 0, c.width, h); return c;
  });
  const ov = Math.round(fit[0].width * frac);
  const W = fit.reduce((a, im) => a + im.width - ov, 0);
  const out = document.createElement('canvas'); out.width = W; out.height = h;
  const ctx = out.getContext('2d');
  // a picture with its left `ov` fading in from nothing
  const fadedIn = (im) => {
    const c = document.createElement('canvas'); c.width = im.width; c.height = h;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    // (one fill over the whole picture: under destination-in, whatever a fill doesn't cover is cleared)
    const g = x.createLinearGradient(0, 0, im.width, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(ov / im.width, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    x.fillStyle = g; x.fillRect(0, 0, im.width, h);
    return c;
  };
  let x = 0;
  fit.forEach((im, i) => {
    if (i === 0) ctx.drawImage(im, 0, 0);
    else { ctx.clearRect(x + ov, 0, im.width - ov, h); ctx.drawImage(fadedIn(im), x, 0); }
    x += im.width - ov;
  });
  // the wrap: the last picture's tail, fading out, laid over the start
  const last = fit[fit.length - 1];
  const tail = document.createElement('canvas'); tail.width = ov; tail.height = h;
  const t = tail.getContext('2d'); t.drawImage(last, last.width - ov, 0, ov, h, 0, 0, ov, h);
  t.globalCompositeOperation = 'destination-in';
  const g = t.createLinearGradient(0, 0, ov, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  t.fillStyle = g; t.fillRect(0, 0, ov, h);
  ctx.drawImage(tail, 0, 0);
  return out;
}

// The painted pieces of one level's backdrop, ready to draw.
export class PaintedLevel {
  constructor(scene, theme, width) {
    this.scene = scene;
    this.theme = theme;
    this.width = width;
    this.A = LEVEL_ART[theme] ?? {};
  }

  has(name) { return this.scene.textures.exists(artKey(this.theme, name)); }
  get pad() { return SETTINGS.width * 2; }

  // a far layer: a strip repeating sideways, moving `scroll` x the camera
  layer(name, depth) {
    const L = this.A.layers.find((q) => q.name === name);
    let key = artKey(this.theme, name);
    const img = this.scene.textures.get(key).getSourceImage();
    const top = SETTINGS.world.floorTop - 50;
    const w = SETTINGS.width + this.pad * 2 + this.width * L.scroll;
    const s = L.height / img.height;
    // A strip that repeats sideways also wraps top to bottom, and drawn smooth its top edge
    // picks up a hairline of its own bottom row: the far hills' and pines' dark foot ruled a
    // line straight across the sky over them (Nick, 2026-12-07: "there's a line going through
    // the sky"). A cut-out layer gets a few clear rows above and below, so what wraps round
    // to its top edge is nothing (its foot is behind the wall and the road anyway)
    let pad = 0;
    if (L.key !== 'opaque') { pad = PAD_ROWS; key = paddedKey(this.scene, key, pad); }
    return this.scene.add.tileSprite(-this.pad, top - L.bottom - L.height - pad * s, w, L.height + pad * 2 * s, key).setOrigin(0)
      .setTileScale(s, s).setScrollFactor(L.scroll, 0.8).setDepth(depth);
  }

  // the street's back wall, along the whole level (or up to x1: where it opens out)
  wall(x1 = this.width) {
    const key = artKey(this.theme, 'wall');
    const img = this.scene.textures.get(key).getSourceImage();
    const h = this.A.wall.height;
    const top = SETTINGS.world.floorTop - 50;
    const s = h / img.height;
    // (clear rows over its rooftops and treetops, as layer(): no hairline of its foot over them)
    return this.scene.add.tileSprite(0, top - h + 8 - PAD_ROWS * s, x1, h + PAD_ROWS * s, paddedKey(this.scene, key, PAD_ROWS)).setOrigin(0).setTileScale(s, s).setDepth(DEPTH.floor - 1);
  }

  // a stretch of back wall of its own (data/levelArt.js `tiles`): repeating from x0 to x1,
  // its foot on the street's back edge. Returns false if it isn't painted.
  tile(name, x0, x1, depth = DEPTH.floor - 0.98) {
    if (!this.has(`tile-${name}`)) return false;
    const key = artKey(this.theme, `tile-${name}`);
    const img = this.scene.textures.get(key).getSourceImage();
    const { height: h, lift = 0 } = this.A.tiles[name]; // (lift: stood up on a raised floor)
    const top = SETTINGS.world.floorTop - 50;
    const s = h / img.height;
    return this.scene.add.tileSprite(x0, top - h + 8 - lift - PAD_ROWS * s, x1 - x0, h + PAD_ROWS * s, paddedKey(this.scene, key, PAD_ROWS)).setOrigin(0).setTileScale(s, s).setDepth(depth);
  }

  // the street itself, from the back wall down past the bottom of the screen
  ground() {
    const raw = this.scene.textures.get(artKey(this.theme, 'ground')).getSourceImage();
    const key = `${artKey(this.theme, 'ground')}-laid`; // (laid flat: view/floorDepth.js)
    if (!this.scene.textures.exists(key)) {
      const cv = document.createElement('canvas'); cv.width = raw.width; cv.height = raw.height;
      cv.getContext('2d').drawImage(raw, 0, 0);
      layFlat(cv, this.theme);
      this.scene.textures.addCanvas(key, cv);
    }
    const img = raw;
    const top = SETTINGS.world.floorTop - 50;
    const h = SETTINGS.height - top + 40;
    const s = h / img.height;
    return this.scene.add.tileSprite(0, top, this.width, h, key).setOrigin(0).setTileScale(s, s).setDepth(DEPTH.floor);
  }

  // a set piece standing on the street's back edge between x0 and x1 (its own height
  // follows its picture). Returns false if it isn't painted (draw the stand-in then).
  // `feather`: { left, right } shares of its width faded out at that edge, so a painting
  // with a hard edge melts into what's around it instead of ending on a straight line.
  // Without a `bottom` given, it stands with its painted foot (not the picture's empty margin
  // under it) 8px down on the street: a margin left it floating a hand above the street, the
  // back wall's own painted street showing under it as a second floor (Nick 2026-12-11,
  // "overlapping art that doesn't seam": the mill, the stables, the kennels...).
  piece(name, x0, x1, { depth = DEPTH.floor - 0.98, bottom, feather = null } = {}) {
    if (!this.has(name)) return false;
    const top = SETTINGS.world.floorTop - 50;
    const key = feather ? featheredKey(this.scene, artKey(this.theme, name), feather) : artKey(this.theme, name);
    const img = this.scene.add.image((x0 + x1) / 2, 0, key).setOrigin(0.5, 1).setDepth(depth);
    const sc = (x1 - x0) / img.width;
    img.setScale(sc);
    img.y = top + (bottom ?? 8 + footMargin(this.scene, artKey(this.theme, name)) * sc);
    return img;
  }
}

// How many clear rows a picture has under its painted foot (rows with almost nothing in
// them count as clear: a stray wisp of grass isn't a foot). Measured once per texture.
const FOOT = new Map();
export function footMargin(scene, key) {
  if (FOOT.has(key)) return FOOT.get(key);
  let pad = 0;
  try {
    const src = scene.textures.get(key).getSourceImage();
    const w = src.width; const h = src.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0);
    const px = ctx.getImageData(0, 0, w, h).data;
    const need = Math.max(5, w * 0.02);
    for (let y = h - 1; y > h * 0.6; y--) {
      let n = 0;
      for (let x = 0, i = y * w * 4 + 3; x < w; x++, i += 4) if (px[i] > 128) n++;
      if (n > need) break;
      pad++;
    }
  } catch { pad = 0; }
  FOOT.set(key, pad);
  return pad;
}

// A copy of a texture with its left / right edges faded to nothing (made once per look).
// A copy of a picture with `pad` clear rows above and below it, for a strip drawn repeating
// (PaintedLevel.layer, wall, tile): drawn from the clear rows above, its top edge can't pick
// up a hairline of its own foot, which the repeat wraps round to meet it
const PAD_ROWS = 4;
function paddedKey(scene, key, pad) {
  const out = `${key}-vpad${pad}`;
  const T = scene.textures;
  if (T.exists(out)) return out;
  const img = T.get(key).getSourceImage();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height + pad * 2;
  c.getContext('2d').drawImage(img, 0, pad);
  T.addCanvas(out, c);
  return out;
}

export function featheredKey(scene, key, { left = 0, right = 0, top = 0, bottom = 0 } = {}) {
  const out = `${key}-fade-${left}-${right}-${top}-${bottom}`;
  const T = scene.textures;
  if (T.exists(out)) return out;
  const img = T.get(key).getSourceImage();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  const fade = (x0, y0, x1, y1, w, h, x, y) => {
    const gr = ctx.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(x, y, w, h);
  };
  const W = c.width; const H = c.height;
  if (left) fade(0, 0, W * left, 0, W * left, H, 0, 0);
  if (right) fade(W, 0, W * (1 - right), 0, W * right, H, W * (1 - right), 0);
  if (top) fade(0, 0, 0, H * top, W, H * top, 0, 0);
  if (bottom) {
    // (eased, so the picture runs on into what's below it instead of dissolving on a band)
    const gr = ctx.createLinearGradient(0, H, 0, H * (1 - bottom));
    for (let k = 0; k <= 8; k++) { const t = k / 8; gr.addColorStop(t, `rgba(0,0,0,${(1 - t * t * (3 - 2 * t)).toFixed(3)})`); }
    ctx.fillStyle = gr; ctx.fillRect(0, H * (1 - bottom), W, H * bottom);
  }
  T.addCanvas(out, c);
  return out;
}
