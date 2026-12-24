// Vitality.js — HOW A HERO TAKES HITS, WINS HEALTH BACK AND EARNS MAGIC (Nick, 2026-12-24).
// Every number is in config/damageFeel.js.
//
//   WIN IT BACK   part of every blow a hero takes stays on his bar as a dark red chunk
//                 (f.rally). His own clean hits win it back; left alone it drains away.
//   BREAK FREE    held in a stun, BLOCK held + ATTACK pressed: the men round him are thrown
//                 off, at a share of his magic (f.breakGuard: frames he can't be touched).
//   MAGIC         clean hits, kills and parries feed his magic bar.
//   HITS          light blows a short flinch, heavy ones a longer stagger; a string of blows
//                 hurts less each time (heroHitScale / heroHitstun, called by CombatSystem).
//   LAST STAND    once per checkpoint a killing blow leaves him on 1 (lastStand, called by
//                 CombatSystem; reset by stage/Stage.js enterSection / restore).
//
// Sim-side (World events + tick), so both games of an online co-op agree and the tests can
// drive it. The HUD and view/VitalityFX.js only read f.rally, f.health and the events:
//   rallyWon { fighter, amount }   breakaway { fighter, x, z, men }   lastStand { fighter }
//   heroHurt { fighter, damage, share }

import { DAMAGE_FEEL } from '../config/damageFeel.js';

const K = DAMAGE_FEEL;
const isHero = (f) => f?.team === 'player' && !f.dummy;

// ------------------------------------------------------------------ called by CombatSystem

// A blow landing on a hero: the share of it he takes (a string of blows hurts less each time).
// Counts the blow into his string, so call it once per clean hit.
export function heroHitScale(world, def) {
  if (!isHero(def)) return 1;
  const H = K.hits;
  const v = def.vit ?? (def.vit = {});
  const near = v.lastHitAt != null && world.frame - v.lastHitAt <= H.stringWindow;
  v.string = near ? (v.string ?? 0) + 1 : 0;
  v.lastHitAt = world.frame;
  return Math.max(H.stringFloor, 1 - H.stringStep * v.string);
}

// How long a clean, non-knockdown blow stuns a hero, and how far it pushes him.
export function heroHitstun(def, frames, damage) {
  if (!isHero(def)) return { frames, push: 1 };
  const H = K.hits;
  const share = damage / (def.stats.maxHealth || 100);
  if (share < H.lightBelow) return { frames: Math.max(8, Math.round(frames * H.lightStun)), push: 1 };
  if (share >= H.heavyFrom) return { frames: Math.round(frames * H.heavyStun), push: H.heavyPush };
  return { frames, push: 1 };
}

// A blow that would kill a hero: his one last stand this checkpoint? Returns the damage to
// deal (health - 1 when it saves him).
export function lastStand(world, def, damage) {
  if (!K.lastStand.on || !isHero(def) || def.lastStandUsed || def.health <= 1 || def.health - damage > 0) return damage;
  def.lastStandUsed = true;
  def.breakGuard = Math.max(def.breakGuard ?? 0, K.lastStand.iframes);
  world.events.emit('lastStand', { fighter: def });
  return def.health - 1;
}

// A fresh life (respawn, revive, a new checkpoint).
export function resetVitality(p, { lastStand: ls = true } = {}) {
  p.rally = 0;
  p.rallyHold = 0;
  p.vit = {};
  p.vitSeen = p.health;
  if (ls) p.lastStandUsed = false;
}

// ------------------------------------------------------------------ the rules

function addMana(f, share) {
  const M = K.mana;
  if (!M.on || !(f.stats.maxMana > 0) || !f.alive) return;
  const mult = M.hero[f.stats.id] ?? 1;
  f.mana = Math.min(f.stats.maxMana, f.mana + f.stats.maxMana * share * mult);
}

function winBack(world, f, amount) {
  if (!K.rally.on || !(f.rally > 0) || !f.alive || amount <= 0) return;
  const back = Math.min(f.rally, amount, f.stats.maxHealth - f.health);
  if (back <= 0) return;
  f.health += back;
  f.rally -= back;
  f.vitSeen = f.health;
  world.events.emit('rallyWon', { fighter: f, amount: back });
}

export function breakawayCost(f) { return (f.stats.maxMana || 0) * K.breakaway.cost; }

export function canBreakaway(f) {
  const B = K.breakaway;
  return B.on && isHero(f) && f.alive && B.states.includes(f.state) && f.stats.maxMana > 0 && f.mana >= breakawayCost(f);
}

// BREAK FREE: throw off every man round him.
export function breakaway(world, f) {
  const B = K.breakaway;
  f.mana -= breakawayCost(f);
  f.controller.pressAge.attack = Infinity;
  f.breakGuard = Math.max(f.breakGuard ?? 0, B.iframes);
  f.invincible = true;
  f.hitstop = 0;
  f.vx = f.vz = 0;
  f.fsm.change('idle');
  const men = [];
  for (const e of world.fighters) {
    if (e.team === f.team || !e.alive || e.removeMe || e.lurking != null || e.state === 'bossEntrance' || e.state === 'executed' || e.state === 'grabbed') continue;
    if (Math.abs(e.x - f.x) > B.radius || Math.abs(e.z - f.z) > B.depth || e.air > 120) continue;
    const dir = Math.sign(e.x - f.x) || -f.facing;
    e.health = Math.max(1, e.health - B.damage);
    e.lastAttacker = f;
    e.flash = 6;
    if (e.stats.boss || e.stats.machine) {
      e.vx = dir * B.bossPush;
    } else {
      e.faceToward(f.x);
      e.fsm.change('knockdown', { vx: dir * B.push, vh: B.lift });
    }
    men.push(e);
  }
  world.events.emit('breakaway', { fighter: f, x: f.x, z: f.z, men });
}

export function installVitality(world) {
  const ev = world.events;
  ev.on('hit', (e) => {
    const a = e.attacker, d = e.defender;
    if (isHero(a) && d && d.team !== a.team && (e.damage ?? 0) > 0) {
      const R = K.rally, max = a.stats.maxHealth;
      winBack(world, a, Math.min(max * R.perHitCap, e.damage * R.perDamage + max * R.perHitFlat));
      addMana(a, K.mana.perHit);
    }
  });
  ev.on('kill', (e) => {
    const a = e.attacker;
    if (!isHero(a) || e.defender?.team === a.team || e.kind === 'hazard') return;
    winBack(world, a, a.stats.maxHealth * K.rally.perKill);
    addMana(a, K.mana.perKill);
  });
  ev.on('parry', (e) => { if (isHero(e.defender)) addMana(e.defender, K.mana.perParry); });
}

// Each world step (after the fighters have moved and the blows have landed).
export function tickVitality(world) {
  const R = K.rally;
  for (const f of world.fighters) {
    if (!isHero(f)) continue;
    const max = f.stats.maxHealth;
    if (f.vitSeen == null) f.vitSeen = f.health;
    if (!f.alive) { f.rally = 0; f.vitSeen = f.health; continue; }
    // health lost since last step: part of it can be won back
    if (f.health < f.vitSeen) {
      const lost = f.vitSeen - f.health;
      if (R.on) { f.rally = (f.rally ?? 0) + lost * R.share; f.rallyHold = R.hold; }
      ev(world, 'heroHurt', { fighter: f, damage: lost, share: lost / max });
    }
    // the chunk never runs past the end of the bar (a jar, a shrine fills it in)
    f.rally = Math.max(0, Math.min(f.rally ?? 0, max - f.health));
    if (f.rally > 0) {
      if (f.rallyHold > 0) f.rallyHold--;
      else f.rally = Math.max(0, f.rally - max * R.drainPerSec / 60);
    }
    f.vitSeen = f.health;
    // BREAK FREE: block held, attack pressed, while held in a stun
    if (canBreakaway(f) && f.controller.isDown('block') && f.controller.peek('attack', K.breakaway.pressWindow)) breakaway(world, f);
  }
}

function ev(world, name, e) { world.events.emit(name, e); }
