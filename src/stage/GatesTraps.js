// GatesTraps.js — the Iron Gates' own traps (campaign level 5, data/stageGates.js), run by
// Stage.updateHazards like every other hazard:
//
// 'dropgate'  A SPIKED DROP GATE in the gatehouse passage: a portcullis hung across the whole
//   lane at `x` that slams down every `period` frames. The tell: `warn` frames of the chains
//   rattling, grit falling and its shadow darkening the strip under it. It falls in `fall`
//   frames and stays down `down` frames: while it's down it is a wall nobody passes (anyone
//   in its strip is pushed out to the nearer side). Anyone under it as it lands is crushed:
//   an Ashen man dies outright (kick him, throw him, bowl him under it), a hero takes
//   `damage` and is flung clear. Then it winches up again (`rise` frames).
//   State for the view: hz.gate = { phase: 'up'|'warn'|'fall'|'down'|'rise', t, drop: 0..1 }
//   It hangs on the slant the painted gate is drawn at (`lean`: its foot runs that far right
//   from the back of the lane to the front), so "under it" depends on how deep you stand.
//   A run of them (the winch room's gate passage, Nick 2026-11-27/28: "a section where you
//   have to time the gates going up and down and get through by running or rolling and
//   sometimes pausing between gates"): each gate keeps its own beat (`period`, `warn`,
//   `down`, `rise`, `first`), with room to stand safe between any two. A hero ROLLING under
//   one as it lands slips out the far side unhurt. The guides wait for a gate to be up
//   before they step under it (gateBars, stage/Story.js).
//
// 'caltrops'  Iron caltrops strewn over a patch of the floor (`x`, `w`, `z0`..`z1`): anyone
//   who steps on them on foot (heroes and the Ashen alike) yelps, hops (a short stagger)
//   and loses `damage`; a man knocked down onto them takes it again. Jump over, go round,
//   or drive the Ashen through them.

import { SETTINGS } from '../config/settings.js';

// DEADLY GATES (Nick 2027-01-01 "it doesnt feel dangerous, the falling cages must feel impactful
// and take strategy to get by"): a hero under a landing gate loses `heroCut` of his whole health
// (never less than `damage`) and is flung out, broken; the tell is now three beats you can read:
// the ratchet CLICKS (dropgate:click, quickening), the gate SLIPS a notch on each click (drop
// creeps to `slip`), then it goes. And gates with a `stutter` chance sometimes CATCH half way
// (phase 'catch', `catchAt`, `catchFor` frames, the chain shrieking): then it either slams or
// winches back up, rolled per drop, so you can't learn it by count, you have to watch it. While
// caught it is not a wall: you can dive under it, if you trust it.
export const DROPGATE = { period: 330, warn: 72, fall: 6, down: 70, rise: 50, half: 26, damage: 30, heroCut: 0.45, slip: 0.06, clicks: 5, stutter: 0, catchAt: 0.42, catchFor: 38, first: 150, lean: 160 };
const BACK = SETTINGS.world.floorTop - 32; const FRONT = SETTINGS.world.floorBottom + 6;

// where the gate's foot crosses the lane at depth z
export function gateX(hz, z) {
  const lean = hz.lean ?? DROPGATE.lean;
  const u = Math.max(0, Math.min(1, (z - BACK) / (FRONT - BACK)));
  return hz.x - lean / 2 + u * lean;
}
export const CALTROPS = { damage: 4, stun: 16, cool: 45 };

// the ratchet's clicks through the warning: `clicks` of them, quickening (the last ones close
// together), at these fractions of the warning
const clickAt = (n) => Array.from({ length: n }, (_, i) => 1 - Math.pow(1 - (i + 0.2) / n, 0.6));

export function updateDropGate(stage, hz) {
  const P = { ...DROPGATE, ...hz };
  hz.gate ??= { phase: 'up', t: 0, drop: 0, beat: 0 };
  const g = hz.gate;
  g.t++;
  const cycle = (hz.t + P.period - P.first) % P.period; // (the first fall comes `first` frames in)
  const warnAt = P.period - P.warn - P.fall;
  if (g.phase === 'up' && cycle >= warnAt && cycle < warnAt + 2) { g.beat = (g.beat ?? 0) + 1; g.clicked = 0; set(stage, hz, g, 'warn'); }
  else if (g.phase === 'warn') {
    const marks = clickAt(P.clicks);
    while (g.clicked < marks.length && g.t >= marks[g.clicked] * P.warn) {
      g.clicked++;
      g.drop = P.slip * (g.clicked / marks.length);
      stage.world.events.emit('dropgate:click', { hazard: hz, n: g.clicked, of: marks.length });
    }
    if (g.t >= P.warn) {
      // will this one catch half way? (rolled per drop: watch it, don't count it)
      g.willCatch = P.stutter > 0 && stage.world.roll(hz.id, g.beat) < P.stutter;
      g.from = g.drop;
      set(stage, hz, g, 'fall');
    }
  } else if (g.phase === 'fall') {
    const to = g.willCatch ? P.catchAt : 1;
    g.drop = Math.min(to, (g.from ?? 0) + (1 - (g.from ?? 0)) * Math.pow(g.t / P.fall, 1.6)); // (accelerating: it FALLS)
    if (g.willCatch && g.drop >= to) {
      g.drop = to; g.willCatch = false;
      g.slams = stage.world.roll(hz.id, g.beat + 7919) < 0.55; // (after the catch: slam, or back up)
      set(stage, hz, g, 'catch');
    } else if (!g.willCatch && (g.t >= P.fall || g.drop >= 1)) {
      g.drop = 1; crush(stage, hz, P); set(stage, hz, g, 'down');
    }
  } else if (g.phase === 'catch') {
    g.drop = P.catchAt + Math.sin(g.t * 1.3) * 0.008; // (shuddering on the chain)
    if (g.t >= P.catchFor) {
      if (g.slams) { g.from = P.catchAt; set(stage, hz, g, 'fall'); }
      else { g.riseFrom = g.drop; set(stage, hz, g, 'rise'); }
    }
  } else if (g.phase === 'down') {
    hold(stage, hz, P);
    if (g.t >= P.down) { g.riseFrom = 1; set(stage, hz, g, 'rise'); }
  } else if (g.phase === 'rise') {
    const from = g.riseFrom ?? 1;
    g.drop = Math.max(0, from * (1 - g.t / P.rise));
    if (g.drop > 0.6) hold(stage, hz, P);
    if (g.t >= P.rise) { set(stage, hz, g, 'up'); g.drop = 0; }
  }
}

function set(stage, hz, g, phase) {
  g.phase = phase; g.t = 0;
  stage.world.events.emit(`dropgate:${phase}`, { hazard: hz });
}

const under = (f, hz, P) => Math.abs(f.x - gateX(hz, f.z)) < P.half + f.stats.body.w * 0.3;

// the moment it lands: whoever is under it
function crush(stage, hz, P) {
  for (const f of stage.world.fighters) {
    if (!f.alive || f.entering || !under(f, hz, P)) continue;
    const gx = gateX(hz, f.z);
    const dir = f.x < gx ? -1 : 1;
    if (f.team === 'enemy' && !f.stats.boss) {
      stage.hurt(hz, f, f.health + 1, dir, 'siege'); // (crushed: Stage.hurt kills him outright)
      stage.world.events.emit('dropgateCrush', { hazard: hz, fighter: f });
    } else if (!f.stats.boss && f.state === 'dodge') {
      // rolled under it as it came down: out the far side of the way he was rolling, unhurt
      const way = Math.sign(f.vx) || f.facing || dir;
      f.x = gx + way * (P.half + f.stats.body.w * 0.6);
      stage.world.events.emit('dropgateSlip', { hazard: hz, fighter: f });
    } else if (!f.stats.boss) {
      // a hero: the spikes take a huge bite out of him and the gate hurls him out
      const h0 = f.health;
      stage.hurt(hz, f, Math.max(P.damage, Math.round(f.stats.maxHealth * P.heroCut)), dir, 'siege');
      f.x = gx + dir * (P.half + f.stats.body.w * 0.6);
      if (f.health < h0) stage.world.events.emit('dropgateHeroCrush', { hazard: hz, fighter: f, dir });
    }
  }
}

// down: a wall across the lane (anyone in its strip goes out the nearer side)
function hold(stage, hz, P) {
  for (const f of stage.world.fighters) {
    if (!f.alive || !under(f, hz, P)) continue;
    const gx = gateX(hz, f.z);
    const dir = f.x < gx ? -1 : 1;
    f.x = gx + dir * (P.half + f.stats.body.w * 0.3 + 1);
    if (Math.sign(f.vx) === -dir) f.vx = 0;
  }
}

// Does a drop gate bar a step from (x0, z0) to (x, z)? Yes if (x, z) is under one that isn't
// hung up, unless the step starts under that same gate (then he may walk on out of it).
export function gateBars(stage, x0, z0, x, z) {
  for (const hz of stage.hazards ?? []) {
    if (hz.type !== 'dropgate' || !hz.gate || hz.gate.phase === 'up') continue;
    const half = (hz.half ?? DROPGATE.half) + 14;
    if (Math.abs(x - gateX(hz, z)) < half && Math.abs(x0 - gateX(hz, z0)) >= half) return true;
  }
  return false;
}

// Is the gate down across x (for anything that wants to know, e.g. the AI): true while it's a wall
export function dropGateShut(stage) {
  return stage.hazards.some((hz) => hz.type === 'dropgate' && hz.gate && (hz.gate.phase === 'down' || (hz.gate.phase === 'rise' && hz.gate.drop > 0.6)));
}

export function updateCaltrops(stage, hz) {
  const P = { ...CALTROPS, ...hz };
  for (const f of stage.world.fighters) {
    if (!f.alive || f.entering || f.cinematic || hz.cool.has(f.id) || f.stats.boss) continue;
    if (Math.abs(f.x - hz.x) > hz.w / 2 || f.z < hz.z0 || f.z > hz.z1) continue;
    if (f.h - (f.floor ?? 0) > 4) continue;                       // (over them in the air)
    const lying = f.state === 'knockdown' || f.isDowned;
    const onFoot = f.state === 'walk' || f.state === 'idle' || f.state === 'dodge' && f.fsm.frame > (f.stats.dodge?.iframes ?? 8);
    if (!lying && !onFoot) continue;
    if (f.invincible) { hz.cool.set(f.id, P.cool); continue; }
    if (f.health - P.damage <= 0) { stage.hurt(hz, f, P.damage, f.facing, 'beam'); continue; } // (the last of him: a hazard kill)
    hz.cool.set(f.id, P.cool);
    f.health = Math.max(f.spare || f.immortal ? 1 : 0, f.health - P.damage);
    f.flash = 6;
    if (!lying) f.fsm.change('hitstun', { frames: P.stun });
    stage.world.events.emit('caltrops', { hazard: hz, fighter: f });
  }
}
