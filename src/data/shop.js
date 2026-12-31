// shop.js — THE TRAVELLING SHOP and the coins that pay for it (Nick, 2026-12-27: "a really
// cool shopkeeper at the beginning of each level starting with level 2 ... coins when you
// break barrels and the treasures you find are worth a certain amount ... the items must be
// substantial in both looks and in practice").
//
// THE TRADER: a tall, stooped walker in a soot-grey travelling coat, a blackened iron
// war-mask under his hood and a scruffy raven riding the wooden-frame pack that is his whole
// shop (Nick picked him and his mask and raven, 2026-12-27; painted by ChatGPT). He waits
// near the start of levels 2 to 6 (each level's data: `trader`). Walk up to him and press
// INTERACT (E / D-pad up) to trade: scenes/ShopScene.js. Not in an online game (both machines
// would have to agree on the purse), and not while a fight is on.
//
// COINS: breakables spill them, chests burst with them, hidden treasures are worth a
// fortune, big men and bosses drop a purse (stage/Coins.js). One shared purse for the whole
// party, kept for good, deaths included (progression/Progress.js `coins`).
//
// WHAT HE SELLS: ten pieces, picked from the merged ChatGPT / Gemini / Claude list (the
// starred ones on the plan page). Since three clean hits kill a hero (config/damageFeel.js
// lethalHits), nothing here is a plain health or defence bump: every piece either stops a
// blow, cheats a death, or changes how a fight goes. How each one works in a fight:
// combat/ShopGear.js. How each one looks on the hero: view/GearView.js.
//
//   armour   for one hero only, worn for good once bought
//   relic    any hero; ONE is worn at a time (swap freely at the trader)
//   potion   any hero; used up. Carried on THE BELT, one to a slot: LT / Q uses the one
//            picked, the right stick / TAB picks the next (combat/ShopGear.js useBelt). The
//            Phoenix Feather on the belt burns up by itself when you would die.
//   pouch    another slot on the belt: it starts with one (Nick 2026-12-27: "upgrade how
//            many items you could hold starting with one"), up to BELT.max
//
// `icon`: its frame in the painted icon sheet (assets/ui/shop-icons.png, 5 across).

export const COINS = {
  // what each thing is worth
  barrel: 2, crate: 2, urn: 4, chest: 30, treasure: 75, elite: 10, boss: 100,
  // a coin worth more than this is drawn as a gold piece, the rest as silver
  gold: 5,
  // pieces a pile breaks into at most (the rest of its worth rides on the last ones)
  pieces: { barrel: 2, crate: 2, urn: 3, chest: 10, treasure: 12, elite: 5, boss: 14 },
  reach: 26, depth: 22,   // a hero this near takes it
  magnet: 110,            // ...and this near it starts sliding to him
  life: 60 * 40,          // frames before an untaken coin fades (40 s)
};

export const SHOP = {
  // a hero this near the trader can trade (px across, px up and down the lane)
  reach: 90, depth: 46,
  // a fight on within this far of him shuts the shop ("not with steel out")
  fightNear: 700,
};

export const SHOP_ITEMS = [
  // ---------------------------------------------------------------- armour, one hero each
  {
    id: 'pauldron', kind: 'armour', hero: 'warrior', price: 300, icon: 0,
    name: 'Juggernaut Pauldron',
    text: 'Soaks one clean hit without a flinch, mid-swing or not. Every execution forges it whole again.',
    look: 'An ember-cracked black shoulder plate that glows while it holds and bursts into sparks when it takes the blow.',
  },
  {
    id: 'tempest', kind: 'armour', hero: 'mage', price: 300, icon: 1,
    name: 'Tempest Crown',
    text: 'A storm ring pulses round him, throwing back anyone close. The first blow that would land on him blasts the man away instead. Recharges at every checkpoint.',
    look: 'Jagged storm crystals orbiting his head, arcs snapping to the ground.',
  },
  {
    id: 'widow', kind: 'armour', hero: 'rogue', price: 300, icon: 2,
    name: "Widow's Hood",
    text: 'A perfectly timed roll leaves a smoke double behind. The man who swings at it is left reeling, open for the kill.',
    look: 'A deep-purple hood trailing ink-smoke that forms her shape when she rolls.',
  },
  // ---------------------------------------------------------------- relics, any hero, one worn
  {
    id: 'ward', kind: 'relic', price: 300, icon: 3,
    name: "Saint's Ward",
    text: 'Absorbs one clean hit, then reforms at every checkpoint. A fourth hit, in effect.',
    look: 'A ghostly golden shield floating behind the hero that shatters into shards.',
  },
  {
    id: 'bell', kind: 'relic', price: 300, icon: 4,
    name: 'Bell of the Second Oath',
    text: 'Once a level, the killing blow is cheated: the bell cracks, every foe on screen freezes, and you stand back up on one hit.',
    look: 'A cracked brass bell at the shoulder; a gold shockwave rolls out when it rings.',
  },
  {
    id: 'crown', kind: 'relic', price: 300, icon: 5,
    name: 'Crown of the Executioner',
    text: 'Executions give back a whole hit instead of a fifth, and the weaker men who see one panic and run.',
    look: 'A jagged iron crown floating over the head, burning dark red.',
  },
  {
    id: 'raven', kind: 'relic', price: 150, icon: 6,
    name: 'Raven Familiar',
    text: "One of the trader's ravens follows you: it circles over hidden treasure and secret walls, and dives at archers to spoil their aim.",
    look: 'A black raven flapping round the hero.',
  },
  {
    id: 'purse', kind: 'relic', price: 150, icon: 9,
    name: 'The Cursed Purse',
    text: 'Every coin you pick up counts twice.',
    look: 'A leather purse with teeth and one blinking eye.',
  },
  // ---------------------------------------------------------------- potions, used up
  {
    id: 'tonic', kind: 'potion', price: 60, icon: 10,
    name: 'Blood Tonic',
    text: 'Drink it when you choose: gives back one whole hit of health.',
    look: 'A small dark-red vial sealed with black wax.',
  },
  {
    id: 'ironhide', kind: 'potion', price: 80, icon: 7,
    name: 'Ironhide Draught',
    text: 'Drink it when you choose: for 10 seconds the next two blows clang off and throw the attacker back.',
    look: 'The hero turns dark polished iron, sparking on every hit.',
  },
  {
    id: 'hellfire', kind: 'potion', price: 100, icon: 11,
    name: 'Hellfire Flask',
    text: 'Thrown ahead of you: it bursts into a wide pool of fire that sets the men in it alight.',
    look: 'A clay flask with a burning rag in its neck.',
  },
  {
    id: 'blackpowder', kind: 'potion', price: 120, icon: 12,
    name: 'Blackpowder Cask',
    text: 'Smashed at your feet: a blinding blast that leaves every man on screen reeling for 4 seconds (bosses barely flinch).',
    look: 'A small tarred keg with a short fuse.',
  },
  {
    id: 'phoenix', kind: 'potion', price: 300, icon: 8,
    name: 'Phoenix Feather',
    text: 'Burns up by itself when you fall: you rise on the spot with full health, stamina and mana in a blast of fire that sets everyone near alight.',
    look: 'A golden feather; a burst of flame on revival.',
  },
  // ---------------------------------------------------------------- the belt itself
  {
    id: 'pouch', kind: 'pouch', icon: 13,
    name: 'Belt Pouch',
    text: 'One more slot on your belt for a potion. The belt starts with one and holds four at most.',
    look: 'A worn leather pouch with a brass buckle.',
  },
];

export const SHOP_ITEM = Object.fromEntries(SHOP_ITEMS.map((it) => [it.id, it]));

// THE BELT: slots to start with and at most; what each next pouch costs (2nd, 3rd, 4th slot)
export const BELT = { start: 1, max: 4, prices: [100, 200, 350] };
export const pouchPrice = (slots) => BELT.prices[slots - BELT.start] ?? null;

// How each piece works (combat/ShopGear.js reads these)
export const GEAR = {
  pauldron: { stagger: 70 },                       // the attacker is thrown back this many frames
  tempest: { pulseEvery: 300, pulseR: 120, pulseD: 60, blast: { vx: 620, vh: 360 } },
  widow: { stagger: 90 },
  bell: { freeze: 120 },                           // frames every foe on screen stands frozen
  crown: { share: 1 / 3, panicR: 360, panicFrames: 300, panicBelow: 90 }, // men under panicBelow max health run
  raven: { diveEvery: 360, diveR: 520, stun: 70, treasureR: 520 },
  purse: { mult: 2 },
  ironhide: { frames: 600, hits: 2 },
  tonic: { share: 1 / 3 },
  hellfire: { ahead: 130, w: 150, d: 46, frames: 300 },  // the pool: how far ahead, its size, how long it burns
  blackpowder: { reach: 620, stun: 240, bossStun: 30 },
  phoenix: { burnR: 170, burnD: 80, iframes: 90 },
};

// The painted sheets' cell sizes (tools/cut-shop-art.py makes them so): BootScene loads them
export const SHOP_ART = { trader: { w: 320, h: 480 }, icon: 256, coin: 64, raven: { w: 160, h: 128 } };
