// fighterStates.js — Every state a fighter (player OR enemy) can be in.
//
//   idle, walk, jump, airAttack, light1, light2, light3, heavy,
//   block, parry, dodge, cast, hitstun, stagger, guardBreak,
//   knockdown, getup, dead
//
// States read the fighter's controller (keyboard or AI) and decide what happens.
// To add a new move: add its frame data to data/characters.js, then register a
// state here with makeAttackState('yourMoveKey').

import { throneTick } from '../stage/ThroneKing.js';
import { SETTINGS } from '../config/settings.js';
import { GUARD } from '../config/guardFeel.js';
import { MOVE_FEEL } from '../config/moveFeel.js';
import { movePhase, totalFrames, inWindow, strikeOver } from '../combat/MoveRunner.js';
import { walkFeel, stride, planAssist, runAssist } from './heroFeel.js';
import { FINISH, FINISHERS, CHAIN, IMPALE, THROAT, impalePin, impalePierce, planFinisher, chainTimes, throatStagger } from '../combat/Finisher.js';
import { mageStates, isMageFinisher, mageFinisherStart, runMageFinisher, cataclysmState, spireHold } from '../combat/Mage.js';
import { rogueStates, rollMine,isRogueFinisher, rogueFinisherStart, runRogueFinisher, vaultTarget } from '../combat/Rogue.js';
import { skillStates, plungeReady } from '../combat/Skills.js';
import { JUGGLE, SUNDER, juggleLand, airMoveFor } from '../combat/Juggle.js';
import { GRAB, grabStates, grabTarget, thrownLand } from '../combat/Grab.js';
import { rogueMoveStates, wantsFade, nightbladeState, skullStep } from '../combat/RogueMoves.js';
import { tetherStates } from '../combat/Bloodtether.js';

const FEEL = SETTINGS.feel;

// ---------------------------------------------------------------- helpers

function stopMoving(f) {
  f.vx = 0;
  f.vz = 0;
}

function friction(f, k) {
  f.vx *= k;
  f.vz *= k;
  if (Math.abs(f.vx) < 1) f.vx = 0;
  if (Math.abs(f.vz) < 1) f.vz = 0;
}

// Turn to face the way the stick/keys point (or where the AI wants to look).
function faceInput(f) {
  const c = f.controller;
  if (c.facingHint) f.facing = c.facingHint;
  else if (c.moveX) f.facing = Math.sign(c.moveX);
}

// While a spell is winding up (until it goes off), left/right turns the caster to aim it.
export function aimTurn(f) {
  const mx = f.controller.moveX;
  if (Math.abs(mx) > 0.5) f.facing = Math.sign(mx);
}

// While guarding, a left/right press whips the guard round to face that way.
// (Players only: enemies keep facing their target via facingHint.)
function guardTurn(f) {
  if (f.team !== 'player') return;
  const mx = f.controller.moveX;
  if (Math.abs(mx) > 0.5 && Math.sign(mx) !== f.facing) {
    f.facing = Math.sign(mx);
    f.guardSwap = 9; // frames of the swap animation (view)
    f.world?.events.emit('guardSwap', { fighter: f });
  }
}

// Coyote time: you may still jump for a few frames after leaving the ground
// without jumping. (The flat test arena has no ledges yet, but this is ready
// for pits and platforms.)
export function canJump(f) {
  if (f.grounded) return true;
  return !f.jumpedSinceGrounded && f.framesSinceGrounded <= FEEL.coyoteFrames;
}

// How much faster than a walk he's moving (1 unless sprinting: stats.sprint.speed).
export const sprintMult = (f) => (f.sprinting && f.stats.sprint ? f.stats.sprint.speed : 1);
// How much of his pace he keeps on the ground he's on (shallow water: data terrain 'wade').
// Sets f.wading for the view's splashes. On a log or a stone over the water he walks dry.
export const wadeMult = (f) => {
  const T = f.world?.terrain;
  const k = T?.wades?.length && f.grounded && f.h - (f.floor ?? 0) < 2 && (f.floor ?? 0) <= 0 ? T.wadeAt(f.x, f.z) : 1;
  f.wading = k < 1;
  return k;
};

export function startJump(f, isAirJump = false) {
  const c = f.controller;
  // (an enemy hopping DOWN off a ledge goes up only a little: entities/Enemy.js terrainSteer)
  f.vh = f.stats.jumpStrength * (isAirJump ? 0.9 : f.airKind === 'drop' ? 0.38 : 1);
  f.h = Math.max(f.h, 0.01); // leave the ground
  f.jumpedSinceGrounded = true;
  // variable height: a hero who lets go of jump while still rising cuts the jump short
  // (the jump state). Enemies' jumps are always full.
  f.jumpHeld = f.team === 'player';
  f.flipFrom = isAirJump ? f.world?.frame ?? 0 : null; // (view: the second jump is an acrobatic flip)
  f.world?.events.emit('jump', { fighter: f, airJump: isAirJump });
  const k = isAirJump ? 1 : sprintMult(f); // (a running jump carries the sprint)
  f.vx = c.moveX * f.stats.walkSpeed * k;
  f.vz = c.moveZ * f.stats.depthSpeed * k;
  faceInput(f);
  f.fsm.change('jump');
}

// A move (or spell) that needs an arm the fighter has lost can't be used.
export function usable(f, move) {
  return !!move && !(move.needs && f.maimed?.[move.needs]);
}

// The state a button starts for this fighter: a hero's kit can replace the usual ones
// (stats.states — the Mage blinks instead of rolling, casts lightning as his heavy...).
export const stateFor = (f, name) => f.stats.states?.[name] ?? name;

// Enough stamina and mana for a move, and not cooling down (stats.states' kits use the
// cooldowns: f.cool[state] frames left).
export function ready(f, move, state) {
  return f.stamina >= (move.staminaCost ?? 0) && f.mana >= (move.manaCost ?? 0) && !(f.cool?.[state] > 0);
}

// Try to start an action from the controller's (buffered) input.
// `allowed` limits which actions may start — used for cancel windows.
// Order = priority when several buttons are buffered at once.
export function tryActions(f, allowed = null) {
  const ok = (a) => !allowed || allowed.includes(a);
  const c = f.controller;
  const s = f.stats;

  if (ok('dodge') && c.peek('dodge') && f.stamina >= s.dodge.cost && !(f.cool?.[stateFor(f, 'dodge')] > 0)) {
    c.consume('dodge');
    f.fsm.change(stateFor(f, 'dodge'));
    return true;
  }
  if (ok('block') && !s.skills?.berserk) { // (BERSERK: no guard at all)
    if (c.consume('block')) { f.fsm.change('parry'); return true; } // fresh press = parry attempt
    if (c.isDown('block')) { f.fsm.change('block'); return true; }  // already held = plain block
  }
  if (ok('magic') && s.spell && c.peek('magic') && f.mana >= s.spell.cost && !(f.cool?.[stateFor(f, 'cast')] > 0)) {
    c.consume('magic');
    f.fsm.change(stateFor(f, 'cast'));
    return true;
  }
  // Behind a runner who's lost the will to fight: attack / heavy executes him instead
  // (combat/Finisher.js). No stamina cost — he's not fighting back.
  if (f.team === 'player' && f.world) {
    for (const button of ['heavy', 'attack', 'kick']) { // kick = the single passing slash
      if (!ok(button) || !c.peek(button)) continue;
      const plan = planFinisher(f, f.world.fighters, button);
      if (!plan) break;
      c.consume(button);
      f.fsm.change('execute', plan);
      return true;
    }
  }
  // the Mage's COMET: heavy while sprinting on his feet (combat/Mage.js)
  if (ok('heavy') && f.sprinting && f.state === 'walk' && s.moves.comet && c.peek('heavy') && ready(f, s.moves.comet, 'comet')) {
    c.consume('heavy');
    f.fsm.change('comet');
    return true;
  }
  if (ok('heavy') && usable(f, s.moves.heavy) && c.peek('heavy') && ready(f, s.moves.heavy, stateFor(f, 'heavy'))) {
    c.consume('heavy');
    f.fsm.change(stateFor(f, 'heavy'));
    return true;
  }
  if (ok('kick') && usable(f, s.moves.kick) && ready(f, s.moves.kick, stateFor(f, 'kick')) && c.consume('kick')) {
    f.fsm.change(stateFor(f, 'kick'));
    return true;
  }
  // GRAB AND THROW (combat/Grab.js): D-pad right / F — only with a man in reach (the
  // same press moves a story line on otherwise: stage/Story.js)
  if (ok('grab') && f.team === 'player' && c.peek('grab')) {
    c.consume('grab');
    if (f.grounded && grabTarget(f)) { f.fsm.change('grab'); return true; }
  }
  // Vexa's SMOKE BOMB / NIGHT FALLS (THE NIGHTBLADE, combat/RogueMoves.js): D-pad down / H
  if (ok('spin') && s.skills?.smoke && c.peek('padDown')) {
    const st = nightbladeState(f);
    if (st) { c.consume('padDown'); f.fsm.change(st); return true; }
  }
  // Oryn's STONE SPIKES / THE TEMPEST (THE CATACLYSM, combat/Mage.js): D-pad down / H
  if (ok('spin') && s.skills?.stoneSpikes && c.peek('padDown')) {
    const st = cataclysmState(f);
    if (st) { c.consume('padDown'); f.fsm.change(st); return true; }
  }
  // Rurik's WHIRLWIND CLEAVE (Executioner's Arc, combat/Skills.js): D-pad down / H
  if (ok('spin') && s.moves.spin && c.peek('padDown') && ready(f, s.moves.spin, 'spin')) {
    c.consume('padDown');
    f.fsm.change('spin');
    return true;
  }
  // Enemy-only extra moves (hooks, charges, spins). Players have no button for these.
  for (const sp of ['special1', 'special2']) {
    if (ok(sp) && usable(f, s.moves[sp]) && ready(f, s.moves[sp], sp) && c.peek(sp)) {
      c.consume(sp);
      f.fsm.change(sp);
      return true;
    }
  }
  // SHADOW RUSH (Vexa): attack while sprinting (combat/RogueMoves.js)
  if (ok('attack') && f.sprinting && f.state === 'walk' && s.moves.rush && c.peek('attack') && ready(f, s.moves.rush, 'rush')) {
    c.consume('attack');
    f.fsm.change('rush');
    return true;
  }
  // SHOULDER SMASH (Rurik): attack while sprinting on his feet
  if (ok('attack') && f.sprinting && f.state === 'walk' && usable(f, s.moves.shoulder) && c.peek('attack') && ready(f, s.moves.shoulder, 'shoulder')) {
    c.consume('attack');
    f.fsm.change('shoulder');
    return true;
  }
  // the Mage's LANTERN JAB: a flick forward with the press (forward tapped just before X)
  if (ok('attack') && s.moves.jab && c.peek('attack') && c.peek(f.facing > 0 ? 'right' : 'left', 10) && ready(f, s.moves.jab, 'jab')) {
    c.consume('attack');
    f.fsm.change('jab');
    return true;
  }
  if (ok('attack') && c.consume('attack')) {
    // Lost the arm that throws the opener? Skip straight to the next hit.
    f.fsm.change(usable(f, s.moves.light1) || !s.moves.light2 ? 'light1' : 'light2');
    return true;
  }
  if (ok('jump') && canJump(f) && c.consume('jump', FEEL.jumpBufferFrames)) {
    // Vexa jumping out of an attack with the stick held away: FADE (combat/RogueMoves.js)
    if (wantsFade(f)) { f.fsm.change('fade'); return true; }
    // the Rogue running at a teammate vaults off him instead (combat/Rogue.js)
    const ally = f.stats.kit?.vault ? vaultTarget(f) : null;
    if (ally) f.fsm.change('vault', { ally });
    else startJump(f);
    return true;
  }
  return false;
}

// INSTANT CANCEL (heroes): a fresh roll or block press cuts any action on the ground
// short at ANY point (wind-up, strike or recovery) for the usual stamina. Swings, kicks,
// the charge, spells and skills all give way; jumps and air moves don't (nor rolls,
// finishers or being hit). Fighter.update runs this before the state's own update.
const CANCELLABLE = new Set([
  'light1', 'light2', 'light3', 'light4', 'launcher', 'heavy', 'kick', 'shoulder', 'spin',
  'charge', 'thrust', 'cast', 'bolt', 'force', 'ward', 'jab', 'twirl', 'twirlEnd', 'thunder', 'viper', 'rkick', 'sweep', 'knife',
  'mine', 'kingcast', 'kingsfire', 'rush', 'smoke', 'tether',
]);
export function actionCancel(f) {
  if (f.team !== 'player' || !f.grounded || !CANCELLABLE.has(f.state)) return false;
  const c = f.controller;
  // (block: only a fresh press — a held guard button doesn't eat the swing it was pressed with)
  const cut = tryActions(f, ['dodge']) ||
    (!f.stats.skills?.berserk && c.consume('block') && (f.fsm.change('parry'), true));
  if (cut) { f.activeAttack = null; f.world?.events.emit('actionCancel', { fighter: f }); }
  return cut;
}

// What may still cut a hero's swing while its blade is out: his defences and his jump. Another
// blow waits for this one to have had its chance to land.
const NEVER_WAITS = new Set(['dodge', 'block', 'jump']);

// Builds a ground attack state from a move's frame data.
// (enter's p.move: another move on this state's poses, the slash out of a roll)
function makeAttackState(moveKey) {
  return {
    enter(f, p) {
      stopMoving(f);
      faceInput(f);
      f.chargeHeld = 0;
      f.startMove(f.stats.moves[p?.move ?? moveKey]);
      riposteLunge(f);
      f.assist = f.riposteLunge ? null : planAssist(f, moveKey); // (a small step onto the man in front: heroFeel.js)
      if (f.move.cooldown) f.cool[moveKey] = f.move.cooldown; // (a boss's big moves: not twice in a row)
      f.world.events.emit('attackStart', { fighter: f, state: moveKey, move: f.move }); // sound on the button press
    },
    update(f, frame) {
      const m = f.move;
      const c = f.controller;
      const phase = movePhase(m, frame);

      // HOLD attack (players with a charge move): the tap slash always fires at once,
      // untouched. Keep the button held through it (stats.charge.holdFrames) and once
      // the slash has swung he flows straight into the two-handed charge.
      const ch = f.stats.charge;
      if (ch && moveKey === 'light1' && f.team === 'player') {
        if (c.isDown('attack')) f.chargeHeld = (f.chargeHeld ?? 0) + 1;
        else f.chargeHeld = -999; // let go: this press was a tap
        if (f.chargeHeld >= ch.holdFrames && phase === 'recovery') { f.fsm.change(ch.state ?? stateFor(f, 'charge')); return; } // (the Mage: his staff twirl; Vexa: the BACKSTAB)
      }

      // Step forward during the swing, then slide to a stop.
      // `recoil` = rock back during the wind-up, then the lunge fires on the active frames
      // (a push from behind, like the Sparta kick).
      if (m.recoil && phase === 'startup') f.vx = -f.facing * m.recoil;
      else if (m.recoil && phase === 'active') f.vx = f.facing * m.lunge;
      else if (!m.recoil && phase !== 'recovery' && m.lunge) f.vx = f.facing * m.lunge;
      else friction(f, 0.7);
      // the riposte's step in (riposteLunge below)
      const rl = f.riposteLunge;
      if (rl && rl.left > 0 && phase !== 'recovery') {
        rl.left--;
        f.vx = rl.dir * GUARD.riposteLunge.speed;
        f.vz = Math.max(-200, Math.min(200, (rl.target.z - f.z) * 8));
        if (rl.left === 0) f.vz = 0;
      }
      if (f.assist) runAssist(f);
      // (let go of a heavy blow before the man it struck: he stands over him, he doesn't walk
      // on through him while he hangs there. combat/CombatSystem.js)
      if (f.plantUntil >= f.world.frame) { f.vx = 0; f.vz = 0; }

      // The hitbox only exists during active frames.
      f.activeAttack = phase === 'active' ? f.attackInfo : null;
      if (frame === m.startup + 1) f.world.events.emit('swing', { fighter: f, move: m });
      if (frame === m.startup + 1 && m.shockwave) f.world.quakes.slam(f, m); // (combat/Quake.js)
      // swung and hit nothing
      if (frame === m.startup + m.active + 1 && f.attackInfo.hitList.size === 0) {
        f.world.events.emit('whiff', { fighter: f, move: m, state: f.state });
      }

      // Combo chains (e.g. light1 -> light2 -> light3). A hero's next swing never starts before
      // this one's active frames are done: a state changes before the blows of its tick are
      // counted, so a chain on the first active frame threw the swing away (tapping 7-8 times
      // a second, none of Rurik's or Oryn's first two swings ever landed). A press made at any
      // time in this swing is kept for it.
      const hero = f.team === 'player';
      let next = null;
      for (const ch of hero && frame < strikeOver(m) ? [] : m.chains ?? []) {
        if (!inWindow(ch, frame)) continue;
        if (ch.onHit && !f.attackInfo?.hitList.size) continue; // (only once this swing has landed)
        const into = stateFor(f, ch.next);
        if (!usable(f, f.stats.moves[ch.next]) || !ready(f, f.stats.moves[ch.next], into)) continue;
        // (a hero's quick X, X, Y: the Y may have come in before the second swing had begun)
        const window = FEEL.inputBufferFrames + (hero ? frame : 0);
        if (!c.peek(ch.button, window)) continue;
        // two presses waiting: the one pressed first goes first
        if (!next || c.pressAge[ch.button] > c.pressAge[next.button]) next = { button: ch.button, into, window };
      }
      if (next) {
        c.consume(next.button, next.window);
        f.fsm.change(next.into);
        return;
      }

      // Cancel windows (e.g. dodge out of recovery).
      for (const win of m.cancels ?? []) {
        if (!inWindow(win, frame)) continue;
        const into = hero && phase === 'active' ? win.into.filter((a) => NEVER_WAITS.has(a)) : win.into;
        if (tryActions(f, into)) return;
      }

      if (frame >= totalFrames(m)) f.fsm.change('idle');
    },
    exit(f) {
      f.activeAttack = null;
      f.riposteLunge = null;
      f.assist = null;
    },
  };
}

// THE RIPOSTE'S LUNGE (config/guardFeel.js riposteLunge): a hero who parried a man swings
// at him with the riposte primed and the man stands past the swing's reach (thrown back off
// the parry): the swing carries him in, a quick step, so the sure crit doesn't whiff.
function riposteLunge(f) {
  f.riposteLunge = null;
  const r = f.riposte;
  const m = f.move;
  if (f.team !== 'player' || !r || !m?.hitbox || !f.world || f.world.frame > r.until) return;
  const t = r.target;
  if (!t?.alive || t.removeMe) return;
  const L = GUARD.riposteLunge;
  const dx = t.x - f.x;
  const reach = m.hitbox.x + m.hitbox.w + (t.stats.body?.w ?? 40) * 0.5;
  const gap = Math.abs(dx) - reach + L.stopShortPx;
  if (gap <= 0 || gap > L.maxGapPx || Math.abs(t.z - f.z) > 60) return;
  const dir = Math.sign(dx) || f.facing;
  f.facing = dir;
  f.riposteLunge = { dir, target: t, left: Math.min(GUARD.T.riposteLungeMax, Math.max(1, Math.ceil((gap / L.speed) * 60))) };
  f.world.events.emit('riposteLunge', { fighter: f, target: t });
}

// the buttons a hero can come out of his guard swinging with
const COUNTER_BUTTONS = ['attack', 'heavy', 'kick'];

// A simple "stunned for N frames" state (hitstun, stagger, guard break).
function makeStunState() {
  return {
    enter(f, p) {
      f.stunFrames = p.frames ?? 20;
      f.recoil = p.recoil ?? null; // (stagger: knocked back off a guard or a parry, combat/CombatSystem.js)
    },
    update(f, frame) {
      // thrown back off the guard: a stumbling step or two (more off a parry), then he stands
      const r = f.recoil;
      const steps = r ? (r.kind === 'parry' ? GUARD.T.parryStumble : GUARD.T.blockStumble) : 0;
      // (never stumbling him off an edge or into a pit: a blow turned on a guard mustn't kill
      // anyone. Nick, 2026-12-06: "i blocked a guys attack and he blew up")
      const T = f.world?.terrain;
      const edge = r && T && (T.inPit(f.x + r.dir * 40, f.z) || T.groundAt(f.x + r.dir * 40, f.z) < T.groundAt(f.x, f.z) - 2);
      if (r && frame <= steps && !edge) f.vx = r.dir * (r.kind === 'parry' ? GUARD.parryKnockback : GUARD.blockRebound) * (1 - frame / steps) ** 1.5;
      else if (edge) f.vx = 0;
      else friction(f, 0.85);
      if (frame >= f.stunFrames) f.fsm.change('idle');
    },
  };
}

// ---------------------------------------------------------------- executions

// A kill event for an execution (same shape as CombatSystem's, so kill counters and
// effects hear it) — `finisher` tells the gore layer it's handled elsewhere.
function executionKill(f, v, kind, dir) {
  const e = {
    attacker: f, defender: v, dir, kind: 'melee', finisher: kind,
    move: { cut: 'slash', damage: v.stats.maxHealth, hitstop: 10 },
    x: v.x, z: v.z, h: v.h + v.stats.body.h * 0.6, damage: v.stats.maxHealth, fatality: 'none',
  };
  v.fatality = 'none';
  f.world.events.emit('kill', e);
}

// One beat of a finisher's timeline (see FINISHERS in combat/Finisher.js).
function finisherBeat(f, ex, type, v) {
  const dir = f.facing;
  const ev = { attacker: f, victim: v, kind: ex.kind, type, dir };
  switch (type) {
    case 'seize': // a fist in his hair: head wrenched back, hauled off his stride
      v.execRun = false;
      f.hitstop = v.hitstop = THROAT.seizestop;
      break;
    case 'slit':  // the blade ripped across his throat — dead on his feet, held while he bucks
      v.health = 0;
      f.hitstop = v.hitstop = THROAT.slitstop;
      break;
    case 'shove': // thrown off, forward: he staggers on alone (execute's update walks him)
      ex.shoveX = v.x;
      break;
    case 'knees': // his legs go: down on his knees, clutching at it
    case 'topple': // ...and over onto his face
      break;
    case 'down':
      v.execRelease = { dead: true, lying: true };
      executionKill(f, v, ex.kind, dir);
      break;
    case 'stab':  // run through from behind: a short, hard freeze at the deepest point
      v.health = 0;
      v.execRun = false;
      f.hitstop = v.hitstop = IMPALE.hitstop;
      break;
    case 'sever': // cut in half at the waist; the top half stays sitting on the legs
      v.health = 0;  //   (the view splits him: effects/SpriteCut.js)
      v.execCut = 'waistPerch';
      f.hitstop = v.hitstop = 8;
      break;
    case 'drop':
      v.execRelease = { vx: dir * 30, vh: 70 };
      executionKill(f, v, ex.kind, dir);
      break;
    case 'kick':  // booted off the blade, hard, into whoever's in front of him (both
      // freeze on the boot for an instant first)
      v.execRelease = { vx: dir * 640, vh: 300, bowl: true };
      f.hitstop = v.hitstop = IMPALE.kickstop;
      executionKill(f, v, ex.kind, dir);
      break;
    case 'boot':  // the top half gets punted off the legs; the fighter himself is done
      v.execRelease = { dead: true };
      f.hitstop = 6;
      executionKill(f, v, ex.kind, dir);
      break;
    case 'chainHit': { // the blade connects: he's dead, struck, still in one piece — a short freeze
      const i = ex.targets.indexOf(v);
      const last = i === ex.targets.length - 1;
      ev.style = ex.times.styles[i];
      ev.index = i;
      ev.last = last;
      ev.count = ex.targets.length;
      v.health = 0;
      v.execRun = false;
      v.execStruck = { style: ev.style, dir };
      f.hitstop = v.hitstop = last && ex.targets.length > 2 ? CHAIN.hitstopLast : CHAIN.hitstop;
      break;
    }
    case 'chainCut': { // ...and only now, the blade through and gone, does he come apart
      const i = ex.targets.indexOf(v);
      ev.style = ex.times.styles[i];
      v.execStyle = ev.style;
      v.execCut = CHAIN.cut[ev.style];
      v.execRelease = { dead: true };
      executionKill(f, v, 'chain', dir);
      break;
    }
  }
  f.world.events.emit('finisherBeat', ev);
}

// Chain execution: dash to each runner in turn, cut him down, spin 360 into the next.
function runChain(f, ex, frame) {
  const { starts, cuts } = ex.times;
  let i = 0;
  while (i < cuts.length - 1 && frame >= starts[i + 1]) i++;
  const v = ex.targets[i];
  if (!ex.seg || ex.seg.i !== i) {
    const side = Math.sign(v.x - f.x) || f.facing;
    ex.seg = { i, x: f.x, z: f.z, side };
  }
  // the men he hasn't reached yet are still running for their lives (where they really
  // are is where he goes: nobody is moved into place for him)
  const b = f.world.bounds;
  ex.targets.forEach((r, k) => {
    r.execRun = false;
    if (r.health > 0 && r.execVx && frame < cuts[k]) {
      r.x = Math.max(b.minX, Math.min(b.maxX, r.x + (r.execVx / 60) * 0.45));
      r.execRun = true;
    }
  });
  const s = ex.seg;
  if (frame >= starts[i] && frame <= cuts[i]) {
    const t = Math.min(1, (frame - starts[i]) / Math.max(1, cuts[i] - starts[i]));
    // first dash and the last lunge arrive hard; the spin accelerates out of the turn
    const e = i === 1 ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 2;
    f.facing = s.side;
    f.x = s.x + (v.x - s.side * CHAIN.gap - s.x) * e;
    f.z = s.z + (v.z - s.z) * e;
  } else if (frame > cuts[i] && frame <= cuts[i] + 8) {
    f.x += f.facing * (8 - (frame - cuts[i])) * 0.5; // the stroke carries him on through
  }
  for (let k = 0; k < cuts.length; k++) {
    if (frame >= cuts[k] && !ex.fired.has(`hit${k}`)) { ex.fired.add(`hit${k}`); finisherBeat(f, ex, 'chainHit', ex.targets[k]); }
    if (frame >= cuts[k] + CHAIN.split && !ex.fired.has(`cut${k}`)) { ex.fired.add(`cut${k}`); finisherBeat(f, ex, 'chainCut', ex.targets[k]); }
  }
  ex.chainIndex = i;
  if (frame >= ex.total) f.fsm.change('idle');
}

// ---------------------------------------------------------------- states

export const FIGHTER_STATES = {
  idle: {
    // (a sprint survives a landing or a swing while he keeps a direction held)
    enter(f) {
      const c = f.controller;
      const held = !!(c.moveX || c.moveZ);
      // (landed still running: he keeps his pace, no second push-off. entities/heroFeel.js)
      f.landPace = held && (f.fsm.prevName === 'jump' || f.fsm.prevName === 'airAttack') ? { vx: f.vx, vz: f.vz } : null;
      stopMoving(f);
      if (!held) f.sprinting = false;
    },
    update(f) {
      if (!f.grounded) return f.fsm.change('jump');
      // (landed with the stick still pushed, then let go: the sprint is over. A sprint
      // armed by a click while standing still stays armed.)
      if (!f.controller.moveX && !f.controller.moveZ && f.sprinting && ['jump', 'airAttack'].includes(f.fsm.prevName) && !f.sprintArmed) f.sprinting = false;
      if (f.controller.facingHint) f.facing = f.controller.facingHint;
      if (tryActions(f)) return;
      if (f.stats.sprint && f.controller.consume('sprint')) { f.sprinting = !f.sprinting; f.sprintArmed = f.sprinting; } // (armed: he sets off at a sprint)
      if (f.controller.moveX || f.controller.moveZ) f.fsm.change('walk');
      else f.landPace = null;
    },
  },

  walk: {
    update(f) {
      const c = f.controller;
      if (!f.grounded) return f.fsm.change('jump');
      if (tryActions(f)) return;
      const W = walkFeel(f); // (a hero's weight: a push-off, a planted turn, a short slide to a stop)
      if (!c.moveX && !c.moveZ) {
        // (a sprint click now arms the next run, as it does standing: idle takes it)
        if (!W || c.peek('sprint') || !(f.vx || f.vz)) return f.fsm.change('idle');
        f.sprinting = false; // (the run is over the moment he lets go)
        if (!stride(f, f.pace ?? 1, W)) f.fsm.change('idle');
        return;
      }
      // SPRINT: a click (left stick / C) switches it on or off; it lasts until he stops
      if (f.stats.sprint && c.consume('sprint')) {
        f.sprinting = !f.sprinting;
        if (f.sprinting) f.world.events.emit('sprintStart', { fighter: f });
      }
      f.sprintArmed = false; // (moving: an armed sprint has been used)
      // (walkPace: a hero who STRUTS on foot, slower than his walkSpeed; his sprint, his
      // jumps and his air speed still use the full walkSpeed, so no gap gets harder)
      // (WADING: knee-deep in the ford's shallows he slogs, sprint or not: Terrain.wadeAt)
      const k = (f.sprinting ? sprintMult(f) : sprintMult(f) * (f.stats.walkPace ?? 1)) * wadeMult(f);
      if (W) {
        if (f.landPace) {
          const { vx, vz } = f.landPace;
          f.landPace = null;
          if (vx * c.moveX > 0) f.vx = vx;
          if (vz * c.moveZ > 0) f.vz = vz;
        }
        f.pace = k; // (what a slide to a stop slows from)
        stride(f, k, W);
      } else {
        f.vx = c.moveX * f.stats.walkSpeed * k;
        f.vz = c.moveZ * f.stats.depthSpeed * k;
      }
      faceInput(f);
    },
  },

  jump: {
    enter(f) { f.airAttackUsed = false; f.airChain = 0; },
    update(f) {
      const c = f.controller;
      const s = f.stats;
      if (f.grounded) {
        f.world.events.emit('jumpLand', { fighter: f });
        return f.fsm.change('idle'); // landed (buffered jump fires from idle)
      }

      // Released early: a short hop (FEEL.jumpCut of the rising speed is kept)
      if (f.jumpHeld && !c.isDown('jump')) {
        f.jumpHeld = false;
        if (f.vh > 0) f.vh *= FEEL.jumpCut;
      }

      // Air steering: holding a direction pulls him that way (and turns him to face it), so
      // a jump can be bent back the way it came; hands off, he keeps the speed he left with
      if (c.moveX) {
        f.vx += (c.moveX * s.walkSpeed * sprintMult(f) - f.vx) * s.airControl;
        f.facing = Math.sign(c.moveX);
      }
      if (c.moveZ) f.vz += (c.moveZ * s.depthSpeed - f.vz) * s.airControl;

      if (canJump(f) && c.consume('jump', FEEL.jumpBufferFrames)) return startJump(f); // coyote jump
      if (f.airJumpsLeft > 0 && c.consume('jump')) {                                   // double jump
        f.airJumpsLeft--;
        if (s.skills?.skullStep) skullStep(f); // (Vexa: off a man's head)
        return startJump(f, true);
      }
      // the Mage blinks out of a jump (once per time in the air)
      if (s.states?.dodge === 'blink' && !f.airBlinked && f.stamina >= s.dodge.cost && c.consume('dodge')) return f.fsm.change('blink');
      // a hero kit's air moves (the Rogue: kick = shuriken fan, heavy = falling viper)
      const ak = s.states?.airKick;
      // (the Mage's DOWNBURST: his own once-per-air, and it costs mana)
      if (ak && !f.fanUsed && !(ak === 'downburst' && f.burstUsed) && !(f.cool[ak] > 0) && f.stamina >= (s.kit?.[ak]?.stamina ?? 0) &&
        f.mana >= (s.kit?.[ak]?.manaCost ?? 0) && c.consume('kick')) return f.fsm.change(ak);
      const am = s.states?.airMagic;
      // (the Mage's FALLING BULWARK: the barrier's mana and cooldown, once per time in the air)
      const wall = am === 'wardDrop';
      if (am && !f.fanUsed && !(wall && f.wallDropped) && !(f.cool[wall ? 'ward' : am] > 0) && f.mana >= (wall ? s.spell?.cost ?? 0 : 0) &&
        c.consume('magic')) return f.fsm.change(am);
      const ah = s.states?.airHeavy;
      if (ah && f.air >= (s.kit?.[ah]?.minHeight ?? s.kit?.dive?.minHeight ?? 0) && (ah !== 'plunge' || plungeReady(f)) && c.consume('heavy')) return f.fsm.change(ah);
      if (!f.airAttackUsed && s.moves.air && c.consume('attack')) f.fsm.change('airAttack');
    },
  },

  airAttack: {
    enter(f) {
      f.airChain = (f.airChain ?? 0) + 1; // (the AIR CHAIN: combat/Juggle.js)
      f.startMove(airMoveFor(f));
      f.world.events.emit('attackStart', { fighter: f, state: 'airAttack', move: f.move });
    },
    update(f, frame) {
      const m = f.move;
      if (f.grounded) {
        f.world.events.emit('jumpLand', { fighter: f });
        return f.fsm.change('idle');
      }
      f.activeAttack = movePhase(m, frame) === 'active' ? f.attackInfo : null;
      // AIR CHAIN: once this swing has landed, attack again for the next (the last spikes)
      if (f.team === 'player' && f.airChain < JUGGLE.airHits && frame >= m.startup + JUGGLE.chainFrom &&
          f.attackInfo?.hitList.size && f.controller.consume('attack')) return f.fsm.change('airAttack');
      // the Rogue can still dive out of an air slash
      const ah = f.stats.states?.airHeavy;
      if (ah && f.air >= (f.stats.kit?.dive?.minHeight ?? 0) && (ah !== 'plunge' || plungeReady(f)) && f.controller.consume('heavy')) f.fsm.change(ah);
    },
    exit(f) {
      f.activeAttack = null;
      f.airAttackUsed = true;
    },
  },

  light1: makeAttackState('light1'),
  light2: makeAttackState('light2'),
  light3: makeAttackState('light3'),
  launcher: makeAttackState('launcher'), // (Rurik's J, J, K: combat/Juggle.js)
  // the SUNDER (J, J, K, K / X, X, Y, Y, combat/Juggle.js): out of a launcher that
  // connected he stays planted and hauls the blade up overhead while the man he launched
  // drops back down in front of him, then one cut splits him in half and goes on into the
  // floor. The hitbox is out from the cut until the blade is buried.
  sunder: {
    enter(f) {
      const launched = f.attackInfo?.hitList ?? new Set(); // (still the launcher's swing)
      f.sunderTargets = f.world.fighters.filter((v) => launched.has(v.id) && v.alive && !v.grounded);
      faceInput(f);
      const v = f.sunderTargets[0];
      if (v) f.facing = Math.sign(v.x - f.x) || f.facing;
      f.startMove(f.stats.moves.sunder);
      f.sunderCut = 0;
      f.landedAt = 0;
      f.vx = 0; f.vz = 0;
      f.world.events.emit('attackStart', { fighter: f, state: 'sunder', move: f.move });
    },
    update(f, frame) {
      f.vx = 0; f.vz = 0; // (feet planted the whole way)
      // the blade buried in the ground after the cut, then free
      if (f.landedAt) {
        const t = frame - f.landedAt;
        if (t > 0) f.activeAttack = null;
        if (t >= SUNDER.landCancel && tryActions(f, ['dodge'])) return;
        if (t >= SUNDER.land) f.fsm.change('idle');
        return;
      }
      if (!f.sunderCut) {
        // the wind-up: the men he launched come down into place in front of him
        const k = SUNDER.drawIn;
        const tx = f.x + f.facing * SUNDER.reach;
        for (const v of f.sunderTargets) {
          if (!v.alive || v.grounded || v.state !== 'knockdown') continue;
          // (gently: a short sideways nudge only if he's well off the mark, and he only
          // ever comes DOWN to the blade, never floats up to it)
          const off = tx - v.x;
          v.vx = Math.abs(off) > SUNDER.slack ? Math.sign(off) * Math.min(SUNDER.maxDrift, (Math.abs(off) - SUNDER.slack) * k) : v.vx * 0.8;
          v.vz = (f.z - v.z) * k;
          v.vh = Math.min(v.vh, Math.max(-900, (f.floor + SUNDER.cutHeight - v.h) * k));
        }
        if (frame >= SUNDER.windup) {
          f.sunderCut = frame;
          f.world.events.emit('swing', { fighter: f, move: f.move });
        }
      }
      if (f.sunderCut) {
        f.activeAttack = f.attackInfo;
        if (frame - f.sunderCut >= SUNDER.cutFrames) {
          f.landedAt = frame;
          f.world.events.emit('sunderLand', { fighter: f, hit: f.attackInfo.hitList.size > 0 });
        }
      }
      if (frame >= SUNDER.timeout) f.fsm.change('idle');
    },
    exit(f) {
      f.activeAttack = null;
      f.landedAt = 0;
      f.sunderCut = 0;
      f.sunderTargets = [];
    },
  },
  light4: makeAttackState('light4'), // (the Rogue's fourth hit)
  heavy: makeAttackState('heavy'),
  kick: makeAttackState('kick'),
  shoulder: makeAttackState('shoulder'), // (Rurik's sprint + J)
  special1: makeAttackState('special1'),
  special2: makeAttackState('special2'),

  // Loading the power thrust: both hands on the hilt, coiling back. Full power after
  // stats.charge.fullFrames; releasing the button fires the thrust (weaker if early).
  // Dodge and block can still bail out of it.
  charge: {
    enter(f) {
      stopMoving(f);
      faceInput(f);
      f.chargeFull = false;
      f.move = null;
      f.activeAttack = null;
      f.world.events.emit('chargeStart', { fighter: f });
    },
    update(f, frame) {
      const ch = f.stats.charge;
      // he can inch forward while loading it (to close on a runner) — a slow, planted creep
      const c = f.controller;
      f.vx = c.moveX * f.stats.walkSpeed * 0.3;
      f.vz = c.moveZ * f.stats.depthSpeed * 0.3;
      f.chargeT = frame;
      if (!f.chargeFull && frame >= ch.fullFrames) {
        f.chargeFull = true;
        f.world.events.emit('chargeFull', { fighter: f });
      }
      if (tryActions(f, ['dodge', 'block'])) return;
      if (!f.controller.isDown('attack')) {
        const level = Math.max(ch.minLevel, Math.min(1, frame / ch.fullFrames));
        f.fsm.change('thrust', { level });
      }
    },
  },

  // The impaling power thrust. A copy of the move scaled by charge level; the hitbox
  // grows forward as the blade drives out, so enemies in a line are run through in turn.
  thrust: (() => {
    const base = makeAttackState('thrust');
    return {
      ...base,
      enter(f, p) {
        stopMoving(f);
        const lv = p.level ?? 1;
        const src = f.stats.moves.thrust;
        const m = {
          ...src,
          level: lv,
          damage: Math.round(src.damage * (0.45 + 0.55 * lv)),
          hitstop: Math.round(src.hitstop * (0.6 + 0.4 * lv)),
          lunge: src.lunge * (0.6 + 0.4 * lv),
          knockback: { ...src.knockback, x: src.knockback.x * (0.5 + 0.5 * lv) },
          knockdown: lv >= 1,
          breaksGuard: lv >= 1 && src.breaksGuard,
          hitbox: { ...src.hitbox, w: src.hitbox.w * (0.72 + 0.28 * lv) },
        };
        f.startMove(m);
        f.world.events.emit('attackStart', { fighter: f, state: 'thrust', move: m, level: lv });
      },
      update(f, frame) {
        const m = f.move;
        const hb = m.hitbox;
        if (hb.grow && f.attackInfo) {
          // the blade's reach runs out over the first part of the active frames
          const t = Math.max(0, Math.min(1, (frame - m.startup) / Math.max(1, m.active * 0.6)));
          f.attackInfo.hitbox = { ...hb, w: hb.w * (hb.grow + (1 - hb.grow) * t) };
        }
        base.update(f, frame);
      },
    };
  })(),

  // ---- Executions (combat/Finisher.js). The executioner drives the whole thing: he
  // moves into place, fires the timeline's beats, and tells the victims what to do.
  execute: {
    enter(f, plan) {
      stopMoving(f);
      // (the gap starts at where he really is, so nobody snaps into place)
      const d0 = plan.kind === 'chain' ? 32 : Math.max(24, Math.min(FINISH.reach, Math.abs(plan.targets[0].x - f.x)));
      const ex = { kind: plan.kind, targets: plan.targets, fired: new Set(), from: { x: f.x, z: f.z }, gap: d0 };
      if (ex.kind === 'chain') {
        ex.times = chainTimes(ex.targets.length);
        ex.total = ex.times.total;
      } else if (isMageFinisher(ex.kind)) {
        mageFinisherStart(f, ex); // (combat/Mage.js)
      } else if (isRogueFinisher(ex.kind)) {
        rogueFinisherStart(f, ex); // (combat/Rogue.js)
      } else {
        ex.total = FINISHERS[ex.kind === 'pending' ? 'throat' : ex.kind].total;
        f.facing = ex.targets[0].facing; // right behind him, looking the way he's running
      }
      f.exec = ex;
      f.activeAttack = null;
      f.move = null;
      ex.targets.forEach((v, i) => v.fsm.change('executed', { by: f, index: i }));
      f.world.events.emit('finisherStart', { attacker: f, kind: ex.kind, targets: ex.targets });
    },
    update(f, frame) {
      const ex = f.exec;
      f.invincible = true;
      f.vx = 0; f.vz = 0;
      if (ex.kind === 'chain') return runChain(f, ex, frame);
      if (ex.mage) return runMageFinisher(f, ex, frame);
      if (ex.rogue) return runRogueFinisher(f, ex, frame);

      // tapped or held? (decided while he closes in)
      if (ex.kind === 'pending') {
        if (!f.controller.isDown('attack')) ex.kind = 'throat';
        else if (frame >= FINISH.holdFrames) ex.kind = 'impale';
        if (ex.kind !== 'pending') {
          ex.total = FINISHERS[ex.kind].total;
          f.world.events.emit('finisherKind', { attacker: f, kind: ex.kind });
        }
      }
      const F = FINISHERS[ex.kind === 'pending' ? 'throat' : ex.kind];
      const v = ex.targets[0];
      const dir = f.facing;
      const impale = ex.kind === 'impale';
      const stabbed = impale && ex.fired.has('stab');
      // He's still RUNNING when you catch him: he carries on a few stumbling strides,
      // slowing, until the grab (throat) or the blade (impale) stops him.
      v.execRun = false;
      if ((ex.kind === 'pending' || (impale && !stabbed)) && v.execVx) {
        const k = Math.max(0.3, 1 - frame / IMPALE.stab);
        const b = f.world.bounds;
        v.x = Math.max(b.minX, Math.min(b.maxX, v.x + (v.execVx / 60) * k));
        v.execRun = true;
      }
      // impale: sword arm drawn back a pace behind him, then the whole body drives in
      const want = ex.kind === 'pending' ? 60 : impale ? (frame < IMPALE.stab - 4 ? 104 : F.gap) : F.gap;
      ex.gap += (want - ex.gap) * (impale && frame >= IMPALE.stab - 4 ? 0.6 : 0.35);
      const held = !ex.fired.has('drop') && !ex.fired.has('kick') && !ex.fired.has('boot') && !ex.fired.has('shove');
      if (held && !stabbed) {
        const t = Math.min(1, frame / F.approach);
        const e = 1 - (1 - t) ** 3;
        f.x = ex.from.x + (v.x - dir * ex.gap - ex.from.x) * e;
        f.z = ex.from.z + (v.z - ex.from.z) * e;
      }
      // impale: from the stab to the boot he is locked to the blade — Ulric's feet are
      // planted and the body goes exactly where the sword takes it (never the reverse)
      if (stabbed && !ex.fired.has('kick')) {
        const pin = impalePin(frame);
        v.x = f.x + dir * pin.x;
        v.z = f.z;
        v.liftH = Math.max(0, pin.y - impalePierce(v));
      }
      // throat: shoved off, he staggers forward on his own until his knees give
      if (ex.kind === 'throat' && ex.shoveX != null) {
        const b = f.world.bounds;
        v.x = Math.max(b.minX, Math.min(b.maxX, ex.shoveX + dir * throatStagger(frame)));
      }
      if (ex.kind !== 'pending') {
        for (const b of F.beats) {
          if (frame >= b.at && !ex.fired.has(b.type)) { ex.fired.add(b.type); finisherBeat(f, ex, b.type, v); }
        }
      }
      if (frame >= ex.total) f.fsm.change('idle');
    },
    exit(f) {
      // cut short somehow: let go of anyone still held
      for (const v of f.exec?.targets ?? []) {
        if (v.state === 'executed' && !v.spireHang) v.execRelease = v.health > 0 ? { vx: 0, vh: 0, free: true } : { dead: true };
      }
      f.exec = null;
      f.blinkGone = false;
    },
  },

  // Held by an executioner: frozen, can't be touched by anything else, and does
  // whatever the executioner's beats say (lifted on the blade, dropped, kicked...).
  executed: {
    enter(f, p) {
      // how fast he was fleeing (the executioner lets him run on a few strides)
      f.execVx = f.vx * f.facing > 0 ? Math.sign(f.vx) * Math.min(Math.abs(f.vx), 260) : 0;
      f.execRun = false;
      f.execStruck = null;
      f.execStyle = null;
      stopMoving(f);
      f.execBy = p.by;
      f.execIndex = p.index ?? 0;
      f.liftH = 0;
      f.execRelease = null;
      f.spireHang = null;
      f.execCut = null;
      f.execFlinch = false;
      f.execStopped = false;
      f.ruptureCrush = 0;
      f.activeAttack = null;
    },
    update(f) {
      f.invincible = true;
      f.vx = 0; f.vz = 0;
      if (f.spireHang) spireHold(f, f.spireHang); // (left hanging on a spire: the Mage has moved on)
      f.h = f.floor + (f.liftH ?? 0);
      f.vh = f.h > f.floor ? f.stats.gravity / 60 : 0; // held up: cancel this step's gravity
      const r = f.execRelease;
      if (r) {
        f.execRelease = null;
        if (r.dead) { f.fsm.change('dead'); if (r.lying) f.diedLying = true; return; } // (lying: already face down)
        if (r.free) return f.fsm.change('idle');
        if (r.burn) return f.fsm.change('burning', { dir: r.dir ?? f.facing }); // (the Mage's Gate of Embers)
        f.fsm.change('knockdown', { vx: r.vx, vh: r.vh });
        if (r.bowl) f.bowl = { frames: 40, dir: Math.sign(r.vx), hit: new Set([f.id]) };
        return;
      }
      if (!f.spireHang && f.execBy?.state !== 'execute') f.fsm.change(f.health > 0 ? 'idle' : 'dead');
    },
    exit(f) { f.liftH = 0; f.shock = 0; f.spirePin = null; f.spireHang = null; },
  },

  // Beaten, on his knees, hearing his sentence (stage/Sentence.js). Nothing moves him and
  // nothing touches him until the blow; the views sink him onto his knees.
  kneel: {
    enter(f) { stopMoving(f); f.activeAttack = null; f.move = null; f.liftH = 0; },
    update(f) { f.invincible = true; f.vx = 0; f.vz = 0; },
  },

  // Holding block. Hits from the front deal reduced damage and drain stamina.
  // Pressing left/right while blocking swings the guard round to that side.
  block: {
    enter(f) {
      stopMoving(f);
      if (f.controller.facingHint) f.facing = f.controller.facingHint;
      f.guardSwap = 0;
    },
    update(f) {
      f.guarding = true;
      friction(f, 0.8);
      if (f.guardSwap > 0) f.guardSwap--;
      guardTurn(f);
      const c = f.controller;
      if (f.blockstun > 0) {
        // can't let go mid-impact... (an attack pressed now waits for the guard to drop)
        f.blockstun--;
        if (f.team === 'player') for (const a of COUNTER_BUTTONS) c.keep(a, GUARD.T.counterBuffer);
        // ...but never trapped under a string of blows (a boss's, an armoured man's): a
        // moment into the jar a roll gets him out, and a fresh tap is a new parry
        const since = (f.world?.frame ?? 0) - (f.blockedAt ?? -1e9);
        if (f.team === 'player' && since >= GUARD.T.rollAfter) {
          if (tryActions(f, ['dodge'])) { f.blockstun = 0; return; }
          if (!f.stats.skills?.berserk && c.consume('block')) { f.blockstun = 0; f.fsm.change('parry'); return; }
        }
        return;
      }
      if (tryActions(f, ['dodge', 'kick'])) return;
      if (!c.isDown('block')) {
        // BLOCK TO COUNTER: the guard comes down into the attack pressed with it (or just
        // before), on this very tick (config/guardFeel.js counterBufferMs)
        if (f.team === 'player' && COUNTER_BUTTONS.some((a) => c.peek(a, GUARD.T.counterBuffer)) && tryActions(f, COUNTER_BUTTONS)) {
          f.world?.events.emit('guardCounter', { fighter: f });
          return;
        }
        f.fsm.change('idle');
      }
    },
  },

  // The first few frames of a fresh block press. A hit landing now is PARRIED.
  parry: {
    enter(f) {
      stopMoving(f);
      f.parryActive = true;
      if (f.controller.facingHint) f.facing = f.controller.facingHint;
    },
    update(f, frame) {
      const s = f.stats;
      f.guarding = true;
      if (f.guardSwap > 0) f.guardSwap--;
      guardTurn(f);
      f.parryActive = frame <= s.parryWindow;
      if (f.parryActive) return;
      if (f.controller.isDown('block')) return f.fsm.change('block');
      // Tapped block and nothing came: short vulnerable recovery (stops parry spam).
      if (frame > s.parryWindow + s.parryWhiffRecovery) f.fsm.change('idle');
    },
    exit(f) { f.parryActive = false; },
  },

  dodge: {
    enter(f) {
      const c = f.controller;
      const d = f.stats.dodge;
      f.spendStamina(d.cost);
      let dx = c.moveX;
      let dz = c.moveZ;
      if (!dx && !dz) dx = f.facing; // no direction held: roll forward
      const len = Math.hypot(dx, dz);
      const w = 0.4 + 0.6 * wadeMult(f); // (a roll through the shallows: a short, heavy one)
      f.vx = (dx / len) * d.speed * w;
      f.vz = (dz / len) * d.speed * 0.75 * w;
      // which roll animation: up the screen (away), down (toward us) or sideways
      f.dodgeDir = Math.abs(dz) > Math.abs(dx) * 1.2 ? (dz < 0 ? 'up' : 'down') : 'side';
      if (f.dodgeDir === 'side' && dx) f.facing = Math.sign(dx);
      f.invincible = true;
    },
    update(f, frame) {
      const d = f.stats.dodge;
      f.invincible = frame <= d.iframes;
      if (frame === 4) f.world.events.emit('roll', { fighter: f }); // shoulder hits the floor
      // the Rogue can plant a mine mid-roll (on a man she's rolling through: combat/Rogue.js)
      if (f.stats.kit?.mine && frame <= d.duration && f.controller.peek('magic') && !(f.cool?.mine > 0) && f.mana >= (f.stats.spell?.cost ?? 0)) {
        f.controller.consume('magic');
        rollMine(f);
      }
      if (frame >= d.duration) stopMoving(f);
      // OUT OF THE ROLL SWINGING: attack pressed at any time in it comes out as a rising slash
      // before the roll is quite done (config/moveFeel.js rollOut). A runner in reach is finished.
      const R = f.team === 'player' ? MOVE_FEEL.rollOut[f.stats.id] : null;
      if (R && frame >= R.from && f.grounded && f.stats.moves[R.move] && f.controller.consume('attack', frame)) {
        f.invincible = false;
        const plan = planFinisher(f, f.world.fighters, 'attack');
        return plan ? f.fsm.change('execute', plan) : f.fsm.change(R.state, { move: R.move });
      }
      if (frame >= d.duration + d.recovery) f.fsm.change('idle');
    },
  },

  cast: {
    enter(f) {
      stopMoving(f);
      faceInput(f);
      f.mana -= f.stats.spell.cost;
    },
    update(f, frame) {
      const sp = f.stats.spell;
      if (frame < sp.startup) aimTurn(f);
      if (frame === sp.startup) f.world.spawnSpell(f, sp);
      for (const win of sp.cancels ?? []) {
        if (inWindow(win, frame) && tryActions(f, win.into)) return;
      }
      if (frame >= sp.startup + sp.recovery) f.fsm.change('idle');
    },
  },

  // A boss walking into his arena from off-screen: slow, unstoppable, every footfall a
  // 'bossStomp' (the arena shakes the screen). Can't be hit until he's arrived.
  bossEntrance: {
    enter(f, p) {
      f.entrance = p;
      f.unbounded = true;
      if (p.throne) return; // (King Vaurath on his throne: stage/ThroneKing.js)
      f.facing = Math.sign(p.toX - f.x) || -1;
      // (walking on to a raised floor, the Headsman onto his roof: he comes at its height the
      // whole way, from off-screen, instead of walking into the wall below it and standing
      // stranded at its foot where nobody up there can reach him)
      const T = f.world.terrain;
      const g = T ? T.groundAt(p.toX, f.z) : 0;
      p.level = g > (f.floor ?? 0) ? g : null;
    },
    update(f, frame) {
      const E = f.entrance;
      if (E.throne) { throneTick(f); return; }
      f.invincible = true;
      f.vz = 0;
      if (E.level != null) { const g = f.world.terrain.groundAt(f.x, f.z); f.floor = Math.max(g, E.level); f.h = f.floor; f.vh = 0; }
      f.vx = Math.sign(E.toX - f.x) * E.speed;
      if (frame % E.stepEvery === 0) f.world.events.emit('bossStomp', { boss: f, x: f.x, z: f.z });
      // (held up on the way, by anything: he's there anyway once he should have been, and then some)
      E.limit ??= Math.ceil((Math.abs(E.toX - f.x) / E.speed) * 60) + 120;
      if (Math.abs(E.toX - f.x) <= E.speed / 60 || frame >= E.limit) {
        f.x = E.toX;
        f.vx = 0;
        f.unbounded = false;
        f.world.events.emit('bossArrived', { boss: f });
        f.fsm.change('idle');
      }
    },
    exit(f) { f.unbounded = false; if (f.entrance?.throne) f.stripPose = null; },
  },

  hitstun: makeStunState(),
  stagger: makeStunState(),    // after being parried: open to a counter-hit
  guardBreak: makeStunState(), // block broken: open to a counter-hit

  knockdown: {
    enter(f, p) {
      f.vx = p.vx ?? 0;
      f.vz = p.vz ?? 0; // (sideways only when thrown that way: combat/Grab.js)
      f.vh = p.vh ?? 250;
      f.h = Math.max(f.h, 0.01);
      f.lyingSince = null;
      f.skid = false; // (thrown: he skids once he's down — combat/Grab.js thrownLand)
    },
    update(f, frame) {
      if (f.lyingSince === null) {
        // Still flying through the air. (juggled, his sideways speed bleeds off: combat/Juggle.js)
        if (f.juggles && !f.grounded) f.vx *= JUGGLE.airDrag;
        if (f.grounded && frame > 1) {
          if (f.thrown && thrownLand(f)) return; // (thrown: slammed into the ground — combat/Grab.js)
          if (f.health > 0 && juggleLand(f)) return; // (a spike: he bounces once — combat/Juggle.js)
          f.lyingSince = frame;
          f.world.events.emit('landHard', { fighter: f });
          if (f.health <= 0) return f.fsm.change('dead');
        }
        return;
      }
      // Lying on the ground: players can't be hit while down; enemies CAN (finish them).
      f.invincible = f.team === 'player';
      friction(f, f.skid ? GRAB.skid : 0.8);
      if (frame - f.lyingSince >= f.stats.knockdownFrames) f.fsm.change('getup');
    },
  },

  getup: {
    enter(f) { stopMoving(f); },
    update(f, frame) {
      f.invincible = true;
      if (frame >= f.stats.getupFrames) f.fsm.change('idle');
    },
  },

  // Killed by fire: alight and on his feet for a moment — recoiling from the heat,
  // staggering, convulsing — then he goes down and the body keeps burning
  // (effects/Burn.js does the charring; this is only how he dies).
  burning: {
    enter(f, p) {
      stopMoving(f);
      f.activeAttack = null;
      f.move = null;
      f.burnDir = p?.dir ?? f.facing;
    },
    update(f, frame) {
      f.invincible = true;
      f.vz = 0;
      // recoil away from the flames, then lurching about
      f.vx = frame < 10 ? f.burnDir * 90 : Math.sin(frame * 0.42) * 55;
      if (frame >= 50) f.fsm.change('knockdown', { vx: f.burnDir * 40, vh: 110 });
    },
  },

  dead: {
    enter(f) {
      stopMoving(f);
      f.dead = true;
      f.activeAttack = null;
      f.deadAge = 0;
      f.deadFor = 0; // (how long he's been dead: he goes down on this, burning or not)
      f.diedLying = f.fsm?.prevName === 'knockdown'; // (already down: he stays down)
    },
    update(f) {
      f.invincible = true;
      f.deadFor++;
      // a corpse that's alight stays until it has burnt out; a charred one lingers longer
      if (!(f.burn && (f.burn.lit || f.burn.cool > 0)) && !f.wallPin) f.deadAge++; // (one hung on the Mage's spiked wall stays while it stands)
      if (f.team === 'enemy' && f.deadAge > (f.burn?.heat > 0.3 ? 420 : 150)) f.removeMe = true; // corpse fades, then removed
    },
  },
};

// The Mage's own states (combat/Mage.js), handed the helpers they share with these.
Object.assign(FIGHTER_STATES, mageStates({ tryActions, stopMoving, friction, faceInput, aimTurn, makeAttackState }));
// ...and the Rogue's (combat/Rogue.js)
Object.assign(FIGHTER_STATES, rogueStates({ tryActions, stopMoving, friction, faceInput, makeAttackState }));
Object.assign(FIGHTER_STATES, rogueMoveStates({ tryActions, stopMoving, friction, faceInput })); // (Vexa's second set: combat/RogueMoves.js)
Object.assign(FIGHTER_STATES, tetherStates({ tryActions, stopMoving, friction })); // (Vexa's BLOODTETHER chain daggers: combat/Bloodtether.js)
Object.assign(FIGHTER_STATES, grabStates({ stopMoving, friction })); // (grab and throw: combat/Grab.js)
Object.assign(FIGHTER_STATES, skillStates({ tryActions, stopMoving, friction, movePhase, faceInput, aimTurn, inWindow })); // (the skill tree's moves: combat/Skills.js)
