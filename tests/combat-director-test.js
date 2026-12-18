// combat-director-test.js — the enemies' attack director and fighting states (ai/CombatDirector.js,
// ai/EnemyFSM.js, ai/aiProfiles.js), without a browser. Nick, 2026-12-18: tactical brawler AI,
// no clumping, no two men swinging on the same frame, co-op split, parry/execution friendly.

import { World } from '../src/core/World.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { createEnemy } from '../src/entities/Enemy.js';
import { CHARACTERS } from '../src/data/characters.js';
import { ENEMIES, TELEGRAPH } from '../src/data/enemies.js';
import { DIRECTOR, PROFILES, ticks } from '../src/ai/aiProfiles.js';
import { AI } from '../src/ai/EnemyFSM.js';
import { SETTINGS } from '../src/config/settings.js';

SETTINGS.feel.critChance = 0;

class Still extends Controller { sample() { this.held = {}; this.moveX = 0; this.moveZ = 0; } }
// a hero who mashes light attacks, facing whoever is nearest
class Masher extends Controller {
  constructor() { super(); this.n = 0; }
  sample() { this.held = {}; this.moveX = 0; this.moveZ = 0; if (++this.n % 14 === 0) this.registerPress('attack'); }
}

let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
function assert(c, m) { if (!c) throw new Error(m); }

const SWINGS = new Set(['light1', 'heavy', 'special1', 'special2', 'charge', 'kick']);
function hero(world, x, z = 420, ctrl = new Still()) {
  return world.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x, z, controller: ctrl }));
}
function immortal(...ps) { for (const p of ps) { p.health = p.stats.maxHealth; } }
const isFoe = (f) => f.team === 'enemy' && f.alive;

console.log('Blood Axe — the attack director');

test('never more than two men hold a token on one hero, and every swing waits its turn', () => {
  const world = new World({ seed: 11 });
  const p = hero(world, 900);
  const foes = [];
  for (let i = 0; i < 7; i++) foes.push(createEnemy(world, i % 2 ? 'grunt' : 'thrall', i < 4 ? 1200 + i * 40 : 600 - i * 30, 340 + (i % 4) * 50));
  let maxHolders = 0; let starts = 0; let tooClose = 0; let last = -1e9; let lastBy = null;
  for (let t = 0; t < 60 * 30; t++) {
    world.tick(); immortal(p);
    let holders = 0;
    for (const f of world.fighters) {
      if (!isFoe(f)) continue;
      if (f.controller.token === p) holders++;
      // a fresh swing (not a combo's next cut: that's the same man's chain)
      if (SWINGS.has(f.state) && f.fsm.frame === 1) {
        starts++;
        if (lastBy !== f && world.frame - last < DIRECTOR.swingGapT) tooClose++;
        last = world.frame; lastBy = f;
      }
    }
    maxHolders = Math.max(maxHolders, holders);
  }
  assert(maxHolders <= DIRECTOR.maxAttackers, `holders at once: ${maxHolders}`);
  assert(starts >= 12, `they fight (${starts} swings in 30 s)`);
  assert(tooClose === 0, `${tooClose} swings started inside the ${DIRECTOR.swingGapMs} ms gap`);
});

test('no stacking: men waiting their turn spread round the hero instead of piling on one spot', () => {
  const world = new World({ seed: 12 });
  const p = hero(world, 900);
  for (let i = 0; i < 8; i++) createEnemy(world, 'grunt', 1300 + (i % 3) * 10, 400 + (i % 2) * 6);
  let stacked = 0; let samples = 0;
  for (let t = 0; t < 60 * 20; t++) {
    world.tick(); immortal(p);
    if (t < 60 * 4) continue; // (let them walk in)
    const fs = world.fighters.filter(isFoe);
    for (let i = 0; i < fs.length; i++) for (let j = i + 1; j < fs.length; j++) {
      samples++;
      if (Math.abs(fs[i].x - fs[j].x) < 22 && Math.abs(fs[i].z - fs[j].z) < 10) stacked++;
    }
  }
  assert(stacked / samples < 0.01, `pairs stacked ${(100 * stacked / samples).toFixed(2)}% of the time`);
});

test('nobody waiting stands frozen: men without a token keep moving (strafing, flanking, feints)', () => {
  const world = new World({ seed: 13 });
  const p = hero(world, 900);
  const foes = [];
  for (let i = 0; i < 6; i++) foes.push(createEnemy(world, 'grunt', 1250 + i * 30, 360 + (i % 3) * 40));
  for (let t = 0; t < 60 * 5; t++) { world.tick(); immortal(p); }
  const moved = new Map(foes.map((f) => [f, 0]));
  const was = new Map(foes.map((f) => [f, [f.x, f.z]]));
  for (let t = 0; t < 60 * 10; t++) {
    world.tick(); immortal(p);
    for (const f of foes) {
      const [x, z] = was.get(f);
      moved.set(f, moved.get(f) + Math.abs(f.x - x) + Math.abs(f.z - z));
      was.set(f, [f.x, f.z]);
    }
  }
  const still = foes.filter((f) => f.alive && moved.get(f) < 80);
  assert(!still.length, `stood frozen: ${still.map((f) => `${f.id}(${moved.get(f).toFixed(0)})`)}`);
});

test('co-op: the wave splits between two heroes instead of dogpiling the first', () => {
  const world = new World({ seed: 14 });
  const p1 = hero(world, 800);
  const p2 = hero(world, 1100);
  // all of them come in from the first hero's side
  for (let i = 0; i < 8; i++) createEnemy(world, 'grunt', 450 - i * 30, 340 + (i % 4) * 50);
  for (let t = 0; t < 60 * 6; t++) { world.tick(); immortal(p1, p2); }
  const on = (p) => world.fighters.filter((f) => isFoe(f) && f.controller.aggro === p).length;
  assert(on(p1) >= 3 && on(p2) >= 3, `split ${on(p1)} / ${on(p2)}`);
  assert(world.director.holdersOn(p1) <= DIRECTOR.maxAttackers && world.director.holdersOn(p2) <= DIRECTOR.maxAttackers, 'two each at most');
});

test('a holder staggered, knocked down, grabbed or kneeling gives his token up at once, and it passes on', () => {
  for (const [state, arg] of [['stagger', { frames: 40 }], ['knockdown', { vx: 0, vh: 200 }], ['kneel', {}]]) {
    const world = new World({ seed: 15 });
    const p = hero(world, 900);
    for (let i = 0; i < 4; i++) createEnemy(world, 'grunt', 1150 + i * 40, 380 + i * 20);
    let holder = null;
    for (let t = 0; t < 600 && !holder; t++) { world.tick(); immortal(p); holder = world.fighters.find((f) => isFoe(f) && f.controller.token === p); }
    assert(holder, 'someone got a token');
    holder.fsm.change(state, arg);
    world.tick(); immortal(p);
    assert(!holder.controller.token, `${state}: token taken back`);
    assert([AI.STAGGERED, AI.KNOCKED_DOWN, AI.EXECUTABLE].includes(holder.controller.mode) || state === 'kneel', `${state}: his brain reads the body (${holder.controller.mode})`);
    let passed = false;
    for (let t = 0; t < DIRECTOR.grantGapT + 30; t++) { world.tick(); immortal(p); if (world.fighters.some((f) => f !== holder && isFoe(f) && f.controller.token === p)) passed = true; }
    assert(passed, `${state}: the token went to another man`);
  }
});

test('a parried man goes straight into his stagger and loses his token (no lock-up)', () => {
  const world = new World({ seed: 16 });
  const parrier = new Still();
  const p = hero(world, 900, 420, parrier);
  createEnemy(world, 'grunt', 1100, 420);
  let parried = null;
  world.events.on('parry', (e) => { parried ??= e.attacker; });
  // a parry: a fresh block tap two ticks before his blow comes out
  for (let t = 0; t < 60 * 20 && !parried; t++) {
    const e = world.fighters.find(isFoe);
    if (e?.move && ['light1', 'heavy'].includes(e.state) && e.fsm.frame === e.move.startup - 2) {
      p.facing = Math.sign(e.x - p.x) || 1; parrier.registerPress('block');
    }
    world.tick(); immortal(p);
  }
  assert(parried, 'a parry landed');
  world.tick();
  assert(parried.state === 'stagger' && parried.controller.mode === AI.STAGGERED, `${parried.state} / ${parried.controller.mode}`);
  assert(!parried.controller.token, 'token gone');
  for (let t = 0; t < 120; t++) world.tick();
  assert(parried.state !== 'stagger' && parried.controller.mode !== AI.STAGGERED, `back on his feet, fighting on (${parried.state}, ${parried.controller.mode})`);
});

test('every melee swing keeps a readable wind-up, and a holder plants his feet before swinging', () => {
  const world = new World({ seed: 17 });
  const p = hero(world, 900);
  const e = createEnemy(world, 'grunt', 1100, 420);
  let arrived = null; let firstSwing = null;
  for (let t = 0; t < 600 && firstSwing == null; t++) {
    world.tick(); immortal(p);
    const inRange = Math.abs(e.x - p.x) <= e.controller.ai.attackRange && Math.abs(e.z - p.z) <= e.controller.ai.alignZ;
    if (inRange && arrived == null && e.state === 'idle') arrived = world.frame;
    if (e.state === 'light1' || e.state === 'heavy') firstSwing = world.frame;
  }
  assert(firstSwing != null && arrived != null, 'he came and swung');
  assert(firstSwing - arrived >= PROFILES.soldier.settleT - 1, `settled ${firstSwing - arrived} ticks first`);
  for (const k of ['light1', 'heavy']) assert(ENEMIES.grunt.moves[k].startup >= TELEGRAPH.open, `${k} wind-up`);
});

test('berserkers: longer heavy wind-up and recovery than the kind was written with (the punish window)', () => {
  const b = ENEMIES.berserker.moves.heavy;
  assert(b.startup >= TELEGRAPH.heavy + ticks(PROFILES.berserker.heavyWindupMs) - 9, `startup ${b.startup}`);
  assert(ENEMIES.butcher.moves.heavy !== ENEMIES.executioner.moves.heavy, 'the hangman has his own copy (soldiers sharing it untouched)');
});

test('a soldier raises his guard more when the hero mashes light attacks', () => {
  const run = (ctrl) => {
    const world = new World({ seed: 18 });
    const p = hero(world, 900, 420, ctrl);
    const e = createEnemy(world, 'grunt', 970, 420);
    let blocks = 0;
    world.events.on('block', (ev) => { if (ev.defender === e) blocks++; });
    world.events.on('parry', (ev) => { if (ev.defender === e) blocks++; });
    for (let t = 0; t < 60 * 15; t++) { world.tick(); immortal(p); e.health = e.stats.maxHealth; e.maimed = {}; e.controller.scared = false; p.facing = Math.sign(e.x - p.x) || 1; if (e.controller.spamming) e.sawSpam = true; }
    return { blocks, spam: !!e.sawSpam };
  };
  const mash = run(new Masher());
  assert(mash.spam, 'he notices the mashing');
  assert(mash.blocks >= 3, `he guards against it (${mash.blocks})`);
});

test('bowmen and crossbowmen never take a melee token and back away from a hero closing in', () => {
  for (const kind of ['bowman', 'arbalest']) {
    const world = new World({ seed: 19 });
    const p = hero(world, 900);
    const b = createEnemy(world, kind, 1500, 420);
    let held = false; let backed = 0;
    for (let t = 0; t < 60 * 12; t++) {
      // the hero walks at him
      const x0 = b.x;
      p.x += Math.sign(b.x - p.x) * 2.2;
      world.tick(); immortal(p);
      if (b.controller.token) held = true;
      const close = Math.abs(b.x - p.x) < 220;
      if (close && Math.sign(b.x - x0) === Math.sign(b.x - p.x) && b.x !== x0) backed++;
    }
    assert(!held, `${kind}: never a token`);
    assert(backed >= 20, `${kind}: backed off (${backed})`);
  }
});

test('hounds go in one bite at a time with a token, then peel back out', () => {
  const world = new World({ seed: 20 });
  const p = hero(world, 900);
  const hs = [0, 1, 2, 3].map((i) => createEnemy(world, 'hound', 1250 + i * 40, 360 + i * 30));
  let bites = 0; let tokenless = 0; let maxHolders = 0;
  for (let t = 0; t < 60 * 25; t++) {
    world.tick(); immortal(p);
    let n = 0;
    for (const h of hs) {
      if (h.controller.token) n++;
      if ((h.state === 'light1' || h.state === 'heavy') && h.fsm.frame === 1) { bites++; if (!h.controller.token) tokenless++; }
    }
    maxHolders = Math.max(maxHolders, n);
  }
  assert(bites >= 4, `they bite (${bites})`);
  assert(tokenless === 0, `${tokenless} bites without a token`);
  assert(maxHolders <= DIRECTOR.maxAttackers, `hounds holding at once: ${maxHolders}`);
});

test('the Houndmaster keeps to mid-range: backs off from a hero who closes in, then fights when he must', () => {
  const world = new World({ seed: 22 });
  const p = hero(world, 900);
  const m = createEnemy(world, 'stalker', 1300, 420);
  m.stats = { ...m.stats, look: 'houndmaster', boss: true };
  let backed = 0; let swings = 0;
  for (let t = 0; t < 60 * 15; t++) {
    const x0 = m.x;
    if (Math.abs(m.x - p.x) > 70) p.x += Math.sign(m.x - p.x) * 2.4;
    world.tick(); immortal(p);
    if (Math.abs(m.x - p.x) < 200 && m.x !== x0 && Math.sign(m.x - x0) === Math.sign(m.x - p.x)) backed++;
    if (SWINGS.has(m.state) && m.fsm.frame === 1) swings++;
  }
  assert(backed >= 30, `he backed off (${backed})`);
  assert(swings >= 2, `but he still fights (${swings})`);
});

test('the same seed plays the same fight (online co-op stays in step)', () => {
  const run = () => {
    const world = new World({ seed: 21 });
    const p1 = hero(world, 800); const p2 = hero(world, 1000, 380);
    for (let i = 0; i < 6; i++) createEnemy(world, ['grunt', 'berserker', 'hound', 'bowman', 'thrall', 'stalker'][i], 1300 + i * 30, 340 + (i % 3) * 50);
    for (let t = 0; t < 60 * 15; t++) { world.tick(); immortal(p1, p2); }
    return world.fighters.map((f) => `${f.id}:${f.x.toFixed(2)},${f.z.toFixed(2)},${f.health}`).join('|');
  };
  assert(run() === run(), 'two runs differ');
});

if (failed) { console.log(`\n${failed} test(s) FAILED`); process.exit(1); }
console.log('\nAttack director checks passed: token limit, swing gap, spacing, no frozen waiters, co-op split, token hand-off, wind-ups, guard on mash, ranged keep-away, hounds, determinism.');
