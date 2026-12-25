// RogueFX.js — The Rogue on screen and in the ears, apart from her body: the EXPOSED
// marker, the widow mines and their blasts, shadow-window afterimages, the vault's push,
// the dive's impact, steel flashes on her cuts, and her finishers. It only listens to
// world events (combat/Rogue.js, combat/Mine.js, combat/CombatSystem.js); nothing here
// changes the fight.
//
// Her language is steel, motion, sparks, smoke and violet afterimages — never magic
// circles. Sounds reuse the game's samples, pitched and layered, until she gets her own
// recordings (ROGUE_SOUNDS is the one place to swap them).

import { DEPTH, depthScale, HERO_VISUAL_SCALE } from '../view/depths.js';
import { tetherPose, TETHER_HANDS } from '../data/vexaArt.js';
import { SETTINGS } from '../config/settings.js';
import { softTex } from './Gore.js';
import { playSfx, fleshBite, DK, REC } from '../core/Sfx.js';
import { FX } from '../view/stripImporter.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const ADD = () => Phaser.BlendModes.ADD;
const VIOLET = 0xb050ff;
const CRIMSON = 0xff3050;

export const ROGUE_SOUNDS = {
  // her own (tools/sfx-gen/rogue.js, 2026-11-04); the kick, the mine blast and the
  // finishers still layer the game's samples
  // her cuts and stars (2026-11-15): Deadly Kombat whooshes, lifted to sound light and quick
  swing1: [['dkWhoosh1', { volume: 0.75, pitch: 350 }]],
  swing2: [['dkWhoosh2', { volume: 0.75, pitch: 300 }]],
  swing3: [['dkWhoosh3', { volume: 0.75, pitch: 400 }]],
  swing4: [[DK.whooshLong, { volume: 0.8, pitch: 250 }], [REC.vexaAttack, { volume: 0.55, minGapMs: 250 }]],
  hit: [[DK.body, { volume: 0.45, pitch: 300, minGapMs: 30 }], ['rogueStab', { volume: 0.25, minGapMs: 30 }]],
  // about half her cuts: Nick's blade-in-flesh sound, her own bite faint under it
  hitFlesh: [['stationaryKill', { volume: 0.7, pitch: 150, minGapMs: 50 }], ['rogueStab', { volume: 0.2, minGapMs: 30 }]],
  block: [['rogueGuard', { volume: 0.45 }], [REC.vexaSteel, { volume: 0.7, pitch: 200 }]],
  shadow: [['rogueVanish', { volume: 0.6, pitch: 300 }], ['rogueGuard', { volume: 0.35, pitch: 700 }]],
  viper: [[DK.whooshLong, { volume: 0.85, pitch: 100 }], [REC.vexaAttack, { volume: 0.6, minGapMs: 250 }]],
  kick: [['dkWhoosh4', { volume: 0.7, pitch: 200 }]],
  roundhouse: [[REC.vexaAttack, { volume: 0.6, minGapMs: 250 }], ['dkWhoosh4', { volume: 0.85, pitch: -250, minGapMs: 0 }]], // the spin
  knife: [[DK.whoosh, { volume: 0.6, pitch: 900 }], [REC.vexaSteel, { volume: 0.4, pitch: 400 }]],
  fan: [[DK.whoosh, { volume: 0.7, pitch: 800 }], [DK.whooshLong, { volume: 0.4, pitch: 600 }]],
  starHit: [['bladeHit8', { volume: 0.5, pitch: 500, minGapMs: 25 }], [DK.body, { volume: 0.3, pitch: 400, minGapMs: 25 }]],
  vaultContact: [['jump', { volume: 0.5, pitch: -200 }]],
  vaultLaunch: [['rogueSwish3', { volume: 0.6, pitch: -300 }]],
  dive: [['rogueFlourish', { volume: 0.6, pitch: 300 }], [REC.vexaAttack, { volume: 0.6, minGapMs: 250 }]],
  diveLand: [[DK.bodyBig, { volume: 0.8, pitch: 200 }]],
  mineDrop: [['rogueMineSet', { volume: 0.6 }]],
  mineArm: [['rogueMineArm', { volume: 0.55 }]],
  mineCue: [['rogueMineBeep', { volume: 0.65, minGapMs: 300 }]],
  mineBlast: [['rogueMineBlast', { volume: 0.95, minGapMs: 0 }], ['fireWhoosh', { volume: 0.3, pitch: -700, minGapMs: 0 }]],
  exposed: [['rogueGuard', { volume: 0.4, pitch: 900 }]],
  phantom: [['finisher', { volume: 0.8, pitch: 400, minGapMs: 20 }]],
  lotus: [[REC.vexaAttack, { volume: 0.65, minGapMs: 250 }], ['kick', { volume: 1, pitch: -1200, minGapMs: 0 }], ['fireWhoosh', { volume: 0.9, pitch: -800, minGapMs: 0 }]],
  scarlet: [[REC.vexaAttack, { volume: 0.65, minGapMs: 250 }], ['heavySwing', { volume: 0.8, pitch: 300 }], ['kick', { volume: 0.7, pitch: 0 }]],
  // her second set (combat/RogueMoves.js)
  rush: [[REC.vexaAttack, { volume: 0.6, minGapMs: 250 }], ['rogueFlourish', { volume: 0.8, pitch: -300 }], ['rogueVanish', { volume: 0.5, pitch: 500 }]],
  vanish: [['rogueVanish', { volume: 0.75 }]],
  stab: [['rogueStab', { volume: 0.6, minGapMs: 0 }], [REC.vexaSlice, { volume: 0.9, pitch: -200, minGapMs: 0 }]],
  cutsSlash: [[DK.whoosh, { volume: 0.55, pitch: 500, minGapMs: 20 }]],
  cutsSpike: [['kick', { volume: 0.8, pitch: 100 }], ['rogueFlourish', { volume: 0.4, pitch: -400 }]],
  fade: [['rogueVanish', { volume: 0.45, pitch: 400 }]],
  smoke: [['rogueSmoke', { volume: 0.85 }]],
  night: [['rogueNight', { volume: 0.9 }]],
  nightCut: [[REC.vexaSlice, { volume: 0.8, minGapMs: 0 }], ['rogueStab', { volume: 0.5, minGapMs: 0 }], ['rogueSwish2', { volume: 0.5, minGapMs: 0 }]],
  skullStep: [['kick', { volume: 0.5, pitch: 400 }]],
  // the Bloodtether: the blade whipped out on its chain, sinking in, the chain hauled
  tetherThrow: [[DK.whooshLong, { volume: 0.75, pitch: 500 }], [REC.vexaSteel, { volume: 0.5, pitch: 0 }]],
  tetherHook: [['rogueStab', { volume: 0.7, minGapMs: 0 }], [DK.body, { volume: 0.5, pitch: 200 }]],
  tetherMiss: [[REC.vexaSteel, { volume: 0.4, pitch: -300 }]],
  tetherYank: [[REC.vexaAttack, { volume: 0.7, minGapMs: 250 }], [DK.whooshLong, { volume: 0.8, pitch: -200 }]],
  tetherReel: [['rogueFlourish', { volume: 0.7, pitch: -200 }], [DK.whooshLong, { volume: 0.6, pitch: 200 }]],
};

export class RogueFX {
  constructor(scene) {
    this.scene = scene;
    this.mines = new Map();
    this.marks = new Map(); // exposed enemy -> marker
    this.tethers = new Map(); // Vexa -> her chain (drawTethers)
    const ev = scene.world.events;
    const isRogue = (f) => f?.stats?.archetype === 'rogue';

    ev.on('attackStart', ({ fighter, state }) => {
      if (!isRogue(fighter)) return;
      const k = { light1: 'swing1', light2: 'swing2', light3: 'swing3', light4: 'swing4', viper: 'viper', kick: 'kick', roundhouse: 'roundhouse', sweep: 'kick', knife: 'knife', fan: 'fan', dive: 'dive', airAttack: 'swing1', rush: 'rush', backstab: 'swing4' }[state];
      if (k) this.sound(k, fighter);
      if (state === 'viper') this.afterimages(fighter, 5);
      if (state === 'roundhouse') this.afterimages(fighter, 3);
      if (state === 'rush') this.afterimages(fighter, 9, VIOLET);
    });
    ev.on('hit', (e) => {
      if (isRogue(e.attacker) && e.kind === 'melee') {
        this.sound(fleshBite() ? 'hitFlesh' : 'hit', e.attacker, e);
        this.steelFlash(e.x, e.z - e.h, e.dir, e.z);
      }
      if (isRogue(e.attacker) && e.move.fx === 'shuriken') { this.sound('starHit', e.attacker, e); scene.gore.spark(e.x, e.z, e.h, 0xe8eef8, 5); }
    });
    ev.on('block', (e) => { if (isRogue(e.defender)) { this.sound('block', e.defender); scene.gore.spark(e.x, e.z, e.h, 0xfff2c0, 10); } });
    ev.on('shadowWindow', ({ fighter }) => {
      this.sound('shadow', fighter);
      this.afterimages(fighter, 3, VIOLET);
      scene.callout('SHADOW', '#c070ff', 20);
    });
    ev.on('exposed', ({ defender, fresh }) => { if (fresh) this.sound('exposed', defender); this.mark(defender); });
    ev.on('vaultPlant', ({ fighter, ally }) => {
      this.sound('vaultContact', fighter);
      scene.gore.spark(ally.x, ally.z, ally.stats.body.h * 0.75, 0xd8d0c0, 6);
    });
    ev.on('vaultLaunch', ({ fighter }) => {
      this.sound('vaultLaunch', fighter);
      this.afterimages(fighter, 3, VIOLET);
    });
    ev.on('diveLand', ({ fighter, x, z }) => {
      this.sound('diveLand', fighter);
      scene.fx.shake(4, 8);
      this.dust(x, z, 14);
    });
    ev.on('projectileGround', ({ projectile: p }) => {
      if (p.data.look === 'shuriken' || p.data.look === 'knife') { scene.gore.spark(p.x, p.z, 1, 0xd8dde4, 3); this.stuck(p); }
    });
    ev.on('mineDrop', ({ mine }) => { this.sound('mineDrop', mine.owner, mine); this.mines.set(mine, new MineView(scene, mine)); });
    ev.on('mineArmed', ({ mine }) => { this.sound('mineArm', mine.owner, mine); this.mines.get(mine)?.arm(); });
    ev.on('mineCue', ({ mine }) => this.sound('mineCue', mine.owner, mine));
    ev.on('mineFizzle', ({ mine }) => { this.mines.get(mine)?.destroy(); this.mines.delete(mine); });
    ev.on('mineBlast', ({ mine }) => { this.mines.get(mine)?.destroy(); this.mines.delete(mine); this.blast(mine.x, mine.z, mine.cfg.outer, mine.owner); });
    ev.on('finisherBeat', (b) => this.finisher(b));

    // ---- her second set (combat/RogueMoves.js)
    ev.on('backstabVanish', ({ fighter: f, x, z, h }) => { this.sound('vanish', f); this.smokePuff(x, z, h, 9, 26); });
    ev.on('backstabAppear', ({ fighter: f, x, z, h }) => { this.smokePuff(x, z, h, 6, 18); this.afterimages(f, 2, VIOLET); });
    ev.on('hit', (e) => {
      if (!isRogue(e.attacker)) return;
      if (e.attacker.state === 'backstab') { this.sound('stab', e.attacker); scene.fx.shake(3, 6); }
      if (e.execMark) scene.callout('EXECUTED', '#ff4060', 22);
    });
    ev.on('rushTurn', ({ fighter: f, hits }) => { this.dust(f.x, f.z, 10); if (hits) scene.fx.shake(2 + Math.min(hits, 4), 6); });
    ev.on('cutsStart', ({ fighter: f }) => { this.afterimages(f, 3, VIOLET); this.dust(f.x, f.z, 6); });
    ev.on('cutsSlash', ({ fighter: f }) => {
      this.sound('cutsSlash', f);
      const t = f.cutsTarget;
      if (t) this.steelFlash(t.x, t.z - t.h - t.stats.body.h * 0.5, f.facing, t.z);
    });
    ev.on('cutsSpike', ({ fighter: f }) => { this.sound('cutsSpike', f); scene.fx.shake(5, 8); this.afterimages(f, 2, CRIMSON); });
    ev.on('fade', ({ fighter: f }) => { this.sound('fade', f); this.afterimages(f, 3, VIOLET); });
    ev.on('smokeBomb', ({ fighter: f, x, z, radius }) => { this.sound('smoke', f); this.smokePuff(x, z, 0, 22, radius * 0.6, 1400); scene.fx.shake(2, 6); });
    ev.on('nightFalls', ({ fighter: f }) => { this.sound('night', f); this.dark(f, true); });
    ev.on('nightCut', ({ fighter: f, victim: v }) => {
      this.sound('nightCut', f);
      this.afterimages(f, 2, CRIMSON);
      this.steelFlash(v.x, v.z - v.h - v.stats.body.h * 0.55, f.facing, v.z);
      scene.gore.spark(v.x, v.z, v.h + v.stats.body.h * 0.55, 0xe8eef8, 8);
    });
    ev.on('nightLifts', ({ fighter: f, cut }) => { this.dark(f, false); if (cut) scene.callout('NIGHT FALLS', '#b8a8ff', 22); });
    ev.on('markSpread', ({ from, to }) => {
      this.streak({ x: from.x, y: from.z - from.h - from.stats.body.h }, { x: to.x, y: to.z - to.h - to.stats.body.h }, Math.max(from.z, to.z));
    });
    ev.on('skullStep', ({ fighter: f, victim: v }) => { this.sound('skullStep', f); scene.gore.spark(v.x, v.z, v.h + v.stats.body.h, 0xd8d0c0, 5); });
    // the Bloodtether (combat/Bloodtether.js)
    ev.on('tetherThrow', ({ fighter: f }) => this.sound('tetherThrow', f));
    ev.on('tetherHook', ({ fighter: f, x, z, h }) => { this.sound('tetherHook', f); scene.gore.spark(x, z, h, 0xe8eef8, 6); scene.fx.shake(2, 5); });
    ev.on('tetherMiss', ({ fighter: f }) => this.sound('tetherMiss', f));
    ev.on('tetherPull', ({ fighter: f, kind }) => {
      this.sound(kind === 'yank' ? 'tetherYank' : 'tetherReel', f);
      this.dust(f.x, f.z, kind === 'yank' ? 5 : 9);
    });
    ev.on('tetherStab', ({ fighter: f }) => { this.sound('stab', f); scene.fx.shake(3, 6); });
    ev.on('tetherLand', ({ fighter: f }) => { this.dust(f.x, f.z, 10); });
    ev.on('fallingStar', ({ fighter: f }) => { this.sound('vaultLaunch', f); this.afterimages(f, 4, CRIMSON); });
  }

  // a puff of dark smoke (backstab, smoke bomb): soft blots that swell and thin out
  smokePuff(x, z, h, n, r, life = 700) {
    const s = this.scene;
    softTex(s);
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(0, r);
      const p = s.add.image(x + Math.cos(a) * d, z - h - 30 + Math.sin(a) * d * 0.5, 'soft')
        .setTint(pick([0x1a1420, 0x2a2034, 0x3a2e48])).setScale(rand(0.5, 0.9)).setAlpha(0).setDepth(z + 2);
      s.tweens.add({ targets: p, alpha: rand(0.45, 0.7), duration: 60 });
      s.tweens.add({ targets: p, scale: rand(1.6, 2.6), y: p.y - rand(10, 36), x: p.x + Math.cos(a) * rand(6, 24), duration: life, ease: 'Sine.easeOut' });
      s.tweens.add({ targets: p, alpha: 0, delay: life * 0.4, duration: life * 0.6, onComplete: () => p.destroy() });
    }
  }

  // NIGHT FALLS: the light goes out of the world while she works, then comes back
  dark(f, on) {
    const s = this.scene;
    if (on) {
      this.night?.destroy();
      // (under the fighters, over the world, like the King's Wrath: effects/WrathFX.js)
      const cam = s.cameras.main;
      this.night = s.add.rectangle(cam.midPoint.x, cam.midPoint.y, 8000, 4000, 0x06040c, 1).setAlpha(0).setDepth(SETTINGS.world.floorTop - 1);
      s.tweens.add({ targets: this.night, alpha: 0.62, duration: 250 });
    } else if (this.night) {
      const n = this.night;
      this.night = null;
      s.tweens.add({ targets: n, alpha: 0, duration: 400, onComplete: () => n.destroy() });
    }
  }

  sound(name, near, at = near) {
    const loud = !near || near.team === 'player' ? 1 : 0.5;
    for (const [key, o] of ROGUE_SOUNDS[name] ?? []) playSfx(this.scene, key, { spread: 120, minGapMs: 35, ...o, x: at, volume: (o.volume ?? 1) * loud });
  }

  // a short, hot streak of steel along the cut
  steelFlash(x, y, dir, z) {
    const g = this.scene.add.graphics().setDepth(z + 1).setBlendMode(ADD()).setPosition(x, y).setRotation(rand(-0.6, 0.6));
    g.fillStyle(0xffffff, 0.95).fillRect(-14, -0.7, 28, 1.4);
    g.fillStyle(CRIMSON, 0.45).fillRect(-18, -2, 36, 4);
    g.scaleX = 0.3;
    this.scene.tweens.add({ targets: g, scaleX: 1, alpha: 0, duration: 120, onComplete: () => g.destroy() });
  }

  // violet afterimages left behind her (dodges, lunges, launches): soft silhouettes
  // that fade where she was
  afterimages(f, n, color = VIOLET) {
    for (let i = 0; i < n; i++) {
      this.scene.time.delayedCall(i * 30, () => {
        const v = this.scene.views.get(f.id);
        const h = f.stats.body.h;
        const ghost = this.scene.add.ellipse(f.x - f.facing * i * 6, f.z - f.h - h * 0.5, f.stats.body.w * 0.9, h, color, 0.28).setDepth(f.z - 0.2).setBlendMode(ADD());
        this.scene.tweens.add({ targets: ghost, alpha: 0, scaleX: 0.6, duration: 200, onComplete: () => ghost.destroy() });
        v?.ghost?.(color);
      });
    }
  }

  // EXPOSED: a small violet-red glint over him while it lasts
  mark(e) {
    if (this.marks.has(e)) return;
    const g = this.scene.add.graphics().setBlendMode(ADD());
    this.marks.set(e, g);
  }

  dust(x, z, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      this.scene.gore.spawn({ x, z: z + Math.sin(a) * 6, h: 2, vx: Math.cos(a) * rand(80, 220), vz: Math.sin(a) * 40, vh: rand(30, 120), tint: 0x8a7a60, scale: rand(0.4, 0.8), decal: false, life: Math.floor(rand(12, 22)) });
    }
  }

  // a star/knife that hit the floor stays stuck there a moment
  stuck(p) {
    const art = p.data.look === 'knife' ? FX.throwknife : FX.shuriken;
    if (art) {
      // painted: the blade (or a star's point) buried at a slant, the rest showing
      const img = this.scene.add.image(p.x, p.z, art.key, 'f0').setDepth(p.z - 0.1);
      const w = p.data.look === 'knife' ? 20 : 17;
      img.setDisplaySize(w, w * art.fh / art.fw).setOrigin(p.data.look === 'knife' ? 0.85 : 0.5, 0.5).setRotation((p.dir ?? 1) > 0 ? 1.15 : Math.PI - 1.15);
      if (p.data.look !== 'knife') img.scaleY *= 0.45; // a star stands edge-on in the dirt
      this.scene.tweens.add({ targets: img, alpha: 0, delay: 1500, duration: 400, onComplete: () => img.destroy() });
      return;
    }
    const g = this.scene.add.graphics().setDepth(p.z - 0.1);
    g.fillStyle(0x2a2a30, 1).fillRect(p.x - 1, p.z - 7, 2, 7);
    g.fillStyle(0xd8dde4, 1).fillRect(p.x - 0.5, p.z - 6, 1, 3);
    this.scene.tweens.add({ targets: g, alpha: 0, delay: 1500, duration: 400, onComplete: () => g.destroy() });
  }

  // The widow mine going off: a white-hot core, a rolling fireball, a ground-light and
  // a shock ring over the floor, a dust skirt, embers and gravel thrown out, black smoke
  // billowing up after it, a scorch mark, a hard kick of the camera. (A hint of her
  // violet stays in the flash, so it still reads as hers.)
  blast(x, z, r, owner) {
    const s = this.scene;
    this.sound('mineBlast', owner, x);
    s.fx.shake(10, 18);
    s.rumble(1, 0.8, 220);
    softTex(s);
    const puff = (px, py, depth, tint, sc, alpha, add) => {
      const img = s.add.image(px, py, 'soft').setTint(tint).setScale(sc).setAlpha(alpha).setDepth(depth);
      if (add) img.setBlendMode(ADD());
      return img;
    };
    const cy = z - 22;
    // the light it throws on the floor, and the white-hot core
    const glow = puff(x, z - 2, z - 0.5, 0xff9a40, 1, 0.9, true).setScale(r / 18, r / 52);
    s.tweens.add({ targets: glow, alpha: 0, duration: 420, ease: 'Quad.easeIn', onComplete: () => glow.destroy() });
    const core = puff(x, cy, DEPTH.popups - 4, 0xfff6e0, 0.8, 1, true);
    s.tweens.add({ targets: core, scale: 2.6, alpha: 0, duration: 160, ease: 'Cubic.easeOut', onComplete: () => core.destroy() });
    const tint = puff(x, cy, DEPTH.popups - 5, VIOLET, 1.4, 0.35, true);
    s.tweens.add({ targets: tint, scale: 3, alpha: 0, duration: 240, onComplete: () => tint.destroy() });
    // the fireball: billows of flame that swell, climb and burn out yellow -> orange -> red
    for (let i = 0; i < 14; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(0, 22);
      const f = puff(x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, z + 3, [0xffd060, 0xffa030, 0xff7018][i % 3], rand(0.5, 0.9), 0.95, true);
      s.tweens.add({
        targets: f, scale: rand(1.4, 2.3), x: f.x + Math.cos(a) * rand(14, 34), y: f.y + Math.sin(a) * rand(6, 18) - rand(10, 34),
        alpha: 0, duration: rand(260, 480), ease: 'Cubic.easeOut', onComplete: () => f.destroy(),
      });
      s.tweens.addCounter({ from: 0, to: 1, duration: 300, onUpdate: (tw) => f.active && f.setTint(Phaser.Display.Color.GetColor(255, Math.round(200 - 150 * tw.getValue()), Math.round(80 - 70 * tw.getValue()))) });
    }
    // the shock ring, and the dust it drives out low along the floor
    const ring = s.add.ellipse(x, z, 20, 8).setStrokeStyle(3, 0xffd8a8, 0.8).setDepth(z + 0.5).setBlendMode(ADD());
    s.tweens.add({ targets: ring, scaleX: r / 9, scaleY: r / 14, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rand(-0.2, 0.2);
      const dd = puff(x, z - 4, z + 1, 0x6a5a48, 0.5, 0.5, false);
      s.tweens.add({ targets: dd, x: x + Math.cos(a) * r * rand(0.6, 0.95), y: z - 6 + Math.sin(a) * r * 0.22, scale: rand(1.1, 1.7), alpha: 0, duration: rand(500, 800), ease: 'Cubic.easeOut', onComplete: () => dd.destroy() });
    }
    // black smoke rolls up out of the fire and hangs a moment
    for (let i = 0; i < 9; i++) {
      const sm = puff(x + rand(-34, 34), cy + rand(-20, 8), z + 2, pick([0x1e1a18, 0x2a2420, 0x3a322a]), rand(0.6, 1), 0, false);
      const peak = rand(0.1, 0.18);
      const life = rand(900, 1300);
      s.tweens.add({ targets: sm, alpha: peak, duration: 140, delay: rand(60, 160) });
      s.tweens.add({ targets: sm, y: sm.y - rand(40, 90), x: sm.x + rand(-34, 34), scale: rand(2, 3), duration: life, delay: 80, ease: 'Sine.easeOut' });
      s.tweens.add({ targets: sm, alpha: 0, duration: life * 0.6, delay: 80 + life * 0.45, onComplete: () => sm.destroy() });
    }
    // embers and gravel
    for (let i = 0; i < 26; i++) {
      const a = rand(-Math.PI, 0);
      const sp = rand(160, 520);
      s.gore.spawn({ x, z: z + rand(-6, 6), h: rand(10, 40), vx: Math.cos(a) * sp, vz: rand(-60, 60), vh: -Math.sin(a) * sp, tint: pick([0xffe080, 0xffa040, 0xff6a20]), scale: rand(0.18, 0.34), decal: false, life: Math.floor(rand(22, 46)) });
    }
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2);
      s.gore.spawn({ x, z: z + Math.sin(a) * 4, h: rand(2, 16), vx: Math.cos(a) * rand(150, 400), vz: Math.sin(a) * rand(40, 120), vh: rand(150, 420), tint: pick([0x4a3e32, 0x6a5a48, 0x7e6e58]), scale: rand(0.35, 0.7), decal: false, life: Math.floor(rand(20, 36)), texture: 'px', spin: rand(-10, 10) });
    }
    s.gore.scorch?.(x, z, true);
  }

  update() {
    this.drawTethers();
    for (const v of this.mines.values()) v.update();
    for (const [e, g] of this.marks) {
      if (!(e.exposed > 0) || !e.alive || e.removeMe) { g.destroy(); this.marks.delete(e); continue; }
      const x = e.x;
      const y = e.z - e.h - e.stats.body.h - 10 + Math.sin(this.scene.time.now * 0.01) * 1.5;
      const k = Math.min(1, e.exposed / 30);
      if (FX.deathmark) {
        // painted sigil (FX_STRIPS.deathmark), breathing slowly over him
        if (!g.img) { g.clear(); g.img = this.scene.add.image(0, 0, FX.deathmark.key, 'f0').setBlendMode(ADD()); g.img.setDisplaySize(16, 16 * FX.deathmark.fh / FX.deathmark.fw); g.base = g.img.scaleX; g.once('destroy', () => g.img?.destroy()); }
        const pulse = 1 + 0.08 * Math.sin(this.scene.time.now * 0.008);
        g.img.setPosition(x, y).setDepth(e.z + 1).setAlpha(k).setScale(g.base * pulse);
        continue;
      }
      g.clear().setDepth(e.z + 1);
      g.fillStyle(CRIMSON, 0.85 * k).fillTriangle(x - 5, y, x + 5, y, x, y - 8);
      g.fillStyle(VIOLET, 0.9 * k).fillTriangle(x - 5, y, x + 5, y, x, y + 8);
      g.fillStyle(0xffffff, k).fillRect(x - 0.6, y - 4, 1.2, 8);
    }
  }

  // ------------------------------------------------------------ the Bloodtether

  // Her chain dagger in flight or in a man (combat/Bloodtether.js): painted links from the
  // hand of the pose she is in to the pommel of the blade. It snakes as it flies out, snaps
  // straight when it bites, and hangs in a curve when it is wound back empty.
  drawTethers() {
    const s = this.scene;
    for (const f of s.world.fighters) {
      const T = f.tether;
      let v = this.tethers.get(f);
      if (!T || T.phase === 'throw' || f.hidden || !FX.tetherchain || !FX.tetherblade) { if (v) this.hideTether(v); continue; }
      if (!v) {
        v = { links: [], blade: s.add.image(0, 0, FX.tetherblade.key, 'f0').setOrigin(0.04, 0.5) };
        this.tethers.set(f, v);
      }
      const k = depthScale(f.z) * HERO_VISUAL_SCALE;
      const [ox, oh] = TETHER_HANDS[tetherPose(f) ?? 7];
      const hand = { x: f.x + ox * f.facing * k, y: f.z - f.h - oh * k };
      const tip = { x: T.tip.x, y: T.tip.z - T.tip.h };
      const depth = Math.max(f.z, T.tip.z) + 0.6;
      const t = f.fsm.frame - T.at;
      const L = 34 * k;                       // the dagger's length
      const reach = Math.hypot(tip.x - hand.x, tip.y - hand.y);
      if (reach < L * 0.6) { this.hideTether(v); continue; }
      const aim = Math.atan2(tip.y - hand.y, tip.x - hand.x);
      // in a man the blade is buried to the guard: the grip stands out of him
      const inHim = !!T.victim && !T.free;
      const bury = inHim ? 0.52 : 1;
      const end = { x: tip.x - Math.cos(aim) * L * bury, y: tip.y - Math.sin(aim) * L * bury };
      const B = FX.tetherblade;
      v.blade.setVisible(true).setPosition(end.x, end.y).setRotation(aim).setDepth(depth).setScale(L / B.fw);
      if (inHim) v.blade.setCrop(0, 0, B.fw * bury, B.fh); else v.blade.setCrop();
      // the chain's shape: sideways of the straight line from hand to pommel
      const dx = end.x - hand.x; const dy = end.y - hand.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len; const ny = dx / len;
      const snake = T.phase === 'fly' ? Math.min(9, len * 0.05) : T.phase === 'hooked' ? 5 * Math.exp(-t * 0.35) : 0;
      const sag = T.phase === 'back' || T.phase === 'recover' ? Math.min(26, len * 0.14) : 0;
      const at = (u) => {
        const w = Math.sin(u * Math.PI) * snake * Math.sin(u * 13 - f.fsm.frame * 1.1);
        return { x: hand.x + dx * u + nx * w, y: hand.y + dy * u + ny * w + Math.sin(u * Math.PI) * sag };
      };
      const C = FX.tetherchain;
      const step = 10.5 * k;                  // one repeat of the painted links
      const n = Math.max(1, Math.round(len / step));
      let a = at(0);
      for (let i = 0; i < n; i++) {
        const b = at((i + 1) / n);
        const g = v.links[i] ??= s.add.image(0, 0, C.key, 'f0');
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        g.setVisible(true).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2).setRotation(Math.atan2(b.y - a.y, b.x - a.x))
          .setDepth(depth - 0.05).setScale((d + 0.15) / C.fw, step / C.fw);
        a = b;
      }
      for (let i = n; i < v.links.length; i++) v.links[i].setVisible(false);
    }
    for (const [f, v] of this.tethers) if (!s.world.fighters.includes(f)) { this.dropTether(v); this.tethers.delete(f); }
  }

  hideTether(v) { v.blade.setVisible(false); for (const g of v.links) g.setVisible(false); }

  dropTether(v) { v.blade.destroy(); for (const g of v.links) g.destroy(); }

  // ------------------------------------------------------------ finishers

  finisher(b) {
    const { type, victim: v, attacker: f } = b;
    const s = this.scene;
    switch (type) {
      case 'phantomSlash':
        this.sound('phantom', f);
        this.afterimages(f, 2, VIOLET);
        this.steelFlash(v.x, v.z - v.h - v.stats.body.h * 0.55, f.facing, v.z);
        s.gore.spark(v.x, v.z, v.h + v.stats.body.h * 0.55, 0xe8eef8, 6);
        if (b.n === 0) s.slowmo(0.7, 200);
        break;
      case 'phantomLand':
        this.dust(f.x, f.z, 8);
        break;
      case 'phantomReap':
        s.fx.shake(6, 10);
        s.rumble(0.8, 0.8, 120);
        this.sound('swing4', f);
        s.callout('PHANTOM REQUIEM', '#c070ff', 26);
        break;
      case 'lotusThrow':
        this.sound('knife', f);
        break;
      case 'lotusShove':
        this.sound('kick', f);
        s.gore.spark(v.x, v.z, 50, 0xffffff, 6);
        break;
      case 'lotusBlast': {
        this.sound('lotus', f);
        s.slowmo(0.4, 300);
        s.callout('BLACK LOTUS', '#c070ff', 26);
        for (const t of b.targets) {
          s.gore.onKill({ attacker: f, defender: t, dir: Math.sign(t.x - b.spot.x) || 1, move: { cut: 'explosive', damage: 999 }, x: t.x, z: t.z, h: t.h + t.stats.body.h * 0.5, damage: 999, fatality: 'explode' }, s.views.get(t.id));
        }
        break;
      }
      case 'scarletLeap':
        this.sound('vaultLaunch', f);
        this.afterimages(f, 3, VIOLET);
        break;
      case 'scarletStorm': {
        this.sound('fan', f);
        s.slowmo(0.5, 300);
        // a storm of steel out of the sky round them (the stars are only the show here:
        // the finisher's own beats decide who falls)
        for (const t of b.targets) {
          for (let i = 0; i < 4; i++) {
            const tx = t.x + rand(-26, 26);
            const tz = t.z + rand(-8, 8);
            this.streak({ x: b.x, y: b.z - b.h - 40 }, { x: tx, y: tz - rand(0, 50) }, tz);
          }
        }
        break;
      }
      case 'scarletStar':
        this.sound('starHit', f);
        s.gore.spark(v.x, v.z, v.h + 50, 0xe8eef8, 8);
        break;
      case 'scarletImpact':
        this.sound('scarlet', f);
        this.dust(f.x, f.z, 18);
        s.fx.shake(8, 14);
        s.rumble(1, 0.9, 180);
        s.callout('SCARLET SKY', '#c070ff', 26);
        break;
      default:
    }
  }

  // a thrown star's path, drawn as a quick steel streak
  streak(a, b, z) {
    const g = this.scene.add.graphics().setDepth(z + 1).setBlendMode(ADD());
    g.lineStyle(1.4, 0xe8eef8, 0.9).lineBetween(a.x, a.y, b.x, b.y);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 180, onComplete: () => g.destroy() });
    this.scene.gore.spark(b.x, z, z - b.y, 0xe8eef8, 3);
  }

  destroy() {
    for (const v of this.mines.values()) v.destroy();
    for (const g of this.marks.values()) g.destroy();
    for (const v of this.tethers.values()) this.dropTether(v);
    this.mines.clear(); this.marks.clear(); this.tethers.clear();
    this.night?.destroy();
  }
}

// A widow mine on the floor: a squat steel disc, claws that fold out as it arms, a light
// that pulses slowly while it waits and fast once something sets it off. Painted
// (FX_STRIPS.widowmine: shut | opening | armed | set off) when the strip is in; the
// code drawing below stands in until then. The light's glow is drawn over either.
class MineView {
  constructor(scene, m) {
    this.scene = scene;
    this.m = m;
    this.g = scene.add.graphics();
    if (FX.widowmine) {
      this.img = scene.add.image(m.x, m.z, FX.widowmine.key, 'f0').setOrigin(0.5, 0.78);
      this.img.setDisplaySize(26, 26 * FX.widowmine.fh / FX.widowmine.fw);
    }
    this.claw = 0;
    this.t = 0;
  }

  arm() { this.armed = true; }

  update() {
    const src = this.m;
    const g = this.g;
    this.t++;
    if (this.armed) this.claw = Math.min(1, this.claw + 0.2);
    // stuck to a man: it rides on his chest, drawn over him, the light already racing
    const on = src.stuck;
    const m = on ? { x: src.x, z: src.z - on.h - on.stats.body.h * 0.5, cue: 0 } : src;
    g.clear().setDepth(on ? src.z + 1 : src.z - 0.5);
    const fast = m.cue >= 0;
    if (this.img) {
      const fr = !this.armed ? 0 : this.claw < 1 ? 1 : fast ? 3 : 2;
      this.img.setFrame(`f${Math.min(fr, FX.widowmine.count - 1)}`).setPosition(m.x, m.z).setDepth(on ? src.z + 0.9 : src.z - 0.55);
      const pulse = this.armed ? 0.5 + 0.5 * Math.sin(this.t * (fast ? 1.6 : 0.12)) : 0;
      g.fillStyle(fast ? CRIMSON : VIOLET, 0.22 * pulse).fillCircle(m.x, m.z - 4, 7).setBlendMode(ADD());
      return;
    }
    // claws
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const r = 6 + this.claw * 6;
      g.lineStyle(2, 0x1a1a20, 1).lineBetween(m.x, m.z, m.x + Math.cos(a) * r, m.z + Math.sin(a) * r * 0.45);
      g.lineStyle(1, 0x7a7a86, 1).lineBetween(m.x, m.z - 0.5, m.x + Math.cos(a) * r, m.z + Math.sin(a) * r * 0.45 - 0.5);
    }
    // body
    g.fillStyle(0x0c0c10, 1).fillEllipse(m.x, m.z, 16, 8);
    g.fillStyle(0x3a3a44, 1).fillEllipse(m.x, m.z - 1.5, 13, 6);
    g.fillStyle(0x6a6a76, 1).fillEllipse(m.x - 1.5, m.z - 2.5, 6, 2.4);
    // the light
    const pulse = this.armed ? 0.5 + 0.5 * Math.sin(this.t * (fast ? 1.6 : 0.12)) : 0.2;
    g.fillStyle(fast ? CRIMSON : VIOLET, 0.6 + 0.4 * pulse).fillCircle(m.x, m.z - 2.5, 1.6);
    g.fillStyle(fast ? CRIMSON : VIOLET, 0.18 * pulse).fillCircle(m.x, m.z - 2.5, 6);
  }

  destroy() { this.g.destroy(); this.img?.destroy(); }
}
