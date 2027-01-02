// TerrainView.js — Draws a stage's terrain (stage/Terrain.js) and, for THE GALLOWS ASCENT,
// its whole backdrop. ALL OF IT IS TEMPORARY ART, drawn in code: night sky, cliffs and
// gallows silhouettes, the floor, pits, ledges, the gibbet cage, the rotten planks,
// lanterns and the rest shrines. (The painted replacements are listed in
// docs/gallows-art-needed.md.)
//
// Readability rules it keeps, whatever the art becomes:
//   - a ledge's TOP is the lightest thing on the ground and has a bright rim along its
//     front edge (where you land); its front face is dark
//   - pits are true black with a cold glow at the lip; nothing else on the stage is that dark
//   - anything that moves or gives way is a different material from solid rock: the cage
//     is iron, the planks are rotten wood, and a plank about to drop shakes and sheds dust
//   - lanterns (warm) mark the route; the secret's crow-cage glows violet
//
// Draw order (2.5D): a block's top face sits just behind the men standing on it (depth
// z0), its front face just in front of them (depth z1), so whoever is on it, behind it or
// in front of it is drawn the right way round.

import { drawRelief, hasRelief } from './ClimbRelief.js';
import { texPiece } from './texPiece.js';
import { wobble } from './placeNoise.js';
import { groundUnder, moveGround, PROP_LIGHT, lightProp } from './propGround.js';
import { SETTINGS } from '../config/settings.js';
import { DEPTH } from './depths.js';
import { playSfx, playSplash } from '../core/Sfx.js';
import { blockMid } from '../core/SoundPlace.js';
import { VillageBackdrop } from './VillageView.js';
import { WoodBackdrop } from './WoodView.js';
import { MineBackdrop } from './MineView.js';
import { AscentBackdrop } from './AscentView.js';
import { GatesBackdrop } from './GatesView.js';
import { KeepBackdrop } from './KeepView.js';
import { artKey, PaintedLevel, featheredKey } from './levelArt.js';
import { LEVEL_ART } from '../data/levelArt.js';
import { keyLayer } from './envArt.js';
import { torchFlame } from './TorchFlame.js';
import { roofFire, placeRoofFire } from './RoofFire.js';
import { smokeColumn } from './SmokeColumn.js';
import { applyAtmosphere, gradient } from './atmosphere.js';

// The oath shrine's painted runes and candle-smoke are icy blue-white, and its stone is lit
// like a clear day. Nick (2026-12-05): "the shrines in each level need to reflect the
// lighting of the level". Each level re-lights the one painting (SHRINE_LOOK):
//   runes   the rune light's colour, as a multiple of brightness ([r, g, b]; null: the
//           painted icy blue kept: the cold-lit levels)
//   k       how far the level's prop light (PROP_LIGHT) darkens the stone
//   glow    the halo's colour and strength
//   rim     the colour of the fire that lights its side, and a steady part (0-1) for a
//           level lit by fires all about that the stage lists nowhere
//   light   its own top/foot light in place of the level's prop light (PROP_LIGHT)
//   wet     a wet sheen down its face (rain)
//   frost   snow on its shoulders and plinth (pale cold light gathered on the tops)
const EMBER = [1, 0.55, 0.22];
export const SHRINE_LOOK = {
  // the burning village: ember runes, stone in the firelight
  village: { runes: EMBER, k: 1.1, glow: 0xff8a3a, glowA: 0.42, rim: 0xff8a3a, rimBase: 0.35 },
  // Gallows Wood: night rain, lanterns the only warm light. Cold runes kept, the stone dark
  // and wet in the hanging tree's own light (0.72)
  gallowsWood: { runes: [0.62, 0.86, 1], k: 0.72, glow: 0x7ab0d8, glowA: 0.26, rim: 0xffb060, rimBase: 0, wet: true },
  // the Hollow Mountain: a dark cave lit by amber mine lamps and the furnace
  hollowMountain: { runes: [1, 0.72, 0.34], k: 0.66, glow: 0xffb050, glowA: 0.3, rim: 0xffa040, rimBase: 0.12 },
  // the Shattered Ascent: snow and grey-blue mountain light; cold runes kept
  // (Nick 2027-01-01 "the shrine doesnt fit the level lighting": the stone was lit a step
  // brighter and cleaner than the grey, overcast rock about it, its runes too bright: now in
  // the cliffs' own dim light, the runes and halo low)
  shatteredAscent: { light: { top: 0xa8a49c, low: 0x4e4a44 }, runes: [0.7, 0.86, 1], k: 1.0, runeA: 0.5, glow: 0x9ab8e0, glowA: 0.15, rim: 0xffa060, rimBase: 0, frost: true },
  // the Iron Gates: a town under siege, fire on every side
  ironGates: { runes: EMBER, k: 1.0, glow: 0xff7a34, glowA: 0.38, rim: 0xff7030, rimBase: 0.3 },
  // the Black Keep: violet braziers in a cold black stone keep
  blackKeep: { runes: [0.7, 0.56, 1], k: 0.8, glow: 0xa88aff, glowA: 0.34, rim: 0xa88aff, rimBase: 0.1 },
};
// a section lit unlike the rest of its level ('<stage>:<section id>': what changes)
const SHRINE_SECTION_LOOK = {
  // the Crucible Line: molten iron all down the hall, the stone lit orange from below
  'blackKeep:crucible': { runes: EMBER, k: 0.9, glow: 0xff8a40, glowA: 0.36, rim: 0xff7a30, rimBase: 0.5 },
  // the Falling Span: red firelight up from the fires under the bridge
  'blackKeep:span': { rim: 0xff6a34, rimBase: 0.28 },
  // the Siege Camp: red tents, braziers and torches all about (Nick 2027-01-01): the stone in
  // warm firelight, embers in the runes, no cold blue halo in the middle of the camp
  'shatteredAscent:camp': { light: { top: 0xa4866c, low: 0x43342a }, runes: EMBER, runeA: 0.42, glow: 0xff8a40, glowA: 0.2, rim: 0xff8a3a, rimBase: 0.32 },
};

// Re-light the cut-out painting for one look. Returns a new canvas:
//  - every cold (blue/cyan) pixel takes the rune colour at its brightness (look.runes)
//  - the magenta fringe left in the candle-smoke and rags is pulled to grey (it read as pink
//    smoke in the cave)
//  - wet: a slick sheen, darker low down, the face's highlights kept
//  - frost: snow settled on the upward-facing tops (pixels brighter than the one above)
function relightShrine(img, look) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const W = c.width, H = c.height;
  const d = ctx.getImageData(0, 0, W, H);
  const p = d.data;
  const R = look.runes;
  // the runes' own light, apart: drawn added over the stone after the stone takes the
  // level's (darker) light, so they still burn
  const rc = document.createElement('canvas');
  rc.width = W; rc.height = H;
  const rctx = rc.getContext('2d');
  const rd = rctx.createImageData(W, H);
  const q = rd.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    let r = p[i], g = p[i + 1], b = p[i + 2];
    // magenta spill: red and blue both over green
    const m = Math.min(r, b) - g;
    if (m > 6) { r -= m * 0.9; b -= m * 0.9; }
    const cold = b - Math.max(r, (r + g) / 2);
    if (cold > 6) {
      const t = Math.min(1, cold / 40); // how blue: grey-blue stone shifts a little, the runes fully
      if (R) {
        const v = Math.max(r, g, b);
        r += (v * R[0] - r) * t; g += (v * R[1] - g) * t; b += (v * R[2] - b) * t;
      }
      // (only the bright cut lines glow: the blue-grey stone and moss stay out)
      const lit = t * Math.max(0, Math.min(1, (Math.max(r, g, b) - 120) / 90)) * (p[i + 3] / 255);
      if (lit > 0) { q[i] = r; q[i + 1] = g; q[i + 2] = b; q[i + 3] = 255 * lit; }
    }
    p[i] = r; p[i + 1] = g; p[i + 2] = b;
  }
  if (look.frost) {
    // a pixel whose one above is clear (or much darker) is a top: snow settles there,
    // thinning over a few pixels down
    const snow = new Float32Array(W * H);
    for (let x = 0; x < W; x++) {
      let depth = 0;
      for (let y = 0; y < H; y++) {
        const i = (y * W + x) * 4;
        if (p[i + 3] < 120) { depth = 0; continue; }
        const above = y ? ((y - 1) * W + x) * 4 : -1;
        const top = above < 0 || p[above + 3] < 120;
        if (top) depth = 12; // (the snow's thickness, in source pixels)
        if (depth > 0) { snow[y * W + x] = Math.min(1, depth / 8); depth -= 1; }
      }
    }
    for (let j = 0; j < W * H; j++) {
      const s = snow[j];
      if (!s) continue;
      const i = j * 4;
      const n = ((j * 2654435761) >>> 0) % 17; // a little grain
      const a = s * 0.95;
      p[i] += (232 + n - p[i]) * a; p[i + 1] += (238 + n - p[i + 1]) * a; p[i + 2] += (248 + n - p[i + 2]) * a;
    }
  }
  ctx.putImageData(d, 0, 0);
  if (look.wet) {
    // the rain on it: a cool darkening that deepens toward the foot (wet stone soaks dark),
    // multiplied in where the stone is
    ctx.globalCompositeOperation = 'source-atop';
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(20,34,40,0.06)'); gr.addColorStop(1, 'rgba(10,18,22,0.28)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }
  rctx.putImageData(rd, 0, 0);
  return { stone: c, runes: rc };
}

// The fire's light on one side of the shrine: its own shading (brightness) fading from that
// edge across about half of it, on its silhouette. Tinted with the fire and added on top.
// side -1: the light comes from the left. Returns a new canvas.
function shrineRimMap(img, side) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const W = c.width;
  const d = ctx.getImageData(0, 0, W, c.height);
  const p = d.data;
  // each row's own left and right edge, so the light wraps the stone's shape, not the box
  for (let y = 0; y < c.height; y++) {
    let x0 = -1, x1 = -1;
    for (let x = 0; x < W; x++) if (p[(y * W + x) * 4 + 3] > 100) { if (x0 < 0) x0 = x; x1 = x; }
    if (x0 < 0) continue;
    const span = Math.max(1, x1 - x0);
    for (let x = x0; x <= x1; x++) {
      const i = (y * W + x) * 4;
      const u = side < 0 ? (x - x0) / span : (x1 - x) / span; // 0 at the lit edge
      const f = Math.max(0, 1 - u / 0.55) ** 1.6;
      const v = Math.max(p[i], p[i + 1], p[i + 2]) * f;
      p[i] = p[i + 1] = p[i + 2] = v;
    }
  }
  ctx.putImageData(d, 0, 0);
  return c;
}

// the painted oath shrine is drawn this tall (about twice a man)
const SHRINE_H = 170;
const mixCol = (a, b, t) => [16, 8, 0].reduce((c, sh) => c | (Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t) << sh), 0);
// the painted lantern post: drawn this tall; its lantern at this point of the 300x400 picture
const LANTERN_H = 150;
// the village's painted torch post (assets/env/village/torch.png): its height on screen (world px)
const TORCH_H = 112;
// where the flame sits, as a share of that height up from the foot: the torch post's cresset,
// the brazier's basket rim
const TORCH_CUP = 0.88;
const BRAZIER_CUP = 0.8;
const LANTERN_AT = [200, 134];
// the painted log bridge, fitted to a block: `walk` = how far down the picture its top edge
// is (set on the lane's front edge), `wide` = drawn this much wider than the block (roots
// and the broken end out past the banks)
const LOG_FIT = { walk: 0.38, wide: 1.6 };

// Worn edges, not ruled lines: a steady pseudo-random wobble (the same every frame for a
// block, so it never shimmers), used for the rims and to cut the painted faces' outlines.
const wob = (i, seed) => { const s = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return s - Math.floor(s); };

// The mine pillar's painting is cut off square across its top; here its stones break off unevenly
// instead, so it doesn't end in a ruled line across the ledge.
function brokenTop(T, key) {
  const out = `${key}-broken`; if (T.exists(out)) return out;
  const img = T.get(key).getSourceImage(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(-2, -2); x.lineTo(-2, 40);
  for (let i = 0, y = 34; i < c.width + 30; i += 14 + 22 * wobble(i, 5)) { y = 6 + 34 * wobble(i, 2); x.lineTo(i, y); x.lineTo(i + 11, y + 5 * wobble(i, 8)); }
  x.lineTo(c.width + 40, -2); x.closePath(); x.fill();
  T.addCanvas(out, c); return out;
}
function raggedLine(g, x0, x1, y, color, alpha, width, seed) {
  const pts = [];
  for (let x = x0, i = 0; x < x1 + 7; x += 7, i++) pts.push({ x: Math.min(x, x1), y: y + (wob(i, seed) - 0.5) * 2.4 });
  g.lineStyle(width, color, alpha).strokePoints(pts);
}

// Soft shading as one gradient-filled rect (per-corner alpha), not a stack of strips: the
// strips overlapped by a fraction of a pixel and showed as fine ruled lines across the art.
function vFade(g, x, y, w, h, color, a0, a1) {
  if (w <= 0 || h <= 0) return;
  g.fillGradientStyle(color, color, color, color, a0, a0, a1, a1).fillRect(x, y, w, h);
}
function hFade(g, x, y, w, h, color, a0, a1) {
  if (w <= 0 || h <= 0) return;
  g.fillGradientStyle(color, color, color, color, a0, a1, a0, a1).fillRect(x, y, w, h);
}

// The painted fallen-tree bridge (assets/env/bridge_log.png, on magenta): cut out once.
function paintedLog(scene) {
  const T = scene.textures;
  if (T.exists('bridge-log')) return true;
  if (!T.exists('bridge-log-src')) return false;
  T.addCanvas('bridge-log', keyLayer(T.get('bridge-log-src').getSourceImage(), 'magenta'));
  return true;
}
// a w×h rectangle with its outline chipped and wobbling, except along `straight` (the
// edge where the top face meets the front: kept straight so the two never gap)
// how far a rock block's painted outline is chipped in (raggedRect amp): 5 read as a ruled
// edge at play size, the block a box pasted on the backdrop
const ROCK_CHIP = 12;
function raggedRect(x, y, w, h, seed, straight, amp = 5) {
  const a = Math.max(0, Math.min(amp, w * 0.08, h * 0.12));
  const j = (i, k) => (wob(i * 3 + k, seed) - 0.5) * 2 * a + (wob(i * 7 + k, seed + 3) > 0.9 ? a * 0.8 : 0); // (+ the odd chip)
  const pts = [];
  const step = 9;
  const edge = (side, from, to, fixed, horiz, inward) => {
    const n = Math.max(1, Math.round(Math.abs(to - from) / step));
    for (let i = 0; i < n; i++) {
      const p = from + (to - from) * (i / n);
      const off = side === straight ? 0 : Math.abs(j(i, side.length)) * inward;
      pts.push(horiz ? { x: p, y: fixed + off } : { x: fixed + off, y: p });
    }
  };
  edge('top', x, x + w, y, true, 1);
  edge('right', y, y + h, x + w, false, -1);
  edge('bottom', x + w, x, y + h, true, -1);
  edge('left', y + h, y, x, false, 1);
  return pts;
}

// where the painted stepping stones' flat tops are (a share of each cut-out's height from its top)
const STONE_TOP = 0.32;
// the wood's six painted stepping stones (ChatGPT 2026-12-02, tools/cut-water-art.py, all cut at one
// scale): a mossy boulder, a long slab, a small cobble, a split rock, two rocks huddled, a worn oval.
// `top`: where its flat top is (share of its height); `wide`: how much of its width is stone, not the
// water ring round it
const WOOD_STONES = [
  { top: 0.25, wide: 0.86 }, { top: 0.27, wide: 0.88 }, { top: 0.3, wide: 0.84 },
  { top: 0.28, wide: 0.86 }, { top: 0.32, wide: 0.84 }, { top: 0.27, wide: 0.84 },
];

// A wood stream's outline (a pit across the whole lane): narrow where it comes out of the
// trees at the back, exact to the pit through the lane, then widening toward the camera; its
// banks worn, not ruled
const streamBend = (p, y, k) => Math.sin(y * 0.021 + p.x0 * 0.7 + k) * 7 + Math.sin(y * 0.057 + k * 3) * 4;
function streamRibbon(p, top, bottom, flare) {
  const z0 = p.z0; const z1 = p.z1;
  const inset = (p.x1 - p.x0) * 0.42; // (a wedge out of the dark under the trees: no flat top)
  const side = (y) => (y < z0 ? inset * ((z0 - y) / (z0 - top)) : y > z1 ? -flare * ((y - z1) / (bottom - z1)) : 0);
  const pts = [];
  const n = Math.ceil((bottom - top) / 10);
  // (each bank wanders on its own, a slow bend and a ragged edge, so it never reads as a ruled
  // panel standing in the road: Nick, 2026-11-19 "copied and pasted into the world")
  const bend = (y, k) => streamBend(p, y, k);
  for (let i = 0; i <= n; i++) { const y = top + (bottom - top) * (i / n); pts.push({ x: p.x1 - side(y) + bend(y, 1) - wob(i, p.x0 + 1) * 3, y }); }
  for (let i = n; i >= 0; i--) { const y = top + (bottom - top) * (i / n); pts.push({ x: p.x0 + side(y) + bend(y, 4) + wob(i, p.x0 + 2) * 3, y }); }
  return pts;
}

const COL = {
  skyTop: 0x05070d, skyLow: 0x1c2733, mist: 0x8aa4b8,
  cliffFar: 0x0b1018, cliffMid: 0x121a24,
  floor: 0x232a2e, floorLine: 0x1a1f22,
  rockTop: 0x48535a, rockRim: 0xd8e4ea, rockFront: 0x252c31, rockShade: 0x171c20, rockSeam: 0x3a444a,
  plankTop: 0x8a5a32, plankRim: 0xe0a060, plankFront: 0x4a2c16, plankCrack: 0x2a160a,
  iron: 0x4a4e54, ironRim: 0xb8c2cc, ironDark: 0x1c1e22,
  rust: 0xa4502a, lantern: 0xffb050, secret: 0xb070ff, shrine: 0xff6a4a,
};
// THE BURNING VILLAGE (theme 'village'): roofs and timber instead of rock, charred boards
// instead of rotten planks, burning cellars instead of the dark; oath shrines are pale stone
// with a cold blue-white light
const VIL = {
  roofTop: 0x5a4a40, roofRim: 0xf0d0a8, roofFront: 0x2a1c16, roofSeam: 0x40342c, timber: 0x160e0a,
  beamTop: 0x6a5038, beamRim: 0xf0c890, beamFront: 0x3a2618,
  boardTop: 0x5a3420, boardRim: 0xffa860, boardFront: 0x2e180c, boardCrack: 0xff6a20,
  cellarLip: 0xff6a2a, oath: 0x9ad0ff, oathEmber: 0xff8a3a, oathStone: 0x6a7078,
};

// The mine's painted portcullis across the lane (drawPortcullis): `lean` how far its back post
// stands left of its front one, `over` how much taller than its block it's drawn (it hangs from
// the roof), `ring` where its chain's ring sits down the picture, `raise` how much of its height
// it's hauled up when the counterweight goes, and the mine's light on it, top to teeth
export const PORTCULLIS = { lean: 120, over: 30, ring: 0.06, raise: 0.62, top: 0xe0c6a2, low: 0x6e5a48 };

export class TerrainView {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    this.terrain = stage.terrain;
    const data = stage.data;
    this.width = data.width ?? SETTINGS.world.width;
    this.village = data.theme === 'village';
    if (data.theme === 'gallows') this.drawBackdrop();
    if (this.village) this.backdrop = new VillageBackdrop(scene, stage);
    // GALLOWS WOOD (theme 'wood'): pines and mist (view/WoodView.js); streams for pits,
    // fallen logs for bridges, stone for the rest
    this.wood = data.theme === 'wood';
    if (this.wood) this.backdrop = new WoodBackdrop(scene, stage);
    // HOLLOW MOUNTAIN (theme 'mine'): rock and torches (view/MineView.js); its pits are the
    // underground river's cold black water, like the wood's streams
    this.mine = data.theme === 'mine';
    if (this.mine) this.backdrop = new MineBackdrop(scene, stage);
    // THE SHATTERED ASCENT (theme 'ascent'): grey cliffs, wind, the Keep across the gorge
    // (view/AscentView.js); its ledges are the cliff's own rock, its drops the gorge
    if (data.theme === 'ascent') this.backdrop = new AscentBackdrop(scene, stage);
    // THE IRON GATES (theme 'gates'): the iron wall and its gatehouse, the burning town, the
    // Keep filling the sky (view/GatesView.js)
    if (data.theme === 'gates') this.backdrop = new GatesBackdrop(scene, stage);
    // THE BLACK KEEP (theme 'keep'): black stone and violet torches, the forge, the colossus
    // (view/KeepView.js)
    if (data.theme === 'keep') this.backdrop = new KeepBackdrop(scene, stage);
    this.water = this.wood || this.mine;
    this.theme = data.theme;
    applyAtmosphere(scene, data.theme, this.width); // (depth: the backdrop recedes, the lane stays crisp)
    this.drawFloor();
    this.drawVeils(data.veils ?? []);
    this.drawWades();
    this.drawClimbs(data.climbs ?? []);
    this.drawPits();
    this.blockGfx = new Map();
    for (const b of this.terrain?.blocks ?? []) this.blockGfx.set(b.id, this.makeBlock(b));
    this.drawLanterns(data.lanterns ?? []);
    this.drawRests();
    if (data.theme === 'gallows') this.drawRoostCue(); // (only the Gallows roost has a crow-cage)
    this.listen();
  }

  // ------------------------------------------------------------ backdrop (gallows)

  drawBackdrop() {
    const s = this.scene;
    const W = this.width;
    const H = SETTINGS.height;
    const pad = SETTINGS.width * 2;
    // night sky, tall enough for the camera's climb
    const sky = s.add.graphics().setDepth(DEPTH.sky).setScrollFactor(0.1, 0.4);
    sky.fillGradientStyle(COL.skyTop, COL.skyTop, COL.skyLow, COL.skyLow, 1);
    sky.fillRect(-pad, -700, SETTINGS.width + pad * 2 + W * 0.1, H + 900);
    // the moon behind the haze
    s.add.circle(SETTINGS.width * 0.72, 60, 46, 0xd8e4ea, 0.85).setDepth(DEPTH.sky + 1).setScrollFactor(0.05, 0.3);
    s.add.image(SETTINGS.width * 0.72, 60, 'glow').setScale(9).setTint(0x8aa4b8).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.sky + 1).setScrollFactor(0.05, 0.3);
    // the painted layers where they exist (data/levelArt.js 'gallows'), else drawn here
    const art = this.art = new PaintedLevel(s, 'gallows', W);
    if (art.has('sky')) art.layer('sky', DEPTH.sky + 0.5);
    // far cliffs with gibbets on them, then nearer crags (parallax)
    const ridge = (g, base, amp, step, seed, color, gibbets) => {
      g.fillStyle(color, 1);
      g.beginPath();
      g.moveTo(-pad, H + 200);
      let k = seed;
      const pts = [];
      for (let x = -pad; x <= W + pad; x += step) {
        k = (k * 9301 + 49297) % 233280;
        const y = base - (k / 233280) * amp;
        g.lineTo(x, y);
        pts.push([x, y]);
      }
      g.lineTo(W + pad, H + 200);
      g.closePath();
      g.fillPath();
      if (gibbets) {
        for (let i = 3; i < pts.length; i += 7) {
          const [x, y] = pts[i];
          g.fillRect(x - 2, y - 46, 4, 46); g.fillRect(x - 2, y - 46, 26, 4); g.fillRect(x + 20, y - 42, 2, 14);
          g.fillRect(x + 16, y - 28, 10, 16); // the cage swinging from it
        }
      }
    };
    if (art.has('far')) art.layer('far', DEPTH.far);
    else ridge(s.add.graphics().setDepth(DEPTH.far).setScrollFactor(0.25, 0.6), 230, 150, 90, 7, COL.cliffFar, true);
    if (art.has('mid')) art.layer('mid', DEPTH.far + 2);
    else ridge(s.add.graphics().setDepth(DEPTH.far + 2).setScrollFactor(0.5, 0.8), 270, 110, 70, 21, COL.cliffMid, false);
    // mist bands
    for (let i = 0; i < 3; i++) {
      s.add.rectangle(-pad, 170 + i * 50, W + pad * 2, 30, COL.mist, 0.05 + i * 0.02).setOrigin(0)
        .setDepth(DEPTH.far + 3).setScrollFactor(0.6 + i * 0.1, 0.85);
    }
    // the cliff face behind the lane (what the ledges are cut from)
    // (a low wall of rock: above it the sky and the far cliffs show)
    if (art.has('wall')) { art.wall(); return; }
    const wallTop = SETTINGS.world.floorTop - 50 - 150;
    const wall = s.add.graphics().setDepth(DEPTH.floor - 1);
    wall.fillStyle(0x161c22, 1).fillRect(0, wallTop, W, 150);
    wall.fillStyle(0x0d1116, 1);
    for (let x = 0; x < W; x += 140) wall.fillRect(x + ((x / 140) % 3) * 13, wallTop, 6, 150);
    wall.fillStyle(0x2a343c, 1).fillRect(0, wallTop, W, 4);
    wall.fillStyle(0x000000, 0.35).fillRect(0, SETTINGS.world.floorTop - 90, W, 40);
  }

  drawFloor() {
    if (this.stage.data.theme !== 'gallows') return;
    if (this.art?.has('ground')) { this.art.ground(); return; } // (painted)
    const s = this.scene;
    const top = SETTINGS.world.floorTop - 50;
    const g = s.add.graphics().setDepth(DEPTH.floor);
    g.fillStyle(COL.floor, 1).fillRect(0, top, this.width, SETTINGS.height - top + 40);
    g.lineStyle(1, COL.floorLine, 1);
    for (let y = top + 20; y < SETTINGS.height + 40; y += 34) g.lineBetween(0, y, this.width, y);
    for (let x = 0; x < this.width; x += 88) {
      for (let y = top + 20, row = 0; y < SETTINGS.height + 40; y += 34, row++) g.lineBetween(x + (row % 2) * 44, y, x + (row % 2) * 44, y + 34);
    }
  }

  // The painted water (ChatGPT, 2026-11-19: Nick, "the waterways in the level and in the game
  // need to look better, the art around it and all"): one painting per kind of crossing, the
  // water with its own banks, stretched over the crossing so its water lies where you fall in.
  // `frac`: how much of the painting's width is water. Null when it isn't painted (code-drawn).
  paintedWater(kind) {
    const W = { wood: { pit: ['wood', 'water_stream', 0.44], wade: ['wood', 'water_ford', 0.7] }, mine: { pit: ['mine', 'water_river', 0.7] } };
    const e = W[this.wood ? 'wood' : this.mine ? 'mine' : '']?.[kind];
    return e && this.scene.textures.exists(artKey(e[0], e[1])) ? { key: artKey(e[0], e[1]), frac: e[2] } : null;
  }

  // A drop in the mine that isn't the river (the lift shaft, the collapse's chasms): the
  // painted chasm (assets/env/mine/chasm.png, ChatGPT: shored rock lips falling away into
  // black) stretched over it, or failing that the black of the drop, fading in from its lip.
  // False for the river's channels (painted water).
  mineChasm(p) {
    const river = this.stage.sections.find((q) => q.id === 'river');
    if (river && p.x0 >= river.x0 && p.x1 <= river.x1) return false;
    const s = this.scene;
    const top = p.z0 - (p.z0 <= SETTINGS.world.floorTop ? 50 : 0);
    const bottom = p.z1 + 40;
    // (two paintings: a tall one for a narrow drop, a wide one for a long gap; whichever is
    // nearer the drop's own shape, its black hole over the drop and its lips past the edges)
    const tall = artKey('mine', 'chasm'); const wide = artKey('mine', 'chasm_wide');
    const aspect = (p.x1 - p.x0) / (bottom - top);
    const key = s.textures.exists(wide) && (aspect > 1 || !s.textures.exists(tall)) ? wide : tall;
    if (s.textures.exists(key)) {
      // (how much of each painting is the black hole: across, and down from its top)
      const F = key === wide ? { x: 0.86, y0: 0.1, y: 0.62 } : { x: 0.6, y0: 0.06, y: 0.86 };
      const w = (p.x1 - p.x0) / F.x; const h = (bottom - top) / F.y;
      s.add.image((p.x0 + p.x1) / 2, top - h * F.y0, key).setOrigin(0.5, 0).setDisplaySize(w, h).setDepth(DEPTH.floor + 4.1);
      return true;
    }
    const g = s.add.graphics().setDepth(DEPTH.floor + 4);
    g.fillStyle(0x020203, 1).fillRect(p.x0, top, p.x1 - p.x0, bottom - top);
    vFade(g, p.x0, top, p.x1 - p.x0, 40, 0x2a2420, 0.55, 0);
    return true;
  }

  // Lay a painting over a crossing from `top` to `bottom`, its water over x0..x1; and the
  // painted tile's current running over the water, faint, so it still moves
  layWater(P, x0, x1, top, bottom, depth, shape) {
    const s = this.scene;
    const w = (x1 - x0) / P.frac;
    (this.waterShapes ??= []).push({ pts: shape, depth }); // (what men are mirrored in: view/GroundCopies.js)
    s.add.image((x0 + x1) / 2, top, P.key).setOrigin(0.5, 0).setDisplaySize(w, bottom - top).setDepth(depth);
    if (!s.textures.exists('water-src')) return;
    const flow = s.add.tileSprite(x0 - (w - (x1 - x0)) * 0.1, top, (x1 - x0) + (w - (x1 - x0)) * 0.2, bottom - top, 'water-src').setOrigin(0).setTileScale(0.32)
      .setDepth(depth + 0.01).setTint(0x9ab4c0).setAlpha(0.13).setBlendMode(Phaser.BlendModes.ADD);
    flow.setMask(s.make.graphics({ add: false }).fillStyle(0xffffff, 1).fillPoints(shape, true).createGeometryMask());
    s.tweens.add({ targets: flow, tilePositionY: -1024, duration: 11000, repeat: -1 });
  }

  drawPits() {
    const s = this.scene;
    const ford = this.paintedWater('wade');
    for (const p of this.terrain?.pits ?? []) {
      // (the ford's deep channel is in the ford's own painting)
      if (ford && (this.terrain?.wades ?? []).some((w) => p.x0 >= w.x0 && p.x1 <= w.x1)) continue;
      // (the mine: only the underground river is water. The shaft and the collapse's chasms
      // drop into the dark: level 3 polish, 2026-11-27)
      if (this.mine && this.mineChasm(p)) continue;
      const P = this.paintedWater('pit');
      if (P) {
        const ribbon = this.wood && p.z0 <= SETTINGS.world.floorTop;
        const top = ribbon ? p.z0 - 56 : p.z0 - (p.z0 <= SETTINGS.world.floorTop ? 50 : 0);
        const bottom = ribbon ? SETTINGS.height + 120 : p.z1 + 40;
        const shape = ribbon ? streamRibbon(p, top, bottom, (p.x1 - p.x0) * 0.22) : raggedRect(p.x0, top, p.x1 - p.x0, bottom - top, p.x0, 'none');
        this.layWater(P, p.x0, p.x1, top, bottom, DEPTH.floor + 4.1, shape);
        continue;
      }
      const g = s.add.graphics().setDepth(DEPTH.floor + 4);
      if (this.village && this.burningAlley(p)) continue;
      if (this.theme === 'ascent') { this.drawAscentGorge(p, g); continue; }
      if (this.theme === 'keep') { this.drawKeepChasm(p, g); continue; }
      g.fillStyle(this.water ? 0x0c1820 : 0x000000, 1).fillRect(p.x0, p.z0 - (p.z0 <= SETTINGS.world.floorTop ? 50 : 0), p.x1 - p.x0, p.z1 - p.z0 + (p.z0 <= SETTINGS.world.floorTop ? 50 : 0) + 40);
      // a cold glow at the lip so the edge reads (in the village: a burning cellar, its fire far
      // down; in the wood: a stream, black water running fast)
      if (this.theme === 'ascent') {
        vFade(g, p.x0 + 3, p.z0, p.x1 - p.x0 - 6, p.z1 - p.z0 + 40, 0x667b8a, 0.1, 0.42);
        for (let k = 0; k < 7; k++) g.fillStyle(0x8da1ac, 0.04).fillEllipse((p.x0+p.x1)/2, p.z0+65+k*38, (p.x1-p.x0)*0.9, 16);
      }
      const paintedWater = this.water && s.textures.exists('water-src');
      if (paintedWater) {
        g.clear(); // (the painted water alone, its banks worn: no dark box or ruled edges round it)
        // the painted stream (assets/env/water.png, a seamless tile): it runs toward the camera
        let top = p.z0 - (p.z0 <= SETTINGS.world.floorTop ? 50 : 0);
        // (the wood's streams run the full depth of the road: out from under the trees at the
        // back, narrow in the distance, and on off the bottom of the screen, wider as they come
        // toward the camera, so they read as water lying in the road, not a standing slab.
        // Exact to the pit inside the lane, so you fall in where the water is)
        const ribbon = this.wood && p.z0 <= SETTINGS.world.floorTop;
        if (ribbon) top = p.z0 - 56; // (from where the painted mud begins at the foot of the trees: no higher, or it stands up the backdrop like a pillar)
        const bottom = ribbon ? SETTINGS.height + 120 : p.z1 + 40;
        const flare = ribbon ? (p.x1 - p.x0) * 0.22 : 0;
        const ws = s.add.tileSprite(p.x0 - flare, top, p.x1 - p.x0 + flare * 2, bottom - top, 'water-src').setOrigin(0).setTileScale(0.32).setDepth(DEPTH.floor + 4.1);
        if (ribbon) ws.setTint(0x4e626c); // (black water under the pines, not a bright rapid: a step darker, it stood out of the mud like a lit panel)
        const wm = s.make.graphics({ add: false }).fillStyle(0xffffff, 1).fillPoints(ribbon ? streamRibbon(p, top, bottom, flare) : raggedRect(p.x0, top, p.x1 - p.x0, p.z1 + 40 - top, p.x0, 'none'), true);
        if (ribbon) this.streamBanks(p, top, bottom, flare);
        ws.setMask(wm.createGeometryMask()); // (its banks worn, not ruled)
        s.tweens.add({ targets: ws, tilePositionY: -1024, duration: 9000, repeat: -1 });
        s.tweens.add({ targets: ws, tilePositionX: { from: 0, to: 18 }, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        this.waterDepth(p, top, wm.createGeometryMask(), ribbon ? bottom : null, flare);
      } else if (this.water) {
        // (it runs down out of the trees at the back and on toward the camera)
        g.lineStyle(1, 0x3a5a70, 0.5);
        for (let y = p.z0 - 40; y < p.z1 + 30; y += 18) g.lineBetween(p.x0 + 6, y, p.x1 - 6, y + 4);
        g.fillStyle(0x6a8aa0, 0.25).fillRect(p.x0, p.z0 - 50, p.x1 - p.x0, 6);
      }
      if (this.village) this.burningCellar(p, g);
      if (this.theme === 'gates') this.gatesShaft(p, g);
      // (a ruled lip only where nothing painted marks the edge: the village's cellars read by
      // their own fire and shadowed walls)
      const ruled = !paintedWater && !this.village && this.theme !== 'gates';
      if (ruled) g.lineStyle(2, 0x6a8aa8, 0.6);
      if (ruled) g.lineBetween(p.x0, p.z0, p.x0, p.z1 + 40);
      if (ruled) g.lineBetween(p.x1, p.z0, p.x1, p.z1 + 40);
      if (ruled && p.z0 > SETTINGS.world.floorTop) g.lineBetween(p.x0, p.z0, p.x1, p.z0);
    }
  }

  // A whole climb as one painting (the stage's `climbs`): laid once over its rectangle, under
  // everyone and over the drops, and the ledges inside it are no longer drawn (climbed()). The
  // planks, the lift and the gates, which move, are drawn as ever.
  drawClimbs(list) {
    this.climbs = list.filter((c) => this.scene.textures.exists(artKey(this.theme, c.art)));
    for (const c of this.climbs) {
      this.scene.add.image(c.x0, c.y0, artKey(this.theme, c.art)).setOrigin(0).setDisplaySize(c.x1 - c.x0, c.y1 - c.y0).setDepth(DEPTH.floor + 4.2);
    }
  }

  climbed(b) { return this.climbs?.some((c) => b.x0 >= c.x0 && b.x1 <= c.x1); }

  // THE FORD'S SHALLOWS (terrain 'wade'): the stream spread out wide and shallow over a bed of
  // stones, knee-deep, so it reads as water you can walk into (Nick, 2026-11-16: no more
  // invisible river). The painted water, paler and browner than the deep channel and half
  // see-through, the stones of the bed under it, ripples running with it. Under the channel.
  // The Black Keep's broken edges (the causeway's, the Crown Walk's): no box, a drop into the
  // ash dark, the lip a ragged line of broken basalt, the forge's glow far below.
  drawKeepChasm(p, g) {
    const top = p.z0 - (p.z0 <= SETTINGS.world.floorTop ? 50 : 0);
    const bottom = Math.max(p.z1 + 40, SETTINGS.height + 160);
    const w = p.x1 - p.x0;
    g.fillStyle(0x050307, 1).fillRect(p.x0, top, w, bottom - top);
    vFade(g, p.x0, top + 20, w, bottom - top - 20, 0x6a2a3a, 0, 0.35); // (the forge, far down)
    vFade(g, p.x0, top, w, 40, 0x000000, 0.9, 0);
    // (painted: a hole broken through the basalt flagstones, its rim of tilted slabs past the
    // drop's edges, near black down to a faint forge glow: ChatGPT 2026-12-14, Nick's old-art
    // sweep "pure black holes")
    const ck = artKey('keep', 'surf-chasm');
    const narrow = w < (Math.min(bottom, SETTINGS.height + 40) - top) * 0.9; // (a gap you jump, not the Crucible Line's long furnace pit)
    if (narrow && this.scene.textures.exists(ck)) {
      const F = { x: 0.62, y0: 0.03, y: 0.84 }; // (how much of the painting is the hole: across, and down; its far rim kept low, on the floor, not up the wall)
      const bot = Math.min(bottom, SETTINGS.height + 40);
      const pw = w / F.x; const ph = (bot - top) / F.y;
      this.scene.add.image((p.x0 + p.x1) / 2, top - ph * F.y0, ck).setOrigin(0.5, 0).setDisplaySize(pw, ph).setDepth(g.depth + 0.1)
        .setTint(0x8c8088); // (down to the floor's dark, the violet only a sheen)
      return;
    }
    if (!narrow && this.furnacePit(p, g, top, bottom)) return;
    // the lip: chunks of broken basalt along the edge, and at the two ends
    let seed = Math.round(p.x0) * 13 + 7;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let x = p.x0 - 6; x < p.x1 + 6; x += 14 + r() * 18) {
      const h = 4 + r() * 10;
      g.fillStyle(r() < 0.5 ? 0x2a2230 : 0x1c1620, 1).fillTriangle(x, top - 1, x + 10 + r() * 16, top - 1, x + 4 + r() * 10, top + h);
    }
    for (const [x, d] of [[p.x0, 1], [p.x1, -1]]) {
      for (let y = top; y < Math.min(bottom, top + 90); y += 10 + r() * 12) {
        const dx = 4 + r() * 12;
        g.fillStyle(0x1c1620, 1).fillTriangle(x, y, x, y + 10 + r() * 14, x + d * dx, y + 5 + r() * 6);
      }
    }
  }

  // The Crucible Line's long pit, looking down into the furnace: the forge's own painted wall
  // (tile_forge.png) carried on down past the floor, pipe under pipe, dim at first and white hot
  // at the bottom; its edges the Keep's painted broken stone, not a black box with a sawtooth top.
  furnacePit(p, g, top, bottom) {
    const s = this.scene; const T = s.textures; const tile = artKey('keep', 'tile-forge');
    const K = (n) => artKey('keep', `surf-ledge_${n}`);
    if (!T.exists(tile) || !T.exists(K('lip'))) return false;
    const w = p.x1 - p.x0; const H = Math.min(bottom, SETTINGS.height + 60) - top; const d = g.depth;
    const img = T.get(tile).getSourceImage(); const sc = LEVEL_ART.keep.tiles.forge.height / img.height;
    const forge = this.stage?.data?.sections?.find((q) => q.id === 'crucible')?.x0 ?? 0; // (where the wall's own tiles start)
    const wall = s.add.tileSprite(p.x0, top, w, H, tile).setOrigin(0).setTileScale(sc, sc).setDepth(d + 0.05).setTint(0x9a8078, 0x9a8078, 0xfff0e0, 0xfff0e0);
    wall.setTilePosition((p.x0 - forge) / sc, img.height * 0.985 - H / sc);
    const dark = gradient(s, 'furnace-dark', [[0, 0x050203, 0.86], [0.22, 0x080304, 0.6], [0.6, 0x120604, 0.18], [1, 0x000000, 0]]);
    s.add.image(p.x0, top, dark).setOrigin(0).setDisplaySize(w, H).setDepth(d + 0.06);
    const heat = gradient(s, 'furnace-heat', [[0, 0xff6a20, 0], [0.55, 0xff5a18, 0.05], [1, 0xff8a30, 0.42]]);
    const glow = s.add.image(p.x0, top, heat).setOrigin(0).setDisplaySize(w, H).setBlendMode(Phaser.BlendModes.ADD).setDepth(d + 0.07);
    s.tweens.add({ targets: glow, alpha: 0.6, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); // (the melt breathing)
    // the broken floor round it: along the back, and down both sides
    const C = 0.27; const lip = T.get(K('lip')).getSourceImage(); const warm = 0xb49088;
    const back = s.add.tileSprite(p.x0 - 14, top + 4, w + 28, lip.height * C, K('lip')).setOrigin(0, 0.6).setTileScale(C, C).setTint(warm).setDepth(d + 0.12);
    back.tilePositionX = (p.x0 * 1.7) % lip.width;
    for (const [x, side, ox] of [[p.x0, 'R', 0.6], [p.x1, 'L', 0.4]]) {
      const e = T.get(K(`end${side}`)).getSourceImage();
      s.add.image(x, top - 10, K(`end${side}`)).setOrigin(ox, 0).setScale(C * 1.25, (H + 20) / e.height).setTint(warm).setDepth(d + 0.13);
    }
    return true;
  }

  // The causeway's gorge (Nick, 2026-12-02: "a visible grey rectangle"). Above the bridge the
  // painted scene (scene_causeway) already shows the chasm, its walls and the mist, so the gorge
  // picture starts low, under the painting's own foot, and fades in from nothing at its top and
  // sides: it only fills the drop under the deck and through the arch, never a slab with a
  // ruled top laid over the painting.
  drawAscentGorge(p, g) {
    const s=this.scene,top=p.z0+96,h=SETTINGS.height+180-top,pad=40,x0=p.x0-pad,w=p.x1-p.x0+pad*2;
    const key=artKey('ascent','gorge');
    if(s.textures.exists(key)){
      const soft=featheredKey(s,key,{top:.34,left:.12,right:.12});
      s.add.image(x0,top,soft).setOrigin(0).setDisplaySize(w,h).setTint(0xa9aca8).setDepth(DEPTH.floor+4.02);
    }else vFade(g,x0,top,w,h,0x31454d,0,1);
  }

  drawWades() {
    const s = this.scene;
    const painted = this.paintedWater('wade');
    for (const p of this.terrain?.wades ?? []) {
      const top = (p.z0 <= SETTINGS.world.floorTop ? p.z0 - 56 : p.z0 - 10);
      const bottom = SETTINGS.height + 120;
      const flare = (p.x1 - p.x0) * 0.16;
      const d = DEPTH.floor + 3.6;
      const shape = streamRibbon({ ...p, x0: p.x0, x1: p.x1 }, top, bottom, flare);
      if (painted) { this.layWater(painted, p.x0, p.x1, top, bottom, d, shape); continue; }
      const mask = () => s.make.graphics({ add: false }).fillStyle(0xffffff, 1).fillPoints(shape, true).createGeometryMask();
      // (wet mud round it, then the stones of the bed showing through)
      const g = s.add.graphics().setDepth(d);
      g.fillStyle(0x05080a, 0.55).fillPoints(shape.map((q) => ({ x: q.x + Math.sign(q.x - (p.x0 + p.x1) / 2) * 14, y: q.y })), true);
      g.fillStyle(0x1c2428, 1).fillPoints(shape, true);
      let k = Math.round(p.x0) % 991 + 5;
      const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
      const bed = s.add.graphics().setDepth(d + 0.01);
      for (let i = 0; i < 120; i++) {
        const y = top + 30 + r() * (bottom - top - 30); const t = (y - top) / (bottom - top); const sc = 0.5 + t * 0.9;
        const x = p.x0 - flare * t + r() * (p.x1 - p.x0 + flare * 2 * t);
        const rr = (4 + r() * 9) * sc;
        bed.fillStyle(0x2e3634, 1).fillEllipse(x, y, rr * 2.2, rr * 1.1);
        bed.fillStyle(0x4a5450, 0.8).fillEllipse(x - rr * 0.2, y - rr * 0.25, rr * 1.3, rr * 0.5);
      }
      bed.setMask(mask());
      if (s.textures.exists('water-src')) {
        const ws = s.add.tileSprite(p.x0 - flare, top, p.x1 - p.x0 + flare * 2, bottom - top, 'water-src').setOrigin(0).setTileScale(0.32)
          .setDepth(d + 0.02).setTint(0x7c8c88).setAlpha(0.5);
        ws.setMask(mask());
        s.tweens.add({ targets: ws, tilePositionY: -1024, duration: 16000, repeat: -1 });
        s.tweens.add({ targets: ws, tilePositionX: { from: 0, to: 12 }, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else {
        g.fillStyle(0x4a6070, 0.45).fillPoints(shape, true);
      }
      // ripples: pale rings opening and fading, all over it, running with the water
      const rip = s.add.graphics().setDepth(d + 0.03);
      rip.setMask(mask());
      const rings = Array.from({ length: 26 }, (_, i) => ({ x: p.x0 - flare + r() * (p.x1 - p.x0 + flare * 2), y: top + 40 + r() * (bottom - top - 40), t: (i * 37) % 90 }));
      const tick = () => {
        rip.clear();
        for (const q of rings) {
          q.t++; q.y += 0.25;
          if (q.t > 90) { q.t = 0; q.x = p.x0 - flare + r() * (p.x1 - p.x0 + flare * 2); q.y = top + 40 + r() * (bottom - top - 60); }
          const u = q.t / 90; const sc = 0.5 + ((q.y - top) / (bottom - top)) * 0.9;
          rip.lineStyle(1.2, 0xd0dce0, 0.35 * (1 - u)).strokeEllipse(q.x, q.y, (6 + u * 26) * sc, (2 + u * 8) * sc);
        }
      };
      s.events.on('update', tick);
      s.events.once('shutdown', () => s.events.off('update', tick));
      // where it comes out from under the trees it's dark, and its banks are wet mud and
      // stones, as the deep streams' are (no flat-topped pale panel in the road)
      const shade = gradient(s, 'water-shade', [[0, 0x020406, 1], [1, 0x020406, 0]], false);
      s.add.image(p.x0 - flare, top - 4, shade).setOrigin(0).setDisplaySize(p.x1 - p.x0 + flare * 2, 130).setDepth(d + 0.035).setMask(mask());
      this.streamBanks(p, top, bottom, flare, d - 0.2);
      // the lip where the water meets the mud: a broken pale line
      const lip = s.add.graphics().setDepth(d + 0.04);
      lip.lineStyle(1.5, 0xc8d4d8, 0.35);
      for (let i = 0; i < shape.length - 1; i += 2) if (r() < 0.7) lip.lineBetween(shape[i].x, shape[i].y, shape[i + 1].x, shape[i + 1].y);
    }
  }

  // A wood stream's banks: wet black mud just outside the water, a scatter of wet stones and
  // a few reeds along each side, and the stones' foam where the water parts round them.
  streamBanks(p, top, bottom, flare, depth = DEPTH.floor + 3.8) {
    const s = this.scene;
    const g = s.add.graphics().setDepth(depth);
    const edgeStones = s.add.graphics().setDepth(depth + 0.4); // (over the water's edge)
    const z0 = p.z0; const inset = (p.x1 - p.x0) * 0.42;
    const sideAt = (y) => (y < z0 ? inset * ((z0 - y) / (z0 - top)) : y > p.z1 ? -flare * ((y - p.z1) / (bottom - p.z1)) : 0);
    let k = Math.round(p.x0) % 997 + 11;
    const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
    for (let y = top + 6; y < bottom; y += 7) {
      const t = (y - top) / (bottom - top); const sc = 0.6 + t * 0.7;
      for (const [edge, dir] of [[p.x0 + sideAt(y) + streamBend(p, y, 4), -1], [p.x1 - sideAt(y) + streamBend(p, y, 1), 1]]) {
        // (wet mud: dark right at the water, fading out into the road)
        g.fillStyle(0x05070a, 0.55).fillEllipse(edge + dir * 8 * sc, y, 26 * sc, 10 * sc);
        g.fillStyle(0x05070a, 0.25).fillEllipse(edge + dir * 24 * sc, y, 40 * sc, 12 * sc);
        if (r() < 0.4) {
          // a wet stone: some half in the water, over its edge, so the bank's line breaks up
          const over = r() < 0.5; const sx = edge + dir * (over ? -2 - r() * 6 : 2 + r() * 12) * sc; const rr = (3 + r() * 7) * sc;
          const sg = over ? edgeStones : g;
          sg.fillStyle(0x000000, 0.4).fillEllipse(sx + 2, y + rr * 0.5, rr * 2.4, rr * 1.1);
          sg.fillStyle(0x22282a, 1).fillEllipse(sx, y, rr * 2.2, rr * 1.3);
          sg.fillStyle(0x4a5654, 0.9).fillEllipse(sx - rr * 0.2, y - rr * 0.35, rr * 1.4, rr * 0.6); // (its wet top)
          if (over) sg.lineStyle(1, 0xc8d4d8, 0.35).strokeEllipse(sx, y + rr * 0.3, rr * 2.8, rr * 1.2); // (the water parting round it)
        }
        if (r() < 0.08) {
          g.lineStyle(1.5, 0x3a4a30, 0.9);
          const rx = edge + dir * (8 + r() * 10) * sc;
          for (let q = 0; q < 3; q++) g.lineBetween(rx + q * 2, y, rx + q * 2 + (r() - 0.5) * 6, y - (10 + r() * 12) * sc);
        }
      }
    }
  }

  // The stream's body over the painted tile (it runs toward the camera): deep and dark down
  // the middle, shallower toward the banks, wet dark mud just outside them, and a broken line
  // of foam along each bank running with the water. Masked to the same worn banks; no shimmer.
  waterDepth(p, top, mask, bottom = null, flare = 0) {
    const s = this.scene;
    const w = p.x1 - p.x0; const H = (bottom ?? p.z1 + 40) - top; const d = DEPTH.floor + 4.1;
    const deep = gradient(s, 'water-deep', [[0, 0x2a3a30, 0.25], [0.22, 0x0a1620, 0.1], [0.5, 0x040a12, 0.45], [0.78, 0x0a1620, 0.1], [1, 0x2a3a30, 0.25]], true);
    s.add.image(p.x0 - flare, top, deep).setOrigin(0).setDisplaySize(w + flare * 2, H).setDepth(d + 0.02).setMask(mask);
    if (bottom !== null) {
      // (where it comes out from under the trees: dark, as if out of a culvert in the roots)
      const shade = gradient(s, 'water-shade', [[0, 0x020406, 1], [1, 0x020406, 0]], false);
      s.add.image(p.x0 - flare, top - 4, shade).setOrigin(0).setDisplaySize(w + flare * 2, 130).setDepth(d + 0.05).setMask(mask);
    }
    // (wet mud: the ground darkens toward the water, outside the stream)
    const wet = gradient(s, 'water-wet', [[0, 0x000000, 0], [1, 0x05080a, 0.55]], true);
    s.add.image(p.x0 - 16, top, wet).setOrigin(0).setDisplaySize(18, H).setDepth(DEPTH.floor + 3.9);
    s.add.image(p.x1 - 2, top, wet).setOrigin(0).setDisplaySize(18, H).setFlipX(true).setDepth(DEPTH.floor + 3.9);
    if (!s.textures.exists('water-foam')) {
      const cv = document.createElement('canvas');
      cv.width = 32; cv.height = 256;
      const c = cv.getContext('2d');
      let k = 7; const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
      for (let i = 0; i < 46; i++) {
        const x = r() * 22 + 2; const y = r() * 256; const l = 4 + r() * 16;
        c.fillStyle = `rgba(220,232,236,${0.25 + r() * 0.5})`;
        c.beginPath(); c.ellipse(x, y, 1 + r() * 2, l / 2, 0, 0, Math.PI * 2); c.fill();
      }
      s.textures.addCanvas('water-foam', cv);
    }
    for (const [x, flip] of [[p.x0, false], [p.x1 - 16, true]]) {
      const f = s.add.tileSprite(x, top, 16, H, 'water-foam').setOrigin(0).setFlipX(flip).setAlpha(0.55).setDepth(d + 0.04).setMask(mask);
      s.tweens.add({ targets: f, tilePositionY: -256, duration: 2250 + (x % 7) * 60, repeat: -1 });
    }
  }

  // The gatehouse's murder pit (level 5), not a flat black box: its stone shaft (the
  // gatehouse's own dressed-stone face, darkened) going down into the dark, the light from
  // the passage catching only the first courses below the lip. (2026-11-27 polish pass)
  gatesShaft(p, g) {
    const s = this.scene;
    const top = p.z0 - (p.z0 <= SETTINGS.world.floorTop ? 50 : 0); const bot = p.z1 + 40; const H = bot - top; const w = p.x1 - p.x0;
    g.fillStyle(0x040303, 1).fillRect(p.x0, top, w, H);
    const key = artKey('gates', 'surf-rock_front');
    if (s.textures.exists(key)) {
      const img = s.textures.get(key).getSourceImage();
      const sc = 150 / img.height;
      s.add.tileSprite(p.x0, top, w, H, key).setOrigin(0).setTileScale(sc, sc).setTint(0x6a625a).setDepth(DEPTH.floor + 4.01);
    }
    const gk = `gates-shaft-${Math.round(w)}x${Math.round(H)}`;
    if (!s.textures.exists(gk)) {
      const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(H);
      const x = c.getContext('2d');
      const v = x.createLinearGradient(0, 0, 0, H);
      v.addColorStop(0, 'rgba(4,3,3,0.35)'); v.addColorStop(0.3, 'rgba(4,3,3,0.75)'); v.addColorStop(0.65, 'rgba(4,3,3,0.97)'); v.addColorStop(1, 'rgba(4,3,3,1)');
      x.fillStyle = v; x.fillRect(0, 0, w, H);
      const hz = x.createLinearGradient(0, 0, w, 0); // (its side walls fall into shadow)
      hz.addColorStop(0, 'rgba(0,0,0,0.6)'); hz.addColorStop(0.18, 'rgba(0,0,0,0)'); hz.addColorStop(0.82, 'rgba(0,0,0,0)'); hz.addColorStop(1, 'rgba(0,0,0,0.6)');
      x.fillStyle = hz; x.fillRect(0, 0, w, H);
      s.textures.addCanvas(gk, c);
    }
    s.add.image(p.x0, top, gk).setOrigin(0).setDepth(DEPTH.floor + 4.02);
    // (its far edge is broken coping, not a line ruled across the foot of the wall)
    const lip = artKey('gates', 'surf-ledge_lip');
    if (s.textures.exists(lip)) {
      const h = s.textures.get(lip).getSourceImage().height;
      const rim = s.add.tileSprite(p.x0, top + 5, w, h * 0.22, lip).setOrigin(0, 0.8).setTileScale(0.22, 0.22).setTint(0x7c7670).setDepth(DEPTH.floor + 4.03);
      rim.tilePositionX = 640;
    }
  }

  // The gap between two burning houses (roof_gap.png: looking down the alley, Nick's second
  // level 1 review), as one picture cut for this gap: the far end of the alley is lost in
  // fire-lit smoke that thins away into the street behind it, along a broken, uneven edge, so
  // nothing about the hole is a box. False without the painting (then: burningCellar).
  burningAlley(p) {
    const s = this.scene; const src = artKey('village', 'roof_gap');
    if (!s.textures.exists(src)) return false;
    const top = p.z0 - (p.z0 <= SETTINGS.world.floorTop ? 74 : 0); const w = p.x1 - p.x0; const H = p.z1 + 40 - top;
    const key = `roof-gap-${Math.round(p.x0)}-${Math.round(w)}`;
    if (!s.textures.exists(key)) {
      const R = 2; const c = document.createElement('canvas'); c.width = Math.ceil(w * R); c.height = Math.ceil(H * R);
      const x = c.getContext('2d'); const img = s.textures.get(src).getSourceImage();
      const k = Math.max(c.width / img.width, c.height / img.height);
      x.drawImage(img, (c.width - img.width * k) / 2, c.height - img.height * k, img.width * k, img.height * k);
      const wash = (stops, blend, across) => {
        const g = across ? x.createLinearGradient(0, 0, c.width, 0) : x.createLinearGradient(0, 0, 0, c.height);
        for (const [t, col] of stops) g.addColorStop(t, col);
        x.globalCompositeOperation = blend; x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over';
      };
      wash([[0, 'rgba(120,58,30,0.75)'], [0.3, 'rgba(96,40,18,0.42)'], [0.62, 'rgba(60,20,8,0)']], 'screen'); // the smoke at its far end, lit from below
      // in the houses' shadow: deep, so the painting's own roofs and walls down the sides don't
      // read as more roof to stand on, or as panels hanging under the boards (Nick 2026-12-27,
      // "the falls are unclear"): a shaft down between two houses, fire at its foot
      wash([[0, 'rgba(0,0,0,0.94)'], [0.22, 'rgba(0,0,0,0.78)'], [0.4, 'rgba(0,0,0,0.12)'], [0.6, 'rgba(0,0,0,0.12)'], [0.78, 'rgba(0,0,0,0.78)'], [1, 'rgba(0,0,0,0.94)']], 'source-over', true);
      wash([[0, 'rgba(0,0,0,0.5)'], [0.45, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0)']], 'source-over'); // (and darker up at the lane, where you'd stand)
      // its top edge: gone in uneven steps, a column at a time
      const m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const y = m.getContext('2d');
      for (let i = 0; i < c.width; i += 3) {
        const n = 0.5 + 0.28 * Math.sin(i * 0.031 + p.x0) + 0.16 * Math.sin(i * 0.083 + p.x0 * 2) + 0.12 * (wob(i, p.x0) - 0.5);
        const y0 = 70 * n; const g = y.createLinearGradient(0, y0, 0, y0 + 96);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000');
        y.fillStyle = g; y.fillRect(i, 0, 3, c.height);
      }
      x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0);
      s.textures.addCanvas(key, c);
    }
    const d = DEPTH.floor + 4;
    s.add.image(p.x0, top, key).setOrigin(0).setDisplaySize(w, H).setDepth(d);
    this.cellarFire(p, top, p.z1 + 40, d);
    return true;
  }

  // A burning cellar, not a black hole (the village's pits): the dark falls smoothly to
  // red-hot embers at the bottom, its side walls fall into shadow (so its edges read without
  // drawn lines), the glow breathes, and a few sparks climb out of it.
  burningCellar(p, g) {
    const s = this.scene;
    const top = p.z0 - (p.z0 <= SETTINGS.world.floorTop ? 50 : 0); const bot = p.z1 + 40; const H = bot - top; const w = p.x1 - p.x0;
    const d = DEPTH.floor + 4;
    // its back and sides: the burnt-out house's own charred timber walls going down into the
    // dark (the painted house front, in shadow), not a flat black box over the drop
    const wallKey = artKey('village', 'surf-roof_front');
    if (s.textures.exists(wallKey)) {
      const img = s.textures.get(wallKey).getSourceImage(); const sc = 150 / img.height;
      const t = s.add.tileSprite(p.x0, top, w, H, wallKey).setOrigin(0).setTileScale(sc, sc).setTint(0x4a3020).setDepth(d + 0.01);
      t.tilePositionX = p.x0 / sc; t.tilePositionY = 30 / sc;
      const shade = gradient(s, 'cellar-back', [[0, 0x000000, 0.55], [0.18, 0x000000, 0.2], [0.5, 0x000000, 0.45], [1, 0x000000, 0.7]]);
      s.add.image(p.x0, top, shade).setOrigin(0).setDisplaySize(w, H).setDepth(d + 0.02);
    }
    const heat = gradient(s, 'cellar-heat', [[0, 0x000000, 0], [0.42, 0x1e0603, 0.6], [0.78, 0x6a1606, 0.85], [1, 0xa8320c, 0.95]]);
    s.add.image(p.x0, top, heat).setOrigin(0).setDisplaySize(w, H).setDepth(d + 0.05);
    const wall = gradient(s, 'cellar-wall', [[0, 0x000000, 0.85], [1, 0x000000, 0]], true);
    const ww = Math.min(26, w * 0.2);
    s.add.image(p.x0, top, wall).setOrigin(0).setDisplaySize(ww, H).setDepth(d + 0.1);
    s.add.image(p.x1, top, wall).setOrigin(0).setDisplaySize(ww, H).setFlipX(true).setDepth(d + 0.1).setX(p.x1 - ww);
    this.cellarFire(p, top, bot, d);
    g.setDepth(d);
  }

  // the fire down in it: its glow breathing, a few sparks climbing out
  cellarFire(p, top, bot, d) {
    const s = this.scene; const w = p.x1 - p.x0; const H = bot - top; const ww = Math.min(26, w * 0.2);
    const glow = s.add.image((p.x0 + p.x1) / 2, bot - 20, 'glow').setDisplaySize(w * 1.1, H * 0.9).setTint(VIL.cellarLip).setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(d + 0.2);
    s.tweens.add({ targets: glow, alpha: 0.28, duration: 900 + (p.x0 % 5) * 120, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // sparks: few and small, so they never hide a man on the boards above
    const n = Math.max(2, Math.min(7, Math.round(w / 45)));
    for (let i = 0; i < n; i++) {
      const sx = p.x0 + ww + ((i + 0.5) / n) * (w - ww * 2);
      const sp = s.add.image(sx, bot - 10, 'glow').setScale(0.09).setTint(0xffb060).setBlendMode(Phaser.BlendModes.ADD).setDepth(d + 0.3).setAlpha(0);
      s.tweens.add({
        targets: sp, y: top + H * 0.25, x: sx + ((i * 37) % 30) - 15, alpha: { from: 0.9, to: 0 },
        duration: 1600 + ((i * 53) % 900), delay: (i * 410) % 1700, repeat: -1, ease: 'Quad.out',
      });
    }
  }

  // A veil of smoke over the backdrop behind a stretch of platforms (a level's `veils`: the
  // village's roofs, whose backdrop is the same shingles and timber as the roofs you jump
  // on): it dims everything behind the lane, so what you can stand on stands out from what
  // you can't. Soft at both ends; the blocks, pits and men are all drawn over it.
  drawVeils(list) {
    const s = this.scene;
    for (const v of list) {
      // (one smooth sheet: drawn in strips, the overlaps striped the sky with vertical lines)
      const top = -400; const bot = SETTINGS.world.floorTop; const w = v.x1 - v.x0; const soft = Math.min(0.45, 120 / w);
      const k = gradient(s, `veil-${v.x0}-${v.x1}`, [[0, 0x08040a, 0], [soft, 0x08040a, v.alpha], [1 - soft, 0x08040a, v.alpha], [1, 0x08040a, 0]], true);
      s.add.image(v.x0, top, k).setOrigin(0).setDisplaySize(w, bot - top).setDepth(DEPTH.floor - 0.5);
    }
  }

  // ------------------------------------------------------------ blocks

  makeBlock(b) {
    const s = this.scene;
    const top = s.add.graphics();
    const front = s.add.graphics();
    const v = { top, front, b, drawnAt: null };
    this.drawBlock(v);
    return v;
  }

  // (redrawn when the block moves, shakes or comes back)
  drawBlock(v) {
    const { top, front, b } = v;
    const key = `${b.x0.toFixed(1)}|${b.top.toFixed(1)}|${b.solid}|${b.shake}`;
    if (key === v.drawnAt) return;
    v.drawnAt = key;
    top.clear(); front.clear();
    v.kit?.forEach((k) => k.setVisible(false)); // (the painted ledge edges: shown again by ledgeKit)
    const shake = b.shake ? Math.sin(b.shake * 1.7) * Math.min(3, b.shake / 6) : 0;
    const x0 = b.x0 + shake; const x1 = b.x1 + shake; const w = x1 - x0;
    const yTop0 = b.z0 - b.top; const yTop1 = b.z1 - b.top;
    for (const t of Object.values(v.tiles ?? {})) t.setVisible(false); // (shown again below by whichever face is painted)
    v.gables?.forEach((g) => g.setVisible(false)); v.flank?.setVisible(false);
    // (the mine's portcullis: hauled up into the roof when its counterweight's chain breaks,
    // not gone in a blink: Nick 2026-12-27)
    if (!b.solid && v.portcullis) { this.raisePortcullis(v); return; }
    if (!b.solid) {
      v.top.setVisible(false); v.front.setVisible(false); v.art?.setVisible(false); v.arts?.forEach((a) => a.setVisible(false)); v.chains?.forEach((c) => c.setVisible(false)); v.post?.setVisible(false); v.postFade?.setVisible(false); v.lip?.setVisible(false); placeRoofFire(v.fire, b.x0, 0, false); v.smoke?.setLevel(0); // (gone: broken through, or fallen)
      return;
    }
    // (a painted set piece stands in for it: the wood's rockslide, view/WoodView.js)
    if (b.hideArt) { v.top.setVisible(false); v.front.setVisible(false); return; }
    v.top.setVisible(true); v.front.setVisible(true);
    // a log bridge over the water: its walkway is the bark tile as before, and its front the
    // painted fallen tree (assets/env/bridge_log.png), roots and broken end past the banks
    // (the mine's river: squared pit props laid side by side across it, iron-banded, not the
    // wood's mossy log; one per 30 of depth, the back ones darker)
    if (this.mine && b.mat === 'log' && this.terrain.inPit((x0 + x1) / 2, b.z1 - 1) && this.scene.textures.exists(artKey('mine', 'timber_bridge'))) {
      const key = artKey('mine', 'timber_bridge');
      const depth = yTop1 - yTop0;
      const rows = Math.max(3, Math.round(depth / 20)); // (close-laid: at /30 the gaps between them read as floating logs, level 3 polish)
      const lw = (x1 - x0) * 1.12;
      v.arts ??= [];
      for (let i = 0; i < rows; i++) {
        const img = v.arts[i] ??= this.scene.add.image(0, 0, key).setOrigin(0.5, 0.25);
        const k = 0.62 + 0.38 * (i / Math.max(1, rows - 1));
        const g = Math.round(255 * k);
        img.setPosition((x0 + x1) / 2 + (i % 2 ? 8 : -6), yTop0 + depth * ((i + 0.5) / rows)).setScale(lw / img.frame.width)
          .setFlipX(i % 2 === 1).setTint(Phaser.Display.Color.GetColor(g, g, g))
          .setDepth(i === rows - 1 ? b.z1 + 0.6 : b.z0 - 0.5 + i * 0.01).setVisible(true);
      }
      top.setVisible(false); front.setVisible(false);
      return;
    }
    if (b.mat === 'log' && this.terrain.inPit((x0 + x1) / 2, b.z1 - 1) && paintedLog(this.scene)) {
      v.art ??= this.scene.add.image(0, 0, 'bridge-log').setOrigin(0.5, LOG_FIT.walk);
      const lw = (x1 - x0) * LOG_FIT.wide;
      v.art.setPosition((x0 + x1) / 2, yTop1 - 4).setScale(lw / v.art.frame.width).setDepth(b.z1 + 0.6).setVisible(true);
    }
    // the wood's crossings over a stream: stepping stones as wet boulders, a log bridge as
    // trunks lashed side by side (not a box of bark or a flat slab of road)
    if (this.wood && this.terrain.inPit((x0 + x1) / 2, b.z1 - 1)) {
      if (b.mat === 'log' && v.art) { this.drawLogRaft(v, x0, x1, yTop0, yTop1); return; }
      if (b.mat !== 'log') { this.drawStones(v, x0, x1, yTop0, yTop1); return; }
    }
    // (the mine's river: its own painted stepping stones, wet black rock in foam)
    if (this.mine && b.kind === 'block' && b.mat !== 'log' && b.top <= 40 && this.terrain.inPit((x0 + x1) / 2, b.z1 - 1)
      && this.scene.textures.exists(artKey('mine', 'stone_0'))) { this.drawStones(v, x0, x1, yTop0, yTop1); return; }
    // (the mine's lift up to Pip: the painted platform on its two chains, run on up into the dark)
    if (this.mine && b.kind === 'lift' && this.scene.textures.exists(artKey('mine', 'lift'))) { this.drawMineLift(v, x0, x1, yTop0, yTop1); return; }
    // (the mine's rotten planks: painted boards, split and green with rot, on their two ropes)
    if ((this.mine || this.theme === 'gates' || this.theme === 'keep') && b.kind === 'crumble' && this.scene.textures.exists(artKey('mine', 'planks_rotten'))) { this.drawMinePlanks(v, x0, x1, yTop0, yTop1); return; }
    if (b.mat === 'siegeGate') { this.drawSiegeGate(v, x0, x1); return; }
    if (b.mat === 'iron' && b.kind === 'block') { this.drawPortcullis(v, x0, x1, yTop0, yTop1); return; }
    if (b.mat === 'rubble') { this.drawRubble(v, x0, x1, yTop0, yTop1); return; }
    if (this.village || (this.water && b.mat === 'log')) { this.drawVillageBlock(v, x0, x1, w, yTop0, yTop1); return; } // (the wood's fallen trees: as the village's beams)
    // (the gates: a burned-out ram on the road, the village's burnt cart in the town)
    const painted = { cart: 'cartwreck', ram: 'prop-ram', orecart: artKey('mine', 'ore_cart'), boulder: artKey('ascent', 'boulder') }[b.look];
    if (painted && this.scene.textures.exists(painted)) { this.drawPaintedBlock(v, x0, x1, painted); return; }
    // (the Ashen Throne: the colossus's stone fists to climb, the King's plinth: painted)
    const keepPiece = this.theme === 'keep' && { arm: 'fist', shoulder: 'fist', chest: 'plinth', tomb: b.top > 150 ? 'tomb' : 'sarcophagus' }[b.look];
    // (the Crucible Line's buckets: a painted iron crucible on its chain, ChatGPT 2026-12-14)
    if (this.theme === 'keep' && b.look === 'crucible' && this.scene.textures.exists(artKey('keep', 'surf-crucible'))) { this.drawCrucible(v, x0, x1, yTop0, yTop1); return; }
    if (keepPiece && this.scene.textures.exists(artKey('keep', keepPiece))) { this.drawKeepPiece(v, x0, x1, yTop0, artKey('keep', keepPiece)); return; }
    const mat = b.kind === 'crumble' ? 'plank' : b.kind === 'lift' ? 'iron' : 'rock';
    const C = mat === 'plank' ? [COL.plankTop, COL.plankRim, COL.plankFront]
      : mat === 'iron' ? [COL.iron, COL.ironRim, COL.ironDark] : [COL.rockTop, COL.rockRim, COL.rockFront];
    if (this.theme === 'ascent') { if (mat === 'rock') C[1] = 0x93988f; else if (mat === 'plank') { C[0]=0x5e5950; C[1]=0x939081; C[2]=0x292b28; } }
    // (the mine's climbs and the gatehouse's steps: the level's own floor carried up onto the
    // ledge and a shored, shadowed face under it: view/ClimbRelief.js)
    if (mat === 'rock' && !b.tag && b.kind === 'block' && hasRelief(this.theme)) {
      if (this.climbed(b)) { top.setVisible(false); front.setVisible(false); return; } // (in the climb's own painting)
      const over = this.terrain.inPit((x0 + x1) / 2, b.z1 - 1); const down = Math.max(0, b.top) + (over ? 120 : 0);
      if (drawRelief(this, v, x0, x1, yTop0, yTop1, down, over)) {
        this.ledgeKit(v, x0, x1, yTop0, yTop1, down, this.theme === 'ascent' ? 'siege' : 'ledge');
        if (this.minePillar(v, x0, x1, w, yTop1)) v.relief[1].setVisible(false);
        top.setVisible(false); front.setVisible(false);
        return;
      }
    }
    // top face (where you stand): the lightest surface around (painted, when its tile exists)
    const sceneDeck=false; // Deck remains under the proportionally sized scene.
    // (rock: its outline broken well in, ends and lip, not a ruled box cut square against the
    // backdrop: Nick 2026-12-11, "overlapping art that doesn't seam", the Ascent's battery steps)
    const chip = mat === 'rock' ? ROCK_CHIP : undefined;
    const topArt = sceneDeck || mat !== 'iron' && this.surface(v, 'top', mat === 'plank' ? 'plank' : (b.mat === 'siegeGround' || (this.theme === 'ascent' && b.x0 >= 6200 && b.x1 <= 7600)) ? 'siege_top' : 'rock_top', x0, yTop0, w, yTop1 - yTop0, b.z0 - 0.6, chip);
    if (!topArt) top.fillStyle(C[0], 1).fillRect(x0, yTop0, w, yTop1 - yTop0);
    if (mat === 'plank' && !topArt) { top.fillStyle(COL.plankCrack, 0.8); for (let x = x0 + 16; x < x1; x += 18) top.fillRect(x, yTop0, 2, yTop1 - yTop0); }
    if (mat === 'rock' && !topArt) {
      // flagstones receding into the lane, darker toward the back: it reads as a floor, not a wall
      const depth = yTop1 - yTop0;
      top.fillStyle(0x000000, 0.25).fillRect(x0, yTop0, w, depth * 0.35);
      top.lineStyle(1, COL.rockSeam, 1);
      for (let y = yTop0 + 18; y < yTop1 - 4; y += 26) top.lineBetween(x0, y, x1, y);
      for (let y = yTop0, row = 0; y < yTop1; y += 26, row++) {
        for (let x = x0 + (row % 2) * 30 + 20; x < x1; x += 60) top.lineBetween(x, y, x, Math.min(yTop1, y + 26));
      }
    }
    // (the mine: a torch-lit rim, not a white line round every ledge: Nick's level 3 review)
    const lit = this.mine || this.theme === 'gates'; // (and the gatehouse's stone: brazier-lit, not a white line)
    // (the Black Keep: a faint violet torchlit edge on its painted basalt: level 6 review)
    const rim = lit && mat !== 'iron' ? (mat === 'plank' ? 0x9a6a3a : 0x7a6a58) : this.theme === 'keep' && mat === 'rock' ? 0x6a5a88 : C[1];
    if (!topArt) raggedLine(top, x0, x1, yTop0, rim, 0.75, 2, b.x0);
    // the landing rim along the front edge
    raggedLine(front, x0, x1, yTop1 - 0.5, rim, lit ? 0.7 : this.theme === 'ascent' ? .28 : 0.9, lit ? 2 : this.theme === 'ascent' ? 1.2 : 3, b.x0 + 7);
    // front face, down to the floor (or into the dark, over a pit)
    const floorY = b.z1;
    // rock goes down to the floor (or on down into the dark over a pit); a plank and the
    // cage are thin things hanging in the air
    const depthDown = mat === 'plank' ? 12 : mat === 'iron' ? 16
      : Math.max(0, b.top) + (this.terrain.inPit((x0 + x1) / 2, b.z1 - 1) ? 120 : 0);
    // (the Ascent's battery: its raised gun terrace faces you as a timber-revetted earthwork, not bare rock)
    const siegeFront = this.theme === 'ascent' && (b.mat === 'siegeGround' || (b.x0 >= 6200 && b.x1 <= 7600)) && b.tag !== 'batteryGate';
    const frontArt = mat === 'rock' && ((siegeFront && this.surface(v, 'front', 'siege_front', x0, yTop1 + 1, w, depthDown, b.z1 + 0.4, chip)) || this.surface(v, 'front', 'rock_front', x0, yTop1 + 1, w, depthDown, b.z1 + 0.4, chip));
    // (and its ends in shade where the ground drops away beside it, as the village's roofs)
    if (mat === 'rock' && topArt) this.shadeEnds(v, x0, x1, yTop0, yTop1);
    // (the painted ledge kit, where the level has one: a broken coping lip along the front edge,
    // broken-off stone ends where the ground drops away beside it, rubble at its foot; not a box)
    if (mat === 'rock' && frontArt) this.ledgeKit(v, x0, x1, yTop0, yTop1, depthDown, siegeFront ? 'siege' : 'ledge');
    if (!frontArt) front.fillStyle(C[2], 1).fillRect(x0, yTop1 + 1, w, depthDown);
    if (mat === 'rock' && !frontArt) {
      front.fillStyle(COL.rockShade, 1);
      for (let y = yTop1 + 14; y < floorY; y += 22) front.fillRect(x0, y, w, 2);
    } else if (mat === 'rock') {
      // (painted)
    } else if (mat === 'iron') {
      // the gibbet cage: bars and a chain up out of sight
      front.fillStyle(COL.ironRim, 0.7);
      for (let x = x0 + 6; x < x1; x += 12) front.fillRect(x, yTop1 - 60, 2, 60);
      front.fillRect(x0, yTop1 - 62, w, 3);
      front.fillStyle(COL.iron, 1).fillRect((x0 + x1) / 2 - 1, yTop1 - 700, 3, 640);
    } else {
      front.fillStyle(COL.plankCrack, 1);
      for (let x = x0 + 10; x < x1; x += 22) front.fillRect(x, yTop1 + 2, 2, depthDown);
      // The ascent is a broken road bridge, not suspended stepping platforms.
      if (this.theme === 'ascent') {
        if (!topArt) {
        top.lineStyle(2, 0x3a251a, 0.9);
        for (let y = yTop0 + 13; y < yTop1; y += 16) top.lineBetween(x0, y, x1, y);
        top.lineStyle(1, 0xbea785, 0.6);
        for (let y = yTop0 + 5; y < yTop1; y += 16) top.lineBetween(x0 + 3, y, x1 - 3, y);
        }
        front.lineStyle(1, 0x797e71, .25).lineBetween(x0, yTop1 + 2, x1, yTop1 + 2);
      } else {
      // hung on two ropes from above
      // (the painted lift chain where it's in, a ruled line only without it)
      if (!this.hangChains(v, [x0 + 8, x1 - 8], yTop1 + 2, 600, 0.3, b.z1 + 0.45)) front.fillStyle(0x8a7a5a, 0.9).fillRect(x0 + 6, yTop1 - 400, 2, 400).fillRect(x1 - 8, yTop1 - 400, 2, 400);
      }
    }
    if (this.theme === 'ascent') {
      vFade(front,x0,yTop1+1,w,Math.min(depthDown,18),0x070d12,.38,0);
      if (mat === 'rock' && depthDown > 60) vFade(front,x0,yTop1+18,w,depthDown-18,0x0a1014,0,.5); // (a tall face falls into shade toward its foot: it reads as a drop, not a grey slab)
      if (mat === 'rock' && !b.bridgePier) vFade(top,x0,yTop0,w,14,0x101820,.22,0);
    }
    if (mat === 'rock' && this.minePillar(v, x0, x1, w, yTop1)) front.setVisible(false);
    top.setDepth(b.z0 - .5);
    front.setDepth(b.z1 + .5);
  }

  // The mine's broken gallery: a pillar left standing over the drop wears its painted face,
  // timber-braced and iron-banded, fading into the black below: ChatGPT 2026-11-26. False for
  // any other block.
  minePillar(v, x0, x1, w, yTop1) {
    const { b } = v; const pk = artKey('mine', 'pillar');
    if (!this.mine || w > 90 || b.top < 100 || !this.terrain.inPit((x0 + x1) / 2, b.z1 + 2) || !this.scene.textures.exists(pk)) return false;
    v.art ??= this.scene.add.image(0, 0, brokenTop(this.scene.textures, pk)).setOrigin(0.5, 0.1);
    const kx = (w * 1.16) / (v.art.frame.width * 0.8);
    v.art.setPosition((x0 + x1) / 2, yTop1).setScale(kx, kx * 1.35).setDepth(b.z1 + 0.5).setVisible(true);
    return true;
  }

  // The mine's rotten planks (assets/env/mine/planks_rotten.png, ChatGPT 2026-11-26): the
  // bundle of boards turned on its side, so the boards run ACROSS the gap like a duckboard laid
  // over the drop (stood upright along the depth, on ropes from the ceiling, they read as doors
  // hanging in the dark: level 3 polish, 2026-11-27). Off the floor they stand on a squared pit
  // prop going down into the dark (timber_bridge.png stood on end), not on ropes.
  drawMinePlanks(v, x0, x1, yTop0, yTop1) {
    const { top, front, b } = v;
    const key = artKey('mine', 'planks_rotten');
    const depth = yTop1 - yTop0;
    const w = x1 - x0;
    // ONE painted rotten deck (assets/env/mine/duckboard_1/3.png, ChatGPT 2026-12-20): the
    // slices of pit-prop timber below read as the same plank stamped over and over (Nick's
    // inconsistency sweep, 2026-12-18)
    const deck = artKey('mine', b.x0 % 2 ? 'duckboard_3' : 'duckboard_1');
    if (this.scene.textures.exists(deck)) {
      v.arts ??= [];
      const img = v.arts[0] ??= this.scene.add.image(0, 0, deck).setOrigin(0.5, 0);
      const k = this.mine ? 1 : 0.8; // (cooler and darker away from the mine's torches)
      const c = Phaser.Display.Color.GetColor(Math.round(245 * k), Math.round(212 * k), Math.round(170 * k)); // (in the torchlight)
      img.setTexture(deck).setPosition((x0 + x1) / 2, yTop0 - depth * 0.06).setDisplaySize(w * 1.1, depth * 1.2)
        .setFlipX(!!(b.x0 % 3 === 0)).setTint(c).setDepth(b.z0 - 0.5).setVisible(true); // (behind whoever stands on it)
      for (let i = 1; i < v.arts.length; i++) v.arts[i].setVisible(false);
      top.setVisible(false);
      front.clear().setVisible(false);
    } else {
    // short lengths of the squared pit-prop timber (timber_bridge.png, cropped) laid side by side
    // across the gap, back to front like a duckboard, a shade greener and darker than the
    // river's sound timber: rotten (one length per 22 of depth, the back ones darker)
    const tk = artKey('mine', 'timber_bridge');
    const slatKey = this.scene.textures.exists(tk) ? tk : key;
    const rows = Math.max(3, Math.round(depth / 22));
    v.arts ??= [];
    for (let i = 0; i < rows; i++) {
      const img = v.arts[i] ??= this.scene.add.image(0, 0, slatKey).setOrigin(0.5, 0.35);
      const fw = img.frame.width;
      const seg = slatKey === tk ? Math.round(fw * 0.28) : fw;
      const off = slatKey === tk ? Math.round(((b.x0 * 7 + i * 331) % 1000) / 1000 * (fw - seg)) : 0;
      img.setCrop(off, 0, seg, img.frame.height);
      const sc = (w * 1.16) / seg;
      // (over the chase's drops they're where your life hangs: lit, warm and plain to see, the
      // back ones only a little darker; they were murky, Nick 2026-11-28)
      const k = (this.mine ? 1 : 0.55) + (this.mine ? 0.2 : 0.35) * (i / Math.max(1, rows - 1));
      const [cr, cg, cb] = this.mine ? [255, 228, 180] : [200, 215, 180];
      img.setScale(sc).setPosition((x0 + x1) / 2 - (off + seg / 2 - fw / 2) * sc + ((i * 5) % 3 - 1) * 3, yTop0 + depth * ((i + 0.5) / rows))
        .setTint(Phaser.Display.Color.GetColor(Math.min(255, Math.round(cr * k)), Math.min(255, Math.round(cg * k)), Math.min(255, Math.round(cb * k))))
        .setAngle(((b.x0 + i * 13) % 5 - 2) * 0.8)
        .setDepth(i === rows - 1 ? b.z1 + 0.6 : b.z0 - 0.5 + i * 0.01).setVisible(true);
    }
    for (let i = rows; i < v.arts.length; i++) v.arts[i].setVisible(false);
    top.setVisible(false);
    front.clear().setVisible(false);
    }
    // (the mine: torchlight caught along the boards' front edge, where you land)
    if (this.mine) {
      v.lip ??= this.scene.add.graphics();
      v.lip.clear().setDepth(b.z1 + 0.62).setVisible(true).setBlendMode(Phaser.BlendModes.ADD);
      raggedLine(v.lip, x0 + 2, x1 - 2, yTop1 - 2, 0xd08a40, 0.55, 2, b.x0 + 3);
      if (!this.scene.textures.exists(deck)) v.lip.fillStyle(0xb06a28, 0.16).fillRect(x0 + 2, yTop0 + 2, w - 4, depth - 4);
    }
    const pk = artKey('mine', 'timber_bridge');
    if (b.top > 0 && this.scene.textures.exists(pk)) {
      // (a braced trestle: two legs a little apart at the foot, a beam across under the boards.
      // One post in the middle made a signboard of it)
      const pf = this.scene.textures.getFrame(pk); const len = 260; const leg = Math.min(w * 0.2, 13);
      if (!v.post) {
        const tint = this.mine ? 0xc8b49a : 0x8a8076;
        const wood = (x, y, long, thick, deg) => {
          const im = this.scene.add.image(0, 0, pk).setTint(tint).setAngle(deg);
          const cut = Math.min(pf.width * 0.94, (long / thick) * pf.height); // (a length of the timber, its grain not squeezed)
          im.setCrop(0, 0, cut, pf.height).setOrigin(cut / 2 / pf.width, 0.5).setPosition(x, y).setScale(long / cut, thick / pf.height);
          return im;
        };
        v.post = this.scene.add.container(0, 0, [
          wood(-w * 0.32, len / 2, len, leg, 91.5), wood(w * 0.32, len / 2, len, leg, 88.5), wood(0, 40, w * 0.74, leg * 0.7, 22), wood(0, 5, w * 0.94, leg, 0)]);
      }
      v.post.setPosition((x0 + x1) / 2, yTop1 + 4).setDepth(b.z1 + 0.55).setVisible(true);
      // (fading into the dark of the drop)
      v.postFade ??= this.scene.add.graphics();
      v.postFade.clear().fillGradientStyle(0x05070a, 0x05070a, 0x05070a, 0x05070a, 0, 0, 1, 1)
        .fillRect(x0 - 4, yTop1 + 60, w + 8, len - 50).setDepth(b.z1 + 0.56).setVisible(true);
    } else { v.post?.setVisible(false); v.postFade?.setVisible(false); }
  }

  // The mine's lift (assets/env/mine/lift.png, ChatGPT 2026-11-26): its timber floor is where you
  // stand, the rail behind; the chains from its corners run on up out of sight (lift_chain.png,
  // repeated), so it hangs from the dark rather than from nothing.
  drawMineLift(v, x0, x1, yTop0, yTop1) {
    const { top, front, b } = v;
    const s = this.scene;
    const key = artKey('mine', 'lift'); const ck = artKey('mine', 'lift_chain');
    const fr = s.textures.getFrame(key);
    const W = (x1 - x0) * 1.35; const k = W / fr.width;
    const cx = (x0 + x1) / 2;
    v.art ??= s.add.image(0, 0, key).setOrigin(0.5, 0.97);
    v.art.setPosition(cx, yTop1 + 6).setScale(k).setDepth(b.z0 - 0.4).setVisible(true);
    const imgTop = yTop1 + 6 - fr.height * k * 0.97;
    if (s.textures.exists(ck)) {
      const cf = s.textures.getFrame(ck);
      v.chains ??= [0, 1].map(() => s.add.tileSprite(0, 0, cf.width, 10, ck).setOrigin(0.5, 1));
      [158 / 976, 818 / 976].forEach((u, i) => {
        const h = Math.max(10, imgTop + 4 - (yTop0 - 900));
        v.chains[i].setPosition(cx + (u - 0.5) * W, imgTop + 4).setSize(cf.width, h / k).setScale(k).setTilePosition(0, -(b.top / k) % cf.height)
          .setDepth(b.z0 - 0.45).setVisible(true);
      });
    }
    top.setVisible(false); front.setVisible(false);
  }

  // Painted chains (assets/env/mine/lift_chain.png) from each of `xs` at y up out of sight.
  // False if they aren't in. They stir a little: swayChains, every frame.
  hangChains(v, xs, y, up, scale, depth) {
    const s = this.scene; const ck = artKey('mine', 'lift_chain');
    if (!s.textures.exists(ck)) return false;
    const cf = s.textures.getFrame(ck);
    v.chains ??= xs.map(() => s.add.tileSprite(0, 0, cf.width, 10, ck).setOrigin(0.5, 1));
    v.chains.forEach((c, i) => c.setPosition(xs[i], y).setSize(cf.width, up / scale).setScale(scale).setDepth(depth).setVisible(true));
    return true;
  }

  // What hangs on chains stirs on them: a slow swing of a px or two at eye height, held at the
  // hook (the platform itself never moves: you stand on it). The mine's lift and its gate.
  swayChains(v) {
    if (!v.chains) return;
    const t = this.scene.time.now / 1000;
    v.chains.forEach((c, i) => c.setRotation((Math.sin(t * 0.9 + v.b.id + i * 0.7) + 0.5 * Math.sin(t * 1.7 + i)) * 0.006));
  }

  // Stepping stones in a wood stream: two or three wet boulders filling the block's footing,
  // mossy and lit on top where you land, dark and wet down into the water, foam round them.
  drawStones(v, x0, x1, yTop0, yTop1) {
    const { top, front, b } = v;
    const w = x1 - x0; const depth = yTop1 - yTop0;
    const rows = Math.max(2, Math.round(depth / 45));
    // painted (ChatGPT, 2026-11-19: three wet boulders, tools/cut-water-art.py): one per row,
    // their flat tops where you land, the back ones darker
    const keys = (this.mine ? [0, 1, 2].map((n) => artKey('mine', `stone_${n}`)) : [1, 2, 3, 4, 5, 6].map((n) => artKey('wood', `water_stone_${n}`))).filter((k) => this.scene.textures.exists(k));
    if (!this.mine && keys.length >= WOOD_STONES.length) { this.scatterStones(v, x0, x1, yTop0, yTop1, keys); return; }
    if (keys.length) {
      v.arts ??= [];
      for (let i = 0; i < rows; i++) {
        const key = keys[(Math.round(b.x0 / 10) + i) % keys.length];
        const img = v.arts[i] ??= this.scene.add.image(0, 0, key).setOrigin(0.5, STONE_TOP);
        const cy = yTop0 + depth * ((i + 0.5) / rows);
        const cx = (x0 + x1) / 2 + (wob(i, b.x0) - 0.5) * w * 0.2;
        const k = 0.7 + 0.3 * (i / Math.max(1, rows - 1));
        img.setTexture(key).setPosition(cx, cy).setScale((w * 1.25) / img.frame.width).setFlipX((i + Math.round(b.x0)) % 2 === 1)
          .setTint(Phaser.Display.Color.GetColor(Math.round(255 * k), Math.round(255 * k), Math.round(255 * k)))
          .setDepth(i === rows - 1 ? b.z1 + 0.5 : b.z0 - 0.5 + i * 0.01).setVisible(true);
      }
      top.setVisible(false); front.setVisible(false);
      return;
    }
    const drop = Math.max(0, b.top) + 18; // (down into the water)
    // a stone's outline: a rough, flattish lump, never a clean ellipse
    const lump = (cx, cy, rx, ry, seed) => {
      const pts = [];
      for (let a = 0; a < 14; a++) {
        const t = (a / 14) * Math.PI * 2;
        const r = 0.82 + wob(a, seed) * 0.3;
        pts.push({ x: cx + Math.cos(t) * rx * r, y: cy + Math.sin(t) * ry * r * (Math.sin(t) > 0 ? 1.05 : 0.9) });
      }
      return pts;
    };
    for (let i = 0; i < rows; i++) {
      const seed = b.x0 * 0.37 + i * 5.1;
      const cy = yTop0 + depth * ((i + 0.5) / rows);
      const ry = (depth / rows) * (0.36 + wob(i + 9, b.x0) * 0.08);
      const cx = (x0 + x1) / 2 + (wob(i, b.x0) - 0.5) * w * 0.28;
      const rx = w * (0.4 + wob(i + 3, b.x0) * 0.14);
      const g = i === rows - 1 ? front : top;
      // the foam where the water parts round it, then its wet flank down into the stream
      g.fillStyle(0xd8e4e8, 0.22).fillEllipse(cx, cy + drop * 0.9, rx * 2.5, ry * 1.4);
      g.fillStyle(0x0c0f10, 1).fillPoints(lump(cx, cy + drop * 0.55, rx * 1.02, ry + drop * 0.5, seed), true);
      // its top, where you land: dark wet stone, a little moss, a cold glint on the lip
      g.fillStyle(0x2a302f, 1).fillPoints(lump(cx, cy, rx, ry, seed + 1), true);
      g.fillStyle(0x36403a, 1).fillPoints(lump(cx - rx * 0.12, cy - ry * 0.22, rx * 0.7, ry * 0.55, seed + 2), true);
      g.fillStyle(0x2f3d22, 0.7).fillPoints(lump(cx - rx * 0.3, cy - ry * 0.35, rx * 0.35, ry * 0.3, seed + 3), true);
      g.lineStyle(1.5, 0x9aa8ac, 0.35);
      g.beginPath(); g.arc(cx, cy - ry * 0.1, rx * 0.88, 0.35, 1.25); g.strokePath();
    }
    top.setDepth(b.z0 - 0.5);
    front.setDepth(b.z1 + 0.5);
  }

  // The wood's stepping stones, scattered (Nick, 2026-12-02: "the same stone repeated in a neat
  // grid. Vary the stones and scatter them"): two or three DIFFERENT painted stones per block, each
  // its own size, a little off the line and turned, unevenly spaced back to front, so the two
  // blocks over a stream never read as one stone tiled. Every stone is at least as wide as the
  // block's footing and its top stays over it, so where you can stand is still where a stone is.
  scatterStones(v, x0, x1, yTop0, yTop1, keys) {
    const { top, front, b } = v;
    const w = x1 - x0; const depth = yTop1 - yTop0;
    const seed = Math.round(b.x0 / 10) + Math.round(b.z0 / 10) * 0.37;
    // (not the same count on every block: one stream's two blocks get three stones and two)
    const rows = Math.max(2, Math.round(depth / 45) - (Math.round(b.x0 / 10) % 2));
    // a shuffle of the six, its own for this block (none twice on one block)
    const order = keys.map((k, n) => ({ n, r: wob(n + 20, seed) })).sort((a, c) => a.r - c.r).map((o) => o.n);
    if (Math.round(b.x0 / 10) % 2) order.reverse(); // (so the next block over starts from other stones)
    // unevenly spaced back to front: each gap its own, the whole run still filling the footing
    const gaps = Array.from({ length: rows }, (_, i) => 0.5 + wob(i + 40, seed));
    const sum = gaps.reduce((a, c) => a + c, 0);
    v.arts ??= [];
    let run = 0;
    for (let i = 0; i < rows; i++) {
      const n = order[i % order.length]; const fit = WOOD_STONES[n];
      const t = (run + gaps[i] / 2) / sum; run += gaps[i];
      const img = v.arts[i] ??= this.scene.add.image(0, 0, keys[n]);
      img.setTexture(keys[n]).setOrigin(0.5, fit.top);
      // its size: the stones as painted, one against another (the cobble smaller than the boulder),
      // never narrower than the footing; the ones nearer the camera a touch bigger
      const fw = img.frame.width * fit.wide;
      const tall = img.frame.height / img.frame.width > 0.7 ? 0.85 : 1; // (the boulder and the split rock stand high: a touch smaller)
      const want = Math.max(w * 1.1, w * (1.05 + wob(i + 60, seed) * 0.6) * (fw / 240)) * (rows < 3 ? 1.25 : 1) * tall;
      const k = 0.7 + 0.3 * (i / Math.max(1, rows - 1));
      // off the line, never so far its top leaves the footing
      const cx = (x0 + x1) / 2 + (wob(i, seed) - 0.5) * 2 * Math.min(w * 0.3, (want - w) / 2 + w * 0.12);
      img.setPosition(cx, yTop0 + depth * t).setScale(want / fw)
        .setAngle((wob(i + 80, seed) - 0.5) * 9).setFlipX(wob(i + 90, seed) > 0.5)
        .setTint(Phaser.Display.Color.GetColor(Math.round(255 * k), Math.round(255 * k), Math.round(255 * k)))
        .setDepth(i === rows - 1 ? b.z1 + 0.5 : b.z0 - 0.5 + i * 0.01).setVisible(true);
    }
    for (let i = rows; i < v.arts.length; i++) v.arts[i].setVisible(false);
    top.setVisible(false); front.setVisible(false);
  }

  // A log bridge in the wood: the painted fallen trunk laid several times from the back of
  // the walk to the front, each further one darker, so the walk is trunks lashed together
  drawLogRaft(v, x0, x1, yTop0, yTop1) {
    const { top, front, b } = v;
    if (this.scene.textures.exists('wood-raft')) {
      // the painted footbridge: four logs lashed side by side, seen from above and in front
      // (Nick's review 2026-11-27: the trunk laid over itself read as a flat raft from above,
      // with code lashings like two sticks). Its walk fills the block back to front.
      v.raft ??= this.scene.add.image(0, 0, 'wood-raft').setOrigin(0.5, 0);
      const lw = (x1 - x0) * 2.0;
      v.raft.setPosition((x0 + x1) / 2, yTop0 - 10).setDisplaySize(lw, (yTop1 - yTop0) + 34)
        .setTint(0xc8ccc4, 0xc8ccc4, 0x8a9088, 0x8a9088).setDepth(b.z0 + 0.2).setVisible(true);
      v.art?.setVisible(false);
      for (const a of v.arts ?? []) a.setVisible(false);
      top.setVisible(false); front.setVisible(false);
      return;
    }
    const depth = yTop1 - yTop0;
    const n = Math.max(2, Math.round(depth / 24));
    const lw = (x1 - x0) * LOG_FIT.wide;
    v.arts ??= [];
    for (let i = 0; i < n - 1; i++) {
      const img = v.arts[i] ??= this.scene.add.image(0, 0, 'bridge-log').setOrigin(0.5, LOG_FIT.walk);
      const y = yTop0 + depth * ((i + 0.6) / n);
      const k = 0.55 + 0.45 * (i / (n - 1));
      img.setPosition((x0 + x1) / 2 + (i % 2 ? 6 : -6), y).setScale((lw * (0.92 + 0.08 * k)) / img.frame.width)
        .setTint(Phaser.Display.Color.GetColor(Math.round(200 * k), Math.round(200 * k), Math.round(200 * k))).setDepth(b.z0 + i * 0.01).setVisible(true);
    }
    // (the front trunk is the one drawBlock placed; the lashings across all of them)
    top.lineStyle(2, 0x6a5a3a, 0.8);
    for (const lx of [x0 + 10, x1 - 10]) top.lineBetween(lx, yTop0 + 4, lx, yTop1 - 2);
    top.setDepth(b.z0 + 0.2).setVisible(true);
    front.setVisible(false);
  }

  // A painted surface tile (data/levelArt.js `surfaces`) over one face of a block, lined up
  // with the world so neighbouring blocks continue each other. False if it isn't painted.
  // A big roof's two painted ends (data/levelArt.js 'roof_gable'): standing from the eave up
  // past the ridge, the inner side faded into the roof's own slates
  roofEnds(v, x0, x1, yTop0, yTop1, b) {
    const key = artKey('village', 'roof_gable');
    if (!this.scene.textures.exists(key)) return;
    if (!v.gables) {
      const fk = `${key}-soft`;
      if (!this.scene.textures.exists(fk)) {
        const src = this.scene.textures.get(key).getSourceImage();
        const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
        const x = c.getContext('2d'); x.drawImage(src, 0, 0);
        x.globalCompositeOperation = 'destination-in';
        const g = x.createLinearGradient(0, 0, src.width, 0); // (one fill: destination-in clears what it doesn't cover)
        g.addColorStop(0, 'rgba(0,0,0,0.15)'); g.addColorStop(0.12, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,1)');
        x.fillStyle = g; x.fillRect(0, 0, src.width, src.height);
        this.scene.textures.addCanvas(fk, c);
      }
      v.gables = [0, 1].map((i) => this.scene.add.image(0, 0, fk).setOrigin(1, 1).setFlipX(i === 0).setTint(0xb8a8a0));
    }
    // The painting's bargeboard runs from its peak (PEAK, in its own pixels) down to the
    // gutter at its outer foot (FOOT). Scaled so the peak stands just over the ridge, and
    // squeezed sideways on a short roof so the two ends never meet.
    const W = v.gables[0].width, H = v.gables[0].height;
    const PEAK = { u: 52, v: 115 }, FOOT = { u: 690, v: 1330 };
    const footY = yTop1 + 14;
    const sy = (footY - (yTop0 - 30)) / (H - PEAK.v);
    const sx = Math.min(sy, ((x1 - x0) * 0.38) / (W - PEAK.u));
    const [L, R] = v.gables;
    R.setOrigin(1, 1).setScale(sx, sy).setPosition(x1 + 10, footY).setDepth(b.z0 - 0.4).setVisible(true);
    L.setOrigin(0, 1).setScale(sx, sy).setPosition(x0 - 10, footY).setDepth(b.z0 - 0.4).setVisible(true);
    // ...and outside the bargeboard the roof's flank falls away into shadow, so the end
    // reads as a sloping gable and not more shingles past it
    v.flank ??= this.scene.add.graphics();
    const g = v.flank.clear().setDepth(b.z0 - 0.45).setVisible(true);
    for (const side of [1, -1]) {
      const ox = side > 0 ? x1 + 10 : x0 - 10;
      const at = (p) => ({ x: ox - side * (W - p.u) * sx, y: footY - (H - p.v) * sy });
      const pk = at(PEAK), ft = at(FOOT);
      const edge = side > 0 ? x1 : x0;
      const top = Math.max(yTop0, pk.y);
      const t = (top - pk.y) / ((ft.y - pk.y) || 1); // (where the board crosses the roof's back edge)
      const cx = pk.x + (ft.x - pk.x) * t;
      g.fillStyle(0x0a0604, 0.55).fillPoints([{ x: cx, y: top }, ft, { x: edge, y: ft.y }, { x: edge, y: top }], true);
    }
  }

  surface(v, slot, name, x, y, w, h, depth, amp) {
    const key = artKey(this.theme, `surf-${name}`);

    if (!name || w <= 0 || h <= 0 || !this.scene.textures.exists(key)) return false;
    const conf = LEVEL_ART[this.theme]?.surfaces?.[name] ?? {};
    v.tiles ??= {};
    const t = v.tiles[slot] ??= this.scene.add.tileSprite(0, 0, 1, 1, key).setOrigin(0);
    const img = this.scene.textures.get(key).getSourceImage();
    const sc = (conf.fit ? h : conf.px ?? 128) / img.height;
    t.setPosition(x, y).setSize(w, h).setDisplaySize(w, h).setTileScale(sc, sc).setDepth(depth).setVisible(true);
    if (this.theme === 'ascent') t.setTint(slot === 'front' ? 0xa8b0ae : 0xe5e5d8);
    else if (conf.tint) t.setTint(conf.tint); // (level 5's gatehouse stone: down to the floor's light, Nick's polish pass)
    t.tilePositionX = x / sc;
    // its outline worn and chipped (a mask), not a ruled rectangle
    v.masks ??= {};
    let m = v.masks[slot];
    if (!m) { m = v.masks[slot] = this.scene.make.graphics({ add: false }); t.setMask(m.createGeometryMask()); }
    m.clear().fillStyle(0xffffff, 1).fillPoints(raggedRect(x, y, w, h, Math.round(v.b.x0) + (slot === 'top' ? 0 : 11), slot === 'top' ? 'bottom' : 'top', amp), true);
    return true;
  }

  // A portcullis (the mine): a tall iron grille across the lane, its chain running up out
  // of sight to the counterweight; gone (raised) once that's broken (Stage.openWay).
  drawSiegeGate(v, x0, x1) {
    const {top, front, b} = v;
    top.setVisible(false);
    const floor=140, y=b.z0-b.top, bottom=b.z1-floor, height=bottom-y, w=x1-x0;
    // A continuous timber gate seen edge-on across the ridge, without repeated peaks.
    this.surface(v,'front','plank',x0,y,w,height,b.z1+.4,1.5);
    front.fillStyle(0x111719,.3).fillRect(x1-8,y,8,height);
    front.lineStyle(3,0x202422,.85);
    for(let z=b.z0+45;z<b.z1;z+=110)front.lineBetween(x0,z-floor,x1,z-floor);
    for(const yy of[y+height*.25,y+height*.72]){
      front.fillStyle(0x202727,.9).fillRect(x0,yy,w,7);
      front.fillStyle(0x8a8b77,.6).fillCircle(x0+7,yy+3,1.5);
    }
    front.setDepth(b.z1+0.5);
  }

  drawPortcullis(v, x0, x1, yTop0, yTop1) {
    const { top, front, b } = v;
    const fy = b.z1; const h = b.top;
    // (the mine's: painted straight on, ChatGPT 2026-12-27 (tools/mine-gate/cut-gate-art.py),
    // sheared once across the lane like the Iron Gates' drop gate: back post up at the back
    // edge, front post at x0 on the front edge. Lit to the mine, warm at the top, dark at the
    // teeth; its chain runs up from the ring on its top beam. The old one was a sliver lit
    // orange down one edge: Nick 2026-12-27, "the sizing is weird and the lighting")
    const pk = artKey('mine', 'portcullis');
    if (this.mine && this.scene.textures.exists(pk)) {
      const s = this.scene; const T = s.textures;
      const P = PORTCULLIS; const depth = b.z1 - b.z0; const H = h + P.over;
      const key = `mine-portcullis-${b.id ?? b.tag}`;
      if (!T.exists(key)) {
        const src = T.get(pk).getSourceImage();
        const c = document.createElement('canvas'); c.width = P.lean; c.height = Math.ceil(H + depth);
        const g = c.getContext('2d');
        g.setTransform(P.lean / src.width, depth / src.width, 0, H / src.height, 0, 0);
        g.drawImage(src, 0, 0);
        T.addCanvas(key, c);
      }
      v.portcullis = { x: x0 - P.lean, y: b.z0 - H, lean: P.lean, H, depth };
      v.art ??= s.add.image(0, 0, key).setOrigin(0, 0);
      v.art.setPosition(x0 - P.lean, b.z0 - H).setDepth(b.z1 + 0.5).setVisible(true).setTint(P.top, P.top, P.low, P.low);
      const ck = artKey('mine', 'lift_chain');
      if (s.textures.exists(ck)) {
        const cf = s.textures.getFrame(ck);
        // the ring: the middle of the top beam, half way back across the lane
        const ax = x0 - P.lean / 2; const ay = b.z0 - H + depth / 2 + H * P.ring;
        v.chains ??= [s.add.tileSprite(0, 0, cf.width, 10, ck).setOrigin(0.5, 1)];
        v.chains[0].setPosition(ax, ay).setSize(cf.width, 900 / 0.22).setScale(0.22).setDepth(b.z1 + 0.45).setVisible(true).setTint(P.top);
      }
      top.setVisible(false); front.setVisible(false);
      return;
    }
    // (the Iron Gates': the painted grille (prop_dropgate.png, ChatGPT 2026-11-27), sheared
    // once onto a slant across the lane, back foot at the back edge, front foot at x0 on the
    // front edge, so it reads as a gate straight across the way, not a ladder)
    if (this.theme === 'gates' && this.scene.textures.exists('prop-dropgate')) {
      const s = this.scene; const T = s.textures;
      const lean = 150; const depth = b.z1 - b.z0; const H = h + 40;
      const key = `prop-dropgate-wall-${b.id}`;
      if (!T.exists(key)) {
        const src = T.get('prop-dropgate').getSourceImage();
        const c = document.createElement('canvas'); c.width = lean; c.height = Math.ceil(H + depth);
        const g = c.getContext('2d');
        g.setTransform(lean / src.width, depth / src.width, 0, H / src.height, 0, 0);
        g.drawImage(src, 0, 0);
        T.addCanvas(key, c);
      }
      v.art ??= s.add.image(0, 0, key).setOrigin(0, 0);
      v.art.setPosition(x0 - lean, b.z0 - H).setDepth(b.z1 + 0.5).setVisible(true);
      top.setVisible(false); front.setVisible(false);
      return;
    }
    // seen side on it's a thin wall of bars down the whole lane, back to front
    for (let z = b.z0; z <= b.z1; z += 26) {
      front.fillStyle(COL.ironDark, 1).fillRect(x0, z - h, x1 - x0, 6);
      front.fillStyle(COL.ironRim, 0.8).fillRect(x0 + 4, z - h, 4, h);
      front.fillStyle(COL.iron, 1).fillRect(x0 + 12, z - h, 6, h);
    }
    front.fillStyle(COL.iron, 1).fillRect(x0, fy - h, x1 - x0, h * 0.04);
    for (let y = fy - h + 30; y < fy; y += 46) front.fillStyle(COL.ironDark, 1).fillRect(x0 - 2, y, x1 - x0 + 4, 7);
    front.fillStyle(0x8a7a5a, 0.9).fillRect((x0 + x1) / 2, fy - h - 500, 3, 500); // the chain
    top.setDepth(b.z0 - 0.5);
    front.setDepth(b.z1 + 0.5);
  }

  // The mine's portcullis going up (its block no longer solid: Stage.openWay): hauled up into
  // the roof in two heaves, the chain with it, and left hanging there with its teeth showing.
  raisePortcullis(v) {
    if (v.raised) return;
    v.raised = true;
    const s = this.scene; const P = v.portcullis;
    const lift = (P.H + P.depth) * PORTCULLIS.raise; // (its teeth run back up the lane: clear of the front edge too)
    const targets = [v.art, ...(v.chains ?? [])].filter(Boolean);
    // (one tween, two heaves: a jerk up as the weight drops, a beat, then the long haul)
    const heave = (t) => (t < 0.28 ? 0.35 * Math.sin((t / 0.28) * Math.PI / 2) : t < 0.38 ? 0.35
      : 0.35 + 0.65 * (1 - Math.cos(((t - 0.38) / 0.62) * Math.PI)) / 2);
    s.tweens.add({ targets, y: `-=${lift}`, duration: 1500, ease: heave });
  }

  // A fall of rock choking a passage (the mine): boulders heaped to the roof; dug out
  // (gone) once its rubble prop in front is broken.
  drawRubble(v, x0, x1, yTop0, yTop1) {
    const { front, b } = v;
    if (b.drawnBy) { front.clear(); v.top?.clear?.(); return; } // (its prop's painting is the whole fall: StageView makeProp `art`)
    // painted (assets/env/mine/rubble_wall.png, on magenta: cut out once): the whole fall of
    // boulders, from the floor in front up past the top of the wall, its own width
    if (this.scene.textures.exists('rubble-wall-src')) {
      if (!this.scene.textures.exists('rubble-wall')) this.scene.textures.addCanvas('rubble-wall', keyLayer(this.scene.textures.get('rubble-wall-src').getSourceImage(), 'magenta'));
      v.art ??= this.scene.add.image(0, 0, 'rubble-wall').setOrigin(0.5, 1);
      // (a heap, not a column: Nick 2026-11-28, the last leap "is a patchwork". The rockfall at
      // its own shape, a spill wider than the passage each side, its top up to the lane's back
      // edge, where the tunnel mouth painted behind it (view/MineView.js) takes over)
      const wide = x1 - x0 + 290;
      const h = wide * (v.art.frame.height / v.art.frame.width);
      v.art.setPosition((x0 + x1) / 2, b.z1 + 8).setDisplaySize(wide, h).setDepth(b.z1 + 0.5).setVisible(true);
      front.clear();
      return;
    }
    let k = b.id * 97;
    const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
    for (let i = 0; i < 46; i++) {
      const z = b.z0 + r() * (b.z1 - b.z0);
      const y = z - r() * b.top;
      const rad = 14 + r() * 26;
      front.fillStyle(r() < 0.5 ? COL.rockFront : COL.rockTop, 1).fillCircle(x0 + r() * (x1 - x0 + 40) - 20, y, rad);
    }
    front.setDepth(b.z1 + 0.5);
  }

  // The village's ground: a roof (shingles on top, a timber house front below), a fallen
  // beam (a narrow log), a cart, or charred boards over a burning cellar (glowing cracks:
  // they give way). The landing rim along the front edge is always the brightest line.
  drawVillageBlock(v, x0, x1, w, yTop0, yTop1) {
    const { top, front, b } = v;
    const painted = { cart: 'cartwreck', wreckage: 'prop-wreckage-broken' }[b.look];
    if (painted && this.scene.textures.exists(painted)) { this.drawPaintedBlock(v, x0, x1, painted); return; }
    if (b.look === 'mill' && this.drawMillFloor(v, x0, x1)) return;
    const narrow = b.z1 - b.z0 < 80;
    const base = this.supportTop(b);
    const overPit = !base && this.terrain.inPit((x0 + x1) / 2, b.z1 - 1);
    if (b.look === 'chimney') { this.drawChimney(v, x0, x1, w, yTop0, yTop1, b.top - base); return; }
    // (a narrow block is a beam only where it spans a cellar: the steps up to the boy are roofs)
    const mat = b.kind === 'crumble' ? 'board' : (narrow && overPit) || b.top <= 50 ? 'beam' : 'roof';
    const C = mat === 'board' ? [VIL.boardTop, VIL.boardRim, VIL.boardFront]
      : mat === 'beam' ? [VIL.beamTop, VIL.beamRim, VIL.beamFront] : [VIL.roofTop, VIL.roofRim, VIL.roofFront];
    const depth = yTop1 - yTop0;
    // painted tiles when they exist (the wood's fallen trees use its 'log', the village's 'beam')
    const art = { roof: ['roof_top', 'roof_front'], beam: this.village ? ['beam', 'beam'] : ['log', 'log'], board: ['board', null] }[mat];
    // (a roof's outline broken and chipped, shingles missing at its ends, not cut square)
    const bigRoof = mat === 'roof' && !base && depth > 60;
    // one painted house (ChatGPT, Nick's old-art sweep 2026-12-15): its burning slope as the top
    // you stand on, its eave and timbered wall as the front, instead of tiles cut square
    v.roofArt?.forEach((o) => o.setVisible(false));
    if (bigRoof && this.village && this.paintedRoof(v, x0, x1, yTop0, yTop1, b)) {
      this.roofBlaze(v, x0, x1, w, yTop0, b);
      top.setDepth(b.z0 - 0.5);
      front.setDepth(b.z1 + 0.5);
      return;
    }
    const topArt = this.surface(v, 'top', art[0], x0, yTop0, w, depth, b.z0 - 0.6, bigRoof ? 11 : 5);
    if (!topArt) top.fillStyle(C[0], 1).fillRect(x0, yTop0, w, depth);
    if (topArt) {
      // (painted)
    } else if (mat === 'roof') {
      // shingle rows, darker toward the back
      top.fillStyle(0x000000, 0.25).fillRect(x0, yTop0, w, depth * 0.35);
      top.lineStyle(1, VIL.roofSeam, 1);
      for (let y = yTop0 + 12; y < yTop1 - 3; y += 14) top.lineBetween(x0, y, x1, y);
      for (let y = yTop0, row = 0; y < yTop1; y += 14, row++) {
        for (let x = x0 + (row % 2) * 12 + 8; x < x1; x += 24) top.lineBetween(x, y, x, Math.min(yTop1, y + 14));
      }
    } else if (mat === 'beam') {
      top.fillStyle(0x000000, 0.2);
      for (let y = yTop0 + 6; y < yTop1; y += 9) top.fillRect(x0, y, w, 2); // the grain
    } else {
      top.fillStyle(VIL.boardCrack, 0.8);
      for (let x = x0 + 14; x < x1; x += 17) top.fillRect(x, yTop0, 2, depth); // ember-lit cracks between the boards
    }
    // the edges, so you can tell where you can stand, in light and shade rather than drawn
    // lines: a soft dark falloff behind the back edge parts it from the backdrop, the walkable
    // top is warm with firelight and brightest toward the front lip where you land
    const fade = (g, x, y, ww, hh, color, a0, a1) => vFade(g, x, y, ww, hh, color, a0, a1);
    // (not behind a step standing on a roof, or a board: up against the sky or the veiled
    // backdrop it showed as a dark box floating there)
    // A roof has a ridge along its back and an eave board along its lip, running a little past
    // its ends (painted beam): built, not a box cut square out of the shingles
    const ridged = bigRoof && topArt && this.surface(v, 'ridge', 'beam', x0 - 10, yTop0 - 9, w + 20, 14, b.z0 - 0.55, 3);
    if (ridged) v.tiles.ridge.setTint(0x8a7060);
    // the painted burning ridge over that beam, the full width, its tiles on the roof's back edge
    // and its smoke rising off it; over the gable ends' shadowed flanks, under their peaks
    // (ridge tiles at 0.72 of the strip's height, so they sit on the beam)
    // (low: glowing tiles and small licks; the tall fire is roofBlaze's tongues)
    const RIDGE_H = 72;
    if (ridged) this.surface(v, 'ridgeFire', 'ridge_fire', x0 - 10, yTop0 - 9 - RIDGE_H * 0.72, w + 20, RIDGE_H, b.z0 - 0.42, 0);
    // and fire running along the ridge, the length of the roof (view/RoofFire.js): behind
    // whoever stands on it, its foot behind the ridge's uneven tiles, so it has no ruled base
    if (bigRoof && this.village) this.roofBlaze(v, x0, x1, w, yTop0, b);
    if (!base && mat !== 'board' && !ridged) fade(top, x0 - 4, yTop0 - 22, w + 8, 22, 0x000000, 0, 0.7);
    top.fillStyle(0xff9a50, 0.14).fillRect(x0, yTop0, w, depth);
    fade(top, x0, yTop0, w, Math.min(60, depth * 0.45), 0x000000, 0.5, 0);
    fade(top, x0, yTop1 - Math.min(40, depth * 0.45), w, Math.min(40, depth * 0.45), 0xffc890, 0, 0.3);
    const down = mat === 'board' ? 12 : mat === 'beam' && overPit ? 18 : Math.max(0, b.top - base) + (overPit ? 120 : 0);
    // (a board's or a beam's ends darken only down its own thin edge: run on down to the floor
    // they hung two dark posts under every board over the cellar, like a box cut out of the
    // backdrop; Nick 2026-12-27, "the falls are unclear")
    this.shadeEnds(v, x0, x1, yTop0, yTop1, mat === 'board' || (mat === 'beam' && overPit) ? down : undefined);
    const frontArt = art[1] && this.surface(v, 'front', art[1], x0, yTop1 + 1, w, down, b.z1 + 0.4, bigRoof ? 6 : 5);
    // the roof's slate edge hanging over the house front, and its two ends (painted gable
    // ends, the right one mirrored for the left): a house's roof, not a box of shingles
    // (Nick's level 1 review, 2026-11-03). Without the paintings, the old eave board.
    const slates = ridged && frontArt && this.surface(v, 'eave', 'eave', x0 - 12, yTop1 - 14, w + 24, 46, b.z1 + 0.45, 2);
    if (slates) { v.tiles.eave.setTint(0xd8ccc4); this.roofEnds(v, x0, x1, yTop0, yTop1, b); }
    else if (ridged && frontArt && this.surface(v, 'eave', 'beam', x0 - 10, yTop1 + 1, w + 20, 11, b.z1 + 0.45, 3)) v.tiles.eave.setTint(0x6a5040);
    if (!frontArt) front.fillStyle(C[2], 1).fillRect(x0, yTop1 + 1, w, down);
    if (frontArt) {
      // (painted)
    } else if (mat === 'roof') {
      // the house below: timber posts, a beam, a window with fire in it
      front.fillStyle(VIL.timber, 1);
      for (let x = x0; x < x1; x += 70) front.fillRect(x, yTop1 + 1, 6, down);
      front.fillRect(x0, yTop1 + Math.min(down - 4, 34), w, 5);
      if (down > 70) {
        front.fillStyle(0xff7a2a, 0.8);
        for (let x = x0 + 26; x < x1 - 30; x += 140) front.fillRect(x, yTop1 + 46, 18, 16);
      }
    } else if (mat === 'board') {
      // the stubs of the charred joists it rests on, burnt through below
      for (const jx of [x0 + 6, x1 - 13]) {
        front.fillStyle(VIL.timber, 1).fillTriangle(jx, yTop1 + 2, jx + 7, yTop1 + 2, jx + 3, yTop1 + 30);
        front.fillStyle(VIL.boardCrack, 0.9).fillCircle(jx + 3, yTop1 + 26, 2);
      }
    }
    // and the face below the lip falls into shadow, so the edge stands out against it
    fade(front, x0, yTop1 + 1, w, Math.min(30, down), 0x000000, 0.6, 0);
    // (a house front is in its own shadow, the roof above it in the firelight: the top you
    // stand on is always the lighter of the two)
    if (mat === 'roof') front.fillStyle(0x000000, 0.3).fillRect(x0, yTop1 + 1, w, down);
    // (its corners turn away into shadow and its foot sits in soot: no hard-cut sides)
    if (bigRoof && down > 40) {
      const cw = Math.min(22, w * 0.12);
      hFade(front, x0, yTop1 + 1, cw, down, 0x000000, 0.55, 0);
      hFade(front, x1 - cw, yTop1 + 1, cw, down, 0x000000, 0, 0.55);
      vFade(front, x0, yTop1 + down - 26, w, 26, 0x000000, 0, 0.5);
    }
    top.setDepth(b.z0 - 0.5);
    front.setDepth(b.z1 + 0.5);
  }

  // fire running along a roof's ridge (view/RoofFire.js), its length (Nick, 2026-10-24),
  // and smoke rolling up off it
  roofBlaze(v, x0, x1, w, yTop0, b) {
    if (v.fire === undefined) v.fire = roofFire(this.scene, x0 + 4, x1 - 4, yTop0 + 5, { height: 78, depth: b.z0 - 0.62, seed: Math.round(b.x0) });
    placeRoofFire(v.fire, x0 + 4, yTop0 + 5, true);
    // and its smoke rolling up off it (view/SmokeColumn.js, the Longhall's: Nick, 2026-12-05,
    // "more of it through the areas with fire"), a little off the middle, wider roofs taller
    if (v.smoke === undefined) {
      const lean = Math.round(b.x0) % 2 ? 1 : -1;
      v.smoke = smokeColumn(this.scene, 0, 0, { height: Math.min(300, 150 + w * 0.35), depth: b.z0 - 0.385, seed: Math.round(b.x0) + 5, lean, alpha: 0.72 });
      v.smokeAt = 0.35 + ((Math.round(b.x0) * 7) % 30) / 100;
    }
    v.smoke?.place(x0 + w * v.smokeAt, yTop0 + 2).setLevel(1);
  }

  // The painted burning house (data/levelArt.js village 'roof_house', tools/cut-roof-house.py)
  // over a big roof: its shingles from the ridge (RIDGE, in the painting's own pixels) down to
  // the eave (SPLIT) fill the walkable top, behind whoever stands there; below SPLIT the eave
  // board, corbels and timbered wall hang down the front. Its wall (WALL) spans the block. A
  // short roof shows the painting's two ends at their own width, its middle left out.
  paintedRoof(v, x0, x1, yTop0, yTop1, b) {
    const s = this.scene; const key = artKey('village', 'roof_house');
    if (!s.textures.exists(key)) return false;
    const RIDGE = 210, SPLIT = 975, WALL = [60, 1021];
    const W = s.textures.get(key).getSourceImage().width;
    const H = s.textures.get(key).getSourceImage().height;
    const w = x1 - x0; const sy = (yTop1 - yTop0) / (SPLIT - RIDGE);
    const down = Math.max(0, b.top - this.supportTop(b));
    const vF = Math.min(H - SPLIT, Math.round(down / sy) + 2);
    const one = w / (WALL[1] - WALL[0]) >= sy * 0.85;
    const sx = one ? w / (WALL[1] - WALL[0]) : sy;
    v.roofArt ??= [];
    const halves = one ? [[x0 - WALL[0] * sx, 0, W]]
      // (the left half runs 2 px past the middle, under the right: cut edge to cut edge they
      // left a thin light seam down the roof, Nick 2026-12-27)
      : [[x0 - WALL[0] * sx, 0, Math.round(WALL[0] + (w / 2 + 2) / sx)], [x1 - WALL[1] * sx, Math.round(WALL[1] - (w / 2) / sx), W]];
    let n = 0;
    for (const [px, u0, u1] of halves) {
      for (const [top, v0, v1] of [[true, 0, SPLIT], [false, SPLIT, SPLIT + vF]]) {
        const img = v.roofArt[n++] ??= s.add.image(0, 0, key).setOrigin(0, 0);
        img.setPosition(px, yTop0 - RIDGE * sy).setScale(sx, sy).setCrop(u0, v0, u1 - u0, v1 - v0)
          .setDepth(top ? b.z0 - 0.44 : b.z1 + 0.56).setTint(0xe4d8d0).setVisible(true);
      }
    }
    return true;
  }

  // The top of whatever a block stands on: 0 for the floor, or another block's top (the
  // steps up to the boy stand on the second roof). Its front face comes down only that far:
  // drawn on down to the floor it hung over the roof in front of it, so whoever walked to
  // the back of the roof seemed to be walking up the side of a house.
  supportTop(b) {
    const cx = (b.x0 + b.x1) / 2;
    let top = 0;
    for (const o of this.terrain.blocks) if (o !== b && o.solid && o.top < b.top && this.terrain.inside(o, cx, b.z1 - 1)) top = Math.max(top, o.top);
    return top;
  }

  // An end of a walkable top with a drop past it (a cellar, a lower roof): the last stretch
  // of the top and of its face darkens into it, so you can see where your feet run out
  // without a drawn line. A wall or a higher roof past the end: nothing.
  // A raised stone block's edges, painted (assets/env/<theme>/surf_ledge_*.png, ChatGPT
  // 2026-12-14, Nick's old-art sweep: "stacked box" ledges): the coping lip runs the front edge
  // (over the landing rim), and where the ground beside it is lower its end is a broken-off
  // column of the same stone, half past the edge, with fallen rubble at its foot.
  ledgeKit(v, x0, x1, yTop0, yTop1, depthDown, kit = 'ledge') {
    const s = this.scene; const b = v.b;
    const k = (n) => artKey(this.theme, `surf-${kit}_${n}`); // ('siege': the Ascent's battery rampart)
    v.kit ??= [];
    v.kit.forEach((o) => o.setVisible(false));
    if (!s.textures.exists(k('lip'))) return;
    const COURSE = 0.27; // (the kit's stones drawn the size of the rock_front tile's)
    const tint = this.theme === 'ascent' ? 0xa8b0ae : LEVEL_ART[this.theme]?.surfaces?.rock_front?.tint ?? 0xffffff; // (lit as the stone it edges)
    const lipTex = s.textures.get(k('lip')).getSourceImage();
    const lipH = lipTex.height * COURSE;
    const w = x1 - x0;
    // the coping along its far edge (on screen: the wall's top line, which read as a ruler);
    // behind anyone standing on it
    // (where the top reads as ground you look down on, the mine's dirt and the Ascent's rock,
    // `floorTop`: the lip runs its front edge, where you land, and the ends only go down the
    // front face; where it reads as a wall, the Keep's and the gatehouse's masonry, the lip is
    // its far edge, the wall's top line, and the ends run its whole height)
    const floorTop = LEVEL_ART[this.theme]?.surfaces?.[`${kit}_lip`]?.floorTop;
    const lip = v.kit[0] ??= s.add.tileSprite(0, 0, 1, 1, k('lip')).setOrigin(0, floorTop ? 0.45 : 0.62);
    lip.setPosition(x0 - 4, floorTop ? yTop1 : yTop0).setSize(w + 8, lipH).setDisplaySize(w + 8, lipH)
      .setTileScale(COURSE, COURSE).setDepth(floorTop ? b.z1 + 0.55 : b.z0 - 0.45).setTint(tint).setVisible(true);
    lip.tilePositionX = (b.x0 * 3.7) % lipTex.width;
    const zs = [b.z0 + 2, (b.z0 + b.z1) / 2, b.z1 - 2];
    const lower = (x) => zs.some((z) => this.terrain.groundAt(x, z) < b.top - 20);
    const over = this.terrain.inPit((x0 + x1) / 2, b.z1 - 1);
    const y0 = floorTop ? yTop1 - lipH * 0.4 : yTop0 - lipH * 0.5; const yF = yTop1 + depthDown; // (the column: lip to floor)
    if (yF - y0 < 12) return;
    let i = 1;
    for (const [ex, side] of [[x0, 'L'], [x1, 'R']]) {
      const dir = side === 'L' ? 1 : -1;
      if (!lower(ex - dir * 6) || !s.textures.exists(k(`end${side}`))) { i += 3; continue; }
      // the broken end, in two parts: down the top face (behind anyone standing up there) and
      // down the front face (in front of it), so the column runs unbroken from lip to floor
      const fw0 = s.textures.get(k(`end${side}`)).getSourceImage();
      const fw = Math.min(fw0.width * COURSE * 0.9, w * 0.26);
      const sy = (yF - y0) / fw0.height;
      const cut = floorTop ? 0 : Math.max(1, Math.min(fw0.height - 1, Math.round((yTop1 - y0) / sy)));
      for (const [j, top] of [[0, true], [1, false]]) {
        if (top && !cut) continue; // (all of it on the front face)
        const img = v.kit[i + j] ??= s.add.image(0, 0, k(`end${side}`));
        img.setOrigin(side === 'L' ? 0.3 : 0.7, 0).setPosition(ex, y0).setScale(fw / fw0.width, sy)
          .setCrop(0, top ? 0 : cut, fw0.width, top ? cut : fw0.height - cut)
          .setDepth(top ? b.z0 - 0.44 : b.z1 + 0.56).setTint(tint).setVisible(true);
      }
      // rubble fallen at its foot (on the floor, not over a drop)
      if (!over && b.top > 20 && s.textures.exists(k('rubble'))) {
        const rb = v.kit[i + 2] ??= s.add.image(0, 0, k('rubble'));
        const rs = COURSE * (0.7 + ((Math.round(b.x0) * 13 + i) % 7) / 20);
        rb.setOrigin(0.5, 0.85).setPosition(ex - dir * 8, b.z1 + 2).setScale(rs).setFlipX(side === 'R')
          .setDepth(b.z1 + 0.57).setTint(tint).setVisible(true);
      }
      i += 3;
    }
  }

  // A bucket on the Crucible Line (assets/env/keep/surf_crucible.png + surf_chain.png):
  // its rim a little in from the back of the top you stand on, its body down past the front
  // face into the glow, the bail handle and the chain up out of sight. In two parts like the
  // ledge ends: behind anyone standing in it down to the front edge, in front of it below.
  drawCrucible(v, x0, x1, yTop0, yTop1) {
    const s = this.scene; const { top, front, b } = v;
    top.setVisible(false); front.setVisible(false);
    const key = artKey('keep', 'surf-crucible'); const ck = artKey('keep', 'surf-chain');
    const src = s.textures.get(key).getSourceImage();
    const RIM = 0.43; // (how far down the picture its rim is)
    const w = x1 - x0;
    const rimY = yTop0 + 40; const botY = yTop1 + Math.max(0, b.top) + 10;
    const sy = (botY - rimY) / (src.height * (1 - RIM)); const sx = (w * 1.37) / src.width;
    const y0 = rimY - src.height * RIM * sy;
    const cut = Math.round((yTop1 - y0) / sy);
    v.kit ??= [];
    // (no two the same: turned round, a little broader or narrower, hotter or sootier)
    const id = Math.max(0, this.terrain.blocks.filter((q) => q.carry).indexOf(b));
    const look = { flip: id % 2 === 1, wide: 1 + (wob(id, 3) - 0.5) * 0.12, tint: [0xffffff, 0xc9c2cc, 0xffe2c8, 0xb8b0b6][id % 4] };
    for (const [j, back] of [[0, true], [1, false]]) {
      const img = v.kit[j] ??= s.add.image(0, 0, key).setOrigin(0.5, 0).setFlipX(look.flip).setTint(look.tint);
      img.setPosition((x0 + x1) / 2, y0).setScale(sx * look.wide, sy)
        .setCrop(0, back ? 0 : cut, src.width, back ? cut : src.height - cut)
        .setDepth(back ? b.z0 - 0.44 : b.z1 + 0.56).setVisible(true);
    }
    if (s.textures.exists(ck)) {
      const cs = s.textures.get(ck).getSourceImage();
      const cw = 15; const ch = 900;
      const chain = v.kit[2] ??= s.add.tileSprite(0, 0, 1, 1, ck).setOrigin(0.5, 1);
      chain.setPosition((x0 + x1) / 2, y0 + 6).setSize(cw, ch).setDisplaySize(cw, ch)
        .setTileScale(cw / cs.width, cw / cs.width).setDepth(b.z0 - 0.46).setVisible(true);
    }
  }

  shadeEnds(v, x0, x1, yTop0, yTop1, frontH) {
    const { top, front, b } = v;
    const zs = [b.z0 + 2, (b.z0 + b.z1) / 2, b.z1 - 2];
    const lower = (x) => zs.some((z) => this.terrain.groundAt(x, z) < b.top - 20);
    const W = Math.min(16, (x1 - x0) * 0.2);
    for (const [ex, dir] of [[x0, 1], [x1, -1]]) {
      if (!lower(ex - dir * 6)) continue;
      const xx = dir > 0 ? ex : ex - W; const [a0, a1] = dir > 0 ? [0.55, 0] : [0, 0.55];
      hFade(top, xx, yTop0, W, yTop1 - yTop0, 0x000000, a0, a1);
      hFade(front, xx, yTop1 + 1, W, frontH ?? Math.max(0, b.top - this.supportTop(b)) + 4, 0x000000, a0, a1);
    }
  }

  // A chimney stack on a roof (`look: 'chimney'`, a step up to the boy): soot-black stone
  // courses, a flat capstone lit by the fire where you land, its face as tall as the step.
  drawChimney(v, x0, x1, w, yTop0, yTop1, down) {
    const { top, front, b } = v;
    // painted (assets/env/village/chimney_<art>.png, cut out): the stack, its capstone the top
    // CAP px of the picture. The cap covers the top you stand on (back edge to front lip, so
    // wherever you stand on it you're on stone), the brick runs on down to the roof; the
    // picture a little wider than the block for the cap's overhang (the brick is ~80% of it)
    // (the dark capstone stack, chimney_cap.png, stands in for all three when it's in: their
    // own caps read pale, like snow, stretched over the top; Nick's second level 1 review)
    const capped = b.art && this.scene.textures.exists('village-chimney-cap');
    const tex = capped ? 'village-chimney-cap' : b.art && `village-chimney-${b.art}`;
    if (tex && this.scene.textures.exists(tex)) {
      const t = this.scene.textures.get(tex);
      const src = t.getSourceImage();
      const CAP = capped ? Math.round(src.height * 0.58) : 32;
      texPiece(t, 'cap', 0, 0, src.width, CAP); texPiece(t, 'body', 0, CAP, src.width, src.height - CAP);
      const wide = w / 0.8; const cx = (x0 + x1) / 2;
      const capBot = yTop1 + 3;
      v.art ??= this.scene.add.image(0, 0, tex, 'body').setOrigin(0.5, 0);
      v.art.setPosition(cx, capBot - 2).setDisplaySize(wide, yTop1 + down + 3 - capBot + 2).setDepth(b.z1 + 0.5).setVisible(true);
      v.arts ??= [this.scene.add.image(0, 0, tex, 'cap').setOrigin(0.5, 0)];
      v.arts[0].setPosition(cx, yTop0 - 2).setDisplaySize(wide, capBot - yTop0 + 2).setDepth(b.z1 + 0.55).setVisible(true);
      if (capped) { v.art.setTint(0x9a8c86); v.arts[0].setTint(0x8a7e7a); } // (sooty, in the roof's shadow)
      // its foot set into the shingles, not standing on the roof's picture with a cut edge
      // (Nick 2026-12-27, "the chimney is floating"): the shadow it throws on the roof, over
      // the roof's painting (it was drawn behind it, so there was none), soot streaked down
      // the slope below it, and its last courses darkening into that shadow
      const foot = yTop1 + down + 2; const bw = wide * 0.84;
      top.setDepth(b.z1 + 0.45);
      for (let i = 0; i < 4; i++) top.fillStyle(0x000000, 0.16).fillEllipse(cx + 3, foot + 1, bw + 26 - i * 7, 16 - i * 3);
      vFade(top, cx - bw * 0.42, foot, bw * 0.84, 34, 0x0a0604, 0.42, 0);
      front.setDepth(b.z1 + 0.57);
      vFade(front, cx - bw / 2, foot - 16, bw, 16, 0x000000, 0, 0.6);
      return;
    }
    const depth = yTop1 - yTop0;
    // the capstone: one slab, a crack or two, sooted toward the back, lit at the lip
    top.fillStyle(0x6a5e54, 1).fillRect(x0, yTop0, w, depth);
    top.lineStyle(1, 0x2a2420, 0.9).lineBetween(x0 + w * 0.35, yTop0, x0 + w * 0.42, yTop0 + depth * 0.6).lineBetween(x0 + w * 0.72, yTop0 + depth * 0.3, x1, yTop0 + depth * 0.45);
    vFade(top, x0, yTop0, w, depth * 0.5, 0x000000, 0.5, 0);
    vFade(top, x0, yTop1 - 12, w, 12, 0xffc890, 0, 0.32);
    // the stack's face: stone courses, sooted, darkening down to the roof
    front.fillStyle(0x2c2420, 1).fillRect(x0, yTop1 + 1, w, down);
    for (let y = yTop1 + 1, row = 0; y < yTop1 + down; y += 9, row++) {
      for (let x = x0 + (row % 2 ? -8 : 0); x < x1; x += 16) {
        const xa = Math.max(x0, x + 1); const xb = Math.min(x1, x + 15);
        front.fillStyle(row % 3 === 1 ? 0x3e3430 : 0x463a34, 1).fillRect(xa, y + 1, xb - xa, Math.min(7, yTop1 + down - y - 1));
      }
    }
    front.fillStyle(0x000000, 0.6).fillRect(x0, yTop1 + 1, w, 4);
    front.fillStyle(0x000000, 0.35).fillRect(x1 - 6, yTop1 + 1, 6, down);
    top.setDepth(b.z0 - 0.5);
    front.setDepth(b.z1 + 0.5);
  }

  // Painted wreckage to hop in the village, in place of a box: `look` 'cart', a wrecked hay
  // cart (prop_cart.png, its whole half: the fire hazards burn the same cart), a second one
  // behind it, turned the other way, on a deep block; 'wreckage', a heap of charred
  // timbers and rubble (prop_wreckage.png, its burnt-out half, the smoke cropped off): one heap
  // per 50 of depth, every other one smaller and set aside. A little wider than the block, so it reads.
  // (The gates' burned ram, `look` 'ram', stands like a cart: whole, one per block.)
  // One painted piece standing in for a whole block (the Keep's fists and plinth, on magenta,
  // cut to the thing itself): as wide as the block and a little over, its flat top at the
  // block's back edge, its foot on the floor at the block's front.
  drawKeepPiece(v, x0, x1, yTop0, tex) {
    const { top, front, b } = v;
    const s = this.scene;
    const over = 18;
    // (two halves of the one picture: what's above the block's front edge sits behind
    // whoever stands on it, the face below in front of whoever stands behind it)
    const yA = yTop0 - 8; const yB = b.z1 + 6; const yCut = b.z1 - b.top;
    const H = s.textures.getFrame(tex).height; const W = s.textures.getFrame(tex).width;
    const cut = Math.round(H * Math.max(0, Math.min(1, (yCut - yA) / (yB - yA))));
    const flip = b.look === 'shoulder' || (b.look === 'arm' && b.x0 > 16800);
    v.arts ??= [s.add.image(0, 0, tex).setOrigin(0.5, 1), s.add.image(0, 0, tex).setOrigin(0.5, 1)];
    v.arts.forEach((img, i) => img.setPosition((x0 + x1) / 2, yB).setDisplaySize(x1 - x0 + over, yB - yA)
      .setCrop(0, i ? cut : 0, W, i ? H - cut : cut).setFlipX(flip).setDepth(i ? b.z1 + 0.4 : b.z0 - 0.5).setVisible(true));
    // (the King's plinth stands hidden while he sits on his painted throne behind it; it
    // rises with the Keep when the hall falls: view/KeepView.js plinth)
    if (b.look === 'chest' && this.backdrop?.plinth) this.backdrop.plinth(v.arts);
    v.grounds ??= [];
    v.grounds[0] ??= groundUnder(s, (x0 + x1) / 2, b.z1 - 2, (x1 - x0) * 1.1, b.z1 + 0.4, { seed: b.id * 7, deep: 1.2 });
    moveGround(v.grounds[0], (x0 + x1) / 2, b.z1 - 2);
    top.setVisible(false); front.setVisible(false);
  }

  drawPaintedBlock(v, x0, x1, tex) {
    const { top, b } = v;
    const s = this.scene;
    const frame = s.textures.getFrame(tex);
    const cart = b.look === 'cart' || b.look === 'ram' || b.look === 'orecart' || b.look === 'boulder'; // (the ascent's fallen boulder: whole, one per block)
    const painted = frame.width > 200; // (else the small code cart, StageView)
    const n = cart ? (b.z1 - b.z0 > 120 ? 2 : 1) : Math.max(1, Math.round((b.z1 - b.z0) / 50)); // (a heap or two, never a stamped row)
    const wide = x1 - x0 + (cart ? 70 : 60); const cx = (x0 + x1) / 2;
    v.arts ??= [];
    for (let i = 0; i < n; i++) {
      const z = cart || n === 1 ? b.z0 + ((b.z1 - b.z0) * (i + 1)) / n : b.z0 + 16 + ((b.z1 - b.z0 - 16) * i) / (n - 1);
      // (a block can place its copies by hand, `artLayout`: [{ dx, k, tilt, flip }] per copy)
      const lay = b.artLayout?.[i] ?? {};
      const flip = lay.flip ?? b.artFlip ?? (cart ? i !== n - 1 : i % 2 === 1);
      const dx = lay.dx ?? (cart ? 0 : (i % 2 ? 16 : -10));
      const k = lay.k ?? (cart ? 1 : 1 - 0.18 * (i % 2)); // (the second heap smaller, set off to the side)
      // (a soft pool of shadow and grit where it meets the street: view/propGround.js)
      v.grounds ??= [];
      v.grounds[i] ??= groundUnder(s, cx + dx + 4, z - 2, wide * 0.8 * k, z + 0.5, { seed: b.id * 7 + i, deep: cart ? 1.2 : 1 });
      moveGround(v.grounds[i], cx + dx + 4, z - 2);
      const img = v.arts[i] ??= s.add.image(0, 0, tex).setOrigin(0.5, painted ? 0.97 : 1);
      if (!cart) img.setCrop(0, frame.height * 0.42, frame.width, frame.height * 0.58);
      img.setPosition(cx + dx, z + 4).setScale((wide * k) / frame.width).setFlipX(flip).setAngle(lay.tilt ?? 0).setDepth(z + 0.5).setVisible(true);
    }
    top.setDepth(b.z0 - 0.5);
  }

  // The mill's raised floor (`look: 'mill'`), painted (assets/env/village/mill_floor.png, on
  // magenta): one picture of the platform, deck and front, as wide as the block and standing
  // on its front edge. False until it's painted (then it's drawn as a roof, like the others).
  drawMillFloor(v, x0, x1) {
    const s = this.scene;
    if (!s.textures.exists('village-mill-src')) return false;
    if (!s.textures.exists('village-mill')) s.textures.addCanvas('village-mill', keyLayer(s.textures.get('village-mill-src').getSourceImage(), 'magenta'));
    const { top, front, b } = v;
    const tex=s.textures.get('village-mill');
    if(!tex.has('deck')) {
      const src=tex.getSourceImage();
      // Trim transparent export padding in the texture frame, preserving source alpha.
      tex.add('deck',0,0,Math.round(src.height*.26),src.width,Math.round(src.height*.58));
    }
    v.art ??= s.add.image(0, 0, 'village-mill','deck').setOrigin(0.5, 1);
    v.art.setPosition((x0 + x1) / 2, b.z1).setDisplaySize(x1-x0,b.z1-b.z0+b.top).setDepth(b.z0-.1).setVisible(true);
    top.fillStyle(0x000000, 0.35).fillEllipse((x0 + x1) / 2, b.z1, x1 - x0 + 30, 18);
    top.setDepth(b.z0 - 0.5);
    front.setVisible(false);
    return true;
  }

  // ------------------------------------------------------------ landmarks

  drawLanterns(list) {
    const s = this.scene;
    for (const l of list) {
      const y0 = l.z - Math.max(0, this.terrain?.groundAt(l.x, l.z) ?? 0);
      const g = s.add.graphics().setDepth(l.z - 0.2);
      // the painted torch post (the village: an iron cresset on a timber post, unlit) or iron
      // brazier (the gates), on magenta: cut out once; the living flame (view/TorchFlame.js)
      // burns in its cup, with a glow round it
      // (the mine: the same iron brazier as the gates, not the wood's green lantern pole: level 3 review)
      // (the Black Keep: the same iron brazier, burning the King's cold violet fire: level 6 review)
      const keep = this.theme === 'keep';
      const post = this.village ? 'village-torch' : (this.theme === 'gates' || this.theme === 'ascent' || this.mine || keep) ? 'gates-brazier' : null;
      if (post && s.textures.exists(`${post}-src`)) {
        if (!s.textures.exists(post)) s.textures.addCanvas(post, keyLayer(s.textures.get(`${post}-src`).getSourceImage(), 'magenta'));
        const img = s.add.image(l.x, y0 + 3, post).setOrigin(0.5, 0.98).setDepth(l.z - 0.2);
        // (no two alike: each stands a little taller or squatter, turned its own way, more or
        // less sooted, its fire high or burned low. By its place, so it's the same every visit)
        const h = wobble(l.x, 1); const n = wobble(l.x, 2); const soot = Math.round(255 - 60 * wobble(l.x, 3));
        const tall = TORCH_H * (0.9 + h * 0.2);
        img.setScale(tall / img.height * (0.95 + n * 0.12), tall / img.height).setFlipX(n > 0.5)
          .setTint(Phaser.Display.Color.GetColor(soot, soot, soot));
        const cup = y0 - tall * (this.village ? TORCH_CUP : BRAZIER_CUP);
        torchFlame(s, l.x, cup, { height: 23 + n * 14, depth: l.z - 0.15, tint: keep ? 0xa890ff : null });
        const glow = s.add.image(l.x, cup - 12, 'glow').setScale(1.8 + n * 0.8).setTint(keep ? 0xa88aff : COL.lantern).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(l.z - 0.1);
        s.tweens.add({ targets: glow, alpha: { from: 0.3, to: 0.55 }, duration: 260 + (l.x % 200), yoyo: true, repeat: -1 });
        continue;
      }
      if (this.village) {
        // a torch on a post (until its painting is in)
        g.fillStyle(0x1a1410, 1).fillRect(l.x - 2, y0 - 70, 4, 70);
        torchFlame(s, l.x, y0 - 70, { height: 34, depth: l.z - 0.1 });
        s.add.image(l.x, y0 - 80, 'glow').setScale(2.2).setTint(COL.lantern).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(l.z - 0.1);
        continue;
      }
      if (s.textures.exists('lantern-src')) {
        // the painted lantern post (assets/env/lantern.png, on magenta: cut out once); its
        // lantern hangs at LANTERN_AT of the picture, where the cold light is
        if (!s.textures.exists('lantern')) s.textures.addCanvas('lantern', keyLayer(s.textures.get('lantern-src').getSourceImage(), 'magenta'));
        const k = LANTERN_H / 400;
        s.add.image(l.x, y0 + 3, 'lantern').setOrigin(0.5, 0.98).setScale(k).setDepth(l.z - 0.2);
        const lx = l.x + (LANTERN_AT[0] - 150) * k; const ly = y0 + 3 - (392 - LANTERN_AT[1]) * k;
        const glow = s.add.image(lx, ly, 'glow').setScale(2).setTint(0xb8ffd8).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(l.z - 0.1);
        s.tweens.add({ targets: glow, alpha: { from: 0.32, to: 0.5 }, duration: 900 + (l.x % 400), yoyo: true, repeat: -1 });
        continue;
      }
      g.fillStyle(0x1a1410, 1).fillRect(l.x - 2, y0 - 96, 4, 96);
      g.fillRect(l.x - 2, y0 - 96, 18, 3);
      g.fillStyle(COL.lantern, 1).fillRect(l.x + 10, y0 - 90, 10, 14);
      s.add.image(l.x + 15, y0 - 84, 'glow').setScale(2.4).setTint(COL.lantern).setAlpha(0.55)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(l.z - 0.1);
    }
  }

  drawRests() {
    const s = this.scene;
    this.restGlows = [];
    this.shrines = [];
    for (const sec of this.stage.sections) {
      const r = sec.rest;
      if (!r) continue;
      // (a solid shrine stands on its own footprint: the ground it stands on is just in front)
      const y0 = r.z - Math.max(0, this.terrain?.groundAt(r.x, r.solid ? r.z + 20 : r.z) ?? 0);
      if (r.kind === 'oath' && s.textures.exists('shrine-oath-src')) {
        // the painted OATH SHRINE (assets/env/shrine_oath.png, on magenta: cut out once),
        // re-lit for the level (SHRINE_LOOK; a level not listed keeps the painting's own light)
        if (!s.textures.exists('shrine-oath')) s.textures.addCanvas('shrine-oath', keyLayer(s.textures.get('shrine-oath-src').getSourceImage(), 'magenta'));
        const secLook = SHRINE_SECTION_LOOK[`${s.stageId}:${sec.id}`];
        const look = SHRINE_LOOK[s.stageId] && { ...SHRINE_LOOK[s.stageId], ...secLook };
        const key = !look ? 'shrine-oath' : `shrine-oath-${s.stageId}${secLook?.runes ? `-${sec.id}` : ''}`;
        if (look && !s.textures.exists(key)) {
          const lit = relightShrine(s.textures.get('shrine-oath').getSourceImage(), look);
          s.textures.addCanvas(key, lit.stone);
          s.textures.addCanvas(`${key}-runes`, lit.runes);
        }
        const scale = SHRINE_H / 512;
        const stone = s.add.image(r.x, y0 + 4, key).setOrigin(0.5, 0.985).setScale(scale).setDepth(r.z - 0.3);
        if (look) {
          // the runes burning in their own light, breathing with the halo
          const runes = s.add.image(r.x, y0 + 4, `${key}-runes`).setOrigin(0.5, 0.985).setScale(scale).setDepth(r.z - 0.295)
            .setBlendMode(Phaser.BlendModes.ADD).setAlpha(look.runeA ?? 0.7);
          s.tweens.add({ targets: runes, alpha: { from: (look.runeA ?? 0.7) * 0.75, to: look.runeA ?? 0.7 }, duration: 1300, yoyo: true, repeat: -1 });
        }
        // the stone in the level's light, top to foot (a section's own light tints it a touch)
        const L = look?.light ?? PROP_LIGHT[s.stageId];
        if (look && L) lightProp(stone, sec.light != null ? { top: mixCol(L.top, sec.light, 0.25), low: L.low } : L, look.k);
        // it stands ON the ground: a soft contact shadow at its plinth
        if (look) groundUnder(s, r.x + 2, y0 + 2, 64, r.z - 0.3, { grit: false, deep: 0.9 });
        const glowCol = look ? (sec.light != null ? mixCol(look.glow, sec.light, 0.35) : look.glow) : VIL.oath;
        const glowA = look?.glowA ?? 0.4;
        const glow = s.add.image(r.x + 2, y0 - SHRINE_H * 0.6, 'glow').setScale(2.6).setTint(glowCol).setAlpha(glowA)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(r.z - 0.2);
        this.restGlows.push(glow);
        s.tweens.add({ targets: glow, alpha: { from: glowA * 0.5, to: glowA * 1.25 }, duration: 1300, yoyo: true, repeat: -1 });
        // the fire about it lighting one side (set each frame in update(): lightShrines)
        if (look?.rim) {
          for (const side of [-1, 1]) {
            const rk = `shrine-oath-rim${side}`;
            if (!s.textures.exists(rk)) s.textures.addCanvas(rk, shrineRimMap(s.textures.get('shrine-oath').getSourceImage(), side));
          }
          const rim = s.add.image(r.x, y0 + 4, 'shrine-oath-rim-1').setOrigin(0.5, 0.985).setScale(scale).setDepth(r.z - 0.29)
            .setTint(look.rim).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setVisible(false);
          const pool = s.add.image(r.x, y0 - 4, 'glow').setTint(look.rim).setDisplaySize(240, 46).setAlpha(0)
            .setBlendMode(Phaser.BlendModes.ADD).setDepth(r.z - 0.31).setVisible(false);
          this.shrines.push({ x: r.x, z: r.z, y0, rim, pool, look, side: 0, seed: r.x * 0.013 });
        }
        continue;
      }
      const g = s.add.graphics().setDepth(r.z - 0.3);
      if (r.kind === 'oath') {
        // an OATH SHRINE: a standing stone with the oath's mark cut in it, candles, a cold light
        g.fillStyle(0x3a3e44, 1).fillRect(r.x - 34, y0 - 10, 68, 10);
        g.fillStyle(VIL.oathStone, 1).fillRect(r.x - 18, y0 - 78, 36, 70);
        g.fillTriangle(r.x - 18, y0 - 78, r.x + 18, y0 - 78, r.x, y0 - 92);
        g.fillStyle(0x4a5058, 1).fillRect(r.x + 10, y0 - 78, 8, 70);
        g.lineStyle(3, VIL.oath, 0.9).lineBetween(r.x, y0 - 70, r.x, y0 - 30).lineBetween(r.x - 10, y0 - 58, r.x + 10, y0 - 58).strokeCircle(r.x, y0 - 44, 7);
        g.fillStyle(0xf0e0c0, 1).fillRect(r.x - 30, y0 - 22, 4, 12).fillRect(r.x + 26, y0 - 22, 4, 12);
        const glow = s.add.image(r.x, y0 - 50, 'glow').setScale(3).setTint(VIL.oath).setAlpha(0.5)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(r.z - 0.2);
        this.restGlows.push(glow);
        s.tweens.add({ targets: glow, alpha: { from: 0.3, to: 0.65 }, duration: 1300, yoyo: true, repeat: -1 });
        continue;
      }
      // a blood altar: a slab, a basin, a candle each side (temporary art)
      g.fillStyle(0x2a1a1a, 1).fillRect(r.x - 30, y0 - 34, 60, 34);
      g.fillStyle(0x4a2a2a, 1).fillRect(r.x - 36, y0 - 40, 72, 8);
      g.fillStyle(0x8a0a0a, 1).fillRect(r.x - 18, y0 - 46, 36, 6);
      g.fillStyle(0xf0e0c0, 1).fillRect(r.x - 32, y0 - 54, 4, 14).fillRect(r.x + 28, y0 - 54, 4, 14);
      const glow = s.add.image(r.x, y0 - 40, 'glow').setScale(3).setTint(COL.shrine).setAlpha(0.5)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(r.z - 0.2);
      this.restGlows.push(glow);
      s.tweens.add({ targets: glow, alpha: { from: 0.3, to: 0.65 }, duration: 1100, yoyo: true, repeat: -1 });
    }
  }

  // the roost's crow-cage: a violet glint you can see from the ledge below (Gallows only:
  // elsewhere it hung in mid-air beside any raised secret, a stray violet line by the chimney urn)
  drawRoostCue() {
    const secret = this.stage.props.find((p) => p.secret && p.y > 100);
    if (!secret) return;
    const s = this.scene;
    const y0 = secret.z - secret.y;
    const g = s.add.graphics().setDepth(secret.z - 0.4);
    g.lineStyle(2, 0x9aa0a8, 1).strokeRect(secret.x + 30, y0 - 70, 26, 34);
    g.lineBetween(secret.x + 43, y0 - 70, secret.x + 43, y0 - 140);
    const glow = s.add.image(secret.x + 43, y0 - 52, 'glow').setScale(2).setTint(COL.secret).setAlpha(0.6)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(secret.z - 0.3);
    s.tweens.add({ targets: glow, alpha: { from: 0.35, to: 0.8 }, duration: 800, yoyo: true, repeat: -1 });
  }

  // ------------------------------------------------------------ events and per frame

  listen() {
    const ev = this.scene.world.events;
    ev.on('plankCreak', ({ block: b }) => {
      playSfx(this.scene, 'block', { x: blockMid(b), volume: 0.35, pitch: -1400, minGapMs: 60 });
      this.dust(b, 6);
    });
    ev.on('plankFall', ({ block: b }) => {
      playSfx(this.scene, 'kick', { x: blockMid(b), volume: 0.6, pitch: -900, minGapMs: 0 });
      this.dust(b, 18);
    });
    // going over: a scream, never the same one twice running — or, into water, a splash
    ev.on('pitDrop', ({ fighter }) => {
      if (this.water) { playSplash(this.scene, fighter); return; }
      if (this.scene.fallScream) { this.scene.fallScream(fighter); return; } // (shared with thrown men: scenes/ArenaScene.js)
      const keys = ['fallScream1', 'fallScream2', 'fallScream3'].filter((k) => k !== this.lastScream);
      this.lastScream = keys[Math.floor(Math.random() * keys.length)];
      playSfx(this.scene, this.lastScream, { x: fighter, volume: 0.9, spread: 60, minGapMs: 0 });
    });
    ev.on('pitFall', ({ fighter }) => {
      if (fighter.team === 'player') {
        this.scene.callout('FELL!', '#9ac0ff', 22);
        this.scene.fx?.shake(3, 10);
      }
    });
  }

  dust(b, n) {
    const gore = this.scene.gore;
    for (let i = 0; i < n; i++) {
      gore.spawn({
        x: b.x0 + Math.random() * (b.x1 - b.x0), z: b.z1, h: b.top - 2, vx: (Math.random() - 0.5) * 60, vz: 0, vh: -Math.random() * 60,
        tint: 0x8a6a4a, texture: 'px', scale: 0.8 + Math.random(), decal: false, life: 40 + Math.random() * 30,
      });
    }
  }

  // The oath shrines' firelit side: the strongest fire near each (the stage's fires and lamps
  // as the fighters see them, view/FireLight.js, and the big painted fires: roofs, the
  // furnace), plus the level's steady firelight (look.rimBase) from the left. It flickers
  // like the fire, and a warm pool of it lies on the ground at its foot.
  lightShrines() {
    const s = this.scene;
    const cam = s.cameras.main.worldView;
    this.shrineT = (this.shrineT ?? 0) + 1;
    const t = this.shrineT;
    for (const sh of this.shrines) {
      if (sh.x + 200 < cam.left || sh.x - 200 > cam.right) { sh.rim.setVisible(false); sh.pool.setVisible(false); continue; }
      let v = sh.look.rimBase, dir = -1;
      const near = s.fireLight?.lightAt(sh.x, sh.z, 0);
      if (near && near.v * 1.4 > v) { v = Math.min(1, near.v * 1.4); dir = near.dir; }
      for (const run of s.roofFires ?? []) {
        if (run.visible === false) continue;
        const cx = Math.max(run.x0, Math.min(run.x0 + run.w, sh.x));
        const dx = sh.x - cx;
        const k = 0.85 * Math.max(0, 1 - Math.abs(dx) / 700) ** 1.5;
        if (k > v) { v = k; dir = Math.sign(dx) || (sh.x < run.x0 + run.w / 2 ? 1 : -1); }
      }
      if (v < 0.03) { sh.rim.setVisible(false); sh.pool.setVisible(false); continue; }
      if (dir !== sh.side) { sh.side = dir; sh.rim.setTexture(`shrine-oath-rim${dir}`); }
      const flicker = 0.82 + 0.18 * Math.sin(t * 0.21 + sh.seed) * Math.sin(t * 0.097 + sh.seed * 2);
      sh.rim.setVisible(true).setAlpha(Math.min(0.75, v * 0.8) * flicker);
      sh.pool.setVisible(true).setX(sh.x - dir * 50).setAlpha(Math.min(0.3, v * 0.3) * flicker);
    }
  }

  update() {
    this.backdrop?.update();
    if (this.shrines?.length) this.lightShrines();
    for (const v of this.blockGfx.values()) { if (v.b.kind !== 'block' || v.b.tag) this.drawBlock(v); this.swayChains(v); }
  }
}
