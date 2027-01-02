// siege-works-test.js — the archer towers and war catapults (stage/SiegeWorks.js, 2 January
// 2027): bowmen shaken off and volleys thinned, a tower toppling onto the Ashen, a catapult's
// pitch going up, neither ever hurting a hero; and the paintings the view needs.
import fs from 'node:fs';
import { World } from '../src/core/World.js';
import { SETTINGS } from '../src/config/settings.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { createEnemy } from '../src/entities/Enemy.js';
import { CHARACTERS } from '../src/data/characters.js';
import { Stage } from '../src/stage/Stage.js';
import { SIEGE, towerMen } from '../src/stage/SiegeWorks.js';
import { LEVEL_ART } from '../src/data/levelArt.js';
import { levelPack } from '../src/data/levelPacks.js';
import { siegeLob } from '../src/view/SiegeFlight.js';

SETTINGS.feel.critChance = 0;
class Still extends Controller { sample() { this.held = {}; this.moveX = 0; this.moveZ = 0; } }
let failed = 0;
const test = (name, fn) => { try { fn(); console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.stack}`); } };
const assert = (c, m) => { if (!c) throw new Error(m); };

function yard(prop, foes = []) {
  const world = new World({ seed: 5 });
  const hero = world.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: prop.x + 60, z: prop.z + 20, controller: new Still() }));
  const stage = new Stage(world, { id: 'siegeTest', name: 'T', length: 4000, sections: [{ id: 'a', x0: 0, x1: 4000, props: [prop], waves: [] }] });
  const men = foes.map(([x, z]) => { const e = createEnemy(world, 'grunt', x, z); e.controller = new Still(); return e; });
  const log = [];
  for (const ev of ['siegeManDown', 'towerFall', 'towerLand', 'pitchBlast']) world.events.on(ev, (d) => log.push([ev, d]));
  return { world, stage, hero, men, log, pr: stage.props[0], tick: (n) => { for (let i = 0; i < n; i++) { stage.propTick++; stage.siegeWorks.update(); } } };
}
const strike = (y, n) => { for (let i = 0; i < n; i++) { y.pr.hp--; if (y.pr.hp > 0) y.world.events.emit('propHit', { prop: y.pr, dir: 1 }); else { y.pr.broken = true; y.world.events.emit('propBreak', { prop: y.pr, dir: 1, power: 1 }); } } };

test('a tower loses its bowmen one by one, and a thinner volley is a tighter one', () => {
  const y = yard({ kind: 'archers', x: 2000, z: 300 });
  assert(towerMen(y.pr) === 3, 'three to start');
  strike(y, 2); assert(towerMen(y.pr) === 2, 'two after a third of its strength');
  strike(y, 2); assert(towerMen(y.pr) === 1, 'one left');
  assert(y.log.filter(([e]) => e === 'siegeManDown').length === 2, 'two shaken off');
  assert(SIEGE.thin.arrows[1] < SIEGE.thin.arrows[3] && SIEGE.thin.radius[1] < 1, 'fewer arrows, less ground');
});
test('the tower topples the way it was struck, onto the Ashen and not the hero', () => {
  const y = yard({ kind: 'archers', x: 2000, z: 300 }, [[2150, 310], [1850, 310], [2000 + SIEGE.fall.reach + 60, 310]]);
  const hp = y.hero.health;
  strike(y, 6); y.tick(SIEGE.fall.ticks - 1);
  assert(y.men[0].alive, 'not before it lands');
  y.tick(2);
  assert(!y.men[0].alive || y.men[0].health <= 0, 'the man under it is crushed');
  assert(y.men[1].alive && y.men[2].alive, 'behind it and past its end: spared');
  assert(y.hero.health === hp, 'the hero is never hurt by it');
});
test('a tower bolted to the wall is wrecked where it stands', () => {
  const y = yard({ kind: 'archers', fixed: true, x: 2000, z: 300 }, [[2150, 310]]);
  strike(y, 6); y.tick(90);
  assert(y.men[0].alive && !y.log.some(([e]) => e === 'towerFall'), 'nothing falls');
});
test('a wrecked catapult goes up, and burns only the Ashen', () => {
  const y = yard({ kind: 'catapult', x: 2000, z: 300 }, [[2100, 310], [2400, 310]]);
  const hp = y.hero.health;
  strike(y, 7); y.tick(SIEGE.pitch.ticks + 1);
  assert(!y.men[0].alive || y.men[0].health <= 0, 'the man beside it is blown up');
  assert(y.men[1].alive, 'the far one is not');
  assert(y.hero.health === hp, 'nor the hero');
  const b = y.stage.blazes.find((q) => q.pitch);
  assert(b && b.foes, 'the spill burns, for the Ashen only');
});
test('a thrown stone leaves the cup and lands dead on its mark', () => {
  const from = { x: 900, y: 120 }; const a = siegeLob(from, 400, 340, 0); const b = siegeLob(from, 400, 340, 1);
  assert(a.x === 900 && a.y === 120, 'from the cup'); assert(b.x === 400 && b.y === 328, 'onto the mark');
  assert(siegeLob(from, 400, 340, 0.15).y < 120, 'up first');
});
test('every painting is there, and goes with the levels that use it', () => {
  for (const [theme, pick] of [['village', /^archers/], ['ascent', /^catapult/]]) for (const [k, p] of Object.entries(LEVEL_ART[theme].props)) if (pick.test(k)) assert(fs.existsSync(`assets/env/${theme}/${p.file}`), p.file);
  for (const f of ['siege-stone.png', 'siege-blast-strip.png']) assert(fs.existsSync(`assets/fx/${f}`), f);
  const gates = [...levelPack('ironGates')].filter((g) => g.startsWith('prop:ascent/catapult'));
  assert(gates.length === 7, `the Iron Gates' catapult has all its parts (${gates.length})`);
});
if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nAll tests passed');
