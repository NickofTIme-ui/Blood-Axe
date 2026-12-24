// Fighter.js — The shared base for every combatant (players and enemies).
// Holds position, physics, meters and the state machine. Contains NO drawing code
// (that's view/FighterView.js) and NO input code (that's the controller).
//
// Coordinates (2.5D):
//   x  left/right in the arena
//   z  depth on the floor lane (bigger z = closer to the camera = lower on screen)
//   h  height above the ground (jumping); 0 = standing on the floor
// On screen, a fighter is drawn at (x, z - h).

import { StateMachine } from '../core/StateMachine.js';
import { FIGHTER_STATES, actionCancel } from './fighterStates.js';
import { STEP, FOOT, PIT_FLOOR } from '../stage/Terrain.js';
// (states in which the brink of a bridge doesn't hold a hero: he was hit, thrown or is done)
const RAIL_OFF = new Set(['hitstun', 'knockdown', 'getup', 'executed', 'dead', 'grabbed', 'burning']);
import { JUGGLE } from '../combat/Juggle.js';
import { GRAB } from '../combat/Grab.js';

let nextId = 1;

export class Fighter {
  constructor({ stats, team, x, z, controller }) {
    this.id = nextId++;
    this.stats = stats;
    this.team = team;          // 'player' or 'enemy' — no friendly fire
    this.controller = controller;
    this.world = null;         // set by World.addFighter()

    // Position & velocity (px, px/second)
    this.x = x; this.z = z; this.h = 0;
    this.floor = 0;            // height of the ground under his feet (stage/Terrain.js)
    this.floorBlock = null;    // the block he stands on, if any
    this.vx = 0; this.vz = 0; this.vh = 0;
    this.facing = 1;           // 1 = right, -1 = left

    // Meters
    this.health = stats.maxHealth;
    this.stamina = stats.maxStamina;
    this.mana = stats.maxMana;
    this.staminaDelay = 0;

    // Combat flags (most are refreshed by the current state every frame)
    this.hitstop = 0;          // freeze frames remaining
    this.invincible = false;
    this.guarding = false;
    this.parryActive = false;
    this.blockstun = 0;
    this.flash = 0;            // white hit-flash frames (visual only)
    this.dead = false;
    this.removeMe = false;

    // Current move (set by startMove)
    this.move = null;
    this.attackInfo = null;    // { move, hitList } for the current swing
    this.activeAttack = null;  // = attackInfo only during active frames

    // Jump bookkeeping
    this.framesSinceGrounded = 0;
    this.jumpedSinceGrounded = false;
    this.airJumpsLeft = stats.airJumps ?? 0;
    this.justLanded = false;

    // Cooldowns, frames left per state (the Mage's force blast, barrier...)
    this.cool = {};
    this.shock = 0;            // frames left seizing from lightning (visual; set by combat/Mage.js)

    this.fsm = new StateMachine(this, FIGHTER_STATES);
    this.fsm.change('idle');
  }

  get state() { return this.fsm.name; }
  // On the ground under his feet (the floor, or a ledge: stage/Terrain.js) and not rising.
  get grounded() { return this.h <= this.floor && this.vh <= 0; }
  // Height above the ground under his feet (h itself is height above the floor).
  get air() { return this.h - this.floor; }
  get alive() { return this.health > 0; }

  // A ground lunge (Vexa's Viper Strike and Shadow Rush) stops at the brink of a drop
  // instead of carrying her off a roof: called after the state sets vx, before integrate.
  holdBrink() {
    const T = this.world.terrain;
    if (!T || !this.grounded || !this.vx) return false;
    const nx = this.x + this.vx / 60;
    if (T.groundAt(nx, this.z, FOOT) >= this.h - STEP) return false;
    this.vx = 0;
    return true;
  }

  // Hurtbox: the area that can be hit, relative to the feet (see combat/Boxes.js).
  get hurtbox() {
    const { w, h } = this.stats.body;
    // lying on the floor: a long, low body you can still stab and hack at
    if (this.isDowned) return { x: -h * 0.5, y: 0, w: h, h: w * 0.6 };
    return { x: -w / 2, y: 0, w, h };
  }

  // Flat on the floor after a knockdown (not flying, not getting up).
  get isDowned() {
    return this.state === 'knockdown' && this.lyingSince !== null && this.lyingSince !== undefined;
  }

  // Called by attack states when a move begins.
  startMove(move) {
    this.move = move;
    this.attackInfo = { move, hitList: new Set() }; // hitList: each move hits a target once
    this.activeAttack = null;
    if (move.staminaCost) this.spendStamina(move.staminaCost);
  }

  spendStamina(amount) {
    this.stamina = Math.max(0, this.stamina - amount);
    this.staminaDelay = this.stats.staminaRegenDelay;
  }

  faceToward(x) {
    if (x !== this.x) this.facing = Math.sign(x - this.x);
  }

  // One fixed 1/60 s step. Called by World.tick().
  update() {
    // hitstop, or awe (frozen in place while a boss makes his entrance)
    const frozen = this.hitstop > 0 || this.awe > 0;
    this.controller.tick(frozen);
    // a scene has his legs (a boss's sentence, stage/Sentence.js): the pad's stick and
    // buttons count for nothing; with `mute` his presses are dropped too
    const sc = this.scripted;
    if (sc) {
      const c = this.controller;
      c.moveX = sc.moveX; c.moveZ = sc.moveZ; c.held = {};
      if (sc.mute) for (const a in c.pressAge) c.pressAge[a] = Infinity;
    }
    if (frozen) {
      if (this.hitstop > 0) this.hitstop--;
      else this.awe--;
      return; // fully frozen this frame
    }

    this.invincible = false;
    this.guarding = false;
    for (const k in this.cool) if (this.cool[k] > 0) this.cool[k]--;
    if (this.shock > 0 && this.shock < 999) this.shock--;
    if (this.exposed > 0 && --this.exposed === 0) this.exposeCool = this.exposeCoolFrames ?? 0; // (the Rogue's EXPOSED)
    else if (this.exposeCool > 0) this.exposeCool--;
    if (!actionCancel(this)) this.fsm.update(); // (a roll / block press cuts a move short)
    if (sc?.planted) { this.vx = 0; this.vz = 0; } // (the killing blow: feet planted, no lunge)
    if (this.pitGuard > 0) { this.pitGuard--; this.invincible = true; } // (just climbed out of a fall)
    if (this.breakGuard > 0) { this.breakGuard--; this.invincible = true; } // (broke free, or a last stand: combat/Vitality.js)
    if (this.veil > 0) { this.veil--; this.invincible = true; } // (Vexa in her smoke: combat/RogueMoves.js)
    if (this.penned != null) this.invincible = true; // (a hound behind the bars of its pen: stage/WoodTraps.js)
    this.justLanded = false;
    this.integrate();
    this.regen();
    if (this.flash > 0) this.flash--;
  }

  // Walked or flung into a prop: a man thrown hard into a crate or barrel (or charging
  // into it) smashes it (stage/Stage.js breakProp); one walking into it just stops.
  // Smashed through it (it broke): he carries on, a little slower (true).
  // A hero dodge-rolling into one rolls straight through it (Nick, 2026-11-02).
  bump(o, vx, vz = 0) {
    if (!o?.prop) return false;
    const rolling = this.state === 'dodge' && Math.hypot(vx, vz) >= 150;
    // (a thrown man smashes through whichever way he was thrown: combat/Grab.js)
    const speed = this.thrown ? Math.hypot(vx, vz) : Math.abs(vx);
    if (!rolling && (speed < 200 || (this.state !== 'knockdown' && this.state !== 'charge'))) return false;
    this.world.events.emit('solidSmashed', { prop: o.prop, dir: Math.sign(vx) || Math.sign(o.prop.x - this.x) || this.facing, fighter: this });
    return !!o.prop.broken;
  }

  // Walking straight into a prop with no up or down held: he edges round it, toward its
  // nearer end (a crate never pins a man, or a walking-on grunt, in place).
  slideRound(o, dt) {
    if (!o.soft || Math.abs(this.vz) > 20) return;
    const up = this.z - o.z0 < o.z1 - this.z;
    const b = this.world.bounds;
    const dir = (up && o.z0 - 8 > b.minZ) || o.z1 + 8 > b.maxZ ? -1 : 1;
    const nz = this.z + dir * Math.max(60, Math.abs(this.vx) * 0.8) * dt;
    if (!this.world.terrain?.wallAt(this.x, nz, this.h) && !this.world.solidAt?.(this.x, nz, this.h)) this.z = nz;
  }

  integrate() {
    const dt = 1 / 60;
    const b = this.world.bounds;
    const T = this.world.terrain;
    const wasGrounded = this.grounded;

    const solid = this.world.solidAt; // (the street's props and clutter: stage/Stage.js solidAt)
    if ((T || solid) && !this.ghost) {
      // one axis at a time against the terrain's walls, so he slides along them
      // (in the air he keeps pushing: a jump into a ledge's face carries on over its top
      // the moment he's high enough, instead of dying against it)
      const air = this.h > this.floor || this.vh > 0;
      const wall = (x, z) => T?.wallAt(x, z, this.h) || solid?.(x, z, this.h);
      // A hero walking (or rolling) along a bridge over the water doesn't step off its side
      // by accident: the brink holds him, like a ledge's edge. Knocked, thrown or jumping off,
      // in he goes (Nick, 2026-11-24: "walking across the tree bridges... you fall in often")
      // (the same at the ford's shallows, whose deep channel the painting doesn't show apart)
      const railed = T && this.team === 'player' && !air && wasGrounded && !this.thrown && !RAIL_OFF.has(this.state)
        && ((this.floorBlock?.solid && this.h <= this.floorBlock.top) || (!this.floorBlock && T.wadeAt(this.x, this.z) < 1));
      const brink = (x, z) => railed && T.groundAt(x, z, FOOT) <= PIT_FLOOR;
      const nx = this.x + this.vx * dt;
      const hitX = wall(nx, this.z);
      if (!hitX && brink(nx, this.z)) this.vx = 0;
      else if (!hitX) this.x = nx;
      else if (this.bump(hitX, this.vx)) { this.x = nx; this.vx *= this.thrown ? 0.86 : 0.72; } // (through it, the pieces flying)
      else if (hitX.bounce && (this.thrown || (air && this.state === 'knockdown'))) { this.vx *= -0.35; this.walled = true; } // (a body thrown into the convoy's wagon or its horses: back off it, not stuck to it)
      else { this.slideRound(hitX, dt); if (!air) this.vx = 0; this.walled = true; }
      const nz = this.z + this.vz * dt;
      const hitZ = wall(this.x, nz);
      if (!hitZ && brink(this.x, nz)) this.vz = 0;
      else if (!hitZ) this.z = nz;
      else if ((this.state === 'dodge' || this.thrown) && this.bump(hitZ, this.vx, this.vz)) { this.z = nz; if (this.thrown) this.vz *= 0.72; } // (rolled or thrown through it)
      else { if (!air) this.vz = 0; this.walled = true; }
      // carried into a wall (a finisher places both men itself): out the nearest side once it lets go
      if (this.state !== 'execute' && this.state !== 'executed' && this.state !== 'grabbed') {
        const out = T?.pushOut(this.x, this.z, this.h, b);
        if (out) { this.x = out.x; this.z = out.z; }
        // (inside a prop: dropped on it, spawned on it) out its nearest side, left or right
        const o = solid?.(this.x, this.z, this.h);
        if (o) this.x = this.x - o.x0 < o.x1 - this.x ? o.x0 - 7 : o.x1 + 7;
      }
    } else {
      this.x += this.vx * dt;
      this.z += this.vz * dt;
    }
    if (!this.unbounded && !this.dead) this.x = Math.max(b.minX, Math.min(b.maxX, this.x)); // (a boss walking in from off-screen; a corpse the room moved on from stays where it lies)
    this.z = Math.max(b.minZ, Math.min(b.maxZ, this.z));

    if (T) {
      this.floorBlock = T.blockUnder(this.x, this.z, FOOT);
      this.floor = T.groundAt(this.x, this.z, FOOT);
      if (this.h < this.floor && this.h >= this.floor - STEP) this.h = this.floor; // a step up
      // ...and a step down: walking (not jumping, not flung) off a small drop keeps his feet
      else if (wasGrounded && this.vh <= 0 && this.h > this.floor && this.h - this.floor <= STEP) this.h = this.floor;
    }
    if (this.h > this.floor || this.vh > 0) {
      // (a flung enemy falls hard: combat/Juggle.js fallGravity)
      const heavy = this.vh < 0 && this.team !== 'player' && this.state === 'knockdown';
      // (thrown: a long, flat flight into whatever's in his road — combat/Grab.js)
      const thrown = this.thrown && !this.thrown.landed && !this.thrown.chain ? GRAB.float : 1;
      this.vh -= this.stats.gravity * (heavy ? JUGGLE.fallGravity : 1) * thrown * dt;
      this.h += this.vh * dt;
      if (this.h <= this.floor) {
        this.landedFrom = this.peakH !== undefined ? this.peakH - this.floor : 0;
        this.h = this.floor;
        this.vh = 0;
        this.justLanded = true;
        this.landFrame = this.world.frame; // (the view's landing squash)
        this.landedKind = this.airKind; this.airKind = null; // (an enemy's hop is over: entities/Enemy.js)
        this.peakH = undefined;
      } else if (this.peakH === undefined || this.h > this.peakH) this.peakH = this.h;
    }

    if (this.grounded) {
      this.fanUsed = false; // (one shuriken fan per time in the air)
      this.burstUsed = false; this.wallDropped = false; // (Oryn: one Downburst, one Falling Bulwark per time in the air)
      this.airBlinked = false; this.airBlinks = 0; // (one air blink per time in the air; Phase Walk: two)
      if (this.state !== 'plunge') this.plungeBounced = false; // (Skyfall: one bounce per leap; the crater it lands in still counts)
      this.framesSinceGrounded = 0;
      this.jumpedSinceGrounded = false;
      this.airJumpsLeft = this.stats.airJumps ?? 0;
    } else {
      this.framesSinceGrounded++;
    }
  }

  regen() {
    const s = this.stats;
    const dt = 1 / 60;
    if (this.staminaDelay > 0) this.staminaDelay--;
    else if (!this.guarding && this.state !== 'dodge') {
      this.stamina = Math.min(s.maxStamina, this.stamina + s.staminaRegen * dt);
    }
    if (this.alive) this.mana = Math.min(s.maxMana, this.mana + s.manaRegen * dt);
  }
}
