// ShopGear.js — HOW THE TRAVELLING SHOP'S PIECES WORK IN A FIGHT (data/shop.js says what
// each one is and costs; view/GearView.js shows them on the hero).
//
// A hero's stats carry what he has on: `stats.gear` (progression/Progress.js gearFor), e.g.
// { pauldron: true, ward: true }. Charges live on the fighter (`f.gear`), reset for a new
// level when he's made. The potions are the party's: used up through `world.shop`
// (scenes/ArenaScene.js hands it the Progress; without one, an online game, none are carried).
//
// Three hooks, all sim-side so both machines of a co-op game would agree:
//   soakBlow(world, def, attacker, dir)    a clean enemy blow about to land on a hero: true
//                                          when a piece took it instead (CombatSystem.resolve,
//                                          Stage.hurt)
//   cheatDeath(world, def, damage)         the blow would kill him: the Bell or a Phoenix
//                                          Feather saves him. Returns the damage to take.
//   updateGear(world)                      once a tick: the belt (LT / Q), the Tempest Crown's
//                                          storm ring, the raven's dives
// and listeners (installShopGear) for executions (the Pauldron refills, the Crown's heal and
// panic) and checkpoints (the Ward and the Crown of storms come back).

import { GEAR } from '../data/shop.js';
import { isExecution } from './Executions.js';

const hasGear = (f, id) => !!f?.stats?.gear?.[id];
const isHero = (f) => f?.team === 'player';

// The fighter's charges, made the first time they're asked for
export function gearOf(f) {
  if (!f.gear) f.gear = { pauldron: true, tempest: true, ward: true, bell: true, ironhide: 0, ironhideHits: 0, pulse: 0, raven: { next: 0, target: null } };
  return f.gear;
}

// Throw a man back off the hero (a boss or an armoured giant only rocks on his heels)
function throwBack(world, man, dir, frames, blast = null) {
  if (!man?.alive || man.team === 'player') return;
  if (man.stats.boss || man.stats.machine || man.superArmor) { man.hitstop = Math.max(man.hitstop ?? 0, 10); return; }
  if (blast) { man.fsm.change('knockdown', { vx: dir * blast.vx, vh: blast.vh }); return; }
  man.fsm.change('stagger', { frames, recoil: { kind: 'parry', dir, at: world.frame } });
  man.vx = dir * 260;
}

// A clean enemy blow is about to land on hero `def` (dir: the way it pushes him). True when a
// piece took it: no damage, no flinch, and whatever took it shows (the 'gearSoak' event).
export function soakBlow(world, def, attacker, dir = 0) {
  if (!isHero(def) || !def.stats?.gear && !(def.gear?.ironhide > world.frame)) return false;
  const g = gearOf(def);
  const back = attacker ? (Math.sign(attacker.x - def.x) || -dir || 1) : 0;
  let by = null;
  // the Ironhide Draught first: it's running out anyway
  if (g.ironhide > world.frame && g.ironhideHits > 0) {
    by = 'ironhide';
    if (--g.ironhideHits <= 0) g.ironhide = 0;
    throwBack(world, attacker, back, GEAR.pauldron.stagger);
  } else if (hasGear(def, 'pauldron') && g.pauldron) {
    by = 'pauldron'; g.pauldron = false;
    throwBack(world, attacker, back, GEAR.pauldron.stagger);
  } else if (hasGear(def, 'tempest') && g.tempest) {
    by = 'tempest'; g.tempest = false;
    throwBack(world, attacker, back, 0, GEAR.tempest.blast);
  } else if (hasGear(def, 'ward') && g.ward) {
    by = 'ward'; g.ward = false;
  }
  if (!by) return false;
  def.flash = 4;
  def.breakGuard = Math.max(def.breakGuard ?? 0, 24); // (a breath before the next one can land)
  world.events.emit('gearSoak', { fighter: def, attacker, by, dir: back });
  return true;
}

// The blow would kill him. The Bell of the Second Oath (once a level) or a Phoenix Feather
// (used up) saves him. Returns the damage he should take.
export function cheatDeath(world, def, damage) {
  if (!isHero(def) || def.health - damage > 0 || def.immortal) return damage;
  const g = gearOf(def);
  const hit = def.stats.maxHealth / 3;
  if (hasGear(def, 'bell') && g.bell) {
    g.bell = false;
    // every foe on screen stands frozen while the bell rings
    for (const e of world.fighters) if (e.team === 'enemy' && e.alive && Math.abs(e.x - def.x) < 700) e.hitstop = Math.max(e.hitstop ?? 0, GEAR.bell.freeze);
    def.breakGuard = Math.max(def.breakGuard ?? 0, GEAR.bell.freeze);
    def.health = Math.max(def.health, hit + 0.01); // (back up on one hit)
    world.events.emit('gearSave', { fighter: def, by: 'bell' });
    return 0;
  }
  if (world.shop?.usePotion?.('phoenix')) { // (on the belt: it burns up by itself)
    def.breakGuard = Math.max(def.breakGuard ?? 0, GEAR.phoenix.iframes);
    def.stamina = def.stats.maxStamina;
    def.mana = def.stats.maxMana;
    world.events.emit('gearSave', { fighter: def, by: 'phoenix' });
    // the blast: everyone near is set alight (a boss is only scorched)
    world.stage?.phoenixBlast?.(def, GEAR.phoenix);
    def.health = def.stats.maxHealth; // (he rises on full health)
    return 0;
  }
  return damage;
}

// THE BELT (data/shop.js): the potions carried, one to a slot. LT / Q uses the one picked,
// the right stick / TAB picks the next. `world.shop.belt()` lists them (the party's: one belt).
const BUSY = new Set(['executed', 'execute', 'grabbed', 'dead', 'knockdown', 'getup', 'burning', 'kneel']);
export function useBelt(world, f) {
  const belt = world.shop?.belt?.() ?? [];
  const c = f.controller;
  if (c.consume?.('itemNext') && belt.length) {
    f.beltSel = ((f.beltSel ?? 0) + 1) % belt.length;
    world.events.emit('beltPick', { fighter: f, at: f.beltSel, id: belt[f.beltSel] });
  }
  if (f.beltSel >= belt.length) f.beltSel = 0;
  if (!c.consume?.('item')) return;
  const at = f.beltSel ?? 0;
  const id = belt[at];
  // (the Phoenix Feather can't be drunk: it waits for the death it cheats)
  if (!id || id === 'phoenix' || !f.alive || BUSY.has(f.state) || f.entering || f.cinematic || !useItem(world, f, id, true)) {
    world.events.emit('beltNo', { fighter: f, id });
    return;
  }
  world.shop.usePotion(id, at);
}

// What a belt potion does (dry: only whether it can be used now)
export function useItem(world, f, id, go = true) {
  const g = gearOf(f);
  if (id === 'tonic') {
    if (f.health >= f.stats.maxHealth - 0.5) return false; // (nothing to give back)
    if (go) f.health = Math.min(f.stats.maxHealth, f.health + f.stats.maxHealth * GEAR.tonic.share);
  } else if (id === 'ironhide') {
    if (g.ironhide > world.frame) return false;
    if (go) { g.ironhide = world.frame + GEAR.ironhide.frames; g.ironhideHits = GEAR.ironhide.hits; }
  } else if (id === 'hellfire') {
    if (go) world.stage?.hellfire?.(f, GEAR.hellfire);
  } else if (id === 'blackpowder') {
    if (go) {
      const B = GEAR.blackpowder;
      for (const m of world.fighters) {
        if (m.team !== 'enemy' || !m.alive || m.entering || Math.abs(m.x - f.x) > B.reach) continue;
        if (m.stats.boss || m.stats.machine) { m.hitstop = Math.max(m.hitstop ?? 0, B.bossStun); continue; }
        m.fsm.change('stagger', { frames: B.stun, recoil: { kind: 'parry', dir: Math.sign(m.x - f.x) || 1, at: world.frame } });
      }
    }
  } else return false;
  if (go) world.events.emit('gearDrink', { fighter: f, by: id });
  return true;
}

export function installShopGear(world) {
  const ev = world.events;
  // an execution: the Pauldron is forged whole again; under the Crown it heals a whole hit
  // and the weaker men who saw it panic
  ev.on('kill', (e) => {
    const f = e.attacker;
    if (!isExecution(e) || !isHero(f) || !f.alive) return;
    const g = gearOf(f);
    if (hasGear(f, 'pauldron') && !g.pauldron) { g.pauldron = true; ev.emit('gearRecharge', { fighter: f, by: 'pauldron' }); }
    if (hasGear(f, 'crown')) {
      const C = GEAR.crown;
      // (the 20% every execution gives is already in: top it up to a whole hit)
      f.health = Math.min(f.stats.maxHealth, f.health + f.stats.maxHealth * Math.max(0, C.share - 0.2));
      let n = 0;
      for (const m of world.fighters) {
        if (m.team !== 'enemy' || !m.alive || m.stats.boss || m.stats.maxHealth > C.panicBelow || !m.controller) continue;
        if (Math.abs(m.x - f.x) > C.panicR) continue;
        m.controller.terrorUntil = world.frame + C.panicFrames;
        n++;
      }
      ev.emit('gearCrown', { fighter: f, panicked: n });
    }
  });
  // a checkpoint (a new section, or rising at one): the Ward and the Tempest come back
  ev.on('sectionStart', () => {
    for (const f of world.fighters) {
      if (!isHero(f) || !f.stats?.gear) continue;
      const g = gearOf(f);
      for (const id of ['ward', 'tempest']) if (hasGear(f, id) && !g[id]) { g[id] = true; ev.emit('gearRecharge', { fighter: f, by: id }); }
    }
  });
  // Vexa's perfect roll under the Widow's Hood: the man who swung at her is left reeling
  ev.on('shadowWindow', ({ fighter, attacker }) => {
    if (!hasGear(fighter, 'widow') || !attacker?.alive) return;
    throwBack(world, attacker, Math.sign(attacker.x - fighter.x) || 1, GEAR.widow.stagger);
    ev.emit('gearSoak', { fighter, attacker, by: 'widow' });
  });
}

// Once a tick
export function updateGear(world) {
  for (const f of world.fighters) {
    if (isHero(f) && world.shop) useBelt(world, f);
    if (!isHero(f) || !f.alive || !f.stats?.gear) continue;
    const g = gearOf(f);
    // THE TEMPEST CROWN: a storm ring every few seconds throws back whoever crowds him
    if (hasGear(f, 'tempest') && ++g.pulse >= GEAR.tempest.pulseEvery) {
      const T = GEAR.tempest;
      const near = world.fighters.filter((m) => m.team === 'enemy' && m.alive && !m.entering && Math.abs(m.x - f.x) <= T.pulseR && Math.abs(m.z - f.z) <= T.pulseD);
      if (near.length) {
        g.pulse = 0;
        for (const m of near) throwBack(world, m, Math.sign(m.x - f.x) || 1, 50);
        world.events.emit('gearPulse', { fighter: f, n: near.length });
      } else g.pulse = T.pulseEvery; // (ready: goes off the moment someone comes close)
    }
    // THE RAVEN: dives at an archer in range now and then
    if (hasGear(f, 'raven') && world.frame >= g.raven.next) {
      const R = GEAR.raven;
      const archer = world.fighters.find((m) => m.team === 'enemy' && m.alive && !m.entering && (m.stats.bowman || m.stats.shooter) && Math.abs(m.x - f.x) <= R.diveR);
      if (archer) {
        g.raven.next = world.frame + R.diveEvery;
        archer.fsm.change('stagger', { frames: R.stun, recoil: { kind: 'parry', dir: Math.sign(archer.x - f.x) || 1, at: world.frame } });
        world.events.emit('ravenDive', { fighter: f, target: archer });
      } else g.raven.next = world.frame + 30;
    }
  }
}
