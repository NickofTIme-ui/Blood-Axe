// heroFeel.js — How a hero carries his weight, and how his swings find the man in front.
// Numbers: config/moveFeel.js. Pure simulation: no dice, no drawing. Heroes only (the ones
// played, online or off, and the allies); enemies walk as they always have.

import { MOVE_FEEL } from '../config/moveFeel.js';
import { SETTINGS } from '../config/settings.js';
import { STEP, FOOT } from '../stage/Terrain.js';

// This man's walking weight, or null (an enemy; a hero whose legs a scene has).
export const walkFeel = (f) => (f.team === 'player' && !f.scripted ? MOVE_FEEL.walk[f.stats.id] ?? null : null);

// Would (x, z) be somewhere he never asked to go: off a ledge, into a pit, onto a rotten
// plank, or into a trap or fire he isn't already in (stage/Stage.js dangerAt)?
export function unsafeAt(f, x, z) {
  const w = f.world;
  const T = w.terrain;
  if (T) {
    if (T.groundAt(x, z, FOOT) < f.h - STEP) return true;
    if (T.blockUnder(x, z, FOOT)?.kind === 'crumble' && f.floorBlock?.kind !== 'crumble') return true;
  }
  return !!w.dangerAt?.(x, z, f.h) && !w.dangerAt(f.x, f.z, f.h);
}

// One tick of one axis, in shares of full speed: u toward want.
function ease(u, want, k, W, stop) {
  if (!want) return Math.abs(u) <= k / stop ? 0 : u - Math.sign(u) * (k / stop);
  if (u && Math.sign(u) !== Math.sign(want)) { // the other way: planted first, then off again
    const n = u + Math.sign(want) * (k / W.turn);
    return Math.sign(n) === Math.sign(u) ? n : 0;
  }
  const top = Math.abs(want);
  const now = Math.abs(u);
  if (now > top) return Math.sign(want) * Math.max(top, now - k / stop); // (a softer stick, or water)
  const push = now < 1e-6 && W.up > 1 ? k * W.first : now + (k * (1 - W.first)) / Math.max(1, W.up - 1);
  return Math.sign(want) * Math.min(top, push);
}

// Set his walking speed for this tick. k: his pace (sprint, strut, wading). Returns true while
// he moves (or wants to), false once he has come to rest with the stick let go.
export function stride(f, k, W) {
  const c = f.controller;
  const s = f.stats;
  const going = !!(c.moveX || c.moveZ);
  if (going) f.strodeSprinting = !!f.sprinting; // (how he was going when he let go)
  const stop = f.strodeSprinting ? W.sprintStop : W.stop;
  const wantX = c.moveX * k;
  const wantZ = c.moveZ * k;
  f.vx = ease(f.vx / s.walkSpeed, wantX, k, W, stop) * s.walkSpeed;
  f.vz = ease(f.vz / s.depthSpeed, wantZ, k, W, stop) * s.depthSpeed;
  // the part of it he isn't asking for (a slide to a stop, a turn) never takes him over an
  // edge or into a trap: there he just stops
  if (f.vx && f.vx * wantX <= 0 && unsafeAt(f, f.x + f.vx / 60, f.z)) f.vx = 0;
  if (f.vz && f.vz * wantZ <= 0 && unsafeAt(f, f.x + f.vx / 60, f.z + f.vz / 60)) f.vz = 0;
  return going || f.vx !== 0 || f.vz !== 0;
}

// ---------------------------------------------------------------- the step onto a man

const NOT_UP = new Set(['knockdown', 'getup', 'dead', 'executed', 'kneel', 'grabbed', 'burning', 'bossEntrance']);

// How far a swing already carries him by the time it can hit.
const carried = (m) => (m.recoil
  ? (-m.recoil * m.startup + (m.lunge ?? 0) * m.active) / 60
  : ((m.lunge ?? 0) * (m.startup + 1)) / 60);

// Is the stick held away from a step of (dx, dz)?
function heldAway(f, dx, dz) {
  const c = f.controller;
  const A = MOVE_FEEL.assist.away;
  return (c.moveX * f.facing < -A) || (Math.abs(dz) > 1 && c.moveZ * Math.sign(dz) < -A);
}

// Pressed: the step this swing takes, or null. { left, vx, vz, dx, dz, target }
export function planAssist(f, moveKey) {
  const A = MOVE_FEEL.assist;
  const m = f.move;
  const w = f.world;
  if (f.team !== 'player' || f.scripted || !w || !f.grounded || !m?.hitbox?.w || !A.moves.includes(moveKey)) return null;
  const tol = m.hitbox.depth ?? SETTINGS.feel.depthTolerance;
  const step = carried(m);
  let best = null;
  for (const e of w.fighters) {
    if (e.team === f.team || !e.alive || e.removeMe || e.entering || e.invincible || NOT_UP.has(e.state)) continue;
    const ahead = (e.x - f.x) * f.facing;
    const dz = e.z - f.z;
    if (ahead < 0 || Math.abs(dz) > tol + A.depth - 2 || Math.abs(e.h - f.h) > A.maxHigh) continue;
    const gap = ahead - (m.hitbox.x + m.hitbox.w + e.stats.body.w / 2) - step + A.stopShort;
    if (gap > A.forward) continue; // (out of reach even with a step: he swings where he stands)
    const d = ahead + Math.abs(dz);
    if (!best || d < best.d) best = { e, d, gap, dz };
  }
  if (!best || w.barriers?.blocks(f, best.e)) return null;
  if (w.workAhead?.(f, m.hitbox.x + m.hitbox.w)) return null; // (he's cutting a rope, a lock: stage/Stage.js)
  const fwd = m.recoil ? 0 : Math.max(0, best.gap);
  const deep = Math.sign(best.dz) * Math.min(A.depth, Math.max(0, Math.abs(best.dz) - A.lineUp));
  if (fwd < 1 && Math.abs(deep) < 1) return null;
  if (heldAway(f, fwd, deep)) return null;
  // the ground between: no wall, prop, edge or trap on the way
  // (all the way to where the swing's own lunge comes to rest)
  const reach = (m.recoil ? Math.max(0, step) : ((m.lunge ?? 0) * (m.startup + m.active + 3)) / 60) + fwd;
  for (const t of [0.25, 0.5, 0.75, 1]) {
    const x = f.x + f.facing * reach * t;
    const z = f.z + deep * t;
    if (w.terrain?.wallAt(x, z, f.h) || w.solidAt?.(x, z, f.h) || unsafeAt(f, x, z)) return null;
  }
  const n = Math.max(A.ticks, m.startup);
  return { left: n, vx: (f.facing * fwd * 60) / n, vz: (deep * 60) / n, dx: fwd, dz: deep, target: best.e };
}

// One tick of it, on top of the swing's own lunge (f.vx already set).
export function runAssist(f) {
  const a = f.assist;
  if (!a) return;
  f.vz = 0;
  if (a.left <= 0 || !a.target.alive || heldAway(f, a.dx, a.dz) || unsafeAt(f, f.x + (f.vx + a.vx) / 60, f.z + a.vz / 60)) {
    f.assist = null;
    return;
  }
  a.left--;
  f.vx += a.vx;
  f.vz = a.vz;
}
