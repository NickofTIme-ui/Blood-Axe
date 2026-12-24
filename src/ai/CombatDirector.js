// CombatDirector.js — Who gets to swing at whom, and when (Nick, 2026-12-18: "a readable,
// tactical beat-'em-up AI ... prevents enemies from clumping into an unreadable stack").
//
// One per World (core/World.js), stepped once at the top of every tick, before anyone moves.
//
//   AGGRO    every man re-weighs his hero every DIRECTOR.retargetMs (staggered by id):
//            distance, plus a penalty for each man already on that hero, minus a little
//            for the one he's on now. Two heroes: the wave splits instead of dogpiling one.
//   TOKENS   at most DIRECTOR.maxAttackers melee men hold an attack token on one hero. Only
//            a holder walks into his slot and swings; the rest hold the ring around him.
//   GAP      two holders on one hero never START a swing closer than DIRECTOR.swingGapMs
//            (swingOk / noteSwing), so a guard turned to one side isn't a free hit from
//            the other.
//   HAND-OFF a token comes back the tick its holder is staggered, guard-broken, grabbed,
//            knocked down, kneeling for a finisher, executed or dead, or stops asking for
//            one (his brain went off on a script, ran away, lost his hero), and goes to
//            the nearest man waiting on that hero (after DIRECTOR.grantGapMs).
//   TURN LOST a man parried or guard-broken by a hero (turnLost, from combat/CombatSystem.js)
//            loses his turn, and the next man may not step in for GUARD.tagInDelayMs (the
//            usual hand-off is DIRECTOR.grantGapMs); a man already holding a turn on that
//            hero doesn't start a swing for GUARD.crowdHoldOffMs: the riposte is the hero's.
//   SLOTS    a holder takes the hero's left or right side (slotSide): the side he's on,
//            unless the other holder has it and the far side is open.
//
// Simulation only: everything it reads is world state, every roll the world's dice, and it
// walks fighters in their spawn (id) order, so both machines of an online game agree. It
// allocates nothing per tick once a hero's book exists.

import { DIRECTOR } from './aiProfiles.js';
import { GUARD } from '../config/guardFeel.js';

// Body states that take a token back (the hand-off list above)
const LOSES_TOKEN = new Set(['stagger', 'guardBreak', 'grabbed', 'knockdown', 'getup', 'kneel', 'executed', 'dead', 'burning']);

export class CombatDirector {
  constructor(world) {
    this.world = world;
    this.books = new Map(); // hero id -> { hero, holders: [fighter], lastSwing, lastFree, load }
    this.heroes = [];       // this tick's living heroes (reused)
    this.maxAttackers = null; // a stage section's own limit (null: DIRECTOR's)
  }

  book(hero) {
    let b = this.books.get(hero.id);
    if (!b) { b = { hero, holders: [], lastSwing: -1e9, lastFree: -1e9, load: 0, lockUntil: -1e9, holdUntil: -1e9 }; this.books.set(hero.id, b); }
    return b;
  }

  limit() {
    if (this.maxAttackers != null) return this.maxAttackers;
    return this.heroes.length > 1 ? DIRECTOR.maxAttackers : DIRECTOR.maxAttackersSolo;
  }

  tick() {
    const w = this.world;
    const frame = w.frame;
    const H = this.heroes;
    H.length = 0;
    for (const f of w.fighters) if (f.team === 'player' && f.alive) H.push(f);
    for (const b of this.books.values()) b.load = 0;
    if (!H.length) { for (const b of this.books.values()) this.clear(b); return; }

    // 1) aggro: who is each man on (and the load on each hero)
    for (const f of w.fighters) {
      const br = f.controller;
      if (f.team !== 'enemy' || !br?.directed) continue;
      if (!f.alive || frame - br.wantAt > 2) { if (br.aggro) br.aggro = null; continue; }
      const due = !br.aggro || !br.aggro.alive || (frame + f.id) % DIRECTOR.retargetT === 0;
      if (due) br.aggro = this.pick(f, br.aggro);
      if (br.aggro) this.book(br.aggro).load++;
    }

    // 2) tokens back from anyone who can't use his
    for (const b of this.books.values()) {
      const hs = b.holders;
      for (let i = hs.length - 1; i >= 0; i--) {
        const f = hs[i];
        const br = f.controller;
        if (!f.alive || f.removeMe || !b.hero.alive || LOSES_TOKEN.has(f.state) || br.aggro !== b.hero
          || frame - br.wantAt > 2 || br.handBack || (br.tokenAt != null && frame - br.tokenAt > DIRECTOR.approachTimeoutT && !br.swungSince && (f.state === 'idle' || f.state === 'walk'))) { // (the approach timeout: never the tick his swing starts)
          this.release(b, i);
        }
      }
    }

    // 3) tokens out: the best man waiting on each hero with room on him
    const max = this.limit();
    for (let k = 0; k < H.length; k++) {
      const hero = H[k];
      const b = this.book(hero);
      if (b.holders.length >= max || frame - b.lastFree < DIRECTOR.grantGapT || frame < b.lockUntil) continue;
      let best = null; let bestScore = Infinity;
      for (const f of w.fighters) {
        const br = f.controller;
        if (f.team !== 'enemy' || !br?.directed || br.aggro !== hero || br.token || !f.alive) continue;
        if (frame - br.wantAt > 1 || br.profile.ranged || br.restT > 0) continue;
        if (f.state !== 'idle' && f.state !== 'walk') continue;
        const score = Math.abs(f.x - hero.x) + Math.abs(f.z - hero.z) * 2 - br.profile.priority - (f.stats.boss ? 400 : 0);
        if (score < bestScore) { best = f; bestScore = score; }
      }
      if (best) this.grant(b, best);
    }
  }

  // The hero this man should be on: nearest, weighed by how many are on each already.
  pick(f, current) {
    let best = null; let bestScore = Infinity;
    const H = this.heroes;
    for (let k = 0; k < H.length; k++) {
      const p = H[k];
      let s = Math.abs(p.x - f.x) + Math.abs(p.z - f.z);
      if (this.world.barriers?.between(f, p.x)) s += DIRECTOR.wallPenalty;
      const b = this.books.get(p.id);
      const load = b ? b.load - (p === current ? 1 : 0) : 0;
      s += Math.max(0, load) * DIRECTOR.loadPenalty;
      if (p === current) s -= DIRECTOR.stickiness;
      if (s < bestScore) { best = p; bestScore = s; }
    }
    return best;
  }

  grant(b, f) {
    const br = f.controller;
    b.holders.push(f);
    br.token = b.hero;
    br.tokenAt = this.world.frame;
    br.swungSince = false;
    br.handBack = false;
    br.slotSide = this.chooseSide(f, b.hero);
    br.onToken?.();
  }

  release(b, i) {
    const f = b.holders[i];
    b.holders.splice(i, 1);
    b.lastFree = this.world.frame;
    const br = f.controller;
    if (br) { br.token = null; br.tokenAt = null; br.handBack = false; br.slotSide = null; br.onTokenLost?.(); }
  }

  clear(b) { for (let i = b.holders.length - 1; i >= 0; i--) this.release(b, i); }

  holds(f) { return !!f.controller?.token; }

  // May he start a swing on his hero this tick? (the swing gap)
  swingOk(f, hero) {
    const b = this.books.get(hero.id);
    return !b || (this.world.frame - b.lastSwing >= DIRECTOR.swingGapT && this.world.frame >= b.holdUntil);
  }

  // A hero turned this man's blow (a parry) or broke his guard: his turn is lost, and the
  // crowd gives the hero room to answer it (see TURN LOST above).
  turnLost(f, hero) {
    if (!hero || f?.team !== 'enemy') return;
    const b = this.book(hero);
    const frame = this.world.frame;
    b.lockUntil = Math.max(b.lockUntil, frame + GUARD.T.tagInDelay);
    b.holdUntil = Math.max(b.holdUntil, frame + GUARD.T.crowdHoldOff);
  }

  noteSwing(f, hero) {
    this.book(hero).lastSwing = this.world.frame;
    if (f.controller) f.controller.swungSince = true;
  }

  // Which side of the hero (-1 left, +1 right) a new holder takes, chosen once when he gets
  // his token (kept till he loses it, so two holders never swap sides back and forth): his
  // own side, unless the other holder already has it and the far side has floor.
  chooseSide(f, hero) {
    const mine = Math.sign(f.x - hero.x) || 1;
    const b = this.books.get(hero.id);
    let other = null;
    if (b) for (const o of b.holders) if (o !== f) { other = o; break; }
    if (!other) return mine;
    const theirs = other.controller?.slotSide ?? (Math.sign(other.x - hero.x) || 1);
    if (theirs !== mine) return mine;
    return this.room(hero, -mine) ? -mine : mine;
  }

  // Floor enough on that side of the hero for a man to stand and swing?
  room(hero, side) {
    const B = this.world.bounds;
    return side < 0 ? hero.x - B.minX > 90 : B.maxX - hero.x > 90;
  }

  // His slot's side this tick: the one he was given, unless the hero has backed up against
  // the edge that side (then the other).
  slotSide(f, hero) {
    const br = f.controller;
    let s = br?.slotSide ?? (Math.sign(f.x - hero.x) || 1);
    if (!this.room(hero, s) && this.room(hero, -s)) s = -s;
    return s;
  }

  // How many men (holders or not) stand on each side of a hero (for flanking to the emptier one)
  sideCount(hero, side) {
    let n = 0;
    for (const f of this.world.fighters) {
      if (f.team !== 'enemy' || !f.alive || f.controller?.aggro !== hero) continue;
      if ((Math.sign(f.x - hero.x) || 1) === side) n++;
    }
    return n;
  }

  holdersOn(hero) { return this.books.get(hero.id)?.holders.length ?? 0; }
}
