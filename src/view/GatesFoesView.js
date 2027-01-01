// GatesFoesView.js — what the Iron Gates garrison (data/gatesEnemies.js) shows and sounds
// like beyond their own painted strips:
//   the Arbalester's aim: a red line down the lane from his bow while he aims (his tell),
//     brightening to the loose; the bolt itself is painted (ProjectileView 'bolt5')
//   the Gate Warden's pavise: blows ring off it (sparks, a clang, "SHIELD" once in a while);
//     knocked aside, the shield swings wide (his react strip) with a crash and "SHIELD DOWN!"
//   the Iron Guard's plate: light blows glance (white sparks, a clink); a heavy one knocks a
//     painted plate off him that clatters to the floor and lies there
//   the traps (stage/GatesTraps.js): the KILLING GATES (Nick 2027-01-01 "the art looks bad, it
//     doesnt feel dangerous"): a spiked oak-and-iron portcullis (ChatGPT, tools/bake-dropgate.py)
//     hung on two chains right over the heroes' heads, its bloody spikes in plain view, over an
//     iron-lined slot in the floor. The tell you can hear and see: the ratchet clicks and it
//     slips a notch each time, grit pours off it, its shadow sharpens; then it FALLS, and lands
//     with a slam you feel (dust wall, stone chips, shake, a beat of slow motion, a rumble).
//     Caught half way it shudders and shrieks on its chain. The caltrops: painted clusters.
// Made by StageView (one per arena), drawn every frame by its update.

import { playSfx, DK } from '../core/Sfx.js';
import { PHYSICS } from '../effects/Physics.js';
import { DEPTH } from './depths.js';
import { SETTINGS } from '../config/settings.js';
import { DROPGATE } from '../stage/GatesTraps.js';
import { REC } from '../core/Sfx.js';
import { FX } from './stripImporter.js';

// where the baked gate pieces sit relative to the gate's back foot (x - lean/2, lane back), game
// px: printed by tools/bake-dropgate.py (re-bake: paste its line here)
const GATE_FIT = {"lean": 230, "depth": 286, "gate": [165, 250], "grille": {"x": -1.7, "y": -164.0, "w": 234, "h": 426}, "slot": {"x": -32.5, "y": -6.0, "w": 287, "h": 298}, "chain": {"x": 0, "y": 0, "w": 20, "h": 32}};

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
      const W = SETTINGS.world; for (let i = 0; i < 6; i++) scene.gore?.spark(this.footX(hz, i / 5), W.floorTop - 32 + (i / 5) * (W.floorBottom + 38 - W.floorTop), 150, 0xffc070, 6);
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

// where the gate's foot line crosses the lane, `u` of the way from the back (0) to the front (1)
GatesFoesView.prototype.footX = function (hz, u) {
  const lean = hz.lean ?? DROPGATE.lean;
  return hz.x - lean / 2 + u * lean;
};

// a ratchet click: the gate jolts down its notch (it bounces on the chain a few frames)
GatesFoesView.prototype.jolt = function (hz) {
  const v = this.gates.get(hz.id);
  if (v) v.jolt = 6;
};

// THE SLAM: the spikes bite the stone all along the slot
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
  const W = SETTINGS.world; const back = W.floorTop - 32; const front = W.floorBottom + 6;
  // the wall of dust and broken stone where it bit, at three points down the slot
  for (const u of [0.12, 0.5, 0.88]) {
    const z = back + u * (front - back);
    scene.mageFX?.paint?.('slamquake', this.footX(hz, u), z + 4, { h: 120, oy: 1, depth: z + 1.2, add: false, flip: Math.random() < 0.5 });
  }
  if (FX.rockbits) for (let i = 0; i < 14; i++) {
    const u = Math.random(); const z = back + u * (front - back);
    scene.gore?.spawn({ x: this.footX(hz, u), z, h: 6, vx: (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 200), vz: (Math.random() - 0.5) * 40, vh: 160 + Math.random() * 220,
      tint: 0xffffff, texture: FX.rockbits.key, frame: `f${Math.floor(Math.random() * FX.rockbits.count)}`, scale: 0.35 + Math.random() * 0.4, decal: false, life: 80, spin: (Math.random() - 0.5) * 0.6 });
  }
  for (let i = 0; i < 8; i++) { const u = i / 7; scene.gore?.spark(this.footX(hz, u), back + u * (front - back), 4, 0xffd8a0, 7); }
  const v = this.gates.get(hz.id); if (v) v.jolt = -8; // (it bounces in the slot)
};

GatesFoesView.prototype.drawGate = function (hz) {
  const T = this.scene.textures;
  const W = SETTINGS.world;
  const back = W.floorTop - 32;  // the lane's back edge (Stage LANE_TOP is about here)
  const front = W.floorBottom + 6;
  const lean = hz.lean ?? DROPGATE.lean;
  const G = GATE_FIT;
  const RAISE = 150;             // hung up, its spike tips hang this far over the floor: just over the heroes' heads
  const bx = hz.x - lean / 2;    // its back foot
  let v = this.gates.get(hz.id);
  // (built once its pictures are in: a level's pack can still be arriving on the first frames)
  if (v && !v.slices.length && T.exists('prop-dropgrille')) { v.shadow.destroy(); v = null; }
  if (!v) {
    v = { slices: [], chains: [], jolt: 0 };
    if (T.exists('prop-dropgrille')) {
      // the slot it lands in, cut into the floor
      if (T.exists('prop-dropslot')) this.scene.add.image(bx + G.slot.x, back + G.slot.y, 'prop-dropslot').setOrigin(0, 0).setDepth(DEPTH.decals + 2);
      // the chains it hangs by, at its far and near ends (behind it)
      if (T.exists('prop-dropchain')) for (const u of [0.05, 0.95]) {
        const c = this.scene.add.tileSprite(0, 0, G.chain.w, 64, 'prop-dropchain').setOrigin(0.5, 1);
        v.chains.push({ img: c, u });
      }
      // the portcullis, cut into columns so each sorts with the fighters at its own depth
      const N = 10; const cw = Math.ceil(G.grille.w / N);
      for (let i = 0; i < N; i++) {
        const img = this.scene.add.image(0, 0, 'prop-dropgrille').setOrigin(0, 0).setCrop(i * cw, 0, cw, G.grille.h);
        const u = Math.max(0, Math.min(1, (G.grille.x + (i + 0.5) * cw) / lean));
        v.slices.push({ img, u });
      }
    }
    v.shadow = this.scene.add.graphics().setDepth(DEPTH.shadows);
    this.gates.set(hz.id, v);
  }
  const gt = hz.gate ?? { phase: 'up', drop: 0, t: 0 };
  const P = { ...DROPGATE, ...hz };
  // its jolts: a click drops it a notch with a little bounce; the slam bounces it in the slot
  let j = 0;
  if (v.jolt > 0) { j = Math.sin((6 - v.jolt) / 6 * Math.PI) * 5; v.jolt--; }
  else if (v.jolt < 0) { j = -Math.sin((8 + v.jolt) / 8 * Math.PI) * 4; v.jolt++; }
  const shake = gt.phase === 'warn' ? Math.sin(gt.t * 2.1) * (0.6 + 1.6 * gt.t / P.warn) : gt.phase === 'catch' ? Math.sin(gt.t * 2.9) * 3 : 0;
  const lift = RAISE * (1 - gt.drop) - j;
  const gy = back + G.grille.y - lift;
  for (const s of v.slices) {
    const z = back + s.u * (front - back);
    s.img.setPosition(bx + G.grille.x + shake, gy).setDepth(z + 0.3);
  }
  // the chains: from off the top of the screen down to its top bar, links running as it moves
  for (const c of v.chains) {
    const z = back + c.u * (front - back);
    const topY = back - (G.gate[0] + c.u * (G.gate[1] - G.gate[0] - (front - back))) - lift + 10; // (its top bar at u)
    const len = Math.max(32, topY + 700);
    c.img.setPosition(bx + c.u * lean + shake, topY).setSize(G.chain.w, len).setDepth(z + 0.2);
    c.img.tilePositionY = lift;
  }
  // its shadow on the slot: faint hung up, darkening and sharpening as it comes down on you
  const warnT = gt.phase === 'warn' ? Math.min(1, gt.t / P.warn) : 0;
  const a = gt.phase === 'warn' ? 0.12 + 0.38 * warnT : gt.phase === 'fall' || gt.phase === 'catch' ? 0.5 : gt.phase === 'down' ? 0.35 : gt.phase === 'rise' ? 0.35 * gt.drop : 0.1;
  const half = P.half + (1 - gt.drop) * 18;
  v.shadow.clear().fillStyle(0x000000, a);
  v.shadow.fillPoints([{ x: bx - half, y: back }, { x: bx + half, y: back }, { x: bx + lean + half, y: front }, { x: bx + lean - half, y: front }], true);
  // grit shaken off it while it's about to go
  if (gt.phase === 'warn' && gt.t % Math.max(2, 6 - Math.floor(warnT * 4)) === 0) {
    const u = Math.random();
    this.scene.gore?.spawn({ x: bx + u * lean, z: back + u * (front - back), h: RAISE + 20, vx: 0, vz: 0, vh: -40, tint: 0x8a7a60, scale: 0.3, decal: false, life: 60 });
  }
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
