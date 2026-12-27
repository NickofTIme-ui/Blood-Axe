// Skills.js — What the skill tree's behaviours DO in a fight (data/skills.js lists them,
// progression/Progress.js applies the number changes to a hero's stats). Everything here
// reads stats.skills / stats.kit, so a hero without the skill is untouched.
//
//   LEAP SMASH (state 'plunge'): heavy in the air: he hangs a beat with the blade raised,
//     then drives straight down sword-first; landing, everyone close is knocked down and
//     the blade stays buried a moment before he wrenches it out. SKYFALL: wider, launches
//     them, and he bounces up for one more. Then it cools down (kit.plunge.cooldown frames,
//     f.cool.plunge) so it can't be pogoed.
//   BLOODRUSH: a kill gives back stamina and health
//   IRON WALL: a parry hits back and breaks the man's guard
//   BERSERK: no blocking; every blow gives back stamina (the damage is in meleeMult)
//   OATH OF FURY: low on health, blows don't stagger him (CombatSystem's super armor
//     asks furyArmor) and his damage heals him
//   KINGSFIRE / THE KING'S WRATH (state 'kingcast', then 'kingsfire'): the spell button
//     tapped throws the Firebolt as ever; HELD (WRATH.hold frames) he plants Oathkeeper and
//     the fire comes out of the ground (combat/Wrath.js). A sword kill feeds the fire
//     (WRATH.swordMana).

import { WRATH } from './Wrath.js';
import { slamPower, SLAM_FEEL } from '../config/slamFeel.js';

// Low on health with the Oath of Fury: he shrugs blows off.
export function furyArmor(f) {
  const F = f.stats.skills?.fury;
  return !!F && f.alive && f.health < f.stats.maxHealth * F.below;
}

// WHIRLWIND CLEAVE (Executioner's Arc): one full turn of the blade. The first half of the
// active frames it cuts in front of him, the second half behind him (the same swing:
// nobody is hit twice). The view turns him round with it (view/SpriteFighterView.js).
export function spinSide(f, frame) {
  const m = f.move;
  return frame <= m.startup + Math.ceil(m.active / 2) ? 1 : -1;
}

// The states the skills add (merged into FIGHTER_STATES by fighterStates.js).
export function skillStates({ tryActions, stopMoving, friction, movePhase, faceInput, aimTurn, inWindow } = {}) {
  return {
    // The spell button with KINGSFIRE: a tap is the Firebolt (paid for when it's known to
    // be a tap), a hold with the mana for it turns into the road of fire.
    kingcast: {
      enter(f) {
        stopMoving?.(f);
        faceInput?.(f);
        f.kingHeld = true;
        f.kingBolt = false;
      },
      update(f, frame) {
        const sp = f.stats.spell;
        const K = kingsfireOf(f);
        if (frame < sp.startup) aimTurn?.(f);
        if (!f.controller.isDown('magic')) f.kingHeld = false;
        if (frame === WRATH.hold) {
          if (f.kingHeld && K && f.mana >= K.cost) return f.fsm.change('kingsfire');
          f.mana = Math.max(0, f.mana - sp.cost);
          f.kingBolt = true;
        }
        if (frame === sp.startup && f.kingBolt) f.world.spawnSpell(f, sp);
        for (const win of sp.cancels ?? []) {
          if (inWindow(win, frame) && tryActions(f, win.into)) return;
        }
        if (frame >= sp.startup + sp.recovery) f.fsm.change('idle');
      },
    },
    // Oathkeeper into the floor, and the fire answers. With the King's Wrath he roars first
    // (nothing can touch him while he does), the ring bursts out of him, then the road
    // runs both ways.
    kingsfire: {
      enter(f) {
        const K = kingsfireOf(f);
        const wrath = !!f.stats.skills.wrathChain;
        f.mana = Math.max(0, f.mana - K.cost);
        f.vx = 0; f.vz = 0;
        f.wrathOn = wrath;
        f.world.events.emit('wrathStart', { fighter: f, wrath });
      },
      update(f, frame) {
        const K = kingsfireOf(f);
        f.vx = 0; f.vz = 0;
        f.invincible = f.wrathOn && frame <= K.startup + 4;
        if (frame === K.startup) {
          const W = f.world.wraths;
          if (f.wrathOn) {
            W.nova(f, K);
            W.road(f, K, 1, true);
            W.road(f, K, -1, true);
          } else W.road(f, K, f.facing, false);
          f.world.events.emit('wrathRelease', { fighter: f, wrath: f.wrathOn, x: f.x, z: f.z });
        }
        if (frame > K.startup + 12 && tryActions(f, ['dodge'])) return;
        if (frame >= K.startup + K.recovery) f.fsm.change('idle');
      },
      exit(f) { f.invincible = false; f.wrathOn = false; },
    },
    spin: {
      enter(f) {
        stopMoving?.(f);
        f.startMove(f.stats.moves.spin);
        f.world.events.emit('attackStart', { fighter: f, state: 'spin', move: f.move });
      },
      update(f, frame) {
        const m = f.move;
        const phase = movePhase(m, frame);
        friction?.(f, 0.7);
        if (phase === 'active') {
          const side = spinSide(f, frame);
          const hb = m.hitbox;
          // (behind him: the same reach, mirrored)
          f.attackInfo.hitbox = side > 0 ? hb : { ...hb, x: -hb.x - hb.w };
          f.activeAttack = f.attackInfo;
        } else f.activeAttack = null;
        if (frame === m.startup + 1) f.world.events.emit('swing', { fighter: f, move: m });
        if (phase === 'recovery' && frame > m.startup + m.active + 6 && tryActions?.(f, ['dodge', 'attack', 'jump'])) return;
        if (frame >= m.startup + m.active + m.recovery) f.fsm.change('idle');
      },
      exit(f) { f.activeAttack = null; },
    },
    plunge: {
      enter(f) {
        const K = f.stats.kit.plunge;
        f.vx = 0; f.vz = 0;
        f.vh = 0; // (the hang: update() drives him down after K.hang frames)
        f.move = null;
        f.activeAttack = null;
        f.plungeTop = f.h; // (the top of the leap: the drop from here sets how hard it lands)
        f.world.events.emit('plungeStart', { fighter: f });
      },
      update(f, frame) {
        const K = f.stats.kit.plunge;
        f.vx = 0; f.vz = 0;
        if (f.h > (f.plungeTop ?? -Infinity)) f.plungeTop = f.h;
        if (f.landedAt) {
          // the blade buried in the crater, then wrenched out
          if (frame - f.landedAt === PLUNGE_LAND - 8) f.world.events.emit('plungeWrench', { fighter: f });
          if (frame - f.landedAt >= PLUNGE_LAND) { f.landedAt = 0; f.fsm.change('idle'); }
          return;
        }
        // the hang at the top: blade raised overhead, the fall held a beat
        if (frame <= (K.hang ?? 0) && !f.grounded) { f.vh = Math.max(0, f.vh * 0.5); return; }
        if (!f.grounded) { f.vh = Math.min(f.vh, -K.speed); return; }
        smash(f, K);
        f.cool.plunge = K.cooldown ?? 0; // (Skyfall's own bounce may still smash once more: plungeReady)
        if (K.bounce && !f.plungeBounced) {
          // SKYFALL: back up off the crater, ready to come down again
          f.plungeBounced = true;
          f.vh = K.bounce;
          f.h = f.floor + 0.01;
          f.jumpHeld = false;
          f.airAttackUsed = false;
          return f.fsm.change('jump');
        }
        f.landedAt = frame;
      },
      exit(f) { f.landedAt = 0; f.plungeTop = null; },
    },
  };
}

// The fire he holds: Kingsfire's, or the King's Wrath's once he has it (null: neither).
export function kingsfireOf(f) {
  const S = f.stats.skills;
  if (!S?.kingsfire) return null;
  return S.wrathChain ? WRATH.wrath : WRATH.kingsfire;
}

// How long the blade stays buried after the landing (the view keys its poses to this).
export const PLUNGE_LAND = 22;

// Can heavy in the air start a Leap Smash now? Not while it cools down, except off
// Skyfall's own bounce: that second smash is what the skill promises.
export function plungeReady(f) {
  return !(f.cool.plunge > 0) || f.plungeBounced;
}

// The crater: everyone within the radius on his level is hit and floored.
function smash(f, K) {
  const w = f.world;
  // THE DROP (config/slamFeel.js): the further he fell, the harder it lands
  const power = slamPower((f.plungeTop ?? f.h) - f.h);
  const radius = K.radius * (1 + (power - 1) * SLAM_FEEL.radiusGrow);
  const big = power >= SLAM_FEEL.big;
  const move = {
    cut: 'blunt', fx: 'quake', damage: K.damage * power, hitstun: 30, hitstop: big ? 10 : 7, shake: big ? 12 : 8,
    knockback: { x: 220, y: K.launch || 260 }, knockdown: true, guardDamage: 80, breaksGuard: true,
    static: K.static, // (Oryn's Meteor Drop marks them for his lightning)
  };
  for (const e of w.fighters) {
    if (e.team === f.team || !e.alive || e.invincible) continue;
    const dx = e.x - f.x;
    if (Math.abs(dx) > radius || Math.abs(e.z - f.z) > K.depth || Math.abs(e.h - f.h) > 60) continue;
    w.combat.resolve(f, e, move, { kind: 'magic', fromX: f.x, dir: Math.sign(dx) || f.facing, contact: { x: e.x, h: e.h + 40 } });
  }
  w.events.emit('leapSmash', { fighter: f, x: f.x, z: f.z, h: f.h, radius, launch: !!K.launch, power });
}

// The skills that answer to events. Once per world.
export function installSkills(world) {
  const ev = world.events;
  ev.on('kill', (e) => {
    // KINGSFIRE: a sword kill feeds the fire
    const k = e.attacker;
    if (k?.stats?.skills?.swordMana && k.alive && e.kind === 'melee' && e.defender?.team !== k.team) {
      k.mana = Math.min(k.stats.maxMana, k.mana + k.stats.skills.swordMana);
    }
  });
  ev.on('kill', (e) => {
    const a = e.attacker;
    const B = a?.stats?.skills?.bloodrush;
    if (!B || !a.alive || e.defender?.team === a.team) return;
    a.stamina = Math.min(a.stats.maxStamina, a.stamina + B.stamina);
    a.health = Math.min(a.stats.maxHealth, a.health + B.health);
    ev.emit('skillProc', { fighter: a, skill: 'bloodrush' });
  });
  ev.on('hit', (e) => {
    const a = e.attacker;
    const S = a?.stats?.skills;
    if (!S || !a.alive || e.defender?.team === a.team || !(e.damage > 0)) return;
    if (S.berserk) a.stamina = Math.min(a.stats.maxStamina, a.stamina + 6);
    if (furyArmor(a)) {
      a.health = Math.min(a.stats.maxHealth, a.health + e.damage * S.fury.leech);
      ev.emit('skillProc', { fighter: a, skill: 'fury' });
    }
  });
  ev.on('parry', (e) => {
    const me = e.defender;
    const W = me?.stats?.skills?.ironWall;
    const them = e.attacker;
    if (!W || !them?.alive || e.kind !== 'melee') return;
    const move = {
      cut: 'slash', damage: W.damage, hitstun: 34, hitstop: 8, shake: 5,
      knockback: { x: 180, y: 0 }, guardDamage: 999, breaksGuard: true, unblockable: true,
      // a parry never kills or maims (Nick, 2026-12-06: "I blocked a guy's attack and he blew
      // up ... blocks shouldn't kill anyone"): the hit back leaves him standing, for you to finish
      nonLethal: true,
    };
    // (after the parry has finished with him: he's staggered, then the riposte lands)
    world.combat.resolve(me, them, move, { kind: 'magic', fromX: me.x, dir: Math.sign(them.x - me.x) || me.facing, contact: { x: them.x, h: them.h + 50 } });
    ev.emit('skillProc', { fighter: me, skill: 'ironWall' });
  });
}
