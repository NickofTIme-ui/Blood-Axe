// The pad's small shakes (core/HitRumble.js): the right pad, light under heavy under a crit, a
// duller knock when hit, and no buzz in a crowd.
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { RUMBLE_FEEL as R } from '../src/config/rumbleFeel.js';
import { GUARD } from '../src/config/guardFeel.js';
import { CHARACTERS } from '../src/data/characters.js';
import { HitRumble, PadShaker, padsOf } from '../src/core/HitRumble.js';

let now = 0;
const pad = (index) => ({ index, log: [], vibrationActuator: { playEffect(kind, o) { this.log.push([o.strongMagnitude, o.weakMagnitude, o.duration]); return Promise.resolve(); }, log: [] } });
const log = (p) => p.vibrationActuator.log;
const dev = (...pads) => ({ getPads: () => pads });
const man = (team) => ({ team, stats: { maxHealth: 100 } });
const light = { hitstop: 7 }, heavy = { hitstop: 18, knockdown: true };
function setup(session, players, me = 0) {
  const scene = { session, players, player: players[me], world: { events: new EventBus() } };
  const shaker = new PadShaker(() => now);
  new HitRumble(scene, shaker);
  return { scene, shaker, hit: (attacker, defender, move, damage = 5) => scene.world.events.emit('hit', { attacker, defender, move, damage }) };
}
const foe = man('enemy'), ally = man('player');

// one player
{
  const p = pad(0), me = man('player'); const { hit, shaker } = setup({ samplers: [dev(p)] }, [me]);
  const last = () => log(p).at(-1); const count = () => log(p).length;
  hit(me, foe, light); assert.deepEqual(last(), R.hitLight); now += 1000;
  hit(me, foe, heavy); assert.deepEqual(last(), R.hitHeavy); now += 1000;
  hit(foe, me, light); assert.deepEqual(last(), R.hurtLight); now += 1000;
  hit(foe, me, light, 30); assert.deepEqual(last(), R.hurtHeavy, 'a big bite of his health'); now += 1000;
  hit(null, me, heavy); assert.deepEqual(last(), R.hurtHeavy, 'a trap'); now += 1000;
  let n = count(); hit(ally, foe, heavy); hit(foe, ally, heavy); hit(null, foe, heavy); assert.equal(count(), n, 'allies and traps on others shake nothing');
  // a swing through a crowd: one shake; a heavier blow cuts in, a lighter one doesn't
  for (let i = 0; i < 8; i++) hit(me, foe, light); assert.equal(count(), n + 1);
  hit(foe, me, heavy); assert.deepEqual(last(), R.hurtHeavy); hit(me, foe, light); hit(me, foe, heavy); assert.equal(count(), n + 2, 'strongest wins');
  now += 1000;
  // ten seconds of a blow every tick: under half of it shaking
  n = count(); let on = 0; for (let t = 0; t < 600; t++) { now += 1000 / 60; const k = count(); hit(me, foe, light); if (count() > k) on += last()[2]; }
  assert(on < 5000, `no constant buzz: ${on} ms of 10000`); now += 1000;
  // a big one is never cut short, and always plays
  shaker.big([p, null], [1, 1, 300]); n = count(); now += 200; hit(foe, me, heavy); assert.equal(count(), n);
  shaker.big([p], [0.2, 0, 120]); assert.equal(count(), n + 1); now += 1000;
}
// two players on one screen, a pad each; then player 1 on the keyboard
{
  const a = pad(0), b = pad(1), p1 = man('player'), p2 = man('player');
  const { hit } = setup({ samplers: [dev(a), dev(b)] }, [p1, p2]);
  hit(p2, foe, light); assert.equal(log(a).length, 0); assert.equal(log(b).length, 1);
  hit(foe, p1, light); assert.deepEqual(log(a), [R.hurtLight]); assert.equal(log(b).length, 1);
  const solo = setup({ samplers: [dev(), dev(a)] }, [p1, p2]); solo.hit(p1, foe, heavy); assert.equal(log(a).length, 1);
}
// online: only this machine's hero, whichever seat he has
{
  const p = pad(0), host = man('player'), me = man('player');
  const { hit, scene } = setup({ net: true, sampler: dev(p) }, [host, me], 1);
  hit(host, foe, heavy); hit(foe, host, heavy); assert.equal(log(p).length, 0, 'the other side of the wire');
  hit(me, foe, light); assert.equal(log(p).length, 1);
  scene.players = [me]; assert.equal(padsOf(scene, me).length, 1, 'gone alone');
}
// the numbers: a tick under a thump under a crit (0.6 / 0.6), the knock on the low motor only
const w = ([s, k]) => s + k * 0.5, crit = 0.9;
assert(w(R.hitLight) < w(R.hitHeavy) && w(R.hurtLight) < w(R.hurtHeavy) && w(R.hitHeavy) < crit && w(R.hurtHeavy) < crit);
assert(R.hurtLight[1] === 0 && R.hurtHeavy[1] === 0 && R.hitLight[0] === 0 && R.hitLight[2] <= 50);
for (const k of ['parry', 'riposte', 'guardKick', 'guardBreakHero']) assert(w(GUARD.rumble[k]) > w(R.hurtHeavy), k);
const mv = CHARACTERS.warrior.moves ?? CHARACTERS.warrior.attacks;
if (mv?.light1) { assert(mv.light1.hitstop < R.heavyHitstop && mv.light2.hitstop < R.heavyHitstop); assert(mv.light3.hitstop >= R.heavyHitstop && mv.heavy.hitstop >= R.heavyHitstop); }
console.log('Hit rumble: tick, thump, knock; the right pad; one at a time; the big moments on top.');
