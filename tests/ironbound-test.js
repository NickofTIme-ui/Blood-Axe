// ironbound-test.js — the Ironbound (data/ironboundEnemy.js, data/ironboundMix.js): his numbers
// against the grunt's, his share of every level's foot soldiers, his art, and that nothing the
// player can read gives away who they are. Without a browser.

import fs from 'fs';
import { World } from '../src/core/World.js';
import { SETTINGS } from '../src/config/settings.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { createEnemy } from '../src/entities/Enemy.js';
import { CHARACTERS } from '../src/data/characters.js';
import { ENEMIES, TELEGRAPH } from '../src/data/enemies.js';
import { STAGES } from '../src/data/stages.js';
import { IRONBOUND_MIX, mixIronbound } from '../src/data/ironboundMix.js';
import { ENEMY_STRIPS, ENEMY_ANIMS } from '../src/data/enemyStrips.js';
import { foesOf } from '../src/data/levelPacks.js';

SETTINGS.feel.critChance = 0;
class Still extends Controller { sample() { this.held = {}; this.moveX = 0; this.moveZ = 0; } }

let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
function assert(c, m) { if (!c) throw new Error(m); }

console.log('Blood Axe — the Ironbound');
const G = ENEMIES.grunt, I = ENEMIES.ironbound;

test('a little harder than a grunt, not a sponge: health and damage 110%, walk 95%', () => {
  const near = (a, b) => Math.abs(a - b) <= 1;
  assert(near(I.maxHealth, G.maxHealth * 1.1), `health ${I.maxHealth}`);
  assert(near(I.walkSpeed, G.walkSpeed * 0.95), `walk ${I.walkSpeed}`);
  for (const k of ['light1', 'light2', 'heavy']) assert(near(I.moves[k].damage, G.moves[k].damage * 1.1), `${k} ${I.moves[k].damage}`);
  assert(I.staggerFrames === G.staggerFrames && I.knockdownFrames === G.knockdownFrames, 'staggers and falls like a grunt');
});

test('his blows are told longer and reach further than the grunt\'s, the Chop longest', () => {
  for (const k of ['light1', 'light2', 'heavy']) {
    assert(I.moves[k].startup > G.moves[k].startup, `${k} startup`);
    assert(I.moves[k].hitbox.w > G.moves[k].hitbox.w, `${k} reach`);
  }
  assert(I.moves.light1.startup >= TELEGRAPH.open && I.moves.heavy.startup > I.moves.light1.startup, 'the Chop is the slower tell');
});

test('he walks up and lands blows on a man who stands there', () => {
  const seen = new Set(); let hits = 0;
  for (const seed of [1, 2, 5]) {
    const world = new World({ seed });
    const p = world.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: 300, z: 400, controller: new Still() }));
    createEnemy(world, 'ironbound', 620, 400, {});
    world.events.on('attackStart', ({ fighter, state }) => { if (fighter.team === 'enemy') seen.add(state); });
    world.events.on('hit', (e) => { if (e.defender === p) hits++; });
    for (let i = 0; i < 1800 && p.alive; i++) world.tick();
  }
  assert(hits >= 3, `hits ${hits}`);
  assert(seen.has('light1') && seen.has('heavy'), `both blows seen (${[...seen]})`);
});

// (the levels as written, before he is mixed in: he only ever stands where one of theirs did)
const TARGET = { village: [0.1, 0.16], gallowsWood: [0.18, 0.25], hollowMountain: [0.22, 0.3], shatteredAscent: [0.27, 0.35], ironGates: [0.33, 0.45], blackKeep: [0.44, 0.55] };
test('his share of the foot soldiers grows level by level, to half of them at the Black Keep', () => {
  let last = 0;
  for (const [id, [lo, hi]] of Object.entries(TARGET)) {
    const men = STAGES[id].sections.flatMap((s) => (s.waves ?? []).flat());
    const iron = men.filter((m) => m === 'ironbound').length;
    const foot = iron + men.filter((m) => m === 'grunt' || m === 'thrall').length;
    const share = iron / foot;
    assert(share >= lo && share <= hi, `${id}: ${iron} of ${foot}`);
    assert(share > last, `${id} no more than the level before`);
    last = share;
    assert(foesOf(id).includes('ironbound'), `${id} loads his art`);
  }
});

test('he takes a grunt\'s place: no wave grows, and nobody with a job is replaced', () => {
  const st = { village: { sections: [{ waves: [['grunt', 'grunt:horn', 'butcher', 'grunt', 'thrall', 'grunt']], boss: { phases: [{ adds: ['grunt', 'grunt'] }] } }] } };
  mixIronbound(st, { village: { share: 1 } });
  const s = st.village.sections[0];
  assert(s.waves[0].join() === 'ironbound,grunt:horn,butcher,ironbound,thrall,ironbound', s.waves[0].join());
  assert(s.boss.phases[0].adds.join() === 'grunt,grunt', 'a boss\'s men are his own');
  assert(Object.keys(IRONBOUND_MIX).length === 6, 'six levels');
});

// (2026-12-31: ChatGPT's picture limit; take each off this list as it goes in)
const TO_PAINT = ['impaled', 'throat', 'fleeB', 'cowerB', 'fleeN', 'cowerN'];
test('every strip is painted, and he never taunts', () => {
  for (const [n, s] of Object.entries(ENEMY_STRIPS.ironbound)) assert(fs.existsSync(new URL(`../${s.file}`, import.meta.url)), `${n}: ${s.file}`);
  for (const n of Object.keys(ENEMY_STRIPS.grunt)) if (!['taunt', 'guard', ...TO_PAINT].includes(n)) assert(ENEMY_STRIPS.ironbound[n], `the grunt has ${n}`);
  assert(!ENEMY_ANIMS.ironbound.taunt && !ENEMY_STRIPS.ironbound.taunt, 'no taunt');
});

test('nothing he is called says who they are', () => {
  const words = [I.name, I.title, ...Object.values(I.moves).map((m) => m.name)].join(' ');
  assert(!/prison|captive|slave|villag|conquer|curse|people|kingdom|face|mask/i.test(words), words);
});

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall good');
