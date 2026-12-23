// Vexa's BLOODTETHER (Nick, 2026-12-23): heavy at a man out of Viper Strike's reach hooks
// him on a chain; attack = GET OVER HERE, heavy = REEL IN, jump = FLIP OVER (combat/Bloodtether.js).
import assert from 'node:assert/strict';
import { World } from '../src/core/World.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { CHARACTERS } from '../src/data/characters.js';
import { ENEMIES } from '../src/data/enemies.js';

class Pad extends Controller {
  constructor(script = {}) { super(); this.script = script; this.t = 0; }
  sample(frozen) {
    if (frozen) return;
    this.t++;
    for (const a of this.script[this.t] ?? []) this.registerPress(a);
    this.moveX = 0; this.moveZ = 0;
  }
}
function setup(script, foeX = 900, type = 'grunt') {
  const w = new World({ seed: 5 });
  const p = w.addFighter(new Fighter({ stats: CHARACTERS.rogue, team: 'player', x: 600, z: 420, controller: new Pad(script) }));
  const e = w.addFighter(new Fighter({ stats: ENEMIES[type], team: 'enemy', x: foeX, z: 420, controller: new Controller() }));
  e.facing = -1;
  e.health = e.stats.maxHealth * 50; // (survives everything: we watch where he goes)
  const ev = [];
  for (const n of ['tetherThrow', 'tetherHook', 'tetherPull', 'tetherStab', 'tetherMiss', 'tetherLand']) w.events.on(n, (x) => ev.push({ n, x }));
  const states = new Set();
  return { w, p, e, ev, states, run: (n) => { for (let i = 0; i < n; i++) { w.tick(); states.add(p.state); } }, seen: (n) => ev.filter((x) => x.n === n) };
}

// heavy up close is still the Viper Strike
{
  const t = setup({ 1: ['heavy'] }, 680);
  t.run(3);
  assert.equal(t.p.state, 'viper', 'close: viper strike');
}

// GET OVER HERE: the default (and attack) drags him to her, onto the other blade
{
  const t = setup({ 1: ['heavy'] });
  const hp = t.e.health;
  t.run(70);
  assert.ok(t.states.has('tether'), 'hook thrown');
  assert.equal(t.seen('tetherHook').length, 1, 'hooked him');
  assert.equal(t.seen('tetherPull')[0].x.kind, 'yank', 'yanked by default');
  assert.equal(t.seen('tetherStab').length, 1, 'stabbed on arrival');
  assert.ok(Math.abs(t.e.x - t.p.x) < 80, `pulled to her (${(t.e.x - t.p.x).toFixed(0)} px)`);
  assert.ok(Math.abs(t.p.x - 600) < 10, 'she stayed put');
  assert.ok(t.e.health < hp, 'hurt');
}

// REEL IN: heavy while hooked, she flies to him
{
  const t = setup({ 1: ['heavy'], 22: ['heavy'] });
  t.run(70);
  assert.equal(t.seen('tetherPull')[0]?.x.kind, 'reel', 'reeled in');
  assert.ok(t.p.x > 800, `she went to him (${t.p.x.toFixed(0)})`);
  assert.ok(Math.abs(t.e.x - 900) < 40, 'he stayed put');
}

// FLIP OVER: jump while hooked, she vaults him, cuts from above, lands behind, his back exposed
{
  const t = setup({ 1: ['heavy'], 22: ['jump'] });
  t.run(80);
  assert.equal(t.seen('tetherPull')[0]?.x.kind, 'flip', 'flip');
  assert.equal(t.seen('tetherLand').length, 1, 'landed');
  assert.ok(t.p.x > t.e.x, `behind him (${t.p.x.toFixed(0)} vs ${t.e.x.toFixed(0)})`);
  assert.equal(t.p.facing, -1, 'turned on him');
  assert.ok(t.e.exposed > 0, 'his back exposed');
}

// too heavy to yank: she goes to him instead
{
  const t = setup({ 1: ['heavy'] }, 900, 'brute' in ENEMIES ? 'brute' : 'grunt');
  if (t.e.stats.maxHealth >= CHARACTERS.rogue.kit.tether.heavyHealth) {
    t.run(70);
    assert.equal(t.seen('tetherPull')[0]?.x.kind, 'reel', 'heavy man: reel instead');
  }
}

// cooldown: a second heavy right after is the Viper Strike
{
  const t = setup({ 1: ['heavy'], 50: ['heavy'] });
  t.run(52);
  assert.equal(t.seen('tetherThrow').length, 1, 'one hook only while cooling down');
}

// nobody in range: heavy is the viper strike as before
{
  const t = setup({ 1: ['heavy'] }, 1500);
  t.run(3);
  assert.equal(t.p.state, 'viper');
}

// same fight twice (online)
{
  const play = () => { const t = setup({ 1: ['heavy'], 22: ['jump'], 60: ['attack'] }); t.run(120); return `${t.p.x.toFixed(3)},${t.e.x.toFixed(3)},${t.e.health.toFixed(3)}`; };
  assert.equal(play(), play());
}
console.log('bloodtether-test: ok');
