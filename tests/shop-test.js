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
import { soakBlow, cheatDeath, gearOf } from '../src/combat/ShopGear.js';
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

test('ten wares, each with a price, a painted icon and words', () => {
  assert(SHOP_ITEMS.length === 10, `${SHOP_ITEMS.length}`);
  assert(new Set(SHOP_ITEMS.map((i) => i.icon)).size === 10, 'icons unique');
  for (const it of SHOP_ITEMS) assert(it.price > 0 && it.text && it.name && it.icon >= 0 && it.icon < 10, it.id);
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

test('armour is one hero\'s; potions are carried up to their limit and used up', () => {
  const P = new Progress(store());
  P.addCoins(2000);
  P.buyGear('pauldron');
  assert(P.gearFor('warrior').pauldron && !P.gearFor('mage').pauldron, 'Rurik only');
  assert(P.statsFor('warrior', CHARACTERS.warrior).gear.pauldron, 'in his stats');
  P.buyGear('ironhide'); P.buyGear('ironhide');
  assert(P.shopBlocker('ironhide') === 'full', 'carry 2');
  assert(P.usePotion('ironhide') && P.potions('ironhide') === 1, 'used');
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

test('the Ironhide Draught goes down by itself on the last hit and turns two blows', () => {
  const t = setup('rogue', {});
  let n = 1;
  t.world.shop = { usePotion: (id) => id === 'ironhide' && n-- > 0 };
  t.run(2);
  t.p.health = t.p.stats.maxHealth * 0.3;
  t.world.events.emit('hit', { attacker: t.d, defender: t.p, damage: 10, move: {} });
  assert(gearOf(t.p).ironhide > t.world.frame, 'drunk');
  assert(soakBlow(t.world, t.p, t.d, -1) && soakBlow(t.world, t.p, t.d, -1), 'two blows');
  assert(!soakBlow(t.world, t.p, t.d, -1), 'then gone');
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
