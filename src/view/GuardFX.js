// GuardFX.js — How blocking, parrying, ripostes and guard breaks LOOK, SOUND and FEEL on
// screen (Nick, 2026-12-18: "an all-encompassing overhaul of the look, feel, readability and
// responsiveness of blocking, parrying, ripostes and guard breaks").
//
// View only: it hears the combat events (block, parry, guardBreak, hit, attackStart,
// riposteLunge) and reads the fighters, and never writes the simulation. Every number it
// uses is in config/guardFeel.js (GUARD.camera, GUARD.vfx, GUARD.audio).
//
// What it draws, all in the painted forge-steel palette (no flat neon shapes):
//   textures    made once on a canvas: a tapered hot SPARK STREAK, a ragged DUST PUFF, a
//               long-rayed CLASH STAR, a brushed crescent SHOCK RING, a steel SHARD, a
//               wood SPLINTER and a soft cross GLINT (makeTextures)
//   block       sparks thrown off the guard (hotter and angrier when stamina runs low),
//               dust off the heels as he slides, a kick of the camera with the blow
//   enemy guard a hero's blow on a raised enemy guard: a cold, dull spark and a shudder,
//               a clank, so it reads "only chip: kick him"
//   parry       freeze (the sim), clash star, a crescent shockwave thrown back at the man,
//               a fast spark burst, camera punch + zoom pulse, a ringing bell of steel
//   riposte     while primed: a gold aura on the hero, glints off his blade and embers off
//               his hands. Landing it: gold flash, crunch, the heaviest camera punch
//   guard break shattered-guard shards, a brief red flash, low heavy camera sway, a ring
//               of dazed stars over his head for as long as he's open
//   unblockable a crimson glint swelling on the weapon through the wind-up, a warning chime
//   the Mage   a standing arcane ward in front of him while he guards: shimmer on raise,
//               a ripple on each blow, cracks spreading across it as his stamina drains
//   arrows      a parried arrow bursts into splinters where it was turned
// Camera kicks are added to the follow AFTER the camera has followed (followupdate) and
// taken off again before the next follow, so they never drift the camera.

import { GUARD, guardLeft } from '../config/guardFeel.js';
import { DEPTH } from './depths.js';
import { playSfx, PARRY, DK } from '../core/Sfx.js';
import { voicePain } from '../core/Voices.js';
import { FX as STRIP_FX } from './stripImporter.js';

const V = GUARD.vfx;
const ADD = () => Phaser.BlendModes.ADD;
const rand = (a, b) => a + Math.random() * (b - a);
const GUARDING = new Set(['block', 'parry']);
// sound keys in GUARD.audio that are really a list of takes
const TAKES = { dkBodyBig: DK.bodyBig };

// ------------------------------------------------------------------ textures
// Painted at R x their size and drawn at 1/R, so they stay crisp at the game's full render
// scale (up to 3x: config/settings.js renderScale) instead of being blown up soft.
const R = 3;
const K = 1 / R;
function canvasTex(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const cv = document.createElement('canvas');
  cv.width = w * R; cv.height = h * R;
  const c = cv.getContext('2d');
  c.scale(R, R);
  draw(c, w, h);
  scene.textures.addCanvas(key, cv);
}

// THE PAINTED EFFECTS (ChatGPT, 2026-12-19, Nick: "have chat gpt do the art"): one atlas file
// (assets/fx/guard-fx-atlas.png, cut by tools/cut-guard-fx.py; one file for itch's file limit).
// block0-5 / parry0-5: a painted hit-spark animation, impact at the left of the frame, the burst
// flying right. shardN, dust0-1, splinter, stun: the bits. Every piece is painted at 3x the size
// it's drawn (R). Without the atlas, the code-drawn textures below stand in.
export const GUARD_ATLAS = {
  block0: [0, 0, 362, 362],
  block1: [364, 0, 362, 362],
  block2: [728, 0, 362, 362],
  block3: [1092, 0, 362, 362],
  block4: [1456, 0, 362, 362],
  block5: [0, 364, 362, 362],
  dust0: [978, 728, 192, 77],
  dust1: [728, 728, 150, 98],
  parry0: [364, 364, 362, 362],
  parry1: [728, 364, 362, 362],
  parry2: [1092, 364, 362, 362],
  parry3: [1456, 364, 362, 362],
  parry4: [0, 728, 362, 362],
  parry5: [364, 728, 362, 362],
  shard0: [1172, 728, 54, 70],
  shard1: [1228, 728, 48, 69],
  shard2: [1278, 728, 54, 39],
  shard3: [1334, 728, 96, 32],
  shard4: [1536, 728, 96, 28],
  shard5: [1634, 728, 54, 28],
  splinter: [1432, 728, 102, 29],
  stun: [880, 728, 96, 92],
};
export const ATLAS_KEY = 'guard-fx-atlas';
function addAtlasFrames(scene) {
  if (!scene.textures.exists(ATLAS_KEY)) return false;
  const tex = scene.textures.get(ATLAS_KEY);
  for (const [name, [x, y, w, h]] of Object.entries(GUARD_ATLAS)) if (!tex.has(name)) tex.add(name, 0, x, y, w, h);
  return Object.keys(GUARD_ATLAS).length > 0;
}

export function makeGuardTextures(scene) {
  // SPARK STREAK: a tapered sliver of hot steel, white-hot head on the right, amber body,
  // a ragged ember tail (origin at the head: it trails behind its flight)
  canvasTex(scene, 'gfx-streak', 72, 12, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(229,116,42,0)');
    g.addColorStop(0.45, 'rgba(240,150,60,0.55)');
    g.addColorStop(0.8, 'rgba(255,214,140,0.95)');
    g.addColorStop(1, 'rgba(255,250,235,1)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, h / 2);
    c.quadraticCurveTo(w * 0.6, h * 0.18, w - 3, h * 0.25);
    c.quadraticCurveTo(w + 1, h / 2, w - 3, h * 0.75);
    c.quadraticCurveTo(w * 0.6, h * 0.82, 0, h / 2);
    c.fill();
    // a hot core line and a few flecks broken off the tail
    c.fillStyle = 'rgba(255,255,248,0.9)';
    c.fillRect(w * 0.62, h / 2 - 1, w * 0.36, 2);
    for (let i = 0; i < 7; i++) { c.fillStyle = `rgba(255,${170 + i * 10},90,${0.25 + Math.random() * 0.35})`; c.fillRect(Math.random() * w * 0.5, h / 2 + (Math.random() - 0.5) * 4, 2, 1); }
  });
  // DUST PUFF: overlapping soft blobs, eaten at the edges, pale (tinted to the floor)
  canvasTex(scene, 'gfx-dust', 64, 48, (c, w, h) => {
    for (let i = 0; i < 9; i++) {
      const x = w / 2 + (Math.random() - 0.5) * w * 0.45, y = h * 0.6 + (Math.random() - 0.5) * h * 0.35, r = rand(9, 18);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(240,232,215,0.42)');
      g.addColorStop(0.6, 'rgba(220,208,186,0.22)');
      g.addColorStop(1, 'rgba(220,208,186,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(0,0,0,${Math.random() * 0.6})`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, rand(1, 3.5), 0, Math.PI * 2); c.fill(); }
  });
  // CLASH STAR: long horizontal rays, shorter diagonals, a burning core
  canvasTex(scene, 'gfx-star', 160, 160, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    const ray = (ang, len, wid, a) => {
      c.save(); c.translate(cx, cy); c.rotate(ang);
      const g = c.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, `rgba(255,252,240,${a})`); g.addColorStop(0.5, `rgba(255,226,170,${a * 0.6})`); g.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(0, -wid); c.quadraticCurveTo(len * 0.4, -wid * 0.35, len, 0); c.quadraticCurveTo(len * 0.4, wid * 0.35, 0, wid); c.fill();
      c.restore();
    };
    ray(0, 78, 7, 1); ray(Math.PI, 78, 7, 1);
    ray(Math.PI / 2, 46, 5, 0.85); ray(-Math.PI / 2, 46, 5, 0.85);
    for (const a of [0.7, 2.45, 3.85, 5.55]) ray(a, 30, 3, 0.6);
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 30);
    g.addColorStop(0, 'rgba(255,255,250,1)'); g.addColorStop(0.35, 'rgba(255,236,190,0.75)'); g.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 30, 0, Math.PI * 2); c.fill();
  });
  // SHOCK RING: a crescent of brush strokes, heavy at the front (+x), feathering to the back
  canvasTex(scene, 'gfx-ring', 160, 160, (c, w, h) => {
    const cx = w / 2, cy = h / 2, R = 66;
    c.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const a0 = rand(-Math.PI, Math.PI);
      const front = Math.max(0, Math.cos(a0));
      const len = rand(0.12, 0.35) * (0.5 + front);
      const r = R + rand(-4, 4);
      c.strokeStyle = `rgba(255,${226 + Math.floor(Math.random() * 29)},${180 + Math.floor(Math.random() * 60)},${0.12 + 0.75 * front * Math.random()})`;
      c.lineWidth = 1 + 5 * front * Math.random();
      c.beginPath(); c.arc(cx, cy, r, a0, a0 + len); c.stroke();
    }
  });
  // SHARD: a broken sliver of steel (or the ward's glass): dark body, one bright lit edge
  canvasTex(scene, 'gfx-shard', 30, 14, (c) => {
    c.fillStyle = 'rgba(92,98,112,0.97)';
    c.beginPath(); c.moveTo(0, 8); c.lineTo(9, 2); c.lineTo(30, 5); c.lineTo(19, 9); c.lineTo(11, 13); c.closePath(); c.fill();
    c.fillStyle = 'rgba(150,158,172,0.95)';
    c.beginPath(); c.moveTo(9, 2); c.lineTo(30, 5); c.lineTo(17, 6); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,250,236,1)'; c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(0, 8); c.lineTo(9, 2); c.lineTo(30, 5); c.stroke();
  });
  // SPLINTER: a torn sliver of arrow shaft
  canvasTex(scene, 'gfx-splinter', 34, 8, (c) => {
    c.fillStyle = 'rgba(196,150,96,1)';
    c.beginPath(); c.moveTo(0, 4); c.lineTo(8, 2); c.lineTo(20, 3); c.lineTo(34, 4); c.lineTo(22, 6); c.lineTo(9, 6); c.closePath(); c.fill();
    c.fillStyle = 'rgba(250,225,180,0.9)'; c.fillRect(6, 3, 18, 1);
  });
  // VIGNETTE: clear in the middle, deep red at the edges (stretched over the screen)
  canvasTex(scene, 'gfx-vignette', 96, 54, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, 'rgba(150,8,6,0)');
    g.addColorStop(0.45, 'rgba(170,12,8,0.3)');
    g.addColorStop(0.8, 'rgba(140,6,4,0.8)');
    g.addColorStop(1, 'rgba(70,0,0,1)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  // GLINT: a thin bright cross in a soft halo
  canvasTex(scene, 'gfx-glint', 64, 64, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, 20);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.4, 'rgba(255,250,235,0.3)'); g.addColorStop(1, 'rgba(255,250,235,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 20, 0, Math.PI * 2); c.fill();
    const bar = (ang, len, wid) => {
      c.save(); c.translate(cx, cy); c.rotate(ang);
      const lg = c.createLinearGradient(-len, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = lg; c.beginPath(); c.moveTo(-len, 0); c.quadraticCurveTo(0, -wid, len, 0); c.quadraticCurveTo(0, wid, -len, 0); c.fill();
      c.restore();
    };
    bar(0, 31, 3); bar(Math.PI / 2, 22, 2.4);
  });
}

// ------------------------------------------------------------------ the module
const mixTint = (a, b, k) => {
  const c = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return (c(16) << 16) | (c(8) << 8) | c(0);
};

export class GuardFX {
  constructor(scene) {
    this.scene = scene;
    makeGuardTextures(scene);
    this.painted = addAtlasFrames(scene);
    this.shardFrames = Object.keys(GUARD_ATLAS).filter((k) => k.startsWith('shard'));
    this.bits = [];            // live particles
    this.impacts = [];         // live painted hit-sparks
    this.kicks = [];           // live camera kicks
    this.applied = null;       // the offset put on the camera this frame (taken off next)
    this.guardHits = new Map(); // fighter id -> { at, dir, kind } (the hero's brace, the enemy's shudder)
    this.breaks = new Map();    // fighter id -> real ms his guard broke (red flash, recoil)
    this.stuns = new Map();     // fighter id -> [stars]
    this.prev = new Map();      // fighter id -> last state seen
    this.parryStart = new Map(); // fighter id -> ms his parry press began
    this.ward = new Map();      // mage id -> { img, cracks: Graphics, seed, hitAt }
    this.nextGlint = new Map();  // hero id -> ms of the next riposte glint
    this.nextStrain = new Map(); // hero id -> ms of the next strain spark
    this.warnings = new Set();
    // a red wash over the screen on a broken guard (fixed to the camera)
    this.redWash = scene.add.rectangle(480, 270, 6000, 6000, 0xb01010, 0).setScrollFactor(0).setDepth(DEPTH.popups + 5).setOrigin(0.5);
    // a red vignette that pulses at the screen's edges while a hero's guard is about to cave
    this.vignette = scene.add.image(0, 0, 'gfx-vignette').setScrollFactor(0).setOrigin(0).setDepth(DEPTH.popups + 4).setAlpha(0);
    this.fitVignette();
    const cam = scene.cameras.main;
    this.onFollow = () => this.applyCamera();
    cam.on('followupdate', this.onFollow);
    this.cam = cam;

    const ev = scene.world.events;
    ev.on('block', (e) => this.block(e));
    ev.on('parry', (e) => this.parry(e));
    ev.on('guardBreak', (e) => this.guardBreak(e));
    ev.on('hit', (e) => { if (e.riposte) this.riposte(e); });
    ev.on('attackStart', (e) => this.attackStart(e));
    ev.on('riposteLunge', ({ fighter }) => this.sound([[DK.whoosh, 0.55, -300, 120]], fighter));
  }

  destroy() {
    this.cam?.off?.('followupdate', this.onFollow);
    for (const b of this.bits) b.img.destroy();
    for (const m of this.impacts) m.img.destroy();
    for (const s of this.stuns.values()) for (const i of s) i.destroy();
    for (const w of this.ward.values()) { w.img.destroy(); w.cracks.destroy(); }
    this.redWash.destroy();
    this.vignette.destroy();
  }

  fitVignette() {
    const cam = this.scene.cameras.main;
    // (scrollFactor 0 images are drawn through the zoom about the screen centre)
    const z = cam.zoom || 1, w = cam.width / z, h = cam.height / z;
    this.vignette.setPosition(cam.width / 2 - w / 2, cam.height / 2 - h / 2).setDisplaySize(w, h);
  }

  // NEAR BREAKING: the edges of the screen pulse red while a hero guards on almost no stamina
  updateDanger(fighters, now) {
    let worst = 0;
    for (const f of fighters) {
      if (f.team !== 'player' || !f.alive || !GUARDING.has(f.state)) continue;
      const share = guardLeft(f);
      if (share < GUARD.dangerBelow) worst = Math.max(worst, 1 - share / GUARD.dangerBelow);
    }
    const D = GUARD.dangerVignette;
    const target = worst > 0 ? D.alpha * (0.55 + 0.45 * worst) * (0.6 + 0.4 * Math.sin(now / D.pulseMs * Math.PI * 2)) : 0;
    const a = this.vignette.alpha;
    this.vignette.setAlpha(a + (target - a) * (target > a ? 0.5 : 0.15));
    if (this.vignette.alpha > 0.005) this.fitVignette();
  }


  // ---------------------------------------------------------------- helpers
  now() { return this.scene.time.now; }

  // gamepad rumble for a defensive moment a hero is in (GUARD.rumble: [strong, weak, ms])
  rumble(kind, ...who) {
    if (!who.some((f) => f?.team === 'player')) return;
    const r = GUARD.rumble[kind];
    if (r) this.scene.rumble?.(r[0], r[1], r[2]);
  }

  sound(layers, near, at = near) {
    const loud = !near || near.team === 'player' ? 1 : 0.6;
    for (const [key, vol, pitch, spread] of layers) {
      playSfx(this.scene, TAKES[key] ?? key, { x: at, volume: vol * loud, pitch, spread, minGapMs: 30 });
    }
  }

  // where his weapon / guard sits on screen
  guardPoint(f, up = 0.64) {
    const b = f.stats.body ?? { w: 40, h: 100 };
    const hover = f.stats.hover ? f.stats.hover.height ?? 0 : 0;
    return { x: f.x + f.facing * b.w * 0.42, y: f.z - f.h - hover - b.h * up };
  }

  bit(o) {
    const img = (o.frame ? this.scene.add.image(o.x, o.y, ATLAS_KEY, o.frame) : this.scene.add.image(o.x, o.y, o.tex)).setDepth(o.depth ?? DEPTH.popups - 3).setTint(o.tint ?? 0xffffff);
    if (o.add !== false) img.setBlendMode(ADD());
    if (o.origin) img.setOrigin(o.origin[0], o.origin[1]);
    img.setScale((o.scale ?? 1) * (o.tex === 'dot' ? 1 : K));
    img.setAlpha(o.alpha ?? 1);
    const b = { img, x: o.x, y: o.y, vx: o.vx ?? 0, vy: o.vy ?? 0, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 300, age: 0,
      align: !!o.align, scale: (o.scale ?? 1) * (o.tex === 'dot' ? 1 : K), grow: o.grow ?? 0, alpha: o.alpha ?? 1, spin: o.spin ?? 0, stretch: o.stretch ?? 0, floor: o.floor ?? null, rest: o.rest ?? 0, cool: o.cool ?? null };
    if (b.cool) img.setTint(b.cool[0]);
    this.bits.push(b);
    return b;
  }

  // a burst of hot streaks from (x, y): dir = the side they're thrown to (+1 / -1),
  // spread = how wide a fan (radians), up = bias upward
  sparks(x, y, n, { dir = 1, speed = [260, 620], spread = 1.3, up = 0.35, tint = [V.sparkHot, V.sparkWarm, V.sparkEmber], scale = 1, life = [140, 320], floor = null } = {}) {
    const S = V.sparkScale * scale;
    for (let i = 0; i < n; i++) {
      const base = dir > 0 ? 0 : Math.PI;
      const a = base + (Math.random() - 0.5) * spread - up * (dir > 0 ? 1 : -1) * Math.random();
      const v = rand(speed[0], speed[1]);
      this.bit({
        tex: 'gfx-streak', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 900, drag: 2.2, align: true, origin: [1, 0.5],
        scale: rand(0.35, 0.75) * S, stretch: 0.0016, tint: tint[Math.floor(Math.random() * tint.length)], life: rand(life[0], life[1]), floor,
      });
    }
  }

  dust(x, z, n, dir, scale = 1) {
    for (let i = 0; i < n; i++) {
      this.bit({
        tex: 'gfx-dust', frame: this.painted ? (Math.random() < 0.5 ? 'dust0' : 'dust1') : null, x: x + rand(-6, 6), y: z - rand(0, 4), vx: dir * rand(40, 140), vy: rand(-40, -10), drag: 3,
        scale: rand(0.35, 0.6) * V.dustScale * scale, grow: 1.6, tint: V.dust, add: false, alpha: rand(0.55, 0.8), life: rand(320, 520), depth: z + 0.5,
      });
    }
  }

  ring(x, y, dir, { tint = 0xffffff, scale = 1, ms = V.parryRing.ms, growTo = V.parryRing.growTo, squash = 0.62 } = {}) {
    const img = this.scene.add.image(x, y, 'gfx-ring').setDepth(DEPTH.popups - 2).setBlendMode(ADD()).setTint(tint)
      .setScale(0.12 * scale * K, 0.12 * scale * squash * K).setFlipX(dir < 0);
    this.scene.tweens.add({ targets: img, scaleX: growTo * 0.3 * scale * V.ringScale * K, scaleY: growTo * 0.3 * scale * squash * V.ringScale * K, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
  }

  // THE PAINTED HIT-SPARK (block / parry, 6 frames): impact at (x, y), the burst thrown `dir`
  // (+1 right). width: px across on screen. Returns false without the atlas.
  impact(kind, x, y, dir, { width = 90, tint = 0xffffff, frameMs = V.impactFrameMs, alpha = 1 } = {}) {
    if (!this.painted || !GUARD_ATLAS[`${kind}0`]) return false;
    const fw = GUARD_ATLAS[`${kind}0`][2];
    const img = this.scene.add.image(x, y, ATLAS_KEY, `${kind}0`).setDepth(DEPTH.popups - 1).setTint(tint)
      .setOrigin(dir < 0 ? 1 - V.impactOrigin[kind][0] : V.impactOrigin[kind][0], V.impactOrigin[kind][1]).setFlipX(dir < 0)
      .setScale(width / fw).setAlpha(alpha).setAngle(rand(-8, 8));
    if (V.impactAdd) img.setBlendMode(ADD());
    this.impacts.push({ img, kind, t0: this.now(), frameMs });
    return true;
  }

  star(x, y, { tint = 0xffffff, size = 1, ms = V.clashStar.ms, angle = 0 } = {}) {
    const s = 0.45 * size * V.clashStar.size * K;
    const img = this.scene.add.image(x, y, 'gfx-star').setDepth(DEPTH.popups - 1).setBlendMode(ADD()).setTint(tint).setScale(s * 0.4).setAngle(angle);
    this.scene.tweens.add({ targets: img, scale: s, duration: ms * 0.3, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: img, alpha: 0, scaleY: s * 0.3, delay: ms * 0.35, duration: ms * 0.65, ease: 'Quad.easeIn', onComplete: () => img.destroy() });
  }

  glint(x, y, { tint = 0xffffff, size = 0.6, ms = 220, depth = DEPTH.popups - 1 } = {}) {
    const img = this.scene.add.image(x, y, 'gfx-glint').setDepth(depth).setBlendMode(ADD()).setTint(tint).setScale(0.1 * K).setAngle(rand(-10, 10));
    this.scene.tweens.add({ targets: img, scale: size * K, angle: img.angle + 35, duration: ms * 0.4, ease: 'Back.easeOut',
      onComplete: () => this.scene.tweens.add({ targets: img, scale: 0.05 * K, alpha: 0, duration: ms * 0.6, ease: 'Quad.easeIn', onComplete: () => img.destroy() }) });
    return img;
  }

  shards(x, y, n, dir, { tint = 0xffffff, speed = [220, 520], floor = null } = {}) {
    for (let i = 0; i < n; i++) {
      const a = (dir > 0 ? 0 : Math.PI) + rand(-1.4, 1.4) - 0.5 * (dir > 0 ? 1 : -1);
      const v = rand(speed[0], speed[1]);
      const frame = this.painted && this.shardFrames.length ? this.shardFrames[Math.floor(Math.random() * this.shardFrames.length)] : null;
      this.bit({ tex: 'gfx-shard', frame, x: x + rand(-6, 6), y: y + rand(-8, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 1100, drag: 1.2,
        scale: rand(0.45, 0.85), spin: rand(-14, 14), tint, add: false, life: rand(300, 460), floor });
    }
  }

  // ---------------------------------------------------------------- camera
  // a shove of the view (dx, dy px) springing back over ms; low: a slow heavy sway
  kick(dx, dy, ms, low = null) {
    if (!(this.scene.cameras.main && (dx || dy || low))) return;
    this.kicks.push({ dx, dy, ms: Math.max(40, ms), t0: this.now(), low });
  }

  zoomPulse(z, inMs, outMs) {
    const sc = this.scene, cam = sc.cameras.main, base = sc.baseZoom ?? 1;
    if (!z || Math.abs(cam.zoom - base) > base * 0.012) return; // (a story camera has the zoom: leave it)
    cam.zoomTo(base * z, inMs, 'Quad.easeOut', true);
    sc.time.delayedCall(inMs + 20, () => { if (sc.sys.isActive()) cam.zoomTo(base, outMs, 'Sine.easeOut', true); });
  }

  camera(name, dir) {
    const C = GUARD.camera[name];
    if (!C) return;
    this.kick(dir * C.kickPx, -C.kickPx * 0.25, C.kickMs, C.lowPx ? { px: C.lowPx, hz: C.lowHz, ms: C.lowMs } : null);
    if (C.shake) this.scene.fx?.shake(C.shake, Math.round(C.shakeMs * 60 / 1000));
    if (C.zoom) this.zoomPulse(C.zoom, C.zoomInMs, C.zoomOutMs);
  }

  // the camera has just followed: lay this frame's kicks on top (clamped to its bounds)
  applyCamera() {
    const cam = this.scene.cameras.main;
    const t = this.now();
    let ox = 0, oy = 0;
    for (let i = this.kicks.length - 1; i >= 0; i--) {
      const k = this.kicks[i];
      const age = t - k.t0;
      const total = Math.max(k.ms, k.low?.ms ?? 0);
      if (age > total) { this.kicks.splice(i, 1); continue; }
      if (age <= k.ms) {
        const u = age / k.ms;
        const amp = Math.min(1, age / 18) * Math.exp(-u * 4) * Math.cos(u * Math.PI * 1.2);
        ox += k.dx * amp; oy += k.dy * amp;
      }
      if (k.low && age <= k.low.ms) {
        const d = Math.exp(-age / (k.low.ms * 0.4));
        const w = Math.sin(age / 1000 * Math.PI * 2 * k.low.hz);
        oy += k.low.px * d * w; ox += k.low.px * 0.55 * d * Math.sin(age / 1000 * Math.PI * 2 * k.low.hz * 0.7 + 1);
      }
    }
    if (!ox && !oy) { this.applied = null; return; }
    const x0 = cam.scrollX, y0 = cam.scrollY;
    cam.scrollX = cam.useBounds ? cam.clampX(x0 + ox) : x0 + ox;
    cam.scrollY = cam.useBounds ? cam.clampY(y0 + oy) : y0 + oy;
    this.applied = { x: cam.scrollX - x0, y: cam.scrollY - y0 };
  }

  // ---------------------------------------------------------------- events
  block(e) {
    const def = e.defender, att = e.attacker;
    if (!def) return;
    const dir = e.dir || 1;               // the way the blow travelled
    const y = e.z - e.h;
    this.guardHits.set(def.id, { at: this.now(), dir, strain: !!e.strain, kind: def.team === 'player' ? 'hero' : 'enemy' });
    if (def.team !== 'player') {
      // a hero's blow on an enemy's raised guard: cold, dull, going nowhere: kick him
      if (!this.impact('block', e.x, y, -dir, { width: V.impact.enemyGuard, tint: V.enemyGuard, alpha: 0.85 }))
        this.sparks(e.x, y, 5, { dir: -dir, speed: [140, 320], spread: 1.6, tint: [V.enemyGuard, 0xffffff, 0x9aa8bc], scale: 0.7, life: [90, 180] });
      this.glint(e.x, y, { tint: V.enemyGuard, size: 0.45, ms: 160 });
      if (att?.team === 'player') this.sound(GUARD.audio.enemyGuard, att);
      this.kick(-dir * 2, 0, 90);
      this.rumble('block', att);
      return;
    }
    const id = def.stats.id;
    const strain = !!e.strain;
    const tint = strain ? [V.strainHot, V.strainEmber, V.sparkHot] : [V.sparkHot, V.sparkWarm, V.sparkEmber];
    const n = Math.round(V.blockSparks * (strain ? 1.6 : 1) * (id === 'warrior' ? 1.2 : id === 'rogue' ? 0.7 : 1));
    // sparks thrown back off the steel, the way the man came from (a fan, some low)
    if (id !== 'mage') {
      // the painted hit-spark off the steel (a few loose sparks on top), else the code-drawn fan
      if (this.impact('block', e.x, y, -dir, { width: strain ? V.impact.blockStrain : V.impact.block, tint: strain ? 0xffd2b0 : 0xffffff }))
        this.sparks(e.x, y, Math.round(n * 0.35), { dir: -dir, spread: 1.6, tint, scale: 0.8, floor: e.z });
      else this.sparks(e.x, y, n, { dir: -dir, spread: strain ? 2.2 : 1.5, tint, scale: id === 'warrior' ? 1.1 : 0.85, floor: e.z });
    }
    else this.sparks(e.x, y, Math.round(n * 0.6), { dir: -dir, tint: [V.ward, 0xffe2a8, V.sparkHot], scale: 0.7, speed: [160, 380], floor: e.z });
    // planted heels digging in: dust off the back foot (Rurik heaviest)
    if (!def.stats.hover) this.dust(def.x - def.facing * 10, def.z, id === 'warrior' ? 3 : 2, dir, id === 'warrior' ? 1.1 : 0.8);
    this.camera('block', dir);
    this.rumble(strain ? 'blockStrain' : 'block', def);
    this.sound(id === 'mage' ? GUARD.audio.blockMage : id === 'warrior' ? GUARD.audio.blockRurik : id === 'rogue' ? [] : GUARD.audio.blockOther, def);
    if (strain) this.sound(GUARD.audio.strainCreak, def);
    const w = this.ward.get(def.id);
    if (w) w.hitAt = this.now();
    // an enemy's blade jarred back off the guard: his grunt now and then
    if (e.rebound && att && Math.random() < 0.45) voicePain(this.scene, att, { big: false });
  }

  parry(e) {
    const def = e.defender, att = e.attacker;
    const dir = e.dir || 1;
    const y = e.z - e.h;
    if (e.projectile) {
      // an arrow knocked aside: it bursts into splinters where it was turned
      for (let i = 0; i < V.arrowSplinters; i++) {
        const a = (dir > 0 ? Math.PI : 0) + rand(-1.1, 1.1);
        const v = rand(160, 420);
        this.bit({ tex: 'gfx-splinter', frame: this.painted ? 'splinter' : null, x: e.x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, g: 1000, drag: 1.4, spin: rand(-18, 18),
          scale: rand(0.4, 0.8), add: false, life: rand(300, 520), floor: e.z });
      }
      this.star(e.x, y, { tint: 0xfff2d8, size: 0.6 });
      this.sparks(e.x, y, 8, { dir: -dir, scale: 0.7 });
      this.camera('block', dir);
      this.rumble('block', def);
      this.sound([['parryRing', 0.55, 300, 120]], def);
      return;
    }
    // freeze (the sim) — the clash star burning between them, a crescent of force thrown
    // back at him, a fast spray of hot steel
    if (this.impact('parry', e.x, y, -dir, { width: V.impact.parry })) {
      this.sparks(e.x, y, Math.round(V.parrySparks * 0.5), { dir: -dir, speed: [420, 900], spread: 1.9, up: 0.5, scale: 0.9, floor: e.z });
    } else {
      this.star(e.x, y, { tint: 0xfff6e6, size: 1.15 });
      this.ring(e.x, y, -dir, { tint: 0xfff0d2 });
      this.sparks(e.x, y, V.parrySparks, { dir: -dir, speed: [420, 900], spread: 1.9, up: 0.5, scale: 1.05, floor: e.z });
    }
    this.sparks(e.x, y, Math.round(V.parrySparks * 0.35), { dir, speed: [200, 420], spread: 1.2, scale: 0.7, floor: e.z });
    this.camera('parry', -dir);
    this.rumble('parry', def, att);
    this.sound(GUARD.audio.parry, def);
    playSfx(this.scene, PARRY, { x: def, volume: 0.85, spread: 80, minGapMs: 40 }); // (one of Nick's own parries on top)
    if (att && att.team !== 'player') voicePain(this.scene, att, { big: true });
    if (def && !def.stats.hover) this.dust(def.x - def.facing * 8, def.z, 2, dir, 0.7);
    const w = def && this.ward.get(def.id);
    if (w) w.hitAt = this.now();
  }

  guardBreak(e) {
    const def = e.defender;
    if (!def) return;
    const dir = e.dir || 1;
    const y = e.z - e.h;
    const p = this.guardPoint(def);
    this.breaks.set(def.id, this.now());
    // the guard flies apart: shards (glass-amber off the Mage's ward, steel off a blade)
    const mage = def.stats.id === 'mage';
    this.shards(p.x, p.y, V.breakShards, dir, { tint: mage ? 0xffc98a : 0xffffff, floor: def.z });
    this.sparks(e.x, y, e.guardKick ? V.guardKickSparks : 12, { dir, speed: [300, 760], spread: 2.4, tint: [V.sparkHot, V.strainHot, V.sparkWarm], floor: def.z });
    if (!this.impact('parry', e.x, y, dir, { width: V.impact.guardBreak, tint: e.guardKick ? 0xfff2d8 : 0xffc8a0 }))
      this.star(e.x, y, { tint: e.guardKick ? 0xfff2d8 : 0xffd2b0, size: e.guardKick ? 1.1 : 0.9 });
    this.dust(def.x, def.z, 4, dir, 1.1);
    if (e.guardKick) {
      this.camera('guardKick', dir);
      if (!this.painted) this.ring(e.x, y, dir, { tint: 0xffe6c0, scale: 1.1 });
    } else this.camera('guardBreak', dir);
    this.rumble(def.team === 'player' ? 'guardBreakHero' : e.guardKick ? 'guardKick' : 'guardBreakEnemy', def, e.attacker);
    // a brief red wash when it's a hero's guard that went
    if (def.team === 'player') {
      this.redWash.setAlpha(0.16);
      this.scene.tweens.killTweensOf(this.redWash);
      this.scene.tweens.add({ targets: this.redWash, alpha: 0, duration: 260, ease: 'Quad.easeOut' });
    }
    this.sound(GUARD.audio.guardBreak, def.team === 'player' ? def : e.attacker);
    const w = this.ward.get(def.id);
    if (w) this.dropWard(def.id, true);
    if (def.team !== 'player') voicePain(this.scene, def, { big: true });
  }

  riposte(e) {
    const att = e.attacker;
    const dir = e.dir || 1;
    const y = e.z - e.h;
    if (!this.impact('parry', e.x, y, dir, { width: V.impact.riposte, tint: 0xffe2a8 })) {
      this.star(e.x, y, { tint: V.riposteGold, size: 1.35, ms: 200 });
      this.ring(e.x, y, dir, { tint: V.riposteGold, scale: 1.2, ms: 300 });
    }
    this.sparks(e.x, y, 18, { dir, speed: [380, 880], spread: 1.8, tint: [V.sparkHot, V.riposteGold, V.sparkWarm], floor: e.z });
    this.camera('riposte', dir);
    this.rumble('riposte', att);
    this.sound(GUARD.audio.riposte, att);
    // a riposte that kills: a short slow-motion beat on the finishing blow
    if (e.defender && e.defender.health <= 0) this.scene.slowmo?.(GUARD.riposteKillSlowmo.scale, GUARD.riposteKillSlowmo.ms);
    this.nextGlint.delete(att?.id);
  }

  attackStart({ fighter: f, move }) {
    if (!move?.unblockable || f.team === 'player' || !f.alive) return;
    // UNBLOCKABLE: a crimson glint swelling on his weapon through the wind-up, and a
    // warning chime: don't hold block, get out of the way
    const startupMs = Math.max(250, (move.startup ?? 30) * 1000 / 60);
    const p = this.guardPoint(f, 0.8);
    const img = this.scene.add.image(p.x, p.y, 'gfx-glint').setDepth(DEPTH.popups - 1).setBlendMode(ADD()).setTint(V.danger).setScale(0.2 * K);
    const core = this.scene.add.image(p.x, p.y, 'gfx-glint').setDepth(DEPTH.popups - 1).setBlendMode(ADD()).setTint(0xffe8e0).setScale(0.1 * K);
    const t0 = this.now();
    this.warnings.add({ f, move, img, core, t0, ms: startupMs });
    this.sound(GUARD.audio.warnChime, null, f);
    if ((this.scene.world?.fighters ?? []).some((h) => h.team === 'player' && h.alive && Math.abs(h.x - f.x) < 420)) this.rumble('unblockable', { team: 'player' });
    // a crimson ring on the floor under him
    // (two crescents back to back close it)
    for (const back of [false, true]) {
      const ring = this.scene.add.image(f.x, f.z, 'gfx-ring').setDepth(f.z - 0.5).setBlendMode(ADD()).setTint(V.danger).setFlipX(back).setScale(0.3 * K, 0.1 * K);
      this.scene.tweens.add({ targets: ring, scaleX: 1.2 * K, scaleY: 0.32 * K, alpha: { from: 0.9, to: 0 }, duration: startupMs, ease: 'Quad.easeIn', onComplete: () => ring.destroy() });
    }
  }

  // ---------------------------------------------------------------- the hero's look
  // What view/GuardPose.js asks for: the last blow on his guard and when his guard broke
  lastGuardHit(f) { return this.guardHits.get(f.id) ?? null; }
  brokeAt(f) { return this.breaks.get(f.id) ?? null; }
  parryBegan(f) { return this.parryStart.get(f.id) ?? null; }
  ripostePrimed(f) {
    const r = f.riposte;
    return !!(r && f.world && f.world.frame <= r.until && r.target?.alive);
  }

  // ---------------------------------------------------------------- per frame
  update(delta) {
    // last frame's camera kick comes off before the camera follows again
    if (this.applied) {
      const cam = this.scene.cameras.main;
      cam.scrollX -= this.applied.x; cam.scrollY -= this.applied.y;
      this.applied = null;
    }
    const dt = Math.min(delta, 50) / 1000;
    this.updateBits(dt);
    // the painted hit-sparks step through their frames by the clock (a hitch skips, never stalls)
    for (let i = this.impacts.length - 1; i >= 0; i--) {
      const m = this.impacts[i];
      const k = Math.floor((this.now() - m.t0) / m.frameMs);
      if (k > 5 || !m.img.active) { m.img.destroy(); this.impacts.splice(i, 1); continue; }
      m.img.setFrame(`${m.kind}${k}`);
    }
    const now = this.now();
    const fighters = this.scene.world?.fighters ?? [];
    for (const f of fighters) this.watch(f, now);
    // anyone gone: drop what we hold on him
    for (const id of this.stuns.keys()) if (!fighters.some((f) => f.id === id && f.state === 'guardBreak' && f.alive)) this.dropStun(id);
    for (const id of this.ward.keys()) if (!fighters.some((f) => f.id === id && GUARDING.has(f.state) && f.alive)) this.dropWard(id, false);
    this.updateWarnings(now);
    this.updateDanger(fighters, now);
  }

  updateBits(dt) {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.age += dt * 1000;
      if (b.age >= b.life || !b.img.active) { b.img.destroy(); this.bits.splice(i, 1); continue; }
      const k = Math.exp(-b.drag * dt);
      b.vx *= k; b.vy = b.vy * k + b.g * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      // a chip bounces, lies where it stops for `rest` ms, and cools as it goes
      if (b.cool && b.age < 900) b.img.setTint(mixTint(b.cool[0], b.cool[1], Math.min(1, b.age / 700)));
      if (b.rest && b.floor != null && b.y > b.floor && b.vy > 0) {
        b.y = b.floor; b.vx *= 0.45; b.spin *= 0.4; b.life = b.age + b.rest;
        if (b.vy > 90) b.vy *= -0.34; else { b.vx = b.vy = b.g = b.spin = 0; b.rest = 0; b.floor = null; b.img.setDepth(DEPTH.decals + 2); }
      } else
      // a spark hitting the floor skips once and dies
      if (b.floor != null && b.y > b.floor && b.vy > 0) { b.y = b.floor; b.vy *= -0.3; b.vx *= 0.5; b.life = Math.min(b.life, b.age + 90); }
      const u = b.age / b.life;
      b.img.setPosition(b.x, b.y);
      if (b.align) {
        const sp = Math.hypot(b.vx, b.vy);
        b.img.rotation = Math.atan2(b.vy, b.vx);
        b.img.setScale(b.scale * (0.6 + sp * (b.stretch || 0.001)) * (1 - u * 0.5), b.scale * (1 - u * 0.6));
      } else {
        if (b.spin) b.img.angle += b.spin * dt * 60;
        if (b.grow) b.img.setScale(b.scale * (1 + b.grow * u));
      }
      b.img.setAlpha(b.alpha * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3));
    }
  }

  watch(f, now) {
    const st = f.state;
    const was = this.prev.get(f.id);
    if (st !== was) {
      this.prev.set(f.id, st);
      if (st === 'parry' && f.team === 'player') this.parryRaise(f, now);
      if (st === 'block' && f.team !== 'player' && f.alive) this.enemyGuardUp(f);
      if (st === 'guardBreak' && f.alive) this.startStun(f);
    }
    if (st === 'guardBreak') this.moveStun(f, now);
    if (f.team !== 'player' || !f.alive) return;
    if (f.stats.id === 'mage' && GUARDING.has(st)) this.updateWard(f, now);
    // the riposte primed: a gold aura (view/GuardPose.js), glints running off his blade
    // and embers rising off his hands, so he knows the next strike is a sure crit
    if (this.ripostePrimed(f)) {
      const due = this.nextGlint.get(f.id) ?? 0;
      if (now >= due) {
        this.nextGlint.set(f.id, now + V.riposteGlintEveryMs);
        const p = this.guardPoint(f, 0.6 + Math.random() * 0.15);
        this.glint(p.x + f.facing * rand(0, 18), p.y, { tint: V.riposteGold, size: 0.55, ms: 240 });
        for (let i = 0; i < 3; i++) this.bit({ tex: 'dot', x: p.x + rand(-10, 10), y: p.y + rand(-6, 10), vx: rand(-20, 20), vy: rand(-110, -50), drag: 1.5,
          scale: rand(0.35, 0.6), tint: V.riposteGold, life: rand(300, 480) });
      }
    } else this.nextGlint.delete(f.id);
    // a guard held under strain (stamina low): hot, erratic sparks crackle off it
    if (GUARDING.has(st) && guardLeft(f) < GUARD.strainBelow) {
      const due = this.nextStrain.get(f.id) ?? 0;
      if (now >= due) {
        this.nextStrain.set(f.id, now + rand(90, 220));
        const p = this.guardPoint(f);
        if (f.stats.id !== 'mage') this.sparks(p.x, p.y + rand(-10, 10), 2, { dir: -f.facing, speed: [80, 220], spread: 2.6, tint: [V.strainHot, V.strainEmber], scale: 0.5, life: [80, 160] });
      }
    }
  }

  // a fresh block press: the parry window opens with a clean glint along the blade (cold
  // steel) or a flare of the Mage's runes; the rim light is view/GuardPose.js
  parryRaise(f, now) {
    this.parryStart.set(f.id, now);
    const p = this.guardPoint(f, 0.72);
    if (f.stats.id === 'mage') this.glint(p.x, p.y, { tint: V.ward, size: 0.7, ms: 200 });
    else {
      const g = this.glint(p.x - f.facing * 8, p.y + 6, { tint: V.steelCold, size: 0.75, ms: 220 });
      this.scene.tweens.add({ targets: g, x: p.x + f.facing * 14, y: p.y - 22, duration: 160, ease: 'Quad.easeOut' });
    }
  }

  // an enemy raising his guard: a cold glint on it so it reads at a glance
  enemyGuardUp(f) {
    const p = this.guardPoint(f, 0.6);
    this.glint(p.x, p.y, { tint: V.enemyGuard, size: 0.42, ms: 200 });
  }

  // ---------------------------------------------------------------- the stun stars
  startStun(f) {
    this.dropStun(f.id);
    const O = V.stunOrbit;
    const stars = [];
    for (let i = 0; i < O.count; i++) {
      stars.push(this.painted
        ? this.scene.add.image(f.x, f.z, ATLAS_KEY, 'stun').setDepth(DEPTH.popups - 3).setScale(0.32 * (96 / Math.max(1, GUARD_ATLAS.stun?.[2] ?? 96)))
        : this.scene.add.image(f.x, f.z, 'gfx-star').setDepth(DEPTH.popups - 3).setBlendMode(ADD()).setTint(V.stun).setScale(0.2 * K));
    }
    this.stuns.set(f.id, stars);
  }

  moveStun(f, now) {
    const stars = this.stuns.get(f.id);
    if (!stars) return;
    const O = V.stunOrbit;
    const b = f.stats.body ?? { h: 100 };
    const hover = f.stats.hover ? f.stats.hover.height ?? 0 : 0;
    const cx = f.x, cy = f.z - f.h - hover - b.h - 12;
    const t = now / 1000 * O.speed * 60;
    stars.forEach((s, i) => {
      const a = t + (i / stars.length) * Math.PI * 2;
      const front = Math.sin(a);
      s.setPosition(cx + Math.cos(a) * O.rx, cy + front * O.ry).setScale((0.17 + 0.08 * (front + 1) / 2) * K).setAlpha(0.55 + 0.45 * (front + 1) / 2)
        .setDepth(front > 0 ? f.z + 2 : f.z - 1).setAngle(Math.sin(a) * 12);
    });
  }

  dropStun(id) {
    const s = this.stuns.get(id);
    if (!s) return;
    for (const i of s) this.scene.tweens.add({ targets: i, alpha: 0, scale: 0.05 * K, duration: 160, onComplete: () => i.destroy() });
    this.stuns.delete(id);
  }

  // ---------------------------------------------------------------- the Mage's ward
  updateWard(f, now) {
    let w = this.ward.get(f.id);
    const W = STRIP_FX.mageward;
    if (!w) {
      // raised: shimmers up in front of him
      const img = W ? this.scene.add.image(0, 0, W.key, 'f0') : this.scene.add.image(0, 0, 'gfx-ring').setTint(V.ward);
      if (!W) img.texK = K;
      img.setBlendMode(ADD()).setAlpha(0);
      const cracks = this.scene.add.graphics(); // (normal blend: dark fissures with a lit edge read on the bright ward)
      w = { img, cracks, seed: Math.floor(Math.random() * 1e6), hitAt: -1e9, born: now, base: W ? 110 / W.fh : 0.55 * K, crackN: -1 };
      this.ward.set(f.id, w);
    }
    const strain = 1 - guardLeft(f);
    const hover = f.stats.hover ? f.stats.hover.height ?? 0 : 0;
    const x = f.x + f.facing * 30, y = f.z - f.h - hover - 70;
    const up = Math.min(1, (now - w.born) / 110);                 // the shimmer up
    const hit = Math.max(0, 1 - (now - w.hitAt) / 220);           // the ripple off a blow
    const low = strain > 1 - GUARD.strainBelow;                   // close to breaking
    const flick = low ? 0.75 + 0.25 * Math.sin(now / 37) * Math.sin(now / 13) : 1;
    const wave = 1 + 0.04 * Math.sin(now / 90);
    const sx = w.base * (0.45 + 0.1 * up + 0.25 * hit) * wave;
    const sy = w.base * (0.62 + 0.38 * up + 0.12 * hit);
    w.img.setPosition(x, y).setScale(sx, sy).setFlipX(f.facing < 0).setDepth(f.z + 1)
      .setAlpha((0.45 + 0.25 * up + 0.3 * hit) * flick);
    if (W) w.img.setFrame(hit > 0.4 || f.state === 'parry' ? 'f1' : 'f0');
    // cracks spread across it as his stamina drains (redrawn only when they grow)
    const n = strain < 0.35 ? 0 : Math.min(7, Math.floor((strain - 0.35) / 0.09) + 1);
    const g = w.cracks;
    g.setPosition(x, y).setDepth(f.z + 1.1).setScale(f.facing, 1).setAlpha((0.8 + 0.2 * hit) * flick);
    if (n !== w.crackN) {
      w.crackN = n;
      g.clear();
      let s = w.seed;
      const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      // kept inside the ward's painted pane (a tall sliver: its lit part is ~57% of the frame
      // wide and ~74% tall)
      const rx = Math.max(6, w.img.displayWidth * 0.3), ry = Math.max(20, w.img.displayHeight * 0.34);
      const keep = ([qx, qy]) => { const d = Math.hypot(qx / rx, qy / ry); return d > 1 ? [qx / d, qy / d] : [qx, qy]; };
      for (let i = 0; i < n; i++) {
        let px = (r() - 0.5) * rx, py = (r() - 0.5) * ry * 1.2, a = r() * Math.PI * 2;
        const pts = [[px, py]];
        for (let k = 0; k < 5; k++) {
          a += (r() - 0.5) * 1.4;
          px += Math.cos(a) * (3 + r() * 4); py += Math.sin(a) * (6 + r() * 8);
          [px, py] = keep([px, py]);
          pts.push([px, py]);
        }
        // a short fork off the middle of each crack
        const m = pts[2], fa = a + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.6);
        const fork = [m, keep([m[0] + Math.cos(fa) * 3, m[1] + Math.sin(fa) * 8]), keep([m[0] + Math.cos(fa) * 5, m[1] + Math.sin(fa) * 14])];
        for (const line of [pts, fork]) {
          for (const [w, col, al, off] of [[5, V.ward, 0.35, 0], [3.4, 0x1c0a03, 0.95, 0], [1.4, V.wardCrack, 1, -1]]) {
            g.lineStyle(w * (line === fork ? 0.7 : 1), col, al);
            g.beginPath(); g.moveTo(line[0][0] + off, line[0][1]);
            for (const [qx, qy] of line.slice(1)) g.lineTo(qx + off, qy);
            g.strokePath();
          }
        }
      }
    }
  }

  dropWard(id, shatter) {
    const w = this.ward.get(id);
    if (!w) return;
    this.ward.delete(id);
    if (shatter) { w.img.destroy(); w.cracks.destroy(); return; }
    this.scene.tweens.add({ targets: [w.img, w.cracks], alpha: 0, duration: 120, onComplete: () => { w.img.destroy(); w.cracks.destroy(); } });
  }

  // ---------------------------------------------------------------- unblockable wind-ups
  updateWarnings(now) {
    for (const w of this.warnings) {
      const u = (now - w.t0) / w.ms;
      if (u >= 1 || !w.f.alive || w.f.move !== w.move) {
        this.scene.tweens.add({ targets: [w.img, w.core], scale: 0.02 * K, alpha: 0, duration: 110, onComplete: () => { w.img.destroy(); w.core.destroy(); } });
        this.warnings.delete(w);
        continue;
      }
      const p = this.guardPoint(w.f, 0.8);
      const pulse = 0.85 + 0.15 * Math.sin(now / 45);
      w.img.setPosition(p.x, p.y).setScale((0.7 + 0.8 * u) * pulse * K).setAngle(u * 90);
      w.core.setPosition(p.x, p.y).setScale((0.3 + 0.35 * u) * pulse * K).setAngle(-u * 60);
    }
  }
}
