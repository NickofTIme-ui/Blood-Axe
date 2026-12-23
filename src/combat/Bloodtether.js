// Bloodtether.js — Vexa's hero weapon (Nick, 2026-12-23: "scorpion GET OVER HERE vibes ...
// her two knife things have chains she can stick in people, pull herself in, stick them, or
// even flip over them and attack again from the air"). Not magic: two daggers on forged
// chains wrapped round her forearms. Logic only; effects/RogueFX.js draws the chain.
//
//   HEAVY with nobody in Viper Strike's reach but a man further off -> the HOOK: a blade
//   flies out on its chain. A miss reels back in. A hit sticks in him and holds him, and
//   for a moment the next button decides what she does with him:
//
//     attack (or nothing)  GET OVER HERE  yanked off his feet onto her other blade
//     heavy                REEL IN        she flies to him along the chain and stabs
//     jump                 FLIP OVER      she flies at him, vaults his head, cuts him from
//                                         the air and lands behind him (his back EXPOSED)
//
//   Big men, bosses and machines are too heavy to yank: GET OVER HERE becomes REEL IN.
//   While the hook cools down (kit.tether.cooldown) heavy is the Viper Strike as before.
//
// All of it reads the world's state and no dice, so online games stay in step.
// Tuning: kit.tether in data/characters.js.

const kitOf = (f) => f.stats.kit;
const clampX = (w, x) => Math.max(w.bounds.minX, Math.min(w.bounds.maxX, x));
const clampZ = (w, z) => Math.max(w.bounds.minZ, Math.min(w.bounds.maxZ, z));
const GONE = ['executed', 'dead', 'execute'];
const ease = (t) => 1 - (1 - t) ** 3;

function foes(f) {
  return f.world.fighters.filter((e) => e.team !== f.team && e.alive && !e.removeMe && !GONE.includes(e.state));
}

// Who the hook flies at: the nearest man ahead, past Viper Strike's reach and within range.
export function tetherTarget(f) {
  const K = kitOf(f)?.tether;
  if (!K || !f.world) return null;
  return foes(f)
    .map((e) => ({ e, dx: (e.x - f.x) * f.facing, dz: Math.abs(e.z - f.z) }))
    .filter((o) => o.dx >= K.minRange && o.dx <= K.range && o.dz <= K.depth && !o.e.invincible)
    .sort((a, b) => a.dx - b.dx || a.e.id - b.e.id)[0]?.e ?? null;
}

// Heavy goes to the hook when it is ready and someone is there to hook.
export function wantsTether(f) {
  const K = kitOf(f)?.tether;
  if (!K || !f.grounded || f.cool.tether > 0 || f.stamina < K.cost) return false;
  // (someone already in the strike's reach ahead: that's the Viper Strike's man)
  const near = foes(f).some((e) => { const dx = (e.x - f.x) * f.facing; return dx > -10 && dx < K.minRange && Math.abs(e.z - f.z) <= 40; });
  return !near && !!tetherTarget(f);
}

// Too heavy to drag across the ground: she goes to him instead.
export const tooHeavy = (f, v) => !!(v.stats.boss || v.stats.machine || v.stats.maxHealth >= kitOf(f).tether.heavyHealth);

// Her hand, where the chain leaves her (world units: x, z, h).
export const tetherHand = (f) => ({ x: f.x + f.facing * 40, z: f.z, h: f.h + 66 });

// Hold him where the chain has him: staggered, still, for as long as she needs.
function pin(v, frames) {
  if (v.state !== 'stagger') v.fsm.change('stagger', { frames });
  v.stunFrames = Math.max(v.stunFrames ?? 0, v.fsm.frame + frames);
  v.vx = 0; v.vz = 0;
}

function strike(f, v, move, from = f.x) {
  const dir = Math.sign(v.x - from) || f.facing;
  f.world.combat.resolve(f, v, move, { kind: 'melee', fromX: from, dir, contact: { x: v.x - dir * 6, h: v.h + v.stats.body.h * 0.6 } });
}

export function tetherStates({ tryActions, stopMoving, friction }) {
  return {
    // The whole move is one state: f.tether.phase walks throw -> fly -> (miss) or
    // hooked -> yank | reel | flip -> recover.
    tether: {
      enter(f) {
        const K = kitOf(f).tether;
        stopMoving(f);
        const v = tetherTarget(f);
        if (v) f.facing = Math.sign(v.x - f.x) || f.facing;
        f.cool.tether = K.cooldown;
        f.spendStamina(K.cost);
        const hand = tetherHand(f);
        f.tether = { phase: 'throw', at: 0, target: v, victim: null, tip: { ...hand }, len: 0, choice: null };
        f.world.events.emit('attackStart', { fighter: f, state: 'tether' });
      },
      update(f, frame) {
        const K = kitOf(f).tether;
        const T = f.tether;
        const w = f.world;
        const c = f.controller;
        const since = frame - T.at;
        const to = (phase) => { T.phase = phase; T.at = frame; T.end = { ...T.tip }; };
        const v = T.victim;
        const lost = v && (!v.alive || v.removeMe || GONE.includes(v.state));

        switch (T.phase) {
          case 'throw': {
            stopMoving(f);
            if (since >= K.startup) {
              to('fly');
              w.events.emit('tetherThrow', { fighter: f });
            }
            break;
          }
          case 'fly': { // the blade out along the chain, at the man it was thrown at
            stopMoving(f);
            const hand = tetherHand(f);
            const aim = T.target?.alive ? T.target : null;
            const goal = aim
              ? { x: aim.x, z: aim.z, h: aim.h + aim.stats.body.h * 0.6 }
              : { x: f.x + f.facing * K.range, z: f.z, h: hand.h };
            const d = Math.hypot(goal.x - hand.x, goal.z - hand.z, goal.h - hand.h) || 1;
            T.len = Math.min(d, T.len + K.speed / 60);
            const k = T.len / d;
            T.tip = { x: hand.x + (goal.x - hand.x) * k, z: hand.z + (goal.z - hand.z) * k, h: hand.h + (goal.h - hand.h) * k };
            // whoever the blade meets first on its way
            const hit = foes(f).find((e) => !e.invincible && Math.abs(e.x - T.tip.x) <= e.stats.body.w / 2 + 8 &&
              Math.abs(e.z - T.tip.z) <= 26 && T.tip.h >= e.h && T.tip.h <= e.h + e.stats.body.h + 6);
            if (hit) {
              T.victim = hit;
              strike(f, hit, K.hook, T.tip.x - f.facing * 10);
              if (hit.alive && !GONE.includes(hit.state)) {
                pin(hit, K.choose + 20);
                to('hooked');
                w.events.emit('tetherHook', { fighter: f, victim: hit, x: T.tip.x, z: T.tip.z, h: T.tip.h });
              } else to('back');
            } else if (T.len >= d - 0.5 || T.len >= K.range) {
              to('back');
              w.events.emit('tetherMiss', { fighter: f });
            }
            break;
          }
          case 'back': { // reeled back in, empty
            T.victim = null;
            stopMoving(f);
            const hand = tetherHand(f);
            const k = Math.max(0, 1 - since / K.retract);
            T.tip = { x: hand.x + (T.end.x - hand.x) * k, z: hand.z + (T.end.z - hand.z) * k, h: hand.h + (T.end.h - hand.h) * k };
            if (since >= K.retract) { f.tether = null; return f.fsm.change('idle'); }
            break;
          }
          case 'hooked': { // the chain taut in him: her call
            stopMoving(f);
            if (lost) { to('back'); break; }
            pin(v, K.choose + 10);
            T.tip = { x: v.x - f.facing * 6, z: v.z, h: v.h + v.stats.body.h * 0.6 };
            if (!T.choice) {
              if (c.consume('jump')) T.choice = 'flip';
              else if (c.consume('heavy')) T.choice = 'reel';
              else if (c.consume('attack')) T.choice = 'yank';
            }
            if (T.choice || since >= K.choose) {
              let ch = T.choice ?? 'yank';
              if (ch === 'yank' && tooHeavy(f, v)) ch = 'reel';
              T.kind = ch;
              T.from = { x: f.x, z: f.z, vx: v.x, vz: v.z };
              to(ch);
              w.events.emit('tetherPull', { fighter: f, victim: v, kind: ch });
            }
            break;
          }
          case 'yank': { // GET OVER HERE: he comes flying to her and onto the other blade
            stopMoving(f);
            if (lost) { to('back'); break; }
            const t = ease(Math.min(1, since / K.yankFrames));
            const endX = clampX(w, f.x + f.facing * K.yankStop);
            v.x = T.from.vx + (endX - T.from.vx) * t;
            v.z = clampZ(w, T.from.vz + (f.z - T.from.vz) * t);
            v.h = Math.max(v.h, Math.sin(t * Math.PI) * K.yankLift);
            pin(v, 30);
            T.tip = { x: v.x - f.facing * 6, z: v.z, h: v.h + v.stats.body.h * 0.6 };
            if (since === K.yankFrames) {
              v.h = Math.max(0, v.floor ?? 0);
              v.vh = 0;
              strike(f, v, K.stab);
              T.stabAt = frame;
              w.events.emit('tetherStab', { fighter: f, victim: v, kind: 'yank' });
              to('recover');
            }
            break;
          }
          case 'reel': { // she flies to him along the chain
            if (lost) { to('back'); break; }
            f.invincible = true;
            const t = ease(Math.min(1, since / K.reelFrames));
            const endX = v.x - f.facing * K.reelStop;
            f.x = clampX(w, T.from.x + (endX - T.from.x) * t);
            f.z = clampZ(w, T.from.z + (v.z - T.from.z) * t);
            f.h = Math.max(f.floor ?? 0, Math.sin(t * Math.PI) * K.reelLift);
            f.vx = f.vz = 0; f.vh = f.stats.gravity / 60;
            pin(v, 30);
            T.tip = { x: v.x - f.facing * 6, z: v.z, h: v.h + v.stats.body.h * 0.6 };
            if (since === K.reelFrames) {
              f.h = f.floor ?? 0; f.vh = 0;
              strike(f, v, K.stab);
              T.stabAt = frame;
              w.events.emit('tetherStab', { fighter: f, victim: v, kind: 'reel' });
              to('recover');
            }
            break;
          }
          case 'flip': { // in at him, up over his head, a cut down at him from the air, down behind
            if (lost && since < K.flipFrames * 0.5) { to('back'); break; }
            f.invincible = true;
            const t = Math.min(1, since / K.flipFrames);
            const dir = Math.sign(T.from.vx - T.from.x) || f.facing;
            const endX = clampX(w, T.from.vx + dir * K.flipPast);
            f.x = T.from.x + (endX - T.from.x) * t;
            f.z = clampZ(w, T.from.z + (T.from.vz - T.from.z) * t);
            const top = (v?.stats.body.h ?? 90) + K.flipOver;
            f.h = Math.max(f.floor ?? 0, Math.sin(t * Math.PI) * top);
            f.vx = f.vz = 0; f.vh = f.stats.gravity / 60;
            f.flipping = t; // (the view turns her over: t 0..1)
            if (!lost) {
              pin(v, 30);
              if (!T.cut) T.tip = { x: v.x, z: v.z, h: v.h + v.stats.body.h * 0.6 };
            }
            // the cut from above as she passes over his head
            if (!T.cut && t >= 0.5) {
              T.cut = true;
              T.free = { at: since, ...T.tip }; // (the blade tears free: the chain is wound back as she turns)
              if (!lost) {
                strike(f, v, K.flipCut, v.x);
                w.events.emit('tetherStab', { fighter: f, victim: v, kind: 'flip' });
              }
            }
            if (T.free) {
              const hand = tetherHand(f);
              const k = Math.max(0, 1 - (since - T.free.at) / K.retract);
              T.tip = { x: hand.x + (T.free.x - hand.x) * k, z: hand.z + (T.free.z - hand.z) * k, h: hand.h + (T.free.h - hand.h) * k };
            }
            if (since >= K.flipFrames) {
              f.h = f.floor ?? 0; f.vh = 0;
              f.facing = -dir; // landed behind him, turned on him
              f.flipping = 0;
              if (v?.alive && !GONE.includes(v.state)) {
                v.facing = dir; // (still facing where she was)
                w.combat.expose(f, v);
              }
              T.stabAt = frame;
              w.events.emit('tetherLand', { fighter: f, victim: v });
              to('recover');
            }
            break;
          }
          case 'recover': { // the blade wrenched out and wound back; free to go on
            f.invincible = false;
            friction(f, 0.6);
            T.victim = null;
            const hand = tetherHand(f);
            const k = Math.max(0, 1 - since / K.retract);
            T.tip = { x: hand.x + (T.end.x - hand.x) * k, z: hand.z + (T.end.z - hand.z) * k, h: hand.h + (T.end.h - hand.h) * k };
            if (since >= K.cancelAfter && tryActions(f)) return;
            if (since >= K.recovery) { f.tether = null; return f.fsm.change('idle'); }
            break;
          }
        }
      },
      exit(f) {
        f.invincible = false;
        f.flipping = 0;
        f.activeAttack = null;
        if (f.tether) f.world.events.emit('tetherDrop', { fighter: f });
        f.tether = null;
      },
    },
  };
}
