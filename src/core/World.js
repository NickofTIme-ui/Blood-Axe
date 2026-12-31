// World.js — The combat simulation: all fighters and projectiles, stepped at a fixed
// 60 frames per second. It knows nothing about graphics, so it can also run in
// automated tests (see tests/logic-test.js).

import { SETTINGS } from '../config/settings.js';
import { updateThrown } from '../combat/Grab.js';
import { EventBus } from './EventBus.js';
import { CombatSystem } from '../combat/CombatSystem.js';
import { Projectile } from '../entities/Projectile.js';
import { Barriers } from '../combat/Barrier.js';
import { Mines } from '../combat/Mine.js';
import { Quakes } from '../combat/Quake.js';
import { Storms } from '../combat/Storm.js';
import { Wraths } from '../combat/Wrath.js';
import { installSkills } from '../combat/Skills.js';
import { installRogue } from '../combat/RogueMoves.js';
import { installStyle, tickStyle } from '../combat/Style.js';
import { installExecutions } from '../combat/Executions.js';
import { installShopGear, updateGear } from '../combat/ShopGear.js';
import { installVitality, tickVitality } from '../combat/Vitality.js';
import { CombatDirector } from '../ai/CombatDirector.js';

export class World {
  constructor({ seed } = {}) {
    const w = SETTINGS.world;
    this.bounds = {
      minX: w.edgePadding, maxX: w.width - w.edgePadding,
      minZ: w.floorTop, maxZ: w.floorBottom,
    };
    this.fighters = [];
    this.projectiles = [];
    this.events = new EventBus();
    this.combat = new CombatSystem(this);
    this.barriers = new Barriers(this); // the Mage's walls (combat/Barrier.js)
    this.mines = new Mines(this);       // the Rogue's widow mines (combat/Mine.js)
    this.quakes = new Quakes(this);     // a boss's ground shockwaves (combat/Quake.js)
    this.storms = new Storms(this);     // Oryn's Stormcaller fields and strikes (combat/Storm.js)
    this.wraths = new Wraths(this);     // Rurik's Kingsfire and the King's Wrath (combat/Wrath.js)
    this.director = new CombatDirector(this); // who may swing at whom, and when (ai/CombatDirector.js)
    this.frame = 0;
    // A boss making his entrance (stage/Stage.js spawnBoss): the whole field holds still
    // for `frames` ticks, all but the `keep` (the boss, his twin) walking in. See holdStill().
    this.hold = null;
    installSkills(this); // (skill-tree behaviours: combat/Skills.js; inert without skills)
    installRogue(this);  // (Vexa's: combat/RogueMoves.js)
    installStyle(this);  // (the combo counter and style rank: combat/Style.js)
    installExecutions(this); // (every execution gives back 20% health, stamina, mana: combat/Executions.js)
    installShopGear(this); // (the travelling shop's pieces: combat/ShopGear.js; inert without them)
    installVitality(this); // (win-it-back health, break free, magic from fighting, last stand: combat/Vitality.js)
    // Dice. Every roll the simulation makes comes from roll(): a number fixed by the
    // seed, the tick, who's asking and what about — never Math.random — so two machines
    // given the same seed and the same button presses play out the same fight (online
    // co-op, net/Session.js), and a copy that has drifted falls back into step by itself.
    this.seed = (seed ?? Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.nextId = 1;
  }

  // 0..1 for (this tick, fighter id, salt). Same inputs = same number, on any machine.
  roll(id = 0, salt = 0) {
    let h = (this.seed ^ Math.imul(this.frame + 1, 0x9e3779b1) ^ Math.imul(id + 7, 0x85ebca6b) ^ Math.imul(salt + 13, 0xc2b2ae35)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // A little generator for code that wants several rolls in a row (rng() style).
  rngFor(id, salt = 0) {
    let n = 0;
    return () => this.roll(id, salt * 131 + n++);
  }

  addFighter(f) {
    f.world = this;
    f.id = this.nextId++; // ids come from the world, in order: the same on every machine
    this.fighters.push(f);
    this.events.emit('fighterAdded', f);
    return f;
  }

  spawnSpell(owner, spell) {
    const p = spell.projectile;
    const n = p.count ?? 1;
    for (let i = 0; i < n; i++) {
      const offZ = n > 1 ? (i - (n - 1) / 2) * (p.spreadZ ?? 0) : 0;
      this.projectiles.push(new Projectile({
        owner, data: p, dir: owner.facing,
        x: owner.x + owner.facing * (owner.stats.body.w / 2 + p.w / 2),
        z: Math.max(this.bounds.minZ, Math.min(this.bounds.maxZ, owner.z + offZ)),
      }));
    }
    this.events.emit('spell', { owner, spell });
  }

  // One projectile with its own flight: from (x, z, h) at (vx, vz, vh) px/s. Used for
  // anything thrown at an angle (the Rogue's knives and shuriken).
  spawnProjectile(owner, data, { x, z, h, vx, vz = 0, vh = 0 }) {
    const p = new Projectile({ owner, data, x, z, dir: Math.sign(vx) || owner.facing });
    p.h = h;
    p.vx = vx; p.vz = vz; p.vh = vh;
    this.projectiles.push(p);
    this.events.emit('projectile', { projectile: p });
    return p;
  }

  // Freeze everyone and everything but `keep` for `frames` ticks: every fighter (heroes,
  // foes, and any who arrive meanwhile, like a boss's escort), every projectile in flight,
  // every wall, mine, shockwave and storm, mid-swing blows too. Nobody gets a free hit on
  // a hero who can't move.
  holdStill(frames, keep = []) {
    this.hold = { frames, keep: new Set(keep) };
    for (const f of this.fighters) if (!this.hold.keep.has(f)) f.vx = f.vz = 0;
  }

  // Let a hold go before its time (a boss's sentence, stage/Sentence.js): everyone it
  // froze moves again on the next tick.
  release() {
    const h = this.hold;
    this.hold = null;
    if (!h) return;
    for (const f of this.fighters) if (!h.keep.has(f)) f.awe = 0;
  }

  // One fixed step (1/60 s).
  tick() {
    this.frame++;
    this.terrain?.update(); // lifts move, planks give way (stage/Terrain.js)
    this.director.tick(); // attack tokens and aggro, before anyone moves (ai/CombatDirector.js)
    if (this.hold) {
      // (held: only the boss walks; the rest is a still picture, resumed where it stopped)
      for (const f of this.fighters) {
        if (!this.hold.keep.has(f)) f.awe = Math.max(f.awe ?? 0, this.hold.frames);
        f.update();
      }
      if (--this.hold.frames <= 0) this.hold = null;
      return;
    }
    for (const f of this.fighters) f.update();
    for (const p of this.projectiles) p.update(this.bounds);
    this.separate();
    this.bowling();
    updateThrown(this); // (a thrown man plows through the men in his road: combat/Grab.js)
    this.barriers.update(); // (last word on where people stand: nobody is shoved through a wall)
    this.mines.update();
    this.combat.update();
    updateGear(this);
    this.quakes.update(); // (after the melee: whoever the slam itself hit, the wave passes by)
    this.storms.update();
    this.wraths.update();
    tickStyle(this);
    tickVitality(this);

    const gone = this.fighters.filter((f) => f.removeMe);
    if (gone.length) {
      this.fighters = this.fighters.filter((f) => !f.removeMe);
      for (const f of gone) this.events.emit('fighterRemoved', f);
    }
    for (const p of this.projectiles) if (!p.alive && p.grounded) this.events.emit('projectileGround', { projectile: p });
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  // Gently push standing fighters apart so they don't stack on top of each other.
  separate() {
    // (nobody gets shoved out of an execution: it places both of them itself; a boss walking
    // in isn't held back by a hero standing in his road, or he'd never arrive)
    const fs = this.fighters.filter((f) => f.alive && f.grounded && !['dodge', 'blink', 'viper', 'vault', 'execute', 'executed', 'bossEntrance', 'grab', 'grabbed'].includes(f.state));
    for (let i = 0; i < fs.length; i++) {
      for (let j = i + 1; j < fs.length; j++) {
        const a = fs[i];
        const b = fs[j];
        const dx = b.x - a.x;
        const minX = ((a.stats.body.w + b.stats.body.w) / 2) * 0.8;
        if (Math.abs(b.z - a.z) < 14 && Math.abs(dx) < minX && Math.abs(b.h - a.h) < 40) {
          const push = ((minX - Math.abs(dx)) / 2) * 0.5;
          const s = Math.sign(dx) || 1;
          a.x -= s * push;
          b.x += s * push;
        }
      }
    }
    // (a crowd against the room's edge mustn't shove a man out through it)
    const B = this.bounds;
    for (const f of fs) if (!f.unbounded) f.x = Math.max(B.minX, Math.min(B.maxX, f.x));
  }

  // A kicked body flying backwards knocks down anyone on its team it crashes into.
  bowling() {
    for (const f of this.fighters) {
      const b = f.bowl;
      if (!b) continue;
      if (--b.frames <= 0 || Math.abs(f.vx) < 120) { f.bowl = null; continue; }
      for (const o of this.fighters) {
        if (o === f || o.team !== f.team || !o.alive || o.invincible || b.hit.has(o.id)) continue;
        if (o.state === 'knockdown' || o.state === 'getup') continue;
        const reach = ((f.stats.body.w + o.stats.body.w) / 2) * 0.9;
        if (Math.abs(o.x - f.x) > reach || Math.abs(o.z - f.z) > 22 || Math.abs(o.h - f.h) > 60) continue;
        if (Math.sign(o.x - f.x) !== b.dir) continue; // only those in the flight path
        b.hit.add(o.id);
        o.health = Math.max(1, o.health - 5);
        o.fsm.change('knockdown', { vx: b.dir * Math.abs(f.vx) * 0.7, vh: 260 });
        o.bowl = { frames: 24, dir: b.dir, hit: b.hit }; // chain reaction
        this.events.emit('bowl', { fighter: o, by: f, x: (o.x + f.x) / 2, z: o.z, h: 50 });
      }
    }
  }

  livingPlayers() { return this.fighters.filter((f) => f.team === 'player' && f.alive); }
  livingEnemies() { return this.fighters.filter((f) => f.team === 'enemy' && f.alive); }
}
