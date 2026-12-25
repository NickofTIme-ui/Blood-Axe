// Mage.js — The Mage's kit, as game logic (no drawing; view/MageView.js and
// effects/MageFX.js turn the events into the show). His buttons map to these states
// through stats.states (fighterStates.js stateFor):
//
//   dodge  -> blink   teleport the dodge distance: gone in sparks, re-formed at the far end
//   heavy  -> bolt    CHAIN LIGHTNING: a bolt off the staff that leaps from body to body
//                     (hold heavy to overcharge it)
//   kick   -> force   FORCE BLAST: a cone of invisible force that hurls men backwards
//   magic  -> ward    ARCANE BARRIER: the spiked Earthen Bulwark (combat/Barrier.js)
//   air heavy -> plunge  METEOR DROP (the shared Leap Smash state, combat/Skills.js)
//
// X, X, RT is the UPDRAFT (his launcher) and Y after it the SKYFALL BOLT (his Sunder).
// From the skill tree: THE WAYWALKER (Blink Strike, Long Step, Phase Walk), THE
// EARTHSHAPER (Second Wall, Shatter, Living Rock: combat/Barrier.js) and THE CATACLYSM
// (Live Wire; D-pad down = STONE SPIKES, and with the mana THE TEMPEST).
//
// His staff feeds his lightning (STATIC, kit.static): every staff blow marks the man it
// lands on, and a bolt into a marked man hits hard and forks on at full strength; into an
// unmarked man it's a short zap. His own lightning never touches him (Nick, 2026-11-05:
// the old overload backfire that shocked him is gone). Y, Y, then X brings the charge down through the staff (THUNDER
// STAFF); hold X twirls the staff; sprint + X is the pole-vault kick.
//
// Behind a runner, his finishers (MAGE_FINISHERS) take the place of Ulric's:
//   attack IMPALING SPIRES   heavy ARCANE RUPTURE   kick GATE OF EMBERS
// (STORM JUDGMENT, the old X finisher, is still here but no button starts it: Nick,
// 2026-11-05, wanted X to be something different from his lightning)
// — each for one, two or three runners at once.
//
// Everything that decides an outcome uses the world's dice (World.roll) or none at all,
// so both machines of an online game play it the same.

const kitOf = (f) => f.stats.kit;
const clampX = (w, x) => Math.max(w.bounds.minX, Math.min(w.bounds.maxX, x));
const clampZ = (w, z) => Math.max(w.bounds.minZ, Math.min(w.bounds.maxZ, z));

// Living, hittable enemies of f (not someone already being executed).
function foes(f) {
  return f.world.fighters.filter((e) => e.team !== f.team && e.alive && !e.removeMe &&
    !['executed', 'dead'].includes(e.state));
}

// ---------------------------------------------------------------- static

// The Static marks on a man right now (0 once they've worn off).
export function staticOn(e, frame) {
  const s = e.static;
  return s && frame <= s.until ? s.n : 0;
}

// A staff blow (or anything with `static`) lands: marks added, up to the kit's max.
export function addStatic(by, e, n) {
  const S = by.stats.kit?.static;
  if (!S || !e.alive || e.team === by.team) return;
  const frame = by.world.frame;
  const had = staticOn(e, frame);
  e.static = { n: Math.min(S.max, had + n), until: frame + S.life, by };
  by.world.events.emit('staticMark', { by, target: e, n: e.static.n, max: S.max });
}

// Struck by the lightning: the marks are spent.
function spendStatic(e) { if (e.static) { e.static = null; } }

// ---------------------------------------------------------------- chain lightning

// Who the bolt strikes and how it travels. The first strike is the nearest man ahead of
// the staff; from every body struck it jumps on to the next — first to anyone TOUCHING
// him, then anyone extremely close, then the nearest within reach — and a body can fork
// into more than one jump, so a packed crowd lights up as a web. Every jump starts from
// the body before it (`from`). Returns { hits: [{ t, from, gen, damage }], end }.
export function planChainLightning(f, K, charged = false, level = 0) {
  // a man whose arm the last strike just blew off is left to run (and be finished), not
  // killed by the rest of the same combo: the next bolts pass him by for a moment
  const all = foes(f).filter((e) => !(e.maimedAt != null && f.world.frame - e.maimedAt < 60));
  const C = K.charge;
  const ahead = all
    .map((e) => ({ e, dx: (e.x - f.x) * f.facing, dz: Math.abs(e.z - f.z) }))
    .filter((o) => o.dx >= -8 && o.dx <= K.range && o.dz <= K.depth + Math.max(0, o.dx) * 0.12)
    .sort((a, b) => (a.dx + a.dz * 2) - (b.dx + b.dz * 2) || a.e.id - b.e.id);
  const end = { x: f.x + f.facing * K.range * 0.7, z: f.z, h: 58 };
  if (!ahead.length) return { hits: [], end };
  const mult = charged ? C.damage : 1 + (C.damage - 1) * 0.5 * level;
  const first = ahead[0].e;
  // STATIC: a marked man takes the full strike (more per mark) and the bolt forks on from
  // him; an unmarked one only gets a short zap. An overcharge (Y held) carries its full
  // weight whether he's marked or not (Nick, 2026-11-05: the held bolt had gone weak).
  const S = kitOf(f).static;
  const frame = f.world.frame;
  const marks = (e) => (S ? staticOn(e, frame) : 1);
  const boost = (e) => (!S ? 1 : marks(e) ? 1 + S.perMark * marks(e) : charged ? 1 : S.unmarked.damage);
  const cold = S && !marks(first) && !charged;
  const hits = [{ t: first, from: null, gen: 0, damage: K.damage * mult * boost(first), marks: marks(first) }];
  const used = new Set([first.id]);
  const queue = [hits[0]];
  let left = cold ? S.unmarked.jumps : K.maxJumps + (charged ? C.jumps : 0);
  const forks = cold ? S.unmarked.branches : charged ? C.branches : K.branches;
  while (queue.length && left > 0) {
    const cur = queue.shift();
    const src = cur.t;
    const cands = all
      .filter((e) => !used.has(e.id))
      .map((e) => {
        const dx = e.x - src.x;
        const dz = e.z - src.z;
        const dist = Math.hypot(dx, dz * 1.6);
        const gap = Math.abs(dx) - (e.stats.body.w + src.stats.body.w) / 2;
        const tier = gap <= K.touch && Math.abs(dz) <= 22 ? 0 : dist <= K.close ? 1 : 2;
        return { e, dist, tier };
      })
      .filter((o) => o.dist <= K.radius)
      .sort((a, b) => a.tier - b.tier || a.dist - b.dist || a.e.id - b.e.id);
    for (const o of cands.slice(0, Math.min(forks, left))) {
      const gen = cur.gen + 1;
      const h = { t: o.e, from: src, gen, damage: K.chainDamage * K.falloff ** (gen - 1) * mult * (S && !marks(o.e) && !charged ? 0.7 : boost(o.e)), marks: marks(o.e) };
      hits.push(h);
      queue.push(h);
      used.add(o.e.id);
      left--;
    }
  }
  return { hits, end };
}

function strikeWithLightning(f, hit, K, charged, stage = 1) {
  const t = hit.t;
  if (!t.alive || t.removeMe || t.state === 'executed') return;
  const src = hit.from ?? f;
  const dir = Math.sign(t.x - src.x) || f.facing;
  const C = K.combo;
  const i = stage - 1;
  const down = (charged && K.charge.knockdown) || C.knockdown[i];
  const move = {
    cut: 'shock', fx: 'lightning', noBlood: true, stage,
    // the strike he aims can blow an arm off: a runner to finish (and his finishers need
    // one). A cold first zap can't; a marked one, the heavier strikes and the overcharge can.
    maims: hit.gen !== 0 ? false : charged ? 0.75 : stage === 1 ? (hit.marks ? 0.3 : false) : stage === 2 ? 0.55 : 0.75,
    damage: hit.damage * C.damage[i],
    hitstun: K.hitstun + i * 6,
    hitstop: Math.round((hit.gen === 0 ? C.hitstop[i] : C.hitstop[i] * 0.5) + (charged ? 3 : 0)),
    shake: hit.gen === 0 ? C.shake[i] + (charged ? 3 : 0) : Math.round(C.shake[i] * 0.3),
    knockback: { x: K.knockback * C.knockback[i] * (charged ? 1.4 : 1) * (hit.gen ? 0.6 : 1), y: down ? 300 : 0 },
    knockdown: down,
    breaksGuard: charged || stage === 3,
    guardDamage: 26 + i * 14,
  };
  // THE OVERCHARGE BURST: a full overcharge that would kill a man doesn't just drop him.
  // It hurls him up into the air on the current, holds him there a moment, and then
  // the charge in him lets go and he blows apart (Storms.burst, combat/Storm.js).
  const O = K.charge.burst;
  const held = charged && O && !t.stats.boss && t.team !== f.team && !t.spare && !t.immortal;
  if (held) t.spare = true; // (a blow that would kill him leaves him on 1: see below)
  const before = t.health;
  f.world.combat.resolve(f, t, move, {
    kind: 'magic', fromX: src.x, dir,
    contact: { x: t.x, h: t.h + t.stats.body.h * 0.62 },
  });
  if (t.health < before || !t.alive) t.shock = (charged ? 34 : 24) + i * 10; // he seizes (view)
  if (held) {
    t.spare = false;
    if (t.alive && t.health <= 1 && before > 0) {
      // it would have killed him: up he goes on the current, and the burst comes after
      if (t.state === 'knockdown') t.vh = Math.max(t.vh, O.lift);
      t.shock = 999;
      f.world.storms.burst(f, t, O);
    }
  }
  // the marks carry the whole combo; its last strike (or an overcharge) sets them off
  if (hit.marks && (stage === 3 || charged)) { f.world.events.emit('staticBurst', { by: f, target: t, n: hit.marks }); spendStatic(t); }
  f.world.events.emit('lightningArc', {
    caster: f, from: src === f ? null : src, to: t, gen: hit.gen, charged, index: hit.gen, stage,
  });
}

// ---------------------------------------------------------------- force blast

// Enemies inside the cone in front of him, nearest first.
export function forceTargets(f, K) {
  const half = (K.angle / 2) * Math.PI / 180;
  return foes(f)
    .map((e) => {
      const dx = (e.x - f.x) * f.facing;
      const dz = e.z - f.z;
      return { e, dx, dz, dist: Math.hypot(dx, dz * 1.4) };
    })
    .filter((o) => o.dx >= -12 && o.dist <= K.radius && Math.abs(o.dz) <= Math.tan(half) * Math.max(0, o.dx) + 24 && o.e.air < 130)
    .sort((a, b) => a.dist - b.dist || a.e.id - b.e.id);
}

function releaseForce(f, level = 0) {
  const K0 = kitOf(f).force;
  const C = K0.charge;
  const lerp = (a, b) => a + (b - a) * level;
  // charged: harder, further, wider (level 0 = a tap, 1 = fully held)
  const K = { ...K0, damage: K0.damage * lerp(1, C.damage), knockback: K0.knockback * lerp(1, C.knockback), radius: K0.radius * lerp(1, C.radius) };
  const w = f.world;
  const targets = forceTargets(f, K);
  w.events.emit('forceBlast', { fighter: f, x: f.x, z: f.z, dir: f.facing, radius: K.radius, angle: K.angle, count: targets.length, level });
  for (const { e, dist } of targets) {
    const near = 1 - 0.45 * Math.min(1, dist / K.radius);
    const heavy = (e.stats.boss || e.stats.maxHealth >= K.heavyHealth) && !(level >= 1 && C.floorsBrutes && !e.stats.boss);
    const move = {
      cut: 'crush', fx: 'force', noBlood: true,
      damage: K.damage, hitstun: heavy ? K.staggerFrames : 30, hitstop: Math.round(7 + level * 6), shake: Math.round(6 + level * 6),
      knockback: { x: (heavy ? K.heavyKnockback : K.knockback) * near, y: heavy ? 0 : K.lift * near * lerp(1, 1.3) },
      knockdown: !heavy, bowl: !heavy, breaksGuard: true, guardDamage: 60,
    };
    w.combat.resolve(f, e, move, {
      kind: 'magic', fromX: f.x, dir: f.facing,
      contact: { x: e.x - f.facing * e.stats.body.w * 0.3, h: e.h + e.stats.body.h * 0.55 },
    });
    if (heavy && e.alive && e.state === 'hitstun') e.vx = f.facing * K.heavyKnockback * near;
  }
  // crates and barrels in the cone go too (stage/Stage.js reads propStrike)
  const left = f.facing > 0 ? f.x : f.x - K.radius;
  f.propStrike = { box: { left, right: left + K.radius, bottom: 0, top: 120, z: f.z }, depth: 60, smash: 2, id: w.frame };
}

// ---------------------------------------------------------------- skyfall bolt

// X, X, RT, Y: the bolt out of the sky through the man the Updraft threw up. In the air he
// never survives it (he blows apart up there); on the floor it's a heavy strike. Either
// way a thunderclap where it lands throws down whoever is close under it (Storms.thunder).
function skyfallStrike(f, m, targets) {
  const w = f.world;
  const hit = targets.filter((v) => v.alive && !v.removeMe && !['executed', 'dead'].includes(v.state));
  const spot = hit[0] ?? { x: clampX(w, f.x + f.facing * 70), z: f.z, h: 0, alive: false };
  w.events.emit('skyfallBolt', { caster: f, targets: hit, x: spot.x, z: spot.z, h: spot.h ?? 0 });
  for (const v of hit) {
    const air = !v.grounded && !v.stats.boss && !v.stats.machine && !v.spare && !v.immortal;
    const move = air
      ? { ...m, damage: v.health + 999, unblockable: true, fatality: 'explode', knockback: { x: 0, y: 0 } }
      : { ...m };
    w.combat.resolve(f, v, move, { kind: 'magic', fromX: v.x, dir: Math.sign(v.x - f.x) || f.facing, contact: { x: v.x, h: v.h + v.stats.body.h * 0.55 } });
    v.shock = Math.max(v.shock ?? 0, 40);
  }
  // the thunderclap under it (the men already struck are dead or down: it finds the rest)
  w.storms.thunder(f, spot, { delay: 1, damage: 14, radius: 80 });
}

// ---------------------------------------------------------------- blink strike

// THE WAYWALKER's Blink Strike: every man on the line he blinked through takes a shock.
function blinkStrike(f, from, to, S) {
  const len = Math.hypot(to.x - from.x, to.z - from.z);
  if (len < 1) return;
  for (const e of foes(f)) {
    // how far along the line he is, and how far off it
    const t = ((e.x - from.x) * (to.x - from.x) + (e.z - from.z) * (to.z - from.z)) / (len * len);
    if (t < 0 || t > 1.05) continue;
    const px = from.x + (to.x - from.x) * t; const pz = from.z + (to.z - from.z) * t;
    if (Math.abs(e.x - px) > 30 + e.stats.body.w / 2 || Math.abs(e.z - pz) > 26 || e.air > 90) continue;
    const move = { cut: 'shock', fx: 'lightning', noBlood: true, static: 1, damage: S.damage, hitstun: 30, hitstop: 5, shake: 3, knockback: { x: 90, y: 0 }, guardDamage: 20, breaksGuard: true };
    f.world.combat.resolve(f, e, move, { kind: 'magic', fromX: px, dir: Math.sign(to.x - from.x) || f.facing, contact: { x: e.x, h: e.h + e.stats.body.h * 0.55 } });
    e.shock = Math.max(e.shock ?? 0, 20);
    f.world.events.emit('blinkStrike', { fighter: f, target: e });
  }
}

// How many blinks he has in the air before he lands (Phase Walk: two).
export const airBlinks = (f) => (f.stats.skills?.phaseWalk ? 2 : 1);

// ---------------------------------------------------------------- the cataclysm

// D-pad down with THE CATACLYSM: the Tempest when he has it and the mana, else Stone Spikes.
export function cataclysmState(f) {
  const S = f.stats.skills;
  const K = kitOf(f);
  if (!S?.stoneSpikes || !f.grounded) return null;
  if (S.tempest && f.mana >= K.tempest.cost && !(f.cool.tempest > 0)) return 'tempest';
  if (f.mana >= K.spikes.cost && !(f.cool.spikes > 0)) return 'spikes';
  return null;
}

// Everyone of his enemies the Tempest can reach, nearest first.
function tempestTargets(f, K) {
  return foes(f)
    .filter((e) => Math.abs(e.x - f.x) <= K.range && !e.stats.machine)
    .sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x) || a.id - b.id);
}

// ---------------------------------------------------------------- the air and the run (2026-11-26)

// DOWNBURST: the men under him and just ahead, nearest first.
export function downburstTargets(f, K) {
  return foes(f)
    .map((e) => ({ e, dx: (e.x - f.x) * f.facing, dz: e.z - f.z }))
    .filter((o) => o.dx >= -K.behind && o.dx <= K.reach && Math.abs(o.dz) <= K.depth &&
      o.e.h <= f.h + 30 && f.h - o.e.h <= K.below)
    .sort((a, b) => Math.abs(a.dx) - Math.abs(b.dx) || a.e.id - b.e.id);
}

// The Force Blast driven straight down: the men under it slammed into the floor (a man in
// the air spiked down, to bounce), crates under it smashed.
function releaseDownburst(f, K) {
  const w = f.world;
  const targets = downburstTargets(f, K);
  const floor = f.floor ?? 0;
  w.events.emit('downburst', { fighter: f, x: f.x + f.facing * 24, z: f.z, h: f.h, floor, count: targets.length, reach: K.reach });
  for (const { e } of targets) {
    const heavy = e.stats.boss || e.stats.maxHealth >= kitOf(f).force.heavyHealth;
    const move = {
      cut: 'crush', fx: 'force', noBlood: true, static: K.static, spike: true,
      damage: K.damage, hitstun: heavy ? 26 : 34, hitstop: 8, shake: 8,
      knockback: { x: heavy ? 60 : K.push, y: 0 }, knockdown: !heavy, breaksGuard: true, guardDamage: 50, unblockable: true,
    };
    w.combat.resolve(f, e, move, { kind: 'magic', fromX: f.x, dir: Math.sign(e.x - f.x) || f.facing, contact: { x: e.x, h: e.h + e.stats.body.h * 0.8 } });
  }
  const left = f.x - K.behind * (f.facing > 0 ? 1 : 0) - K.reach * (f.facing > 0 ? 0 : 1);
  f.propStrike = { box: { left, right: left + K.reach + K.behind, bottom: 0, top: 80, z: f.z }, depth: K.depth, smash: 2, id: w.frame };
}

// FALLING BULWARK: the barrier placed from the air; every man under where it lands is
// crushed first (combat/Barrier.js place then moves him off the line, as for any wall).
function dropWall(f, B, D) {
  const w = f.world;
  const k = B[B.kind ?? 'earth'];
  const x = clampX(w, f.x + f.facing * D.distance);
  const crushed = [];
  for (const e of foes(f)) {
    if (Math.abs(e.x - x) > k.thickness / 2 + D.reach || e.air > 140) continue;
    const move = {
      cut: 'crush', fx: 'wallDrop', static: D.static,
      damage: D.damage, hitstun: 40, hitstop: 10, shake: 10,
      knockback: { x: D.push, y: D.lift }, knockdown: true, breaksGuard: true, guardDamage: 80, unblockable: true,
    };
    w.combat.resolve(f, e, move, { kind: 'magic', fromX: x, dir: Math.sign(e.x - x) || f.facing, contact: { x: e.x, h: e.h + e.stats.body.h } });
    crushed.push(e);
  }
  const b = w.barriers.place(f, B.kind ?? 'earth', { ...B, distance: Math.abs(x - f.x) }, { dropped: true });
  w.events.emit('wallDrop', { fighter: f, barrier: b, x, crushed });
  return b;
}

// COMET: every man close to the line from `from` to `to` (and low enough), in the order
// he passes them.
export function cometTargets(f, from, to, K) {
  const len = Math.abs(to.x - from.x) || 1;
  return foes(f)
    .map((e) => ({ e, t: ((e.x - from.x) * Math.sign(to.x - from.x || f.facing)) / len }))
    .filter((o) => o.t >= -0.05 && o.t <= 1.08 && Math.abs(o.e.z - from.z) <= K.width + o.e.stats.body.w * 0.3 && o.e.air <= K.height)
    .sort((a, b) => a.t - b.t || a.e.id - b.e.id);
}

// ---------------------------------------------------------------- the states

// api: helpers from entities/fighterStates.js (handed over, so neither file imports the
// other). Returns the states to add to FIGHTER_STATES.
export function mageStates({ tryActions, stopMoving, friction, faceInput, aimTurn, makeAttackState }) {
  return {
    // BLINK: the body breaks into sparks, is gone, and re-forms the dodge distance away
    // in the input direction. Invulnerable for the dodge's i-frames.
    blink: {
      enter(f) {
        const c = f.controller;
        const d = f.stats.dodge;
        const B = kitOf(f).blink;
        f.spendStamina(d.cost);
        f.blinkChain = f.fsm.prevName === 'blink' ? (f.blinkChain ?? 0) + 1 : 0; // (Phase Walk's second)
        let dx = c.moveX;
        let dz = c.moveZ;
        if (!dx && !dz) dx = f.facing; // no direction held: forward
        const len = Math.hypot(dx, dz);
        const ux = dx / len;
        const uz = dz / len;
        if (Math.abs(ux) > 0.2) f.facing = Math.sign(ux);
        f.blinkFrom = { x: f.x, z: f.z };
        f.blinkTo = { x: clampX(f.world, f.x + ux * B.distance), z: clampZ(f.world, f.z + uz * B.distance * 0.6) };
        // never into a wall: pulled back along the line until he fits (stage/Terrain.js).
        // Over a pit or up onto a ledge he can clear from where he is, he goes.
        const T = f.world.terrain;
        if (T) {
          const from = { x: f.x, z: f.z };
          const to = { ...f.blinkTo };
          for (let k = 1; k <= 12 && T.wallAt(f.blinkTo.x, f.blinkTo.z, f.h); k++) {
            f.blinkTo = { x: to.x + (from.x - to.x) * (k / 12), z: to.z + (from.z - to.z) * (k / 12) };
          }
        }
        f.blinkDir = Math.abs(uz) > Math.abs(ux) * 1.2 ? (uz < 0 ? 'up' : 'down') : 'side';
        f.blinkGone = false;
        f.blinkAir = !f.grounded; // blinked out of a jump: he stays at that height through it
        f.invincible = true;
        stopMoving(f);
        f.world.events.emit('blinkOut', { fighter: f, x: f.x, z: f.z, to: f.blinkTo });
      },
      update(f, frame) {
        const d = f.stats.dodge;
        const B = kitOf(f).blink;
        stopMoving(f);
        if (f.blinkAir && f.air > 0) f.vh = f.stats.gravity / 60; // (held at that height: no fall while blinking)
        f.invincible = frame <= d.iframes;
        if (frame === B.vanishAt) f.blinkGone = true;
        if (frame < B.actFrom) f.controller.keep('attack', frame); // (attack pressed anywhere in the blink comes out of it)
        if (frame === B.arriveAt) {
          f.x = f.blinkTo.x;
          f.z = f.blinkTo.z;
          f.blinkGone = false;
          f.world.events.emit('blinkIn', { fighter: f, x: f.x, z: f.z, from: f.blinkFrom });
          if (f.stats.skills?.blinkStrike) blinkStrike(f, f.blinkFrom, f.blinkTo, f.stats.skills.blinkStrike);
        }
        if (f.blinkAir && f.air > 0) {
          // in the air: re-formed, he drops again (an air chop is the only thing he can do up there)
          if (frame >= B.actFrom && f.controller.consume('attack') && f.stats.moves.air) { f.vh = 0; return f.fsm.change('airAttack'); }
          // PHASE WALK: a second blink straight out of the first
          if (frame >= B.actFrom && (f.airBlinks ?? 0) + 1 < airBlinks(f) && f.stamina >= d.cost && f.controller.consume('dodge')) {
            f.airBlinks = (f.airBlinks ?? 0) + 1;
            return f.fsm.change('blink');
          }
          if (frame >= d.duration + d.recovery) { f.vh = 0; f.airBlinks = (f.airBlinks ?? 0) + 1; f.airBlinked = f.airBlinks >= airBlinks(f); f.fsm.change('jump'); }
          return;
        }
        // (PHASE WALK: on the ground, a second blink can come straight out of the first)
        const next = ['attack', 'heavy', 'kick', 'magic', 'block', 'jump'];
        if (f.stats.skills?.phaseWalk && f.blinkChain < 1) next.unshift('dodge');
        if (frame >= B.actFrom && tryActions(f, next)) return;
        if (frame >= d.duration + d.recovery) f.fsm.change('idle');
      },
      exit(f) {
        // cut short before he re-formed (a hit can't land on him, but a finisher or a
        // stage reset can end it): he arrives anyway, never left invisible
        if (f.blinkGone && f.blinkTo) { f.x = f.blinkTo.x; f.z = f.blinkTo.z; }
        f.blinkGone = false;
        const B = kitOf(f).blink;
        if (B.cooldown) f.cool.blink = B.cooldown;
      },
    },

    // CHAIN LIGHTNING. The staff is raised and charged through the cast's startup; if
    // heavy is still held when it's ready he keeps charging (the overcharge) until it's
    // released or full. Then the bolt fires and leaps on through the crowd, one
    // generation of jumps every few frames.
    bolt: {
      enter(f, p) {
        stopMoving(f);
        faceInput(f);
        const K = kitOf(f).bolt;
        f.boltStage = p?.stage ?? 1;
        const base = f.stats.moves.heavy;
        // a follow-up strike comes out quicker (the staff is already up)
        const m = f.boltStage > 1 ? { ...base, startup: K.combo.startup } : base;
        f.startMove(m);
        // the cast pays the full cost; each follow-up strike pays its combo cost
        const cost = f.boltStage === 1 ? (m.manaCost ?? 0) : (K.combo.manaCost?.[f.boltStage - 1] ?? 0);
        f.mana = Math.max(0, f.mana - cost);
        f.boltHeld = true;
        f.boltCharge = 0;
        f.boltFired = 0;
        f.bolt = null;
        f.world.events.emit('attackStart', { fighter: f, state: 'bolt', move: m });
      },
      update(f, frame) {
        const m = f.move;
        const K = kitOf(f).bolt;
        const c = f.controller;
        friction(f, 0.7);
        if (!f.boltFired) {
          aimTurn(f); // (turn to aim it until it goes off)
          if (!c.isDown('heavy')) f.boltHeld = false;
          for (const win of m.cancels ?? []) {
            if (frame <= m.startup && frame >= win.from && frame <= win.to && tryActions(f, win.into)) return;
          }
          if (frame < m.startup) return;
          // overcharge: still holding when the cast is ready
          if (f.boltHeld && f.boltCharge < K.charge.maxFrames) {
            if (f.boltCharge === 0) f.world.events.emit('boltCharge', { fighter: f });
            f.boltCharge++;
            if (f.boltCharge === K.charge.fullFrames) f.world.events.emit('boltChargeFull', { fighter: f });
            return;
          }
          const level = Math.min(1, f.boltCharge / K.charge.fullFrames);
          const charged = level >= 1;
          const plan = planChainLightning(f, K, charged, level);
          f.bolt = { plan, charged, at: frame, done: new Set() };
          f.boltFired = frame;
          f.world.events.emit('boltCast', { fighter: f, charged, level, plan, end: plan.end, stage: f.boltStage });
          // THUNDERHEAD (Stormcaller): a full overcharge calls a strike down on its first man
          if (charged && plan.hits.length && f.stats.skills?.thunderhead) f.world.storms.thunder(f, plan.hits[0].t, f.stats.skills.thunderhead);
          if (plan.hits.length) f.hitstop = (charged ? 6 : 3) + f.boltStage; // the kick of the release
        }
        // each generation of jumps a few frames after the last
        const b = f.bolt;
        for (const h of b.plan.hits) {
          if (b.done.has(h) || frame < b.at + h.gen * K.jumpFrames) continue;
          b.done.add(h);
          strikeWithLightning(f, h, K, b.charged, f.boltStage);
          // STATIC CHARGE (Stormcaller): the combo's 3rd strike leaves a field where it hit
          if (f.boltStage === 3 && h.gen === 0 && f.stats.skills?.staticCharge) f.world.storms.field(f, h.t.x, h.t.z, f.stats.skills.staticCharge);
        }
        const since = frame - f.boltFired;
        // the next strike of the three
        const W = K.combo.window;
        if (f.boltStage < 3 && since >= W[0] && since <= W[1] && f.mana >= (K.combo.manaCost?.[f.boltStage] ?? 0) && c.consume('heavy')) return f.fsm.change('bolt', { stage: f.boltStage + 1 });
        // Y, Y, then X: THUNDER STAFF (the charge brought down through the staff)
        const T = f.stats.moves.thunder;
        if (T && f.boltStage === 2 && since >= W[0] && since <= W[1] && f.mana >= (T.manaCost ?? 0) && c.consume('attack')) return f.fsm.change('thunder');
        if (since >= m.recovery - 10 && tryActions(f, ['dodge'])) return;
        if (since >= m.recovery) f.fsm.change('idle');
      },
      exit(f) { f.activeAttack = null; },
    },

    // FORCE BLAST: coil, then a violent shove of the open hand; the cone in front erupts.
    force: {
      enter(f) {
        stopMoving(f);
        faceInput(f);
        f.startMove(f.stats.moves.kick);
        f.mana = Math.max(0, f.mana - (f.move.manaCost ?? 0));
        f.cool.force = kitOf(f).force.cooldown;
        f.world.events.emit('attackStart', { fighter: f, state: 'force', move: f.move });
      },
      update(f, frame) {
        const m = f.move;
        const C = kitOf(f).force.charge;
        friction(f, 0.7);
        f.propStrike = null;
        if (frame === 1) { f.forceHeld = true; f.forceCharge = 0; f.forceAt = 0; }
        if (!f.forceAt) aimTurn(f); // (turn to aim it while it winds up and charges)
        if (!f.controller.isDown('kick')) f.forceHeld = false;
        if (!f.forceAt) {
          if (frame < m.startup) { f.vx = -f.facing * 40; return; } // settles back into the push
          // still holding: building it up (released, or full = it goes)
          if (f.forceHeld && f.forceCharge < C.maxFrames) {
            if (f.forceCharge === 0) f.world.events.emit('forceCharge', { fighter: f });
            f.forceCharge++;
            if (f.forceCharge === C.fullFrames) f.world.events.emit('forceChargeFull', { fighter: f });
            return;
          }
          f.forceAt = frame;
          releaseForce(f, Math.min(1, f.forceCharge / C.fullFrames));
        }
        const since = frame - f.forceAt + m.startup + 1; // (frame numbers as if it had gone at once)
        for (const win of m.cancels ?? []) {
          if (since >= win.from && since <= win.to && tryActions(f, win.into)) return;
        }
        if (since >= m.startup + m.active + m.recovery) f.fsm.change('idle');
      },
      exit(f) { f.propStrike = null; },
    },

    // TAP FORWARD + X: the lantern jab (an ordinary swing: moves.jab)
    jab: makeAttackState('jab'),
    // SPRINT + X is the shared 'shoulder' state with his own move (the pole-vault kick)

    // Y, Y, X: THUNDER STAFF. A swing like any other, with the lightning in it: every man
    // it lands on has his Static set off as if a bolt had struck him.
    thunder: (() => {
      const base = makeAttackState('thunder');
      return {
        ...base,
        enter(f) {
          base.enter(f);
          f.mana = Math.max(0, f.mana - (f.move.manaCost ?? 0));
        },
      };
    })(),

    // X, X, RT: the UPDRAFT, an ordinary swing that costs mana (its Y follow-up: 'skyfall')
    updraft: (() => {
      const base = makeAttackState('updraft');
      return { ...base, enter(f) { base.enter(f); f.mana = Math.max(0, f.mana - (f.move.manaCost ?? 0)); } };
    })(),

    // X, X, RT, Y: the SKYFALL BOLT. The men the Updraft threw (still that swing's hit
    // list) are the ones the sky strikes, once the staff has pointed up at them.
    skyfall: {
      enter(f) {
        const launched = f.attackInfo?.hitList ?? new Set(); // (still the updraft's swing)
        f.skyTargets = f.world.fighters.filter((v) => launched.has(v.id) && v.alive);
        stopMoving(f);
        const v = f.skyTargets[0];
        if (v) f.facing = Math.sign(v.x - f.x) || f.facing;
        f.startMove(f.stats.moves.skyfall);
        f.mana = Math.max(0, f.mana - (f.move.manaCost ?? 0));
        f.skyStruck = 0;
        f.world.events.emit('attackStart', { fighter: f, state: 'skyfall', move: f.move });
        f.world.events.emit('skyfallCall', { fighter: f, targets: f.skyTargets });
      },
      update(f, frame) {
        const m = f.move;
        friction(f, 0.7);
        // (the men he threw hang near the top while the sky gathers: they fall slower)
        if (!f.skyStruck) for (const v of f.skyTargets) if (v.alive && !v.grounded && v.vh < 0) v.vh *= 0.8;
        if (!f.skyStruck && frame >= m.startup) {
          f.skyStruck = frame;
          skyfallStrike(f, m, f.skyTargets);
        }
        for (const win of m.cancels ?? []) {
          if (f.skyStruck && frame >= win.from && frame <= win.to && tryActions(f, win.into)) return;
        }
        if (frame >= m.startup + m.active + m.recovery) f.fsm.change('idle');
      },
      exit(f) { f.skyTargets = []; },
    },

    // DOWNBURST (kick in the air): he hangs a beat, then drives the force down under him;
    // the blast throws him back up into a short hang. Then he falls as from any jump.
    downburst: {
      enter(f) {
        const K = kitOf(f).downburst;
        f.burstUsed = true;
        f.cool.downburst = K.cooldown;
        f.mana = Math.max(0, f.mana - K.manaCost);
        f.jumpHeld = false;
        f.vx *= 0.3; f.vz = 0;
        f.burstAt = 0;
        f.world.events.emit('attackStart', { fighter: f, state: 'downburst' });
      },
      update(f, frame) {
        const K = kitOf(f).downburst;
        f.propStrike = null;
        if (!f.burstAt) {
          f.vh = f.stats.gravity / 60; // (held at that height while it winds up)
          if (frame >= K.startup) {
            f.burstAt = frame;
            releaseDownburst(f, K);
            f.vh = K.rebound;
          }
          return;
        }
        if (f.grounded && frame > f.burstAt + 1) { f.world.events.emit('jumpLand', { fighter: f }); return f.fsm.change('idle'); }
        if (frame >= f.burstAt + K.recovery) f.fsm.change('jump');
      },
      exit(f) { f.propStrike = null; },
    },

    // FALLING BULWARK (magic in the air): the staff swung down at the floor ahead and the
    // wall comes down out of the sky onto whoever is there.
    wardDrop: {
      enter(f) {
        f.wallDropped = true;
        f.mana = Math.max(0, f.mana - f.stats.spell.cost);
        f.jumpHeld = false;
        f.vx *= 0.3; f.vz = 0;
        f.wardPlaced = 0;
        f.world.events.emit('wardStart', { fighter: f, air: true });
      },
      update(f, frame) {
        const B = kitOf(f).barrier;
        const D = kitOf(f).wardDrop;
        if (!f.wardPlaced) {
          f.vh = f.stats.gravity / 60; // (hung there while he calls it down)
          if (frame >= D.castAt) {
            dropWall(f, B, D);
            f.cool.ward = B.cooldown;
            f.wardPlaced = frame;
            f.world.events.emit('wardSlam', { fighter: f, kind: B.kind ?? 'earth', air: true });
          }
          return;
        }
        if (f.grounded) { f.world.events.emit('jumpLand', { fighter: f }); return f.fsm.change('idle'); }
        if (frame >= f.wardPlaced + D.recovery) f.fsm.change('jump');
      },
    },

    // SPRINT + Y: the COMET. Gathered for the startup, then he IS the lightning: a streak
    // down the lane (untouchable, through bodies) that shocks every man on the line as he
    // passes, then re-forms at the end of it and skids out of it.
    comet: {
      enter(f) {
        const m = f.stats.moves.comet;
        const K = kitOf(f).comet;
        stopMoving(f);
        faceInput(f);
        f.startMove(m);
        f.mana = Math.max(0, f.mana - (m.manaCost ?? 0));
        f.cool.comet = K.cooldown;
        f.sprinting = false;
        const w = f.world;
        let to = { x: clampX(w, f.x + f.facing * K.distance), z: f.z };
        // never into a wall: pulled back along the line until he fits (stage/Terrain.js)
        const T = w.terrain;
        if (T) {
          const full = to.x;
          for (let k = 1; k <= 12 && T.wallAt(to.x, to.z, f.h); k++) to = { x: full + (f.x - full) * (k / 12), z: f.z };
        }
        f.cometFrom = { x: f.x, z: f.z };
        f.cometTo = to;
        f.cometHit = new Set();
        f.cometList = cometTargets(f, f.cometFrom, to, K).map((o) => o.e);
        w.events.emit('attackStart', { fighter: f, state: 'comet', move: m });
        w.events.emit('cometCall', { fighter: f, from: f.cometFrom, to });
      },
      update(f, frame) {
        const m = f.move;
        const K = kitOf(f).comet;
        const go = frame - m.startup; // frames into the streak
        f.invincible = go >= -2 && go <= K.frames + 2;
        if (go < 0) { friction(f, 0.6); return; }
        if (go <= K.frames) {
          // along the line, a little faster at the start
          const u = 1 - (1 - go / K.frames) ** 2;
          const x = f.cometFrom.x + (f.cometTo.x - f.cometFrom.x) * u;
          f.vx = 0; f.vz = 0;
          f.x = x;
          f.cometGone = go < K.frames;
          if (go === 0) f.world.events.emit('cometGo', { fighter: f, from: f.cometFrom, to: f.cometTo });
          // shock every man he has just passed (in the order he meets them)
          for (const e of f.cometList) {
            if (f.cometHit.has(e.id) || !e.alive || e.removeMe) continue;
            if ((e.x - f.x) * f.facing > 4) continue;
            f.cometHit.add(e.id);
            f.world.combat.resolve(f, e, m, { kind: 'magic', fromX: e.x - f.facing * 20, dir: f.facing, contact: { x: e.x, h: e.h + e.stats.body.h * 0.55 } });
            if (e.alive) e.shock = Math.max(e.shock ?? 0, 28);
            f.world.events.emit('cometHit', { fighter: f, target: e });
          }
          if (go === K.frames) {
            f.cometGone = false;
            f.vx = f.facing * 260; // he comes out of it skidding
            f.world.events.emit('cometArrive', { fighter: f, x: f.x, z: f.z, hits: f.cometHit.size });
          }
          return;
        }
        friction(f, 0.82);
        const since = frame - m.startup - K.frames;
        for (const win of m.cancels ?? []) {
          if (frame >= win.from && frame <= win.to && tryActions(f, win.into)) return;
        }
        if (since >= m.recovery) f.fsm.change('idle');
      },
      exit(f) {
        // cut short (a finisher, a stage reset): he always ends up whole, at the line's end
        if (f.cometGone && f.cometTo) { f.x = f.cometTo.x; f.z = f.cometTo.z; }
        f.cometGone = false;
        f.invincible = false;
        f.cometList = [];
      },
    },

    // STONE SPIKES (THE CATACLYSM, D-pad down): the staff driven into the floor, and the
    // spikes burst out along the ground ahead (combat/Storm.js 'spikes' runs them).
    spikes: {
      enter(f) {
        const K = kitOf(f).spikes;
        stopMoving(f);
        faceInput(f);
        f.mana = Math.max(0, f.mana - K.cost);
        f.cool.spikes = K.cooldown;
        f.spikesAt = 0;
        f.world.events.emit('spikesStart', { fighter: f });
      },
      update(f, frame) {
        const K = kitOf(f).spikes;
        friction(f, 0.7);
        if (!f.spikesAt) aimTurn(f);
        if (!f.spikesAt && frame >= K.startup) {
          f.spikesAt = frame;
          f.world.storms.spikes(f, K);
        }
        if (f.spikesAt && frame >= f.spikesAt + 8 && tryActions(f, ['dodge'])) return;
        if (frame >= K.startup + K.recovery) f.fsm.change('idle');
      },
    },

    // THE TEMPEST (THE CATACLYSM's last, D-pad down with the mana): he rises with the staff
    // held up, nothing can touch him, the sky goes black, and the lightning comes down on
    // every man in reach, wave after wave (each strike a Storms.thunder).
    tempest: {
      enter(f) {
        const K = kitOf(f).tempest;
        stopMoving(f);
        f.mana = Math.max(0, f.mana - K.cost);
        f.cool.tempest = K.cooldown;
        f.invincible = true;
        f.world.events.emit('tempestStart', { fighter: f, frames: K.startup + K.waves * K.waveGap + 20 });
      },
      update(f, frame) {
        const K = kitOf(f).tempest;
        f.vx = 0; f.vz = 0;
        f.invincible = true;
        for (let wv = 0; wv < K.waves; wv++) {
          if (frame !== K.startup + wv * K.waveGap) continue;
          tempestTargets(f, K).forEach((e, i) => f.world.storms.thunder(f, e, { delay: 2 + i * K.step, damage: K.damage, radius: K.radius }));
          f.world.events.emit('tempestWave', { fighter: f, wave: wv });
        }
        if (frame >= K.startup + (K.waves - 1) * K.waveGap + K.recovery) f.fsm.change('idle');
      },
      exit(f) { f.invincible = false; f.world.events.emit('tempestEnd', { fighter: f }); },
    },

    // HOLD X: the STAFF TWIRL. The staff spins in front of him: a fresh hit every few
    // frames while it's held (he can creep along), arrows glance off it, and letting go
    // (or running out of breath) cracks it out in one last blow that throws them.
    twirl: {
      enter(f) {
        stopMoving(f);
        faceInput(f);
        f.twirlNext = 1;
        f.move = null;
        f.activeAttack = null;
        f.twirling = true;
        f.world.events.emit('twirlStart', { fighter: f });
      },
      update(f, frame) {
        const W = kitOf(f).twirl;
        const c = f.controller;
        f.vx = c.moveX * f.stats.walkSpeed * W.speed;
        f.vz = c.moveZ * f.stats.depthSpeed * W.speed;
        // a fresh blow every `every` frames (each a new swing, so it can hit again)
        if (frame >= f.twirlNext) {
          f.startMove(f.stats.moves.twirl);
          f.twirlNext = frame + W.every;
          f.world.events.emit('twirlHit', { fighter: f, n: Math.floor(frame / W.every) });
        }
        const since = frame - (f.twirlNext - W.every);
        f.activeAttack = since < (f.stats.moves.twirl.active ?? 4) ? f.attackInfo : null;
        if (tryActions(f, ['dodge', 'block'])) return;
        if ((!c.isDown('attack') && frame >= W.minFrames) || frame >= W.maxFrames) f.fsm.change('twirlEnd');
      },
      exit(f) { f.twirling = false; f.activeAttack = null; },
    },
    twirlEnd: makeAttackState('twirlEnd'),

    // ARCANE BARRIER: the staff comes up, slams down, and the Earthen Bulwark erupts.
    ward: {
      enter(f) {
        stopMoving(f);
        faceInput(f);
        f.mana = Math.max(0, f.mana - f.stats.spell.cost);
        f.wardKind = null;
        f.wardAt = 0;
        f.wardPlaced = 0;
        f.world.events.emit('wardStart', { fighter: f });
      },
      update(f, frame) {
        const B = kitOf(f).barrier;
        friction(f, 0.7);
        if (!f.wardKind) {
          f.wardKind = B.kind ?? 'earth';
          f.wardAt = frame;
          f.world.events.emit('wardChoose', { fighter: f, kind: f.wardKind });
        }
        if (!f.wardPlaced) aimTurn(f); // (which side the wall goes up on, until it erupts)
        if (!f.wardPlaced && frame >= f.wardAt + B.castAt) {
          f.world.barriers.place(f, f.wardKind, B);
          f.cool.ward = B.cooldown;
          f.wardPlaced = frame;
          f.world.events.emit('wardSlam', { fighter: f, kind: f.wardKind });
        }
        if (f.wardPlaced) {
          if (frame >= f.wardPlaced + 6 && tryActions(f, ['dodge'])) return;
          if (frame >= f.wardPlaced + B.recovery) f.fsm.change('idle');
        }
      },
    },
  };
}

// ---------------------------------------------------------------- finishers

// Timelines in game frames. `at` beats per victim run i frames apart (`step`).
export const MAGE_FINISHERS = {
  // the runner is seized by lightning where he stands, the storm gathers on the staff
  // and a colossal bolt falls on him — then forks through every other marked runner
  storm: { total: 108, lock: 5, gather: 20, strike: 52, step: 4, release: 82 },
  // pulled back through the air, held in a cage of runes, crushed, and burst
  rupture: { total: 132, pull: 6, pullFrames: 16, cage: 30, crush: 54, burst: 92, step: 6 },
  // IMPALING SPIRES (X): he drives the staff into the floor, the ground splits towards
  // them, and a spire of black stone bursts up under each runner, through him, and hoists
  // him high; he hangs there, twitching, bleeding down the stone; then the Mage closes his
  // fist and the spires burst into rubble, dropping what's left of them.
  // (Nick, 2026-11-24: it tied him up too long. His part plays 40% faster (slam 14 -> 10,
  // erupt 30 -> 21, step 7 -> 5) and he's free `free` frames after the last spire, while
  // the runners hang on their own until the shatter (hang = frames from the first spire
  // to the shatter); total = when the last of them is down.)
  spires: { total: 109, slam: 10, erupt: 21, step: 5, rise: 7, height: 78, hang: 78, shatter: 99, drop: 10, free: 12 },
  // he blinks into their path, slams the staff, sigils open under them, and the gate burns
  embers: { total: 116, vanish: 3, arrive: 10, slam: 22, erupt: 42, step: 4, release: 80 },
};
export const isMageFinisher = (kind) => !!MAGE_FINISHERS[kind];

function mageKill(f, v, kind, dir, fatality = 'none') {
  const e = {
    attacker: f, defender: v, dir, kind: 'magic', finisher: kind,
    move: { cut: kind === 'storm' ? 'shock' : kind === 'embers' ? 'fire' : kind === 'spires' ? 'pierce' : 'crush', damage: v.stats.maxHealth, hitstop: 10 },
    x: v.x, z: v.z, h: v.h + v.stats.body.h * 0.6, damage: v.stats.maxHealth, fatality,
  };
  v.fatality = fatality;
  f.world.events.emit('kill', e);
}

function beat(f, ex, type, v, extra = {}) {
  f.world.events.emit('finisherBeat', { attacker: f, victim: v, kind: ex.kind, type, dir: f.facing, targets: ex.targets, index: ex.targets.indexOf(v), ...extra });
}

// Fire each beat once.
function once(ex, key, frame, at, fn) {
  if (frame >= at && !ex.fired.has(key)) { ex.fired.add(key); fn(); }
}

// Runners keep stumbling on (slowing) until the mage stops them.
function runOn(f, ex, frame, until) {
  const b = f.world.bounds;
  for (const v of ex.targets) {
    v.execRun = false;
    if (frame < until && v.health > 0 && v.execVx) {
      const k = Math.max(0.25, 1 - frame / until);
      v.x = Math.max(b.minX, Math.min(b.maxX, v.x + (v.execVx / 60) * k));
      v.execRun = true;
    }
  }
}

// A runner on a spire (IMPALING SPIRES): shot up it, a slow sag down it under his own
// weight, then at the shatter he drops with the rubble. Kept on the world's clock, so it
// plays the same whether the Mage is still standing over him or has moved on (then the
// runner's own 'executed' state calls this, via v.spireHang). One shatter for all of them.
export function spireHold(v, hang) {
  const F = MAGE_FINISHERS.spires;
  const now = v.world.frame;
  const t = now - v.spirePin.at;
  const end = hang.shatterAt ?? Infinity;
  const up = Math.min(1, t / F.rise);
  const sag = Math.max(0, Math.min(now, end) - v.spirePin.at - F.rise) * 0.06;
  const fall = now >= end ? Math.min(1, (now - end) / F.drop) : 0;
  v.liftH = Math.max(0, (F.height * (1 - (1 - up) ** 3) - sag) * (1 - fall * fall));
  if (now >= end && !hang.shattered) {
    hang.shattered = true;
    const f = hang.by;
    f.world.events.emit('finisherBeat', { attacker: f, victim: hang.targets[0], kind: 'spires', type: 'spiresShatter', dir: f.facing, targets: hang.targets, index: 0 });
  }
  if (now >= end + F.drop) { v.liftH = 0; v.execRelease = { dead: true }; }
}

export function mageFinisherStart(f, ex) {
  const F = MAGE_FINISHERS[ex.kind];
  ex.total = F.total;
  f.facing = Math.sign(ex.targets[0].x - f.x) || f.facing;
  ex.mage = true;
}

export function runMageFinisher(f, ex, frame) {
  const F = MAGE_FINISHERS[ex.kind];
  const T = ex.targets;
  const w = f.world;
  f.invincible = true;
  f.vx = 0; f.vz = 0;

  if (ex.kind === 'storm') {
    runOn(f, ex, frame, F.lock);
    once(ex, 'lock', frame, F.lock, () => {
      for (const v of T) { v.execRun = false; v.shock = 999; }
      beat(f, ex, 'stormLock', T[0]);
    });
    if (frame >= F.lock) {
      // held up off his heels by the current, trembling
      for (const v of T) if (v.state === 'executed' && !ex.fired.has(`strike${T.indexOf(v)}`)) v.liftH = Math.min(7, (frame - F.lock) * 0.4);
    }
    once(ex, 'gather', frame, F.gather, () => beat(f, ex, 'stormGather', T[0]));
    T.forEach((v, i) => once(ex, `strike${i}`, frame, F.strike + i * F.step, () => {
      v.health = 0;
      v.liftH = 0;
      f.hitstop = v.hitstop = i === 0 ? 7 : 3;
      beat(f, ex, 'stormStrike', v, { from: i === 0 ? null : T[i - 1], main: i === 0 });
      mageKill(f, v, 'storm', Math.sign(v.x - f.x) || f.facing);
    }));
    once(ex, 'release', frame, F.release, () => {
      for (const v of T) { v.shock = 0; v.execRelease = { vx: (Math.sign(v.x - f.x) || f.facing) * 60, vh: 160 }; }
      beat(f, ex, 'stormRelease', T[0]);
    });
  } else if (ex.kind === 'rupture') {
    once(ex, 'pull', frame, F.pull, () => {
      ex.spots = T.map((v, i) => {
        // clearly apart: the first straight ahead, the others above and below him
        const off = [[96, 0], [150, -34], [150, 34]][i] ?? [150 + i * 20, 0];
        return { from: { x: v.x, z: v.z }, x: clampX(w, f.x + f.facing * off[0]), z: clampZ(w, f.z + off[1]), lift: 46 + i * 10 };
      });
      for (const v of T) v.execRun = false;
      beat(f, ex, 'rupturePull', T[0]);
    });
    if (ex.spots && frame >= F.pull) {
      const t = Math.min(1, (frame - F.pull) / F.pullFrames);
      const e = 1 - (1 - t) ** 3; // yanked: fast, then caught dead in the air
      T.forEach((v, i) => {
        if (v.state !== 'executed' || ex.fired.has(`burst${i}`)) return;
        const s = ex.spots[i];
        v.x = s.from.x + (s.x - s.from.x) * e;
        v.z = s.from.z + (s.z - s.from.z) * e;
        // a little bob in the cage, held tighter as it closes
        const crush = frame >= F.crush ? Math.min(1, (frame - F.crush) / (F.burst - F.crush)) : 0;
        v.liftH = s.lift * e + Math.sin(frame * 0.18 + i) * 2 * (1 - crush);
        v.ruptureCrush = crush;
      });
    } else runOn(f, ex, frame, F.pull);
    once(ex, 'cage', frame, F.cage, () => beat(f, ex, 'ruptureCage', T[0]));
    once(ex, 'crush', frame, F.crush, () => beat(f, ex, 'ruptureCrush', T[0]));
    T.forEach((v, i) => once(ex, `burst${i}`, frame, F.burst + i * F.step, () => {
      v.health = 0;
      f.hitstop = i === T.length - 1 ? 6 : 2;
      beat(f, ex, 'ruptureBurst', v, { last: i === T.length - 1 });
      mageKill(f, v, 'rupture', Math.sign(v.x - f.x) || f.facing, 'explode');
      v.execRelease = { dead: true };
    }));
  } else if (ex.kind === 'spires') {
    runOn(f, ex, frame, F.slam);
    once(ex, 'slam', frame, F.slam, () => {
      for (const v of T) { v.execRun = false; v.execFlinch = true; }
      ex.hang = { by: f, targets: T, shatterAt: null, shattered: false };
      beat(f, ex, 'spiresSlam', T[0]);
    });
    T.forEach((v, i) => {
      once(ex, `erupt${i}`, frame, F.erupt + i * F.step, () => {
        v.health = 0;
        v.execFlinch = false;
        v.spirePin = { at: w.frame, x: v.x, z: v.z };
        if (ex.hang.shatterAt == null) ex.hang.shatterAt = w.frame + F.hang;
        f.hitstop = i === 0 ? 6 : 2;
        beat(f, ex, 'spiresErupt', v, { main: i === 0 });
        mageKill(f, v, 'spires', Math.sign(v.x - f.x) || f.facing);
      });
      if (v.spirePin && v.state === 'executed') spireHold(v, ex.hang);
    });
    // his part is done: he pulls the staff free and moves on; the stone holds them
    if (frame >= F.erupt + (T.length - 1) * F.step + F.free) {
      for (const v of T) if (v.state === 'executed' && v.spirePin) v.spireHang = ex.hang;
      return f.fsm.change('idle');
    }
  } else if (ex.kind === 'embers') {
    runOn(f, ex, frame, F.slam);
    once(ex, 'vanish', frame, F.vanish, () => {
      f.blinkGone = true;
      beat(f, ex, 'embersVanish', T[0], { x: f.x, z: f.z });
    });
    once(ex, 'arrive', frame, F.arrive, () => {
      // right in the lead runner's path, facing him
      const v = T[0];
      const run = Math.sign(v.execVx) || v.facing;
      const from = { x: f.x, z: f.z };
      f.x = clampX(w, v.x + run * 84);
      if (Math.abs(f.x - v.x) < 50) f.x = clampX(w, v.x - run * 84); // a wall in the way: the other side
      f.z = v.z;
      f.facing = Math.sign(v.x - f.x) || -run;
      f.blinkGone = false;
      beat(f, ex, 'embersArrive', v, { x: f.x, z: f.z, from });
    });
    once(ex, 'slam', frame, F.slam, () => {
      for (const v of T) { v.execRun = false; v.execFlinch = true; }
      beat(f, ex, 'embersSlam', T[0]);
    });
    T.forEach((v, i) => once(ex, `erupt${i}`, frame, F.erupt + i * F.step, () => {
      v.health = 0;
      v.execFlinch = false;
      f.hitstop = i === 0 ? 4 : 0;
      beat(f, ex, 'embersErupt', v, { main: i === 0 });
      mageKill(f, v, 'embers', Math.sign(v.x - f.x) || f.facing);
    }));
    once(ex, 'release', frame, F.release, () => {
      for (const v of T) v.execRelease = { burn: true, dir: Math.sign(v.x - f.x) || f.facing };
      beat(f, ex, 'embersRelease', T[0]);
    });
  }
  if (frame >= ex.total) f.fsm.change('idle');
}
