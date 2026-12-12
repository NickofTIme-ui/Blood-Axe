// bowman-test.js — the Ashen Bowman (data/bowmanEnemy.js, entities/Bowman.js, Stage
// loftArrows) and the ranged foes in every level, without a browser.

import { World } from '../src/core/World.js';
import { SETTINGS } from '../src/config/settings.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { createEnemy } from '../src/entities/Enemy.js';
import { CHARACTERS } from '../src/data/characters.js';
import { ENEMIES, TELEGRAPH } from '../src/data/enemies.js';
import { STAGES } from '../src/data/stages.js';
import { Stage } from '../src/stage/Stage.js';
import { STAGE_WOOD } from '../src/data/stageWood.js';
import { LINE } from '../src/stage/Story.js';
import { BOWMAN } from '../src/data/bowmanEnemy.js';
import { ENEMY_STRIPS, ENEMY_ANIMS } from '../src/data/enemyStrips.js';
import fs from 'fs';

SETTINGS.feel.critChance = 0;
LINE.wait = false;

class Still extends Controller { sample() { this.held = {}; this.moveX = 0; this.moveZ = 0; } }
class Guard extends Controller { sample() { this.held = { block: true }; this.moveX = 0; this.moveZ = 0; } }

let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
function assert(c, m) { if (!c) throw new Error(m); }

console.log('Blood Axe — the Ashen Bowman');

function range(ctrl = new Still(), dz = 0, seed = 3) {
  const world = new World({ seed });
  const p = world.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: 300, z: 400, controller: ctrl }));
  const b = createEnemy(world, 'bowman', 700, 400 + dz, {});
  const log = { loose: 0, loft: 0, hits: 0, blocks: 0, firstLoose: null };
  world.events.on('bowmanLoose', () => { log.loose++; log.firstLoose ??= world.frame; });
  world.events.on('bowmanLoft', () => log.loft++);
  world.events.on('hit', (e) => { if (e.defender === p) log.hits++; });
  world.events.on('block', (e) => { if (e.defender === p) log.blocks++; });
  return { world, p, b, log };
}

test('a bowman at range draws and looses arrows that hit a man standing on his line', () => {
  const { world, p, log } = range();
  for (let i = 0; i < 900; i++) world.tick();
  assert(log.loose >= 3, `he shot (${log.loose} flat, ${log.loft} high)`);
  assert(log.hits >= 2 && p.health < p.stats.maxHealth, `arrows landed (${log.hits})`);
});

test('the draw is a readable tell: the flat shot winds up at least TELEGRAPH.open', () => {
  for (const k of ['special1', 'heavy']) assert(ENEMIES.bowman.moves[k].startup >= TELEGRAPH.open, `${k} startup ${ENEMIES.bowman.moves[k].startup}`);
});

test('a raised guard stops his arrows (they are not piercing bolts)', () => {
  const { world, p, log } = range(new Guard());
  p.facing = 1;
  for (let i = 0; i < 900; i++) world.tick();
  assert(log.blocks >= 1, `blocked (${log.blocks}, hits ${log.hits})`);
  assert(p.health > p.stats.maxHealth * 0.9, `little got through (${p.health}/${p.stats.maxHealth})`);
});

test('off his line, he draws up at the sky instead (the high shot)', () => {
  const { world, b, log } = range(new Still(), -140, 4);
  // keep the hero off his line however he walks
  for (let i = 0; i < 600; i++) { world.tick(); if (Math.abs(b.z - 260) < BOWMAN.alignZ * 3) b.z = 400; }
  assert(log.loft >= 1, `high shots (${log.loft}, flat ${log.loose})`);
});

test('in a level, the high shot lands three arrows on the marked spot and hurts only heroes', () => {
  const world = new World({ seed: 7 });
  const p = world.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: 600, z: 420, controller: new Still() }));
  const st = new Stage(world, STAGE_WOOD, {});
  st.start(p, { section: 2 });
  st.story.lines = [];
  if (st.opening) st.opening.active = false;
  p.x = 3000; const b = createEnemy(world, 'bowman', 3400, 300, {});
  const buddy = createEnemy(world, 'grunt', 3000, 424, {});
  buddy.controller.sample = function () { this.held = {}; this.moveX = 0; this.moveZ = 0; };
  b.controller.sample = function () { this.held = {}; this.moveX = 0; this.moveZ = 0; };
  p.x = 3000; p.z = 420;
  world.events.emit('bowmanLoft', { fighter: b, x: p.x, z: p.z });
  const hz = st.bowShots;
  assert(hz.shells.length === 1 && hz.shells[0].src, 'one mark, its arrows from his bow');
  const h0 = p.health, g0 = buddy.health;
  let landed = false;
  world.events.on('shellLand', ({ hazard }) => { if (hazard === hz) landed = true; });
  for (let i = 0; i < BOWMAN.loft.warn + 5; i++) { p.x = 3000; p.z = 420; buddy.x = 3010; buddy.z = 424; world.tick(); st.update(); }
  assert(landed, 'it came down');
  assert(p.health < h0, `the hero under it was hit (${p.health}/${h0})`);
  assert(buddy.health === g0, `the Ashen man beside him was spared (${buddy.health}/${g0})`);
});

test('every level has crossbowmen and bowmen in its fights', () => {
  for (const [id, s] of Object.entries(STAGES)) {
    if (id === 'oath' || id === 'gallows') continue;
    const all = s.sections.flatMap((sec) => (sec.waves ?? []).flat()).map((t) => t.split(':')[0]);
    assert(all.includes('bowman'), `${id} has a bowman`);
    assert(all.includes('arbalest'), `${id} has an arbalester`);
  }
});

test('the bowman has his painted strips and every anim it needs', () => {
  for (const [n, s] of Object.entries(ENEMY_STRIPS.bowman)) if (!s.optional) assert(fs.existsSync(s.file), `${n}: ${s.file}`);
  for (const k of ['idle', 'walk', 'light1', 'special1', 'heavy']) for (const need of ENEMY_ANIMS.bowman[k]?.needs ?? []) assert(ENEMY_STRIPS.bowman[need], `${k} needs ${need}`);
});

if (failed) { console.log(`${failed} bowman test(s) FAILED`); process.exit(1); }
console.log('All bowman tests passed.');
