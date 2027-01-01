// StageView.js — Draws THE OATH ROAD's moving parts (stage/Stage.js): each section's
// floor and light, the breakable props, pickups, fire grates and pendulum blades, and
// reacts to the stage's events with debris, flames, sparks and sound.
//
// Props and pickups are painted here as small canvas textures (pixel art at 2x), so the
// stage works with no extra image files.

import { dustRing } from '../effects/floorArt.js';
import { texPiece } from './texPiece.js';
import { wobble } from './placeNoise.js';
import { says } from '../core/device.js';
import { FONT } from './fonts.js';
import {siegeFlight, stoneDrop} from './SiegeFlight.js';
import { SETTINGS } from '../config/settings.js';
import { PHYSICS } from '../effects/Physics.js';
import { drawStampedeTrail } from './StampedeTrail.js';
import { drawKickCarts, drawOreCarts, drawWardenHook, hideOreCarts, oreCartImpact } from './OreCarts.js';
import { hookLine } from '../stage/WardenHook.js';
import { DEPTH } from './depths.js';
import { PICKUPS, PROPS, PROP_LOOKS } from '../data/stage.js';
import { playSfx, REC, startLoop } from '../core/Sfx.js';
import { blockMid, shellSource, stampedeFrom } from '../core/SoundPlace.js';
import { SOUND_FEEL } from '../config/soundFeel.js';
import { buildPropSheet, PROP_HD, PICKUP_HD, PICKUP_PAINTED, PICKUP_SCALE, GRATE_HD } from './propSheet.js';
import { FX } from './stripImporter.js';
import { rockfallWarnFx, rockfallDownFx, hideRockfallFx } from './RockfallFX.js';
import { BladeChain } from './BladeChain.js';
import { DANGER } from './dangerCue.js';
import { cutPieces, keyLayer } from './envArt.js';
import { drawScorpion, listenScorpion } from './VincentView.js';
import { GatesFoesView } from './GatesFoesView.js';
import { SiegeAnim } from './SiegeAnim.js';
import { PropShatter, SHATTER, LAMP_ART } from './PropShatter.js';
import { propLight, lightProp, rimGlow, groundUnder, moveGround, debrisTint } from './propGround.js';
import { SPRITES, artKey } from './levelArt.js';
import { PORTCULLIS } from './TerrainView.js';
import { SeamSmoke } from './SeamSmoke.js';
import { smokeColumn } from './SmokeColumn.js';
import { steamJet } from './SteamJet.js';
import { risingWisp } from './LivingFog.js';
import { layFlat } from './floorDepth.js';
import { gradient } from './atmosphere.js';


// The soot over a join between two pavings, painted once: darkest down its middle, rising from
// nothing over its first 48 px. (Drawn as shapes it was 1,400 little bars a join, every frame.)
function sootSeam(scene, h) {
  const key = 'soot-seam';
  if (scene.textures.exists(key)) return key;
  const HALF = 110; const RISE = 48;
  const c = document.createElement('canvas'); c.width = HALF * 2; c.height = h;
  const ctx = c.getContext('2d');
  for (let k = 0; k < HALF * 2; k++) {
    const t = 1 - Math.abs(k + 0.5 - HALF) / HALF;
    ctx.fillStyle = `rgba(0,0,0,${(0.55 * t * t * (3 - 2 * t)).toFixed(3)})`;
    ctx.fillRect(k, 0, 1, h);
  }
  ctx.globalCompositeOperation = 'destination-in';
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(RISE / h, '#000'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, HALF * 2, h);
  scene.textures.addCanvas(key, c);
  return key;
}

// The mine's rock face (assets/env/mine/collapse_wall.png, on magenta), cut out once: ragged
// down its right side, its straight left side melting into whatever is behind.
function rockFace(scene) {
  const T = scene.textures;
  if (T.exists('collapse-wall')) return true;
  if (!T.exists('collapse-wall-src')) return false;
  const c = keyLayer(T.get('collapse-wall-src').getSourceImage(), 'magenta'); const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, c.width * 0.24, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, c.width * 0.24, c.height);
  T.addCanvas('collapse-wall', c);
  return true;
}

// A bank of dust: a lumpy soft cloud, made once out of a few dozen soft blobs.
function gradientPuff(scene) {
  const key = 'dust-bank';
  if (scene.textures.exists(key)) return key;
  const N = 255; const c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = wobble(i, 7) * Math.PI * 2; const d = Math.sqrt(wobble(i, 8)) * N * 0.27; const r = N * (0.08 + wobble(i, 9) * 0.13);
    const [px, py] = [N / 2 + Math.cos(a) * d, N / 2 + Math.sin(a) * d];
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    const v = Math.round(190 + 65 * wobble(i, 10) - (py / N) * 60); // (lit from above)
    g.addColorStop(0, `rgba(${v},${v},${v},0.34)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    x.fillStyle = g; x.fillRect(0, 0, N, N);
  }
  scene.textures.addCanvas(key, c);
  return key;
}

// the convoy's draught horses (horses() below): their size on the 'horse-pull' sheet, how
// far ahead of the wagon's front they walk, how far up the road from its base the far one
// is, and how much nearer the near one stands
// (Nick, 2026-11-23: "the horses look too small on the wagon": scale 0.42 stood them about
// as tall as a wheel; 0.72 brings a heavy draught horse's back to Rurik's shoulder, head above him;
// 0.36 since 2026-12-07: the same size, the strip cut twice as big for detail, data/levelArt.js)
const HORSE = { scale: 0.36, ahead: 84, lift: 0, dz: 16, step: 36, gallop: 0.62 };
// Painted props whose picture has empty canvas under their feet: how far down the picture
// they stand (origin y). The convoy wagon's painting has its wheels 18% up from the bottom
// edge, so drawn from the bottom it floated ~70 px above where it really is and blows only
// landed on the empty mud under it (Nick, 2026-11-24: "serious hit detection work")
// A level's painted prop drawn this tall on screen, whatever its width (px): the mine's gate
// counterweight is a machine standing over the heroes, not a box at their knees (Nick
// 2026-12-27, "the sizing is weird")
const PROP_TALL = { counterweight: 270 };
// the counterweight's light (dimmer than the mine's crates: its painting is lit already) and
// where its chain leaves the picture, as shares across and down the whole one
const COUNTERWEIGHT = { light: { top: 0xd6c0a4, low: 0x6a5848, rim: 0xffa050 }, exit: [832 / 849, 98 / 911] };
// where the bits fly from off a prop with a big painting of its own (`art`): all over it
const artSpan = (pr) => (pr.art ? { x0: pr.art.x - pr.art.w * 0.35, x1: pr.art.x + pr.art.w * 0.35, h0: 10, h1: pr.art.w * 0.7 } : null);
// The winch painting's gate chain (prop_winch.png halves, 887 px each): its column in the
// picture, its middle (whole, and the broken half's snapped end), where the snapped end's top
// link is, one repeat of its links, and how far up it's drawn (world px: past the view's top)
const WINCH_CHAIN = { x: 336, w: 54, mid: 362, brokenMid: 366, brokenTop: 14, rep: 69, reach: 700 };
export const PROP_FOOT = { wagon: 0.82, crate: 0.96, barrel: 0.97, wreckage: 0.9, catapult: 0.865, winch: 0.875 }; // (catapult, winch: their wheels and feet end that far down the picture: at 1 they hovered over their own shadows, 2026-12-24) // (wreckage: prop_wreckage.png's rubble ends 0.9 down; at 1 the burning gate bar floated over the mud) // (crate, barrel: the mine's, data/levelArt.js; the only level-painted ones)

const rand = (a, b) => a + Math.random() * (b - a);
// a colour darkened (k < 1) or lightened
const shade = (c, k) => (Math.min(255, ((c >> 16) & 255) * k) << 16) | (Math.min(255, ((c >> 8) & 255) * k) << 8) | Math.min(255, (c & 255) * k);
// A catapult's stone in the air (drawStone): its radius on screen
const SIEGE_STONE = { radius: 21 };
// The painted landing marker (drawLandingMark): its width against the danger circle's (the
// painting's soft edge runs a little past the ring), and how flat it lies on the ground
const VOLLEY_MARK = { reach: 1.1, flat: 0.375 };
// A catapult stone's own landing mark (assets/fx/catapult-mark.png, Nick 2026-11-28: the
// arrows' circle stretched onto a stone looked wrong; repainted 2027-01-01 by ChatGPT as a thin
// ring of fire with four inward flame points, glowing (ADD) so the ground shows through). Its width against the danger circle's, how flat it lies, how bright it stays
// between the first flash and the last third, and how long that flash lasts (fixed ticks).
// Nick 2027-01-01 ("at times WAY too big"): the mark is now drawn exactly over the ground the
// stone really hurts (Stage bombard: radius across, depth up and down the lane), no bigger,
// and it no longer swells on the first flash. `reach` is the painted ring's edge against that.
const CATAPULT_MARK = { reach: 1.0, rest: 0.55, flash: 30 };
// An arrow volley (Stage bombard `look: 'arrows'`): arrows a volley; how far through the
// warning they're loosed (they fly the rest); the arrow texture's size (drawn at 2x) and its
// scale on screen, its length there; how long (ms) the spent ones stay standing in the ground
const ARROWS = { perVolley: 7, loose: 0.2, texW: 160, texH: 26, scale: 0.36, arc: 230, seen: 760, len: 160 * 0.9, linger: 3200 };
// Arrows that feather a man (hazardHit 'arrow'): how many stick in him, how long (ms) they
// ride along before they fade, the fade itself (game frames: they wait out a pause), and the scale they're drawn at (a little
// under the ones in the ground: they're buried deeper)
const PINNED = { min: 1, max: 2, linger: 210, fade: 36, scale: 0.42 };

// The pendulum blades' chain (world px): one link's outer length and width, the round
// bar it's forged from, the spacing of the links (a link's length less the two bars that
// interlock), and its rusted-iron colours (matched to the painted blade's own chain).
const CHAIN = {
  length: 12, width: 7.5, wire: 2, pitch: 8,
  dark: 0x140e0b, shade: 0x3a2e28, iron: 0x5e4d42, light: 0xc09c80, glint: 0xf0dcc8, rust: 0x8a4424, rustDark: 0x5a2814,
};

// the shared, painted-once props that take each level's light (view/propGround.js)
// the lamp-and-cart painting (view/propArt.js lampcart): where in a frame the post's foot
// stands (shares of the frame), and how big it's drawn (world px per px of a 256-wide frame)
const PAIR = { postX: 0.195, groundY: 0.895, scale: 0.85 };
const LIT_PROPS = new Set(['barrel', 'crate', 'urn', 'chest', 'bell', 'fence', 'stall', 'trestle', 'rack', 'handcart', 'winch']); // (winch: the Iron Gates' two, grey and bright on the fire-lit floor, Nick 2027-01-01)
// the painted kinds of each (view/propArt.js), one picked per prop
const VARIANTS = {
  barrel: ['barrel-v0', 'barrel-v1', 'barrel-v2', 'barrel-v3', 'barrel-v4', 'barrel-v5', 'barrel-v6', 'barrel-grey', 'barrel-tar'],
  crate: ['crate-v0', 'crate-v1', 'crate-v2', 'crate-v3', 'crate-v4', 'crate-v5', 'crate-v6', 'crate-blue', 'crate-fish'],
};
// the big pieces a break throws (view/propArt.js chunks)
const CHUNKS = {
  barrel: ['chk-staves', 'chk-head-0', 'chk-head-1', 'chk-hoop-0', 'chk-hoop-1', 'chk-stave-long'],
  crate: ['chk-panel-grey', 'chk-lid-pine', 'chk-panel-bone', 'chk-bracket', 'chk-nails', 'chk-plank'],
  chest: ['chk-panel-tar', 'chk-hinge', 'chk-padlock', 'chk-bracket'],
  fence: ['chk-plank', 'chk-post', 'chk-nails'],
  haycart: ['chk-wheel', 'chk-hub', 'chk-plank', 'chk-post'],
  handcart: ['chk-wheel', 'chk-hub', 'chk-plank'],
  stall: ['chk-awning', 'chk-post', 'chk-plank', 'chk-trestle-leg'],
  trestle: ['chk-trestle-leg', 'chk-plank', 'chk-plank'],
  rack: ['chk-post', 'chk-plank', 'chk-bracket'],
};
// the loose bits each kind throws off (view/propArt.js debris)
const SPLINTERS = ['deb-splinter-0', 'deb-splinter-1', 'deb-splinter-2', 'deb-splinter-3'];
const PLANKS = ['deb-plank-2', 'deb-plank-3', 'deb-plank-4', 'deb-plank-5'];
// The convoy wagon's own colours (sampled from convoy_wagon.png): its dark weathered boards
// and its grey iron. Everything knocked off it or its team is these colours (Nick,
// 2026-11-24: "have the debris ... match the color of the carriage"). WAGON_TINT: the
// painted planks and splinters (warm brown, about 0x8f6344) multiplied down to its boards.
const WAGON_BITS = [0x4d3c33, 0x342c2c, 0x5a4a40, 0x46464e, 0x767070];
const WAGON_TINT = [0xabc9ff, 0x8aa0d0, 0x9cb4e8];
const WAGON_SPARK = 0xb8b4b2;
const DEBRIS = {
  barrel: ['deb-stave-0', 'deb-stave-1', 'deb-stave-3', ...SPLINTERS],
  crate: [...PLANKS, ...SPLINTERS], chest: [...PLANKS, ...SPLINTERS], fence: ['deb-plank-0', 'deb-plank-1', ...PLANKS, ...SPLINTERS],
  stall: ['deb-plank-0', ...PLANKS, ...SPLINTERS], trestle: [...PLANKS, ...SPLINTERS], rack: [...PLANKS, ...SPLINTERS], handcart: [...PLANKS, ...SPLINTERS], wagon: [...PLANKS, ...PLANKS, ...SPLINTERS],
  urn: ['deb-shard-0', 'deb-shard-1', 'deb-shard-2'],
  haycart: [...PLANKS, ...SPLINTERS, 'deb-straw-0', 'deb-straw-1'],
  lamppost: [...SPLINTERS, 'deb-glass-0', 'deb-glass-1'],
};

const pick1 = (a) => a[Math.floor(Math.random() * a.length)];

export class StageView {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    this.makeTextures();
    this.buildSections();
    this.seamSmoke = new SeamSmoke(scene, stage.sections); // (smoke along the paving's top edge: view/SeamSmoke.js)
    this.propSprites = new Map();
    this.siege = new SiegeAnim(this); // (the archer posts and catapults: view/SiegeAnim.js)
    this.shatter = new PropShatter(this); // (props bursting into pieces of themselves: view/PropShatter.js)
    for (const pr of stage.props) {
      const v = this.makeProp(pr);
      this.vary(pr, v);
      if (pr.under !== undefined) v.ground?.forEach((g) => g.setVisible(false)); // (stacked: its shadow is the crate under it)
      this.propSprites.set(pr.id, v);
    }
    this.makePairs();
    this.pickupSprites = new Map();
    this.listen();
    this.gatesFoes = new GatesFoesView(scene, stage); // (the Iron Gates garrison's tells and clangs)
  }

  // ------------------------------------------------------------ textures

  canvasTex(key, w, h, draw) {
    if (this.scene.textures.exists(key)) return key;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    draw(c, w, h);
    this.scene.textures.addCanvas(key, cv);
    return key;
  }

  makeTextures() {
    // the painted sheet first (view/propSheet.js); anything it doesn't supply is painted
    // here instead (canvasTex leaves an existing texture alone)
    this.painted = buildPropSheet(this.scene);
    this.art2 = this.scene.registry.get('propArt') ?? new Set(); // (the second repaint: view/propArt.js)
    this.hd = buildPropSheet(this.scene, 'props-hd-src', PROP_HD, 3, 2, true); // (replaces the old breakables)
    for (const k of buildPropSheet(this.scene, 'props-src', GRATE_HD, 4, 4, true)) this.painted.add(k); // (the fire grates, smooth and full size)
    // the pickups at full detail (drawn at 1 / PICKUP_SCALE): the repainted sheet where it exists
    this.pickupHd = buildPropSheet(this.scene, 'props-src', PICKUP_HD, 4, 4, true);
    for (const k of buildPropSheet(this.scene, 'pickups-hd-src', PICKUP_PAINTED, 3, 2, true)) this.pickupHd.add(k);
    // not painted yet: the health jar is the mana jar turned green, the ring and the rune the chalice
    if (!this.scene.textures.exists('pk-health') && this.scene.textures.exists('pk-mana')) {
      const src = this.scene.textures.get('pk-mana').getSourceImage();
      const cv = document.createElement('canvas');
      cv.width = src.width; cv.height = src.height;
      const ctx = cv.getContext('2d');
      ctx.filter = 'hue-rotate(-105deg) saturate(1.2)';
      ctx.drawImage(src, 0, 0);
      this.scene.textures.addCanvas('pk-health', cv).setFilter(Phaser.Textures.FilterMode.LINEAR);
      if (this.pickupHd.has('pk-mana')) this.pickupHd.add('pk-health');
    }
    // chest: iron-bound, brass lock (fallback)
    this.canvasTex('prop-chest', 92, 76, (c, w, h) => {
      c.fillStyle = '#4a2a14'; c.fillRect(2, 22, w - 4, h - 24);
      c.fillStyle = '#6a3e1e'; c.beginPath(); c.ellipse(w / 2, 24, w / 2 - 2, 20, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#3a3a42'; for (const x of [4, w / 2 - 5, w - 14]) c.fillRect(x, 6, 10, h - 8);
      c.fillStyle = '#c8a040'; c.fillRect(w / 2 - 7, 30, 14, 16); c.fillStyle = '#2a1a08'; c.fillRect(w / 2 - 2, 36, 4, 6);
    });
    // bell: an iron bell on a gallows post (ring it: an optional fight)
    this.canvasTex('prop-bell', 68, 140, (c, w, h) => {
      c.fillStyle = '#2a1e16'; c.fillRect(w / 2 - 4, 0, 8, h); c.fillRect(6, 4, w - 12, 8);
      c.fillStyle = '#5a5e64'; c.beginPath(); c.moveTo(w / 2 - 10, 18); c.lineTo(w / 2 + 10, 18); c.lineTo(w / 2 + 22, 62); c.lineTo(w / 2 - 22, 62); c.closePath(); c.fill();
      c.fillStyle = '#a4502a'; c.fillRect(w / 2 - 22, 58, 44, 5);
      c.fillStyle = '#c8ccd2'; c.fillRect(w / 2 - 6, 22, 3, 34);
      c.fillStyle = '#1a1a1e'; c.fillRect(w / 2 - 3, 62, 6, 8);
    });
    // barrel: banded oak
    this.canvasTex('prop-barrel', 68, 92, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#2a160a'); g.addColorStop(0.3, '#7a4a24'); g.addColorStop(0.55, '#9a6232'); g.addColorStop(1, '#2a160a');
      c.fillStyle = g; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 2, 0, 0, Math.PI * 2); c.fill();
      c.fillRect(4, 8, w - 8, h - 16);
      c.fillStyle = 'rgba(0,0,0,0.35)'; for (let x = 12; x < w - 8; x += 11) c.fillRect(x, 6, 2, h - 12);
      for (const y of [16, h / 2 - 3, h - 22]) { c.fillStyle = '#3a3a40'; c.fillRect(3, y, w - 6, 7); c.fillStyle = '#7a7a84'; c.fillRect(3, y, w - 6, 2); }
      c.fillStyle = '#5a3418'; c.beginPath(); c.ellipse(w / 2, 9, w / 2 - 6, 6, 0, 0, Math.PI * 2); c.fill();
    });
    // crate: planks and iron corners
    this.canvasTex('prop-crate', 84, 80, (c, w, h) => {
      c.fillStyle = '#6a4220'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) { c.fillStyle = y % 32 ? '#7a4e28' : '#5e3a1c'; c.fillRect(2, y + 2, w - 4, 13); }
      c.strokeStyle = '#3a2210'; c.lineWidth = 6; c.beginPath(); c.moveTo(6, 6); c.lineTo(w - 6, h - 6); c.stroke();
      c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6);
      c.fillStyle = '#5a5a62'; for (const [x, y] of [[0, 0], [w - 12, 0], [0, h - 12], [w - 12, h - 12]]) c.fillRect(x, y, 12, 12);
    });
    // urn: clay funerary urn
    this.canvasTex('prop-urn', 48, 72, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#3a1e14'); g.addColorStop(0.4, '#9a5a3a'); g.addColorStop(1, '#2a140c');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(14, 4); c.lineTo(34, 4); c.lineTo(32, 14); c.bezierCurveTo(52, 26, 50, 58, 36, h - 4); c.lineTo(12, h - 4); c.bezierCurveTo(-2, 58, -4, 26, 16, 14); c.closePath(); c.fill();
      c.fillStyle = '#d8b080'; c.fillRect(8, 34, 32, 3); c.fillStyle = '#2a140c'; c.fillRect(14, 2, 20, 4);
    });
    // the cracked section of back wall (hides the shrine)
    this.canvasTex('prop-wall', 180, 260, (c, w, h) => {
      // old dressed stone: every block its own tone, lit from the upper left (pale top
      // and left edge, dark bottom and right), pitted, with soot gathering low down
      c.fillStyle = '#16110e'; c.fillRect(0, 0, w, h); // mortar
      const tones = [[0x5a, 0x50, 0x48], [0x4c, 0x44, 0x3e], [0x66, 0x5a, 0x50], [0x52, 0x4a, 0x46]];
      for (let y = 0; y < h; y += 26) {
        for (let x = (y / 26) % 2 ? -30 : 0; x < w; x += 60) {
          const t = tones[Math.floor(rand(0, tones.length))];
          const dim = 1 - (y / h) * 0.35 + rand(-0.06, 0.06);
          const col = (k) => `rgb(${Math.round(t[0] * dim * k)},${Math.round(t[1] * dim * k)},${Math.round(t[2] * dim * k)})`;
          c.fillStyle = col(1); c.fillRect(x + 2, y + 2, 56, 22);
          c.fillStyle = col(1.3); c.fillRect(x + 2, y + 2, 56, 2); c.fillRect(x + 2, y + 2, 2, 22);
          c.fillStyle = col(0.6); c.fillRect(x + 2, y + 22, 56, 2); c.fillRect(x + 56, y + 2, 2, 22);
          for (let i = 0; i < 7; i++) { c.fillStyle = col(rand(0.7, 0.9)); c.fillRect(x + rand(5, 52), y + rand(5, 19), rand(1, 3), 1); }
          if (Math.random() < 0.3) { c.fillStyle = '#16110e'; c.fillRect(x + (Math.random() < 0.5 ? 2 : 52), y + 2, 6, 5); } // chipped corner
        }
      }
      // the crack: a branching fault with a pale broken edge, loose blocks and dust — it
      // plainly wants hitting
      const crack = (x0, y0, len, wid, drift) => {
        let x = x0;
        const pts = [[x, y0]];
        for (let y = y0; y < y0 + len; y += 14) { x += rand(-12, 12) + drift; pts.push([x, y + 14]); }
        for (const [col, lw, off] of [['#c8b090', wid + 2, -1], ['#0a0605', wid, 0]]) {
          c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
          pts.forEach(([px, py], i) => (i ? c.lineTo(px + off, py) : c.moveTo(px + off, py)));
          c.stroke();
        }
        return pts;
      };
      const main = crack(w * 0.5, 8, h - 30, 5, 0);
      crack(main[4][0], main[4][1], 70, 2, 3.5);
      crack(main[9][0], main[9][1], 60, 2, -3.5);
      c.fillStyle = 'rgba(200,176,144,0.5)';
      for (let i = 0; i < 40; i++) { const [px, py] = main[Math.floor(rand(1, main.length))]; c.fillRect(px + rand(-14, 14), py + rand(-8, 8), 2, 1); }
      // a red glow leaking through from whatever is behind it
      const leak = c.createRadialGradient(w / 2, h * 0.55, 2, w / 2, h * 0.55, 46);
      leak.addColorStop(0, 'rgba(255,60,30,0.35)'); leak.addColorStop(1, 'rgba(255,60,30,0)');
      c.fillStyle = leak; c.fillRect(0, 0, w, h);
    });
    this.canvasTex('alcove', 180, 260, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.55, w * 0.7);
      g.addColorStop(0, '#5a1010'); g.addColorStop(0.6, '#1a0606'); g.addColorStop(1, '#0a0303');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#2a201c'; c.fillRect(0, 0, 8, h); c.fillRect(w - 8, 0, 8, h);
    });
    // pickups
    this.canvasTex('pk-mana', 22, 36, (c) => {
      c.fillStyle = '#c8c8d0'; c.fillRect(8, 0, 6, 9); c.fillStyle = '#1a3aaa'; c.beginPath(); c.arc(11, 23, 11, 0, 7); c.fill();
      c.fillStyle = '#6a9aff'; c.beginPath(); c.arc(8, 20, 4, 0, 7); c.fill();
    });
    this.canvasTex('pk-relic', 30, 36, (c) => {
      c.fillStyle = '#b08020'; c.beginPath(); c.moveTo(3, 2); c.lineTo(27, 2); c.lineTo(20, 18); c.lineTo(10, 18); c.closePath(); c.fill();
      c.fillRect(13, 18, 4, 10); c.fillRect(7, 28, 16, 5);
      c.fillStyle = '#ffe080'; c.fillRect(6, 4, 5, 8); c.fillStyle = '#c0161c'; c.fillRect(13, 8, 4, 4);
    });
    // a boss's trophy (data/trophies.js): a gilded reliquary with a blood-red stone
    // (a stand-in until the painted one arrives: docs/campaign art prompts)
    this.canvasTex('pk-trophy', 34, 40, (c, w, h) => {
      c.fillStyle = '#5a3a10'; c.fillRect(5, h - 8, w - 10, 6);
      c.fillStyle = '#c89028'; c.beginPath(); c.moveTo(4, 10); c.lineTo(w - 4, 10); c.lineTo(w - 8, h - 8); c.lineTo(8, h - 8); c.closePath(); c.fill();
      c.fillStyle = '#ffd870'; c.fillRect(7, 12, 4, h - 22);
      c.fillStyle = '#e0b040'; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w - 6, 10); c.lineTo(6, 10); c.closePath(); c.fill();
      c.fillStyle = '#c0161c'; c.beginPath(); c.arc(w / 2, 21, 6, 0, 7); c.fill();
      c.fillStyle = '#ff8a8a'; c.fillRect(w / 2 - 3, 17, 2, 3);
    });
    this.canvasTex('pk-shrine', 70, 80, (c, w, h) => {
      c.fillStyle = '#3a302a'; c.fillRect(8, 40, w - 16, h - 40); c.fillStyle = '#5a4a40'; c.fillRect(4, 36, w - 8, 8);
      c.fillStyle = '#8a0a0a'; c.beginPath(); c.ellipse(w / 2, 36, 22, 7, 0, 0, 7); c.fill();
      c.fillStyle = '#ff3a2a'; c.beginPath(); c.ellipse(w / 2, 35, 14, 4, 0, 0, 7); c.fill();
      c.fillStyle = '#e8dcc0'; c.beginPath(); c.arc(w / 2, 18, 11, 0, 7); c.fill();
      c.fillStyle = '#1a0a0a'; c.fillRect(w / 2 - 6, 15, 4, 4); c.fillRect(w / 2 + 2, 15, 4, 4);
    });
    // fire grate (floor), a soft flame lick, a round glow
    this.canvasTex('grate', 128, 64, (c, w, h) => {
      c.fillStyle = '#120a08'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 2, 0, 0, 7); c.fill();
      c.strokeStyle = '#4a4248'; c.lineWidth = 4; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, 7); c.stroke();
      c.lineWidth = 3; for (let x = 18; x < w - 12; x += 13) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x, h - 8); c.stroke(); }
      c.fillStyle = 'rgba(255,90,20,0.35)'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 14, h / 2 - 12, 0, 0, 7); c.fill();
    });
    // (the village) a burning cart: what its fires erupt from, instead of an iron grate
    this.canvasTex('cartwreck', 128, 64, (c, w, h) => {
      c.fillStyle = '#140c08'; c.beginPath(); c.ellipse(w / 2, h / 2 + 6, w / 2 - 4, h / 2 - 10, 0, 0, 7); c.fill();
      c.fillStyle = '#3a2416'; c.fillRect(12, 18, w - 24, 22);
      c.fillStyle = '#1a100a'; for (let x = 16; x < w - 16; x += 14) c.fillRect(x, 18, 3, 22);
      c.strokeStyle = '#2a1a10'; c.lineWidth = 5; c.beginPath(); c.arc(28, 44, 14, 0, 7); c.stroke(); c.beginPath(); c.arc(w - 28, 44, 14, 0, 7); c.stroke();
      c.fillStyle = 'rgba(255,110,30,0.45)'; c.fillRect(16, 22, w - 32, 4);
    });
    // (the village) a fallen burning beam across a door: smash it (PROPS.wreckage)
    this.canvasTex('prop-wreckage', 176, 112, (c, w, h) => {
      const beam = (x0, y0, x1, y1, t) => {
        c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0));
        const L = Math.hypot(x1 - x0, y1 - y0);
        c.fillStyle = '#2a1a10'; c.fillRect(0, -t / 2, L, t);
        c.fillStyle = '#120a06'; c.fillRect(0, -t / 2, L, 4);
        c.fillStyle = 'rgba(255,120,40,0.85)'; for (let x = 10; x < L - 6; x += 23) c.fillRect(x, -t / 2 + 6, 9, 3);
        c.fillStyle = 'rgba(255,200,120,0.7)'; for (let x = 22; x < L - 6; x += 37) c.fillRect(x, 1, 5, 2);
        c.restore();
      };
      beam(4, h - 20, w - 6, 26, 26);
      beam(10, 30, w - 14, h - 14, 22);
      c.fillStyle = '#1a120c'; c.fillRect(0, h - 14, w, 14);
    });
    // (the village barn) planks nailed across a doorway, two posts and the boards between,
    // scorched at the ends; broken: the posts' stumps, a board hanging by a nail, the rest
    // down in the dirt (PROPS.barricade). Drawn at twice its size, like the others.
    const barricade = (c, w, h, broken) => {
      const board = (x, y, L, t, ang, seed) => {
        c.save(); c.translate(x, y); c.rotate(ang);
        const g = c.createLinearGradient(0, -t / 2, 0, t / 2);
        g.addColorStop(0, '#6a4a2c'); g.addColorStop(0.45, '#4e3420'); g.addColorStop(1, '#2a1a0e');
        c.fillStyle = g; c.fillRect(-L / 2, -t / 2, L, t);
        c.fillStyle = 'rgba(20,10,4,0.45)'; // grain
        for (let i = 0; i < 4; i++) c.fillRect(-L / 2 + 6, -t / 2 + 4 + i * (t - 8) / 3, L - 12, 1.5);
        c.fillStyle = 'rgba(160,120,80,0.25)'; c.fillRect(-L / 2, -t / 2, L, 2); // the lit top edge
        // charred, glowing ends (the barn's burning)
        for (const e of [-1, 1]) {
          const cg = c.createLinearGradient(e * L / 2, 0, e * (L / 2 - 26), 0);
          cg.addColorStop(0, '#0e0806'); cg.addColorStop(1, 'rgba(14,8,6,0)');
          c.fillStyle = cg; c.fillRect(e > 0 ? L / 2 - 26 : -L / 2, -t / 2, 26, t);
        }
        if (seed % 2) { c.fillStyle = 'rgba(255,110,30,0.7)'; c.fillRect(L / 2 - 12, -t / 2 + 4, 6, 2); }
        c.fillStyle = '#1a1612'; for (const nx of [-L / 2 + 12, L / 2 - 14]) { c.beginPath(); c.arc(nx, 0, 3, 0, 7); c.fill(); } // nails
        c.restore();
      };
      const post = (x, top) => {
        const g = c.createLinearGradient(x - 9, 0, x + 9, 0);
        g.addColorStop(0, '#22160c'); g.addColorStop(0.5, '#4a3220'); g.addColorStop(1, '#1a1008');
        c.fillStyle = g; c.fillRect(x - 9, top, 18, h - top);
        c.fillStyle = '#0e0806'; c.beginPath(); c.moveTo(x - 9, top); c.lineTo(x - 2, top - 8); c.lineTo(x + 4, top + 2); c.lineTo(x + 9, top - 4); c.lineTo(x + 9, top + 6); c.lineTo(x - 9, top + 6); c.fill();
      };
      if (!broken) {
        post(14, 10); post(w - 14, 14);
        board(w / 2, h * 0.24, w - 8, 24, -0.05, 1);
        board(w / 2, h * 0.5, w + 4, 26, 0.04, 2);
        board(w / 2, h * 0.76, w - 14, 24, -0.02, 3);
        board(w / 2, h * 0.5, Math.hypot(w, h) * 0.86, 22, Math.atan2(h * 0.7, w), 5); // the brace, corner to corner
      } else {
        post(14, h * 0.62); post(w - 14, h * 0.7);
        board(w - 30, h * 0.6, w * 0.5, 22, 1.1, 1); // hanging off the right post by a nail
        board(w * 0.42, h - 12, w * 0.8, 20, 0.06, 2);
        board(w * 0.6, h - 26, w * 0.6, 18, -0.18, 3);
      }
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, h - 6, w, 6);
    };
    const B = PROPS.barricade;
    this.canvasTex('prop-barricade', B.w * 2, B.h * 2, (c, w, h) => barricade(c, w, h, false));
    this.canvasTex('prop-barricade-broken', B.w * 2, B.h * 2, (c, w, h) => barricade(c, w, h, true));
    // (the wood) the convoy's prisoner wagon: black iron plates, barred windows with faces
    // at them, the king's black and crimson banner; and the same wrecked (PROPS.wagon)
    const wagon = (c, w, h, wrecked) => {
      c.save();
      if (wrecked) { c.translate(w / 2, h); c.rotate(-0.12); c.translate(-w / 2, -h); }
      const bed = h - 70;
      c.fillStyle = '#18161a'; c.fillRect(22, 40, w - 44, bed - 40); // the box
      c.fillStyle = '#26232a'; for (let x = 30; x < w - 40; x += 58) c.fillRect(x, 46, 50, bed - 52); // plates
      c.fillStyle = '#0c0b0e'; for (let x = 30; x < w - 40; x += 58) for (const y of [52, bed - 18]) c.fillRect(x + 4, y, 3, 3); // rivets
      // barred windows: dark, faces pressed to them while it rolls
      for (let x = 70; x < w - 90; x += 110) {
        c.fillStyle = wrecked ? '#000000' : '#2a1a14'; c.fillRect(x, 70, 54, 40);
        if (!wrecked) { c.fillStyle = '#8a6a50'; c.beginPath(); c.arc(x + 18, 92, 9, 0, 7); c.fill(); c.beginPath(); c.arc(x + 38, 94, 8, 0, 7); c.fill(); }
        c.fillStyle = '#4a4650'; for (let b = x + 6; b < x + 54; b += 12) c.fillRect(b, 70, 4, 40);
      }
      c.fillStyle = '#100e12'; c.fillRect(12, 30, w - 24, 14); c.fillRect(12, bed - 6, w - 24, 14); // roof rim and bed
      // the banner on its pole at the front
      c.fillStyle = '#2a1a10'; c.fillRect(w - 40, 0, 6, bed);
      c.fillStyle = '#5a0a12'; c.fillRect(w - 76, 6, 36, 50); c.fillStyle = '#0a0808'; c.fillRect(w - 76, 22, 36, 10);
      c.restore();
      // the wheels (one smashed when wrecked)
      const wheel = (x, broken) => {
        c.strokeStyle = '#2a1e14'; c.lineWidth = 9; c.beginPath();
        if (broken) c.arc(x, h - 30, 28, 0.6, 3.6); else c.arc(x, h - 30, 28, 0, 7);
        c.stroke();
        c.lineWidth = 4; for (let a = 0; a < (broken ? 3 : 8); a++) { c.beginPath(); c.moveTo(x, h - 30); c.lineTo(x + Math.cos(a * 0.8) * 26, h - 30 + Math.sin(a * 0.8) * 26); c.stroke(); }
        c.fillStyle = '#4a4650'; c.beginPath(); c.arc(x, h - 30, 7, 0, 7); c.fill();
      };
      wheel(70, false); wheel(w - 80, wrecked);
      if (wrecked) { c.fillStyle = '#000000'; c.fillRect(24, 48, 40, bed - 56); } // the back door hanging open
    };
    // (the mine) a post with a captive's chain on it; the stump once broken (PROPS.shackle)
    this.canvasTex('prop-shackle', 80, 180, (c, w, h) => {
      c.fillStyle = '#3a2616'; c.fillRect(w / 2 - 10, 10, 20, h - 10);
      c.fillStyle = '#5a3c22'; c.fillRect(w / 2 + 4, 10, 4, h - 10);
      c.fillStyle = '#6a6a72'; c.fillRect(w / 2 - 14, h - 70, 28, 10); // the iron band
      c.strokeStyle = '#8a8a92'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(w / 2 + 14 + i * 8, h - 60 + i * 9, 5, 3, 0.6, 0, 7); c.stroke(); }
    });
    this.canvasTex('prop-shackle-broken', 80, 180, (c, w, h) => {
      c.fillStyle = '#3a2616'; c.beginPath(); c.moveTo(w / 2 - 10, h); c.lineTo(w / 2 - 10, h - 50); c.lineTo(w / 2, h - 40); c.lineTo(w / 2 + 10, h - 58); c.lineTo(w / 2 + 10, h); c.fill();
      c.fillStyle = '#6a6a72'; c.fillRect(w / 2 + 14, h - 8, 26, 6);
    });
    // (the mine) the furnace's steam main: a fat riveted iron pipe on brackets with a wheel
    // valve, sweating; broken: split open, the plates peeled back
    const pipe = (c, w, h, split) => {
      c.fillStyle = '#2a1c12'; c.fillRect(18, h - 40, 10, 40); c.fillRect(w - 28, h - 40, 10, 40); // brackets
      c.fillStyle = '#4a4a52'; c.fillRect(0, h - 66, w, 34);
      c.fillStyle = '#6a6a72'; c.fillRect(0, h - 66, w, 6);
      c.fillStyle = '#2a2a30'; c.fillRect(0, h - 38, w, 6);
      c.fillStyle = '#9a9aa2'; for (let x = 8; x < w; x += 22) { c.beginPath(); c.arc(x, h - 49, 2, 0, 7); c.fill(); }
      if (!split) {
        c.strokeStyle = '#8a3a20'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, h - 82, 14, 0, 7); c.stroke();
        c.beginPath(); c.moveTo(w / 2 - 14, h - 82); c.lineTo(w / 2 + 14, h - 82); c.moveTo(w / 2, h - 96); c.lineTo(w / 2, h - 68); c.stroke();
        c.fillStyle = '#4a4a52'; c.fillRect(w / 2 - 3, h - 70, 6, 6);
      } else {
        c.fillStyle = '#0c0c0e'; c.beginPath(); c.moveTo(w / 2 - 30, h - 66); c.lineTo(w / 2 + 34, h - 66); c.lineTo(w / 2 + 10, h - 36); c.lineTo(w / 2 - 18, h - 40); c.fill();
        c.fillStyle = '#6a6a72'; c.beginPath(); c.moveTo(w / 2 - 30, h - 66); c.lineTo(w / 2 - 40, h - 92); c.lineTo(w / 2 - 14, h - 66); c.fill();
        c.beginPath(); c.moveTo(w / 2 + 34, h - 66); c.lineTo(w / 2 + 50, h - 88); c.lineTo(w / 2 + 18, h - 66); c.fill();
      }
    };
    this.canvasTex('prop-steammain', 200, 110, (c, w, h) => pipe(c, w, h, false));
    this.canvasTex('prop-steammain-broken', 200, 110, (c, w, h) => pipe(c, w, h, true));
    // (the mine) the counterweight: a dressed stone hung on a chain that runs up over a
    // wheel to the portcullis; broken: the chain snapped, the stone dropped and split
    this.canvasTex('prop-counterweight', 160, 260, (c, w, h) => {
      c.fillStyle = '#7a7a82'; c.fillRect(w / 2 - 3, 0, 6, h - 120);
      c.fillStyle = '#45464c'; c.fillRect(20, h - 130, w - 40, 120);
      c.fillStyle = '#5a5b62'; c.fillRect(24, h - 126, w - 48, 10);
      c.fillStyle = '#2a2b30'; for (let y = h - 100; y < h - 14; y += 30) c.fillRect(20, y, w - 40, 3);
      c.fillStyle = '#8a8a92'; c.fillRect(w / 2 - 14, h - 140, 28, 14);
    });
    this.canvasTex('prop-counterweight-broken', 160, 260, (c, w, h) => {
      c.fillStyle = '#45464c'; c.fillRect(10, h - 60, w / 2 - 14, 60); c.fillRect(w / 2 + 4, h - 50, w / 2 - 14, 50);
      c.fillStyle = '#7a7a82'; c.fillRect(w / 2 - 2, h - 90, 4, 40);
    });
    // (the mine) a fall of rock in front of a passage; dug out: a few stones left
    const rubble = (c, w, h, n, hi) => {
      let k = 77; const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
      for (let i = 0; i < n; i++) {
        const x = 20 + r() * (w - 40); const y = h - r() * hi; const rad = 12 + r() * 26;
        c.fillStyle = r() < 0.5 ? '#3a3c42' : '#55565c'; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.arc(x - rad * 0.3, y - rad * 0.3, rad * 0.4, 0, 7); c.fill();
      }
    };
    this.canvasTex('prop-rubble', 240, 190, (c, w, h) => rubble(c, w, h, 26, 150));
    this.canvasTex('prop-rubble-broken', 240, 190, (c, w, h) => rubble(c, w, h, 8, 30));
    // (the Shattered Ascent) a siege catapult: a timber frame on wheels, the throwing arm
    // cocked back, a sling with a stone in it; wrecked: the frame split, the arm snapped
    const catapult = (c, w, h, wrecked) => {
      const base = h - 30;
      c.fillStyle = '#3a2616';
      if (!wrecked) {
        c.fillRect(20, base - 16, w - 40, 16); // the bed
        c.save(); c.translate(w * 0.42, base - 90); c.rotate(-0.15); c.fillRect(-10, 0, 20, 90); c.restore(); // the uprights
        c.fillRect(w * 0.62, base - 80, 18, 80);
        c.fillStyle = '#4a3220'; c.fillRect(w * 0.3, base - 96, w * 0.42, 12); // the crossbar
        c.save(); c.translate(w * 0.56, base - 30); c.rotate(-1.05); // the arm, cocked back
        c.fillStyle = '#5a3c22'; c.fillRect(-6, -150, 12, 170);
        c.fillStyle = '#2a1c12'; c.beginPath(); c.ellipse(0, -156, 18, 10, 0, 0, 7); c.fill(); // the sling
        c.fillStyle = '#6a6a72'; c.beginPath(); c.arc(0, -162, 13, 0, 7); c.fill(); // the stone in it
        c.restore();
        c.strokeStyle = '#8a7a60'; c.lineWidth = 2; c.beginPath(); c.moveTo(w * 0.3, base - 16); c.lineTo(w * 0.5, base - 40); c.stroke(); // the winch rope
      } else {
        c.fillRect(14, base - 10, w * 0.4, 12); c.fillRect(w * 0.52, base - 6, w * 0.4, 10);
        c.save(); c.translate(w * 0.3, base - 14); c.rotate(-0.4); c.fillRect(0, -6, 110, 10); c.restore(); // the snapped arm
        c.fillStyle = '#4a3220'; c.fillRect(w * 0.6, base - 40, 14, 34);
        c.fillStyle = '#6a6a72'; c.beginPath(); c.arc(w * 0.82, base - 6, 12, 0, 7); c.fill();
      }
      const wheel = (x) => { c.fillStyle = '#2a1c12'; c.beginPath(); c.arc(x, base + 6, 22, 0, 7); c.fill(); c.fillStyle = '#4a3220'; c.beginPath(); c.arc(x, base + 6, 7, 0, 7); c.fill(); };
      wheel(48); if (!wrecked) wheel(w - 52);
    };
    this.canvasTex('prop-catapult', 300, 260, (c, w, h) => catapult(c, w, h, false));
    this.canvasTex('prop-catapult-broken', 300, 260, (c, w, h) => catapult(c, w, h, true));
    // an Ashen war arrow, its head to the right (drawn at 2x, shown at ARROWS.scale): an ash
    // shaft lit along its top, a long iron bodkin bound on with sinew, three feathers (two
    // grey goose, the cock feather dyed Ashen red) with their barbs, a horn nock
    this.canvasTex('arrow-fly', ARROWS.texW, ARROWS.texH, (c, w, h) => {
      // the painted arrow when it's in (assets/fx/arrow.png, ChatGPT): fitted to the width,
      // its head at the right edge like the drawn one
      if (this.scene.textures.exists('arrow-src')) {
        const img = this.scene.textures.get('arrow-src').getSourceImage();
        const ah = Math.min(h, (w * img.height) / img.width);
        c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
        c.drawImage(img, 0, (h - ah) / 2, w, ah);
        return;
      }
      const m = h / 2;
      const sg = c.createLinearGradient(0, m - 3, 0, m + 3);
      sg.addColorStop(0, '#e2bd84'); sg.addColorStop(0.45, '#a8773f'); sg.addColorStop(1, '#4e3018');
      c.fillStyle = sg; c.fillRect(10, m - 2.5, 118, 5); // the shaft
      c.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = 30; x < 120; x += 23) c.fillRect(x, m - 1, 6, 1); // its grain
      // the head: a long four-sided bodkin, dark iron, a cold edge of light along it
      const hg = c.createLinearGradient(0, m - 6, 0, m + 6);
      hg.addColorStop(0, '#c8ced8'); hg.addColorStop(0.35, '#6a707c'); hg.addColorStop(1, '#22242a');
      c.fillStyle = hg; c.beginPath(); c.moveTo(124, m - 5); c.lineTo(146, m - 3); c.lineTo(159, m); c.lineTo(146, m + 3); c.lineTo(124, m + 5); c.closePath(); c.fill();
      c.strokeStyle = '#eef2f8'; c.lineWidth = 1; c.beginPath(); c.moveTo(127, m - 4); c.lineTo(156, m - 0.5); c.stroke();
      c.fillStyle = '#3a2416'; c.fillRect(118, m - 3.5, 8, 7); // the sinew binding
      c.strokeStyle = '#6a4a30'; c.beginPath(); for (let x = 119; x < 126; x += 2) { c.moveTo(x, m - 3.5); c.lineTo(x + 1, m + 3.5); } c.stroke();
      // the fletching: swept-back vanes, barbs drawn in
      const vane = (dir, col, dark) => {
        c.fillStyle = col; c.beginPath();
        c.moveTo(52, m - dir * 2); c.quadraticCurveTo(30, m - dir * 4, 14, m - dir * 11);
        c.quadraticCurveTo(10, m - dir * 7, 9, m - dir * 2); c.closePath(); c.fill();
        c.strokeStyle = dark; c.lineWidth = 1; c.beginPath();
        for (let x = 14; x < 50; x += 4) { const t = (x - 9) / 43; c.moveTo(x, m - dir * 2); c.lineTo(x - 5, m - dir * (2 + 8 * (1 - t))); }
        c.stroke();
      };
      vane(1, '#c9c0ae', 'rgba(70,60,50,0.5)');
      vane(-1, '#8e1e16', 'rgba(30,6,4,0.6)');
      c.fillStyle = '#d8cfbd'; c.fillRect(12, m - 1.5, 38, 3); // the third feather, edge-on
      c.fillStyle = '#e8dcc0'; c.fillRect(2, m - 3, 8, 6); c.fillStyle = '#2a1a10'; c.fillRect(2, m - 1, 4, 2); // the horn nock
    });
    // an Ashen archer post: a timber hoarding on four legs, a plank mantlet across its front,
    // three bowmen behind it (hooded heads, bows drawn, arrows nocked) and a scorched red
    // pennant; wrecked: the legs kicked out, the mantlet down in splinters, the bows dropped
    const archers = (c, w, h, wrecked) => {
      const base = h - 12;
      const plank = (x, y, pw, ph, tone) => { c.fillStyle = tone; c.fillRect(x, y, pw, ph); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + ph - 3, pw, 3); };
      if (!wrecked) {
        const deck = base - 92;
        c.fillStyle = '#2e1e12';
        for (const x of [w * 0.16, w * 0.38, w * 0.62, w * 0.84]) c.fillRect(x - 6, deck, 12, base - deck); // the legs
        c.strokeStyle = '#3a2616'; c.lineWidth = 6; c.beginPath(); c.moveTo(w * 0.16, base - 6); c.lineTo(w * 0.62, deck + 10); c.moveTo(w * 0.84, base - 6); c.lineTo(w * 0.38, deck + 10); c.stroke(); // the braces
        // the bowmen, behind the mantlet: a hooded head and shoulders, a bow drawn up and out
        for (const [i, x] of [w * 0.24, w * 0.5, w * 0.76].entries()) {
          const y = deck - 52 - (i % 2) * 6;
          c.fillStyle = '#5a4a3a'; c.beginPath(); c.ellipse(x, y + 30, 20, 18, 0, 0, 7); c.fill(); // leather shoulders
          c.fillStyle = '#7a1c14'; c.fillRect(x - 18, y + 22, 36, 6); // the Ashen red sash
          c.fillStyle = '#6a6a72'; c.beginPath(); c.arc(x, y + 8, 12, Math.PI, 0); c.fill(); c.fillRect(x - 14, y + 7, 28, 3); // the iron cap
          c.fillStyle = '#c08a66'; c.fillRect(x - 7, y + 10, 14, 10); // the face under it
          c.fillStyle = '#1a1210'; c.fillRect(x - 5, y + 13, 3, 2); // an eye, sighting down the arrow
          c.strokeStyle = '#6a4a26'; c.lineWidth = 4; c.beginPath(); c.arc(x - 26, y + 6, 30, -0.95, 0.95); c.stroke(); // the bow
          c.strokeStyle = '#d8d0c0'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 26 + 30 * Math.cos(-0.95), y + 6 + 30 * Math.sin(-0.95)); c.lineTo(x - 2, y + 14); c.lineTo(x - 26 + 30 * Math.cos(0.95), y + 6 + 30 * Math.sin(0.95)); c.stroke(); // the string, drawn
          c.strokeStyle = '#8a6a40'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 2, y + 14); c.lineTo(x - 62, y + 2); c.stroke(); // the arrow
          c.fillStyle = '#4a4a50'; c.beginPath(); c.moveTo(x - 68, y + 1); c.lineTo(x - 58, y - 3); c.lineTo(x - 59, y + 5); c.fill();
        }
        plank(8, deck - 34, w - 16, 14, '#5a3c22'); // the mantlet: rail and planks
        for (let x = 10; x < w - 10; x += 22) plank(x, deck - 22, 20, 30, x % 44 ? '#4a3220' : '#53381f');
        plank(0, deck + 6, w, 12, '#3a2616'); // the deck's edge
        c.fillStyle = '#2a1c12'; c.fillRect(w - 18, deck - 120, 5, 90); // the pennant
        c.fillStyle = '#7a1c14'; c.beginPath(); c.moveTo(w - 13, deck - 118); c.lineTo(w + 0 - 52, deck - 106); c.lineTo(w - 13, deck - 92); c.fill();
      } else {
        c.fillStyle = '#2e1e12';
        c.save(); c.translate(w * 0.2, base); c.rotate(-1.2); c.fillRect(0, -6, 80, 11); c.restore(); // a leg, kicked out
        c.fillRect(w * 0.7, base - 40, 11, 40);
        c.save(); c.translate(w * 0.05, base - 18); c.rotate(0.12); plank(0, 0, w * 0.55, 14, '#4a3220'); c.restore(); // the mantlet, down
        c.save(); c.translate(w * 0.45, base - 30); c.rotate(-0.25); plank(0, 0, w * 0.5, 12, '#3a2616'); c.restore();
        for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#5a3c22' : '#3a2616'; c.save(); c.translate(20 + i * 28, base - 6 - (i % 3) * 5); c.rotate((i % 4) - 1.5); c.fillRect(0, 0, 22, 5); c.restore(); } // splinters
        c.strokeStyle = '#6a4a26'; c.lineWidth = 4; c.beginPath(); c.arc(w * 0.6, base - 6, 28, Math.PI + 0.4, Math.PI * 2 - 0.4); c.stroke(); // a dropped bow
        c.fillStyle = '#7a1c14'; c.fillRect(w * 0.78, base - 8, 34, 8); // the pennant in the dirt
      }
    };
    // (drawn at 280 x 270, scaled up: the bowmen must read from across the yard)
    this.canvasTex('prop-archers', 364, 351, (c) => { c.scale(1.3, 1.3); archers(c, 280, 270, false); });
    this.canvasTex('prop-archers-broken', 364, 351, (c) => { c.scale(1.3, 1.3); archers(c, 280, 270, true); });
    // (the Iron Gates) the gate winch: an iron-bound drum on a timber frame, the gate chain
    // wound on it and running up out of sight; broken: the frame split, the chain gone slack
    const winch = (c, w, h, broken) => {
      const base = h - 10;
      c.fillStyle = '#3a2616';
      if (!broken) {
        c.fillRect(14, base - 110, 16, 110); c.fillRect(w - 30, base - 110, 16, 110); // the frame
        c.fillRect(8, base - 12, w - 16, 12);
        c.fillStyle = '#2a2a30'; c.fillRect(22, base - 96, w - 44, 50); // the drum
        c.fillStyle = '#5a5a62'; for (let x = 26; x < w - 26; x += 8) c.fillRect(x, base - 94, 4, 46); // the chain wound on it
        c.fillStyle = '#7a7a82'; c.fillRect(w / 2 - 4, 0, 8, base - 96); // the chain, taut, running up
        c.fillStyle = '#8a8a92'; for (let y = 4; y < base - 96; y += 14) c.fillRect(w / 2 - 6, y, 12, 6);
        c.fillStyle = '#4a3220'; c.fillRect(w - 26, base - 76, 34, 8); // the crank
      } else {
        c.fillRect(10, base - 40, 16, 40); c.save(); c.translate(w - 30, base); c.rotate(0.5); c.fillRect(0, -70, 16, 70); c.restore();
        c.fillRect(8, base - 10, w * 0.5, 10);
        c.fillStyle = '#2a2a30'; c.fillRect(30, base - 40, w - 70, 34);
        c.strokeStyle = '#6a6a72'; c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.3, base - 4); c.quadraticCurveTo(w * 0.6, base - 30, w * 0.9, base - 2); c.stroke(); // the slack chain
      }
    };
    this.canvasTex('prop-winch', 220, 300, (c, w, h) => winch(c, w, h, false));
    this.canvasTex('prop-winch-broken', 220, 300, (c, w, h) => winch(c, w, h, true));
    this.canvasTex('prop-wagon', 420, 240, (c, w, h) => wagon(c, w, h, false));
    this.canvasTex('prop-wagon-broken', 420, 240, (c, w, h) => wagon(c, w, h, true));
    // (the Black Keep) the Ash Mill's drive pins: an iron pin through the hub's gearing, its
    // gear teeth round it; broken: snapped off, the gear tilted
    const pin = (c, w, h, broken) => {
      const base = h - 8;
      c.fillStyle = '#2a2a30';
      if (!broken) {
        c.fillRect(w / 2 - 12, base - 170, 24, 170); // the pin
        c.fillStyle = '#5a5a62'; c.fillRect(w / 2 - 6, base - 168, 5, 166);
        c.fillStyle = '#3a3a42'; c.beginPath(); c.arc(w / 2, base - 60, 46, 0, 7); c.fill(); // the gear
        c.fillStyle = '#2a2a30'; for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; c.fillRect(w / 2 + Math.cos(a) * 46 - 7, base - 60 + Math.sin(a) * 46 - 7, 14, 14); }
        c.fillStyle = '#ff7a30'; c.beginPath(); c.arc(w / 2, base - 60, 8, 0, 7); c.fill(); // forge-hot at the axle
      } else {
        c.fillRect(w / 2 - 12, base - 50, 24, 50);
        c.save(); c.translate(w / 2 + 30, base - 10); c.rotate(1.2); c.fillRect(0, -12, 110, 24); c.restore(); // the snapped pin
        c.fillStyle = '#3a3a42'; c.beginPath(); c.ellipse(w / 2, base - 14, 50, 16, 0, 0, 7); c.fill();
      }
    };
    this.canvasTex('prop-pin', 160, 200, (c, w, h) => pin(c, w, h, false));
    this.canvasTex('prop-pin-broken', 160, 200, (c, w, h) => pin(c, w, h, true));
    // (the Black Keep) an ember conduit: a black iron pillar running with forge fire, feeding it
    // up to the King; broken: split open, the fire guttering out
    const conduit = (c, w, h, broken) => {
      const base = h - 8;
      if (!broken) {
        c.fillStyle = '#1a1618'; c.fillRect(w / 2 - 26, 10, 52, base - 10);
        const g = c.createLinearGradient(0, 10, 0, base); g.addColorStop(0, '#ffd080'); g.addColorStop(0.5, '#ff6a20'); g.addColorStop(1, '#8a1a08');
        c.fillStyle = g; c.fillRect(w / 2 - 10, 14, 20, base - 20); // the fire inside, through its slot
        c.fillStyle = '#3a3a42'; for (let y = 30; y < base; y += 60) c.fillRect(w / 2 - 30, y, 60, 10); // its bands
      } else {
        c.fillStyle = '#1a1618'; c.fillRect(w / 2 - 26, base - 80, 52, 80);
        c.save(); c.translate(w / 2 + 20, base - 20); c.rotate(1.3); c.fillRect(0, -24, 150, 48); c.restore();
        c.fillStyle = '#ff6a20'; c.fillRect(w / 2 - 8, base - 70, 16, 10);
      }
    };
    this.canvasTex('prop-conduit', 140, 380, (c, w, h) => conduit(c, w, h, false));
    this.canvasTex('prop-conduit-broken', 140, 380, (c, w, h) => conduit(c, w, h, true));
    // (the Black Keep) a spire of the colossus's crown: black stone, gold-veined, ember at its
    // root; broken: the stump and the fallen point
    const spire = (c, w, h, broken) => {
      const base = h - 8;
      if (!broken) {
        c.fillStyle = '#16121a'; c.beginPath(); c.moveTo(w / 2 - 34, base); c.lineTo(w / 2 + 34, base); c.lineTo(w / 2, 6); c.fill();
        c.strokeStyle = '#c8a040'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2 - 10, base - 20); c.lineTo(w / 2, 40); c.lineTo(w / 2 + 12, base - 30); c.stroke();
        c.fillStyle = '#ff7a30'; c.fillRect(w / 2 - 30, base - 12, 60, 8);
      } else {
        c.fillStyle = '#16121a'; c.beginPath(); c.moveTo(w / 2 - 34, base); c.lineTo(w / 2 + 34, base); c.lineTo(w / 2 + 10, base - 60); c.lineTo(w / 2 - 14, base - 50); c.fill();
        c.save(); c.translate(w / 2 + 40, base - 6); c.rotate(1.4); c.beginPath(); c.moveTo(-20, 0); c.lineTo(20, 0); c.lineTo(0, -120); c.fill(); c.restore();
      }
    };
    this.canvasTex('prop-spire', 160, 320, (c, w, h) => spire(c, w, h, false));
    this.canvasTex('prop-spire-broken', 160, 320, (c, w, h) => spire(c, w, h, true));
    this.canvasTex('flame', 32, 64, (c, w, h) => {
      const g = c.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.35, 'rgba(255,150,40,0.95)'); g.addColorStop(0.75, 'rgba(220,40,10,0.6)'); g.addColorStop(1, 'rgba(120,10,0,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(w / 2, 0); c.bezierCurveTo(w, h * 0.5, w * 0.9, h, w / 2, h); c.bezierCurveTo(w * 0.1, h, 0, h * 0.5, w / 2, 0); c.fill();
    });
    this.canvasTex('glow', 64, 64, (c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, w);
    });
  }

  // ------------------------------------------------------------ sections

  // A section's own paving, tiled from x0 to x1 and faded out over `fade` px at each end
  // (drawn once into a canvas at the game's render scale, so it costs one image)
  // `topFade` { depth, x0, x1 }: between x0 and x1 its top edge also melts away over `depth`
  // px, so a building painted behind it (the church at the north gate) runs down into the
  // paving instead of being cut off on a straight line (Nick, 2026-11-23)
  // (`hold`, `feather` optional: see below)
  fadedGround(key, src, x0, x1, top, h, s, fade, tint, topFade = null) {
    const R = SETTINGS.renderScale ?? 1;
    const w = x1 - x0 + fade * 2;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(w * R); cv.height = Math.ceil(h * R);
    const c = cv.getContext('2d');
    const tw = src.width * s * R; const th = cv.height;
    for (let x = -((x0 - fade) * R % tw); x < cv.width; x += tw) c.drawImage(src, Math.floor(x), 0, Math.ceil(tw) + 1, th);
    layFlat(cv, this.stage.data?.theme);
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, cv.width, 0);
    const f = (fade * 2) / w;
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(f, 'rgba(0,0,0,1)');
    g.addColorStop(1 - f, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    if (topFade) {
      // a mask of what to rub out: fully at the top edge, nothing `depth` px down, and
      // feathered off at both ends; cut out of the paving in one go (destination-out)
      const fx0 = Math.round((topFade.x0 - (x0 - fade)) * R); const fw = Math.round((topFade.x1 - topFade.x0) * R);
      const fh = Math.round(topFade.depth * R); const feather = Math.round((topFade.feather ?? 60) * R);
      const m = document.createElement('canvas'); m.width = Math.max(1, fw); m.height = Math.max(1, fh);
      const mc = m.getContext('2d');
      const v = mc.createLinearGradient(0, 0, 0, fh);
      // (`hold`: the share of `depth` rubbed out whole before the melt starts, so a wall painted
      // on the paving's top goes completely instead of leaving a ghost of itself)
      const hold = Math.min(0.95, Math.max(0, topFade.hold ?? 0));
      if (hold) v.addColorStop(0, 'rgba(0,0,0,1)');
      for (let k = 0; k <= 8; k++) { const t = k / 8; const e = 1 - t * t * (3 - 2 * t); v.addColorStop(hold + t * (1 - hold), `rgba(0,0,0,${e.toFixed(3)})`); }
      mc.fillStyle = v; mc.fillRect(0, 0, fw, fh);
      mc.globalCompositeOperation = 'destination-in';
      const hz = mc.createLinearGradient(0, 0, fw, 0); const ff = Math.min(0.5, feather / Math.max(1, fw));
      hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(ff, 'rgba(0,0,0,1)');
      hz.addColorStop(1 - ff, 'rgba(0,0,0,1)'); hz.addColorStop(1, 'rgba(0,0,0,0)');
      mc.fillStyle = hz; mc.fillRect(0, 0, fw, fh);
      c.globalCompositeOperation = 'destination-out';
      c.drawImage(m, fx0, 0);
      c.globalCompositeOperation = 'source-over';
    }
    const tex = `${key}-fade-${x0}`;
    if (this.scene.textures.exists(tex)) this.scene.textures.remove(tex);
    this.scene.textures.addCanvas(tex, cv);
    return this.scene.add.image(x0 - fade, top, tex).setOrigin(0).setScale(1 / R).setDepth(DEPTH.floor + 0.4).setTint(tint);
  }

  // The wood has no wall standing on its mud, only the painted forest floor running down to it,
  // so the mud's back edge ruled a line right across the road. The mud carries on up over the
  // painting (its own top, turned over), thinning out to nothing.
  softGroundEdge(ground, x0, rise = 46) {
    const src = ground.texture.getSourceImage();
    const R = 1 / ground.scaleY;
    const cv = document.createElement('canvas'); cv.width = src.width; cv.height = Math.round(rise * R);
    const c = cv.getContext('2d');
    // (slid along the road, or every root in the mud met its own mirror image and made a ring;
    // but right at the join it's the same mud on both sides, so no step shows)
    const flip = (x, shift) => {
      x.setTransform(1, 0, 0, -1, 0, cv.height);
      x.drawImage(src, shift, 0); if (shift) x.drawImage(src, shift - cv.width, 0);
      x.setTransform(1, 0, 0, 1, 0, 0);
    };
    const slid = document.createElement('canvas'); slid.width = cv.width; slid.height = cv.height;
    const d = slid.getContext('2d');
    flip(d, Math.round(cv.width * 0.37));
    d.globalCompositeOperation = 'destination-in';
    const near = d.createLinearGradient(0, cv.height * 0.6, 0, cv.height);
    near.addColorStop(0, '#000'); near.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = near; d.fillRect(0, 0, cv.width, cv.height);
    flip(c, 0);
    c.globalCompositeOperation = 'source-atop';
    c.drawImage(slid, 0, 0);
    c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, 0, cv.height);
    for (let k = 0; k <= 8; k++) { const t = k / 8; g.addColorStop(t, `rgba(0,0,0,${(t * t * (3 - 2 * t)).toFixed(3)})`); }
    c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    const key = `ground-edge-${x0}`;
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    this.scene.textures.addCanvas(key, cv);
    this.scene.add.image(ground.x, ground.y - rise, key).setOrigin(0).setScale(ground.scaleX, 1 / R)
      .setDepth(ground.depth + 0.02).setTint(ground.tintTopLeft);
  }

  // `groundDecals` { n, kinds }: painted cracks, ash drifts and scattered debris (ChatGPT,
  // `floor_<kind>_<n>.png` in the level's art) laid flat over a section's paving, so its big
  // cobbles stop reading as one tile repeated in a grid (Nick, 2026-12-02). Placed the same
  // every time (seeded from the section), smaller towards the back wall, never on top of one
  // another, kept clear of the strip right under the back wall.
  groundDecals(sec, top, tint, tileW, tile0) {
    const scene = this.scene;
    const theme = scene.stageData?.theme;
    const have = scene.registry.get('levelArt') ?? [];
    const keys = [];
    for (const kind of sec.groundDecals.kinds ?? ['crack', 'ash', 'bits']) {
      for (let i = 1; i <= 8; i++) { const k = `lvl-${theme}-floor_${kind}_${i}`; if (have.includes(k) || scene.textures.exists(k)) keys.push(k); }
    }
    if (!keys.length) return;
    const covers = keys.filter((k) => !k.includes('_crack_')); // (ash and debris: soft enough to hide a seam)
    // (a touch darker than the paving: they sit in its dirt, not lit on top of it)
    const shade = Phaser.Display.Color.ValueToColor(tint).darken(12).color;
    const dim = Phaser.Display.Color.ValueToColor(tint).darken(30).color;
    let seed = (sec.x0 * 9301 + 49297) % 233280;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const H = SETTINGS.height;
    const y0 = top + 64; // (clear of the back wall's foot and its melt)
    const placed = [];
    // (the Ascent's cracks were painted as near-twins, 1 like 3 and 2 like 4: to the eye the same)
    const shape = (k) => k.replace(/^(lvl-ascent-floor_crack_)([34])$/, (_, a, i) => a + (i - 2));
    const put = (x, t, key, force) => {
      // (never the same crack or drift twice on one screen: they read as rubber stamps)
      if (keys.length > 3 && placed.some((p) => shape(p.key) === shape(key) && Math.abs(p.x - x) < (force ? 320 : Math.min(900, keys.length * 130)))) {
        if (!force) return false;
        key = covers.find((k) => !placed.some((p) => p.key === k && Math.abs(p.x - x) < 320)) ?? key;
      }
      const y = y0 + t * (H - 6 - y0); // t: 0 = back of the lane, 1 = the front edge of the screen
      const w = (150 + rnd() * 130) * (key.includes('_crack_') ? 1.6 : 1) * (0.6 + 0.55 * t);
      if (!force && placed.some((p) => Math.abs(p.x - x) < (p.w + w) * 0.5 && Math.abs(p.y - y) < (p.w + w) * 0.17)) return false;
      // (the Ascent's loose stones and snow were painted in their own bright light, and lay on the
      // storm-dark road like cut-outs: Nick 2027-01-01, "the objects arent lit right")
      const lit = /_(scree|snow)_/.test(key) ? dim : shade;
      const img = scene.add.image(x, y, key).setDepth(DEPTH.floor + 0.5).setTint(lit)
        .setFlipX(rnd() < 0.5).setAlpha(key.includes('_ash_') ? 0.8 : 0.95);
      img.setScale(w / img.width).setAngle((rnd() - 0.5) * 16);
      placed.push({ x, y, w, key });
      return true;
    };
    // first, ash and debris down every line where the paving painting repeats, so its seam
    // (and its sameness) is broken up
    if (covers.length && tileW > 0) {
      for (let sx = tile0 + tileW * Math.ceil((sec.x0 + 40 - tile0) / tileW); sx < sec.x1 - 40; sx += tileW) {
        for (const t of [0.04, 0.28, 0.52, 0.76, 0.98]) put(sx + (rnd() - 0.5) * 40, t + (rnd() - 0.5) * 0.12, covers[Math.floor(rnd() * covers.length) % covers.length], true);
      }
    }
    const n = sec.groundDecals.n ?? Math.round((sec.x1 - sec.x0) / 50);
    for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
      const t = rnd();
      const x = sec.x0 + 20 + rnd() * (sec.x1 - sec.x0 - 40);
      if (put(x, t, keys[Math.floor(rnd() * keys.length) % keys.length], false)) i++;
    }
  }


  // Each section gets its own floor art, a darkness wash (deeper the further in you go)
  // and pools of coloured light, so the five read as different places.
  buildSections() {
    const scene = this.scene;
    const W = SETTINGS.world;
    const H = SETTINGS.height;
    const grounds = scene.registry.get('grounds') ?? [];
    const top = W.floorTop - 50;
    for (const sec of this.stage.sections) {
      const width = sec.x1 - sec.x0;
      if (grounds.includes(sec.ground)) {
        const key = `ground-${sec.ground}`;
        const src = scene.textures.get(key).getSourceImage();
        const s = (H - top) / src.height;
        const b = Math.round(255 * (SETTINGS.ground.brightness ?? 1));
        const tint = Phaser.Display.Color.GetColor(b, b, b);
        // `groundFade`: its own paving melts into the level's street at both ends instead of
        // starting on a ruled line (the village's sections: Nick's level 1 review, 2026-11-03)
        if (sec.groundFade) {
          const g = this.fadedGround(key, src, sec.x0, sec.x1, top, H - top, s, sec.groundFade, tint, sec.groundTopFade);
          if (this.stage.data?.theme === 'wood') this.softGroundEdge(g, sec.x0);
        }
        else scene.add.tileSprite(sec.x0, top, width, H - top, key).setOrigin(0).setDepth(DEPTH.floor + 1.5)
          .setTileScale(s, s).setTint(tint);
        if (sec.groundDecals) this.groundDecals(sec, top, tint, src.width * s, 0); // (the paving repeats from world x 0: fadedGround)
      } else if (sec.groundDecals) this.groundDecals(sec, top, 0xe5e5d8, 0, 0); // (a painted scene's floor, the Ascent's: snow, scree, cracks over its open road)
      // darkness over the back wall and floor (not the fighters)
      // (it stops short of the next section: the two moods are blended across the join below,
      // so no hard vertical edge shows against the sky)
      // (it reaches far up past anything the camera can show: it began at y -40, so when the
      // camera climbed with you onto the roofs its top edge ruled a dark line straight across
      // the sky and the smoke; Nick, 2026-12-23: "theres a line in the sky")
      const DARK_TOP = -2000;
      const BLEND = 160;
      const i = this.stage.sections.indexOf(sec);
      const next = this.stage.sections[i + 1];
      const mood = sec.mood ?? 0.15;
      const from = sec.x0 + (i > 0 ? BLEND : 0);
      const to = sec.x1 - (next ? BLEND : 0);
      scene.add.rectangle(from, DARK_TOP, to - from, H + 40 - DARK_TOP, 0x000000, mood).setOrigin(0).setDepth(DEPTH.floor + 3);
      if (next) {
        const g = scene.add.graphics().setDepth(DEPTH.floor + 3);
        g.span = [sec.x1 - BLEND, sec.x1 + BLEND]; // (where it is, for view/ViewCull.js)
        const n = 40;
        const w = (BLEND * 2) / n;
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          const e = t * t * (3 - 2 * t);
          g.fillStyle(0x000000, mood + ((next.mood ?? 0.15) - mood) * e).fillRect(sec.x1 - BLEND + k * w, DARK_TOP, w, H + 40 - DARK_TOP);
        }
      }
      // the section's light: big soft pools along the back wall
      for (let x = sec.x0 + 160; x < sec.x1; x += 420) {
        scene.add.image(x, W.floorTop - 70, 'glow').setScale(7, 5).setTint(sec.light ?? 0xffa060).setAlpha(0.22)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 3.2);
      }
      // soot over the floor where one paving gives way to the next: darkest on the join,
      // fading to nothing either side (floor only: over the sky it read as a grey bar)
      // (not over the Ascent's painted scenes, which are one road already; and it comes up softly
      // from the street's back edge, not on a ruled line across the wall's foot)
      if (sec.x0 > 0 && !(sec.groundDecals && !grounds.includes(sec.ground))) {
        scene.add.image(sec.x0, top, sootSeam(scene, H + 80 - top)).setOrigin(0.5, 0).setDepth(DEPTH.floor + 3.1);
      }
    }
  }

  // ------------------------------------------------------------ props

  makeProp(pr) {
    // (the wood's notched pine and log pile: drawn by view/WoodTrapsView.js)
    if (pr.kind === 'pine' || pr.kind === 'logpile' || pr.kind === 'signal') return { img: this.scene.add.image(pr.x, pr.z, '__DEFAULT').setVisible(false), s: 1, own: true };
    if (pr.kind === 'lamppost' || pr.kind === 'haycart') return this.makeStreetProp(pr);
    const key = this.propKey(pr);
    // (a level's painted prop, data/levelArt.js: sized to the prop, whatever size it was painted)
    const lvl = (this.scene.registry.get('levelArt') ?? []).includes(key);
    // (a painted look: drawn exactly as tall as the game holds it, data/stage.js PROP_LOOKS)
    const fit = !lvl && PROP_LOOKS[pr.look] && key === `prop-${pr.look}` ? pr.h : 0;
    const tall = lvl && PROP_TALL[pr.kind];
    const s = tall ? tall / this.scene.textures.get(key).getSourceImage().height
      : lvl ? (pr.w * (pr.kind==='catapult' || key.startsWith('prop-mine-') ? 1.9 : pr.kind === 'shackle' ? 3 : pr.kind === 'bell' ? 1.15 : 1.3)) / this.scene.textures.get(key).getSourceImage().width // (the mine's post: a man's chain runs to its ring, view/NpcView.js POST_RING)
      : fit ? fit / this.scene.textures.get(key).getSourceImage().height
      : this.hd.has(key) || this.art2.has(key) ? 0.25 : 0.5 * (pr.size ?? 1);
    if (pr.kind === 'wall') {
      // set into the back wall: the alcove waits behind it
      const y = SETTINGS.world.floorTop - 4;
      const alcove = this.scene.add.image(pr.x, y, 'alcove').setOrigin(0.5, 1).setScale(s).setDepth(DEPTH.floor + 2.5).setVisible(false);
      const img = this.scene.add.image(pr.x, y, key).setOrigin(0.5, 1).setScale(s).setDepth(DEPTH.floor + 2.6);
      return { img, alcove, s };
    }
    // (`art`: a big painting struck at a smaller spot, the mine's choked passage: its own place,
    // width, foot and depth, so what you see across the way is the very thing you break)
    if (pr.art) {
      const A = pr.art;
      const w = A.w / this.scene.textures.get(key).getSourceImage().width;
      return { img: this.scene.add.image(A.x, A.foot, key).setOrigin(0.5, 1).setScale(w).setDepth(A.depth), s: w, key, cave: A.cave && this.makeCaveIn(A) };
    }
    // (y: up on a ledge, it's drawn on the ledge; its shadow too, just over the ledge's top.
    // `lift`: drawn higher than it's struck, on a doorway painted on the back wall)
    const y = (pr.y ?? 0) + (pr.lift ?? 0);
    const img = this.scene.add.image(pr.x, pr.z - y, key).setOrigin(0.5, lvl ? PROP_FOOT[pr.kind] ?? 1 : 1).setScale(s).setDepth(pr.z);
    const shadow = this.scene.add.ellipse(pr.x, pr.z - y, pr.w * 1.2, 10, 0x000000, 0.35).setDepth(y ? pr.z - 0.3 : DEPTH.shadows).setVisible(!pr.lift);
    const v = { img, shadow, s };
    // sat into the street, not stuck on it (view/propGround.js): the shared crates, barrels
    // and chests in the level's own light, the fire's glow on one side; under everything that
    // stands on the ground, a soft pool of shadow and some grit in place of the flat ring
    if (!pr.lift) {
      if (LIT_PROPS.has(pr.kind)) {
        v.light = propLight(this.stage.data?.id, this.stage.sections[pr.section]?.light, this.stage.sections[pr.section]?.propLight);
        lightProp(img, v.light);
        v.rim = rimGlow(this.scene, v.light, pr.x, pr.z - y, img.displayWidth, img.displayHeight, pr.z);
      }
      v.ground = groundUnder(this.scene, pr.x, pr.z - y, Math.min(img.displayWidth, pr.w * 1.4), pr.z, { seed: pr.id, deep: pr.kind === 'winch' ? 1.7 : 1 }); // (winch: a heavy frame on the flags, its pool deeper)
      shadow.setVisible(false);
    }
    this.siege.setup(pr, v, lvl, key);
    v.key = key;
    if (pr.kind === 'counterweight' && lvl) this.counterweightLink(pr, v);
    if (pr.kind === 'winch' && lvl) this.winchChain(pr, v, false);
    return v;
  }

  // The Iron Gates' winches (prop_winch.png, a pair): the gate chain runs from the drum straight
  // up into the dark of the ceiling; broken, its snapped end dangles from up there. Painted, it
  // stopped at the picture's top edge (the snapped piece just hung in mid-air): Nick 2027-01-01,
  // "these things need to be better PLANTED in the world". Links tiled from the painting's own
  // chain (WINCH_CHAIN: its column, one repeat 69 px), drawn up from where the painted one ends.
  winchChain(pr, v, broken) {
    const T = this.scene.textures;
    if (!T.exists('winch-chain') && T.exists('prop-winch')) {
      const src = T.get('prop-winch').getSourceImage();
      const C = WINCH_CHAIN;
      const cv = document.createElement('canvas'); cv.width = C.w; cv.height = C.rep * 3;
      cv.getContext('2d').drawImage(src, C.x, 0, C.w, cv.height, 0, 0, C.w, cv.height);
      T.addCanvas('winch-chain', cv);
    }
    if (!T.exists('winch-chain')) return;
    const C = WINCH_CHAIN;
    const img = v.img; const k = v.s;
    const top = (broken ? C.brokenTop : 0); // (where the painted chain starts, in the picture)
    const x = pr.x + ((broken ? C.brokenMid : C.mid) - img.frame.width / 2) * k;
    // (whole: its links run on in step with the painted ones, the tile's height a whole number
    // of its repeats; broken: a link's overlap onto the snapped end)
    const y = pr.z - (pr.y ?? 0) - (img.frame.height * PROP_FOOT.winch - top) * k + (broken ? 3 : 0);
    const H = Math.ceil(C.reach / k / (C.rep * 3)) * C.rep * 3;
    v.chain ??= this.scene.add.tileSprite(0, 0, C.w, H, 'winch-chain').setOrigin(0.5, 1);
    v.chain.setPosition(x, y).setScale(k).setDepth(pr.z - 0.1).setVisible(true);
    if (v.light) lightProp(v.chain, v.light, 0.92);
  }

  // The way out, buried (the mine's last passage): solid fallen rock from the roof to the floor,
  // the choked passage set in it, no daylight past it, so it's plain what has to be broken
  // (Nick 2026-12-27). Broken, the whole face comes down and the light is behind it (fallCaveIn).
  makeCaveIn(A) {
    const s = this.scene;
    if (!rockFace(s)) return null;
    const { x0, x1 } = A.cave; const top = -560; const h = SETTINGS.height + 640; const WIDE = 260; // (well above the view: its straight top never shows as it falls)
    const fr = s.textures.get('collapse-wall').getSourceImage(); const k = WIDE / fr.width;
    const parts = [s.add.rectangle(x0 + WIDE, top, x1 - x0 - WIDE, h, 0x0b0a0b).setOrigin(0).setDepth(A.depth - 0.9)];
    // (the face looks back into the mine: the picture mirrored, laid again and again to the
    // right, each at another height and further into shadow)
    for (let i = 0; x0 + i * WIDE * 0.5 < x1; i++) {
      parts.push(s.add.tileSprite(x0 + i * WIDE * 0.5, top, WIDE, h, 'collapse-wall').setOrigin(0).setFlipX(true).setTileScale(k, k)
        .setTilePosition(0, fr.height * ((i * 0.37) % 1)).setTint([0xb8a898, 0x8c8078, 0x6a605a][Math.min(i, 2)]).setDepth(A.depth - 0.2 - i * 0.01));
    }
    return { parts, x0, x1 };
  }

  fallCaveIn(cave) {
    const s = this.scene; const { x0, x1 } = cave;
    cave.parts.forEach((o, i) => s.tweens.add({ targets: o, y: o.y + 420, alpha: 0, delay: i ? 60 * ((i * 3) % 5) : 0, duration: 750, ease: 'Quad.easeIn', onComplete: () => o.destroy() }));
    // the dust of it rolling out, and stones down through it
    const key = gradientPuff(s);
    for (let i = 0; i < 14; i++) {
      const im = s.add.image(rand(x0, x1), rand(150, 520), key).setTint(i % 3 ? 0x7d705f : 0x5d5248).setDisplaySize(180, 150).setAlpha(0).setDepth(DEPTH.floor + 900);
      s.tweens.add({ targets: im, alpha: { from: 0.75, to: 0 }, x: im.x - rand(20, 120), y: im.y - rand(10, 60), displayWidth: 380, displayHeight: 300, delay: rand(0, 350), duration: rand(1000, 1700), ease: 'Quad.easeOut', onComplete: () => im.destroy() });
    }
    const stones = [0, 1, 2, 3, 4, 5].map((n) => `deb-stone-${n}`).filter((n) => s.textures.exists(n));
    for (let i = 0; stones.length && i < 22; i++) {
      const im = s.add.image(rand(x0, x1), rand(-60, 300), stones[i % stones.length]).setTint(0x8a7e74).setDepth(DEPTH.floor + 899);
      im.setScale(rand(24, 64) / Math.max(im.width, im.height));
      s.tweens.add({ targets: im, y: 580, x: im.x - rand(-30, 70), angle: rand(-260, 260), delay: rand(0, 300), duration: rand(450, 800), ease: 'Quad.easeIn', onComplete: () => im.destroy() });
    }
    s.fx?.shake(9, 34);
  }

  // Which painting: the repainted barrels and crates come in several kinds (view/propArt.js),
  // one picked by the prop's id (or named in the level: `look: 'sack'`, 'keg')
  // The mine's gate counterweight (data/levelArt.js, ChatGPT 2026-12-27): in the mine's dark,
  // its painted torchlight kept, a little sunk at the foot; and its chain, run off the top of its
  // wheel to the portcullis's own (view/TerrainView.js drawPortcullis), so you can see what it
  // holds down. Snapped when it's broken (propBreak).
  counterweightLink(pr, v) {
    const s = this.scene;
    v.light = COUNTERWEIGHT.light;
    lightProp(v.img, v.light);
    v.rim ??= rimGlow(s, v.light, pr.x, pr.z, v.img.displayWidth, v.img.displayHeight, pr.z);
    v.rim?.setAlpha(0.18);
    const gate = this.stage.terrain?.blocks?.find((b) => b.tag === pr.opens);
    const ck = artKey('mine', 'lift_chain');
    if (!gate || !s.textures.exists(ck)) return;
    // where the chain leaves the picture (its share across, and down): to straight over the
    // gate's ring, half way back across the lane
    const [ex, ey] = COUNTERWEIGHT.exit;
    const x0 = pr.x + (ex - 0.5) * v.img.displayWidth; const y0 = pr.z - (1 - ey) * v.img.displayHeight;
    const x1 = gate.x0 - PORTCULLIS.lean / 2; const y1 = y0 - 4;
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 4) return;
    const cf = s.textures.getFrame(ck); const k = 0.22;
    v.link = s.add.tileSprite(x0, y0, cf.width, len / k, ck).setOrigin(0.5, 1).setScale(k)
      .setRotation(Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2).setDepth(pr.z + 0.1).setTint(PORTCULLIS.top);
  }

  propKey(pr) {
    const base = `prop-${pr.kind}`;
    // (a level's own painting of a kind another level paints too, or of a common kind, its
    // crates: data/levelArt.js `texture: 'prop-<theme>-<kind>'`; first, as it's this level's)
    const theme = this.scene.stageData?.theme;
    if (theme && (this.scene.registry.get('levelArt') ?? []).includes(`prop-${theme}-${pr.kind}`)) return `prop-${theme}-${pr.kind}`;
    if ((this.scene.registry.get('levelArt') ?? []).includes(base)) return base; // (a level's own painting of it)
    if (pr.look && this.art2.has(`prop-${pr.look}`)) return `prop-${pr.look}`;
    const kinds = (VARIANTS[pr.kind] ?? []).map((k) => `prop-${k}`).filter((k) => this.art2.has(k));
    return kinds.length ? kinds[(pr.id * 7 + (pr.x >> 4)) % kinds.length] : base;
  }

  // A lamp post with a hay cart just past it (the market square's): drawn together as one
  // painting, ChatGPT's eight frames of the lamp going over onto the cart and the cart burning
  // (view/propArt.js lampcart), so the fall and the fire are painted, not the post turned in code
  makePairs() {
    if (!this.art2.has('lampcart-0')) return;
    for (const L of this.stage.props) {
      if (L.kind !== 'lamppost') continue;
      const C = this.stage.props.find((q) => q.kind === 'haycart' && q.x - L.x > 50 && q.x - L.x < 180 && Math.abs(q.z - L.z) < 30);
      if (!C) continue;
      const lv = this.propSprites.get(L.id); const cv = this.propSprites.get(C.id);
      const T = this.scene.textures.get('lampcart-0').getSourceImage();
      // (the frame's post foot at the lamp's foot, its cart standing on the cart's line)
      const img = this.scene.add.image(L.x + 5, C.z, 'lampcart-0').setOrigin(PAIR.postX, PAIR.groundY).setScale(PAIR.scale * 256 / T.width).setDepth(C.z);
      if (cv.light) lightProp(img, cv.light); // (in the street's light, as the cart alone is)
      const pair = { img, lamp: L, cart: C, lv, cv, state: 'standing' };
      lv.pair = pair; cv.pair = pair;
      lv.img.setVisible(false); cv.img.setVisible(false);
    }
  }

  pairFrame(pair, i) {
    if (pair.img.active) pair.img.setTexture(`lampcart-${i}`);
  }

  // back to two separate things (the cart smashed first, or the lamp knocked the other way)
  unpair(pair) {
    if (!pair.img.active) return;
    pair.img.destroy();
    pair.lv.pair = null; pair.cv.pair = null;
    if (!pair.lamp.broken) pair.lv.img.setVisible(true);
    else this.shatter.lampLands(pair.lamp, pair.lv, false, true);
    pair.cv.img.setVisible(true);
  }

  // the cart alight: catching, roaring (two frames, flickering), dying down; then burnt out
  syncPairs() {
    for (const pr of this.stage.props) {
      const pair = pr.kind === 'haycart' ? this.propSprites.get(pr.id)?.pair : null;
      if (!pair || pair.state !== 'burning' || !pair.img.active) continue;
      const t = this.scene.time.now - pair.lit;
      const b = this.stage.blazes.find((q) => q.cart === pr);
      const left = b?.left ?? 0;
      const f = t < 350 ? 3 : t < 800 ? 4 : left < 100 ? 6 : 4 + (Math.floor(t / 260) % 2);
      this.pairFrame(pair, f);
      if (pair.img.isTinted && f !== 6) pair.img.clearTint(); // (its own fire lights it)
      if (Math.random() < 0.12) this.scene.gore.spawn({ x: pr.x + rand(-50, 50), z: pr.z, h: rand(40, 110), vx: rand(-15, 15), vz: 0, vh: rand(60, 140), tint: 0xffa040, scale: rand(0.3, 0.6), decal: false, life: rand(25, 45) });
    }
  }

  // A barrel's own pieces (view/propArt.js barrel_bits, painted with the barrels): staves
  // flung end over end, an iron hoop or two ringing off, the lid in halves, and the bit that
  // was only that barrel's (its rope, its tap, a charred, mossy or tarred stave)
  barrelPieces(pr, dir, power) {
    const key = this.propSprites.get(pr.id)?.key ?? '';
    const own = key.includes('v1') ? 'bb-rope' : key.includes('keg') ? 'bb-tap' : key.includes('v3') ? 'bb-stave-char' : key.includes('v5') ? 'bb-stave-moss' : key.includes('tar') ? 'bb-stave-tar' : null;
    const keys = [
      ...['bb-stave-0', 'bb-stave-1', 'bb-stave-2', 'bb-stave-4', 'bb-stave-5'].sort(() => Math.random() - 0.5).slice(0, 1 + Math.min(1, power >> 1)),
      pick1(['bb-hoop-0', 'bb-hoop-1', 'bb-hoop-2']),
      ...(Math.random() < 0.5 ? [pick1(['bb-lid-0', 'bb-lid-1', 'bb-lid-2'])] : []),
      ...(own ? [own] : []), ...(key.includes('keg') ? ['bb-cradle'] : []),
    ].filter((k) => this.art2.has(k));
    // (the barrel's own scale: its painting and these pieces were painted at one size)
    const k = (pr.h / 355) * (pr.size ?? 1);
    // (in the barrel's own light, as it stood: view/propGround.js)
    const img = this.propSprites.get(pr.id)?.img;
    const tint = img?.isTinted ? img.tintTopLeft : debrisTint(this.stage.data?.id);
    const hard = 0.75 + power * 0.25;
    for (const t of keys) {
      const iron = t.startsWith('bb-hoop') || t === 'bb-tap';
      this.scene.gore.spawn({
        x: pr.x + rand(-pr.w / 3, pr.w / 3), z: pr.z + rand(-3, 6), h: (pr.y ?? 0) + rand(pr.h * 0.25, pr.h * 0.85),
        vx: (dir * rand(70, 230) + rand(-70, 70)) * hard, vz: rand(-30, 45), vh: rand(180, 380) * (iron ? 1.1 : 1),
        tint, texture: t, scale: k * rand(0.92, 1.05), decal: false, life: rand(260, 380),
        spin: rand(-11, 11) * (iron ? 1.3 : 1), material: iron ? PHYSICS.pottery : PHYSICS.wood,
      });
    }
  }

  // big painted pieces thrown off a break: a lid, a panel, a hoop, a wheel (view/propArt.js chunks)
  chunks(pr, dir, power) {
    if (pr.kind === 'barrel' && this.art2.has('bb-stave-0')) { this.barrelPieces(pr, dir, power); return; }
    const keys = (CHUNKS[pr.kind] ?? []).filter((k) => this.art2.has(k));
    if (!keys.length) return;
    const n = Math.min(4, 1 + Math.floor(power / 1.5) + (pr.w > 90 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      this.scene.gore.spawn({
        x: pr.x + rand(-pr.w / 3, pr.w / 3), z: pr.z + rand(-3, 6), h: (pr.y ?? 0) + rand(pr.h * 0.3, pr.h * 0.9),
        vx: dir * rand(60, 200) * (0.7 + power * 0.2) + rand(-60, 60), vz: rand(-30, 40), vh: rand(160, 360),
        tint: debrisTint(this.stage.data?.id), texture: keys[Math.floor(Math.random() * keys.length)], scale: rand(0.27, 0.36), decal: false, life: rand(420, 600), spin: rand(-9, 9), material: PHYSICS.wood,
      });
    }
  }

  // No two alike (Nick, 2026-11-02: "the barrels and crates feel copy and pasted"): each
  // barrel and crate a little bigger or smaller, turned the other way, set a touch askew,
  // weathered lighter or darker. Fixed by its id, so it's the same every time you play.
  vary(pr, v) {
    if (!['barrel', 'crate', 'urn'].includes(pr.kind) || !v?.img) return;
    let h = (pr.id * 2654435761) >>> 0;
    const next = () => { h = (h ^ (h >>> 15)) * 2246822519 >>> 0; return (h & 0xffff) / 0xffff; };
    next(); // (its size is the game's: data/stage.js PROP_LOOKS, stage/Stage.js fitLooks)
    if (next() < 0.5) v.img.setFlipX(true);
    // (set a touch askew, standing on its own: not one with things on it, nor one up on another)
    const bearing = this.stage.props.some((q) => q.under === pr.id);
    v.tilt = bearing || pr.under != null ? 0 : (next() - 0.5) * (pr.kind === 'crate' ? 4 : 2);
    v.img.setAngle(v.tilt);
    if (v.light) {
      const k = 0.8 + next() * 0.22;
      v.light = { ...v.light, top: shade(v.light.top, k), low: shade(v.light.low, k) };
      lightProp(v.img, v.light);
    }
  }

  // The village's lamp posts and hay carts: their paintings are the street clutter's
  // (assets/env/village/decor_lantern.png, the whole half of prop_cart.png)
  makeStreetProp(pr) {
    const lamp = pr.kind === 'lamppost';
    const key = lamp ? 'lvl-village-decor_lantern' : 'cartwreck';
    const T = this.scene.textures;
    const src = T.exists(key) ? T.get(key).getSourceImage() : null;
    const drawW = lamp ? 92 : pr.w * 1.45; // (a lamp post taller than a man: 92 wide, about 185 tall)
    const y = pr.y ?? 0;
    const img = this.scene.add.image(pr.x, pr.z - y, key).setOrigin(0.5, 1).setDepth(pr.z);
    const s = src ? drawW / src.width : 1;
    img.setScale(s);
    if (pr.flip) img.setFlipX(true);
    const v = { img, s };
    v.ground = groundUnder(this.scene, pr.x, pr.z - y - 2, lamp ? drawW * 0.45 : drawW * 0.75, pr.z - 1, { seed: pr.id });
    // (the hay cart in the level's light like the crates and barrels: untinted it stood out
    // bright and clean against the night street; Nick's level 1 review, 2026-11-03)
    if (!lamp) { v.light = propLight(this.stage.data?.id, this.stage.sections[pr.section]?.light, this.stage.sections[pr.section]?.propLight); lightProp(img, v.light); }
    if (lamp) {
      // (its flame lights the street round it, flickering, as the street clutter's did)
      const L = this.shatter.lanternAt(v);
      v.glow = this.scene.add.image(L.x, L.y, 'glow').setScale(1.6).setTint(0xff8a30).setAlpha(0.4).setBlendMode(Phaser.BlendModes.ADD).setDepth(pr.z + 0.1);
      this.scene.tweens.add({ targets: v.glow, alpha: { from: 0.28, to: 0.5 }, duration: 240 + (pr.x % 180), yoyo: true, repeat: -1 });
    }
    return v;
  }

  propHit(pr, dir) {
    const v = this.propSprites.get(pr.id);
    if (v?.own) return;
    // worn down a blow at a time: the painted cracked stage, where there is one (view/propArt.js stages)
    if (v?.key && this.art2.has(`${v.key}-cracked`) && v.img.texture.key !== `${v.key}-cracked`) v.img.setTexture(`${v.key}-cracked`);
    if (v?.pair && pr.kind === 'lamppost') this.scene.tweens.add({ targets: v.pair.img, angle: dir * 1.5, duration: 70, yoyo: true });
    if (SHATTER[pr.kind]) {
      // knocked: it rocks on its foot and settles back, a crack of wood
      const base = v.spun ?? v.tilt ?? 0;
      v.img.setAngle(base);
      if (!pr.fall) this.scene.tweens.add({ targets: v.img, angle: base + dir * (pr.kind === 'lamppost' ? 4 : pr.kind === 'haycart' ? 2 : 7), duration: 70, yoyo: true, ease: 'Quad.easeOut' });
      if (pr.kind === 'lamppost' || pr.kind === 'haycart') {
        playSfx(this.scene, 'doorClose2', { x: pr, volume: 0.6, pitch: -400 + Math.random() * 300, minGapMs: 0 });
        this.chips(pr, 8, dir);
        return;
      }
    }
    if (pr.kind === 'archers' || pr.kind === 'catapult') this.siege.hit(pr, dir);
    if (pr.kind === 'wagon') { this.wagonHit(pr, v, dir); return; }
    if (pr.kind === 'bell') playSfx(this.scene, REC.bellStrike, { x: pr, volume: 0.8, spread: 120, minGapMs: 120 }); // (the challenge bell rings when struck)
    else playSfx(this.scene, pr.kind === 'wall' ? 'block' : 'kick', { x: pr, volume: 0.5, pitch: pr.kind === 'wall' ? -600 : -200, minGapMs: 0 });
    if (SHATTER[pr.kind] && pr.kind !== 'urn') playSfx(this.scene, REC.woodKnock, { x: pr, volume: 0.6, pitch: -100, spread: 150, minGapMs: 40 }); // (struck wood: Kenney CC0)
    this.scene.tweens.add({ targets: v.img, x: (pr.art?.x ?? pr.x) + dir * 4, duration: 40, yoyo: true, repeat: 1 });
    this.chips(pr, 6, dir, artSpan(pr));
    if (pr.kind !== 'wall') { if (v.light) lightProp(v.img, v.light, 0.85); else v.img.setTint(0xd8c8b8); } // knocked about: duller, dustier
    if (pr.kind === 'wall') v.img.setTint(0xffffff - 0x101010 * (5 - pr.hp));
  }

  // The convoy's wagon struck: it rocks on its springs (syncRolling plays the jolt), iron
  // rings and wood cracks, sparks and splinters fly from where the blow landed, and it
  // darkens and sags a little more each time; every few blows a plank or a bar comes away
  // and the people inside shout (Nick, 2026-11-20: "it needs to feel better")
  wagonHit(pr, v, dir) {
    const sc = this.scene;
    const hp0 = PROPS.wagon.hp; const worn = 1 - pr.hp / hp0;
    v.jolt = { t: 0, dir: dir || 1, big: 1 };
    playSfx(sc, Math.random() < 0.5 ? 'dkWood1' : 'dkWood2', { x: pr, volume: 0.85, pitch: -300 + Math.random() * 200, minGapMs: 0 });
    playSfx(sc, 'block', { x: pr, volume: 0.45, pitch: -500 + Math.random() * 300, minGapMs: 0 });
    // (a blow on the horses: the sparks fly off their harness, and they shy: horses())
    const team = pr.teamHit != null && this.scene.world.frame - pr.teamHit < 2;
    if (team && sc.time.now - (this.lastWhinny ?? -1e9) > 2500) { // the horses shying in their traces
      this.lastWhinny = sc.time.now;
      playSfx(sc, REC.horseWhinny, { x: pr, volume: 0.6, spread: 150, minGapMs: 0 });
    }
    const hx = team ? pr.x + pr.w / 2 + 60 + Math.random() * 90 : pr.x - dir * pr.w * 0.42; const hh = team ? 70 + Math.random() * 40 : pr.h * (0.35 + Math.random() * 0.3);
    sc.gore.spark(hx, pr.z, hh, WAGON_SPARK, team ? 6 : 12);
    // (off the horses' harness: from round them, not the wagon's boards)
    const at = team ? { x0: pr.x + pr.w / 2 + 20, x1: pr.x + pr.w / 2 + 200, h0: 50, h1: 130 } : null;
    this.chips(pr, 12, dir, at);
    sc.fx?.shake(2, 6);
    // the light of the blow along its edge (a whole wagon going white was the old way), then
    // duller and darker the more it's taken
    sc.hitFlash?.strike(v.img, { soft: true });
    sc.time.delayedCall(45, () => { if (v.img.active && !pr.broken) v.img.clearTint().setTint(Phaser.Display.Color.GetColor(255 - 70 * worn, 248 - 80 * worn, 240 - 85 * worn)); });
    // (every third of its strength: a board off, the iron bent, and a cry from inside)
    const stage = Math.floor(worn * 3);
    if (stage > (v.wagonStage ?? 0)) {
      v.wagonStage = stage;
      v.jolt.big = 2.2;
      sc.fx?.shake(4, 10);
      playSfx(sc, 'woodCreak', { x: pr, volume: 0.9, pitch: -200, minGapMs: 0 });
      this.chips(pr, 16, dir, at);
      this.ironBits(pr, 4, dir, hx, hh);
      const n = this.stage.story?.npcs?.find((q) => q.pose === 'convoy' && q.tag === pr.tag);
      if (n) { n.helpText = ['IT\'S GIVING!', 'AGAIN! HIT IT AGAIN!', 'ONE MORE!'][stage - 1] ?? 'GET US OUT!'; n.helpAge = 110; n.helpCalled = true; }
    }
  }

  // bent straps and bolts off the wagon's iron, bouncing on the road
  ironBits(pr, n, dir, x, h) {
    this.ironArt ??= [0, 1, 2, 3, 4, 5].map((i) => `deb-iron-${i}`).filter((k) => this.scene.textures.exists(k));
    for (let i = 0; i < n; i++) {
      this.scene.gore.spawn({
        x: x + rand(-pr.w * 0.3, pr.w * 0.3), z: pr.z + rand(-4, 6), h: h + rand(-20, 20),
        vx: dir * rand(60, 280) + rand(-60, 60), vz: rand(-50, 50), vh: rand(160, 400),
        ...(this.ironArt.length // (the painted bolts, straps and links: assets/env/props2/rubble.png)
          ? { tint: debrisTint(this.stage.data?.id), texture: this.ironArt[i % this.ironArt.length], scale: rand(0.16, 0.26) }
          : { tint: i % 2 ? 0x46464e : 0x767070, texture: 'px', scale: rand(1.6, 3.4) }),
        decal: false, life: rand(240, 380), spin: rand(-14, 14),
        material: PHYSICS.stone,
      });
    }
  }

  // ...and wrecked: the whole thing bursts, a crack and a crash and iron bouncing off the
  // road, the bed slumping onto a broken wheel; the people inside pour out of the back
  // (view/NpcView.js crowdHead)
  wagonBreak(pr, v, dir) {
    const sc = this.scene;
    v.jolt = null;
    playSfx(sc, 'dkSlam', { x: pr, volume: 1, pitch: -300, minGapMs: 0 });
    playSfx(sc, 'woodFall', { x: pr, volume: 0.9, minGapMs: 0 });
    playSfx(sc, 'gateOpen', { x: pr, volume: 0.6, pitch: -400, minGapMs: 0 });
    sc.fx?.shake(9, 18);
    this.chips(pr, 44, dir); this.chips(pr, 26, -dir);
    sc.gore.spark(pr.x, pr.z, pr.h * 0.5, WAGON_SPARK, 26);
    this.ironBits(pr, 14, dir, pr.x, pr.h * 0.5); this.ironBits(pr, 8, -dir, pr.x, pr.h * 0.4);
    // a ring of dust off the road
    dustRing(sc, pr.x, pr.z, 170, { n: 14, ms: 480 });
    const n = this.stage.story?.npcs?.find((q) => q.pose === 'convoy' && q.tag === pr.tag);
    if (n) { n.helpText = 'OUT! ALL OF YOU, RUN!'; n.helpAge = 120; }
  }

  propBreak(pr, dir, blast = false, power = 1) {
    const v = this.propSprites.get(pr.id);
    if (v?.own) return;
    if (pr.kind === 'wagon' && v?.img?.active) this.wagonBreak(pr, v, dir || 1);
    if (pr.kind === 'counterweight' && v?.link) {
      // the chain goes with a crack and whips away; the stone comes down (the broken painting)
      v.link.destroy(); v.link = null;
      playSfx(this.scene, 'dkSlam', { x: pr, volume: 1, pitch: -500, minGapMs: 0 });
      this.ironBits(pr, 12, dir || 1, pr.x, pr.h * 0.8);
      dustRing(this.scene, pr.x, pr.z, 150, { n: 12, ms: 460 });
    }
    if (pr.kind === 'lamppost') {
      this.chips(pr, 10, dir);
      v.ground?.forEach((g) => g.setAlpha(g.alpha * 0.5));
      // beside its hay cart, struck toward it: the painted fall onto the cart plays (pairFrame)
      if (v.pair && dir > 0 && !v.pair.cart.broken) { v.pair.state = 'falling'; this.pairFrame(v.pair, 1); playSfx(this.scene, 'doorOpen1', { x: pr, volume: 0.7, pitch: -700, minGapMs: 0 }); return; }
      if (v.pair) this.unpair(v.pair);
      this.shatter.topple(pr, v, dir, 30);
      return;
    }
    if (SHATTER[pr.kind] && v.img?.active) this.chunks(pr, dir, blast ? 3 : power);
    if (pr.kind === 'haycart' && v.pair) this.unpair(v.pair);
    // it bursts into pieces of its own painting, flying the way it was driven (view/PropShatter.js)
    const shard = SHATTER[pr.kind] && v.img?.active && !pr.fly;
    if (shard) {
      v.img.setAngle(0).setOrigin(0.5, 1).setPosition(pr.x, pr.z - (pr.y ?? 0) - (pr.lift ?? 0));
      this.shatter.burst(pr, v.img, dir || 1, blast ? 3 : Math.max(1, power));
      // (the moment it goes: a hard painted flash where the blow landed, so a break reads as a hit)
      this.scene.gore.fx('fx-flash', pr.x - (dir || 1) * pr.w * 0.15, pr.z - (pr.y ?? 0) - pr.h * 0.5, pr.z + 2, { size: pr.w * 2.4, add: true, dur: 120, grow: 1.35, alpha: 0.85 });
      if (power >= 3 || blast) this.scene.fx?.shake(5, 12);
      if (pr.kind === 'haycart') {
        // what's left: the smashed cart, or (alight, or burnt out) the charred one (view/propArt.js street)
        const left = pr.burning || pr.burnt ? 'haycart-burnt' : 'haycart-smashed';
        v.glow?.destroy();
        if (this.art2.has(left)) {
          const w = v.img.displayWidth;
          v.img.setTexture(left).clearTint().setScale(w / this.scene.textures.get(left).getSourceImage().width).setDepth(pr.z - 0.2);
          if (pr.burnt) v.img.setTint(0xb0a090);
          v.img.setScale(v.img.scaleX * 1.15, v.img.scaleY * 0.7);
          this.scene.tweens.add({ targets: v.img, scaleY: v.img.scaleX / 1.15, scaleX: v.img.scaleX / 1.15, duration: 180, ease: 'Back.easeOut' });
        } else v.img.destroy();
        v.ground?.slice(0, 2).forEach((g) => g.setAlpha(g.alpha * 0.4));
        return;
      }
    } else if (SHATTER[pr.kind]) this.shatter.burst(pr, v.img, dir || 1, 3);
    if (pr.kind === 'archers' || pr.kind === 'catapult') this.siege.burst(pr, dir); // (before the wreck goes in: it cuts the chunks from the piece as it stood)
    if (!SHATTER[pr.kind]) playSfx(this.scene, 'kick', { x: pr, volume: blast ? 1 : 0.8, pitch: blast ? -700 : -400, minGapMs: 0 });
    this.scene.fx?.shake(pr.kind === 'wall' || blast ? 6 : 3, blast ? 14 : 10);
    this.chips(pr, pr.kind === 'wall' ? 40 : blast ? 46 : pr.art ? 70 : SHATTER[pr.kind] ? 10 : 18, dir, artSpan(pr));
    v.img.setAngle(0);
    if (blast) {
      // burst on an enemy: splinters both ways, a ring of dust, a hard flash
      this.chips(pr, 30, -dir);
      this.scene.gore.spark(pr.x, pr.z - pr.h / 2, 26, 0xffd9a0, 22);
      dustRing(this.scene, pr.x, pr.z, 95, { ms: 340 });
    }
    // what's left of it stays where it stood: the smashed barrel, the shards, the chest
    // thrown open (painted states from the prop sheet) — not just a vanished object
    const wreck = pr.kind === 'chest' ? 'prop-chest-open' : this.scene.textures.exists(`${v.key}-broken`) ? `${v.key}-broken`
      : pr.kind === 'barrel' && v.key?.includes('tar') ? 'prop-barrel-tar-broken'
      : this.art2.has(`prop-${pr.kind}-v0-broken`) && v.key !== `prop-${pr.kind}` ? `prop-${pr.kind}-v0-broken` : `prop-${pr.kind}-broken`;
    if (this.scene.textures.exists(wreck)) {
      v.img.setTexture(wreck).setOrigin(0.5, (this.scene.registry.get('levelArt') ?? []).includes(v.key) ? PROP_FOOT[pr.kind] ?? 1 : 1).setPosition(pr.x, pr.z - (pr.y ?? 0) - (pr.lift ?? 0)).setDepth(pr.z - 0.2).clearTint();
      if (v.cave) { this.fallCaveIn(v.cave); v.cave = null; }
      if (pr.art) v.img.setOrigin(0.5, 1).setPosition(pr.art.x, pr.art.foot).setDepth(DEPTH.decals + 1); // (dug through: low heaps either side of the way, underfoot)
      if (v.light) lightProp(v.img, v.light, 0.9); // (what's left of it, in the same light)
      moveGround(v.ground, pr.x, pr.z - (pr.y ?? 0));
      if (pr.kind !== 'winch') v.ground?.slice(0, 2).forEach((g) => g.setAlpha(g.alpha * 0.6)); // (lower now: less shadow; a smashed winch still sits there as big)
      v.rim?.setPosition(pr.x - v.img.displayWidth * 0.32, pr.z - (pr.y ?? 0) - v.img.displayHeight * 0.4).setAlpha(0.25);
      v.img.setScale(v.s * 1.25, v.s * 0.6);
      this.scene.tweens.add({ targets: v.img, scaleX: v.s, scaleY: v.s, duration: 160, ease: 'Back.easeOut' });
      if (v.chain) this.winchChain(pr, v, true); // (the cut chain hangs on from the ceiling)
      v.shadow?.setAlpha(0.2);
    } else {
      v.img.destroy();
      v.shadow?.destroy();
      v.rim?.destroy();
    }
    if (v.alcove) {
      v.alcove.setVisible(true).setAlpha(0);
      this.scene.tweens.add({ targets: v.alcove, alpha: 1, duration: 500 });
      this.scene.callout('A HIDDEN SHRINE!', '#ffd24a', 24);
    }
  }

  chips(pr, n, dir, at = null) {
    // (at: where they fly from, {x0, x1, h0, h1}; else anywhere on the prop)
    const X = () => (at ? rand(at.x0, at.x1) : pr.x + rand(-pr.w / 2, pr.w / 2));
    const Hh = () => (pr.y ?? 0) + (at ? rand(at.h0, at.h1) : rand(8, pr.h));
    const wagon = pr.kind === 'wagon';
    // the painted loose bits (view/propArt.js debris): staves and hoops off a barrel, boards and
    // splinters off a crate or a fence, shards off a pot, glass off a lantern
    const barrelBits = pr.kind === 'barrel' && this.art2.has('bb-splinter-0');
    const bits = (barrelBits ? ['bb-splinter-0', 'bb-splinter-1', 'bb-splinter-2', 'bb-splinter-3', 'bb-splinter-4', 'bb-splinter-5', 'bb-stave-3'] : DEBRIS[pr.kind])?.filter((k) => this.art2.has(k));
    if (bits?.length) {
      const gore = this.scene.gore;
      for (let i = 0; i < Math.ceil(n * 0.6); i++) {
        const key = bits[Math.floor(Math.random() * bits.length)];
        gore.spawn({
          x: X(), z: pr.z + rand(-4, 6), h: Hh(),
          vx: dir * rand(40, 240) + rand(-80, 80), vz: rand(-40, 40), vh: rand(120, 360),
          tint: wagon ? WAGON_TINT[i % WAGON_TINT.length] : barrelBits && this.propSprites.get(pr.id)?.img?.isTinted ? this.propSprites.get(pr.id).img.tintTopLeft : debrisTint(this.stage.data?.id), texture: key, scale: barrelBits ? (pr.h / 355) * rand(0.6, 1) : rand(0.17, 0.27), decal: false, life: rand(240, 420), spin: rand(-12, 12),
          material: PHYSICS[pr.kind === 'urn' ? 'pottery' : 'wood'],
        });
      }
      return;
    }
    const colors = wagon ? WAGON_BITS : pr.kind === 'wall' ? [0x5a524a, 0x3e3732, 0x8a8070] : pr.kind === 'urn' ? [0x9a5a3a, 0x3a1e14]
      : pr.kind === 'chest' ? [0x5a3418, 0x3a3a42, 0xc8a040] : [0x7a4a24, 0x3a2210, 0x5a5a62];
    const gore = this.scene.gore;
    for (let i = 0; i < n; i++) {
      gore.spawn({
        x: X(), z: pr.z + rand(-4, 4), h: Hh(),
        vx: dir * rand(40, 260) + rand(-80, 80), vz: rand(-40, 40), vh: rand(120, 380),
        tint: colors[i % colors.length], texture: 'px', scale: rand(0.8, 2), decal: false, life: rand(180, 300), spin: rand(-10, 10),
        material: PHYSICS[pr.kind === 'wall' ? 'stone' : pr.kind === 'urn' ? 'pottery' : 'wood'],
      });
    }
  }

  // ------------------------------------------------------------ pickups

  syncPickups() {
    const live = new Set(this.stage.pickups);
    for (const pk of this.stage.pickups) {
      if (this.pickupSprites.has(pk)) continue;
      let key = `pk-${pk.kind}`;
      if (!this.scene.textures.exists(key)) key = 'pk-relic'; // (a secret treasure not painted yet)
      const img = this.scene.add.image(pk.x, pk.z, key).setOrigin(0.5, 1)
        .setScale((pk.kind === 'shrine' ? 0.7 : pk.kind === 'trophy' ? 1 : 0.75) / (this.pickupHd.has(key) ? PICKUP_SCALE : 1));
      const glow = this.scene.add.image(pk.x, pk.z - 12, 'glow').setScale(pk.kind === 'trophy' ? 2.6 : 1.4).setTint(PICKUPS[pk.kind].color).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
      this.pickupSprites.set(pk, { img, glow });
    }
    for (const [pk, v] of this.pickupSprites) {
      if (!live.has(pk)) { v.img.destroy(); v.glow.destroy(); this.pickupSprites.delete(pk); continue; }
      // pops out, then bobs and glows so it's obvious it's there to take
      const pop = Math.max(0, 1 - pk.age / 20);
      const bob = pk.kind === 'shrine' ? 0 : Math.sin(pk.age * 0.08) * 3 + 4 + pop * 30 * Math.sin(pop * Math.PI);
      const y = pk.y ?? 0; // (dropped up on a ledge)
      v.img.setPosition(pk.x, pk.z - y - bob).setDepth(pk.z);
      v.glow.setPosition(pk.x, pk.z - y - bob - 10).setDepth(pk.z - 0.1).setAlpha(0.35 + 0.25 * Math.sin(pk.age * 0.12));
    }
  }

  pickup({ pickup: pk, def }) {
    if (def.trophy) { this.scene.gore.spark(pk.x, pk.z, 20, def.color, 30); return; } // (ArenaScene names the trophy)
    // what it is decides how it sounds: a glass jar (health, mana), coin and gold (treasures);
    // the old small ring stays under them, quieter
    if (def.score) playSfx(this.scene, REC.coins, { x: pk, volume: 0.8, spread: 80, minGapMs: 0 });
    else if (def.heal || def.mana) playSfx(this.scene, REC.jar, { x: pk, volume: 0.7, spread: 120, minGapMs: 0 });
    playSfx(this.scene, 'block', { x: pk, volume: 0.25, pitch: 900, minGapMs: 0 });
    this.scene.gore.spark(pk.x, pk.z, 20, def.color, 14);
    const what = def.heal && def.mana ? 'FULLY RESTORED' : def.heal ? '+HEALTH' : def.mana ? '+MANA' : def.label;
    this.scene.callout(what, def.score ? '#ffd24a' : '#e0c080', 22);
  }

  // ------------------------------------------------------------ hazards

  drawHazards() {
    const cam = this.scene.cameras.main.worldView;
    this.drawStuckArrows();
    drawKickCarts(this, cam); // (the mine mouth's kicked ore cart, rolling: stage/KickCart.js)
    for (const hz of this.stage.hazards) {
      if (hz.type === 'stampede') { this.drawStampede(hz, cam); continue; }
      if (hz.type === 'collapse') { this.drawCollapse(hz, cam); continue; }
      if (hz.type === 'bombard') { this.drawBombard(hz); continue; }
      if (hz.type === 'ballista') { drawScorpion(this, hz); continue; }
      if (hz.type === 'hook') { drawWardenHook(this, hz, hookLine(this.stage, hz)); continue; }
      if (hz.x < cam.x - 200 || hz.x > cam.right + 200) {
        hz.view?.setVisible(false);
        hz.hot?.setVisible(false);
        hz.bladeImg?.setVisible(false);
        hz.glow?.setVisible(false);
        hz.g?.setVisible(false);
        hz.log?.setVisible(false); hz.logGlow?.setVisible(false);
        hz.jet?.hide();
        continue;
      }
      if (hz.type === 'fire') this.drawFire(hz);
      else if (hz.type === 'beam') this.drawBeam(hz);
      else if (hz.look === 'log') {
        hz.g = hz.g ?? this.scene.add.graphics();
        this.drawSwingLog(hz.g.clear().setVisible(true), hz);
      } else {
        hz.g = hz.g ?? this.scene.add.graphics();
        this.drawBlade(hz.g.clear().setVisible(true), hz);
      }
    }
  }

  // A fire grate's smoke (view/SmokeColumn.js, the Longhall's: Nick, 2026-12-05, "more of it
  // through the areas with fire"): a wisp off the coals while it smoulders, a thick column
  // rolling up after each eruption that thins away before the next. Not in the Black Keep
  // (no wind there, and the column drifts: Nick, 2026-11-29), nor off steam, breath or crushers.
  fireSmoke(hz, phase, t) {
    if (hz.smoke === undefined) {
      const plain = !hz.look || hz.look === 'cart';
      hz.smoke = plain && this.stage.data.theme !== 'keep'
        ? smokeColumn(this.scene, hz.x, hz.z - hz.d * 0.2, { height: 150 + hz.w * 0.9, depth: hz.z - 1.5, seed: Math.round(hz.x), lean: Math.round(hz.x / 10) % 2 ? 1 : -1, alpha: 0.6, level: 0.15 })
        : null;
      hz.smokeLevel = 0.15;
      // (between eruptions: a thin wisp that climbs and curls, view/LivingFog.js)
      if (hz.smoke) hz.wisp = risingWisp(this.scene, hz.x, hz.z - 2, { width: 130 + hz.w * 0.3, height: 190 + hz.w * 0.5, depth: hz.z - 1.4 });
    }
    if (!hz.smoke) return;
    const goal = phase === 'burst' ? 0.85 : 0.15;
    // (swells fast with the eruption, thins slowly after it)
    hz.smokeLevel += (goal - hz.smokeLevel) * (goal > hz.smokeLevel ? 0.08 : 0.012);
    if (!hz.wisp) { hz.smoke.setLevel(hz.smokeLevel); return; }
    hz.wisp.update(Math.max(0, 1 - Math.max(0, hz.smokeLevel - 0.2) * 3), this.scene.viewDelta ?? 16.7);
    hz.smoke.setLevel(Math.max(0, (hz.smokeLevel - 0.2) / 0.8));
  }

  drawFire(hz) {
    if (hz.look === 'steam') { this.drawSteam(hz); return; }
    if (!hz.view) {
      // Restore the original stone-rimmed firepit from props.png, including the
      // matching ember-lit artwork. Legacy look:'cart' mustn't cover this trap.
      // (the colossus's breath, `look: 'breath'`: no grate, a smooth scorched patch of floor
      // that glows as the ash fire gathers; drawn big and soft so it never pixelates)
      // (the mill's crushers too: a narrow strip where the stone grinds, which the round
      // grate stretched to fit only pixelated)
      const breath = hz.look === 'breath' || hz.look === 'crusher';
      if (breath) this.canvasTex('scorch', 512, 256, (c, w, h) => {
        c.imageSmoothingEnabled = true;
        c.save(); c.scale(1, h / w);
        const g = c.createRadialGradient(w / 2, w / 2, 8, w / 2, w / 2, w / 2);
        g.addColorStop(0, 'rgba(20,10,8,0.85)'); g.addColorStop(0.6, 'rgba(26,14,12,0.6)'); g.addColorStop(1, 'rgba(26,14,12,0)');
        c.fillStyle = g; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); c.restore();
        c.strokeStyle = 'rgba(255,120,40,0.16)'; c.lineWidth = 6;
        for (let i = 0; i < 9; i++) { const a = i * 0.7; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 30, h / 2 + Math.sin(a) * 14); c.lineTo(w / 2 + Math.cos(a) * (120 + i * 9), h / 2 + Math.sin(a) * (52 + i * 4)); c.stroke(); }
      });
      hz.view = this.scene.add.image(hz.x, hz.z, breath ? 'scorch' : 'grate')
        .setDisplaySize(hz.w, hz.d * 0.75).setDepth(DEPTH.floor + 4);
      hz.hot = breath
        ? this.scene.add.image(hz.x, hz.z, 'scorch').setDisplaySize(hz.w, hz.d * 0.75).setTint(0xff7a30).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 4.05).setAlpha(0)
        : this.painted.has('grate-hot')
        ? this.scene.add.image(hz.x, hz.z, 'grate-hot').setDisplaySize(hz.w, hz.d * 0.75).setDepth(DEPTH.floor + 4.05).setAlpha(0)
        : this.scene.add.ellipse(hz.x, hz.z, hz.w * 0.82, hz.d * 0.52, 0xc4420e, 1).setDepth(DEPTH.floor + 4.05).setAlpha(0);
      hz.glow = this.scene.add.image(hz.x, hz.z, 'glow').setDisplaySize(hz.w * 1.6, hz.d * 1.4).setTint(0xff6020)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 4.1);
      hz.flames = Array.from({ length: 7 }, () => this.scene.add.image(hz.x, hz.z, 'flame').setOrigin(0.5, 1)
        .setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
      // the painted blaze (FX.firepit), when its strip is in: three roaring columns, each
      // drawn twice (solid, then a brighter additive pass so it glows)
      if (FX.firepit) {
        hz.blaze = [0, 1, 2].map(() => [0, 1].map((glow) => this.scene.add.image(hz.x, hz.z, FX.firepit.key, 'f0').setOrigin(0.5, 0.97)
          .setBlendMode(glow ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setVisible(false)));
      }
    }
    hz.view.setVisible(true);
    const phase = this.stage.firePhase(hz);
    const t = hz.t % 210;
    this.fireSmoke?.(hz, phase, t);
    // warning: the opening glows hotter and embers rise before the eruption
    const warm = phase === 'warn' ? (t - 110) / 50 : phase === 'burst' ? 1 : 0.15;
    hz.hot?.setVisible(true).setAlpha(Math.max(0, Math.min(1, warm)));
    hz.glow.setVisible(true).setAlpha(0.25 + 0.6 * warm + (phase === 'warn' ? Math.sin(t * 0.6) * 0.15 : 0));
    if (phase === 'warn' && t % 3 === 0) {
      this.scene.gore.spawn({ x: hz.x + rand(-hz.w / 2, hz.w / 2), z: hz.z + rand(-hz.d / 3, hz.d / 3), h: 2, vx: rand(-10, 10), vz: 0, vh: rand(60, 140), tint: 0xffa040, scale: rand(0.3, 0.6), decal: false, life: 30 });
    }
    hz.blaze?.forEach((pair, i) => {
      const on = phase === 'burst';
      for (const fl of pair) fl.setVisible(on);
      if (!on) return;
      const F = FX.firepit;
      const age = t - 160;             // 0..50 through the eruption
      // slams up in a few frames, roars, then gutters out
      const rise = Math.min(1, age / 5);
      const fall = Math.max(0, 1 - Math.max(0, age - 38) / 12);
      // (sized to the grate: the middle column fills its opening, the two beside it are
      // smaller and stand well inside the rim, so nothing spills over the stonework)
      const fit = Math.min(1, (hz.w * 0.46) / (F.fw * 0.5));
      const size = fit * (0.5 + 0.5 * rise) * (0.35 + 0.65 * fall) * (i === 1 ? 1 : 0.62);
      const frame = `f${(Math.floor((hz.t * F.fps) / 60) + i * 3) % F.count}`;
      const fx = hz.x + (i - 1) * hz.w * 0.19;
      const fz = hz.z + (i === 1 ? hz.d * 0.04 : -hz.d * 0.06); // (the side ones a little behind)
      const flick = 1 + Math.sin(hz.t * 0.9 + i * 2.1) * 0.04;
      pair.forEach((fl, glow) => fl.setFrame(frame).setPosition(fx, fz).setScale(0.5 * size * (i === 2 ? -1 : 1), 0.5 * size * flick)
        .setDepth(fz + 0.5 + glow * 0.01).setAlpha(glow ? 0.45 : 1));
    });
    hz.flames.forEach((fl, i) => {
      const on = phase === 'burst' && !hz.blaze;
      fl.setVisible(on);
      if (!on) return;
      const u = (i + 0.5) / hz.flames.length;
      const fx = hz.x - hz.w / 2 + u * hz.w;
      const fz = hz.z + Math.sin(i * 2.3) * hz.d * 0.25;
      const life = (t - 160) / 50;
      const hgt = (1 - life * 0.6) * (60 + Math.sin(t * 0.7 + i * 1.3) * 16);
      fl.setPosition(fx, fz).setDisplaySize(26 + Math.sin(t * 0.9 + i) * 6, hgt).setDepth(fz + 0.5).setAlpha(0.95);
    });
  }

  // A steam vent (Hollow Mountain, `look: 'steam'` on a fire hazard): the same grate and the
  // same timing as a fire grate, but cold-lit. Warning: wisps curl up out of the grate and it
  // hisses; the burst is a white jet that scalds (knocks down, never sets anyone alight).
  drawSteam(hz) {
    const s = this.scene;
    if (!hz.view) {
      hz.view = s.add.image(hz.x, hz.z, 'grate').setDisplaySize(hz.w, hz.d * 0.75).setDepth(DEPTH.floor + 4).setTint(0x9aa6b0);
      hz.glow = s.add.image(hz.x, hz.z, 'glow').setDisplaySize(hz.w * 1.5, hz.d * 1.3).setTint(0xcfe4f0)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 4.1);
      // (the painted smoke puff, pale: steam that billows and curls, not round glowing dots: Nick's
      // old-art sweep, 2026-12-13; the soft glow only where that painting isn't in)
      const puff = s.textures.exists('fx-smoke') ? 'fx-smoke' : 'glow';
      hz.puffs = Array.from({ length: 14 }, (_, i) => ({ img: s.add.image(hz.x, hz.z, puff).setTint(puff === 'glow' ? 0xe8f0f4 : 0xdfe7ec).setVisible(false).setAngle((i * 67) % 360).setFlipX(i % 2 === 1), seed: i * 1.7, painted: puff !== 'glow' }));
    }
    // (the burst steam main: no grate; nothing at all till the pipe is split)
    if (hz.pipe) {
      const on = this.stage.beamLive(hz);
      hz.view.setVisible(false); hz.glow.setVisible(on);
      if (!on) { hz.puffs.forEach((p) => p.img.setVisible(false)); hz.jet?.hide(); return; }
    } else hz.view.setVisible(true);
    const phase = this.stage.firePhase(hz);
    const t = hz.t % 210;
    const warm = phase === 'warn' ? (t - 110) / 50 : phase === 'burst' ? 1 : 0.05;
    hz.glow.setVisible(true).setAlpha(0.12 + 0.35 * warm);
    // the painted jet (view/SteamJet.js): a hiss of steam at the grate through the warning, then
    // the jet shoots up and roars, and dies back when the vent shuts
    if (hz.jet === undefined) {
      hz.jet = hz.pipe
        ? steamJet(s, hz.x, hz.z - hz.d / 2 - 30, { height: 210, depth: hz.z - hz.d / 2 + 1, seed: 3, copies: 3, spread: hz.w * 0.2 })
        : steamJet(s, hz.x, hz.z + 2, { height: 230 + hz.w * 0.4, depth: hz.z + 0.5, seed: Math.round(hz.x) % 97 + 1 });
    }
    if (hz.jet) {
      hz.puffs.forEach((p) => p.img.setVisible(false));
      if (phase === 'burst') {
        const age = t - 160;
        const shut = Math.max(0, Math.min(1, (age - 36) / 14));
        hz.jet.set(1 - shut * 0.85, Math.min(1, 0.15 + age / 7));
        if (shut >= 1) hz.jet.hide();
      } else if (phase === 'warn' && !hz.pipe) hz.jet.set(0.06 + 0.12 * warm, 1);
      else hz.jet.hide();
      return;
    }
    hz.puffs.forEach((p, i) => {
      const jet = phase === 'burst';
      const wisp = phase === 'warn' && i < 5;
      if (!jet && !wisp) { p.img.setVisible(false); return; }
      const age = jet ? (t - 160) : (t - 110);
      const u = ((age * (jet ? 2.2 : 0.8) + p.seed * 37) % 100) / 100; // 0 at the grate, 1 at the top
      const hgt = jet ? 4 + u * 200 * Math.min(1, age / 6) : 4 + u * 60;
      const fall = jet ? Math.max(0, 1 - Math.max(0, age - 38) / 12) : 1;
      const size = (jet ? 34 + u * 90 : 18 + u * 30);
      if (hz.pipe) {
        // out of the split in the pipe at the back, rolling forward and down across the lane
        const x = hz.x + Math.sin(p.seed * 5.3) * hz.w * 0.12 * (1 + u * 3);
        const z = hz.z - hz.d / 2 + u * hz.d * (jet ? 1.4 : 0.5);
        const k = p.painted ? 1.5 : 1;
        p.img.setVisible(true).setPosition(x, z - 55 + u * 30).setDisplaySize(size * 1.3 * k, size * 0.8 * k)
          .setAngle(p.seed * 40 + u * 50).setAlpha((jet ? 0.6 : 0.3) * (1 - u * 0.8) * fall * (p.painted ? 1.2 : 1)).setDepth(z + 0.5);
        return;
      }
      const x = hz.x + Math.sin(p.seed * 3 + u * 4) * hz.w * (jet ? 0.12 + u * 0.25 : 0.2);
      const k = p.painted ? 1.5 : 1;
      p.img.setVisible(true).setPosition(x, hz.z - hgt).setDisplaySize(size * k, size * 0.8 * k)
        .setAngle(p.seed * 40 + u * 50).setAlpha((jet ? 0.55 : 0.3) * (1 - u) * fall * (p.painted ? 1.2 : 1)).setDepth(hz.z + 0.5);
    });
  }

  // Where a falling thing hangs before it drops (Nick, 2026-11-28: rocks and beams seemed to
  // appear out of thin air mid-screen): just above the top edge of the view, peeking in by
  // `peek` px while it shakes loose, so it falls the full height of the screen.
  skyY(gy, peek) {
    const top = this.scene.cameras?.main?.worldView?.y ?? gy - 400;
    return Math.min(gy - 120, top + peek);
  }

  // A burning beam about to fall (Stage 'beam'): while it creaks, its shadow grows on the
  // ground under it, embers fall, and a ring marks how far it reaches; then it crashes
  // and lies there burning for a moment. Readable well before it lands.
  drawBeam(hz) {
    const g = hz.g = hz.g ?? this.scene.add.graphics();
    g.clear().setVisible(true);
    const live = this.stage.beamLive(hz);
    const y = Math.max(0, this.stage.terrain?.groundAt(hz.x, hz.z) ?? 0);
    const gy = hz.z - y;
    g.setDepth(hz.z - 1);
    hz.log?.setVisible(false); hz.logGlow?.setVisible(false); hz.slab?.setVisible(false); hz.heap?.setVisible(false);
    if (hz.look === 'rock') hideRockfallFx(hz);
    if (!live) return;
    const { phase, warnT, since } = this.stage.beamPhase(hz);
    if (hz.look === 'rock') { this.drawRockfall(g, hz, gy, y, phase, warnT, since); return; }
    const log = this.beamLog(hz);
    if (phase === 'warn') {
      // where it will land: a shadow growing and darkening, and a pulsing ring round its reach
      g.fillStyle(0x000000, 0.2 + 0.45 * warnT).fillEllipse(hz.x, gy, hz.w * (0.6 + 0.6 * warnT), hz.d * 0.5 * (0.6 + 0.6 * warnT));
      g.lineStyle(3, 0xff5a20, 0.4 + 0.5 * warnT * (0.75 + 0.25 * Math.sin(hz.t * 0.5))).strokeEllipse(hz.x, gy, hz.w * 1.2, hz.d * 0.6);
      // the burning beam overhead, shaking loose; in the last fifth of the warning it drops,
      // landing on the frame it strikes (Stage.updateBeam)
      const shake = Math.sin(hz.t * 1.3) * 3 * Math.min(warnT, 0.8);
      const hang = this.skyY(gy, 8) + Math.min(warnT, 0.7) * 14;
      const f = Math.max(0, (warnT - 0.7) / 0.3);
      const by = hang + (gy - 12 - hang) * f * f;
      if (log) {
        log.setPosition(hz.x + shake * (1 - f), by).setRotation(Math.sin(hz.t * 0.21) * 0.08 * (1 - f)).setAlpha(1).setVisible(true);
        hz.logGlow.setPosition(hz.x, by).setAlpha(0.75 + Math.sin(hz.t * 0.7) * 0.2).setVisible(true);
      } else {
        g.fillStyle(0x2a1a10, 1).fillRect(hz.x - hz.w / 2 + shake, by, hz.w, 14);
        g.fillStyle(0xff7a2a, 0.9).fillRect(hz.x - hz.w / 2 + 6 + shake, by + 4, hz.w - 12, 3);
      }
      if (hz.t % 4 === 0 && f === 0) {
        this.scene.gore.spawn({ x: hz.x + rand(-hz.w / 2, hz.w / 2), z: hz.z, h: gy - by + y + 10, vx: rand(-10, 10), vz: 0, vh: -rand(10, 60), tint: 0xffa040, scale: rand(0.25, 0.5), decal: false, life: 50 });
      }
    } else if (since < 70) {
      // down: it lies across the ground, burning out
      const a = 1 - since / 70;
      if (log) {
        log.setPosition(hz.x, gy - 12).setRotation(0.04).setAlpha(a).setVisible(true);
        hz.logGlow.setPosition(hz.x, gy - 12).setAlpha(0.5 * a).setVisible(true);
      } else {
        g.fillStyle(0x2a1a10, a).fillRect(hz.x - hz.w / 2 - 8, gy - 10, hz.w + 16, 12);
        g.fillStyle(0xff7a2a, a * 0.9).fillRect(hz.x - hz.w / 2, gy - 7, hz.w, 3);
      }
    }
  }

  // The falling beam, painted: one charred, iron-strapped log cut from the burnt-out half of
  // the village's wreckage (prop_wreckage.png), with a fire glow round it. Null if unpainted.
  beamLog(hz) {
    if (hz.log) return hz.log;
    const T = this.scene.textures;
    if (!T.exists('prop-wreckage-broken')) return null;
    const tex = T.get('prop-wreckage-broken');
    const src = tex.getSourceImage();
    if (src.width < 400) return null;
    const k = src.width / 887; // (the crop measured on the 887 px half)
    texPiece(tex, 'beamlog', 116 * k, 432 * k, 355 * k, 140 * k);
    hz.log = this.scene.add.image(hz.x, hz.z, 'prop-wreckage-broken', 'beamlog').setOrigin(0.5, 0.6).setDepth(hz.z + 0.5);
    hz.log.setScale((hz.w * 1.5) / hz.log.frame.width);
    hz.logGlow = this.scene.add.image(hz.x, hz.z, 'glow').setDisplaySize(hz.w * 2.2, hz.w * 1.2).setTint(0xff6020)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(hz.z + 0.4);
    return hz.log;
  }

  // The mine's version of a falling beam (look 'rock'): grit trickling from a crack in the
  // roof and a shadow spreading under it, then a slab of rock that shatters where it lands.
  drawRockfall(g, hz, gy, y, phase, warnT, since) {
    if (this.paintedRockfall(g, hz, gy, y, phase, warnT, since)) return;
    if (phase === 'warn') {
      this.rockfallWarning(g, hz, gy, warnT);
      // the slab working loose overhead
      const f = Math.max(0, (warnT - 0.7) / 0.3);
      const shake = Math.sin(hz.t * 1.7) * 3 * Math.min(warnT, 0.7) * (1 - f);
      const hang = this.skyY(gy, -6) + Math.min(warnT, 0.7) * 14;
      const by = hang + (gy - 30 - hang) * f * f;
      g.fillStyle(0x2a2a30, 1).fillTriangle(hz.x - hz.w / 2 + shake, by, hz.x + hz.w / 2 + shake, by - 6, hz.x + shake + 8, by + 34);
      g.fillStyle(0x4a4650, 1).fillTriangle(hz.x - hz.w / 2 + shake, by, hz.x + shake, by - 4, hz.x + shake - 6, by + 18);
      if (hz.t % 3 === 0 && f === 0) {
        this.scene.gore.spawn({ x: hz.x + rand(-hz.w / 3, hz.w / 3), z: hz.z, h: y + gy - this.skyY(gy, 0), vx: rand(-6, 6), vz: 0, vh: -rand(20, 80), tint: 0x8a8070, texture: 'px', scale: rand(0.5, 1), decal: false, life: 50 });
      }
    } else if (since < 80) {
      // down: broken rock in a heap, the dust settling
      const a = 1 - since / 80;
      g.fillStyle(0x2a2a30, a);
      for (let i = 0; i < 5; i++) {
        const rx = hz.x - hz.w / 2 + (i + 0.5) * (hz.w / 5);
        const rh = 10 + ((i * 7) % 4) * 5;
        g.fillTriangle(rx - 16, gy, rx + 16, gy, rx + (i % 2 ? 4 : -4), gy - rh);
      }
      g.fillStyle(0x8a8070, a * 0.25).fillEllipse(hz.x, gy - 14, hz.w * 1.4, 40);
    }
  }

  // Where the rock will land (level 3 polish, 2026-11-27: a white ring read as a hole in the
  // floor): a soft shadow that darkens and spreads to the rock's full reach, a ring of grit
  // and dust on the floor round it, and a thin stream of grit pouring down from the crack.
  rockfallWarning(g, hz, gy, warnT, y = 0, f = 0) {
    const sx = hz.w * 1.2, sz = hz.d * 0.6;
    for (let i = 0; i < 3; i++) {
      const k = 1 - i * 0.18;
      g.fillStyle(0x000000, (0.12 + 0.28 * warnT) * (0.6 + i * 0.25)).fillEllipse(hz.x, gy, sx * k * (0.7 + 0.3 * warnT), sz * k * (0.7 + 0.3 * warnT));
    }
    // (painted: grit pouring from the roof and gravel gathering on the floor, view/RockfallFX.js)
    if (rockfallWarnFx(this.scene, hz, gy, y, this.skyY(gy, 0), warnT, f)) return true;
    g.fillStyle(0x8a7a66, 0.18 + 0.3 * warnT);
    for (let i = 0; i < 14; i++) {
      const a = i * 0.45 + (hz.x % 7);
      g.fillCircle(hz.x + Math.cos(a) * sx * 0.5 * (0.85 + 0.15 * Math.sin(i * 3.1)), gy + Math.sin(a) * sz * 0.5, 1.5 + (i % 3));
    }
    const sway = Math.sin(hz.t * 0.3) * 2;
    const top = this.skyY(gy, 0);
    g.fillStyle(0x9a8a74, 0.12 + 0.3 * warnT).fillRect(hz.x - 2 + sway, top, 3 + warnT * 3, gy - top);
    return false;
  }

  // The falling rock, painted (assets/env/mine/rockfall.png, on magenta: the slab of roof
  // working loose, then the same rock smashed into a heap): the slab shakes overhead while
  // its shadow grows, drops in the warning's last fifth, and lies broken while the dust
  // settles. False (the code drawing) until the picture exists.
  paintedRockfall(g, hz, gy, y, phase, warnT, since) {
    if (!cutPieces(this.scene, 'rockfall-src', ['rockfall-slab', 'rockfall-heap'])) return false;
    const s = this.scene;
    hz.slab ??= s.add.image(0, 0, 'rockfall-slab').setOrigin(0.5, 1);
    hz.heap ??= s.add.image(0, 0, 'rockfall-heap').setOrigin(0.5, 1);
    // (the mine's slab has blue ore in it: everywhere else plain grey stone comes down)
    if (!hz.dulled && this.scene.stageData?.theme !== 'mine') {
      hz.dulled = true;
      for (const im of [hz.slab, hz.heap]) { const m = im.preFX?.addColorMatrix(); if (m) m.saturate(-0.9); else im.setTint(0x9a9088); }
    }
    const fit = (img, w) => img.setScale(w / img.frame.width);
    if (phase === 'warn') {
      hz.crashed = false;
      const f = Math.max(0, (warnT - 0.7) / 0.3);
      const painted = this.rockfallWarning(g, hz, gy, warnT, y, f);
      const shake = Math.sin(hz.t * 1.7) * 3 * Math.min(warnT, 0.7) * (1 - f);
      const hang = this.skyY(gy, 18) + Math.min(warnT, 0.7) * 14; // (its foot just showing under the top edge)
      fit(hz.slab, hz.w * 1.1).setPosition(hz.x + shake, hang + (gy - hang) * f * f).setDepth(hz.z + 1).setVisible(true);
      if (!painted && hz.t % 3 === 0 && f === 0) {
        s.gore.spawn({ x: hz.x + rand(-hz.w / 3, hz.w / 3), z: hz.z, h: y + gy - this.skyY(gy, 0), vx: rand(-6, 6), vz: 0, vh: -rand(20, 80), tint: 0x8a8070, texture: 'px', scale: rand(0.5, 1), decal: false, life: 50 });
      }
    } else if (since < 80) {
      const a = 1 - since / 80;
      fit(hz.heap, hz.w * 1.3).setPosition(hz.x, gy + 6).setDepth(hz.z - 0.5).setAlpha(Math.min(1, a * 2)).setVisible(true);
      // (painted: the dust-and-stone burst and flying chips; else the old grey puff)
      if (!rockfallDownFx(s, hz, gy, since, a)) g.fillStyle(0x8a8070, a * 0.25).fillEllipse(hz.x, gy - 14, hz.w * 1.4, 40);
    }
    return true;
  }

  // The catapults' stones (Stage 'bombard'): where each will land, a shadow spreading on the
  // ground and a red ring round its reach, then the stone itself, burning, dropping out of
  // the sky onto the middle of it.
  drawBombard(hz) {
    const g = hz.g = hz.g ?? this.scene.add.graphics();
    g.clear();
    const shells = hz.shells ?? [];
    g.setVisible(shells.length > 0);
    if (shells.length) g.setDepth(Math.min(...shells.map((q) => q.z)) - 1); // (over a ledge's top, under the men on it)
    if (!hz.stones) hz.stones = this.scene.add.graphics();
    const st = hz.stones.clear();
    hz.fire?.clear();
    for (const q of hz.stoneImgs ?? []) q.used = false;
    for (const q of hz.markImgs ?? []) q.used = false;
    for (const q of hz.catImgs ?? []) q.used = false;
    for (const q of hz.catShadows ?? []) q.used = false;
    for (const s of shells) {
      s.gy ??= this.stage.terrain ? Math.max(0, this.stage.terrain.groundAt(s.x, s.z)) : 0;
      const k = Math.max(0, Math.min(1, (hz.t - s.from) / Math.max(1, s.land - s.from)));
      const gy = s.z - s.gy;
      const R = hz.radius ?? 64;
      // (a stone that can hurt nobody, out over the Ascent's gorge, warns nobody: its ring and its
      // shadow lay across the sky. The stone and its crash stay)
      const warns = !hz.visualOnly;
      // Enemy catapult targets flash for 30 fixed ticks (half a second).
      const stone = hz.look !== 'arrows' && !hz.friendly;
      // (a catapult stone's shadow is a feathered pool, drawn with its mark: the hard-edged
      // ellipse under its ring of fire looked cheap, Nick 2027-01-01)
      const softStone = stone && !!this.scene.textures?.exists('catapult-mark') && !!this.scene.textures?.exists('soft-shadow');
      if (warns && !softStone) g.fillStyle(0x000000, 0.15 + 0.5 * k).fillEllipse(s.x, gy, R * (0.5 + 1.1 * k), R * 0.38 * (0.5 + 1.1 * k));
      if (!warns) { /* (no mark) */ }
      else if (stone && this.drawCatapultMark(hz, s, gy, R, k)) { /* (its own painted mark) */ }
      else if ((!stone || hz.t - s.from < CATAPULT_MARK.flash) && !this.drawLandingMark(hz, s, gy, R, k)) g.lineStyle(2, hz.friendly ? 0xd8e8ff : 0xff5a3a, 0.25 + 0.55 * k).strokeEllipse(s.x, gy, R * 2, R * 0.75);
      if (hz.look === 'arrows') { const L = s.src ? 0 : ARROWS.loose; if (k >= L) this.drawArrows(st, s, gy, (k - L) / (1 - L), hz); continue; }
      if (k < (hz.destructive ? .38 : .45)) continue;
      if (hz.friendly) {
        // (your own people's: plain sling stones, thrown from behind you, a flat arc)
        const f = (k - 0.45) / 0.55;
        const sx = s.x - 260 * (1 - f); const sy = gy - 260 * (1 - f) * f * 4 * 0.5 - 10;
        st.setDepth(s.z + 1);
        for (let i = 0; i < 3; i++) st.fillStyle(0x6a6a72, 1).fillCircle(sx + (i - 1) * 16, sy + (i % 2) * 8, 6);
        continue;
      }
      // the stone: the last half of its flight, falling steeply onto the mark
      const f = hz.destructive?(k-.38)/.62:(k-.45)/.55;
      const side = s.flightSide ??= this.siege.sideOf(hz, s.x); // (it comes in from the catapult's side)
      const path=hz.destructive?siegeFlight(s.x,gy,f,side):stoneDrop(s.x,gy,f,side); // (a straight line onto the mark: no bend at the bottom)
      const sx = path.x,sy=path.y;
      st.setDepth(s.z + 1);
      if (this.drawStone(hz, s, sx, sy, f, side)) continue;
      // (a pitch-soaked stone, burning: it reads against the sky and the Keep alike)
      for (let k2 = 1; k2 <= 4; k2++) st.fillStyle(k2 < 3 ? 0xff7a30 : 0x6a6460, 0.35 - k2 * 0.06).fillCircle(sx - 26 * k2 * (1 - f * 0.6), sy - 60 * k2 * (1 - f * 0.6), 11 - k2);
      st.fillStyle(0xffb050, 1).fillCircle(sx, sy, 17);
      st.fillStyle(0x2a2420, 1).fillCircle(sx + 2, sy + 2, 13);
      st.fillStyle(0xff8a30, 1).fillCircle(sx - 5, sy - 5, 5);
    }
    for (const im of hz.stoneImgs ?? []) if (!im.used) im.setVisible(false);
    for (const im of hz.markImgs ?? []) if (!im.used) im.setVisible(false);
    for (const im of hz.catImgs ?? []) if (!im.used) im.setVisible(false);
    for (const im of hz.catShadows ?? []) if (!im.used) im.setVisible(false);
    hz.fire?.setVisible(shells.length > 0);
  }

  // Where a volley or a stone will land (Nick, 2026-11-10: the drawn red ring looked cheap
  // next to the painting): the painted marker (assets/fx/volley-mark.png) laid flat on the
  // ground, fading in and tightening onto the spot as the warning runs out, throbbing in the
  // last third. Your own people's stones get it cooled to pale blue. False when the painting
  // isn't in (the drawn ring stands in).
  drawLandingMark(hz, s, gy, R, k) {
    if (!this.scene.textures.exists('volley-mark')) return false;
    hz.markImgs ??= [];
    const i = hz.shells.indexOf(s);
    const im = hz.markImgs[i] ??= this.scene.add.image(0, 0, 'volley-mark');
    im.used = true;
    const late = Math.max(0, (k - 0.66) / 0.34);
    const throb = 1 + 0.06 * late * Math.sin(hz.t * 0.9);
    const size = R * 2 * VOLLEY_MARK.reach * (1.25 - 0.25 * k) * throb;
    im.setPosition(s.x, gy).setDisplaySize(size, size * VOLLEY_MARK.flat)
      .setAlpha(Math.min(1, 0.3 + 0.9 * k)).setDepth(s.z - 0.5).setVisible(true);
    if (hz.friendly) im.setTint(0xb8d0ff); else im.clearTint();
    return true;
  }

  // Where a catapult stone will land: its own painted mark (assets/fx/catapult-mark.png), a thin
  // ring of fire over exactly the ground the stone hurts, not the arrows' rune circle. It
  // slams in bright as the stone is loosed, settles back while it's in the air, then burns
  // up hot and throbs as the stone comes down, closing in a little onto the spot. False
  // when the painting isn't in (the arrows' mark stands in).
  drawCatapultMark(hz, s, gy, R, k) {
    if (!this.scene.textures.exists('catapult-mark')) return false;
    hz.catImgs ??= [];
    const i = hz.shells.indexOf(s);
    const im = hz.catImgs[i] ??= this.scene.add.image(0, 0, 'catapult-mark').setBlendMode(Phaser.BlendModes.ADD); // (a ring of fire: it glows on the ground, it doesn't paint over it)
    im.used = true;
    const since = hz.t - s.from;
    const flash = Math.max(0, 1 - since / CATAPULT_MARK.flash);
    const late = Math.max(0, (k - 0.6) / 0.4);
    const throb = 1 + 0.05 * late * Math.sin(hz.t * 1.1);
    const D = hz.depth ?? 46; // (Stage.js BOMBARD.depth: how far up and down the lane it hurts)
    const size = R * 2 * CATAPULT_MARK.reach * (1.06 - 0.06 * k) * throb;
    const a = Math.min(1, CATAPULT_MARK.rest + flash * 0.5 + late * 0.55 + 0.08 * late * Math.sin(hz.t * 1.1));
    im.setPosition(s.x, gy).setDisplaySize(size, D * 2 * CATAPULT_MARK.reach * (1.06 - 0.06 * k) * throb)
      .setAlpha(a).setDepth(s.z - 0.5).setVisible(true);
    if (this.scene.textures.exists('soft-shadow')) {
      // the falling stone's shadow: a soft pool growing and darkening inside the ring
      hz.catShadows ??= [];
      const sh = hz.catShadows[i] ??= this.scene.add.image(0, 0, 'soft-shadow');
      const w = R * (0.5 + 1.2 * k);
      sh.setPosition(s.x, gy).setDisplaySize(w, w * (D / R) * 0.9).setAlpha(0.15 + 0.5 * k).setDepth(s.z - 0.6).setVisible(true);
      sh.used = true;
    }
    return true;
  }

  // A catapult's stone in the air: the painted stone out of the catapult's sling (cut from
  // prop_catapult.png, view/SiegeAnim.js), pitch-soaked and burning, tumbling as it falls,
  // a tail of fire and smoke streaming up behind it, embers shed on the way. False when the
  // painted catapult isn't in (the drawn stone stands in).
  drawStone(hz, s, sx, sy, f, side) {
    const key = this.siege.stoneKey();
    if (!key) return false;
    hz.stoneImgs ??= [];
    const i = hz.shells.indexOf(s);
    const im = hz.stoneImgs[i] ??= this.scene.add.image(0, 0, key);
    im.used = true;
    const R = SIEGE_STONE.radius;
    im.setTexture(key).setDisplaySize(R * 2, R * 2).setPosition(sx, sy).setRotation((hz.destructive?f*3.8*side:f*9)+i).setDepth(s.z + 1.2).setVisible(true)
      .setTint(0xffffff, 0xffffff, 0xffb070, 0xff9050); // (lit from below by its own fire)
    // the fire: a glow round it, a tail of flame streaming back up its path, smoke above
    const g = hz.fire ??= this.scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    g.setDepth(s.z + 1.1).setVisible(true);
    const t = this.scene.time.now / 60;
    // back along its path (up, and toward the catapult)
    const flight=hz.destructive?siegeFlight(s.x,0,f,side):stoneDrop(s.x,0,f,side);
    const vx=flight.vx,vy=flight.vy,m=Math.hypot(vx,vy);
    const back = (n) => ({ x: sx - (vx / m) * n * 11, y: sy - (vy / m) * n * 11 });
    for (let n = 9; n >= 1; n--) {
      const p = back(n);
      const flick = Math.sin(t + n * 1.7 + i) * 4;
      const a = 0.5 * (1 - n / 10);
      g.fillStyle(n < 4 ? 0xffc060 : n < 7 ? 0xff7a28 : 0xc03a10, a).fillCircle(p.x + flick, p.y, R * (1.05 - n * 0.07));
    }
    g.fillStyle(0xffa040, 0.35).fillCircle(sx, sy, R * 1.6);
    g.fillStyle(0xfff0c0, 0.25).fillCircle(sx - R * 0.2, sy + R * 0.3, R * 0.8);
    // smoke behind the fire (normal blend: on the stones' own graphics)
    const sm = hz.stones;
    for (let n = 10; n <= 16; n++) {
      const p = back(n);
      sm.fillStyle(0x2a2624, 0.16 * (1 - (n - 10) / 7)).fillCircle(p.x + Math.sin(t * 0.7 + n) * 6, p.y, R * (0.5 + (n - 10) * 0.12));
    }
    if (Math.random() < 0.35) this.scene.gore.spawn({ x: sx + rand(-8, 8), z: s.z, h: s.z - sy, vx: rand(-60, 60), vz: 0, vh: rand(20, 120), tint: Math.random() < 0.5 ? 0xffb050 : 0xff6a20, texture: 'px', scale: rand(0.5, 1), decal: false, life: rand(14, 26) });
    return true;
  }

  // An arrow volley (bombard `look: 'arrows'`): each arrow is loosed from the archers' post
  // (or, while the post is still far ahead, from high off the screen on its side) and flies
  // a real arc onto its spot round the mark, turning nose-down as it falls, its shaft
  // fluttering a little, a faint streak behind it; not all loosed at once. f: 0..1 from the
  // loosing to the landing. (Each arrow's spot and arc come from the mark: steady.)
  drawArrows(g, s, gy, f, hz) {
    const R = hz.radius ?? 64;
    for (let i = 0; i < (hz.perVolley ?? ARROWS.perVolley); i++) {
      const A = this.arrowPath(s, gy, i, R, hz);
      const ff = Math.max(0, Math.min(1, (f - A.lag) / (1 - A.lag)));
      if (ff <= 0) continue;
      const p = A.at(ff);
      const img = this.arrowImg(this.flyPool ??= [], this.flyUsed++);
      img.setPosition(p.x, p.y).setRotation(p.angle + Math.sin(ff * 17 + i * 1.7) * 0.07 * (1 - ff)).setScale(A.scale)
        .setDepth(ff < 0.85 ? DEPTH.popups - 10 : A.z + 1).setAlpha(Math.min(1, ff * 6)).setVisible(true);
      // the streak it leaves in the air (fades as it comes down)
      const back = 16 + 46 * (1 - ff);
      const ux = Math.cos(p.angle); const uy = Math.sin(p.angle);
      const tx = p.x - ux * ARROWS.len * A.scale * 1.1; const ty = p.y - uy * ARROWS.len * A.scale * 1.1;
      g.lineStyle(2, 0xf0e6d0, 0.16 * (1 - ff * 0.6)).lineBetween(tx, ty, tx - ux * back, ty - uy * back);
      g.lineStyle(1, 0xffffff, 0.1).lineBetween(tx, ty, tx - ux * back * 0.5, ty - uy * back * 0.5);
    }
    g.setDepth(DEPTH.popups - 11);
  }

  // One arrow of a volley: where it lands round the mark, where it's loosed from, its arc.
  arrowPath(s, gy, i, R, hz) {
    const n = hz.perVolley ?? ARROWS.perVolley;
    const a = (i * 2.399 + s.x * 0.013) % (Math.PI * 2); // (golden-angle scatter)
    const r = R * 0.85 * Math.sqrt((i + 0.5) / n);
    const tx = s.x + Math.cos(a) * r; const ty = gy + Math.sin(a) * r * 0.36;
    // loosed from the nearest post still standing, else from high on the archers' side
    let post = null;
    for (const pr of this.stage.props) {
      if (pr.kind !== 'archers' || pr.broken || (hz.silence && pr.tag !== hz.silence)) continue;
      if (!post || Math.abs(pr.x - tx) < Math.abs(post.x - tx)) post = pr;
    }
    const near = post && Math.abs(post.x - tx) < ARROWS.seen; // (a post off the screen: they drop in from high over its side instead, so the flight is seen)
    const side = post ? Math.sign(post.x - tx) || 1 : 1;
    // (a ground bowman's high shot: from his own bow, up steeply over the fight and down)
    const sx = s.src ? s.src.x + (i - 1) * 4 : near ? post.x - side * 30 + (i - 3) * 8 : tx + side * (420 + (i % 3) * 50);
    const sy = s.src ? s.src.y - (i % 2) * 6 : near ? post.z - (post.y ?? 0) - 150 - (i % 2) * 14 : ty - 560 - (i % 4) * 30;
    const dx = tx - sx; const dy = ty - sy;
    // how high it climbs over the straight line (kept low enough that the arc stays on the
    // screen: you see it come all the way in, not just its last few frames)
    const H = s.src ? 260 + Math.abs(dx) * 0.12 + (i % 3) * 18 : Math.min(ARROWS.arc, 110 + Math.abs(dx) * 0.14) + (i % 3) * 26;
    const jit = ((i * 37) % 11 - 5) * 0.025; // (each lands a little crooked)
    return {
      lag: (i % 4) * (s.src ? 0.03 : 0.07), scale: ARROWS.scale * (0.9 + (i % 3) * 0.08), z: s.z + Math.sin(a) * r * 0.36, tx, ty, jit,
      at: (u) => ({
        x: sx + dx * u,
        y: sy + dy * u - H * 4 * u * (1 - u),
        angle: Math.atan2(dy - H * 4 * (1 - 2 * u), dx) + (u > 0.9 ? jit * (u - 0.9) * 10 : 0),
      }),
    };
  }

  // A pooled arrow image (the painted-in-code arrow, its head at the right).
  arrowImg(pool, k) {
    if (!pool[k]) pool[k] = this.scene.add.image(0, 0, 'arrow-fly').setOrigin(0.9, 0.5).setVisible(false);
    return pool[k];
  }

  // The arrows of a volley that just landed: stuck in the ground round the mark at the
  // angle they came down, head buried, quivering as they hit; they fade after a while.
  // The view's own: nothing in the game touches them.
  plantArrows(hz, s) {
    const y = s.y ?? 0;
    const gy = s.z - y;
    const now = this.scene.time.now;
    for (let i = 0; i < (hz.perVolley ?? ARROWS.perVolley); i++) {
      const A = this.arrowPath(s, gy, i, hz.radius ?? 64, hz);
      const end = A.at(1);
      const img = this.scene.add.image(A.tx, A.ty, 'arrow-fly').setOrigin(0.76, 0.5).setScale(A.scale)
        .setCrop(0, 0, ARROWS.texW * 0.76, ARROWS.texH).setDepth(A.z + 0.5);
      const ang = Phaser.Math.RadToDeg(end.angle);
      img.setAngle(ang + 9 * (i % 2 ? 1 : -1));
      this.scene.tweens.add({ targets: img, angle: ang, duration: 520, ease: 'Elastic.easeOut', easeParams: [1.6, 0.18] });
      // a puff of dirt where it bit
      this.scene.gore.spawn({ x: A.tx, z: A.z, h: y + 2, vx: rand(-40, 40), vz: 0, vh: rand(40, 90), tint: 0x6a5a48, texture: 'px', scale: rand(0.6, 1.1), decal: false, life: rand(14, 24) });
      (this.stuckArrows ??= []).push({ img, at: now });
    }
  }

  // An arrow volley feathering a man: one or two shafts stuck in him, head buried, nocks out
  // behind, at the slant they came down at. Each is held as a spot on his body (across it,
  // as a share of his width, on his facing side or his back; up it, as a share of his
  // height), so it rides along as he staggers, turns or is thrown down (drawPinnedArrows).
  // The view's own: nothing in the game touches them.
  pinArrows(f) {
    const n = PINNED.min + Math.floor(Math.random() * (PINNED.max - PINNED.min + 1));
    const now = this.scene.world.frame;
    for (let i = 0; i < n; i++) {
      const img = this.scene.add.image(0, 0, 'arrow-fly').setOrigin(0.7, 0.5).setScale(PINNED.scale)
        .setCrop(0, 0, ARROWS.texW * 0.7, ARROWS.texH);
      (this.pinned ??= []).push({
        f, img, at: now + i * 4,
        across: rand(-0.3, 0.3), up: rand(0.45, 0.85),
        // its slant in his facing (0 = level, pointing the way he faces; down-and-in: it fell on him),
        // and whether it went in from the front (so its fletching shows ahead of him) or the back
        tilt: rand(0.55, 1.15), front: Math.random() < 0.5,
      });
      img.setVisible(false);
    }
  }

  // The arrows stuck in men: follow each to his body, fade after a while, and are let go
  // when he leaves the field. Lying down (knocked flat, dead) his height runs along the
  // ground behind him (he goes over on his back), so the arrows lie along it too.
  drawPinnedArrows() {
    if (!this.pinned?.length) return;
    const now = this.scene.world.frame;
    const on = this.scene.world?.fighters;
    this.pinned = this.pinned.filter((a) => {
      const f = a.f;
      const left = PINNED.linger - (now - a.at);
      if (left <= 0 || (on && !on.includes(f))) { a.img.destroy(); return false; }
      if (now < a.at) return true; // (the second shaft bites a beat after the first)
      const { w, h } = f.stats.body;
      const face = f.facing || 1;
      const flat = f.state === 'dead' || (f.state === 'knockdown' && f.lyingSince != null);
      const side = a.front ? 1 : -1; // (the end you see sticks out the way it went in from)
      let x; let y; let ang;
      if (flat) {
        x = f.x - face * h * a.up * 0.85;
        y = f.z - f.h - 10 - w * 0.15 * (a.across + 0.3);
        ang = Math.PI / 2 + (a.tilt - 0.85) * 0.6 * side; // (head down into his chest, the shaft standing up out of him)
      } else {
        x = f.x + face * w * a.across;
        y = f.z - f.h - h * a.up;
        ang = a.tilt; // (pointing down and forward, in his facing)
      }
      // the image's head is at its right: an arrow that came in from the front points back into him
      const dir = face * side * -1;
      const rot = flat ? ang : dir > 0 ? ang : Math.PI - ang;
      a.img.setPosition(x, y).setRotation(rot).setFlipY(!flat && dir < 0)
        .setDepth(f.z + (a.front ? 0.3 : -0.3)).setAlpha(Math.min(1, left / PINNED.fade)).setVisible(true);
      return true;
    });
  }

  // stuck arrows fade out after a while (and are let go)
  drawStuckArrows() {
    this.drawPinnedArrows();
    for (const im of this.flyPool ?? []) im.setVisible(false); // (the volleys in the air redraw theirs each frame)
    this.flyUsed = 0;
    const now = this.scene.time.now;
    this.stuckArrows = (this.stuckArrows ?? []).filter((a) => {
      const left = ARROWS.linger - (now - a.at);
      if (left <= 0) { a.img.destroy(); return false; }
      a.img.setAlpha(Math.min(1, left / 700));
      return true;
    });
  }

  // The mine coming down behind you (Stage 'collapse'): a wall of falling rock at the front,
  // its face bristling with spikes of broken rock, boulders tumbling out of the roof, a fog of
  // dust, and nothing but black behind it. When it surges the spikes thrust out and glow hot
  // at the tips and the ground shakes harder; when it's at a hero's heels the edge of the
  // screen behind him pulses red.
  drawCollapse(hz, cam) {
    const g = hz.g = hz.g ?? this.scene.add.graphics();
    g.clear();
    const on = hz.front != null && hz.front > cam.x - 300;
    g.setVisible(on);
    this.drawCollapseWarning(hz, cam, on);
    this.collapseDread(hz, cam, on);
    if (!on) { for (const o of [...(hz.dust ?? []), ...(hz.rocks ?? [])]) o.setVisible(false); for (const o of [...(hz.walls ?? []), ...(hz.spikes ?? [])]) o.setVisible(false); return; }
    const t = this.scene.time.now / 16.7;
    const fx = hz.front;
    const moving = fx < hz.to;
    const surge = moving && hz.surging;
    g.setDepth(DEPTH.floor + 900); // (in front of the lane: it's the mountain falling)
    const top = cam.y - 50; const bot = cam.bottom + 50;
    // behind the front: dark, filled with rubble
    g.fillStyle(0x050506, 0.96).fillRect(Math.min(cam.x - 50, fx - 2000), top, fx - 40 - Math.min(cam.x - 50, fx - 2000), bot - top);
    this.collapseDust(hz, fx, top, bot, moving, surge); // (rolling ahead of it, under the spikes)
    // the face of the fall: a ragged wall of rock bristling with spikes, long and short, each
    // its own length (they don't move as one), thrusting out further while it surges. Each
    // spike a shard: a lit upper facet, a dark lower one.
    const thrust = surge ? 1.45 : 1;
    if (this.paintedCollapse(hz, fx, top, bot, t, moving, surge, thrust)) {
      // (painted: assets/env/mine/collapse_wall.png and collapse_spikes.png)
    } else {
    g.fillStyle(0x121216, 1).fillRect(fx - 44, top, 40, bot - top);
    for (let y = top - 10, i = 0; y < bot; y += 30, i++) {
      const seed = Math.sin(i * 12.9898) * 43758.5453;
      const r = seed - Math.floor(seed);
      const len = (38 + r * 62) * thrust + Math.sin(i * 1.7 + t * (moving ? 0.25 : 0.03)) * 9;
      const half = 13 + r * 8;
      const mid = y + (r - 0.5) * 10;
      const tipX = fx + len; const tipY = mid + (r - 0.5) * 12;
      g.fillStyle(0x4a4450, 1).fillTriangle(fx - 10, mid - half, tipX, tipY, fx - 10, mid);          // lit facet
      g.fillStyle(0x1e1d22, 1).fillTriangle(fx - 10, mid, tipX, tipY, fx - 10, mid + half);          // shadowed facet
      g.lineStyle(2, 0x7a7280, 0.9).lineBetween(fx - 6, mid - half + 2, tipX, tipY);                  // its sharp upper edge
      if (surge) g.fillStyle(0xff6a20, 0.6 + 0.3 * Math.sin(t * 0.8 + i)).fillCircle(tipX - 4, tipY, 3.5);
    }
    }
    // boulders falling through the front
    if (moving) {
      if (Math.floor(t) % (surge ? 1 : 2) === 0) {
        const z = rand(SETTINGS.world.floorTop, SETTINGS.world.floorBottom);
        this.scene.gore.spawn({ x: fx + rand(0, 30), z, h: rand(0, 60), vx: rand(40, surge ? 260 : 160), vz: 0, vh: rand(20, 120), tint: 0x6a6258, scale: rand(0.8, 1.6), decal: false, life: 40 });
      }
      const near = Math.abs(this.scene.player.x - fx) < 800;
      if (surge && !hz.wasSurging && near) {
        playSfx(this.scene, 'kick', { x: fx, volume: 0.9, pitch: -2600, minGapMs: 0 });
        this.scene.fx?.shake(6, 30);
      } else if (Math.floor(t) % (surge ? 6 : 20) === 0 && near) this.scene.fx?.shake(surge ? 4 : 2, 10);
    }
    hz.wasSurging = surge;
  }

  // The wall of the collapse, painted: the rock face (collapse_wall.png, on magenta, a tall
  // picture whose top and bottom join, its ragged right edge the front) repeated down the
  // screen, and the spikes (collapse_spikes.png, six shards side by side on magenta,
  // pointing right) set along it in rows, each its own length, thrusting out further while
  // it surges, a hot glow at their tips. False (the code drawing) until both pictures exist.
  paintedCollapse(hz, fx, top, bot, t, moving, surge, thrust) {
    const s = this.scene; const T = s.textures;
    const names = [0, 1, 2, 3, 4, 5].map((i) => `collapse-spike-${i}`);
    if (!T.exists('collapse-wall-src') || !cutPieces(s, 'collapse-spikes-src', names)) {
      for (const o of [...(hz.walls ?? []), ...(hz.spikes ?? [])]) o.setVisible(false);
      return false;
    }
    rockFace(s);
    const WIDE = 240; // (px of wall face shown in front of the dark)
    const fr = T.get('collapse-wall').getSourceImage();
    const k = WIDE / fr.width;
    // (the painted rock is the left 0.68 of the picture, ragged down its right side. Behind the
    // face the fall goes on back into the dark: the same rock twice more, set at other heights
    // so nothing repeats beside itself, each deeper in shadow; never a flat black page)
    const edge = fx + 66; // (the picture's right side)
    hz.walls ??= [0, 1, 2].map((i) => s.add.tileSprite(0, 0, WIDE, bot - top, 'collapse-wall').setOrigin(1, 0).setTileScale(k, k)
      .setTint([0xffffff, 0x857d80, 0x494347][i]).setDepth(DEPTH.floor + 900.2 - i * 0.01));
    hz.walls.forEach((w, i) => {
      if (w.height !== bot - top) w.setSize(WIDE, bot - top);
      w.setPosition(edge - i * WIDE * 0.5, top).setTilePosition(0, fr.height * [0, 0.37, 0.71][i] - (moving ? t * [1.2, 1.05, 0.9][i] / k : 0)).setVisible(true); // (the rock pouring down)
    });
    hz.spikes ??= [];
    let i = 0;
    for (let y = top - 10; y < bot; y += 44, i++) {
      const seed = Math.sin(i * 12.9898) * 43758.5453;
      const r = seed - Math.floor(seed);
      const sp = hz.spikes[i] ??= s.add.image(0, 0, names[Math.floor(r * 6)]).setOrigin(0, 0.5);
      const len = (60 + r * 70) * thrust + Math.sin(i * 1.7 + t * (moving ? 0.25 : 0.03)) * 9;
      sp.setScale(len / sp.frame.width).setPosition(fx - 30, y + (r - 0.5) * 14).setDepth(DEPTH.floor + 900.4).setVisible(true)
        .setTint(surge ? 0xffc8a0 : 0xffffff);
    }
    for (; i < hz.spikes.length; i++) hz.spikes[i].setVisible(false);
    return true;
  }

  // The chase felt (Nick 2026-11-28, "real stakes"): the roar of the mountain coming down
  // (collapse-rumble.wav, looped) louder the closer it is, the ground shaking harder and the pad
  // rumbling as it gains on you, and the roof shedding grit and stones over your head ahead of it.
  collapseDread(hz, cam, on) {
    const s = this.scene;
    const running = on && hz.front != null && hz.front < hz.to && !(hz.grace > 0);
    const heroes = (s.players ?? [s.player]).filter((p) => p?.alive);
    const gap = heroes.length ? Math.min(...heroes.map((p) => p.x - hz.front)) : 9999;
    const close = Math.max(0, Math.min(1, 1 - (gap - 85) / 520)); // (1: at your back)
    if (running && !hz.bed && s.sound && !s.sound.locked) hz.bed = startLoop(s, 'collapseRumble', { x: { get x() { return hz.front; } }, far: 1, volume: 0.35, fadeInMs: 600 });
    if (hz.bed && !running) { hz.bed.stop(900); hz.bed = null; hz.bedAt = null; }
    if (!hz.bed) return;
    const vol = 0.3 + 0.7 * close;
    if (hz.bedAt == null || Math.abs(vol - hz.bedAt) > 0.08) { hz.bed.setVolume(vol, 250); hz.bedAt = vol; }
    if (!hz.bedHooked) { hz.bedHooked = true; s.events.once('shutdown', () => { hz.bed?.stop(0); hz.bed = null; }); }
    const t = Math.floor(s.time.now / 16.7);
    if (t === hz.dreadT) return; // (once a frame)
    hz.dreadT = t;
    // the ground under you: always trembling, hard when it's on you
    if (t % 5 === 0) s.fx?.shake(1.2 + close * 4.5, 7);
    if (t % 20 === 0 && close > 0.25) s.rumble?.(0.25 + close * 0.6, 0.3 + close * 0.4, 260);
    // the roof shedding over your head: grit, and now and then a stone
    const W = cam.width;
    const n = t % 2 ? 0 : close > 0.6 ? 3 : close > 0.2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = cam.x + Math.random() * W;
      if (x < hz.front + 20) continue;
      const big = Math.random() < 0.08 + close * 0.12;
      const z = rand(SETTINGS.world.floorTop, SETTINGS.world.floorBottom);
      s.gore.spawn({ x, z, h: (z - cam.y) + rand(0, 40), vx: rand(-15, 15), vz: 0, vh: rand(-420, -260), tint: big ? 0x3a352f : 0x5a5248, texture: 'px', scale: big ? rand(1.3, 2) : rand(0.4, 0.8), decal: false, life: 70 });
    }
  }

  // The dust and stone at the front of the fall: big soft banks of dust boiling out along the
  // floor and thinning ahead of it, and painted boulders (props2/rubble.png) tumbling down
  // through it, each turning at its own pace.
  collapseDust(hz, fx, top, bot, moving, surge) {
    const s = this.scene;
    const key = gradientPuff(s);
    const now = s.time.now / 1000;
    hz.dust ??= Array.from({ length: 16 }, (_, i) => s.add.image(0, 0, key).setTint(i % 3 ? 0x7d705f : 0x5d5248).setDepth(DEPTH.floor + 900.1 + (i % 4) * 0.2));
    hz.dust.forEach((im, i) => {
      const r = wobble(i, 1); const q = wobble(i, 2);
      const u = (now * (0.16 + r * 0.14) * (surge ? 1.8 : 1) + q) % 1; // (its life: out of the fall, up and away)
      const size = 130 + 210 * u + r * 70;
      im.setPosition(fx - 20 + u * (130 + 120 * q) * (surge ? 1.35 : 1), bot - 60 - (bot - top) * (0.08 + 0.8 * wobble(i, 3)) - u * 30)
        .setDisplaySize(size, size * 0.8).setRotation(q * 6 + now * (r - 0.5) * 0.5)
        .setAlpha((moving ? 0.6 : 0.22) * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)) * (surge ? 1.15 : 1)).setVisible(true);
    });
    const names = [0, 1, 2, 3, 4, 5].map((i) => `deb-stone-${i}`).filter((n) => s.textures.exists(n));
    if (!names.length) return;
    hz.rocks ??= Array.from({ length: 9 }, (_, i) => s.add.image(0, 0, names[i % names.length]).setDepth(DEPTH.floor + (i % 3 ? 900.6 : 900.05)));
    hz.rocks.forEach((im, i) => {
      const r = wobble(i, 4); const u = (now * (surge ? 1.15 : 0.7) * (0.8 + r * 0.5) + wobble(i, 5)) % 1;
      const size = 26 + r * 46;
      im.setVisible(moving).setPosition(fx + 6 + (wobble(i, 6) - 0.3) * 90 + u * 26, top - 40 + (bot - top + 80) * u * u)
        .setScale(size / Math.max(im.width, im.height)).setRotation(now * (r - 0.5) * 7 + i).setTint(0x8a7e74);
    });
  }

  // The collapse close behind a hero: a red light from it, spilling in from the screen's left
  // side and fading out to nothing (light added to the picture, no edge anywhere), stronger
  // the closer it is and beating faster when it's on him.
  drawCollapseWarning(hz, cam, on) {
    const w = hz.warn ??= this.scene.add.image(0, 0, gradient(this.scene, 'collapse-heat', [[0, 0xff2a10, 0.6], [0.18, 0xe82410, 0.38], [0.45, 0xc01808, 0.14], [0.75, 0xa01006, 0.03], [1, 0x900c04, 0]], true))
      .setOrigin(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 905);
    const heroes = (this.scene.players ?? [this.scene.player]).filter((p) => p?.alive);
    const gap = heroes.length ? Math.min(...heroes.map((p) => p.x - hz.front)) : 9999;
    const k = on && hz.front < hz.to ? Math.max(0, Math.min(1, 1 - (gap - 85) / 380)) : 0;
    w.setVisible(k > 0);
    if (k <= 0) return;
    const t = this.scene.time.now / 16.7;
    w.setPosition(cam.x - 20, cam.y - 20).setDisplaySize(cam.width * 0.62, cam.height + 40)
      .setAlpha(k * (0.42 + 0.2 * Math.sin(t * (0.15 + k * 0.25))));
  }

  // The stables' stampede (Stage 'stampede'): first its whole path lights up on the ground,
  // out of the stable door and along the lane, as scuffed earth and worn hoof marks
  // pulsing in the herd's direction, with dust boiling out of the doorway; horses come out of
  // the dark of the door, growing as they come down the yard, and run it. The path stays
  // lit, dimmer, while they're on it. Painted gallop frames (assets/fx/horse_gallop.png)
  // when they exist; drawn here until then.
  drawStampede(hz, cam) {
    const g = hz.g = hz.g ?? this.scene.add.graphics().setDepth(DEPTH.decals + 2);
    const hg = hz.hg = hz.hg ?? this.scene.add.graphics();
    g.clear(); hg.clear();
    const S = this.stage.stampedeState(hz);
    const P = S.path;
    const xs = P.pts.map((q) => q.x);
    const on = S.phase !== 'idle' && Math.max(...xs) > cam.x - 200 && Math.min(...xs) < cam.right + 200;
    g.setVisible(on); hg.setVisible(on);
    for (const sp of hz.horseImgs ?? []) sp.setVisible(false);
    hideOreCarts(hz);
    if (!on) return;
    if (hz.look === 'cart') { drawOreCarts(this, hz, cam, S, g, hg); return; } // (the mine's runaway ore carts)
    const t = this.scene.time.now / 16.7;
    const dir = S.dir;
    const door = P.pts[0];
    const warn = S.phase === 'warn';
    const w = warn ? S.warnT : 1;
    drawStampedeTrail(g, this.stage, P, S, hz.d, t);
    if (warn) {
      // dust boiling out of the doorway, thicker as they come
      if (Math.floor(t) % 2 === 0) {
        this.scene.gore.spawn({ x: door.x + rand(-40, 40), z: door.z + rand(0, 20), h: rand(0, 40), vx: dir * rand(10, 80), vz: rand(10, 60), vh: rand(10, 50), tint: 0x8a7a64, scale: rand(0.6, 1.2) * (0.5 + w), decal: false, life: 40 });
      }
      return;
    }
    const tex = this.scene.textures.exists('horse-gallop-0');
    hz.horseImgs ??= [];
    S.heads.forEach((hd, i) => {
      // out of the dark of the door: small and shadowed on the threshold, full size and
      // firelit once they're out in the yard
      const emerge = Math.min(1, hd.out / 90);
      const k = (1 + (hd.z - 400) / 900) * (0.62 + 0.38 * emerge);
      if (tex) {
        const sp = hz.horseImgs[i] ??= this.scene.add.image(0, 0, 'horse-gallop-0').setOrigin(0.5, 0.97);
        const shade = Math.round(0x50 + (0xff - 0x50) * emerge);
        sp.setTexture(`horse-gallop-${Math.floor(t * 0.35 + i * 2) % 6}`).setPosition(hd.x, hd.z).setFlipX(dir < 0)
          .setScale((140 * k) / sp.frame.height).setDepth(hd.z).setTint((shade << 16) | (shade << 8) | shade).setVisible(true);
      } else this.horse(hg, hd.x, hd.z, k, dir, t * 0.45 + i * 1.7);
      g.fillStyle(0x000000, 0.35 * emerge + 0.1).fillEllipse(hd.x, hd.z, 150 * k, 18 * k);
      if (Math.floor(t + i) % 2 === 0) {
        this.scene.gore.spawn({ x: hd.x - dir * 50 * k, z: hd.z + rand(-8, 8), h: rand(0, 14), vx: -dir * rand(40, 120), vz: 0, vh: rand(30, 90), tint: 0x7a6a54, scale: rand(0.5, 1), decal: false, life: 30 });
      }
    });
    hg.setDepth(S.heads.length ? Math.max(...S.heads.map((h) => h.z)) + 0.5 : hz.z);
  }

  // a galloping horse, side on (feet at x, z), phase p: a heavy draught horse, flat out
  horse(g, x, z, k, dir, p) {
    const c = 0x24180f; const hi = 0x3a2818; const rim = 0xff8a3a;
    const bob = Math.abs(Math.sin(p)) * 6 * k;
    const by = z - 52 * k - bob; // the belly line
    const X = (dx) => x + dx * dir * k;
    // legs: thigh and cannon, the far pair darker; front pair reaching, back pair driving
    const leg = (hx, ph, col, w) => {
      const sw = Math.sin(p + ph);
      const kx = X(hx + sw * 14); const ky = by + 26 * k - Math.max(0, sw) * 6 * k;
      const fx = X(hx + sw * 26 - Math.max(0, -sw) * 10); const fy = z - Math.max(0, Math.cos(p + ph)) * 14 * k;
      g.lineStyle(w * k, col, 1).lineBetween(X(hx), by - 4 * k, kx, ky).lineBetween(kx, ky, fx, fy);
      g.fillStyle(0x0e0a06, 1).fillRect(fx - 5 * k, fy - 5 * k, 10 * k, 6 * k); // the hoof
    };
    leg(38, Math.PI, 0x170f09, 9); leg(-40, Math.PI * 1.5, 0x170f09, 11);
    // the barrel of the body, the haunch and the chest
    g.fillStyle(c, 1).fillEllipse(x, by - 22 * k, 130 * k, 56 * k);
    g.fillCircle(X(-42), by - 28 * k, 30 * k).fillCircle(X(40), by - 26 * k, 27 * k);
    // neck: a thick wedge stretched forward, and the head
    g.fillTriangle(X(26), by - 50 * k, X(52), by - 6 * k, X(92), by - 70 * k);
    g.fillTriangle(X(26), by - 50 * k, X(80), by - 80 * k, X(92), by - 70 * k);
    g.fillEllipse(X(98), by - 70 * k, 44 * k, 22 * k);
    g.fillTriangle(X(80), by - 82 * k, X(86), by - 98 * k, X(90), by - 80 * k); // an ear laid back
    g.fillStyle(0xffd0a0, 1).fillRect(X(100) - 2 * k, by - 76 * k, 4 * k, 3 * k); // the white of an eye
    leg(30, 0, c, 10); leg(-34, Math.PI * 0.5, c, 12);
    // firelight along the back, the mane and the tail streaming behind
    g.lineStyle(3 * k, rim, 0.7).lineBetween(X(-60), by - 46 * k, X(20), by - 50 * k);
    g.lineStyle(6 * k, 0x120c08, 1).lineBetween(X(84), by - 84 * k, X(30), by - 54 * k + Math.sin(p * 2) * 4 * k);
    g.lineStyle(7 * k, 0x120c08, 1).lineBetween(X(-64), by - 36 * k, X(-104), by - 42 * k + Math.sin(p * 2 + 1) * 8 * k);
    g.lineStyle(2 * k, hi, 1).lineBetween(X(-30), by - 4 * k, X(30), by - 2 * k);
  }

  // The wood's swinging log (a blade hazard with `look: 'log'`, data/stageWood.js): a trunk
  // slung level on two ropes from a bough out of sight, swinging across the road. The painted
  // fallen trunk (bridge_log.png) where it's loaded, end-on to its swing.
  drawSwingLog(g, hz) {
    const s = this.stage.bladeState(hz);
    const len = 320;
    const pivotY = hz.z - 80 - len + 60;
    const tx = s.tipX; const ty = pivotY + Math.cos(s.a) * len;
    g.fillStyle(0x000000, 0.25).fillRect(hz.x - 110, hz.z - 2, 220, 4);
    g.fillStyle(0x000000, 0.35 + 0.25 * Math.abs(s.speed)).fillEllipse(tx, hz.z, 140, 12);
    // the two ropes, a little apart in depth so they read as two
    g.lineStyle(3, 0x6a5a40, 1);
    g.lineBetween(hz.x - 46, pivotY, tx - 46, ty - 10).lineBetween(hz.x + 46, pivotY, tx + 46, ty - 10);
    g.lineStyle(1, 0xa89870, 0.6);
    g.lineBetween(hz.x - 45, pivotY, tx - 45, ty - 10).lineBetween(hz.x + 47, pivotY, tx + 47, ty - 10);
    const T = this.scene.textures;
    if (T.exists('bridge-log')) {
      hz.log ??= this.scene.add.image(0, 0, 'bridge-log').setOrigin(0.5, 0.4);
      hz.log.setVisible(true).setPosition(tx, ty).setScale(160 / hz.log.frame.width).setRotation(-s.a * 0.35).setDepth(hz.z + 1.1);
    } else {
      g.fillStyle(0x3a2a1a, 1).fillRoundedRect(tx - 80, ty - 16, 160, 32, 14);
      g.fillStyle(0x5a4028, 1).fillRoundedRect(tx - 78, ty - 14, 156, 10, 6);
      g.fillStyle(0x8a6a48, 1).fillEllipse(tx + 78, ty, 14, 30);
    }
    // the rope lashings round it
    g.fillStyle(0x7a6a48, 1).fillRect(tx - 50, ty - 18, 7, 34).fillRect(tx + 43, ty - 18, 7, 34);
    const near = Math.abs(this.scene.player.x - hz.x) < 500;
    if (near && Math.abs(s.speed) > 0.98 && hz.t - (hz.lastWhoosh ?? -99) > 30) {
      hz.lastWhoosh = hz.t;
      playSfx(this.scene, 'heavySwing', { x: hz, volume: 0.3, pitch: -900, minGapMs: 0 });
    }
    g.setDepth(hz.z + 1);
  }

  drawBlade(g, hz) {
    const s = this.stage.bladeState(hz);
    const len = 320;
    const pivotY = hz.z - 80 - len + 60; // above the top of the screen
    const tipY = hz.z - 70;
    const px = hz.x;
    const tx = s.tipX;
    const ty = pivotY + Math.cos(s.a) * len;
    // its lane on the floor: a dark scored line, and the blade's shadow racing along it
    g.fillStyle(0x000000, 0.25).fillRect(hz.x - 110, hz.z - 2, 220, 4);
    g.fillStyle(0x6a0a0a, 0.35).fillRect(hz.x - 110, hz.z - 1, 220, 1);
    g.fillStyle(0x000000, 0.4 + 0.25 * Math.abs(s.speed)).fillEllipse(tx, hz.z, 50, 8);
    // the chain's physics (view/BladeChain.js), stepped once per sim frame
    hz.chain = hz.chain ?? new BladeChain();
    const frame = this.scene.world.frame;
    hz.chain.step(frame - (hz.chainFrame ?? frame), len, s.omega);
    hz.chainFrame = frame;
    this.drawChain(g, hz.chain.points(px, pivotY, tx, ty), hz, s);
    // the crescent blade, turned with the swing (and kicked off its line by the chain)
    // (the angle is negated: the chain hangs at +a, toward +x, so the blade's own down
    // axis, (-sin, cos) after a turn of ang, has to turn the other way to line up with it)
    const ang = -(s.a + hz.chain.bladeTilt(len));
    const c = Math.cos(ang);
    const sn = Math.sin(ang);
    const P = (lx, ly) => ({ x: tx + lx * c - ly * sn, y: ty + lx * sn + ly * c });
    if (this.painted.has('blade')) {
      // the painted blade (hung by its own short chain: the drawn chain above runs into it)
      hz.bladeImg = hz.bladeImg ?? this.scene.add.image(0, 0, 'blade').setOrigin(0.5, 1);
      const bl = P(0, 24);
      hz.bladeImg.setVisible(true).setPosition(bl.x, bl.y).setRotation(ang).setScale(0.5).setDepth(hz.z + 1.1);
    } else {
      const blade = [P(-46, -6), P(-30, 10), P(0, 22), P(30, 10), P(46, -6), P(24, 4), P(0, 10), P(-24, 4)];
      g.fillStyle(0x2a2a30, 1).fillPoints(blade, true);
      const edge = [P(-44, -4), P(-28, 11), P(0, 23), P(28, 11), P(44, -4), P(26, 8), P(0, 16), P(-26, 8)];
      g.fillStyle(0xc8ccd8, 1).fillPoints(edge, true);
      g.fillStyle(0x8a0a0a, 0.8).fillPoints([P(-10, 14), P(10, 14), P(4, 22), P(-4, 22)], true); // blood on the edge
    }
    // whoosh when it sweeps through the bottom
    const near = Math.abs(this.scene.player.x - hz.x) < 500;
    if (near && Math.abs(s.speed) > 0.98 && hz.t - (hz.lastWhoosh ?? -99) > 30) {
      hz.lastWhoosh = hz.t;
      playSfx(this.scene, 'heavySwing', { x: hz, volume: 0.25, pitch: -500, minGapMs: 0 });
    }
    g.setDepth(hz.z + 1);
  }


  // The hanging chain along pts (pivot first, blade last; see view/BladeChain.js): real
  // interlocking links forged from round iron bar, each turned a quarter from the last, so
  // they alternate between open rings seen face-on and links seen edge-on that cross in
  // front of them. Each link is shaded as a rounded bar (dark rim, shadowed side, inner
  // edge, highlight and a glint on the side facing the light), with its weld seam, its own
  // rust and pitting, and a smudge of shadow where the next link bears on it. The chain
  // twists a little along its length, more while it swings fast, so the rings widen and
  // narrow. At the top: an iron ceiling plate, bolted, with a shackle the chain hangs from.
  drawChain(g, pts, hz, s) {
    const C = CHAIN;
    // arc length along the bent chain, and a point + direction at any distance down it
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const len = cum[cum.length - 1];
    const at = (d) => {
      let i = 1;
      while (i < pts.length - 1 && cum[i] < d) i++;
      const p = pts[i - 1];
      const q = pts[i];
      const sl = cum[i] - cum[i - 1] || 1;
      const u = Math.max(0, Math.min(1, (d - cum[i - 1]) / sl));
      return { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, ux: (q.x - p.x) / sl, uy: (q.y - p.y) / sl };
    };
    // an ellipse around (cx, cy) on the axes (ux, uy) / its normal, a along and b across,
    // from angle t0 to t1
    const ring = (cx, cy, ux, uy, a, b, t0 = 0, t1 = Math.PI * 2, n = 16) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const t = t0 + ((t1 - t0) * i) / n;
        const la = Math.cos(t) * a;
        const lb = Math.sin(t) * b;
        out.push({ x: cx + ux * la - uy * lb, y: cy + uy * la + ux * lb });
      }
      return out;
    };
    const rnd = (k, salt) => { const v = Math.sin(k * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };

    // the ceiling mount: a bolted iron plate, a forged lug under it, and a shackle with its pin
    // (shaken by a blow coming up the chain)
    const jolt = hz.chain?.jolt ?? 0;
    const x0 = pts[0].x + Math.sin((hz.t ?? 0) * 2.7) * jolt * 1.6;
    const y0 = pts[0].y + Math.cos((hz.t ?? 0) * 3.1) * jolt * 0.8;
    g.fillStyle(C.dark, 1).fillRect(x0 - 17, y0 - 12, 34, 10);
    g.fillStyle(C.iron, 1).fillRect(x0 - 16, y0 - 11, 32, 8);
    g.fillStyle(C.shade, 1).fillRect(x0 - 16, y0 - 5, 32, 2);
    g.fillStyle(C.light, 0.6).fillRect(x0 - 16, y0 - 11, 32, 1.2);
    g.fillStyle(C.rust, 0.55).fillRect(x0 - 9, y0 - 6, 7, 2).fillRect(x0 + 6, y0 - 10, 5, 3);
    for (const bx of [-12, -5, 5, 12]) {
      g.fillStyle(C.dark, 1).fillCircle(x0 + bx, y0 - 7, 1.7);
      g.fillStyle(C.iron, 1).fillCircle(x0 + bx, y0 - 7, 1.1);
      g.fillStyle(C.glint, 0.8).fillCircle(x0 + bx - 0.4, y0 - 7.5, 0.45);
    }
    g.fillStyle(C.dark, 1).fillRect(x0 - 3.5, y0 - 3, 7, 5);
    g.fillStyle(C.iron, 1).fillRect(x0 - 2.5, y0 - 3, 5, 4);
    g.fillStyle(C.light, 0.5).fillRect(x0 - 2.5, y0 - 3, 1, 4);
    const d0 = at(4);
    const sh = ring(x0 + d0.ux * 1.5, y0 + d0.uy * 1.5, d0.ux, d0.uy, 4.5, 4, -Math.PI / 2, Math.PI / 2, 12);
    g.lineStyle(C.wire + 1.6, C.dark, 1).strokePoints(sh, false);
    g.lineStyle(C.wire + 0.4, C.iron, 1).strokePoints(sh, false);
    g.lineStyle(0.8, C.light, 0.7).strokePoints(sh.slice(0, 7), false);
    g.fillStyle(C.dark, 1).fillRect(x0 - 6, y0 - 1.2, 12, 2.6);
    g.fillStyle(C.iron, 1).fillRect(x0 - 5.5, y0 - 0.8, 11, 1.8);
    for (const e of [-6, 6]) g.fillStyle(C.dark, 1).fillCircle(x0 + e, y0, 1.6).fillStyle(C.shade, 1).fillCircle(x0 + e, y0, 1);

    const start = 9;
    const count = Math.max(2, Math.round((len - start) / C.pitch));
    const pitch = (len - start) / count;
    // the twist: a slow wind along the chain, wound tighter the faster it's swinging
    hz.twist = (hz.twist ?? 0) + (s?.omega ?? 0) * 2;
    const spin = 0.15 + 0.3 * Math.min(1, Math.abs(s?.omega ?? 0) / 0.02);
    const links = [];
    for (let k = 0; k <= count; k++) {
      const p = at(start + k * pitch);
      const twist = Math.sin(k * 0.45 + hz.twist) * spin;
      links.push({ ...p, face: k % 2 === 0, twist, k });
    }
    const a = C.length / 2;

    // the face-on rings
    for (const l of links) {
      if (!l.face) continue;
      const { x, y, ux, uy, k } = l;
      const lit = Math.atan2(-0.6 * -uy - 0.8 * ux, -0.6 * ux - 0.8 * uy); // light from up and to the left
      const b = Math.max(C.wire * 0.8, (C.width / 2) * Math.cos(l.twist)) - C.wire / 2;
      const ra = a - C.wire / 2;
      const loop = ring(x, y, ux, uy, ra, b);
      g.lineStyle(C.wire + 1.4, C.dark, 1).strokePoints(loop, true);
      g.lineStyle(C.wire, C.iron, 1).strokePoints(loop, true);
      // the shadowed half, and the dark line where the bar curves away into the hole
      g.lineStyle(C.wire * 0.55, C.shade, 1).strokePoints(ring(x, y, ux, uy, ra + 0.25, b + 0.25, lit + Math.PI - 1.5, lit + Math.PI + 1.5, 10), false);
      g.lineStyle(0.6, C.dark, 0.7).strokePoints(ring(x, y, ux, uy, ra - C.wire * 0.42, Math.max(0.3, b - C.wire * 0.42)), true);
      // the bar's highlight and one glint
      g.lineStyle(C.wire * 0.38, C.light, 0.9).strokePoints(ring(x, y, ux, uy, ra + 0.15, b + 0.15, lit - 0.85, lit + 0.85, 8), false);
      const gl = ring(x, y, ux, uy, ra + 0.2, b + 0.2, lit, lit, 1)[0];
      g.fillStyle(C.glint, 0.9).fillCircle(gl.x, gl.y, 0.55);
      // rust: a patch or two eaten into the bar, and a pit
      const patches = 1 + Math.floor(rnd(k, 1) * 2);
      for (let r = 0; r < patches; r++) {
        const t0 = rnd(k, 2 + r) * Math.PI * 2;
        g.lineStyle(C.wire * (0.4 + rnd(k, 5 + r) * 0.3), r ? C.rustDark : C.rust, 0.6).strokePoints(ring(x, y, ux, uy, ra, b, t0, t0 + 0.5 + rnd(k, 8 + r) * 0.9, 5), false);
      }
      const pit = ring(x, y, ux, uy, ra, b, rnd(k, 11) * 6.28, 0, 1)[0];
      g.fillStyle(C.rustDark, 0.9).fillCircle(pit.x, pit.y, 0.45);
      // the weld seam, across the bar on one long side
      const sm = ring(x, y, ux, uy, ra, b, Math.PI / 2, 0, 1)[0];
      g.lineStyle(0.6, C.dark, 0.8).lineBetween(sm.x - ux * 0.8, sm.y - uy * 0.8, sm.x + ux * 0.8, sm.y + uy * 0.8);
      // shadow where the links above and below bear on it, inside each end
      for (const e of [-1, 1]) g.fillStyle(C.dark, 0.55).fillCircle(x + ux * e * (ra - C.wire * 0.9), y + uy * e * (ra - C.wire * 0.9), 1.1);
    }
    // then the edge-on links over them: each one's near bar crosses in front of the rings it
    // threads through, which is what makes them read as linked rather than stacked
    for (const l of links) {
      if (l.face) continue;
      const { x, y, ux, uy, k } = l;
      const b = Math.max(C.wire * 0.6, (C.width / 2) * Math.abs(Math.sin(l.twist)));
      const side = -0.6 * -uy - 0.8 * ux >= 0 ? 1 : -1; // which side of it faces the light
      g.fillStyle(C.dark, 1).fillPoints(ring(x, y, ux, uy, a + 0.7, b + 0.7), true);
      g.fillStyle(C.iron, 1).fillPoints(ring(x, y, ux, uy, a, b), true);
      g.fillStyle(C.shade, 1).fillPoints(ring(x - uy * -side * b * 0.45, y + ux * -side * b * 0.45, ux, uy, a - 0.6, b * 0.5), true);
      if (b - C.wire > 0.45) g.fillStyle(C.dark, 0.95).fillPoints(ring(x, y, ux, uy, a - C.wire, b - C.wire), true); // turned far enough to see into
      const hx = -uy * side * b * 0.5;
      const hy = ux * side * b * 0.5;
      g.lineStyle(0.8, C.light, 0.85).lineBetween(x - ux * (a - 1.6) + hx, y - uy * (a - 1.6) + hy, x + ux * (a - 1.6) + hx, y + uy * (a - 1.6) + hy);
      g.fillStyle(C.glint, 0.9).fillCircle(x - ux * (a - 2.2) + hx, y - uy * (a - 2.2) + hy, 0.55);
      // the weld bulge in its middle, and rust
      g.lineStyle(0.6, C.dark, 0.7).lineBetween(x + uy * b, y - ux * b, x - uy * b, y + ux * b);
      const ro = (rnd(k, 3) - 0.5) * (a * 1.4);
      g.fillStyle(rnd(k, 4) < 0.5 ? C.rust : C.rustDark, 0.8).fillCircle(x + ux * ro, y + uy * ro, 0.6 + rnd(k, 6) * 0.6);
    }
  }

  // ------------------------------------------------------------ events

  listen() {
    const ev = this.scene.world.events;
    listenScorpion(this);
    ev.on('propHit', ({ prop, dir }) => this.propHit(prop, dir));
    ev.on('propBreak', ({ prop, dir, blast, power }) => this.propBreak(prop, dir, blast, power));
    ev.on('propBreak', ({ prop }) => {
      if (prop.kind !== 'steammain') return;
      // the main splits: a scream of steam, a cloud rolling out over the lane
      playSfx(this.scene, 'rogueSmoke', { x: prop, volume: 1, pitch: -500, minGapMs: 0 });
      playSfx(this.scene, 'clash', { x: prop, volume: 0.7, pitch: -1200, minGapMs: 0 });
      this.scene.fx?.shake(5, 20);
      for (let i = 0; i < 24; i++) {
        this.scene.gore.spawn({ x: prop.x + rand(-40, 40), z: prop.z + rand(0, 30), h: rand(40, 70), vx: rand(-140, 140), vz: rand(60, 220), vh: rand(20, 120), tint: 0xdfe8ee, scale: rand(1, 2.2), decal: false, life: rand(40, 70) });
      }
    });
    ev.on('propImpact', ({ prop }) => {
      const v = this.propSprites.get(prop.id);
      if (!v) return;
      if (v.pair?.state === 'falling') { this.pairFrame(v.pair, 2); this.shatter.lampLands(prop, v, true); return; }
      this.shatter.lampLands(prop, v);
    });
    // a hay cart catches (a lamp fell on it): the painted cart alight, then charred
    ev.on('propIgnite', ({ prop }) => {
      const v = this.propSprites.get(prop.id);
      if (v?.pair) { v.pair.state = 'burning'; v.pair.lit = this.scene.time.now; playSfx(this.scene, 'fireWhoosh', { x: prop, volume: 0.9, pitch: -400, minGapMs: 0 }); return; }
      if (!v?.img?.active) return;
      // the hay catches: a burst of flame, then the painted cart alight fades in over it
      const g = this.scene.gore;
      g.fx('fx-fireburst', prop.x, prop.z - (prop.y ?? 0) - 40, prop.z + 2, { size: 150, add: true, dur: 700, grow: 1.5, drift: 30 });
      g.fx('fx-smoke', prop.x, prop.z - 90, prop.z + 1, { size: 140, dur: 2200, grow: 1.8, alpha: 0.7, drift: 70 });
      if (this.scene.textures.exists('cartwreck-broken')) {
        const lit = this.scene.add.image(v.img.x, v.img.y, 'cartwreck-broken').setOrigin(0.5, 1).setScale(v.img.scaleX, v.img.scaleY).setFlipX(v.img.flipX).setDepth(v.img.depth + 0.01).setAlpha(0);
        this.scene.tweens.add({ targets: lit, alpha: 1, duration: 900, onComplete: () => { if (v.img.active) v.img.setTexture('cartwreck-broken'); lit.destroy(); } });
      }
      playSfx(this.scene, 'fireWhoosh', { x: prop, volume: 0.9, pitch: -400, minGapMs: 0 });
    });
    ev.on('propBurnt', ({ prop }) => {
      const v = this.propSprites.get(prop.id);
      if (v?.pair) { v.pair.state = 'burnt'; this.pairFrame(v.pair, 7); this.scene.gore.fx('fx-smoke', prop.x, prop.z - 90, prop.z + 1, { size: 120, dur: 3000, grow: 1.8, alpha: 0.6, drift: 80 }); return; }
      if (!v?.img?.active || prop.broken) return;
      // burnt out: the charred skeleton of the cart (view/propArt.js), smoking
      if (this.art2.has('haycart-burnt')) {
        const w = v.img.displayWidth;
        v.img.setTexture('haycart-burnt').clearTint().setScale(w / this.scene.textures.get('haycart-burnt').getSourceImage().width);
        this.scene.gore.fx('fx-smoke', prop.x, prop.z - 70, prop.z + 1, { size: 120, dur: 3000, grow: 1.8, alpha: 0.6, drift: 80 });
      } else v.img.setTexture('cartwreck').setTint(0x3a2c26);
    });
    // knocked off its stack: it tumbles, turning over as it drops (syncStacked)
    ev.on('propKnocked', ({ prop }) => {
      playSfx(this.scene, 'doorClose2', { x: prop, volume: 0.55, pitch: -200 + Math.random() * 300, minGapMs: 0 });
      this.chips(prop, 4, prop.fall?.dir > 0 ? 1 : -1);
    });
    // a crate stacked on one that broke lands: a thud and dust
    ev.on('propLand', ({ prop }) => {
      playSfx(this.scene, 'kick', { x: prop, volume: 0.6, pitch: -900, minGapMs: 0 });
      this.shatter.dust(prop, 0x8a7a64, 1);
    });
    ev.on('chestOpen', ({prop}) => {
      const v=this.propSprites.get(prop.id);
      if(!v)return;
      v.img.setTexture('prop-chest-open').clearTint();
      if(v.light)lightProp(v.img,v.light);
      this.scene.tweens.add({targets:v.img,scaleY:v.s*1.08,duration:120,yoyo:true,ease:'Sine.easeOut'});
    });
    ev.on('bladeStruck', ({ hazard, dir, force }) => {
      const s = this.stage.bladeState(hazard);
      hazard.chain?.kick(dir, force ? 1.4 : 1); // the blow shakes the chain as well as turning the swing
      // and the jolt up the chain shakes grit loose from round the ceiling mount
      for (let i = 0; i < 10; i++) {
        this.scene.gore.spawn({ x: hazard.x + rand(-14, 14), z: hazard.z, h: 330 + rand(0, 12), vx: rand(-20, 20), vz: 0, vh: rand(-30, 10), tint: 0x8a8070, scale: rand(0.15, 0.35), decal: false, life: 70 });
      }
      playSfx(this.scene, 'block', { x: hazard, volume: 1, pitch: force ? -900 : -300, minGapMs: 0 });
      playSfx(this.scene, 'heavySwing', { x: hazard, volume: 0.6, pitch: -700, minGapMs: 0 });
      this.scene.gore.spark(s.tipX, hazard.z - 30, 30, force ? 0xffb060 : 0xfff0c0, 26);
      this.scene.fx?.shake(5, 12);
      this.scene.callout(force ? 'BLADE HURLED BACK!' : 'BLADE STRUCK!', '#ffd24a', 22);
    });
    // the mine mouth's ore cart kicked off down the rails (stage/KickCart.js): the boot on its
    // planks, iron grinding into motion, a jolt; and where it stops, the thud of it (a crash
    // into the buffers, a ledge or a drop's edge: splinters, ore and a shake)
    ev.on('cartKick', ({ cart: c, speed }) => {
      const at = { x: c.x, z: c.rails[1] };
      playSfx(this.scene, 'kick', { x: at, volume: 1, pitch: -700, minGapMs: 0 });
      playSfx(this.scene, 'clash', { x: at, volume: 0.5, pitch: -1100, minGapMs: 0 });
      playSfx(this.scene, 'woodCreak', { x: at, volume: 0.6, pitch: -200, minGapMs: 0 });
      this.scene.fx?.shake(speed > 12 ? 6 : 4, 40);
      for (let i = 0; i < 10; i++) {
        this.scene.gore.spawn({ x: c.x - c.dir * rand(20, 50), z: c.rails[1] + rand(-4, 4), h: rand(10, 70), vx: -c.dir * rand(40, 200), vz: rand(-20, 20), vh: rand(60, 220), tint: i % 3 ? 0x6a5e50 : 0x1c1c22, texture: 'px', scale: rand(1, 2), decal: false, life: rand(25, 50) });
      }
    });
    ev.on('cartStop', ({ cart: c, crash, speed }) => {
      const at = { x: c.x, z: c.rails[1] };
      if (!crash) { playSfx(this.scene, 'woodCreak', { x: at, volume: 0.5, pitch: -500, minGapMs: 0 }); return; }
      playSfx(this.scene, 'kick', { x: at, volume: 1, pitch: -2200, minGapMs: 0 });
      playSfx(this.scene, 'clash', { x: at, volume: 0.6, pitch: -1300, minGapMs: 0 });
      this.scene.fx?.shake(Math.min(9, 3 + speed * 0.5), 60);
      const fx = c.x + c.dir * c.half;
      this.scene.gore.fxAnim('dust', fx, c.rails[1] - 40, c.rails[1] + 3, { size: 180, tint: 0x6a5e50, ms: 70, alpha: 0.8, flip: c.dir < 0 });
      this.scene.gore.spark(fx, c.rails[1], 40, 0xffc060, 16);
      for (let i = 0; i < 18; i++) {
        this.scene.gore.spawn({ x: fx + rand(-20, 10) * c.dir, z: c.rails[1] + rand(-8, 8), h: rand(30, 110), vx: c.dir * rand(40, 260), vz: rand(-30, 30), vh: rand(100, 300), tint: i % 3 === 0 ? 0x5a3a20 : i % 3 === 1 ? 0x1c1c22 : 0x6ab4ff, texture: 'px', scale: rand(1.2, 2.4), decal: false, life: rand(30, 60) });
      }
    });
    ev.on('propKick', ({ prop, dir }) => {
      playSfx(this.scene, 'kick', { x: prop, volume: 0.9, pitch: -100, minGapMs: 0 });
      this.chips(prop, 8, dir);
    });
    ev.on('pickup', (e) => this.pickup(e));
    ev.on('hazardFire', ({ hazard }) => {
      if (Math.abs(this.scene.player.x - hazard.x) < 600) {
        if (hazard.look === 'steam') playSfx(this.scene, 'rogueSmoke', { x: hazard, volume: 0.6, pitch: -300, minGapMs: 0 }); // (the steam's hiss)
        else playSfx(this.scene, 'fireWhoosh', { x: hazard, volume: 0.5, minGapMs: 0 });
      }
    });
    ev.on('beamCrash', ({ hazard: hz }) => {
      const y = hz.y ?? 0;
      if (Math.abs(this.scene.player.x - hz.x) < 700) {
        playSfx(this.scene, 'kick', { x: hz, volume: 0.9, pitch: -1500, minGapMs: 0 });
        playSfx(this.scene, 'fireWhoosh', { x: hz, volume: 0.4, minGapMs: 0 });
        this.scene.fx?.shake(6, 14);
      }
      this.scene.gore.spark(hz.x, hz.z, y + 10, 0xffa040, 26);
      for (let i = 0; i < 18; i++) {
        this.scene.gore.spawn({ x: hz.x + rand(-hz.w / 2, hz.w / 2), z: hz.z + rand(-6, 6), h: y + 4, vx: rand(-160, 160), vz: rand(-30, 30), vh: rand(80, 260), tint: i % 3 ? 0x3a2414 : 0xff8a30, texture: 'px', scale: rand(0.8, 1.8), decal: false, life: rand(30, 60) });
      }
    });
    // the mine's lift starting up under a man: the chain taking the strain, the winch clanking
    ev.on('liftStart', ({ block: b }) => { playSfx(this.scene, 'gateOpen', { x: blockMid(b), volume: 0.6, pitch: -200, minGapMs: 800 }); playSfx(this.scene, 'woodCreak', { x: blockMid(b), volume: 0.4, minGapMs: 800 }); });
    // the Chain Warden's hook (stage/WardenHook.js): the chain whirring, the throw, the catch
    ev.on('hookWind', ({ boss }) => playSfx(this.scene, 'gateOpen', { x: boss, volume: 0.55, pitch: 300, minGapMs: 0 }));
    ev.on('hookThrow', ({ boss }) => playSfx(this.scene, 'whiff', { x: boss, volume: 0.8, pitch: -500, minGapMs: 0 }));
    ev.on('hookCatch', ({ fighter }) => {
      playSfx(this.scene, 'clash', { x: fighter, volume: 0.7, pitch: -700, minGapMs: 0 });
      this.scene.gore?.spark(fighter.x, fighter.z, fighter.h + 50, 0xffc080, 10);
      this.scene.fx?.shake(3, 12);
    });
    ev.on('stampedeWarn', ({ hazard: hz }) => {
      if (hz.look === 'cart') {
        // the chocks knocked out up the line: a chain rattling loose, the rails starting to sing
        if (this.scene.player.x > hz.x0 - 500 && this.scene.player.x < hz.x1 + 500) {
          playSfx(this.scene, 'gateOpen', { x: stampedeFrom(hz), far: SOUND_FEEL.place.warnFar, volume: 0.6, pitch: -500, minGapMs: 0 });
          playSfx(this.scene, 'woodCreak', { x: stampedeFrom(hz), far: SOUND_FEEL.place.warnFar, volume: 0.5, pitch: -300, minGapMs: 0 });
          this.scene.fx?.shake(2, 50);
        }
        return;
      }
      if (this.scene.player.x > hz.x0 - 700 && this.scene.player.x < hz.x1 + 700) {
        playSfx(this.scene, 'kick', { x: stampedeFrom(hz), far: SOUND_FEEL.place.warnFar, volume: 0.7, pitch: -2000, minGapMs: 0 });
        playSfx(this.scene, REC.horseWhinny, { x: stampedeFrom(hz), far: SOUND_FEEL.place.warnFar, volume: 0.55, spread: 120, minGapMs: 0 }); // the horses screaming in the burning stable
        this.scene.fx?.shake(3, 40);
      }
    });
    ev.on('stampedeBurst', ({ hazard: hz }) => {
      if (hz.look === 'cart') {
        if (this.scene.player.x > hz.x0 - 500 && this.scene.player.x < hz.x1 + 500) {
          playSfx(this.scene, 'kick', { x: stampedeFrom(hz), far: SOUND_FEEL.place.warnFar, volume: 0.8, pitch: -2400, minGapMs: 0 }); // the thunder of it on the rails
          playSfx(this.scene, 'clash', { x: stampedeFrom(hz), far: SOUND_FEEL.place.warnFar, volume: 0.45, pitch: -900, minGapMs: 0 });
          this.scene.fx?.shake(4, 40);
        }
        return;
      }
      // the herd breaks out of the door: a thud of hooves and a burst of dust and embers
      const d = hz.door;
      if (!d || Math.abs(this.scene.player.x - d.x) > 1100) return;
      playSfx(this.scene, 'kick', { x: d, volume: 0.8, pitch: -2400, minGapMs: 0 });
      playSfx(this.scene, 'horseGallop', { x: d, volume: 0.9, spread: 60, minGapMs: 2000 }); // the herd thundering past
      playSfx(this.scene, REC.horseWhinny, { x: d, volume: 0.8, spread: 150, minGapMs: 0 });
      this.scene.fx?.shake(5, 30);
      for (let i = 0; i < 14; i++) {
        this.scene.gore.spawn({ x: d.x + rand(-45, 45), z: d.z + rand(0, 24), h: rand(0, 60), vx: (hz.dir ?? 1) * rand(30, 160), vz: rand(20, 120), vh: rand(40, 140), tint: i % 4 ? 0x8a7a64 : 0xff8a30, scale: rand(0.7, 1.5), decal: false, life: rand(30, 55) });
      }
    });
    ev.on('hazardHit', ({ hazard, fighter, kind }) => {
      if (kind === 'arrow') this.pinArrows(fighter);
      if (kind === 'trample' && (hazard?.look === 'cart' || hazard?.look === 'kickcart')) oreCartImpact(this, hazard, fighter); // (the mine's runaway cart runs someone down)
    });
    ev.on('shellLaunch', ({ hazard: hz }) => {
      if (hz.atHeroes) return; // (a ground bowman's high shot: his own loose sounds, GatesFoesView)
      if (hz.look === 'arrows') {
        // the bowmen loose: a hiss of arrows overhead, the posts' bowmen lean into it
        if (Math.abs(this.scene.player.x - (this.stage.section?.x0 ?? 0)) < 2400) playSfx(this.scene, 'whiff', { x: shellSource(this.scene, hz), far: SOUND_FEEL.place.warnFar, volume: 0.6, pitch: 700, minGapMs: 0 });
        for (const pr of this.stage.props) {
          if (pr.kind !== 'archers' || pr.broken || (hz.silence && pr.tag !== hz.silence)) continue;
          this.siege.volley(pr);
        }
        return;
      }
      // the catapults on the heights kick as they throw
      const near = Math.abs(this.scene.player.x - (this.stage.section?.x0 ?? 0)) < 2400;
      if (near) playSfx(this.scene, 'heavySwing', { x: shellSource(this.scene, hz), far: SOUND_FEEL.place.warnFar, volume: 0.5, pitch: -900, minGapMs: 0 });
      for (const pr of this.stage.props) {
        if (pr.kind !== 'catapult' || pr.broken || (hz.silence && pr.tag !== hz.silence)) continue;
        this.siege.throw(pr);
      }
    });
    ev.on('shellLand', ({ hazard: hz, shell: s }) => {
      if(hz.destructive&&hz.look!=='arrows')return;
      const y = s.y ?? 0;
      if (hz.look === 'arrows') {
        // a volley landing: a patter of thuds, dirt kicked up, the arrows left standing in it
        if (Math.abs(this.scene.player.x - s.x) < 800) playSfx(this.scene, 'kick', { x: s, volume: 0.35, pitch: 900, minGapMs: 0 });
        this.scene.gore.spark(s.x, s.z, y + 4, 0xd8c8a8, 8);
        this.plantArrows(hz, s);
        return;
      }
      if (Math.abs(this.scene.player.x - s.x) < 800) {
        playSfx(this.scene, 'kick', { x: s, volume: 1, pitch: -1700, minGapMs: 0 });
        this.scene.fx?.shake(7, 14);
      }
      this.scene.gore.spark(s.x, s.z, y + 10, 0xd8c8a8, 20);
      for (let i = 0; i < 22; i++) {
        this.scene.gore.spawn({ x: s.x + rand(-30, 30), z: s.z + rand(-8, 8), h: y + 4, vx: rand(-220, 220), vz: rand(-40, 40), vh: rand(120, 360), tint: i % 3 ? 0x4a4650 : 0x8a8070, texture: 'px', scale: rand(0.8, 2), decal: false, life: rand(30, 70) });
      }
      dustRing(this.scene, s.x, s.z - y, 80, { ms: 360 });
    });
    ev.on('collapseStart', ({ hazard: hz, chained }) => {
      playSfx(this.scene, 'kick', { x: hz?.front, volume: 1, pitch: -2200, minGapMs: 0 });
      if (!chained) playSfx(this.scene, 'collapseStart', { x: hz?.front, volume: 1, minGapMs: 0 });
      this.scene.fx?.shake(10, 40);
      this.scene.callout(chained ? 'FASTER!' : 'RUN!', '#ffb070', 30); // (chained: the next stretch of the chase, the rock still coming)
    });
    // a man the falling rock takes: the mountain slams down on him, he bursts under it (the
    // kill's own gore: Gore.blowApart), blood sprays out ahead of the spikes, the screen jolts red
    ev.on('collapseCrush', ({ fighter: f }) => {
      const s = this.scene;
      playSfx(s, 'collapseCrush', { x: f, volume: 1, minGapMs: 0 });
      playSfx(s, 'kick', { x: f, volume: 1, pitch: -2600, minGapMs: 0 });
      s.fx?.shake(20, 45);
      s.rumble?.(1, 1, 600);
      const mid = f.h + f.stats.body.h * 0.5;
      if (f.team === 'player') {
        s.cameras.main.flash(260, 150, 0, 0);
        s.callout('CRUSHED!', '#ff2a1a', 40);
        // what was inside him, flung on ahead of the spikes (his painted body is hidden: ArenaScene)
        const D = s.gore.dismemberer; const y = f.z - mid;
        if (D) {
          D.bits(f.x, y, f.z, ['meat1', 'meat2', 'meat3', 'organ', 'organ', 'gut'], 9, 1.3, 1);
          D.bits(f.x, y - 6, f.z, ['bone', 'bone', 'sinew'], 5, 1.15, 1);
          D.bits(f.x, f.z - f.h - f.stats.body.h * 0.85, f.z, ['skullBit', 'skullBit', 'eyeball'], 3, 1.3, 1);
        }
        for (let i = 0; i < 6; i++) s.gore.splat?.(f.x + rand(-20, 90), f.z + rand(-6, 6), rand(2.5, 4.5), 0.7);
      }
      s.gore.burst(f.x, f.z, mid, 1, Math.round(70 * (s.gore.amount ?? 1)), 1.8);
      s.gore.burst(f.x, f.z, mid + 20, 0, Math.round(30 * (s.gore.amount ?? 1)), 1.3);
      for (let i = 0; i < 18; i++) {
        s.gore.spawn({ x: f.x + rand(-20, 30), z: f.z + rand(-10, 10), h: rand(0, 120), vx: rand(60, 320), vz: rand(-40, 40), vh: rand(80, 300), tint: i % 2 ? 0x4a4650 : 0x6a6258, texture: 'px', scale: rand(1.2, 2.6), decal: false, life: rand(40, 80) });
      }
    });
    ev.on('wayOpen', ({ block: b }) => {
      playSfx(this.scene, 'block', { x: blockMid(b), volume: 0.9, pitch: -900, minGapMs: 0 });
      this.scene.fx?.shake(5, 16);
      for (let i = 0; i < 16; i++) {
        this.scene.gore.spawn({ x: rand(b.x0, b.x1), z: rand(b.z0 ?? 300, b.z1 ?? 500), h: rand(10, 120), vx: rand(-80, 80), vz: 0, vh: rand(40, 160), tint: 0x6a6258, texture: 'px', scale: rand(0.8, 1.6), decal: false, life: rand(30, 60) });
      }
    });
    ev.on('secretFound', () => playSfx(this.scene, 'uiConfirm', { volume: 0.7, minGapMs: 0 })); // (a small sting for a secret)
    ev.on('secretFound', ({ count, total }) => this.scene.callout(`SECRET FOUND  ${count}/${total}`, '#ffd24a', 26));
  }

  // kicked crates and chests skidding down the lane: rattling, hopping, trailing splinters
  syncKicked() {
    for (const pr of this.stage.props) {
      if (!pr.fly || pr.broken) continue;
      const v = this.propSprites.get(pr.id);
      const t = pr.fly.left;
      v.img.setPosition(pr.x, pr.z - (pr.y ?? 0) - Math.abs(Math.sin(t * 0.045)) * 9).setAngle(Math.sin(t * 0.09) * 7 * pr.fly.dir);
      v.shadow?.setPosition(pr.x, pr.z - (pr.y ?? 0));
      moveGround(v.ground, pr.x, pr.z - (pr.y ?? 0), { grit: false }); // (its grit stays where it stood)
      v.rim?.setPosition(pr.x - v.img.displayWidth * 0.32, pr.z - (pr.y ?? 0) - v.img.displayHeight * 0.55);
      if (Math.floor(t / 40) !== Math.floor((t + 11) / 40)) this.chips(pr, 2, -pr.fly.dir);
    }
  }

  // crates stacked on others: where they are now (one comes down when what it stood on goes)
  syncStacked() {
    for (const pr of this.stage.props) {
      if (pr.art?.cave && !pr.broken) { // (started past it, from a checkpoint: it's long been dug out)
        const v = this.propSprites.get(pr.id); const on = this.stage.index <= pr.section;
        if (v.img.visible !== on) { v.img.setVisible(on); v.cave?.parts.forEach((o) => o.setVisible(on)); }
      }
      if (pr.under === undefined || pr.broken) continue;
      const v = this.propSprites.get(pr.id);
      if (!v?.img?.active || pr.fly) continue;
      const y = pr.y ?? 0;
      v.img.setPosition(pr.x, pr.z - y).setDepth(pr.z);
      if (pr.fall) { v.spun = (v.spun ?? 0) + pr.fall.dir * (pr.fall.spin ? 2.2 : 1); v.img.setAngle(v.spun); }
      else if (v.spun) {
        // down: it settles on whichever face it landed nearest (a crate lands on a side)
        const flat = Math.round(v.spun / 90) * 90;
        v.spun += (flat - v.spun) * 0.3;
        if (Math.abs(flat - v.spun) < 0.5) v.spun = flat % 360 || 0;
        v.img.setAngle(v.spun);
      }
      v.rim?.setPosition(pr.x - v.img.displayWidth * 0.32, pr.z - y - v.img.displayHeight * 0.55);
      if (v.ground && !v.landed && !pr.fall && pr.y === (pr.floorY ?? 0)) { v.landed = true; moveGround(v.ground, pr.x, pr.z - y); v.ground.forEach((g) => g.setVisible(true)); }
    }
  }

  // the convoy's wagon rolling up the road (Stage.updateRolling): it rocks on its wheels and
  // throws up mud; gone round the bend once it escapes
  syncRolling() {
    for (const pr of this.stage.props) {
      if (!pr.roll) continue;
      const v = this.propSprites.get(pr.id);
      if (pr.broken) { if (v) this.horses(pr, v, 'bolt'); continue; }
      if (!v?.img?.active) continue;
      if (pr.escaped) {
        this.horses(pr, v, 'gone');
        if (!v.gone) { v.gone = true; this.scene.tweens.add({ targets: [v.img, v.shadow, v.under, ...(v.ground ?? []), v.rim].filter(Boolean), alpha: 0, duration: 900 }); }
        continue;
      }
      if (v.gone) { v.gone = false; v.under?.setAlpha(0.55); v.img.setAlpha(1); v.shadow?.setAlpha(0.35); v.ground?.forEach((g, i) => g.setAlpha(i ? 1 : 0.85)); v.rim?.setAlpha(0.4); } // (back where it started: the checkpoint)
      const moving = pr.x > (pr.roll.from ?? pr.x) && !pr.halted; // (halted: stage/WoodTraps.js)
      this.horses(pr, v, moving ? 'haul' : pr.halted ? 'halted' : 'stand');
      const t = this.scene.time.now / 16.7;
      // (struck: it rocks on its springs and settles, wagonHit)
      let jx = 0; let ja = 0; let jy = 1;
      if (v.jolt) {
        const J = v.jolt; const e = Math.exp(-J.t / 9) * J.big;
        jx = J.dir * 5 * e * Math.cos(J.t * 0.5); ja = J.dir * 1.6 * e * Math.sin(J.t * 0.45); jy = 1 - 0.03 * e * Math.cos(J.t * 0.7);
        if (++J.t > 50) v.jolt = null;
      }
      v.img.setPosition(pr.x + jx, pr.z - (pr.y ?? 0) - (moving ? Math.abs(Math.sin(t * 0.25)) * 2 : 0)).setAngle((moving ? Math.sin(t * 0.13) * 0.8 : 0) + ja)
        .setScale(v.s, v.s * jy);
      v.shadow?.setPosition(pr.x, pr.z - (pr.y ?? 0));
      moveGround(v.ground, pr.x, pr.z - (pr.y ?? 0));
      // its weight in the mud: a dark pool of shadow under the bed, and the two ruts its wheels
      // cut behind it, back to where it started rolling
      v.under ??= this.scene.add.ellipse(0, 0, pr.w * 1.05, 26, 0x000000, 0.55).setDepth(DEPTH.floor + 2);
      v.under.setPosition(pr.x, pr.z - 2);
      v.ruts ??= this.scene.add.graphics().setDepth(DEPTH.floor + 1.5);
      v.rutFrom ??= pr.x;
      if (Math.abs((v.rutTo ?? -1) - pr.x) > 2) {
        v.rutTo = pr.x;
        const from = Math.min(v.rutFrom, pr.x) - pr.w * 0.35;
        v.ruts.clear();
        for (const [dz, a] of [[-10, 0.45], [4, 0.6]]) {
          v.ruts.fillStyle(0x0a0806, a).fillRect(from, pr.z + dz - 3, pr.x - pr.w * 0.3 - from, 6);
          v.ruts.fillStyle(0x6a7a84, 0.12).fillRect(from, pr.z + dz - 3, pr.x - pr.w * 0.3 - from, 1.5); // (water in them)
        }
      }
      if (moving && Math.floor(t) % 6 === 0) {
        this.scene.gore.spawn({ x: pr.x - pr.w / 2 + 10, z: pr.z + 4, h: 4, vx: -rand(20, 70), vz: 0, vh: rand(20, 60), tint: 0x3a2e22, scale: rand(0.4, 0.8), decal: false, life: 30 });
      }
    }
  }

  // The convoy's team: two draught horses in harness ahead of the wagon (painted, SPRITES
  // 'horse-pull': 0-5 hauling, 6 standing, 7 rearing), their traces back to its front.
  // View only. Hauling, their steps follow the ground the wagon covers; brought up short
  // (a pine across the road), they rear, then stand blowing; wrecked, they break their
  // traces and bolt up the road (the stampede's gallop frames), fading out.
  horses(pr, v, mode) {
    const S = SPRITES['horse-pull'];
    if (!S) return;
    const sc = this.scene;
    if (!v.horses) {
      if (mode === 'gone' || mode === 'bolt') return;
      v.horses = [0, 1].map(() => sc.add.image(0, 0, S.key, 'f0').setOrigin(0.5, 1).setScale(HORSE.scale));
      v.traces = sc.add.graphics();
      v.horseRun = 0; v.horseX = pr.x; v.horseT = 0; v.horseMode = mode;
    }
    if (mode !== v.horseMode) { v.horseMode = mode; v.horseT = 0; }
    v.horseT++;
    const front = pr.x + pr.w * 0.5;
    const ws = pr.w / 200; // (the wagon's size against the one they were placed for)
    if (mode === 'gone') { v.horses.forEach((h) => h.setVisible(false)); v.traces.clear(); return; }
    v.traces.clear();
    if (mode === 'bolt') {
      // traces snapped: off up the road at a flat gallop, gone in a second and a half
      const k = v.horseT;
      const gallop = sc.textures.exists('horse-gallop-0');
      v.horses.forEach((h, i) => {
        if (k > 90) { h.setVisible(false); return; }
        const x = front + HORSE.ahead + 36 + i * (HORSE.step + 8) + k * k * 0.09 + k * 2;
        if (gallop) h.setTexture(`horse-gallop-${Math.floor(k * 0.35 + i * 3) % 6}`).setOrigin(0.5, 0.97).setScale(HORSE.gallop);
        else h.setTexture(S.key, `f${Math.floor(k / 4 + i * 2) % 6}`);
        h.setPosition(x, pr.z - HORSE.lift + i * HORSE.dz).setDepth(pr.z - HORSE.lift + i * HORSE.dz).setFlipX(false).setAlpha(Math.max(0, 1 - k / 90));
      });
      return;
    }
    v.horseRun += Math.abs(pr.x - v.horseX); v.horseX = pr.x;
    const y = pr.z - (pr.y ?? 0);
    v.horses.forEach((h, i) => {
      // (the far horse a step behind and up the road a little, the near one lower and ahead;
      // HORSE.lift: how far up the road from the wagon's feet the far one walks)
      const hz = y - HORSE.lift * ws + i * HORSE.dz;
      const hx = front + HORSE.ahead + i * HORSE.step;
      let cell = 6;
      const shy = pr.teamHit != null && this.scene.world.frame - pr.teamHit < 26 + i * 6; // (struck: they shy and rear in the traces)
      if (shy) cell = Math.floor((this.scene.world.frame - pr.teamHit + i * 5) / 9) % 2 ? 6 : 7;
      else if (mode === 'haul') cell = Math.floor(v.horseRun / 14 + i * 3) % 6;
      else if (mode === 'halted') cell = v.horseT < 50 + i * 12 ? (Math.floor((v.horseT + i * 9) / 18) % 2 ? 7 : 6) : 6;
      h.setTexture(S.key, `f${cell}`).setOrigin(0.5, 1).setScale(HORSE.scale).setVisible(true).setAlpha(1).setFlipX(false)
        .setPosition(hx, hz).setDepth(hz).setTint(i === 0 ? 0xb8bcc4 : 0xffffff);
      // the traces: collar to the wagon's front, sagging a little when they stand
      const sag = mode === 'haul' ? 2 : 6;
      const cx = hx - h.displayWidth * 0.12; const cy = hz - h.displayHeight * 0.55;
      v.traces.lineStyle(2.5, 0x15100c, 1).beginPath().moveTo(cx, cy);
      v.traces.lineTo((cx + front) / 2, (cy + y - 26 * ws) / 2 + sag).lineTo(front, y - 26 * ws).strokePath(); // (to the front axle)
    });
    v.traces.setDepth(y - 1);
  }

  update() {
    if (!this.chestHint) this.chestHint=this.scene.add.text(0,0,'',{fontFamily:FONT.ui,fontSize:'15px',color:'#ffe0a0',stroke:'#17100a',strokeThickness:4}).setOrigin(.5,1);
    const chest=this.stage.chestPrompt;
    this.chestHint.setVisible(!!chest && !chest.opened).setText(`${says('E','D-PAD UP')} · OPEN`);
    if(chest)this.chestHint.setPosition(chest.x,chest.z-(chest.y??0)-chest.h-10).setDepth(chest.z+100);
    this.siege.update();
    this.seamSmoke.update();
    this.gatesFoes.update();
    this.syncStacked();
    this.syncPairs();
    this.shatter.update((this.scene.viewDelta ?? this.scene.game.loop.delta));
    this.syncRolling();
    this.syncKicked();
    this.syncPickups();
    this.drawHazards();
  }
}
