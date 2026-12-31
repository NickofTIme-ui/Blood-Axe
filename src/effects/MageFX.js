// MageFX.js — The Mage's magic on screen and in the ears: lightning arcs, the force
// blast, blink sparks, the barriers themselves, and his finishers. It only listens to
// world events (combat/Mage.js, combat/Barrier.js) — nothing here changes the fight, so
// it may use Math.random freely.
//
// PAINTED (2026-11-24, ChatGPT, docs/mage-art-prompts.md section 14): the lightning
// bolts, the zap bursts, the sky strike's blast on the floor, the meteor's fire, the force
// wave, the blink, the rune circles, the staff's charge and the stone spikes are painted
// strips (FX.mage*, data/spriteStrips.js) played by paint() below. Each falls back to the
// old code drawing while its file is missing.
//
// Built from code-drawn shapes and the shared particle/flame systems (effects/Gore.js,
// effects/Burn.js). Sounds reuse the game's samples, pitched and layered; the lightning
// has its own code-made crackle and thunder (elec* in core/Sfx.js). MAGE_SOUNDS below is the
// one place to swap them.

import { lightFlash } from './lightFlash.js';
import { dustRing } from './floorArt.js';
import { DEPTH } from '../view/depths.js';
import { playSfx, DK, REC } from '../core/Sfx.js';
import { FX } from '../view/stripImporter.js';
import { STORM_LIGHT } from '../view/SpellLight.js';
import { cutPieces } from '../view/envArt.js';
import { MAGE_FINISHERS } from '../combat/Mage.js';

const rand = (a, b) => a + Math.random() * (b - a);
const ADD = () => Phaser.BlendModes.ADD;
const FLASH_MAX = 150; // px: the biggest a zap burst gets (additive: bigger is only whiter)

// Each sound event of his kit -> [sample, options] layers (core/Sfx.js keys).
// (2026-11-24: recorded spell, stone and fire takes layered in: REC.mageSpell / mageStone /
// mageFire, and a teleport for the blink; credits in assets/audio/sfx/CREDITS-recorded.txt)
export const MAGE_SOUNDS = {
  staffSwing: [['swingAlt', { volume: 0.45, pitch: -350 }]],
  staffImpact: [['kick', { volume: 0.55, pitch: 250 }]],
  // the STORM HAMMER (Nick 2026-12-20: "a badass Lightning staff hammer, a magical blunt
  // weapon"): iron meeting a man, a deep thud under it and a crack of thunder
  hammerImpact: [['kick', { volume: 0.8, pitch: -350 }], ['guardThud', { volume: 0.55, pitch: -500, minGapMs: 60 }], ['elecThunder', { volume: 0.22, pitch: 500, minGapMs: 120 }]],
  hammerBig: [['kick', { volume: 1, pitch: -900 }], ['dkBone', { volume: 0.45, pitch: -200, minGapMs: 120 }], ['elecThunder', { volume: 0.45, pitch: 100, minGapMs: 200 }]],
  staffBlock: [['block', { volume: 0.7, pitch: -450 }]],
  magicBlock: [['block', { volume: 0.5, pitch: 900 }], [REC.mageSpell, { volume: 0.35, pitch: 300 }]],
  boltCharge: [['fireWhoosh', { volume: 0.25, pitch: 900 }], [REC.mageSpell, { volume: 0.4, minGapMs: 200 }]], // force blast / rupture build-up (not electric)
  elecCharge: [['elecCharge', { volume: 0.55, spread: 80, minGapMs: 200 }]],
  elecFull: [[REC.mageSpell, { volume: 0.45, pitch: 200 }], ['elecJump', { volume: 0.5, pitch: -200 }]],
  boltCast: [['mageShock', { volume: 0.9 }], ['kick', { volume: 0.4, pitch: -300 }]],
  boltImpact: [['elecShock', { volume: 0.9, minGapMs: 30 }], ['block', { volume: 0.25, pitch: 1700, minGapMs: 30 }]],
  boltJump: [['elecJump', { volume: 0.6, minGapMs: 25 }]],
  force: [[DK.whooshLong, { volume: 0.9, pitch: -500, spread: 80 }], ['dkBlast', { volume: 0.8, pitch: -200, spread: 80 }], [DK.bodyBig, { volume: 0.8, pitch: -400 }]], // (Deadly Kombat)
  blinkOut: [[DK.whoosh, { volume: 0.7, pitch: 500 }], ['mageBlink', { volume: 0.7, pitch: 150 }]],
  blinkIn: [[DK.whoosh, { volume: 0.5, pitch: -200 }], ['dkPop', { volume: 0.5, pitch: 300 }]],
  barrierCast: [[DK.whooshLong, { volume: 0.6, pitch: -300 }], ['dkSlam', { volume: 0.9, pitch: -500, spread: 60 }], [REC.mageSpell, { volume: 0.45, pitch: -400 }], [REC.mageStone, { volume: 0.8, pitch: -300 }]],
  earthUp: [[REC.mageStone, { volume: 1, pitch: -200 }], ['kick', { volume: 1, pitch: -1300 }], ['block', { volume: 0.5, pitch: -1100 }]],
  rockWall: [['mageRockWall', { volume: 1, spread: 60 }], ['kick', { volume: 0.5, pitch: -1300 }]], // (Nick's own take, 2026-11-30)
  earthDown: [['kick', { volume: 0.7, pitch: -1500 }]],
  earthHit: [[REC.mageStone, { volume: 0.7, minGapMs: 60 }], ['dkSlam', { volume: 0.6, pitch: -700, minGapMs: 60 }], ['kick', { volume: 0.5, pitch: -1100, minGapMs: 60 }]],
  earthBreak: [[REC.mageStone, { volume: 1, pitch: -500 }], ['kick', { volume: 1, pitch: -1600 }], ['heavySwing', { volume: 0.5, pitch: -900 }], ['block', { volume: 0.4, pitch: -1300 }]],
  storm: [['lightningStrike', { volume: 0.9, spread: 60, minGapMs: 400 }], ['kick', { volume: 0.8, pitch: -1400 }]],
  rupture: [['kick', { volume: 1, pitch: -600 }], ['finisher', { volume: 0.6, pitch: -800 }]],
  embers: [['fireWhoosh', { volume: 1, pitch: -500 }], [REC.mageFire, { volume: 0.7 }], ['kick', { volume: 0.7, pitch: -1100 }]],
  // IMPALING SPIRES (X finisher): the staff driven into the floor, the stone bursting up
  // through a man, and the spires shattering
  spiresSlam: [[REC.mageStone, { volume: 0.9, pitch: -400 }], ['kick', { volume: 1, pitch: -1400 }], ['heavySwing', { volume: 0.5, pitch: -700 }]],
  spiresErupt: [['impaleKick', { volume: 1 }], ['kick', { volume: 0.9, pitch: -1300, minGapMs: 40 }], ['bloodSplatter', { volume: 0.8, minGapMs: 40 }]],
  spiresShatter: [[REC.mageStone, { volume: 1, pitch: -200 }], ['kick', { volume: 1, pitch: -1600 }], ['block', { volume: 0.5, pitch: -1300 }], ['bloodSplatter', { volume: 0.6 }]],
  // the rework (2026-11-04): the staff crackles, the lightning bites back, the wall has spikes
  staffShock: [['elecZap', { volume: 0.35, minGapMs: 50 }]],
  jab: [['bladeOut', { volume: 0.6, pitch: 300 }], ['kick', { volume: 0.5, pitch: 100 }]],
  twirlHit: [['swingAlt', { volume: 0.3, pitch: 500, minGapMs: 60 }]],
  vault: [['heavySwing', { volume: 0.6, pitch: 200 }]],
  thunderStaff: [['lightningStrike', { volume: 0.8, minGapMs: 200 }], ['kick', { volume: 0.9, pitch: -1200 }]],
  staticBurst: [['elecShock', { volume: 0.7, minGapMs: 40 }]],
  deflect: [['clash', { volume: 0.5, pitch: 700, minGapMs: 60 }]],
  impale: [['impaleKick', { volume: 0.9 }], ['bloodSplatter', { volume: 0.8 }], ['kick', { volume: 0.6, pitch: -1300 }]],
  graze: [['bloodSplatter', { volume: 0.5, pitch: 300 }], ['block', { volume: 0.4, pitch: -900 }]],
  // the second set (2026-11-15): Updraft, Skyfall Bolt, Meteor Drop, the skill tree's moves
  updraft: [['heavySwing', { volume: 0.6, pitch: 600 }], ['fireWhoosh', { volume: 0.5, pitch: 700 }]],
  meteorFall: [['fireWhoosh', { volume: 0.9, pitch: -200 }], [REC.mageFire, { volume: 0.7, pitch: -300 }]],
  meteorLand: [[REC.mageStone, { volume: 1, pitch: -600 }], ['kick', { volume: 0.9, pitch: -1500 }], [REC.mageFire, { volume: 0.6, pitch: -400 }]],
  stoneSpike: [[REC.mageStone, { volume: 0.7, minGapMs: 30 }], ['kick', { volume: 0.8, pitch: -1200, minGapMs: 30 }], ['block', { volume: 0.35, pitch: -1000, minGapMs: 30 }]],
  spikeImpale: [['impaleKick', { volume: 0.8, minGapMs: 60 }], ['bloodSplatter', { volume: 0.6, minGapMs: 60 }]],
};
const STAFF_FX = ['staff', 'pulse', 'jab', 'twirl', 'vault', 'thunderStaff', 'updraft'];

export class MageFX {
  constructor(scene) {
    this.scene = scene;
    this.walls = new Map(); // barrier -> its view
    const ev = scene.world.events;
    const isMage = (f) => f?.stats?.archetype === 'mage';

    ev.on('attackStart', ({ fighter, state }) => {
      if (!isMage(fighter)) return;
      if (['light1', 'light2', 'light3', 'airAttack', 'twirlEnd'].includes(state)) this.sound('staffSwing', fighter);
      if (state === 'shoulder') this.sound('vault', fighter);
      if (state === 'thunder') { this.sound('elecFull', fighter); this.flashAt(this.staffTip(fighter), 0xe0f0ff, 20); }
      if (state === 'updraft') this.sound('updraft', fighter);
    });
    // ---- the second set (2026-11-15)
    ev.on('skyfallCall', ({ fighter }) => { this.rune(fighter.x, fighter.z, 150, { life: 40, bright: true }); this.sound('elecCharge', fighter); this.flashAt(this.staffTip(fighter), 0xe0f0ff, 22); this.darken(40, 0.25); });
    ev.on('skyfallBolt', (e) => this.skyfall(e));
    ev.on('plungeStart', ({ fighter }) => { if (isMage(fighter)) { this.sound('meteorFall', fighter); this.flashAt(this.staffTip(fighter), 0xffc070, 26); } });
    ev.on('leapSmash', ({ fighter, x, z }) => { if (isMage(fighter)) this.meteor(fighter, x, z); });
    ev.on('spikesStart', ({ fighter }) => this.sound('barrierCast', fighter));
    ev.on('stoneSpike', (e) => this.stoneSpike(e));
    ev.on('wallShatter', ({ barrier, hits }) => this.shatter(barrier, hits));
    ev.on('blinkStrike', ({ fighter, target }) => {
      const c = { x: target.x, y: target.z - target.h - target.stats.body.h * 0.6 };
      this.bolt({ x: c.x - fighter.facing * 40, y: c.y - 10 }, { x: c.x + fighter.facing * 40, y: c.y + 6 }, target.z, false, 0.8);
      this.flashAt(c, 0xc8b8ff, 18);
      this.sound('boltImpact', fighter);
    });
    ev.on('tempestStart', ({ fighter, frames }) => { this.rune(fighter.x, fighter.z, 240, { life: frames, bright: true }); this.sound('elecFull', fighter); this.darken(frames, 0.5); this.tempestRise(fighter, frames); });
    ev.on('tempestWave', ({ fighter }) => { this.sound('storm', fighter); this.scene.fx?.shake(6, 12); });
    ev.on('twirlHit', ({ fighter }) => this.sound('twirlHit', fighter));
    // ---- the air and the run (2026-11-26): DOWNBURST, FALLING BULWARK, COMET
    ev.on('downburst', (e) => this.downburst(e));
    ev.on('wardStart', ({ fighter, air }) => { if (air) { this.sound('boltCharge', fighter); this.flashAt(this.staffTip(fighter), 0xffd8a0, 18); } });
    ev.on('wallDrop', (e) => this.wallDrop(e));
    ev.on('cometCall', ({ fighter }) => { this.sound('elecCharge', fighter); this.rune(fighter.x, fighter.z, 110, { life: 16, bright: true }); this.flashAt(this.staffTip(fighter), 0xe0f0ff, 18); });
    ev.on('cometGo', (e) => this.comet(e));
    ev.on('cometHit', ({ fighter, target }) => {
      const c = { x: target.x, y: target.z - target.h - target.stats.body.h * 0.6 };
      this.crawl(target, 1.4);
      this.bolt({ x: c.x - fighter.facing * 30, y: c.y - 30 }, { x: c.x + fighter.facing * 20, y: c.y + 30 }, target.z, false, 0.7);
      this.sound('boltImpact', fighter);
    });
    ev.on('cometArrive', ({ fighter, x, z, hits }) => {
      this.blinkPuff(x, z, fighter, false);
      this.pulse(x, z, 0, 0x9ab8ff, 70 + hits * 10);
      this.sound('blinkIn', fighter);
      if (hits) this.scene.fx?.shake(4 + hits * 2, 10);
    });
    ev.on('jump', ({ fighter }) => { if (isMage(fighter)) this.pulse(fighter.x, fighter.z, 4, 0xffa040, 26); });
    ev.on('hit', (e) => {
      if (!isMage(e.attacker)) return;
      const fx = e.move.fx;
      if (STAFF_FX.includes(fx)) {
        // every staff blow lands with a crackle: the man jolts, sparks of the lantern's fire
        // and the staff's blue light burst off him, little arcs lick over him
        const big = fx === 'pulse' || fx === 'vault' || fx === 'thunderStaff' || fx === 'updraft';
        this.sound(big ? 'hammerBig' : 'hammerImpact', e.attacker, e);
        this.sound('staffShock', e.attacker, e);
        this.staffShock(e, big ? 1.6 : 1);
        this.hammerCrack(e, big);
        if (fx === 'pulse') this.pulse(e.attacker.x + e.attacker.facing * 60, e.attacker.z, 2, 0xb8a8ff, 80);
        if (fx === 'thunderStaff') this.thunderStaff(e);
      }
    });
    ev.on('block', (e) => { if (isMage(e.defender)) this.ward(e.defender, false); });
    ev.on('parry', (e) => { if (isMage(e.defender)) this.ward(e.defender, true); });

    ev.on('boltCharge', ({ fighter }) => {
      this.sound('elecCharge', fighter);
      // the lantern swells with the held bolt until it goes
      this.chargeOrb(fighter, () => fighter.state === 'bolt' && !fighter.boltFired, () => this.staffTip(fighter),
        () => Math.min(1, (fighter.boltCharge ?? 0) / 28));
    });
    ev.on('boltChargeFull', ({ fighter }) => { this.sound('elecFull', fighter); this.flashAt(this.staffTip(fighter), 0xffd890, 18); });
    ev.on('boltCast', ({ fighter, plan, charged }) => {
      this.sound('boltCast', fighter);
      if (charged) this.sound('storm', fighter); // held Y: the overcharged bolt is a real lightning strike
      if (!plan.hits.length) this.bolt(this.staffTip(fighter), { x: plan.end.x, y: plan.end.z - plan.end.h }, fighter.z, charged, 0.6);
    });
    ev.on('lightningArc', (a) => this.arc(a));
    // THE STORMCALLER (combat/Storm.js): a crackling field on the ground; a bolt from the sky
    ev.on('stormField', ({ field }) => this.stormField(field));
    ev.on('stormShock', ({ field, target }) => {
      this.bolt({ x: field.x + rand(-20, 20), y: field.z - 4 }, { x: target.x, y: target.z - target.h - 40 }, target.z, false, 0.7);
      this.sound('elecCharge', field.by);
    });
    ev.on('thunderStrike', ({ strike }) => this.thunder(strike));
    ev.on('forceBlast', (b) => this.force(b));
    ev.on('forceCharge', ({ fighter }) => {
      this.sound('boltCharge', fighter);
      const f = fighter;
      this.chargeOrb(f, () => f.state === 'force' && !f.forceAt,
        () => ({ x: f.x + f.facing * 34, y: f.z - f.h - (f.stats.hover?.height ?? 0) - 62 }),
        () => Math.min(1, (f.forceCharge ?? 0) / 34));
    });
    ev.on('forceChargeFull', ({ fighter }) => { this.sound('magicBlock', fighter); this.flashAt({ x: fighter.x + fighter.facing * 20, y: fighter.z - 70 }, 0xeef0ff, 16); });
    ev.on('blinkOut', ({ fighter, x, z }) => { this.sound('blinkOut', fighter); this.blinkPuff(x, z, fighter, true); });
    ev.on('blinkIn', ({ fighter, x, z }) => { this.sound('blinkIn', fighter); this.blinkPuff(x, z, fighter, false); });
    ev.on('wardSlam', ({ fighter }) => this.sound('barrierCast', fighter));

    ev.on('barrierUp', ({ barrier }) => this.wallUp(barrier));
    ev.on('barrierDown', ({ barrier, broken }) => this.wallDown(barrier, broken));
    ev.on('barrierGone', ({ barrier }) => { this.walls.get(barrier)?.destroy(); this.walls.delete(barrier); });
    ev.on('barrierHit', (e) => {
      this.sound('earthHit', e.by, e.barrier);
      this.walls.get(e.barrier)?.cracked(e);
    });

    ev.on('finisherBeat', (b) => this.finisher(b));

    // STATIC (combat/Mage.js): crackling on the men his staff has marked; set off by a bolt
    ev.on('staticMark', ({ target, n }) => this.crawl(target, 0.6 + n * 0.2));
    ev.on('staticBurst', ({ by, target, n }) => this.staticBurst(by, target, n));
    // THE OVERCHARGE BURST (Y held, combat/Storm.js burst): held up crackling, then he blows apart
    ev.on('overchargeHold', ({ burst, target }) => this.overchargeHold(burst, target));
    ev.on('overchargeBurst', ({ burst, target }) => this.overchargeBurst(burst.by, target));
    ev.on('arrowDeflect', ({ fighter }) => {
      this.sound('deflect', fighter);
      this.scene.gore.spark(fighter.x + fighter.facing * 30, fighter.z, fighter.h + 70, 0xe0f0ff, 10);
    });
    // THE SPIKED WALL (combat/Barrier.js)
    ev.on('wallImpale', (e) => this.impaled(e));
    ev.on('wallGraze', (e) => {
      this.sound('graze', e.barrier.owner, e);
      this.scene.gore.burst(e.x, e.z, e.h, e.side, 10, 0.7);
      this.walls.get(e.barrier)?.bloody?.(e.z, e.h, 0.4, e.side);
    });
  }

  // ------------------------------------------------------------ the rework (2026-11-04)

  // A staff blow's crackle on the man it lands on.
  staffShock(e, power = 1) {
    const d = e.defender;
    // the storm crystal's colours: ice-blue and violet (2026-12-20, was the lantern's amber).
    // Arcs crawling round his outline, his face and the wound left open in the middle: it used
    // to be two stars and a soft flash stacked over both men, a white ball (Nick, round 2)
    this.crawl(d, power);
    const top = d.z - d.h - d.stats.body.h;
    for (let i = 0; i < Math.round(1.4 * power); i++) {
      const side = i % 2 ? 1 : -1; // (down his flanks, not across his chest)
      const y0 = top + rand(10, d.stats.body.h * 0.6);
      const x0 = d.x + side * d.stats.body.w * rand(0.4, 0.6);
      this.bolt({ x: x0, y: y0 }, { x: x0 + side * rand(0, 14), y: y0 + rand(24, 40) }, d.z, false, 0.45, 'hammerbolts');
    }
    if (!FX.hammerzap) this.paint('magezap', e.x, e.z - e.h, { h: 60 * power, depth: e.z + 2.5, fps: 30, from: 4, rot: rand(0, Math.PI * 2) });
  }

  // Lightning crawling over a man for a few ticks: the hammer's painted arcs, whose middle is
  // left dark, stretched to his height and swapped every other tick. One set to a man however
  // many blows land on him, so they never pile up into white.
  crawl(d, power = 1) {
    const P = FX.hammercrackle;
    if (!P) return;
    this.crawls ??= new Map();
    const life = Math.round(9 + 5 * power);
    const on = this.crawls.get(d);
    if (on) { on.left = Math.max(on.left, life); on.power = Math.max(on.power, power); return; }
    const c = { left: life, power, img: this.scene.add.image(d.x, d.z, P.key, 'f0').setBlendMode(ADD()) };
    this.crawls.set(d, c);
    this.dressCrawl(d, c);
  }

  dressCrawl(d, c) {
    const P = FX.hammercrackle; const B = d.stats.body;
    if (c.left % 2 === 0 || !c.dressed) {
      c.dressed = true;
      c.img.setFrame(`f${Math.floor(Math.random() * P.count)}`).setFlip(Math.random() < 0.5, Math.random() < 0.5);
      c.k = rand(0.92, 1.08);
    }
    const h = B.h * (1.02 + 0.1 * c.power) * c.k; const w = Math.max(B.w * 1.9, B.h * 0.72) * c.k;
    c.img.setPosition(d.x, d.z - d.h - B.h * 0.52).setDepth(d.z + 1.4).setDisplaySize(w * P.fw / P.fh, h)
      .setAlpha(Math.min(0.85, c.left / 7) * rand(0.75, 1));
  }

  tickCrawls() {
    if (!this.crawls?.size) return;
    const now = this.scene.world.frame;
    if (now === this.crawlTick) return;
    this.crawlTick = now;
    for (const [d, c] of this.crawls) {
      if (--c.left <= 0 || d.removeMe) { c.img.destroy(); this.crawls.delete(d); } else this.dressCrawl(d, c);
    }
  }

  // The storm hammer's head landing: the storm crystal in it discharges into the man (a
  // forked bolt from the head to him), arcs hugging the head, and a ring of broken arcs
  // jumping off the contact. The big ground smash starts its floor lightning at the frame where
  // the middle has opened: the ones before it are a white ball. Heavier blows shake the screen.
  hammerCrack(e, big) {
    const a = e.attacker; const d = e.defender;
    const tip = this.staffTip(a);
    const hit = { x: e.x, y: e.z - e.h };
    this.stormLight(hit, d.z, big ? 0.95 : 0.6, big ? 360 : 260, big ? 190 : 130);
    this.bolt(tip, hit, d.z, false, big ? 0.6 : 0.4, 'hammerbolts');
    // ChatGPT's painted discharge (art/hammer-fx/): a blue-white star and shock ring with
    // violet arcs on him, and on the heavy blows the lightning bursting along the floor
    // (played from the frame its white star has burnt out: the arcs and the broken ring)
    if (!big) this.paint('hammercrackle', tip.x, tip.y, { h: 62, depth: a.z + 2.6, fps: 30, from: Math.floor(rand(0, 4)), rot: rand(0, Math.PI * 2), alpha: 0.75 });
    // (a swing through a crowd: the first two men carry the show, the rest only crawl)
    const now = this.scene.world.frame;
    if (now !== this.crackAt) { this.crackAt = now; this.crackN = 0; }
    if (this.crackN++ < 2) {
      this.paint('hammerzap', hit.x, hit.y, { h: big ? 120 : 88, depth: d.z + 2.6, from: big ? 5 : 4, fps: 22, rot: rand(-0.5, 0.5), flip: Math.random() < 0.5, alpha: big ? 0.7 : 0.9 });
      if (big) this.paint('hammerslam', d.x, d.z + 4, { h: 120, oy: 1, depth: d.z + 1.3, from: 3, alpha: 0.85, flip: Math.random() < 0.5 });
    }
    this.scene.fx?.shake(big ? 6 : 2.5, big ? 10 : 6);
  }

  // Y, Y, X: the lightning comes down through the staff onto him.
  thunderStaff(e) {
    const d = e.defender;
    this.sound('thunderStaff', e.attacker, d);
    this.bolt({ x: d.x + rand(-10, 10), y: d.z - d.h - 420 }, { x: d.x, y: d.z - d.h - 10 }, d.z, true, 1);
    this.pulse(d.x, d.z, 2, 0xe0f0ff, 90);
    this.blastAt('magethunder', d.x, d.z, 110, { rush: [2, 50] });
    this.scene.fx.shake(8, 14);
  }

  // His marks set off: the man lights up from within.
  staticBurst(by, t, n) {
    this.sound('staticBurst', by, t);
    const c = { x: t.x, y: t.z - t.h - t.stats.body.h * 0.55 };
    this.crawl(t, 1 + n * 0.3);
    this.paint('hammerzap', c.x, c.y, { h: 80 + n * 20, depth: t.z + 2.6, from: 3, fps: 24, alpha: 0.9 });
    for (let i = 0; i < n + 1; i++) {
      const a = rand(0, Math.PI * 2);
      this.bolt(c, { x: c.x + Math.cos(a) * rand(30, 60), y: c.y + Math.sin(a) * rand(20, 46) }, t.z, false, 0.45);
    }
  }

  // Thrown up on the current: lightning crawling all over him until the charge lets go.
  overchargeHold(b, t) {
    this.scene.everyTick(b.delay + 2, (k) => {
      if (!t.alive || k > b.delay) return false;
      const c = { x: t.x, y: t.z - t.h - t.stats.body.h * 0.55 };
      if (k % 2 === 0) {
        const a = rand(0, Math.PI * 2);
        this.bolt({ x: c.x + Math.cos(a) * rand(8, 20), y: c.y + Math.sin(a) * rand(10, 34) }, { x: c.x + Math.cos(a + 2) * rand(20, 44), y: c.y + Math.sin(a + 2) * rand(20, 50) }, t.z, false, 0.5);
      }
      if (k % 4 === 0) this.crawl(t, 1);
      if (k === Math.floor(b.delay / 2)) this.sound('elecCharge', b.by, t);
      return true;
    });
  }

  // ...and it lets go: a blinding crack, and he comes apart in the air.
  overchargeBurst(by, t) {
    const s = this.scene;
    const c = { x: t.x, y: t.z - t.h - t.stats.body.h * 0.5 };
    this.sound('storm', by, t);
    this.flashAt(c, 0xe8f2ff, 46);
    this.paint('magezap', c.x, c.y, { h: 260, depth: t.z + 3, fps: 20 });
    for (let i = 0; i < 6; i++) {
      const a = rand(0, Math.PI * 2);
      this.bolt(c, { x: c.x + Math.cos(a) * rand(50, 110), y: c.y + Math.sin(a) * rand(40, 90) }, t.z, i < 2, 0.8);
    }
    s.gore.spark(t.x, t.z, t.h + t.stats.body.h * 0.5, 0xffffff, 26);
    s.fx.shake(10, 18);
    s.rumble?.(1, 0.9, 220);
    s.slowmo?.(0.4, 260);
  }

  // A man run through on the spikes of his wall.
  impaled(e) {
    const s = this.scene;
    this.sound('impale', e.by, e);
    s.gore.burst(e.x, e.z, e.h, e.side, 34, 1.2);
    s.gore.burst(e.x, e.z, e.h, -e.side, 10, 0.5); // (out of his back too, onto the stone)
    s.fx.shake(9, 18);
    s.hitstopAll?.(8);
    this.walls.get(e.barrier)?.bloody?.(e.z, e.h, 1, e.side);
    s.callout?.(e.thrownBy && e.thrownBy !== e.by && e.thrownBy.team === 'player' ? 'SPIKED! TEAMWORK' : 'SPIKED!', '#ff2a1a', 34);
  }

  // ------------------------------------------------------------ the second set (2026-11-15)

  // The sky goes dark over the field for a while (the Skyfall Bolt, the Tempest).
  darken(frames, alpha) {
    const s = this.scene; const cam = s.cameras.main;
    const sh = s.add.rectangle(0, 0, cam.width * 3, cam.height * 3, 0x060818, 1).setScrollFactor(0).setDepth(DEPTH.popups - 20).setAlpha(0);
    s.tweens.add({ targets: sh, alpha, duration: 140, yoyo: true, hold: Math.max(0, frames * 16.7 - 280), onComplete: () => sh.destroy() });
  }

  // X, X, RT, Y: the bolt from the sky through the man he threw up.
  skyfall({ caster, targets, x, z, h }) {
    const list = targets.length ? targets : [{ x, z, h, stats: { body: { h: 0 } } }];
    for (const t of list) {
      const p = { x: t.x, y: t.z - t.h - t.stats.body.h * 0.5 };
      this.bolt({ x: p.x + rand(-20, 20), y: p.y - 520 }, p, t.z, true, 1.6);
      this.bolt({ x: p.x + rand(-60, 60), y: p.y - 520 }, { x: p.x, y: t.z - 6 }, t.z, true, 1.2);
      this.flashAt(p, 0xffffff, 40);
      this.blastAt('magethunder', t.x, t.z, 130, { rush: [2, 50] });
    }
    this.sound('storm', caster, list[0]);
    this.scene.fx?.shake(12, 18);
    this.scene.slowmo?.(0.55, 220);
  }

  // Meteor Drop lands: the floor bursts in a ring of arcane fire and stone.
  meteor(f, x, z) {
    this.sound('meteorLand', f, x);
    this.blastAt('magemeteor', x, z, 170, { fps: 16 });
    this.pulse(x, z, 0, 0xffa040, 120);
    this.pulse(x, z, 0, 0x9ab8ff, 90);
    this.flashAt({ x, y: z - 20 }, 0xffd8a0, 44);
    this.scene.gore.spark(x, z, 10, 0xffa040, 18);
    this.scene.gore.spark(x, z, 10, 0x9ab8ff, 12);
  }

  // One spike of Stone Spikes: one of the painted mine shards (assets/env/mine/
  // collapse_spikes.png) turned point-up, punching out of the floor and sinking back.
  stoneSpike({ line, i, x, z, hits }) {
    const s = this.scene;
    const names = [0, 1, 2, 3, 4, 5].map((n) => `collapse-spike-${n}`);
    this.sound('stoneSpike', line.by, x);
    if (hits.length) this.sound('spikeImpale', line.by, x);
    s.quakeFX?.dust(x, z, 2, 0.6);
    for (let k = 0; k < 4; k++) s.quakeFX?.rock(x + rand(-10, 10), z, rand(-80, 80), rand(120, 260), 0.45);
    const P = FX.magespikes;
    if (P) {
      // painted: the spikes of glowing-seamed stone punch up out of the floor, the
      // ground cracks orange under them, and they sink back
      this.pulse(x, z, 0, 0xffa040, 40);
      for (let k = 0; k < 2; k++) {
        const len = rand(96, 140) * (k ? 0.68 : 1) * (hits.length ? 1.15 : 1);
        const sc = len / P.fh;
        const sp = s.add.image(x + (k ? rand(-18, 18) : 0), z + 4 + (k ? 3 : 0), P.key, `f${(i * 2 + k + Math.floor(rand(0, 6))) % P.count}`)
          .setOrigin(0.5, 1).setFlipX(Math.random() < 0.5).setRotation(rand(-0.12, 0.12)).setDepth(z + 0.4 + k * 0.1).setScale(sc * 0.7, 0.01);
        s.tweens.add({ targets: sp, scaleY: sc, scaleX: sc, duration: 80, ease: 'Back.easeOut' });
        s.tweens.add({ targets: sp, scaleY: 0.01, alpha: 0.5, delay: 560 + k * 60, duration: 260, ease: 'Quad.easeIn', onComplete: () => sp.destroy() });
      }
      return;
    }
    if (!cutPieces(s, 'collapse-spikes-src', names)) return;
    for (let k = 0; k < 2; k++) {
      const len = rand(70, 104) * (k ? 0.7 : 1);
      const sp = s.add.image(x + (k ? rand(-16, 16) : 0), z + (k ? 4 : 0), names[(i * 2 + k) % 6]).setOrigin(0, 0.5)
        .setRotation(-Math.PI / 2 + rand(-0.15, 0.15)).setDepth(z + 0.4 + k * 0.1).setScale(0.01);
      const sc = len / sp.frame.width;
      s.tweens.add({ targets: sp, scale: sc, duration: 70, ease: 'Back.easeOut' });
      s.tweens.add({ targets: sp, scaleX: 0.01, alpha: 0.4, delay: 520 + k * 60, duration: 260, ease: 'Quad.easeIn', onComplete: () => sp.destroy() });
    }
  }

  // Shatter: the slabs of a wall thrown outward as it comes down.
  shatter(b, hits) {
    const s = this.scene;
    this.sound('earthBreak', b.owner, b);
    s.fx?.shake(hits.length ? 8 : 5, 14);
    const bd = s.world.bounds;
    for (let z = bd.minZ; z < bd.maxZ; z += 24) {
      for (const side of [-1, 1]) s.quakeFX?.rock(b.x + side * b.half, z, side * rand(120, 320), rand(160, 300), 0.7);
    }
  }

  // The Tempest: he rises on the storm, sparks round him while it lasts.
  tempestRise(f, frames) {
    this.scene.everyTick(frames, (k) => {
      if (!f.alive || f.state !== 'tempest') return false;
      if (k % 3 === 0) this.scene.gore.spark(f.x + rand(-20, 20), f.z, f.h + rand(40, 120), k % 2 ? 0x9ab8ff : 0xe0f0ff, 3);
      if (k % 9 === 0) this.bolt(this.staffTip(f), { x: this.staffTip(f).x + rand(-40, 40), y: this.staffTip(f).y - rand(60, 140) }, f.z, false, 0.5);
      return true;
    });
  }

  // ------------------------------------------------------------ helpers

  sound(name, near, at = near) {
    const loud = !near || near.team === 'player' ? 1 : 0.5;
    for (const [key, o] of MAGE_SOUNDS[name] ?? []) playSfx(this.scene, key, { spread: 120, minGapMs: 40, ...o, x: at, volume: (o.volume ?? 1) * loud });
  }

  // the lantern on his staff: where his painted pose has it marked, else about where it
  // sits when he thrusts the staff out to cast
  // The light a bolt or a crack throws on everything round it (view/SpellLight.js): cold
  // blue-white, short, and on one channel so a chain of lightning flickers instead of strobing.
  // p: a screen point; z: the floor line under it.
  stormLight(p, z, k = 0.7, r = 300, ms = 150) {
    this.scene.spellLight?.flash(p.x, z, Math.max(0, z - p.y), { r, k, color: STORM_LIGHT, ms, channel: 'storm', gap: 260 });
  }

  staffTip(f) {
    const p = this.scene.views?.get(f.id)?.staffTip?.();
    if (p) return p;
    return { x: f.x + f.facing * 30, y: f.z - f.h - (f.stats.hover?.height ?? 0) - 86 };
  }

  flashAt(p, color, r) {
    if ((color & 255) >= ((color >> 16) & 255)) this.stormLight(p, p.y + 90, Math.min(0.8, r / 40), 160 + r * 5, 130);
    // painted: a zap burst of about the flash's size (the flash is a crack of light)
    if (FX.magezap && r >= 14) {
      // (the frames with a white heart are over in two ticks; its arcs and embers are the show)
      this.paint('magezap', p.x, p.y, { h: Math.min(FLASH_MAX, r * 4.2), depth: DEPTH.popups - 4, fps: 30, from: 1, rush: [2, 34], alpha: 0.9 });
      return;
    }
    lightFlash(this.scene, p.x, p.y, Math.min(r, 26), color, { alpha: 0.45, grow: 1.6, ms: 130, depth: DEPTH.popups - 4 });
  }

  // Play one of the painted spell strips once at (x, y). h: height on screen; oy: origin
  // (1 = feet on the point, for blasts on the floor); add: drawn as light (the glow sheets);
  // glow: an extra additive copy over a solid sheet (fire and smoke); from/to: frame range.
  // rush: [frame, ms]: the frames up to that one all go by in that time (a strip's white-hot
  // start: a flash, not a ball standing in front of the fight).
  // Returns the image, or null when the strip isn't in.
  paint(name, x, y, { h = 100, oy = 0.5, ox = 0.5, depth = 0, add = true, glow = 0, fps, flip = false, rot = 0, alpha = 1, from = 0, to, sx = 1, rev = false, rush = null } = {}) {
    const P = FX[name];
    if (!P) return null;
    const s = this.scene;
    const last = (to ?? P.count - 1);
    const sc = h / P.fh;
    const imgs = [];
    for (const g of glow ? [false, true] : [false]) {
      const img = s.add.image(x, y, P.key, `f${from}`).setOrigin(ox, oy).setScale(sc * sx, sc).setDepth(depth + (g ? 0.01 : 0))
        .setFlipX(flip).setRotation(rot).setAlpha(g ? glow : alpha);
      if (add || g) img.setBlendMode(ADD());
      imgs.push(img);
    }
    const t = { f: 0 };
    const n = last - from + 1;
    const at = (q) => `f${rev ? last - (Math.min(last, q) - from) : Math.min(last, q)}`;
    for (const im of imgs) im.setFrame(at(from));
    const hot = rush ? Math.max(0, rush[0] - from + 1) : 0; // how many frames rush by
    const total = (hot ? rush[1] : 0) + ((n - hot) / (fps ?? P.fps)) * 1000;
    const frameAt = (u) => {
      const ms = u * total;
      if (hot && ms < rush[1]) return from + Math.floor(ms / rush[1] * hot);
      return from + hot + Math.floor((ms - (hot ? rush[1] : 0)) * (fps ?? P.fps) / 1000);
    };
    s.tweens.add({
      targets: t, f: 0.999, duration: total, ease: 'Linear',
      onUpdate: () => { for (const im of imgs) if (im.active) im.setFrame(at(frameAt(t.f))); },
      onComplete: () => { for (const im of imgs) im.destroy(); },
    });
    return imgs[0];
  }

  // The painted rune circle lying on the floor at (x, z), w wide: fades in, holds for
  // `life` frames (breathing, and flaring to the blazing frame when `bright`), fades out.
  // Returns the image (or null) so a caller can end it early.
  rune(x, z, w, { life = 40, bright = false, alpha = 0.9 } = {}) {
    const P = FX.magerunes;
    if (!P) return null;
    const s = this.scene;
    const sc = w / P.fw;
    const img = s.add.image(x, z, P.key, bright ? 'f1' : 'f0').setScale(sc * 0.6, sc * 0.6).setDepth(z - 1).setBlendMode(ADD()).setAlpha(0);
    s.tweens.add({ targets: img, scaleX: sc, scaleY: sc, duration: 160, ease: 'Back.easeOut' });
    s.everyTick(life, (t) => {
      if (!img.active) return false;
      const k = t < 6 ? t / 6 : t > life - 12 ? Math.max(0, (life - t) / 12) : 1;
      img.setAlpha(alpha * k * (0.8 + 0.2 * Math.sin(t * 0.5)));
      if (!bright && t % 5 === 0) img.setFrame(Math.random() < 0.25 ? 'f1' : 'f0');
      if (t >= life - 1) img.destroy();
      return true;
    });
    return img;
  }

  // A ball of magic charging where `at()` says (his lantern, his palm) for as long as
  // `on()` holds, growing with `level()` (0..1); it lets go in a flash. Painted only.
  chargeOrb(f, on, at, level) {
    const P = FX.magecharge;
    if (!P) return;
    const s = this.scene;
    const img = s.add.image(0, 0, P.key, 'f0').setBlendMode(ADD()).setDepth(f.z + 3);
    let n = 0;
    s.everyTick(600, (t) => {
      if (!img.active) return false;
      if (!f.alive || !on() || t >= 599) {
        const p = at();
        this.flashAt(p, 0xffe0b0, 14);
        img.destroy();
        return false;
      }
      const p = at();
      const k = level();
      img.setPosition(p.x, p.y).setDepth(f.z + 3).setScale(((34 + 46 * k) * (0.92 + 0.08 * Math.sin(t * 0.9))) / P.fh);
      if (t % 3 === 0) img.setFrame(`f${(n++) % P.count}`);
      return true;
    });
  }

  // a painted blast on the floor, feet on (x, z)
  blastAt(name, x, z, h, opts = {}) {
    return this.paint(name, x, z + 4, { h, oy: 1, depth: z + 1.2, add: false, glow: 0.55, ...opts });
  }

  // A ring spreading over the floor: the painted ring of arcs laid flat (ice-blue off the
  // hammer strip, amber off the zap strip, by the colour asked for), dust driven out for the
  // force's grey. (It was a drawn ellipse, stretched till its outline showed teeth like a comb.)
  pulse(x, z, h, color, r) {
    const red = (color >> 16) & 255; const green = (color >> 8) & 255; const blue = color & 255;
    if (Math.min(red, green, blue) > 0xe8) { dustRing(this.scene, x, z - h, r, { depth: z + 0.4 }); return; }
    const P = FX[blue >= red ? 'hammerzap' : 'magezap'];
    if (!P) return;
    const s = this.scene;
    // (frames 4 to 6: the ring open, its middle empty, breaking up)
    const img = s.add.image(x, z - h, P.key, 'f4').setDepth(z - 0.4).setBlendMode(ADD()).setAlpha(0.85).setFlipX(Math.random() < 0.5);
    const k = (r * 2) / (P.fh * 0.8);
    img.setScale(k * 0.35, k * 0.12);
    const t = { u: 0 };
    s.tweens.add({ targets: img, scaleX: k, scaleY: k * 0.34, duration: 300, ease: 'Cubic.easeOut' });
    s.tweens.add({ targets: t, u: 1, duration: 300, onUpdate: () => { if (img.active) img.setFrame(`f${4 + Math.min(2, Math.floor(t.u * 3))}`).setAlpha(0.85 * (1 - t.u * t.u)); }, onComplete: () => img.destroy() });
  }

  // a rune ripple round the staff on a block; brighter, with a pulse, on a parry
  ward(f, parry) {
    // (its sound: view/GuardFX.js, the arcane pulse — 2026-12-18 block/parry overhaul)
    const x = f.x + f.facing * 16;
    const y = f.z - f.h - 70;
    if (FX.mageward) {
      // painted: a disc of amber runes thrown up edge-on in front of him
      const W = FX.mageward;
      const sc = (parry ? 130 : 105) / W.fh;
      const img = this.scene.add.image(x + f.facing * 14, y, W.key, parry ? 'f1' : 'f0').setScale(sc * 0.5, sc * 0.7).setDepth(f.z + 1).setBlendMode(ADD()).setFlipX(f.facing < 0);
      this.scene.tweens.add({ targets: img, scaleX: sc * (parry ? 1.25 : 1), scaleY: sc, duration: 70, ease: 'Back.easeOut' });
      this.scene.tweens.add({ targets: img, alpha: 0, delay: parry ? 200 : 110, duration: parry ? 220 : 140, onComplete: () => img.destroy() });
      this.scene.gore.spark(x + f.facing * 14, f.z, f.h + 70, parry ? 0xffe0a0 : 0xffa040, parry ? 18 : 8);
      return;
    }
    this.scene.gore.spark(x, f.z, f.h + 70, parry ? 0xffe0a0 : 0xffa040, parry ? 16 : 7);
  }

  // A jagged lightning line a -> b (screen points), redrawn jagged every other frame
  // while it fades; forks off the main line.
  // key: which painted bolt sheet (the hammer's own blue-violet bolts, when they're in)
  bolt(a, b, z, charged, life = 1, key = 'magebolts') {
    const storm = key === 'hammerbolts'; // the hammer's arcs are ice-blue and violet, not amber
    {
      // (lit from the middle of the bolt, stronger and wider the longer and heavier it is)
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const k = Math.min(1.1, 0.45 + len / 500 + (charged ? 0.3 : 0)) * Math.min(1.2, 0.6 + life * 0.4);
      this.stormLight(m, Math.max(z, m.y), k, 220 + Math.min(260, len * 0.5) + (charged ? 80 : 0), charged ? 200 : 140);
    }
    if (!FX[key]) key = 'magebolts';
    if (FX[key] && Math.hypot(b.x - a.x, b.y - a.y) > 34) return this.paintedBolt(a, b, z, charged, life, key);
    const g = this.scene.add.graphics().setDepth(Math.max(z, 0) + 2).setBlendMode(ADD());
    const n = 12;
    const frames = Math.round((charged ? 14 : 10) * life);
    const draw = (k) => {
      g.clear();
      const pts = [a];
      const dx = b.x - a.x; const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len; const ny = dx / len;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const off = rand(-1, 1) * Math.min(18, len * 0.08) * Math.sin(t * Math.PI);
        pts.push({ x: a.x + dx * t + nx * off, y: a.y + dy * t + ny * off });
      }
      pts.push(b);
      const w = (charged ? 1.5 : 1) * k;
      for (const [width, color, alpha] of storm ? [[7 * w, 0x8040ff, 0.3], [3.5 * w, 0x70c8ff, 0.8], [1.4 * w, 0xffffff, 1]] : [[7 * w, 0xff7020, 0.25], [3.5 * w, 0xffc070, 0.75], [1.4 * w, 0xffffff, 1]]) {
        g.lineStyle(width, color, alpha * k);
        g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
        for (const q of pts) g.lineTo(q.x, q.y);
        g.strokePath();
      }
      // forks
      for (let f = 0; f < (charged ? 3 : 2); f++) {
        const s = pts[1 + Math.floor(Math.random() * (n - 2))];
        const ang = Math.atan2(dy, dx) + rand(-1.2, 1.2);
        const l = rand(10, 26);
        const m = { x: s.x + Math.cos(ang) * l * 0.5 + rand(-4, 4), y: s.y + Math.sin(ang) * l * 0.5 + rand(-4, 4) };
        const e = { x: s.x + Math.cos(ang) * l, y: s.y + Math.sin(ang) * l };
        g.lineStyle(1.3 * w, storm ? 0xa0d8ff : 0xffd090, 0.8 * k);
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(m.x, m.y); g.lineTo(e.x, e.y); g.strokePath();
      }
    };
    this.scene.everyTick(frames, (t) => {
      if (!g.active) return false;
      if (t % 2 === 1) draw(1 - t / frames);
      if (t >= frames - 1) g.destroy();
      return true;
    });
    draw(1);
  }

  // The painted bolt: one of the six bolts stretched from a to b, swapped for another
  // (and mirrored) every other frame so it writhes, thinning as it fades; a white core
  // line under it keeps short arcs readable.
  paintedBolt(a, b, z, charged, life, key = 'magebolts') {
    const s = this.scene;
    const P = FX[key];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const rot = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
    // a bolt's painted width is about a quarter of its cell: aim for a set thickness on
    // screen, never fatter than a third of its length
    const width = Math.min(len * 0.34, (charged ? 34 : 22) * Math.max(0.6, Math.min(1.6, life)));
    const sx = width / (P.fw * 0.3);
    const sy = len / P.fh;
    const img = s.add.image(a.x, a.y, P.key, `f${Math.floor(Math.random() * P.count)}`).setOrigin(0.5, 0)
      .setRotation(rot).setScale(sx, sy).setDepth(Math.max(z, 0) + 2).setBlendMode(ADD());
    const frames = Math.round((charged ? 14 : 10) * life);
    s.everyTick(frames, (t) => {
      if (!img.active) return false;
      const k = 1 - t / frames;
      if (t % 2 === 1) img.setFrame(`f${Math.floor(Math.random() * P.count)}`).setFlipX(Math.random() < 0.5);
      img.setAlpha(Math.min(1, k * 1.4)).setScale(sx * (0.55 + 0.45 * k), sy);
      if (t >= frames - 1) img.destroy();
      return true;
    });
    return img;
  }

  // STATIC CHARGE: a ring of blue-white sparks on the floor that crackles until it fades
  stormField(f) {
    if (FX.magerunes) {
      this.rune(f.x, f.z, f.radius * 2.1, { life: f.life, alpha: 0.85 });
      this.scene.everyTick(f.life, (t) => {
        if (t % 9 === 0) {
          const a = rand(0, Math.PI * 2);
          const p = { x: f.x + Math.cos(a) * f.radius * 0.8, y: f.z + Math.sin(a) * f.depth * 0.8 };
          this.bolt(p, { x: p.x + rand(-18, 18), y: p.y - rand(14, 30) }, f.z, false, 0.4);
        }
        return t < f.life - 1;
      });
    }
  }

  // THUNDERHEAD: a bolt straight down out of the dark, a flash, the floor rings
  thunder(s) {
    const top = { x: s.x + rand(-30, 30), y: s.z - 620 };
    this.bolt(top, { x: s.x, y: s.z - 6 }, s.z, true, 1.6);
    this.bolt({ x: top.x + 40, y: top.y }, { x: s.x + rand(-40, 40), y: s.z - 6 }, s.z, false, 1);
    this.flashAt({ x: s.x, y: s.z - 20 }, 0xeef4ff, 50);
    this.stormLight({ x: s.x, y: s.z - 120 }, s.z, 1.1, 560, 320);
    this.blastAt('magethunder', s.x, s.z, 150, { rush: [2, 50] });
    this.rune(s.x, s.z, s.radius * 2, { life: 26, bright: true });
    this.pulse(s.x, s.z, 0, 0x9ad0ff, s.radius);
    this.scene.fx?.shake(10, 18);
    this.sound('storm', s.by, s);
  }

  // One jump of the chain: from the staff (or the last body) into this one.
  arc({ caster, from, to, gen, charged, stage = 1 }) {
    const chest = (f) => ({ x: f.x, y: f.z - f.h - f.stats.body.h * 0.62 });
    const a = from ? chest(from) : this.staffTip(caster);
    const b = chest(to);
    const big = stage === 3;
    this.bolt(a, b, to.z, charged || big, 1 + (stage - 1) * 0.35);
    if (big && gen === 0) this.bolt(a, b, to.z, true, 1.4); // the finale: a double bolt
    this.sound(gen === 0 ? 'boltImpact' : 'boltJump', caster, to);
    if (gen === 0) this.sound(big ? 'storm' : 'staffImpact', caster, to); // a heavy crack under the zap: it BITES
    // (his outline crawling with it and a burst of arcs at the chest: no stars over him)
    this.crawl(to, 0.8 + stage * 0.4);
    this.paint('magezap', b.x, b.y, { h: (gen === 0 ? 84 : 62) + stage * 14, depth: to.z + 2.6, fps: 24, from: 4, alpha: 0.85, rot: rand(0, Math.PI * 2) });
    if (gen === 0 && stage > 1) this.pulse(to.x, to.z, 2, 0xffd890, 40 + stage * 20);
    if (big && gen === 0) this.scene.rumble(1, 0.9, 180);
    // the light of it on the floor under him, and a curl of smoke
    this.pulse(to.x, to.z, 1, 0xff9040, 30);
    this.scene.burning?.puff?.(to.x, to.z, to.h + to.stats.body.h * 0.7, 0.4);
    if (gen === 0) this.scene.fx.shake((charged ? 5 : 3) + stage * 3, 8 + stage * 2);
  }

  // The force blast: no glowing ball — pressure. Arcs of distorted air rolling out of the
  // palm through the cone, a sheet of dust blasted off the floor, a few runes at the hand.
  force({ fighter: f, x, z, dir, radius, angle, level = 0 }) {
    this.sound('force', f);
    if (level >= 1) this.sound('earthUp', f);
    this.scene.fx.shake(5 + level * 6, 10 + level * 6);
    if (level >= 1) this.scene.rumble(0.9, 0.6, 160);
    const half = (angle / 2) * Math.PI / 180;
    const hy = z - f.h - (f.stats.hover?.height ?? 0) - 62;
    // painted: the wave of force rolling out of his palm, growing to the blast's reach
    const W = FX.mageforce;
    if (W) {
      const hgt = Math.min(220, Math.max(110, radius * Math.tan(half) * 1.5)) * (1 + level * 0.25);
      this.paint('mageforce', x + dir * 18, hy + 8, { h: hgt, ox: 0, oy: 0.55, flip: dir < 0, depth: z + 1, fps: 22 })
        ?.setOrigin(dir < 0 ? 1 : 0, 0.55);
    }
    for (let i = 0; i < (W ? 1 : 3); i++) {
      const g = this.scene.add.graphics().setDepth(z + 1).setBlendMode(ADD());
      let r = 18;
      this.scene.everyTick(16, (t) => {
        if (!g.active) return false;
        r += (radius - r) * 0.22;
        const k = 1 - t / 16;
        g.clear();
        g.lineStyle(5 - i, 0xeef0ff, 0.28 * k);
        g.beginPath();
        g.arc(x + dir * 30, hy + 4, r * (1 - i * 0.18), dir > 0 ? -half : Math.PI - half, dir > 0 ? half : Math.PI + half);
        g.strokePath();
        g.lineStyle(1.5, 0xffc080, 0.35 * k);
        g.beginPath();
        g.arc(x + dir * 30, hy + 4, r * (1 - i * 0.18) - 4, dir > 0 ? -half * 0.8 : Math.PI - half * 0.8, dir > 0 ? half * 0.8 : Math.PI + half * 0.8);
        g.strokePath();
        if (t >= 15) g.destroy();
        return true;
      });
    }
    // dust blasted outward along the floor through the cone
    for (let i = 0; i < 26; i++) {
      const a = rand(-half, half);
      const s = rand(260, 620);
      this.scene.gore.spawn({
        x: x + dir * rand(20, 50), z: z + Math.sin(a) * rand(4, 30), h: rand(2, 40),
        vx: dir * Math.cos(a) * s, vz: Math.sin(a) * s * 0.4, vh: rand(20, 140),
        tint: Math.random() < 0.7 ? 0x8a7a60 : 0xd8d0c0, scale: rand(0.4, 0.9), decal: false, life: Math.floor(rand(14, 26)),
      });
    }
    this.scene.gore.spark(x + dir * 34, z, f.h + 70, 0xffd0a0, 8);
  }

  // DOWNBURST: the force driven down from his palm into the floor under him: the wave of it
  // rolling down, a ring blown out flat across the floor, dust thrown out of it.
  downburst({ fighter: f, x, z, h, floor = 0, count }) {
    this.sound('force', f);
    if (count) this.sound('earthHit', f);
    const top = z - h - (f.stats.hover?.height ?? 0) - 40;
    const ground = z - floor;
    const W = FX.mageforce;
    // painted: the wave of force rolling out of his palm, turned to point at the floor
    if (W) this.paint('mageforce', x, top, { h: Math.max(110, Math.min(240, ground - top + 40)), ox: 0, oy: 0.5, rot: Math.PI / 2, depth: z + 1, fps: 24 })?.setOrigin(0, 0.5);
    else this.bolt({ x, y: top }, { x, y: ground }, z, false, 0.8);
    this.pulse(x, z - floor, 0, 0xeef0ff, 150);
    this.pulse(x, z - floor, 0, 0xffc080, 110);
    this.flashAt({ x, y: ground - 10 }, 0xeef0ff, 26);
    for (let i = 0; i < 30; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(240, 560);
      this.scene.gore.spawn({
        x: x + Math.cos(a) * rand(6, 20), z: z + Math.sin(a) * rand(2, 10), h: floor + rand(1, 8),
        vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.35, vh: rand(30, 160),
        tint: Math.random() < 0.7 ? 0x8a7a60 : 0xd8d0c0, scale: rand(0.4, 0.9), decal: false, life: Math.floor(rand(14, 26)),
      });
    }
    this.scene.fx.shake(6 + Math.min(count, 4), 12);
    if (count) this.scene.rumble?.(0.8, 0.5, 140);
  }

  // FALLING BULWARK: the wall's own view drops it in (EarthWallView, b.dropped); here the
  // crack of it landing on the men under it.
  wallDrop({ fighter: f, x, crushed }) {
    this.sound('earthBreak', f);
    if (crushed.length) this.sound('spiresErupt', f);
    for (const e of crushed) {
      this.flashAt({ x: e.x, y: e.z - e.h - e.stats.body.h }, 0xffe8d0, 20);
      this.scene.gore.spark(e.x, e.z, e.h + e.stats.body.h * 0.9, 0xffd0a0, 10);
    }
  }

  // COMET: he goes out as lightning at one end of the line and the streak runs to the other.
  comet({ fighter: f, from, to }) {
    this.sound('blinkOut', f);
    this.sound('boltCast', f);
    this.blinkPuff(from.x, from.z, f, true);
    const y = (z) => z - (f.h ?? 0) - (f.stats.hover?.height ?? 0) - 58;
    const a = { x: from.x, y: y(from.z) };
    const b = { x: to.x, y: y(to.z) };
    this.bolt(a, b, from.z, true, 1.4);
    this.bolt({ x: a.x, y: a.y - 14 }, { x: b.x, y: b.y + 10 }, from.z, false, 1.1);
    // the afterglow of his passing along the floor, and the dust it tears up
    const n = Math.max(3, Math.round(Math.abs(b.x - a.x) / 40));
    for (let i = 0; i <= n; i++) this.scene.gore.spark(a.x + ((b.x - a.x) * i) / n, from.z, 50, i % 2 ? 0x9ab8ff : 0xe8eeff, 3);
    this.pulse(from.x, from.z, 0, 0x9ab8ff, 60);
    this.scene.fx?.shake(4, 8);
  }

  // Sparks and a puff of smoke where he broke apart / re-formed; a fading afterimage.
  blinkPuff(x, z, f, out) {
    const h = (f.stats.hover?.height ?? 0) + 50;
    // painted: going, his shape of violet light splits into shards, flashes and shrinks to
    // a line; arriving, the same run backwards (the line opens out into him)
    if (FX.mageblink) {
      const top = (f.stats.body?.h ?? 110) * 1.45;
      this.paint('mageblink', x, z - (f.stats.hover?.height ?? 0) + 6, { h: top, oy: 1, depth: z + 1.5, fps: out ? 20 : 26, rev: !out, from: out ? 0 : 1, flip: f.facing < 0 });
      this.scene.gore.spark(x, z, h, 0xffa040, out ? 10 : 6);
      return;
    }
    this.scene.gore.spark(x, z, h, 0xffa040, out ? 18 : 12);
    this.scene.gore.spark(x, z, h, 0x8a9cff, out ? 10 : 6);
    for (let i = 0; i < 4; i++) this.scene.burning?.puff?.(x + rand(-14, 14), z, h + rand(-30, 30), 0.35);
    if (out) this.scene.afterimages?.drop(this.scene.views?.get(f.id), { color: 0x9aa8ff, ms: 220, at: { x, z } }); // (the shape of him, left where he stood)
    else this.pulse(x, z, 2, 0xffc070, 34);
  }

  // ------------------------------------------------------------ barriers

  wallUp(b) {
    this.sound('rockWall', b.owner, b);
    this.scene.fx.shake(7, 14);
    const v = new EarthWallView(this.scene, b);
    this.walls.set(b, v);
  }

  wallDown(b, broken) {
    this.sound(broken ? 'earthBreak' : 'earthDown', b.owner, b);
    this.walls.get(b)?.collapse(broken);
  }

  update() {
    for (const v of this.walls.values()) v.update();
    this.tickCrawls();
    this.hammerIdle();
  }

  // The storm hammer is never quite still: wild arcs crackle round the crystal in its head
  // (only where the pose marks the head: data/orynHammerTips.js). Nick 2026-12-21: they must
  // stay ON the head as he moves (no trail left behind) and never repeat a pattern. So each
  // mage keeps two crackle sprites pinned to the head every frame, each on its own random
  // clock: a random painted frame, angle, mirror, size and brightness for 1-3 frames, then
  // dark for a random spell; now and then a surge flares both and spits a short bolt.
  hammerIdle() {
    const P = FX.hammercrackle;
    this.crackles ??= new Map();
    const seen = new Set();
    for (const f of this.scene.world.fighters) {
      if (f.stats?.archetype !== 'mage') continue;
      seen.add(f);
      let c = this.crackles.get(f);
      const p = !f.dead && !f.hidden ? this.scene.views?.get(f.id)?.staffTip?.() : null;
      if (!P) {
        // no painted sheet: the old code arcs, now and then
        if (p && Math.random() < 0.05) {
          const a = rand(0, Math.PI * 2); const r = rand(10, 22);
          this.bolt({ x: p.x, y: p.y }, { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r }, f.z + 1, false, 0.22, 'hammerbolts');
        }
        continue;
      }
      if (!c) {
        c = [0, 1].map(() => ({ img: this.scene.add.image(0, 0, P.key, 'f0').setBlendMode(ADD()).setVisible(false), t: Math.floor(rand(0, 12)) }));
        this.crackles.set(f, c);
      }
      const surge = p && Math.random() < 0.012;
      for (const q of c) {
        if (!q.img.active) continue;
        if (!p) { q.img.setVisible(false); continue; }
        q.img.setPosition(p.x + rand(-1.5, 1.5), p.y + rand(-1.5, 1.5)).setDepth(f.z + 1.5);
        if (--q.t > 0 && !surge) continue;
        const on = surge || Math.random() < 0.55;
        if (on) {
          const h = surge ? rand(74, 96) : rand(34, 64);
          q.img.setFrame(`f${Math.floor(Math.random() * P.count)}`).setVisible(true)
            .setRotation(rand(0, Math.PI * 2)).setFlipX(Math.random() < 0.5).setFlipY(Math.random() < 0.5)
            .setScale((h / P.fh) * rand(0.85, 1.15), h / P.fh)
            .setAlpha(surge ? 1 : rand(0.55, 1));
          q.t = surge ? 3 : 1 + Math.floor(Math.random() * 3);
        } else {
          q.img.setVisible(false);
          q.t = 1 + Math.floor(Math.random() * (Math.random() < 0.3 ? 14 : 5));
        }
      }
      if (surge) {
        const a = rand(0, Math.PI * 2); const r = rand(36, 64);
        this.bolt(p, { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * 0.8 }, f.z + 1, false, 0.3, 'hammerbolts');
        this.flashAt(p, 0xc8d8ff, 9);
      }
    }
    // a mage gone from the fight takes his crackle with him
    for (const [f, c] of this.crackles) {
      if (seen.has(f)) continue;
      for (const q of c) q.img.destroy();
      this.crackles.delete(f);
    }
  }

  // ------------------------------------------------------------ finishers

  finisher(b) {
    const { type, victim: v, attacker: f } = b;
    const s = this.scene;
    const chest = (q) => ({ x: q.x, y: q.z - q.h - q.stats.body.h * 0.6 });
    switch (type) {
      case 'stormLock':
        for (const t of b.targets) this.bolt(this.staffTip(f), chest(t), t.z, false, 0.7);
        this.sound('boltCast', f);
        this.sound('boltImpact', f); // the current seizes them
        s.slowmo(0.6, 300);
        break;
      case 'stormGather': {
        // the storm building in the lantern: arcs crackling out of the staff's tip
        // (re-measured each time: the staff rises while it builds)
        s.everyTick(30, (t) => {
          if (t % 3 !== 0) return true;
          const tip = this.staffTip(f);
          const a = rand(-Math.PI, 0);
          const l = rand(30, 60);
          this.bolt(tip, { x: tip.x + Math.cos(a) * l, y: tip.y + Math.sin(a) * l * 0.8 }, f.z, false, 0.35);
          if (t % 9 === 0) this.flashAt(tip, 0xffd890, 10);
          return true;
        });
        this.sound('elecCharge', f);
        break;
      }
      case 'stormStrike': {
        const c = chest(v);
        if (b.main) {
          // the colossal bolt, loosed from the staff's tip: the lantern is the source
          const tip = this.staffTip(f);
          this.bolt(tip, c, v.z, true, 1.6);
          this.bolt(tip, { x: v.x, y: v.z - v.h - 4 }, v.z, true, 1.2);
          this.flashAt(tip, 0xffe0b0, 22);
          s.cameras.main.flash(90, 255, 230, 190);
          s.fx.shake(10, 18);
          s.rumble(1, 1, 220);
          s.slowmo(0.35, 380);
          this.sound('storm', f);
          s.callout('STORM JUDGMENT', '#ffd890', 26);
        } else {
          this.bolt(chest(b.from), c, v.z, true, 1); // forking on through the others
          this.sound('boltJump', f);
        }
        this.pulse(v.x, v.z, 1, 0xffc070, 60);
        s.gore.spark(c.x, v.z, v.h + v.stats.body.h * 0.6, 0xffffff, 20);
        s.gore.scorch?.(v.x, v.z, true);
        s.burning.ignite(v, 'fighter', 0.85);
        break;
      }
      case 'rupturePull':
        this.sound('blinkOut', f);
        s.slowmo(0.7, 260);
        break;
      case 'ruptureCage':
        for (const t of b.targets) this.cage(t, f);
        this.sound('magicBlock', f);
        break;
      case 'ruptureCrush':
        this.sound('boltCharge', f);
        break;
      case 'ruptureBurst': {
        // stored pressure let go: he comes apart (effects/Dismember.js 'explode')
        const view = s.views.get(v.id);
        s.gore.onKill({ attacker: f, defender: v, dir: f.facing, move: { cut: 'crush', damage: 999 }, x: v.x, z: v.z, h: v.h + v.stats.body.h * 0.5, damage: 999, fatality: 'explode' }, view);
        s.gore.mist?.(v.x, v.z, v.h + 50, 10);
        this.flashAt(chest(v), 0xffd0a0, 26);
        // the prison lets go: a blinding burst of the sphere's light, a ring blown flat
        this.paint('magezap', chest(v).x, chest(v).y, { h: 300, depth: v.z + 3, fps: 22 });
        this.rune(v.x, v.z, 220, { life: 24, bright: true });
        this.pulse(v.x, v.z, v.h + 40, 0xffc070, 80);
        s.fx.shake(b.last ? 10 : 6, 14);
        s.rumble(0.9, 0.7, 160);
        this.sound('rupture', f);
        if (b.last) { s.slowmo(0.35, 300); s.callout('ARCANE RUPTURE', '#ffd890', 26); }
        break;
      }
      case 'embersVanish':
        this.sound('blinkOut', f);
        this.blinkPuff(b.x, b.z, f, true);
        break;
      case 'embersArrive':
        this.sound('blinkIn', f);
        this.blinkPuff(b.x, b.z, f, false);
        break;
      case 'spiresSlam':
        this.sound('spiresSlam', f);
        s.fx.shake(6, 12);
        s.rumble?.(0.6, 0.5, 160);
        for (const t of b.targets) this.spireFissure(f, t);
        break;
      case 'spiresErupt': {
        this.sound('spiresErupt', f);
        this.spire(v, f);
        const c = chest(v);
        s.gore.burst(v.x, v.z, v.h + v.stats.body.h * 0.6, f.facing, 46, 1.6);
        s.gore.burst(v.x, v.z, v.h + v.stats.body.h * 0.75, 0, 18, 1.1); // (straight up, off the tip)
        s.gore.mist?.(v.x, v.z, v.h + v.stats.body.h * 0.6, 8);
        this.flashAt(c, 0xffb070, 18);
        s.fx.shake(b.main ? 11 : 6, 18);
        s.rumble?.(1, 0.9, 220);
        if (b.main) { s.slowmo?.(0.3, 420); s.callout('IMPALING SPIRES', '#ff9a50', 26); }
        break;
      }
      case 'spiresShatter':
        this.sound('spiresShatter', f);
        s.fx.shake(9, 18);
        s.rumble?.(0.9, 0.8, 200);
        for (const t of b.targets) this.spireShatter(t);
        break;
      case 'embersSlam':
        this.sound('barrierCast', f);
        s.fx.shake(4, 8);
        for (const t of b.targets) if (!this.rune(t.x, t.z, 110, { life: 70, bright: true })) this.sigilCircle(t);
        break;
      case 'embersErupt': {
        this.flameColumn(v);
        s.burning.ignite(v, 'fighter', 0.9);
        if (b.main) { this.sound('embers', f); s.fx.shake(7, 16); s.rumble(0.8, 0.6, 200); s.callout('GATE OF EMBERS', '#ff9a40', 26); }
        break;
      }
      default:
    }
  }

  // a ring of runes holding a body in the air (rupture), closing as it's crushed
  cage(v, f) {
    const C = FX.magecage;
    if (C) {
      // painted (Nick: "really good artwork"): an arcane prison sphere of turning gold rune
      // rings round him, a blazing rune circle under him; it closes as the fist does
      const s = this.scene;
      const img = s.add.image(v.x, v.z, C.key, 'f0').setBlendMode(ADD()).setAlpha(0);
      const under = this.rune(v.x, v.z, 150, { life: 80, bright: true });
      s.everyTick(80, (t) => {
        if (!img.active) return false;
        if (v.state !== 'executed' || v.health <= 0) { img.destroy(); under?.destroy(); return false; }
        const c = v.ruptureCrush ?? 0;
        const y = v.z - v.h - v.stats.body.h * 0.5;
        const hgt = v.stats.body.h * (1.55 - c * 0.85) * (t < 6 ? 0.6 + 0.4 * t / 6 : 1);
        img.setPosition(v.x, y).setDepth(v.z + 1).setScale(hgt / C.fh).setAlpha(Math.min(1, t / 4))
          .setFrame(`f${Math.floor(t / 3) % C.count}`);
        if (t % 7 === 0) this.scene.gore.spark(v.x + rand(-20, 20), v.z, v.h + v.stats.body.h * 0.5, 0xffd890, 3);
        return true;
      });
      return;
    }
    const g = this.scene.add.graphics().setBlendMode(ADD());
    this.scene.everyTick(80, (t) => {
      if (!g.active) return false;
      if (v.state !== 'executed' || v.health <= 0) { g.destroy(); return false; }
      const c = v.ruptureCrush ?? 0;
      const x = v.x; const y = v.z - v.h - v.stats.body.h * 0.5;
      const r = (34 - c * 18);
      g.clear().setDepth(v.z + 1);
      g.lineStyle(2, 0xffb050, 0.75).strokeEllipse(x, y, r * 1.5, r * 2.3);
      g.lineStyle(1, 0xffe0a0, 0.6).strokeEllipse(x, y, r * 1.1, r * 1.8);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + t * 0.05;
        const px = x + Math.cos(a) * r * 0.75; const py = y + Math.sin(a) * r * 1.15;
        g.fillStyle(0xffd890, 0.9).fillRect(px - 1.5, py - 3, 3, 6);
      }
      return true;
    });
  }

  // IMPALING SPIRES: the split running across the floor from the staff to a runner. Painted
  // (FX.spirefissure: a torn, ember-lit crack, thin at the staff's end) and laid along the
  // floor from the staff to his feet, tearing open from the staff outward; the old drawn
  // line only while the strip is missing.
  spireFissure(f, v) {
    const s = this.scene;
    const from = { x: f.x + f.facing * 20, z: f.z };
    const art = FX.spirefissure;
    if (art) {
      const dx = v.x - from.x; const dz = (v.z - from.z) * 0.9;
      const len = Math.max(40, Math.hypot(dx, dz) + 24);
      const img = s.add.image(from.x, from.z + 2, art.key, `f${Math.floor(Math.random() * art.count)}`)
        .setOrigin(0, 0.5).setDepth(DEPTH.decals + 3);
      const k = len / art.fw;
      const tall = Math.min(34, Math.max(16, len * 0.12)); // (flat on the floor: squat, not to scale)
      img.setScale(k, tall / art.fh).setRotation(Math.atan2(dz, dx));
      if (Math.random() < 0.5) img.setFlipY(true);
      const glow = s.add.image(from.x, from.z + 2, art.key, img.frame.name).setOrigin(0, 0.5)
        .setDepth(DEPTH.decals + 3.1).setBlendMode(ADD()).setScale(img.scaleX, img.scaleY)
        .setRotation(img.rotation).setFlipY(img.flipY).setTint(0xff7a30).setAlpha(0);
      s.everyTick(150, (t) => {
        if (!img.active) return false;
        // torn open from the staff to him in ~10 frames, smouldering, then cooling away
        const reach = Math.min(1, t / 10);
        img.setCrop(0, 0, art.fw * reach, art.fh);
        glow.setCrop(0, 0, art.fw * reach, art.fh);
        glow.setAlpha(t < 14 ? 0.55 * reach : Math.max(0, 0.55 - (t - 14) / 60));
        img.setAlpha(t > 110 ? (150 - t) / 40 : 1);
        if (t % 2 === 0 && reach < 1) {
          const px = from.x + dx * reach; const pz = from.z + (v.z - from.z) * reach;
          this.chip(px, pz, 4, rand(120, 260), 0.35);
        }
        if (t >= 149) { img.destroy(); glow.destroy(); }
        return true;
      });
      return;
    }
    const g = s.add.graphics().setDepth(DEPTH.decals + 3);
    const pts = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      pts.push({ x: from.x + (v.x - from.x) * k + (i && i < n ? rand(-6, 6) : 0), z: from.z + (v.z - from.z) * k + (i && i < n ? rand(-4, 4) : 0), w: 5 - k * 2 });
    }
    s.everyTick(150, (t) => {
      if (!g.active) return false;
      const reach = Math.min(n, Math.floor(t / 1.6));
      const fade = t > 110 ? (150 - t) / 40 : 1;
      g.clear();
      for (let i = 1; i <= reach; i++) {
        g.lineStyle(pts[i].w + 3, 0x2a0a02, 0.5 * fade).lineBetween(pts[i - 1].x, pts[i - 1].z, pts[i].x, pts[i].z);
        g.lineStyle(pts[i].w, 0x050202, 0.95 * fade).lineBetween(pts[i - 1].x, pts[i - 1].z, pts[i].x, pts[i].z);
        g.lineStyle(1, 0xff8a30, 0.55 * fade).lineBetween(pts[i - 1].x, pts[i - 1].z, pts[i].x, pts[i].z); // (lit from below)
      }
      if (t % 3 === 0 && reach < n) s.gore.spark(pts[reach].x, pts[reach].z, 2, 0x8a7a60, 4);
      if (t >= 149) g.destroy();
      return true;
    });
  }

  // a flying piece of spire stone: one of the painted basalt pieces (FX.spirechunks) when
  // they're in, else the drawn grey chip. `size` = how many px across it flies.
  chip(x, z, h, vh, size = 1, vx = rand(-180, 180)) {
    const s = this.scene;
    const C = FX.spirechunks;
    if (C) {
      const px = rand(7, 14) * size * 1.6;
      s.gore.spawn({ x, z, h, vx, vz: rand(-40, 40), vh, tint: 0xffffff, scale: px / C.fh, decal: false, life: 46, texture: C.key, frame: `f${Math.floor(Math.random() * C.count)}`, spin: rand(-12, 12) });
    } else {
      rockChipTex(s);
      s.gore.spawn({ x, z, h, vx, vz: rand(-40, 40), vh, tint: pick(CHIPS), scale: rand(0.7, 1.5) * size, decal: false, life: 40, texture: 'rockchip', spin: rand(-14, 14) });
    }
  }

  // A spire of black basalt bursting up under a man and through him (FX.magespire: four
  // painted spires bristling with stone thorns, out of a collar of upheaved slabs). Its collar bursts out
  // of the floor at once and the shaft drives up out of it (shown from the tip down, so it
  // comes out of the ground, never stretched), the point standing well above his back.
  // It rises with him (combat/Mage.js spires: liftH) and stays until the shatter; his
  // blood runs down it (FX.spireblood, painted runs uncovered from the wound down).
  // (Nick 2026-12-21: the old one was the spiked wall's slab squeezed thin and tall.)
  spire(v) {
    const s = this.scene;
    const art = FX.magespire;
    if (!art) return this.spireDrawn(v);
    const x = v.x; const z = v.z;
    const H = v.stats.body.h;
    const F = MAGE_FINISHERS.spires;
    const full = F.height + H * 1.55; // (its point well above his back at the top of the ride)
    const k = full / art.fh;
    const fr = `f${Math.floor(Math.random() * art.count)}`;
    const flip = Math.random() < 0.5;
    const COLLAR = 0.07; // (the bottom of each painting is its collar of slabs)
    const shaft = s.add.image(x, z + 6, art.key, fr).setOrigin(0.5, 1).setScale(k).setFlipX(flip).setDepth(z - 0.4);
    const collar = s.add.image(x, z + 6, art.key, fr).setOrigin(0.5, 1).setScale(k * 0.6).setFlipX(flip).setDepth(z + 0.6)
      .setCrop(0, art.fh * (1 - COLLAR), art.fw, art.fh * COLLAR);
    // a hot flash where it breaks the floor
    const glow = s.add.image(x, z + 2, 'soft').setTint(0xff7a30).setBlendMode(ADD()).setDepth(z + 0.7).setScale(1.4, 0.5).setAlpha(0.8);
    const sp = { v, x, z, gone: false, run: 0, imgs: [shaft, collar, glow], t: 0 };
    const B = FX.spireblood;
    if (B) {
      sp.blood = [0, 1].map((i) => s.add.image(x + (i ? 5 : -6) * (flip ? -1 : 1), 0, B.key, `f${Math.floor(Math.random() * B.count)}`)
        .setOrigin(0.5, 0).setDepth(z - 0.38).setAlpha(0.92).setFlipX(Math.random() < 0.5));
      sp.imgs.push(...sp.blood);
    }
    (this.spires ??= new Map()).set(v.id, sp);
    // slabs and grit bursting out of the floor round it
    for (let i = 0; i < 16; i++) this.chip(x + rand(-20, 20), z + rand(-4, 4), 4, rand(220, 560), rand(0.7, 1.4));
    for (let i = 0; i < 3; i++) this.dustAt(x + rand(-16, 16), z, rand(30, 44));
    s.everyTick(400, (t) => {
      if (sp.gone || !shaft.active) return false;
      // up out of the ground in ~6 frames, hard, then a settle
      const e = Math.min(1, (t + 1) / 6);
      const up = 1 - (1 - e) ** 3;
      const shown = art.fh * up;
      shaft.setCrop(0, 0, art.fw, shown).setPosition(x + (t < 8 ? rand(-1.5, 1.5) : 0), z + 6 + (art.fh - shown) * k);
      collar.setScale(k * Math.min(1, 0.6 + t * 0.12));
      glow.setAlpha(Math.max(0, 0.8 - t * 0.05));
      // blood from where he's run through, uncovered down the stone
      if (sp.blood && v.health <= 0) {
        sp.run = Math.min(1, sp.run + 0.014);
        const from = z + 6 - Math.max(20, v.h + H * 0.45);
        const len = (z + 6 - from) * 0.95;
        for (const b of sp.blood) {
          const bk = len / B.fh;
          b.setScale(bk * 0.55, bk).setY(from).setCrop(0, 0, B.fw, B.fh * sp.run);
        }
        if (t % 10 === 0) s.gore.spawn({ x: x + rand(-5, 5), z, h: v.h + H * 0.45, vx: rand(-20, 20), vz: 0, vh: rand(-20, 30), tint: 0x7a0806, scale: rand(0.2, 0.4), life: 50 });
      }
      return true;
    });
  }

  // (the old drawn spike, only while the painted spires are missing)
  spireDrawn(v) {
    const s = this.scene;
    const x = v.x; const z = v.z;
    const H = v.stats.body.h;
    const sp = { v, x, z, k: 0, gone: false, imgs: [] };
    sp.g = s.add.graphics().setDepth(z - 0.35);
    sp.imgs.push(sp.g);
    (this.spires ??= new Map()).set(v.id, sp);
    for (let i = 0; i < 14; i++) this.chip(x + rand(-18, 18), z + rand(-4, 4), 4, rand(200, 520));
    s.everyTick(400, () => {
      if (sp.gone || !sp.g.active) return false;
      const top = v.h + H * 1.5;
      sp.k = Math.min(1, sp.k + 0.22);
      const h = Math.max(8, top * (1 - (1 - sp.k) ** 3));
      const w = Math.max(22, H * 0.34);
      sp.g.clear().fillStyle(0x15171a, 1).fillTriangle(x - w / 2, z + 4, x + w / 2, z + 4, x, z - h);
      return true;
    });
  }

  // The fist closes: every spire bursts into rubble (the painted pieces) and drops what's on it.
  spireShatter(v) {
    const s = this.scene;
    const sp = this.spires?.get(v.id);
    if (!sp) return;
    this.spires.delete(v.id);
    sp.gone = true;
    const top = v.h + v.stats.body.h * 1.4;
    for (let i = 0; i < 30; i++) {
      const h = rand(4, top);
      // big pieces from low down, splinters off the top
      this.chip(sp.x + rand(-14, 14), sp.z + rand(-4, 4), h, rand(80, 380), h < top * 0.4 ? rand(1.2, 2.2) : rand(0.7, 1.4), rand(-280, 280));
    }
    for (let i = 0; i < 5; i++) this.dustAt(sp.x + rand(-20, 20), sp.z, rand(36, 58), rand(10, top * 0.7));
    s.gore.burst(v.x, v.z, v.h + v.stats.body.h * 0.5, 0, 30, 1.2);
    s.gore.splat?.(v.x + rand(-10, 10), v.z + 2, 2.6, 0.8);
    for (const img of sp.imgs) img.destroy();
  }

  // a cloud of grey dust (the spires)
  dustAt(x, z, size, h = 4) {
    const img = this.scene.add.image(x, z - h, 'soft').setTint(DUST).setAlpha(0.55).setScale(size / 64).setDepth(z + 1.5);
    this.scene.tweens.add({ targets: img, y: z - h - rand(10, 22), x: x + rand(-20, 20), scale: (size * 2.4) / 64, alpha: 0, duration: rand(600, 900), ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
  }

  // the gate's circle on the floor under a runner
  sigilCircle(v) {
    const g = this.scene.add.graphics().setDepth(DEPTH.decals + 1).setBlendMode(ADD());
    this.scene.everyTick(70, (t) => {
      if (!g.active) return false;
      const k = t < 8 ? t / 8 : t > 55 ? (70 - t) / 15 : 1;
      g.clear();
      g.lineStyle(2.5, 0xff7a20, 0.8 * k).strokeEllipse(v.x, v.z, 70, 22);
      g.lineStyle(1.5, 0xffc060, 0.7 * k).strokeEllipse(v.x, v.z, 50, 15);
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 + t * 0.04;
        g.fillStyle(0xffd890, 0.8 * k).fillRect(v.x + Math.cos(a) * 30 - 1, v.z + Math.sin(a) * 9.5 - 1, 2, 2);
      }
      if (t >= 69) g.destroy();
      return true;
    });
  }

  // flames tearing up out of the gate around and through a body
  flameColumn(v) {
    // (the painted pillar of fire when it's in, as Rurik's: effects/WrathFX.js)
    if (this.paint('kingsfire', v.x, v.z + 4, { h: 210, oy: 0.97, depth: v.z + 1, add: false, glow: 0.4, fps: 12 })) return;
    const imgs = Array.from({ length: 7 }, () => this.scene.add.image(v.x, v.z, 'burn-flame').setOrigin(0.5, 1).setBlendMode(ADD()));
    this.scene.everyTick(44, (t) => {
      const grow = t < 6 ? t / 6 : t > 30 ? (44 - t) / 14 : 1;
      imgs.forEach((img, i) => {
        if (!img.active) return;
        const off = (i - 3) * 9 + Math.sin(t * 0.7 + i) * 3;
        const hgt = (90 + Math.sin(t * 0.9 + i * 1.7) * 18 - Math.abs(i - 3) * 12) * grow;
        img.setPosition(v.x + off, v.z + 2).setDisplaySize(14 + grow * 8, Math.max(4, hgt)).setDepth(v.z + 1).setAlpha(0.9 * grow);
      });
      if (t % 4 === 0) this.scene.gore.spawn({ x: v.x + rand(-20, 20), z: v.z, h: rand(10, 80), vx: rand(-30, 30), vz: 0, vh: rand(150, 300), tint: 0xffb040, scale: rand(0.2, 0.35), decal: false, life: 24 });
      if (t >= 43) imgs.forEach((img) => img.destroy());
      return true;
    });
  }

  destroy() { for (const v of this.walls.values()) v.destroy(); this.walls.clear(); }
}

// ---------------------------------------------------------------- the walls

const DUST = 0x4e463e;      // grit and dust clouds
const CHIPS = [0xffffff, 0xe0dcd4, 0xc8ccce]; // tints over the grey 'rockchip'
const WORN = 0x5e6264;      // what the stone darkens towards as it is battered

const mix = (a, b, t) => {
  const c = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (c(16) << 16) | (c(8) << 8) | c(0);
};
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// a flake of grey stone (tinted per chip), drawn once
function rockChipTex(scene) {
  if (scene.textures.exists('rockchip')) return;
  const g = scene.make.graphics({ add: false });
  g.fillStyle(0x121416, 1).fillPoints([{ x: 0, y: 6 }, { x: 5, y: 0 }, { x: 13, y: 2 }, { x: 15, y: 7 }, { x: 9, y: 11 }, { x: 2, y: 10 }], true);
  g.fillStyle(0x3e4448, 1).fillPoints([{ x: 1, y: 6 }, { x: 5, y: 1 }, { x: 12, y: 3 }, { x: 14, y: 7 }, { x: 9, y: 10 }, { x: 3, y: 9 }], true);
  g.fillStyle(0x6a7276, 1).fillPoints([{ x: 2, y: 6 }, { x: 5, y: 2 }, { x: 11, y: 3 }, { x: 8, y: 6 }], true);
  g.fillStyle(0x262a2c, 1).fillPoints([{ x: 8, y: 6 }, { x: 11, y: 3 }, { x: 14, y: 7 }, { x: 9, y: 10 }], true);
  g.generateTexture('rockchip', 16, 12);
  g.destroy();
}

const DROP_FRAMES = 6; // (the Falling Bulwark: frames from the sky to the floor)

class EarthWallView {
  constructor(scene, b) {
    this.scene = scene;
    this.b = b;
    rockChipTex(scene);
    const bd = scene.world.bounds;
    this.z0 = bd.minZ - 12;
    this.z1 = bd.maxZ + 8;
    this.zc = Math.max(this.z0, Math.min(this.z1, b.owner?.z ?? (this.z0 + this.z1) / 2)); // where the crack starts
    // the spiked wall has its own painted slabs (spikes and all), and a blood-soaked copy
    // that shows through where men have been run through on it
    this.spiked = !!(b.cfg.spikes && FX.spikedwall);
    this.art = (this.spiked ? FX.spikedwall : FX.earthwall) ?? null;
    this.redArt = this.spiked ? FX.spikedwallRed ?? null : null;
    this.slabs = [];
    let k = 0;
    for (let z = this.z0; z < this.z1; z += rand(9, 14)) {
      const h = rand(88, 132);
      const w = b.half * rand(1.7, 2.5);
      const pts = [];
      const n = 6;
      for (let i = 0; i <= n; i++) pts.push({ x: -w / 2 + (w * i) / n + rand(-2, 2), y: -h + Math.abs(Math.sin(i * 1.9 + z)) * 18 * (i % 2 ? 1 : 0.4) });
      // erupts when the crack reaches it
      // (dropped out of the sky, the Falling Bulwark: all of it falls at once, a frame or two apart)
      const delay = b.dropped ? Math.floor(rand(0, 3)) : 6 + Math.round((Math.abs(z - this.zc) / Math.max(1, this.z1 - this.z0)) * 14) + Math.floor(rand(0, 3));
      const slab = {
        z, h, w, pts, off: rand(-4, 4), tone: Math.floor(rand(0, 3)), delay, crack: rand(0.2, 0.8), lean: rand(-0.06, 0.06),
        burst: false, chip: 0, flash: 0, topple: 0,
        // THE SPIKED WALL: stone spikes jutting from both faces (drawn; a painted spiked
        // slab can replace them later), and the blood that runs down where men hang
        spikes: b.cfg.spikes && !this.spiked ? [-1, 1].flatMap((side) => [0, 1].map((j) => ({
          side, y: rand(0.25, 0.42) + j * rand(0.28, 0.36), len: rand(13, 24), w: rand(5, 8), blood: 0,
        }))) : [],
        blood: [],
      };
      if (this.art) {
        slab.img = scene.add.image(0, 0, this.art.key, `f${k++ % this.art.count}`).setOrigin(0.5, 1).setVisible(false);
        if (Math.random() < 0.5) slab.img.setFlipX(true);
        if (this.redArt) slab.red = scene.add.image(0, 0, this.redArt.key, `f${(k - 1) % this.redArt.count}`).setOrigin(0.5, 1).setVisible(false).setFlipX(slab.img.flipX);
      }
      slab.soak = 0; // (0..1: how red its painted spikes are)
      this.slabs.push(slab);
    }
    this.parts = this.slabs.map(() => scene.add.graphics());
    // the crack in the floor: a jagged line each way from where the stone starts
    this.fissure = [-1, 1].map((dir) => {
      const pts = [];
      let dx = 0;
      for (let d = 0; ; d += 7) {
        const z = this.zc + dir * d;
        if (z < this.z0 - 4 || z > this.z1 + 4) break;
        dx = Math.max(-7, Math.min(7, dx + rand(-4, 4)));
        pts.push({ x: b.x + dx, z, d, w: rand(2, 4.5) });
      }
      return pts;
    });
    this.crackG = scene.add.graphics().setDepth(DEPTH.decals + 3);
    this.bar = scene.add.graphics().setDepth(DEPTH.popups - 6);
    this.t = 0;
    this.fall = -1;
    this.broken = false;
    this.jolt = { t: 99, dir: 1, power: 0, z: 0 };
    this.shown = 1;
  }

  // Blood on the stone where a man struck (amount 0..1): the spikes nearest go red and a
  // streak runs down the face.
  bloody(z, h, amount, side = 0) {
    for (const s of this.slabs) {
      const near = 1 - Math.abs(s.z - z) / 26;
      if (near <= 0) continue;
      for (const p of s.spikes) p.blood = Math.min(1, p.blood + amount * near);
      s.soak = Math.min(1, s.soak + amount * near * 1.2);
      if (near > 0.5) s.blood.push({ h, t: 0, w: rand(2, 4) * amount + 1, side });
    }
  }

  // a cloud of dust or grit that swells, drifts and thins out
  dust(x, z, h, size, { vx = 0, rise = 16, alpha = 0.5, life = 650 } = {}) {
    const img = this.scene.add.image(x, z - h, 'soft').setTint(DUST).setAlpha(alpha)
      .setScale(size / 64).setDepth(z + 1.5);
    this.scene.tweens.add({
      targets: img, x: x + vx, y: z - h - rise, scale: (size * rand(2, 2.6)) / 64, alpha: 0,
      duration: life * rand(0.85, 1.15), ease: 'Cubic.easeOut', onComplete: () => img.destroy(),
    });
  }

  // a chip of stone flung off the wall
  chip(x, z, h, vx, vh, scale = 1, life = 40) {
    this.scene.gore.spawn({ x, z, h, vx, vz: rand(-30, 30), vh, tint: pick(CHIPS), scale: scale * rand(0.6, 1.3), decal: false, life: Math.floor(life * rand(0.8, 1.2)), texture: 'rockchip', spin: rand(-14, 14) });
  }

  // Struck: e = the barrierHit event (x = the struck face, z = the striker's lane).
  cracked(e) {
    const b = this.b;
    const out = Math.sign(e.x - b.x) || 1; // towards whoever struck it
    const power = Math.max(0.5, Math.min(2, (e.damage ?? 10) / 18));
    this.jolt = { t: 0, dir: -out, power, z: e.z };
    for (const s of this.slabs) {
      const near = 1 - Math.abs(s.z - e.z) / 44;
      if (near <= 0) continue;
      s.flash = Math.max(s.flash, 0.5 + 0.5 * near);
      s.chip = Math.min(0.3, s.chip + rand(0.02, 0.05) * power * near);
    }
    // a hard white crack of light where it landed
    const fl = this.scene.add.image(e.x, e.z - e.h, 'soft').setTint(0xfff0d8).setBlendMode(ADD())
      .setScale(0.5 * power).setDepth(e.z + 2);
    this.scene.tweens.add({ targets: fl, scale: 1.1 * power, alpha: 0, duration: 120, onComplete: () => fl.destroy() });
    // stone bursts back off the struck face, grit puffs out and trickles down from the top
    const n = Math.round(6 + 7 * power);
    for (let i = 0; i < n; i++) this.chip(e.x, e.z + rand(-6, 6), e.h + rand(-20, 30), out * rand(60, 320) * power, rand(40, 340), 0.8 + power * 0.3);
    if (power > 1.1) for (let i = 0; i < 2; i++) this.chip(e.x, e.z, e.h + rand(-10, 20), out * rand(80, 200), rand(120, 260), 2.2, 55);
    for (let i = 0; i < 3; i++) this.dust(e.x + out * rand(0, 10), e.z + rand(-4, 4), e.h + rand(-20, 25), rand(26, 40) * power, { vx: out * rand(14, 40), rise: rand(4, 18), alpha: 0.55 });
    for (let i = 0; i < 4; i++) this.chip(b.x + rand(-b.half, b.half), e.z + rand(-10, 10), rand(95, 125), rand(-30, 30), rand(0, 60), 0.5, 45);
    this.scene.fx.shake(1.5 * power, 6);
  }

  collapse(broken) {
    this.fall = 0;
    this.broken = !!broken;
    const b = this.b;
    if (broken) {
      // it gives way: slabs keel over and go down in a cloud of rubble
      for (const s of this.slabs) { s.topple = (Math.random() < 0.5 ? -1 : 1) * rand(0.25, 0.7); s.flash = 0.8; }
      for (let i = 0; i < 40; i++) this.chip(b.x + rand(-b.half, b.half), rand(this.z0, this.z1), rand(20, 120), rand(-260, 260), rand(60, 380), rand(0.9, 1.8), 50);
      for (let i = 0; i < 14; i++) this.dust(b.x + rand(-b.half, b.half), rand(this.z0, this.z1), rand(10, 70), rand(50, 80), { vx: rand(-40, 40), rise: rand(10, 30), alpha: 0.6, life: 1100 });
      this.scene.fx.shake(6, 16);
    } else {
      // its time is up: it settles back into the floor
      for (let i = 0; i < 16; i++) this.chip(b.x + rand(-b.half, b.half), rand(this.z0, this.z1), rand(10, 60), rand(-120, 120), rand(30, 200), rand(0.6, 1.2), 30);
      for (let i = 0; i < 10; i++) this.dust(b.x + rand(-b.half * 1.4, b.half * 1.4), rand(this.z0, this.z1), rand(0, 20), rand(36, 56), { vx: rand(-30, 30), rise: rand(4, 14), alpha: 0.45, life: 900 });
    }
  }

  // a slab breaking the surface: stone and dust thrown up round it
  erupt(s) {
    const x = this.b.x + s.off;
    for (let i = 0; i < 5; i++) this.chip(x + rand(-s.w * 0.4, s.w * 0.4), s.z, rand(0, 20), rand(-200, 200), rand(220, 460), rand(0.8, 1.4), 38);
    for (const dir of [-1, 1]) this.dust(x + dir * s.w * 0.4, s.z, 4, rand(30, 44), { vx: dir * rand(20, 46), rise: rand(6, 16), alpha: 0.5 });
  }

  update() {
    const b = this.b;
    this.t++;
    this.jolt.t++;
    if (this.fall >= 0) this.fall++;
    const tones = [[0x485058, 0x68727a, 0x2c3236], [0x40484c, 0x5e686c, 0x262c2e], [0x4e5650, 0x707a72, 0x30362f]];
    const tints = [0xc8d0d0, 0xb0b8b8, 0xd8e0e0];
    const dmg = b.maxHp > 0 ? 1 - b.hp / b.maxHp : 0;
    const J = this.jolt;
    const shove = J.t < 24 ? J.dir * 5 * J.power * Math.exp(-J.t / 5) * Math.cos(J.t * 1.3) : 0;

    // (dropped: the floor splits when it lands, with a heavy crash and a ring of dust)
    if (b.dropped && this.t === DROP_FRAMES + 1) {
      this.scene.fx.shake(10, 18);
      this.scene.rumble?.(1, 0.9, 220);
      for (let i = 0; i < 12; i++) this.dust(b.x + rand(-b.half * 1.6, b.half * 1.6), rand(this.z0, this.z1), rand(0, 16), rand(44, 70), { vx: rand(-60, 60), rise: rand(6, 20), alpha: 0.6, life: 1000 });
      for (let i = 0; i < 24; i++) this.chip(b.x + rand(-b.half, b.half), rand(this.z0, this.z1), rand(0, 20), rand(-280, 280), rand(160, 420), rand(0.8, 1.6), 44);
    }
    // the crack in the floor, torn open ahead of the stone, closing as the wall goes
    const cg = this.crackG.clear();
    const reach = Math.min(1, Math.max(0, this.t - (b.dropped ? DROP_FRAMES : 0)) / 10) * (this.z1 - this.z0);
    const open = this.fall >= 0 ? Math.max(0, 1 - this.fall / 24) : 1;
    if (open > 0) {
      for (const pts of this.fissure) {
        const shown = pts.filter((q) => q.d <= reach);
        if (shown.length < 2) continue;
        cg.lineStyle(5, 0x14100c, 0.55 * open).beginPath(); cg.moveTo(shown[0].x, shown[0].z);
        for (const q of shown) cg.lineTo(q.x, q.z);
        cg.strokePath();
        for (let i = 1; i < shown.length; i++) {
          const p = shown[i - 1]; const q = shown[i];
          cg.lineStyle(q.w, 0x030202, 0.9 * open).lineBetween(p.x, p.z, q.x, q.z);
        }
        // grit kicked up at its tip as it runs
        const tip = shown[shown.length - 1];
        if (this.t <= 10 && this.t % 2 === 0) this.dust(tip.x, tip.z, 2, rand(20, 30), { vx: rand(-14, 14), rise: rand(6, 14), alpha: 0.45, life: 500 });
      }
    }

    this.slabs.forEach((s, i) => {
      const g = this.parts[i];
      const since = this.t - s.delay;
      // up out of the ground with a punch past its height, then settling (ease out back)
      const u = Math.min(1, Math.max(0, since / 8));
      let up = u <= 0 ? 0 : 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2;
      // THE FALLING BULWARK: whole, out of the sky, faster and faster, and it lands with a crash
      let drop = 0;
      if (b.dropped) {
        up = since >= 0 ? 1 : 0;
        drop = since < DROP_FRAMES ? -((1 - Math.max(0, since) / DROP_FRAMES) ** 2) * 560 : 0;
        if (since === DROP_FRAMES && !s.burst) { s.burst = true; this.erupt(s); s.flash = 0.9; }
      } else if (since === 1 && !s.burst) { s.burst = true; this.erupt(s); }
      if (since === 8) s.flash = Math.max(s.flash, 0.45); // the magic flares as it locks in
      const down = this.fall >= 0 ? Math.min(1, Math.max(0, (this.fall - s.delay * 0.4) / (b.collapse * 0.7))) : 0;
      const k = Math.max(0, up) * (1 - down) * (1 - s.chip);
      s.flash *= 0.82;
      g.clear().setDepth(s.z + 0.6);
      if (s.img) s.img.setVisible(false);
      if (s.fl) s.fl.setVisible(false);
      if (s.red) s.red.setVisible(false);
      if (k <= 0) return;
      const near = Math.max(0.35, 1 - Math.abs(s.z - J.z) / 60);
      const x = b.x + s.off + shove * near + (since < 8 ? rand(-1.5, 1.5) : 0) + (this.fall >= 0 ? rand(-1, 1) * down * 3 : 0);
      const y = s.z + down * (this.broken ? 14 : 6) + drop;
      const tilt = s.lean * (1 - u) + s.topple * down + shove * near * 0.004;
      if (s.img) {
        // painted slab: rises out of the floor (the part still underground is cut off by
        // drawing it shorter from the bottom up)
        const art = this.art;
        const sc = s.h / art.fh;
        // (the spiked slabs are half spikes: the stone itself is the middle half of the frame)
        const sx = this.spiked ? Math.max(sc * 0.8, (s.w * 2) / art.fw) : Math.max(sc * 0.6, (s.w * 1.2) / art.fw);
        s.img.setVisible(true).setPosition(x, y).setDepth(s.z + 0.6).setScale(sx, sc * k)
          .setRotation(tilt).setTint(mix(this.spiked ? 0xffffff : tints[s.tone], WORN, dmg * 0.75)).setAlpha(1);
        if (s.red && s.soak > 0.02) {
          // the blood-soaked painting of the same slab, showing through as men are run through
          const R = this.redArt;
          s.red.setVisible(true).setPosition(x, y).setDepth(s.z + 0.61)
            .setScale(sx * art.fw / R.fw, (sc * k) * art.fh / R.fh).setRotation(tilt)
            .setTint(mix(0xffffff, WORN, dmg * 0.75)).setAlpha(Math.min(1, s.soak));
        }
        if (s.flash > 0.03) {
          s.fl ??= this.scene.add.image(0, 0, art.key, s.img.frame.name).setOrigin(0.5, 1).setBlendMode(ADD()).setFlipX(s.img.flipX);
          s.fl.setVisible(true).setPosition(x, y).setDepth(s.z + 0.62).setScale(sx, sc * k).setRotation(tilt)
            .setTint(0xffeedd).setAlpha(s.flash * 0.6);
        }
      } else {
        const [base, light, dark] = tones[s.tone].map((c) => mix(c, 0x24282a, dmg * 0.5));
        const P = s.pts.map((q) => ({ x: x + q.x, y: y + q.y * k }));
        const poly = [{ x: x - s.w / 2, y }, ...P, { x: x + s.w / 2, y }];
        g.fillStyle(0x080a0c, 1);
        g.beginPath(); g.moveTo(poly[0].x, poly[0].y); for (const q of poly) g.lineTo(q.x - 1, q.y - 1); g.closePath(); g.fillPath();
        g.fillStyle(base, 1);
        g.beginPath(); g.moveTo(poly[0].x, poly[0].y); for (const q of poly) g.lineTo(q.x, q.y); g.closePath(); g.fillPath();
        g.fillStyle(light, 1).fillTriangle(P[0].x, P[0].y, P[2].x, P[2].y, x - s.w * 0.1, y - s.h * 0.3 * k);
        g.fillStyle(dark, 0.6).fillRect(x + s.w * 0.15, y - s.h * 0.6 * k, s.w * 0.35, s.h * 0.6 * k);
        if (s.flash > 0.03) {
          g.fillStyle(0xfff0e0, s.flash * 0.45);
          g.beginPath(); g.moveTo(poly[0].x, poly[0].y); for (const q of poly) g.lineTo(q.x, q.y); g.closePath(); g.fillPath();
        }
        // cracks, as it is battered
        if (dmg >= 0.25) { g.lineStyle(1.2, 0x0e1214, 1); g.lineBetween(x - s.w * 0.3, y - s.h * s.crack * k, x + s.w * 0.2, y - s.h * (s.crack - 0.2) * k); }
        if (dmg >= 0.5) { g.lineStyle(1.6, 0x0e1214, 1); g.lineBetween(x + s.w * 0.25, y - s.h * 0.9 * k, x - s.w * 0.1, y - s.h * 0.2 * k); }
      }
    });

    // the spikes on both faces (and the blood on them and running down the stone)
    this.slabs.forEach((s, i) => {
      if (!s.spikes.length && !s.blood.length) return;
      const g = this.parts[i];
      const since = this.t - s.delay;
      const u = Math.min(1, Math.max(0, (since - 4) / 6)); // (they punch out just after the slab)
      const down = this.fall >= 0 ? Math.min(1, Math.max(0, (this.fall - s.delay * 0.4) / (b.collapse * 0.7))) : 0;
      const k = u * (1 - down) * (1 - s.chip);
      if (k <= 0) return;
      const x = b.x + s.off + shove * 0.6;
      const y = s.z + down * 6;
      for (const p of s.spikes) {
        const bx = x + p.side * s.w * 0.42;
        const by = y - s.h * p.y;
        const tip = { x: bx + p.side * p.len * k, y: by - p.len * 0.12 * k };
        g.fillStyle(0x0a0c0e, 1).fillTriangle(bx, by - p.w - 1, bx, by + p.w + 1, tip.x + p.side, tip.y);
        g.fillStyle(0x5a6266, 1).fillTriangle(bx, by - p.w, bx, by + p.w, tip.x, tip.y);
        g.fillStyle(0x8a9296, 1).fillTriangle(bx, by - p.w, bx, by - p.w * 0.1, tip.x, tip.y);
        if (p.blood > 0.02) {
          g.fillStyle(0x6a0a08, 0.9 * p.blood).fillTriangle(bx + p.side * p.len * 0.35 * k, by - p.w * 0.7, bx + p.side * p.len * 0.35 * k, by + p.w * 0.7, tip.x, tip.y);
        }
      }
      // blood run down the stone under a body
      for (const r of s.blood) {
        r.t = Math.min(90, r.t + 1);
        const top = y - Math.min(s.h * k, r.h + 10);
        const len = Math.max(0, (y - 2) - top) * (r.t / 90);
        const fx = x + r.side * s.w * 0.4;
        g.fillStyle(0x5a0806, 0.85).fillRect(fx - r.w / 2, top, r.w, len);
        g.fillStyle(0x8a1410, 0.6).fillRect(fx - r.w / 4, top, r.w / 2, len * 0.8);
      }
    });

    // its health, over the top of the wall (only once it's been hit)
    const bar = this.bar.clear();
    this.shown += ((b.maxHp > 0 ? b.hp / b.maxHp : 1) - this.shown) * 0.15;
    if (b.maxHp > 0 && b.hp < b.maxHp && this.fall < 0) {
      const w = 64; const x = b.x - w / 2; const y = this.z0 - 128;
      bar.fillStyle(0x000000, 0.7).fillRect(x - 2, y - 2, w + 4, 8);
      bar.fillStyle(0x7a3a24, 1).fillRect(x, y, w * this.shown, 4);
      bar.fillStyle(0xc8b896, 1).fillRect(x, y, w * Math.max(0, b.hp / b.maxHp), 4);
    }
  }

  destroy() {
    for (const g of this.parts) g.destroy();
    for (const s of this.slabs) { s.img?.destroy(); s.fl?.destroy(); s.red?.destroy(); }
    this.crackG.destroy();
    this.bar.destroy();
  }
}
