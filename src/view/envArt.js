// envArt.js — Environment art: the high-res ground under the fight.
//
// The ground is a wide picture of the floor seen from the game's camera angle (far edge
// at the top, near edge at the bottom). It repeats left-to-right along the arena. AI art
// never tiles perfectly, so at load the right end is cross-faded into the left start,
// which makes the repeat seamless.
//
// GROUNDS lists the options (F3 in the arena cycles them while choosing).
// SETTINGS.ground.pick chooses which one the game uses.

export const GROUNDS = {
  cathedral: 'assets/env/options/ground-option1-cathedral.png',
  village: 'assets/env/options/ground-option2-village.png',
  castle: 'assets/env/options/ground-option3-castle.png',
  // the Burning Village's own pavings, one per part of the street (data/stageVillage.js
  // sections' `ground`; Nick's level 1 review, 2026-11-03)
  'v-square': 'assets/env/village/ground_square.jpg',
  'v-mill': 'assets/env/village/ground_mill.jpg',
  'v-stables': 'assets/env/village/ground_stables.jpg',
  'v-hall': 'assets/env/village/ground_hall.jpg',
  'v-church': 'assets/env/village/ground_church.jpg',
  // Gallows Wood's own floors, one per stretch of the road (data/stageWood.js sections'
  // `ground`; ChatGPT, 2026-11-24, tools/bake-floor.py: Nick, "the floor look has suffered").
  // (the blocked road at the end walks on the road's own)
  'w-road': 'assets/env/wood/ground_road.jpg',
  'w-tree': 'assets/env/wood/ground_tree.jpg',
  'w-carts': 'assets/env/wood/ground_carts.jpg',
  'w-ford': 'assets/env/wood/ground_ford.jpg',
  'w-convoy': 'assets/env/wood/ground_convoy.jpg',
  'w-kennels': 'assets/env/wood/ground_kennels.jpg',
  // Hollow Mountain's own floors, one per area (data/stageMine.js sections' `ground`; ChatGPT,
  // 2026-11-26, the level 3 masterplan's phase 3)
  'm-mouth': 'assets/env/mine/ground_mouth.jpg',
  'm-workings': 'assets/env/mine/ground_workings.jpg',
  'm-shaft': 'assets/env/mine/ground_shaft.jpg',
  'm-river': 'assets/env/mine/ground_river.jpg',
  'm-hall': 'assets/env/mine/ground_hall.jpg',
  'm-collapse': 'assets/env/mine/ground_collapse.jpg', // (the chase, all three stretches)
  'm-far': 'assets/env/mine/ground_far.jpg', // (out in the daylight on the far face)
  // the Iron Gates' own floors where the level opens out (data/stageGates.js sections' `ground`;
  // ChatGPT, 2026-11-27 polish pass): the gate yard, the burning lower town
  'g-yard': 'assets/env/gates/ground_yard.jpg',
  'g-town': 'assets/env/gates/ground_town.jpg',
  // The Black Keep's own floors, one per area (data/stageKeep.js sections' `ground`; ChatGPT,
  // 2026-11-27, level 6 round 3)
  'k-causeway': 'assets/env/keep/ground_causeway.jpg', // (and the Crown Walk, the battlements' stone)
  'k-muster': 'assets/env/keep/ground_muster.jpg',
  'k-cells': 'assets/env/keep/ground_cells.jpg',
  'k-forge': 'assets/env/keep/ground_forge.jpg', // (the Crucible Line and the Ash Mill)
  'k-crypt': 'assets/env/keep/ground_crypt.jpg',
  'k-spire': 'assets/env/keep/ground_spire.jpg',
  'k-scaffold': 'assets/env/keep/ground_scaffold.jpg',
  'k-throne': 'assets/env/keep/ground_throne.jpg',
};

// Make an image tile seamlessly left-to-right by blending its last `frac` into its start.
export function makeSeamless(scene, srcKey, outKey, frac = 0.12) {
  if (!scene.textures.exists(srcKey)) return false;
  const img = scene.textures.get(srcKey).getSourceImage();
  const w = img.width;
  const h = img.height;
  const ov = Math.round(w * frac);
  const out = document.createElement('canvas');
  out.width = w - ov;
  out.height = h;
  const ctx = out.getContext('2d');
  ctx.drawImage(img, 0, 0);
  // the overlap strip, fading from opaque (left) to transparent (right)
  const strip = document.createElement('canvas');
  strip.width = ov;
  strip.height = h;
  const sctx = strip.getContext('2d');
  sctx.drawImage(img, w - ov, 0, ov, h, 0, 0, ov, h);
  sctx.globalCompositeOperation = 'destination-in';
  const grad = sctx.createLinearGradient(0, 0, ov, 0);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, ov, h);
  ctx.drawImage(strip, 0, 0);
  if (scene.textures.exists(outKey)) scene.textures.remove(outKey);
  scene.textures.addCanvas(outKey, out);
  return true;
}

// The sky: a wide painted panorama behind everything, repeated with slow parallax.
export const SKY = 'assets/env/sky.png';
// The pillars: one picture holding a few pillar variants side by side on a transparent
// (or flat) background. They're cut apart at load and placed along the back wall.
export const PILLARS = 'assets/env/pillars.png';

export function preloadGrounds(scene) {
  for (const [name, file] of Object.entries(GROUNDS)) scene.load.image(`groundsrc-${name}`, file);
  scene.load.image('skysrc', SKY);
  scene.load.image('pillarsrc', PILLARS);
}

// Sky → 'sky' (seamless). Returns true when it's ready.
export function buildSky(scene) {
  return makeSeamless(scene, 'skysrc', 'sky', 0.1);
}

// Cut the pillar sheet into separate textures 'pillar-0', 'pillar-1', ...
// Returns how many were found.
export function buildPillars(scene) {
  if (!scene.textures.exists('pillarsrc')) return 0;
  const img = scene.textures.get('pillarsrc').getSourceImage();
  const w = img.width;
  const h = img.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  // No transparency? Key out the background colour (taken from the top-left corner).
  if (px[3] > 250) {
    const [br, bg, bb] = [px[0], px[1], px[2]];
    for (let i = 0; i < px.length; i += 4) {
      const d = Math.abs(px[i] - br) + Math.abs(px[i + 1] - bg) + Math.abs(px[i + 2] - bb);
      if (d < 60) px[i + 3] = 0;
      else if (d < 140) px[i + 3] = Math.round(255 * (d - 60) / 80); // soft edge
      if (!px[i + 3]) continue;
      // screen-colour spill on the edges → neutral
      if (bg > br && bg > bb) {
        // green screen: nothing in the art is greener than it is red or blue
        px[i + 1] = Math.min(px[i + 1], Math.max(px[i], px[i + 2]));
      } else if (px[i + 2] > px[i + 1] + 20 && px[i] > px[i + 1] + 20) {
        // magenta: purple-pink tint → neutral (blood/fire have little blue)
        px[i + 2] = px[i + 1];
      }
    }
    ctx.putImageData(data, 0, 0);
  }
  // Columns with (almost) nothing in them separate the pillars.
  const solid = new Array(w).fill(0);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y += 2) if (px[(y * w + x) * 4 + 3] > 40) solid[x]++;
  }
  const spans = [];
  let start = -1;
  for (let x = 0; x <= w; x++) {
    const on = x < w && solid[x] > 3;
    if (on && start < 0) start = x;
    if (!on && start >= 0) {
      if (x - start > w * 0.05) spans.push([start, x]); // ignore specks
      start = -1;
    }
  }
  spans.forEach(([x0, x1], i) => {
    let y0 = h;
    let y1 = 0;
    for (let y = 0; y < h; y++) {
      for (let x = x0; x < x1; x += 2) {
        if (px[(y * w + x) * 4 + 3] > 40) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); break; }
      }
    }
    const out = document.createElement('canvas');
    out.width = x1 - x0;
    out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    const key = `pillar-${i}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, out);
  });
  return spans.length;
}

export function buildGrounds(scene) {
  const ready = [];
  for (const name of Object.keys(GROUNDS)) {
    if (makeSeamless(scene, `groundsrc-${name}`, `ground-${name}`)) ready.push(name);
  }
  return ready;
}

// ------------------------------------------------------------ parallax layers

// A painted layer on a flat background colour: cut the colour away (soft edge) so only
// the shapes remain. kind: 'black' | 'magenta'. Returns a canvas.
//
// Magenta (Nick 2026-12-11, "overlapping art that doesn't seam"): the pixels along a cut are
// part painting, part magenta. The old cut only faded them by distance from magenta and
// pulled what stayed pink toward grey, which left a dark purple rim round every prop
// (bow strings drawn as purple lines, posts outlined in violet) and made the art read as
// pasted on. Now, within EDGE_BAND px of the background, each pixel is un-mixed: its alpha
// comes from how much magenta is in it, and the magenta share is taken back out of its
// colour, so the rim is the painting's own colour, faded. Art whose palette is itself
// purple (the Black Keep's colossus, plinth, conduits...) can't be told apart from the key
// that way, so it keeps the old cut (purpleArt).
const EDGE_BAND = 3;
export function keyLayer(img, kind) {
  const w = img.width;
  const h = img.height;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  const near = kind === 'magenta' ? magentaEdge(px, w, h) : null;
  for (let i = 0, p = 0; i < px.length; i += 4, p++) {
    const r = px[i]; const g = px[i + 1]; const b = px[i + 2];
    if (near && near[p]) {
      if (near[p] === 2) { px[i + 3] = 0; continue; }
      const k = Math.max(0, Math.min(r, b) - g) / 255;
      const A = 1 - k;
      if (A < 0.06) { px[i + 3] = 0; continue; }
      px[i] = Math.max(0, Math.min(255, Math.round((r - (1 - A) * 255) / A)));
      px[i + 1] = Math.min(255, Math.round(g / A));
      px[i + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - A) * 255) / A)));
      px[i + 3] = Math.round(px[i + 3] * A);
      continue;
    }
    let d;
    if (kind === 'magenta') d = Math.abs(r - 255) + g + Math.abs(b - 255);
    else d = r + g + b;
    if (d < 70) px[i + 3] = 0;
    else if (d < 170) px[i + 3] = Math.round(px[i + 3] * (d - 70) / 100);
    // (the magenta fringe left on soft edges: pull it toward grey)
    if (kind === 'magenta' && px[i + 3] && r > g + 40 && b > g + 40) { px[i] = px[i + 2] = Math.round((g + Math.min(r, b)) / 2); }
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

// The band along a magenta cut, for keyLayer: 2 = background (cut away), 1 = within
// EDGE_BAND px of it (un-mixed), 0 = inside the painting (left to the plain cut). Null when
// the painting's own colours are purple (see keyLayer), or there's no magenta in it.
function magentaEdge(px, w, h) {
  const n = w * h;
  const bg = new Uint8Array(n);
  let any = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const r = px[i]; const g = px[i + 1]; const b = px[i + 2];
    const d = Math.abs(r - 255) + g + Math.abs(b - 255);
    if (d < 70 || (Math.min(r, b) - g > 140 && Math.abs(r - b) < 70)) { bg[p] = 1; any++; }
  }
  if (!any) return null;
  let near = bg;
  for (let s = 0; s < EDGE_BAND; s++) {
    const m = near.slice();
    for (let p = 0; p < n; p++) {
      if (near[p]) continue;
      const x = p % w;
      if ((x > 0 && near[p - 1]) || (x < w - 1 && near[p + 1]) || (p >= w && near[p - w]) || (p < n - w && near[p + w])) m[p] = 1;
    }
    near = m;
  }
  // purpleArt: how much of the painting's inside is itself purple-ish
  let inside = 0; let purple = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    if (near[p] || !px[i + 3]) continue;
    inside++;
    if (Math.min(px[i], px[i + 2]) - px[i + 1] > 25) purple++;
  }
  if (inside && purple / inside > 0.03) return null;
  const out = new Uint8Array(n);
  for (let p = 0; p < n; p++) out[p] = bg[p] ? 2 : near[p] ? 1 : 0;
  return out;
}

// A painted figure on flat black (the stampede's horses): only the black reached from the
// image's edges is background, so a dark coat inside the figure stays solid (keyLayer
// would see through everything darker than mid-grey and leave a ghost). The pixels along
// the cut get a soft edge from their brightness. Returns a canvas.
export function keyFigure(img, T = 24) {
  const W = img.width;
  const H = img.height;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, W, H);
  const px = data.data;
  const lum = (p) => Math.max(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]);
  const bg = new Uint8Array(W * H);
  const stack = [];
  const push = (p) => { if (!bg[p] && lum(p) < T) { bg[p] = 1; stack.push(p); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (stack.length) {
    const p = stack.pop();
    const x = p % W;
    if (x > 0) push(p - 1);
    if (x < W - 1) push(p + 1);
    if (p >= W) push(p - W);
    if (p < W * (H - 1)) push(p + W);
  }
  for (let p = 0; p < W * H; p++) {
    if (bg[p]) { px[p * 4 + 3] = 0; continue; }
    const x = p % W;
    const edge = (x > 0 && bg[p - 1]) || (x < W - 1 && bg[p + 1]) || (p >= W && bg[p - W]) || (p < W * (H - 1) && bg[p + W]);
    if (edge) px[p * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0.25, (lum(p) - T) / (70 - T))));
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

// Every painted layer in data/parallax.js that loaded: cut out (if keyed), its ends
// blended so it repeats, as texture `plx-<name>`. Returns the names that are ready.
export function buildParallax(scene, layers) {
  const ready = [];
  for (const L of layers) {
    const src = `plxsrc-${L.name}`;
    if (!scene.textures.exists(src)) continue;
    try {
      let key = src;
      if (L.key !== 'opaque') {
        const cut = `plxcut-${L.name}`;
        if (scene.textures.exists(cut)) scene.textures.remove(cut);
        scene.textures.addCanvas(cut, keyLayer(scene.textures.get(src).getSourceImage(), L.key));
        key = cut;
      }
      if (makeSeamless(scene, key, `plx-${L.name}`, 0.08)) ready.push(L.name);
    } catch (err) {
      console.warn(`[boot] parallax layer ${L.name} failed`, err);
    }
  }
  return ready;
}

// A painted sheet of n pieces side by side on magenta (`srcKey`): cut out once into the
// textures `names` (equal-width columns), each trimmed to its own shape. False until the
// sheet has loaded.
export function cutPieces(scene, srcKey, names) {
  const T = scene.textures;
  if (T.exists(names[0])) return true;
  if (!T.exists(srcKey)) return false;
  const img = T.get(srcKey).getSourceImage();
  const cw = Math.floor(img.width / names.length);
  names.forEach((name, n) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = img.height;
    c.getContext('2d').drawImage(img, n * cw, 0, cw, img.height, 0, 0, cw, img.height);
    const cut = keyLayer(c, 'magenta');
    const px = cut.getContext('2d').getImageData(0, 0, cw, img.height).data;
    let l = cw; let r = 0; let t = img.height; let b = 0;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < cw; x++) {
      if (px[(y * cw + x) * 4 + 3] > 40) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    }
    const out = document.createElement('canvas'); out.width = Math.max(1, r - l + 1); out.height = Math.max(1, b - t + 1);
    out.getContext('2d').drawImage(cut, l, t, out.width, out.height, 0, 0, out.width, out.height);
    T.addCanvas(name, out);
  });
  return true;
}
