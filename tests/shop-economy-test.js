// THE ECONOMY (Nick 2026-12-31: "the prices in store are obtainable but you have to save, its
// not like you play one level and can buy everything"): what each level really pays, against
// what the trader asks (data/shop.js, stage/Coins.js).
import assert from 'node:assert/strict';
import { World } from '../src/core/World.js';
import { Stage } from '../src/stage/Stage.js';
import { ARENAS } from '../src/data/stages.js';
import { PICKUPS } from '../src/data/stage.js';
import { COINS, SHOP_ITEMS, SHOP_ITEM, BELT } from '../src/data/shop.js';
import { coinPile } from '../src/stage/Coins.js';
import { Progress } from '../src/progression/Progress.js';

const ROAD = ['village', 'gallowsWood', 'hollowMountain', 'shatteredAscent', 'ironGates', 'blackKeep'];
// everything in a level found and broken, every man down: what spilled, by kind
function pay(id, twice = false) {
  const st = new Stage(new World({ seed: 7 }), ARENAS[id]);
  const by = {};
  st.world.events.on('coinSpill', (e) => { by[e.why] = (by[e.why] ?? 0) + e.value; });
  for (const p of st.props) {
    if (['barrel', 'crate', 'urn', 'chest'].includes(p.kind)) st.coins.spill(p.kind, p.x, p.z);
    if (PICKUPS[p.drop]?.score) st.coins.spill('treasure', p.x, p.z);
  }
  void st.coins.scale;
  for (const [i, n] of st.coins.men.entries()) for (const why of ['foe', 'elite', 'boss']) for (let k = 0; k < n[why] * (twice ? 3 : 1); k++) { st.index = i; st.coins.fell(why, 0, 400, 0); }
  return { by, all: Object.values(by).reduce((a, b) => a + b, 0), chests: st.props.filter((p) => p.kind === 'chest' || PICKUPS[p.drop]?.score).length };
}
const got = ROAD.map((id) => pay(id));
ROAD.forEach((id, i) => {
  const g = got[i];
  console.log(`  ${id}: ${g.all} ${JSON.stringify(g.by)}`);
  assert(Math.abs(g.all - COINS.level[id]) <= COINS.level[id] * 0.05, `${id} pays ${g.all}, meant ${COINS.level[id]}`);
  assert(g.chests >= 2, `${id}: something to find`);
  assert.equal(pay(id, true).all, g.all, `${id}: no more for men fought again`);
});

const gear = SHOP_ITEMS.filter((it) => it.kind === 'armour' || it.kind === 'relic');
const everything = gear.reduce((a, it) => a + it.price, 0) + BELT.prices.reduce((a, b) => a + b, 0);
const campaign = got.reduce((a, g) => a + g.all, 0);
const normal = (i) => 0.65 * got.slice(0, i).reduce((a, g) => a + g.all, 0); // (someone who doesn't search every corner)
console.log(`  a campaign pays ${campaign}; the whole shelf costs ${everything}`);
// after one level: a potion and no great piece; never more than one thing that lasts
assert(normal(1) >= SHOP_ITEM.blackpowder.price, 'a potion after level 1');
assert(got[0].all < SHOP_ITEM.pauldron.price, 'no armour after level 1, however well it is searched');
assert(normal(2) >= SHOP_ITEM.pauldron.price, 'a hero can have his armour after level 2');
assert(normal(3) >= SHOP_ITEM.bell.price, 'the dearest relic after level 3, if he saved for it');
// everything: more than one campaign, less than two and a half
assert(everything > campaign * 1.2 && everything < campaign * 2.5, `${everything} against ${campaign}`);

// a sum is always made exactly, a chest pours out many
for (const [sum, least] of [[1, 1], [7, 1], [68, 14], [75, 14], [3, 9], [140, 20]]) {
  const p = coinPile(sum, least);
  assert.equal(p.reduce((a, c) => a + c.value, 0), sum);
  assert(p.length >= Math.min(sum, least), `${sum}: ${p.length} pieces`);
}

// leaving a level halfway and coming back can't mint coins; a purchase is never undone
{
  const mem = {}; const store = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const P = new Progress(store);
  P.addCoins(500); P.bankCoins(); P.addCoins(40); P.save();
  const Q = new Progress(store); Q.rewindCoins();
  assert.equal(Q.coins, 500, 'back to the checkpoint');
  Q.buyGear('pauldron'); Q.addCoins(30); Q.rewindCoins();
  assert(Q.coins === 150 && Q.ownsGear('pauldron'), `${Q.coins}`);
}
console.log('economy: all passed');
