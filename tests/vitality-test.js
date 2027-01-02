// vitality-test.js — How a hero takes hits, wins health back and earns magic (Nick 2026-12-24;
// combat/Vitality.js, numbers config/damageFeel.js).
//   node tests/vitality-test.js

import { World } from '../src/core/World.js';
import { SETTINGS } from '../src/config/settings.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { CHARACTERS } from '../src/data/characters.js';
import { ENEMIES } from '../src/data/enemies.js';
import { DAMAGE_FEEL } from '../src/config/damageFeel.js';
import { VitalityFX } from '../src/view/VitalityFX.js';
import { heroHitScale, heroHitstun, lastStand, breakawayCost } from '../src/combat/Vitality.js';

SETTINGS.feel.critChance = 0;

class Pad extends Controller {
  constructor() { super(); this.queue = []; }
  sample(frozen) { if (frozen) return; for (const a of this.queue.splice(0)) this.registerPress(a); this.moveX = 0; this.moveZ = 0; }
  press(a) { this.queue.push(a); }
}

function setup(gap = 60) {
  const world = new World();
  const p = world.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: 400, z: 420, controller: new Pad() }));
  const d = world.addFighter(new Fighter({ stats: ENEMIES.grunt, team: 'enemy', x: 400 + gap, z: 420, controller: new Pad() }));
  d.facing = -1; p.facing = 1;
  return { world, p, d, run: (n) => { for (let i = 0; i < n; i++) world.tick(); } };
}

let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.stack}`); } }
function assert(c, m) { if (!c) throw new Error(m); }

console.log('Blood Axe — vitality (win it back, break free, magic, last stand)');

test('a blow taken leaves a red chunk to win back, which drains if left', () => {
  const t = setup();
  t.run(2);
  t.p.health -= 50;
  t.run(1);
  assert(Math.abs(t.p.rally - 50 * DAMAGE_FEEL.rally.share) < 0.01, `rally ${t.p.rally}`);
  t.run(DAMAGE_FEEL.rally.hold);
  const held = t.p.rally;
  assert(Math.abs(held - 50 * DAMAGE_FEEL.rally.share) < 0.5, `held ${held}`);
  t.run(120);
  assert(t.p.rally < held - 5, `drained ${t.p.rally}`);
});

test('a clean hit wins some of it back, and feeds magic', () => {
  const t = setup();
  t.run(2);
  t.p.health -= 60; t.p.mana = 0;
  t.run(1);
  const before = t.p.health, rally = t.p.rally;
  t.world.events.emit('hit', { attacker: t.p, defender: t.d, damage: 20, move: {} });
  assert(t.p.health > before, 'health won back');
  assert(t.p.rally < rally, 'chunk shrank');
  assert(t.p.mana > 0, `mana ${t.p.mana}`);
});

test('a jar heal trims the chunk to the end of the bar', () => {
  const t = setup();
  t.run(2);
  t.p.health -= 60; t.run(1);
  t.p.health = t.p.stats.maxHealth; t.run(1);
  assert(t.p.rally === 0, `rally ${t.p.rally}`);
});

test('a string of blows hurts less each time; a fresh one is full', () => {
  const t = setup();
  const a = heroHitScale(t.world, t.p);
  const b = heroHitScale(t.world, t.p);
  const c = heroHitScale(t.world, t.p);
  assert(a === 1 && b < a && c < b, `${a} ${b} ${c}`);
  for (let i = 0; i < 10; i++) heroHitScale(t.world, t.p);
  assert(heroHitScale(t.world, t.p) >= DAMAGE_FEEL.hits.stringFloor, 'floor');
  t.run(DAMAGE_FEEL.hits.stringWindow + 2);
  assert(heroHitScale(t.world, t.p) === 1, 'fresh');
});

test('light blows flinch shorter, heavy ones stun longer', () => {
  const t = setup();
  const max = t.p.stats.maxHealth;
  assert(heroHitstun(t.p, 20, max * 0.02).frames < 20, 'light');
  assert(heroHitstun(t.p, 20, max * 0.1).frames === 20, 'mid');
  assert(heroHitstun(t.p, 20, max * 0.2).frames > 20, 'heavy');
  assert(heroHitstun(t.d, 20, 1).frames === 20, 'enemies unchanged');
});

test('last stand: once per checkpoint a killing blow leaves him on 1', () => {
  const t = setup();
  const was = DAMAGE_FEEL.lastStand.on; DAMAGE_FEEL.lastStand.on = true;
  t.p.health = 10;
  assert(lastStand(t.world, t.p, 50) === 9, 'saved');
  assert(t.p.breakGuard > 0, 'untouchable a moment');
  assert(lastStand(t.world, t.p, 50) === 50, 'only once');
  DAMAGE_FEEL.lastStand.on = was;
});

test('break free: block held + attack in hitstun throws the grunt off, costs magic', () => {
  const t = setup(50);
  t.run(2);
  t.p.mana = t.p.stats.maxMana;
  t.p.fsm.change('hitstun', { frames: 30 });
  t.p.controller.held = { block: true };
  t.p.controller.sample = function (frozen) { if (!frozen) this.held = { block: true }; };
  t.p.controller.registerPress('attack');
  const seen = [];
  t.world.events.on('breakaway', (e) => seen.push(e));
  t.run(1);
  assert(seen.length === 1, 'broke free');
  assert(seen[0].men.includes(t.d), 'grunt in the blast');
  assert(t.d.state === 'knockdown', `grunt ${t.d.state}`);
  assert(t.d.alive, 'never a kill');
  assert(Math.abs(t.p.mana - (t.p.stats.maxMana - breakawayCost(t.p))) < 0.5, `mana ${t.p.mana}`);
  assert(t.p.invincible, 'untouchable');
});

test('no break free without the magic for it', () => {
  const t = setup(50);
  t.run(2);
  t.p.mana = 1;
  t.p.fsm.change('hitstun', { frames: 30 });
  t.p.controller.sample = function (frozen) { if (!frozen) this.held = { block: true }; };
  t.p.controller.registerPress('attack');
  let n = 0; t.world.events.on('breakaway', () => n++);
  t.run(1);
  assert(n === 0, 'no break');
});

test('a real grunt swing on a hero leaves a chunk and jolts the bars', () => {
  const t = setup(55);
  let hurt = 0; t.world.events.on('heroHurt', () => hurt++);
  t.d.controller.press('attack');
  t.run(90);
  assert(t.p.health < t.p.stats.maxHealth, 'hit');
  assert(hurt >= 1, 'heroHurt');
  assert(t.p.rally > 0 || t.p.health === t.p.stats.maxHealth, `rally ${t.p.rally}`);
});

test('three hits and dead: any three clean enemy hits kill a hero from full, with a moment of mercy after each', () => {
  for (const id of ['warrior', 'rogue', 'mage']) {
    const world = new World();
    const p = world.addFighter(new Fighter({ stats: CHARACTERS[id], team: 'player', x: 400, z: 420, controller: new Pad() }));
    const d = world.addFighter(new Fighter({ stats: ENEMIES.grunt, team: 'enemy', x: 460, z: 420, controller: new Pad() }));
    const ctx = { dir: -1, fromX: d.x, kind: 'melee', contact: { x: p.x, h: 60 } };
    const tiny = { damage: 1, hitstun: 10, knockback: { x: 0, y: 0 } };
    world.combat.resolve(d, p, tiny, ctx);
    assert(Math.abs(p.health - p.stats.maxHealth * 2 / 3) < 0.1, `${id}: a third gone (${p.health})`);
    assert(p.breakGuard >= DAMAGE_FEEL.lethalHits.mercy - 1, `${id}: mercy`);
    world.combat.resolve(d, p, { ...tiny, damage: 999 }, ctx);
    assert(p.health > 0, `${id}: a huge blow is still only one hit`);
    world.combat.resolve(d, p, tiny, ctx);
    assert(p.health <= 0, `${id}: three hits and dead (${p.health})`);
  }
});

test('the practice yard stays forgiving', () => {
  const world = new World(); world.practice = true;
  const p = world.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: 400, z: 420, controller: new Pad() }));
  const d = world.addFighter(new Fighter({ stats: ENEMIES.grunt, team: 'enemy', x: 460, z: 420, controller: new Pad() }));
  world.combat.resolve(d, p, { damage: 5, hitstun: 10, knockback: { x: 0, y: 0 } }, { dir: -1, fromX: d.x, kind: 'melee', contact: { x: p.x, h: 60 } });
  assert(p.health > p.stats.maxHealth * 0.9, `practice ${p.health}`);
});

test('the heartbeat, red edges and colour drain follow the played hero, not a beaten ally', () => {
  const { world, p } = setup();
  const ally = world.addFighter(new Fighter({ stats: CHARACTERS.rogue, team: 'player', x: 300, z: 420, controller: new Pad() }));
  ally.ally = true;
  const image = { alpha: 0 };
  for (const k of ['setScrollFactor', 'setOrigin', 'setDepth', 'setPosition', 'setDisplaySize']) image[k] = () => image;
  image.setAlpha = (a) => { image.alpha = a; return image; };
  const scene = { world, time: { now: 0 }, add: { image: () => image }, sound: {}, gradePass: { drain: 0 }, cameras: { main: { zoom: 1, width: 960, height: 540 } } };
  const fx = new VitalityFX(scene, null);
  let beats = 0;
  fx.heartbeat = () => { beats++; };
  const run = () => { beats = 0; for (let i = 0; i < 180; i++) { scene.time.now += 16; fx.update(16, false); } };
  ally.health = 1;
  world.events.emit('heroHurt', { fighter: ally, share: 0.33 });
  run();
  assert(beats === 0 && image.alpha === 0 && scene.gradePass.drain === 0, `ally down: ${beats} beats, edges ${image.alpha}, drain ${scene.gradePass.drain}`);
  p.health = 1;
  run();
  assert(beats > 2 && image.alpha > 0.1 && scene.gradePass.drain > 0.2, `hero down: ${beats} beats, edges ${image.alpha}, drain ${scene.gradePass.drain}`);
});

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
