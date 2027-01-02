// GatesFoesView.js — what the Iron Gates garrison (data/gatesEnemies.js) shows and sounds
// like beyond their own painted strips:
//   the Arbalester's aim: a red line down the lane from his bow while he aims (his tell),
//     brightening to the loose; the bolt itself is painted (ProjectileView 'bolt5')
//   the Gate Warden's pavise: blows ring off it (sparks, a clang, "SHIELD" once in a while);
//     knocked aside, the shield swings wide (his react strip) with a crash and "SHIELD DOWN!"
//   the Iron Guard's plate: light blows glance (white sparks, a clink); a heavy one knocks a
//     painted plate off him that clatters to the floor and lies there
//   the traps (stage/GatesTraps.js): the FALLING CAGES (Nick 2027-01-02, of the slanted gates:
//     "sideways looking gate not even even with the ground"): heavy spiked iron cages (ChatGPT,
//     tools/bake-dropcage.py), square on, each straight up and down on its chain over its own third
//     of the lane, the way Streets of Rage's factory presses and Castlevania's spiked blocks hang.
//     Each has its landing spot on the floor: cracked flags, and a level shadow that darkens as
//     the ratchet clicks and the cage slips. Then it FALLS and lands flat (dust, stone chips, shake,
//     a beat of slow motion). Caught half way it shudders on its chain. The caltrops: painted clusters.
// Made by StageView (one per arena), drawn every frame by its update.

import { playSfx, DK } from '../core/Sfx.js';
import { PHYSICS } from '../effects/Physics.js';
import { DEPTH } from './depths.js';
import { DROPGATE, ROWS, gateRows } from '../stage/GatesTraps.js';
import { REC } from '../core/Sfx.js';
import { FX } from './stripImporter.js';

// the falling cages, game px: `w` x `h` the cage with its spikes, `foot` how far in front of its row's
// middle its front edge stands, `raise` how high each row's hangs (the further back the higher, so they don't hang piled up over one another), `mark` its landing spot on the floor
const CAGE = { w: 136, h: 145, foot: 34, raise: [480, 385, 285], mark: [176, 84], chain: 20, tint: [0x9496a2, 0xc4c5cc, 0xffffff] }; // (the further back, the dimmer: three in a line read as three)

const PLATES = ['gates-plate-0', 'gates-plate-1', 'gates-plate-2', 'gates-plate-3'];

export class GatesFoesView {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    const world = this.world = stage.world;
    this.gates = new Map();   // hazard id -> { slices, shadow }
    this.trapsDrawn = new Set();
    this.lines = scene.add.graphics();
    this.beams = []; // the painted aim line, once it's in (beam)
    this.hintAt = -9999;
    const ev = world.events;
    ev.on('shieldBlock', (e) => {
      scene.gore?.spark(e.x, e.z, e.h, 0xfff0c0, 10);
      playSfx(scene, 'block', { x: e, volume: 0.75, pitch: -500, minGapMs: 40 });
      // once in a while, tell a hero who keeps hitting the face of it
      if (e.attacker?.team === 'player' && world.frame - this.hintAt > 600) {
        this.hintAt = world.frame;
        scene.callout?.(HINT[e.attacker.stats.id] ?? 'GO ROUND THE SHIELD', '#d8c8a0', 22);
      }
    });
    ev.on('shieldBreak', (e) => {
      scene.gore?.spark(e.x, e.z, 70, 0xffa040, 22);
      scene.fx?.shake(4, 10);
      playSfx(scene, 'block', { x: e, volume: 1, pitch: -900, minGapMs: 0 });
      playSfx(scene, 'dkSlam', { x: e, volume: 0.8, minGapMs: 0 });
      scene.callout?.('SHIELD DOWN!', '#ffa040', 26);
    });
    ev.on('plateGlance', (e) => {
      scene.gore?.spark(e.x, e.z, e.h, 0xe8ecff, 6);
      playSfx(scene, 'block', { x: e, volume: 0.55, pitch: 600, minGapMs: 60 });
    });
    ev.on('plateBreak', (e) => {
      scene.gore?.spark(e.x, e.z, e.h, 0xffd090, 18);
      scene.fx?.shake(3, 8);
      playSfx(scene, 'block', { x: e, volume: 1, pitch: -300, minGapMs: 0 });
      playSfx(scene, 'dkBone', { x: e, volume: 0.5, minGapMs: 0 });
      const key = PLATES[(e.defender.id + e.left) % PLATES.length];
      if (scene.textures.exists(key)) {
        scene.gore?.spawn({
          x: e.x, z: e.z + 4, h: e.h, vx: (e.dir || 1) * (160 + Math.random() * 120), vz: (Math.random() - 0.5) * 60, vh: 260 + Math.random() * 120,
          tint: 0xffffff, scale: 0.16, texture: key, decal: false, life: 1200, spin: (Math.random() - 0.5) * 8, material: PHYSICS.stone,
        });
      }
      scene.callout?.(e.left > 0 ? 'PLATE CRACKED' : 'ARMOUR OFF!', e.left > 0 ? '#ffd090' : '#ff7050', e.left > 0 ? 20 : 26);
    });
    // (a run of five gates: the nearest one to the heroes is loud and shakes the screen, the
    // rest are quieter, so the one you're timing is the one you hear)
    const near = (hz) => {
      const d = Math.min(...this.world.fighters.filter((f) => f.alive && f.team === 'player').map((f) => Math.abs(f.x - hz.x)), 9999);
      return d < 120 ? 1 : d < 320 ? 0.6 : 0.35;
    };
    ev.on('dropgate:warn', ({ hazard: hz }) => playSfx(scene, 'gateOpen', { x: hz, far: 1, volume: 0.45 * near(hz), pitch: -700, minGapMs: 120 }));
    // the ratchet letting go a tooth at a time: a hard click, the gate jolts down a notch
    ev.on('dropgate:click', ({ hazard: hz, n, of }) => {
      const k = near(hz);
      playSfx(scene, 'guardClank', { x: hz, far: 1, volume: (0.45 + 0.4 * n / of) * k, pitch: 500 + 120 * n, spread: 40, minGapMs: 0 });
      if (k > 0.5) scene.fx?.shake(1 + n / of, 4);
      this.jolt(hz);
    });
    ev.on('dropgate:fall', ({ hazard: hz }) => playSfx(scene, 'gateClose', { x: hz, far: 1, volume: 0.8 * near(hz), pitch: -200, minGapMs: 90 }));
    // caught half way: it bucks on the chain and the iron shrieks
    ev.on('dropgate:catch', ({ hazard: hz }) => {
      const k = near(hz);
      playSfx(scene, REC.crusherCreak ?? 'gateOpen', { x: hz, far: 1, volume: k, pitch: 300, minGapMs: 0 });
      playSfx(scene, 'guardClank', { x: hz, far: 1, volume: k, pitch: -300, minGapMs: 0 });
      if (k > 0.5) scene.fx?.shake(4 * k, 8);
for (const r of gateRows(hz)) for (let i = 0; i < 3; i++) scene.gore?.spark(hz.x + (i - 1) * 30, ROWS[r], 190, 0xffc070, 6);
    });
    ev.on('dropgate:down', ({ hazard: hz }) => this.slam(hz));
    ev.on('dropgate:rise', ({ hazard: hz }) => playSfx(scene, REC.crusherRaise ?? 'gateOpen', { x: hz, far: 1, volume: 0.6 * near(hz), pitch: -200, minGapMs: 120 }));
    ev.on('dropgateSlip', ({ fighter }) => playSfx(scene, DK.whoosh, { x: fighter, volume: 0.7, minGapMs: 0 }));
    ev.on('dropgateCrush', ({ fighter }) => {
      playSfx(scene, DK.bodyBig, { x: fighter, volume: 0.9, pitch: -300, minGapMs: 0 });
      playSfx(scene, 'dkBone', { x: fighter, volume: 0.9, minGapMs: 0 });
      scene.gore?.burst?.(fighter.x, fighter.z, 60, Math.sign(fighter.vx) || 1, 30, 1.4);
    });
    // a hero caught under it: the worst thing in the room, and it must feel like it
    ev.on('dropgateHeroCrush', ({ fighter: f, dir }) => {
      playSfx(scene, DK.bodyBig, { x: f, volume: 1, pitch: -500, minGapMs: 0 });
      playSfx(scene, 'dkBone', { x: f, volume: 1, minGapMs: 0 });
      scene.fx?.shake(12, 18);
      scene.fx?.punch?.(0.05);
      scene.slowmo?.(0.3, 220);
      scene.rumble?.(1, 1, 420);
      scene.gore?.burst?.(f.x, f.z, 70, dir, 36, 1.5);
      this.scene.cameras.main.flash(90, 120, 0, 0);
    });
    ev.on('caltrops', ({ fighter: f }) => {
      playSfx(scene, 'rogueStarHit', { x: f, volume: 0.6, pitch: -300, minGapMs: 80 });
      scene.gore?.spark(f.x, f.z, 6, 0xffe0c0, 4);
    });
    // the Ashen Bowman (data/bowmanEnemy.js): the string's snap, flat or up at the sky
    ev.on('bowmanLoose', ({ fighter }) => playSfx(scene, 'bowShot2', { x: fighter, volume: 0.7, pitch: 200, spread: 150, minGapMs: 40 }));
    ev.on('bowmanLoft', ({ fighter }) => playSfx(scene, 'bowShot2', { x: fighter, volume: 0.6, pitch: -200, spread: 150, minGapMs: 40 }));
    ev.on('arbalestLoose', ({ fighter }) => {
      playSfx(scene, 'bowShot2', { x: fighter, volume: 0.9, pitch: -700, minGapMs: 0 });
      playSfx(scene, 'block', { x: fighter, volume: 0.4, pitch: -1600, minGapMs: 0 });
    });
  }

  // The painted aim line (assets/fx/aim-line.png, docs/art-prompts-round2-fx.md) from (x, y),
  // `reach` px long (negative: to the left), `th` thick. False until it's painted: the plain
  // red lines below stand in, a warning must always show.
  beam(x, y, reach, th, tint, alpha, depth) {
    if (!this.scene.textures.exists('fx-aim-line')) return false;
    const b = this.beams[this.beamsUsed++] ??= this.scene.add.image(0, 0, 'fx-aim-line').setBlendMode(Phaser.BlendModes.ADD);
    b.setOrigin(reach < 0 ? 1 : 0, 0.5).setFlipX(reach < 0).setPosition(x, y).setDisplaySize(Math.abs(reach), th)
      .setTint(tint).setAlpha(Math.min(1, alpha)).setDepth(depth).setVisible(true);
    return true;
  }

  update() {
    for (const hz of this.stage.hazards) {
      if (hz.type === 'dropgate') this.drawGate(hz);
      else if (hz.type === 'caltrops' && !this.trapsDrawn.has(hz.id)) this.drawCaltrops(hz);
    }
    const g = this.lines.clear();
    for (const b of this.beams) b.setVisible(false);
    this.beamsUsed = 0;
    for (const f of this.world.fighters) {
      // the bowman at full draw: a faint pale glint down his line (lighter than the red one:
      // his arrow is lighter, and you can block it)
      if (f.alive && f.stats.bowman && f.move?.shot && (f.state === 'special1')) {
        const t = f.fsm.frame / f.move.startup;
        if (t > 0.45 && t <= 1.05) {
          const y0 = f.z - (f.floor ?? 0) - 64;
          const x0 = f.x + f.facing * 44;
          const a = 0.1 + 0.3 * Math.min(1, (t - 0.45) / 0.55);
          if (this.beam(x0, y0, f.facing * 420, 15, 0xf0e2c0, a * 1.4, f.z + 0.5)) continue;
          g.lineStyle(2, 0xf0e2c0, a).lineBetween(x0, y0, x0 + f.facing * 420, y0);
          g.setDepth(f.z + 0.5);
        }
        continue;
      }
      if (!f.alive || !f.stats.shooter || !f.move?.shot) continue;
      if (f.state !== 'special1' && f.state !== 'special2') continue;
      const t = f.fsm.frame / f.move.startup;
      if (t > 1.05) continue;
      // the line his bolt will fly: along the floor at his depth, and at the bolt's height
      const kneel = !!f.move.kneel;
      const y0 = f.z - (f.floor ?? 0) - (kneel ? 46 : 62);
      const x0 = f.x + f.facing * 52;
      const x1 = x0 + f.facing * 1100;
      const a = 0.12 + 0.55 * Math.min(1, t) * (0.8 + 0.2 * Math.sin(this.world.frame * 0.6));
      if (this.beam(x0, y0, f.facing * 1100, 24, 0xff4a30, a * 1.3, f.z + 0.5)) {
        this.beam(x0, f.z, f.facing * 1100, 15, 0xff2010, a * 0.7, f.z + 0.4);
        continue;
      }
      g.lineStyle(10, 0xff2010, a * 0.25).lineBetween(x0, y0, x1, y0);
      g.lineStyle(2, 0xff4a30, a).lineBetween(x0, y0, x1, y0);
      g.lineStyle(4, 0xff2010, a * 0.35).lineBetween(x0, f.z, x1, f.z);
      g.setDepth(f.z + 0.5);
    }
  }
}

// a ratchet click: the gate jolts down its notch (it bounces on the chain a few frames)
GatesFoesView.prototype.jolt = function (hz) {
  const v = this.gates.get(hz.id);
  if (v) v.jolt = 6;
};

// THE SLAM: every cage in the drop lands at once
GatesFoesView.prototype.slam = function (hz) {
  const scene = this.scene;
  const near = Math.min(...this.world.fighters.filter((f) => f.alive && f.team === 'player').map((f) => Math.abs(f.x - hz.x)), 9999);
  const k = near < 140 ? 1 : near < 360 ? 0.6 : 0.3;
  scene.fx?.shake(10 * k, 16);
  if (k === 1) { scene.fx?.punch?.(0.03); scene.slowmo?.(0.45, 110); scene.rumble?.(0.9, 0.7, 240); }
  else if (k > 0.5) scene.rumble?.(0.4, 0.4, 140);
  playSfx(scene, REC.crusherSlam ?? 'dkSlam', { x: hz, far: 1, volume: k, pitch: -200, minGapMs: 60 });
  playSfx(scene, 'dkSlam', { x: hz, far: 1, volume: k, pitch: -400, minGapMs: 60 });
  playSfx(scene, 'gateClose', { x: hz, far: 1, volume: 0.8 * k, pitch: -600, minGapMs: 60 });
  for (const r of gateRows(hz)) {
    const z = ROWS[r] + CAGE.foot;
    // dust and broken stone thrown out from under each, no two alike
    scene.mageFX?.paint?.('slamquake', hz.x + (Math.random() - 0.5) * 16, z + 6, { h: 95 + Math.random() * 35, oy: 1, depth: z + 1.2, add: false, flip: Math.random() < 0.5, sx: 1.35 });
    if (FX.rockbits) for (let i = 0; i < 6; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      scene.gore?.spawn({ x: hz.x + side * CAGE.w * 0.45, z, h: 6, vx: side * (60 + Math.random() * 220), vz: (Math.random() - 0.5) * 40, vh: 140 + Math.random() * 220,
        tint: 0xffffff, texture: FX.rockbits.key, frame: `f${Math.floor(Math.random() * FX.rockbits.count)}`, scale: 0.35 + Math.random() * 0.4, decal: false, life: 80, spin: (Math.random() - 0.5) * 0.6 });
    }
    for (const dx of [-0.4, 0, 0.4]) scene.gore?.spark(hz.x + dx * CAGE.w, z, 4, 0xffd8a0, 7);
  }
  const v = this.gates.get(hz.id); if (v) v.jolt = -8; // (it bounces on the stone)
};

GatesFoesView.prototype.drawGate = function (hz) {
  const T = this.scene.textures;
  const add = this.scene.add;
  let v = this.gates.get(hz.id);
  if (!v) {
    // (built once its pictures are in: a level's pack can still be arriving on the first frames)
    if (!T.exists('prop-dropcage')) return;
    v = { jolt: 0, shadow: add.graphics().setDepth(DEPTH.shadows), cages: ROWS.map((z, i) => ({
      z,
      mark: T.exists('prop-dropmark') ? add.image(hz.x, z, 'prop-dropmark').setDisplaySize(...CAGE.mark).setFlipX((hz.x / 10 + i) % 2 < 1).setFlipY((hz.x / 10 + i) % 3 < 1).setDepth(DEPTH.decals + 2) : null,
      chain: T.exists('prop-dropchain') ? add.tileSprite(hz.x, 0, CAGE.chain, 64, 'prop-dropchain').setOrigin(0.5, 1).setDepth(z + 0.2).setTint(0x8c8c96) : null,
      img: add.image(hz.x, 0, 'prop-dropcage').setOrigin(0.5, 1).setDisplaySize(CAGE.w, CAGE.h).setDepth(z + 0.3).setTint(CAGE.tint[i]),
    })) };
    this.gates.set(hz.id, v);
  }
  const gt = hz.gate ?? { phase: 'up', drop: 0, t: 0 };
  const P = { ...DROPGATE, ...hz };
  const rows = gateRows(hz);
  // its jolts: a click drops it a notch with a little bounce; the slam bounces it on the stone
  let j = 0;
  if (v.jolt > 0) { j = Math.sin((6 - v.jolt) / 6 * Math.PI) * 5; v.jolt--; }
  else if (v.jolt < 0) { j = -Math.sin((8 + v.jolt) / 8 * Math.PI) * 5; v.jolt++; }
  const shake = gt.phase === 'warn' ? Math.sin(gt.t * 2.1) * (0.6 + 1.6 * gt.t / P.warn) : gt.phase === 'catch' ? Math.sin(gt.t * 2.9) * 3 : 0;
  const warnT = gt.phase === 'warn' ? Math.min(1, gt.t / P.warn) : 0;
  v.shadow.clear();
  v.cages.forEach((c, i) => {
    const on = gt.phase !== 'up' && rows.includes(i); // (the ones left out of this drop hang still)
    const drop = on ? gt.drop : 0;
    const lift = CAGE.raise[i] * (1 - drop) - (on ? j : 0);
    const x = hz.x + (on ? shake : 0);
    const y = c.z + CAGE.foot - lift;
    c.img.setPosition(x, y);
    if (c.chain) {
      const top = y - CAGE.h + 8;
      c.chain.setPosition(x, top).setSize(CAGE.chain, Math.max(32, top + 700));
      c.chain.tilePositionY = lift;
    }
    // its shadow on the landing spot, flat on the floor: barely there while it hangs, black by the
    // last click: the ones that darken are the ones that fall
    const a = !on ? 0.1 : gt.phase === 'warn' ? 0.15 + 0.5 * warnT : gt.phase === 'rise' ? 0.1 + 0.4 * drop : 0.6;
    const grow = 1.12 - 0.12 * drop;
    for (const [k, share] of [[1.3, 0.22], [1.15, 0.3], [1, 0.38], [0.82, 0.42]]) {
      v.shadow.fillStyle(0x000000, Math.min(1, a * share * 1.25)).fillEllipse(hz.x, c.z + 4, CAGE.w * grow * k, CAGE.foot * 2 * grow * k, 40);
    }
    // grit shaken off the ones about to go
    if (on && gt.phase === 'warn' && gt.t % Math.max(3, 9 - Math.floor(warnT * 5)) === 0) {
      this.scene.gore?.spawn({ x: hz.x + (Math.random() - 0.5) * CAGE.w, z: c.z + CAGE.foot, h: lift, vx: 0, vz: 0, vh: -40, tint: 0x8a7a60, scale: 0.3, decal: false, life: 60 });
    }
  });
};

GatesFoesView.prototype.drawCaltrops = function (hz) {
  const T = this.scene.textures;
  const keys = ['gates-caltrop-0', 'gates-caltrop-1', 'gates-caltrop-2'].filter((k) => T.exists(k));
  if (!keys.length) return;
  this.trapsDrawn.add(hz.id);
  // scattered over the patch, the same every time (from its position)
  let r = hz.x * 7 + hz.z0;
  const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
  const n = Math.max(2, Math.round(hz.w / 45)); // (each piece is a little cluster of them)
  for (let i = 0; i < n; i++) {
    const x = hz.x - hz.w / 2 + rnd() * hz.w;
    const z = hz.z0 + rnd() * (hz.z1 - hz.z0);
    this.scene.add.image(x, z, keys[i % keys.length]).setOrigin(0.5, 0.7).setDepth(DEPTH.decals + 1)
      
      .setDisplaySize(72, 72 * T.get(keys[i % keys.length]).getSourceImage().height / T.get(keys[i % keys.length]).getSourceImage().width).setFlipX(rnd() < 0.5);
  }
};

// what to try on a pavise, by hero
const HINT = {
  warrior: 'KICK THE SHIELD ASIDE',
  mage: 'LIFT HIM OR STRIKE FROM ABOVE',
  rogue: 'GET BEHIND HIM OR SWEEP HIS LEGS',
};
