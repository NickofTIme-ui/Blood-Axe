// guard-feel-test.js — The 2026-12-18 block/parry overhaul's rules (config/guardFeel.js):
// a wider parry window, the crowd holding off a riposte, block-to-counter buffering, the
// multi-hit escape off a boss's string, and the riposte's lunge.
//   node tests/guard-feel-test.js

import { World } from '../src/core/World.js';
import { SETTINGS } from '../src/config/settings.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { CHARACTERS } from '../src/data/characters.js';
import { ENEMIES } from '../src/data/enemies.js';
import { GUARD, riposteKills } from '../src/config/guardFeel.js';

SETTINGS.feel.critChance = 0;

class Scripted extends Controller {
  constructor(script = {}, hold = {}) { super(); this.script = script; this.hold = hold; this.t = 0; }
  sample(frozen) {
    if (frozen) return;
    this.t++;
    for (const a of this.script[this.t] ?? []) this.registerPress(a);
    this.held = typeof this.hold === 'function' ? this.hold(this.t) : this.hold;
    this.moveX = 0; this.moveZ = 0;
  }
}

function setup({ script = {}, hold = {}, dummyScript = {}, gap = 60, boss = false } = {}) {
  const world = new World();
  const p = world.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: 400, z: 420, controller: new Scripted(script, hold) }));
  const stats = boss ? { ...ENEMIES.grunt, boss: true } : ENEMIES.grunt;
  const d = world.addFighter(new Fighter({ stats, team: 'enemy', x: 400 + gap, z: 420, controller: new Scripted(dummyScript) }));
  d.facing = -1; p.facing = 1;
  const log = [];
  for (const e of ['hit', 'block', 'parry', 'guardBreak']) world.events.on(e, (ev) => log.push({ e, ev, frame: world.frame }));
  return { world, p, d, log, run: (n) => { for (let i = 0; i < n; i++) world.tick(); } };
}

let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }
function assert(c, m) { if (!c) throw new Error(m); }

console.log('Blood Axe — guard feel (block / parry overhaul)');

// when the grunt's opening swing lands on a held guard (tick of the world)
function landTick() {
  const t = setup({ dummyScript: { 1: ['attack'] }, hold: { block: true } });
  t.run(80);
  const b = t.log.find((l) => l.e === 'block');
  return b.frame;
}

test('heroes get the ~150 ms parry window and a snappy whiff', () => {
  assert(CHARACTERS.warrior.parryWindow === GUARD.T.parryWindow && GUARD.T.parryWindow === 9, `warrior ${CHARACTERS.warrior.parryWindow}`);
  assert(CHARACTERS.mage.parryWindow === 9, `mage ${CHARACTERS.mage.parryWindow}`);
  assert(CHARACTERS.rogue.parryWindow >= 9, `rogue ${CHARACTERS.rogue.parryWindow}`);
  for (const id of ['warrior', 'mage', 'rogue']) assert(CHARACTERS[id].parryWhiffRecovery <= 10, `${id} whiff ${CHARACTERS[id].parryWhiffRecovery}`);
});

test('a block tapped ~130 ms early still parries (it would have been a plain block before)', () => {
  const land = landTick();
  const t = setup({ dummyScript: { 1: ['attack'] } });
  t.p.controller.script = { [land - 8]: ['block'] };
  t.p.controller.hold = (k) => (k >= land - 8 ? { block: true } : {});
  t.run(land + 10);
  assert(t.log.some((l) => l.e === 'parry'), `parried (${t.log.map((l) => l.e).join(',')})`);
});

test('a parry holds both men in the clash for ~110 ms and knocks him back only a step', () => {
  const t = setup({ dummyScript: { 1: ['attack'] } });
  let stop = null;
  t.world.events.on('parry', (e) => { stop = [e.defender.hitstop, e.attacker.hitstop]; });
  t.p.controller.script = { 28: ['block'] };
  t.run(40);
  assert(stop && stop[0] === GUARD.T.parryHitstop && stop[1] === GUARD.T.parryHitstop, `hitstop ${stop}`);
  const x0 = t.d.x;
  t.run(40);
  assert(t.d.x - x0 < 30, `short stumble (${(t.d.x - x0).toFixed(1)} px)`);
});

test('a parried man loses his turn: no one steps in for the tag-in delay', () => {
  const t = setup({ dummyScript: { 1: ['attack'] } });
  t.p.controller.script = { 28: ['block'] };
  let at = null;
  t.world.events.on('parry', () => { at = t.world.frame; });
  t.run(40);
  const b = t.world.director.books.get(t.p.id);
  assert(at != null && b, 'parried, book kept');
  assert(b.lockUntil >= at + GUARD.T.tagInDelay - 1, `lock ${b.lockUntil - at} ticks`);
  assert(b.holdUntil >= at + GUARD.T.crowdHoldOff - 1, `hold ${b.holdUntil - at} ticks`);
  assert(!t.world.director.swingOk(t.d, t.p), 'nobody may start a swing on him straight away');
});

test('block to counter: an attack pressed while a blow jars the guard fires as the guard drops', () => {
  const land = landTick();
  // block held through the blow, attack pressed mid-jar, guard let go just after the jar
  const t = setup({ dummyScript: { 1: ['attack'] } });
  t.p.controller.script = { [land + 1]: ['attack'] };
  let release = null;
  t.p.controller.hold = (k) => (release == null || k < release ? { block: true } : {});
  t.run(land + 1);
  assert(t.p.state === 'block' && t.p.blockstun > 0, `jarred (${t.p.state} ${t.p.blockstun})`);
  // let go as the jar ends
  const left = t.p.blockstun + (t.p.hitstop ?? 0);
  release = t.p.controller.t + left;
  let swung = null;
  for (let i = 0; i < left + 6 && swung == null; i++) { t.run(1); if (t.p.state === 'light1') swung = i; }
  assert(swung != null, `came out swinging (state ${t.p.state})`);
});

test("a boss's blow on the guard only jars it briefly, and he can roll out mid-string", () => {
  const land = landTick();
  const t = setup({ dummyScript: { 1: ['attack'] }, hold: { block: true }, boss: true });
  t.run(land + 1);
  const b = t.log.find((l) => l.e === 'block');
  assert(b?.ev.rebound === 'jolt', `jolt (${b?.ev.rebound})`);
  assert(t.p.blockstun <= GUARD.T.joltBlockstun, `short jar (${t.p.blockstun})`);
  t.run(GUARD.T.rollAfter + 1);
  t.p.controller.registerPress('dodge');
  t.run(2);
  assert(t.p.state === 'dodge', `rolled out (${t.p.state})`);
});

test("a hero's held guard takes 3 full blows whatever his stamina, the 4th breaks it", () => {
  const t = setup({ hold: { block: true } });
  t.p.fsm.change('block');
  t.p.stamina = 1; // (nearly spent: before, the first blow broke it)
  const blow = () => {
    t.p.blockstun = 0; t.p.hitstop = 0; if (t.p.state !== 'block') t.p.fsm.change('block');
    t.world.combat.resolve(t.d, t.p, t.d.stats.moves.light1 ?? Object.values(t.d.stats.moves)[0], { kind: 'melee', fromX: t.d.x, dir: -1, contact: { x: t.p.x + 20, h: 70 } });
  };
  for (let i = 0; i < GUARD.playerGuardHits; i++) { blow(); t.run(3); }
  const breaks = () => t.log.filter((l) => l.e === 'guardBreak').length;
  assert(t.log.filter((l) => l.e === 'block').length === 3 && breaks() === 0, `held 3 (${t.log.map((l) => l.e)})`);
  blow();
  assert(breaks() === 1 && t.p.state === 'guardBreak', `4th breaks (${t.p.state})`);
  // and after a rest the count starts over
  t.p.fsm.change('block'); t.p.guardHits = 2; t.p.guardHitAt = t.world.frame - GUARD.T.guardHitsReset - 1;
  blow();
  assert(t.p.guardHits === 1, `count reset (${t.p.guardHits})`);
});

test('the riposte after a parry kills a common man outright, not a boss or a big brute', () => {
  assert(riposteKills({ stats: ENEMIES.grunt }) && riposteKills({ stats: ENEMIES.thrall }), 'grunt/thrall die');
  assert(!riposteKills({ stats: ENEMIES.penitent }) && !riposteKills({ stats: ENEMIES.butcher }) && !riposteKills({ stats: { ...ENEMIES.grunt, boss: true } }), 'big men and bosses live');
  const t = setup({ dummyScript: { 1: ['attack'] } });
  t.d.stats = { ...t.d.stats, maxHealth: 100 }; t.d.health = 100;
  t.p.controller.script = { 28: ['block'] };
  t.run(40);
  assert(t.p.riposte, 'riposte primed');
  t.p.controller.registerPress('attack');
  t.run(40);
  assert(t.d.health <= 0, `killed (${t.d.health})`);
});

test('the riposte lunges in to reach a man thrown out of range, and lands', () => {
  const t = setup({ dummyScript: { 1: ['attack'] } });
  t.d.stats = { ...t.d.stats, maxHealth: 1e4 }; t.d.health = 1e4;
  t.p.controller.script = { 28: ['block'] };
  t.run(40);
  assert(t.p.riposte, 'riposte primed');
  t.d.x = t.p.x + 175; // (thrown well clear)
  let lunged = false;
  t.world.events.on('riposteLunge', () => { lunged = true; });
  t.p.controller.registerPress('attack');
  const hits = [];
  t.world.events.on('hit', (e) => { if (e.attacker === t.p) hits.push(e); });
  t.run(30);
  assert(lunged, 'lunged');
  assert(hits[0]?.riposte, `riposte landed (${hits.length} hits)`);
});

if (failed) { console.log(`${failed} guard-feel test(s) FAILED`); process.exit(1); }
console.log('All guard-feel tests passed.');
