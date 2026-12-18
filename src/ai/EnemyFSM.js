// EnemyFSM.js — The fighting half of an enemy's brain, as explicit states (Nick, 2026-12-18).
//
// entities/Enemy.js EnemyBrain.sample() handles the special cases first (walking on from
// off-screen, waiting at a post, practice dummies, a routed or maimed man running, a hound's
// hunting, a Mage's wall, ledges) and then hands the fight to fight() below.
//
// The brain's state (brain.mode) is one of AI below. The BODY states (hitstun, stagger,
// knockdown, grabbed, kneel...) belong to the fighter's own state machine, shared with the
// heroes (entities/fighterStates.js): the brain only READS them, so it can never lock an
// animation; the moment the body is free again the brain carries on from REPOSITION.
//
//   SPAWN          walking on from off-screen (Enemy.js, before fight() is reached)
//   IDLE           no hero to fight
//   REPOSITION     no token: holds the ring round his hero at mid-range, strafing in depth,
//                  now and then a feint (half a step in and back)
//   FLANK          no token: circling round to the hero's emptier side
//   APPROACH_SLOT  holds a token: walks into his slot (left or right of the hero, on his
//                  depth line), plants his feet (settleMs), then swings when the swing gap allows
//   WINDUP         his swing's startup frames: the parry window (read from the move)
//   ATTACK         its active frames
//   RECOVER        its recovery frames, then recoverMs standing open: the punish window
//   STAGGERED      hitstun, parried (stagger), guard broken
//   GRABBED        held or thrown by a hero
//   KNOCKED_DOWN   knocked down or getting up
//   EXECUTABLE     kneeling for a finisher, or being executed
//
// Every timer counts ticks (60 a second, fixed: core/World.js), tuned in ms in ai/aiProfiles.js.

import { movePhase } from '../combat/MoveRunner.js';
import { ticks } from './aiProfiles.js';

export const AI = {
  SPAWN: 'SPAWN', IDLE: 'IDLE', REPOSITION: 'REPOSITION', FLANK: 'FLANK', APPROACH_SLOT: 'APPROACH_SLOT',
  WINDUP: 'WINDUP', ATTACK: 'ATTACK', RECOVER: 'RECOVER',
  STAGGERED: 'STAGGERED', GRABBED: 'GRABBED', KNOCKED_DOWN: 'KNOCKED_DOWN', EXECUTABLE: 'EXECUTABLE',
};

// body state -> brain state (anything not here and not an attack: the brain decides)
const BODY = {
  hitstun: AI.STAGGERED, stagger: AI.STAGGERED, guardBreak: AI.STAGGERED,
  grabbed: AI.GRABBED,
  knockdown: AI.KNOCKED_DOWN, getup: AI.KNOCKED_DOWN,
  kneel: AI.EXECUTABLE, executed: AI.EXECUTABLE,
};

export const ATTACK_STATES = new Set(['light1', 'light2', 'light3', 'light4', 'heavy', 'kick', 'viper', 'sweep', 'bolt', 'force', 'jab', 'twirlEnd', 'thunder', 'shoulder']);
const HERO_LIGHTS = new Set(['light1', 'light2', 'light3', 'light4']);
const COMBO_STATES = new Set(['light1', 'light2']);
const SWING_STATES = new Set(['light1', 'light2', 'light3', 'light4', 'heavy', 'kick', 'special1', 'special2', 'special3', 'charge', 'thrust', 'shoulder']);

const REST_T = ticks(700);   // after handing his token back: this long before he can have one again
const FEINT_T = ticks(380);  // a feint's half step in and back

// The brain's mode from the body, if the body has him. True: nothing for the brain to do.
export function bodyMode(brain) {
  const f = brain.fighter;
  const m = BODY[f.state];
  if (m) { brain.mode = m; brain.settle = 0; brain.inSwing = false; brain.recoverT = 0; brain.comboLeft = 0; return true; }
  if (SWING_STATES.has(f.state) && f.move) {
    const ph = movePhase(f.move, f.fsm.frame);
    brain.mode = ph === 'startup' ? AI.WINDUP : ph === 'active' ? AI.ATTACK : AI.RECOVER;
    brain.inSwing = true;
    return false; // (the combo carries on in fight())
  }
  return false;
}

// Watch the hero's hands: count light swings he starts within reach of this man (spam).
function watchSpam(brain, target, adx) {
  const P = brain.profile;
  const ec = target.fsm?.enterCount;
  if (ec == null || ec === brain.spamSeen) return;
  brain.spamSeen = ec;
  if (!HERO_LIGHTS.has(target.state) || adx > brain.ai.threatRange + 40) return;
  const S = brain.spam;
  S[brain.spamI] = brain.world.frame;
  brain.spamI = (brain.spamI + 1) % S.length;
  let n = 0;
  for (let i = 0; i < S.length; i++) if (brain.world.frame - S[i] <= P.guard.spamWindowT) n++;
  brain.spamming = n >= P.guard.spamHits;
}

// One tick of the fight, from the brain (after every special case has passed).
export function fight(brain, target) {
  const f = brain.fighter;
  const world = brain.world;
  const D = world.director;
  const ai = brain.ai;
  const P = brain.profile;
  const dx = target.x - f.x;
  const dz = target.z - f.z;
  const adx = Math.abs(dx);
  brain.wantAt = world.frame;
  brain.facingHint = Math.sign(dx) || f.facing;
  if (brain.cooldown > 0) brain.cooldown--;
  if (brain.restT > 0) brain.restT--;
  watchSpam(brain, target, adx);
  if (brain.holdR == null) {
    const [lo, hi] = P.holdRange;
    brain.holdR = Math.max(lo + (hi - lo) * brain.roll(19), ai.attackRange + 70);
  }

  if (bodyMode(brain)) return;

  // 1) holding a guard up, once he's decided to
  if (brain.blockTimer > 0) {
    brain.blockTimer--;
    brain.held.block = true;
    return;
  }

  const canAct = f.state === 'idle' || f.state === 'walk';

  // a swing just ended: the punish window, then (maybe) he hands his token on
  if (canAct && brain.inSwing) {
    brain.inSwing = false;
    brain.recoverT = P.recoverT;
    brain.swingsLeft--;
    if (brain.swingsLeft <= 0 && brain.token && !f.stats.boss) { brain.handBack = true; brain.restT = REST_T; }
  }

  // 2) the hero starting a swing at him: a guard, sometimes (more when he's spamming lights)
  const swinging = ATTACK_STATES.has(target.state) && target.move && target.fsm.frame <= target.move.startup;
  if (swinging && target.fsm.enterCount !== brain.lastThreatSeen && adx < ai.threatRange && Math.abs(dz) < 30) {
    brain.lastThreatSeen = target.fsm.enterCount;
    const canGuard = !f.maimed?.armB && !f.maimed?.armF;
    const scale = f.stats.boss ? Math.max(1, P.guard.baseScale) : brain.spamming ? P.guard.spamScale : P.guard.baseScale;
    const chance = Math.min(0.9, ai.blockChance * scale);
    if (canAct && canGuard && brain.roll(1) < chance) {
      brain.blockTimer = brain.randInt(ai.blockHold, 2);
      brain.held.block = true;
      brain.recoverT = 0;
      return;
    }
  }

  // 3) carrying on a combo he decided on
  if (COMBO_STATES.has(f.state) && brain.comboLeft > 0) {
    const chain = f.move.chains?.[0];
    if (chain && f.fsm.frame >= chain.from - 2) {
      brain.registerPress('attack');
      brain.comboLeft--;
    }
    return;
  }
  if (!canAct) return;

  // 4) the punish window: he stands, open
  if (brain.recoverT > 0) {
    brain.recoverT--;
    brain.mode = AI.RECOVER;
    return;
  }

  // 5) a man who keeps his distance (the Houndmaster): backs off from a hero who closes in
  if (P.retreatInside) {
    if (brain.retreatCool > 0) brain.retreatCool--;
    if (brain.retreatT > 0) {
      brain.retreatT--;
      if (brain.retreatT === 0) brain.retreatCool = P.retreatCoolT;
      const away = -(Math.sign(dx) || f.facing);
      const B = world.bounds;
      const cornered = away < 0 ? f.x < B.minX + 60 : f.x > B.maxX - 60;
      if (!cornered) {
        brain.mode = AI.REPOSITION;
        steer(brain, f.x + away * 80, target.z + (f.z < target.z ? -30 : 30), 0.85);
        brain.terrainSteer(target);
        return;
      }
      brain.retreatT = 0; brain.retreatCool = P.retreatCoolT;
    } else if (brain.retreatCool <= 0 && adx < P.retreatInside * (f.stats.size ?? 1) && Math.abs(dz) < 60) {
      brain.retreatT = P.retreatT;
      return;
    }
  }

  // 6) his hero up on a ledge (or down off one): straight for him, terrainSteer hops him
  const T = world.terrain;
  if (T && Math.abs((target.floor ?? 0) - (f.floor ?? 0)) > 40) {
    if (adx > 8) brain.moveX = Math.sign(dx);
    if (Math.abs(dz) > ai.alignZ * 0.5) brain.moveZ = Math.sign(dz);
    brain.terrainSteer(target);
    return;
  }

  if (P.ranged) selfDefense(brain, target);
  else if (brain.token === target) approachSlot(brain, target);
  else if (brain.token) brain.handBack = true; // (his token is on another hero: give it back)
  else reposition(brain, target);
  brain.terrainSteer(target);
}

// Holding a token: into his slot, feet planted, swing.
function approachSlot(brain, target) {
  const f = brain.fighter;
  const D = brain.world.director;
  const ai = brain.ai;
  const P = brain.profile;
  brain.mode = AI.APPROACH_SLOT;
  const dx = target.x - f.x;
  const dz = target.z - f.z;
  const adx = Math.abs(dx);

  // specials from range (hooks, charges, lunges), rolled every so often, only with a token
  if (ai.specials && --brain.specialTimer <= 0) {
    brain.specialTimer = ai.specialEvery ?? 30;
    if (target.alive && !target.invincible && Math.abs(dz) <= ai.alignZ * 1.6 && D.swingOk(f, target)) {
      for (let i = 0; i < ai.specials.length; i++) {
        const sp = ai.specials[i];
        if (adx < sp.min || adx > sp.max || !brain.canUse(sp.press)) continue;
        if (brain.roll(3 + i) < sp.chance) {
          brain.registerPress(sp.press);
          brain.comboLeft = 0;
          brain.cooldown = brain.randInt(ai.attackCooldown, 8);
          D.noteSwing(f, target);
          return;
        }
      }
    }
  }

  const side = D.slotSide(f, target);
  let slotX = target.x + side * ai.attackRange * P.slotX;
  let slotZ = target.z;
  // a second holder on the same side (the far side had no floor): the later of the two
  // stands a little off the hero's line (still on it, within alignZ) and a step further out
  if (D.holdersOn(target) > 1) {
    for (const o of D.books.get(target.id).holders) {
      if (o !== f && f.id > o.id && D.slotSide(o, target) === side) {
        slotZ += (f.z >= o.z ? 1 : -1) * Math.min(P.slotDepth, ai.alignZ * 0.8);
        slotX += side * 14;
        break;
      }
    }
  }
  const B = brain.world.bounds;
  slotX = Math.max(B.minX + 10, Math.min(B.maxX - 10, slotX));

  const inRange = adx <= ai.attackRange && adx >= ai.minRange && Math.sign(f.x - target.x) === side;
  const aligned = Math.abs(dz) <= ai.alignZ;
  if (inRange && aligned) {
    brain.settle++;
    if (brain.settle >= P.settleT && brain.cooldown <= 0 && target.alive && !target.invincible && D.swingOk(f, target)) {
      const heavy = brain.roll(9) < Math.min(0.95, ai.heavyChance * P.heavyScale) && brain.canUse('heavy');
      if (heavy) { brain.registerPress('heavy'); brain.comboLeft = 0; }
      else {
        brain.registerPress('attack');
        brain.comboLeft = brain.roll(10) < ai.comboChance ? (ai.comboLength ?? 1) : 0;
      }
      brain.cooldown = brain.randInt(ai.attackCooldown, 11);
      D.noteSwing(f, target);
      brain.settle = 0;
    }
    return; // feet planted
  }
  brain.settle = 0;
  if (adx < ai.minRange && Math.sign(f.x - target.x) === side) { brain.moveX = side; return; } // (a step back off him)
  routeTo(brain, target, slotX, slotZ, 1, side);
}

// A bowman or crossbowman his script handed back to the fight (a hero on him, nowhere left to
// back off to): one kick or stock-blow, no token, but still minding the swing gap.
function selfDefense(brain, target) {
  const f = brain.fighter;
  const D = brain.world.director;
  const ai = brain.ai;
  brain.mode = AI.APPROACH_SLOT;
  const dx = target.x - f.x; const dz = target.z - f.z; const adx = Math.abs(dx);
  if (adx <= ai.attackRange && adx >= ai.minRange && Math.abs(dz) <= ai.alignZ) {
    if (brain.cooldown <= 0 && target.alive && !target.invincible && D.swingOk(f, target)) {
      brain.registerPress('attack');
      brain.comboLeft = 0;
      brain.cooldown = brain.randInt(ai.attackCooldown, 11);
      D.noteSwing(f, target);
    }
    return;
  }
  if (adx < ai.minRange) { brain.moveX = -(Math.sign(dx) || 1); return; }
  steer(brain, target.x - (Math.sign(dx) || 1) * ai.attackRange * 0.8, target.z, 0.7);
}

// No token: hold the ring round the hero, strafing; flank to his emptier side.
function reposition(brain, target) {
  const f = brain.fighter;
  const world = brain.world;
  const D = world.director;
  const P = brain.profile;
  const B = world.bounds;
  const mySide = Math.sign(f.x - target.x) || 1;

  // a new strafe step: drift up or down the lane, maybe a feint, maybe round to his other side
  if (--brain.strafeT <= 0) {
    brain.strafeT = P.strafeT + Math.floor(brain.roll(20) * P.strafeT * 0.6);
    const r = brain.roll(21);
    brain.strafeDir = r < 0.4 ? -1 : r < 0.8 ? 1 : 0;
    if (brain.roll(22) < P.feintChance) brain.feintT = FEINT_T;
    brain.flankSide = null;
    if (brain.roll(23) < P.flankChance) {
      const other = -mySide;
      const room = other < 0 ? target.x - B.minX > 200 : B.maxX - target.x > 200;
      if (room && D.sideCount(target, other) + 1 < D.sideCount(target, mySide)) brain.flankSide = other;
    }
  }
  const side = brain.flankSide ?? mySide;
  brain.mode = side !== mySide ? AI.FLANK : AI.REPOSITION;
  if (side === mySide && brain.flankSide != null) brain.flankSide = null; // (got round)

  // his place on the ring: the k-th man waiting on that side stands a little further out and
  // off the hero's line (0, -1, +1, -2, +2... steps of holdDepth)
  let rank = 0;
  for (const o of world.fighters) {
    if (o === f || o.team !== 'enemy' || !o.alive || o.id > f.id) continue;
    const ob = o.controller;
    if (!ob?.directed || ob.aggro !== target || ob.token || ob.profile?.ranged) continue;
    if ((Math.sign(o.x - target.x) || 1) === side) rank++;
  }
  const step = Math.ceil(rank / 2) * (rank % 2 ? -1 : 1);
  let wantZ = target.z + step * P.holdDepth + brain.strafeDir * P.strafeDepth;
  let wantX = target.x + side * (brain.holdR + Math.floor(rank / 3) * 36);
  if (brain.feintT > 0) { brain.feintT--; if (brain.feintT > FEINT_T / 2) wantX -= side * 46; }
  wantZ = Math.max(B.minZ + 6, Math.min(B.maxZ - 6, wantZ));
  wantX = Math.max(B.minX + 10, Math.min(B.maxX - 10, wantX));
  const far = Math.abs(wantX - f.x) > 120;
  routeTo(brain, target, wantX, wantZ, far ? 1 : P.strafePace, side);
}

// Walk to (tx, tz). Crossing to the hero's other side, he goes round him (off his line),
// never through him.
function routeTo(brain, target, tx, tz, pace, side) {
  const f = brain.fighter;
  const B = brain.world.bounds;
  const rel = f.x - target.x;
  if ((Math.sign(rel) || 1) !== side && Math.abs(rel) < brain.ai.attackRange * 1.6 + 40) {
    const up = f.z <= target.z ? -1 : 1;
    let z = target.z + up * 62;
    if (z < B.minZ + 6 || z > B.maxZ - 6) z = target.z - up * 62;
    tz = Math.max(B.minZ + 6, Math.min(B.maxZ - 6, z));
    if (Math.abs(f.z - target.z) < 46) tx = f.x; // (off his line first, then along)
  }
  steer(brain, tx, tz, pace);
}

// Smooth steering toward (tx, tz) at `pace` (0..1), plus the soft push away from his own men.
// Small leftovers are dropped, so a man at his spot stands still instead of twitching.
export function steer(brain, tx, tz, pace) {
  const f = brain.fighter;
  const ddx = tx - f.x;
  const ddz = tz - f.z;
  let mx = Math.abs(ddx) > 6 ? Math.max(-1, Math.min(1, ddx / 36)) : 0;
  let mz = Math.abs(ddz) > 4 ? Math.max(-1, Math.min(1, ddz / 18)) : 0;
  mx *= pace; mz *= pace;
  const S = brain.profile.separation;
  if (S.strength > 0) {
    for (const o of brain.world.fighters) {
      if (o === f || o.team !== f.team || !o.alive || o.dummy) continue;
      const ox = (f.x - o.x) / S.rx; const oz = (f.z - o.z) / S.rz;
      const d2 = ox * ox + oz * oz;
      if (d2 >= 1) continue;
      const d = Math.sqrt(d2);
      const k = (1 - d) * S.strength;
      if (d > 0.001) { mx += (ox / d) * k; mz += (oz / d) * k; } else mz += (f.id % 2 ? 1 : -1) * k;
    }
  }
  if (Math.abs(mx) < 0.18) mx = 0;
  if (Math.abs(mz) < 0.18) mz = 0;
  brain.moveX = Math.max(-1, Math.min(1, mx));
  brain.moveZ = Math.max(-1, Math.min(1, mz));
}
