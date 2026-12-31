// shop-test.js — The travelling shop: the purse, buying, and how each piece works in a fight
// (data/shop.js, progression/Progress.js, combat/ShopGear.js, stage/Coins.js).
//   node tests/shop-test.js

import { World } from '../src/core/World.js';
import { SETTINGS } from '../src/config/settings.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { CHARACTERS } from '../src/data/characters.js';
import { ENEMIES } from '../src/data/enemies.js';
import { Progress } from '../src/progression/Progress.js';
import { SHOP_ITEMS, COINS, GEAR } from '../src/data/shop.js';
import { STAGES } from '../src/data/stages.js';
import { soakBlow, cheatDeath, gearOf, useBelt } from '../src/combat/ShopGear.js';
import { Coins } from '../src/stage/Coins.js';

SETTINGS.feel.critChance = 0;

class Pad extends Controller {
  constructor() { super(); }
  sample() { this.moveX = 0; this.moveZ = 0; }
}

function setup(heroId = 'warrior', gear = {}) {
  const world = new World();
  const stats = { ...CHARACTERS[heroId], gear };
  const p = world.addFighter(new Fighter({ stats, team: 'player', x: 400, z: 420, controller: new Pad() }));
  const d = world.addFighter(new Fighter({ stats: ENEMIES.grunt, team: 'enemy', x: 450, z: 420, controller: new Pad() }));
  d.facing = -1; p.facing = 1;
  const blow = () => world.combat.resolve(d, p, { damage: 10, hitstun: 20, knockback: { x: 60, y: 0 } }, { kind: 'melee', fromX: d.x, dir: -1, contact: { x: 425, h: 60 } });
  return { world, p, d, blow, run: (n) => { for (let i = 0; i < n; i++) world.tick(); } };
}

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

let failed = 0;
function test(name, fn) { try { fn(); console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.stack}`); } }
function assert(c, m) { if (!c) throw new Error(m); }

console.log('Blood Axe — the travelling shop');

test('every ware has a price, a painted icon of its own and words', () => {
  assert(new Set(SHOP_ITEMS.map((i) => i.icon)).size === SHOP_ITEMS.length, 'icons unique');
  for (const it of SHOP_ITEMS) assert((it.price > 0 || it.kind === 'pouch') && it.text && it.name && it.icon >= 0 && it.icon < 15, it.id);
});

test('the trader waits at the start of levels 2 to 6, not level 1', () => {
  for (const id of ['gallowsWood', 'hollowMountain', 'shatteredAscent', 'ironGates', 'blackKeep']) assert(STAGES[id].trader, id);
  assert(!STAGES.village.trader, 'level 1');
});

test('the purse: coins kept and saved, wares bought, relics worn one at a time', () => {
  const s = store();
  const P = new Progress(s);
  assert(P.coins === 0, 'starts empty');
  P.addCoins(320);
  assert(P.shopBlocker('ward') === null, 'can buy the ward');
  assert(P.buyGear('ward') && P.coins === 20, `bought: ${P.coins}`);
  assert(P.shopBlocker('ward') === 'owned', 'owned');
  assert(P.shopBlocker('bell') === 'coins', 'too dear');
  P.addCoins(300); P.buyGear('bell');
  assert(P.gear.relic === 'bell', 'a new relic goes on');
  assert(P.gearFor('rogue').bell && !P.gearFor('rogue').ward, 'one relic worn');
  P.wearRelic('ward');
  assert(P.gearFor('warrior').ward && !P.gearFor('warrior').bell, 'swapped');
  const again = new Progress(s);
  assert(again.coins === 20 && again.ownsGear('bell') && again.gear.relic === 'ward', 'saved');
});

test('armour is one hero\'s; the belt starts with one slot and pouches add more', () => {
  const P = new Progress(store());
  P.addCoins(3000);
  P.buyGear('pauldron');
  assert(P.gearFor('warrior').pauldron && !P.gearFor('mage').pauldron, 'Rurik only');
  assert(P.statsFor('warrior', CHARACTERS.warrior).gear.pauldron, 'in his stats');
  assert(P.slots === 1 && P.buyGear('ironhide'), 'one slot');
  assert(P.shopBlocker('tonic') === 'full', 'belt full');
  const c = P.coins;
  assert(P.buyGear('pouch') && P.slots === 2 && P.coins === c - 100, 'a pouch');
  assert(P.priceOf('pouch') === 200, 'dearer next');
  P.buyGear('pouch'); P.buyGear('pouch');
  assert(P.slots === 4 && P.shopBlocker('pouch') === 'max', 'four at most');
  P.buyGear('tonic');
  assert(P.usePotion('tonic', 1) && P.belt.join() === 'ironhide', `used: ${P.belt}`);
});

test('the belt: Q / LT drinks the potion picked, TAB / the right stick picks the next', () => {
  const t = setup('warrior', {});
  const belt = ['ironhide', 'tonic'];
  t.world.shop = { belt: () => belt, usePotion: (id, at) => { if (belt[at] !== id) return false; belt.splice(at, 1); return true; } };
  t.run(2);
  t.p.health = t.p.stats.maxHealth * 0.3;
  t.p.controller.registerPress('itemNext');
  t.run(1);
  assert(t.p.beltSel === 1, `picked ${t.p.beltSel}`);
  t.p.controller.registerPress('item');
  t.run(1);
  assert(t.p.health > t.p.stats.maxHealth * 0.6 && belt.join() === 'ironhide', `tonic: ${t.p.health} ${belt}`);
  t.p.controller.registerPress('item');
  t.run(1);
  assert(gearOf(t.p).ironhide > t.world.frame && belt.length === 0, 'ironhide drunk');
  assert(soakBlow(t.world, t.p, t.d, -1) && soakBlow(t.world, t.p, t.d, -1) && !soakBlow(t.world, t.p, t.d, -1), 'two blows, then gone');
});

test("the Saint's Ward takes a clean blow, then the next one lands", () => {
  const t = setup('warrior', { ward: true });
  t.run(2);
  const h = t.p.health;
  t.blow();
  assert(t.p.health === h, `ward held: ${t.p.health}`);
  assert(gearOf(t.p).ward === false, 'spent');
  t.p.breakGuard = 0; t.run(2);
  t.blow();
  assert(t.p.health < h, 'the next one lands');
  t.world.events.emit('sectionStart', { index: 1 });
  assert(gearOf(t.p).ward === true, 'back at the checkpoint');
});

test('the Juggernaut Pauldron soaks a blow and is forged whole by an execution', () => {
  const t = setup('warrior', { pauldron: true });
  t.run(2);
  assert(soakBlow(t.world, t.p, t.d, -1), 'soaked');
  assert(t.d.state === 'stagger', `thrown back: ${t.d.state}`);
  assert(!soakBlow(t.world, t.p, t.d, -1), 'spent');
  t.world.events.emit('kill', { attacker: t.p, defender: t.d, finisher: true });
  assert(gearOf(t.p).pauldron, 'whole again');
});

test('the Tempest Crown blasts the man away', () => {
  const t = setup('mage', { tempest: true });
  t.run(2);
  assert(soakBlow(t.world, t.p, t.d, -1) && t.d.state === 'knockdown', t.d.state);
});

test('the Bell cheats one death a level; a Phoenix Feather another, full health', () => {
  const t = setup('warrior', { bell: true });
  t.run(2);
  t.p.health = 5;
  const dmg = cheatDeath(t.world, t.p, 50);
  assert(dmg === 0 && t.p.health >= t.p.stats.maxHealth / 3, `bell: ${t.p.health}`);
  assert(t.d.hitstop >= GEAR.bell.freeze, 'foes frozen');
  t.p.health = 5;
  assert(cheatDeath(t.world, t.p, 50) === 50, 'once a level');
  let used = 0;
  t.world.shop = { usePotion: (id) => (id === 'phoenix' && used++ === 0) };
  t.p.health = 5;
  assert(cheatDeath(t.world, t.p, 50) === 0 && t.p.health === t.p.stats.maxHealth, 'phoenix');
});

test('coins spill, land, slide to the hero and count twice in the Cursed Purse', () => {
  const t = setup('warrior', { purse: true });
  const stage = { world: t.world, players: [t.p], terrain: null };
  const C = new Coins(stage);
  let got = 0;
  t.world.events.on('coins', (e) => { got += e.value; });
  C.spill('chest', 420, 420, 0);
  assert(C.list.length === COINS.pieces.chest, `${C.list.length} pieces`);
  for (let i = 0; i < 400; i++) { t.world.frame++; C.update(); }
  assert(C.list.length === 0, `left: ${C.list.length}`);
  assert(got === COINS.chest * 2, `got ${got}`);
});

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
