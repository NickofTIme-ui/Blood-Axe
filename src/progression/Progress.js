// Progress.js — Blood (experience), levels, skill points and each hero's picks. Pure
// logic: the arena feeds it what happened and saves it; the skill tree screen spends it.
//
// THE RULES
//   - Blood is shared: whoever you play, the kills feed one pool. Every LEVEL_STEP of
//     blood is a level, and every level is a skill point.
//   - Skill points are shared too: each hero spends the whole pool on their own tree
//     (picking Vexa after a run with Rurik, she has as many points as he had). Switching
//     heroes never means grinding again.
//   - First clear of each fight on a stage: +1 point. Each secret: +1. Each optional
//     challenge won: +1. Skills cost 2 / 4 / 6 by tier, so one hero's whole tree costs 36:
//     you choose, and a major is a real saving-up.
//   - Respec is free at any rest shrine.
//   - Enemy health never scales with your level: a damage upgrade always shows.
//
// Saved in the browser (localStorage) when it can be; without it, it lasts the session.

import { SKILL_TREES, nodesOf } from '../data/skills.js';
import { TROPHIES, TROPHY_SLOTS } from '../data/trophies.js';
import { SHOP_ITEM, BELT, pouchPrice } from '../data/shop.js';

export const PROGRESS = {
  key: 'bloodaxe.progress.v1',
  levelStep: 300,     // blood a level (a grunt is worth ~12, a brute ~25, an elite ~80)
  startPoints: 2,     // enough for one first-tier skill at the first shrine
  bloodPer: 1 / 6,    // blood for a kill = the man's max health x this
};

const fresh = () => ({ v: 1, blood: 0, bonus: PROGRESS.startPoints, picks: {}, claimed: {}, campaign: freshCampaign(), trophies: freshTrophies(), coins: 0, gear: freshGear() });
// THE TRAVELLING SHOP (data/shop.js): what was bought (armour and relics kept for good), the
// one relic worn, and THE BELT: its slots and the potions on it, one to a slot
const freshGear = () => ({ owned: {}, relic: null, slots: BELT.start, belt: [] });
// BOSS LOOT (data/trophies.js): every trophy taken (kept for good), and the ones worn
const freshTrophies = () => ({ owned: {}, worn: [] });
// THE CAMPAIGN (docs/campaign/plan.md): levels finished, the villagers saved (by id: they
// show up later) and lost, where to CONTINUE from (`at`: the level and the section whose
// checkpoint was reached last), and the one-time flags (a sequence's steps: the judgment)
// flags a level gives in its story (Oathkeeper: level 1's end); finishing it stands in for
// the flag in saves from before the flag existed
const FLAG_BY_LEVEL = { oathkeeper: 'village' };
const GREATSWORD_PREVIEW = (() => { try { return new URLSearchParams(globalThis.location?.search || '').has('greatsword'); } catch { return false; } })();
const freshCampaign = () => ({ levels: {}, rescued: {}, lost: {}, at: null, flags: {} });

// The one Progress the game shares (kept in the Phaser registry; saved in the browser).
export function sharedProgress(registry) {
  if (!registry.get('progress')) {
    let store = null;
    try { store = window.localStorage; } catch { /* blocked: this session only */ }
    registry.set('progress', new Progress(store));
  }
  return registry.get('progress');
}

export class Progress {
  constructor(storage = null) {
    this.storage = storage;
    this.data = fresh();
    try {
      const raw = storage?.getItem(PROGRESS.key);
      if (raw) this.data = { ...fresh(), ...JSON.parse(raw) };
      this.data.campaign = { ...freshCampaign(), ...this.data.campaign };
      this.data.trophies = { ...freshTrophies(), ...this.data.trophies };
      this.data.gear = { ...freshGear(), ...this.data.gear };
      // (a save from before the belt: its potions go on the belt, as many as fit)
      if (this.data.gear.potions) {
        for (const [id, n] of Object.entries(this.data.gear.potions)) for (let i = 0; i < n; i++) if (this.data.gear.belt.length < this.data.gear.slots) this.data.gear.belt.push(id);
        delete this.data.gear.potions;
      }
      if (!(this.data.coins >= 0)) this.data.coins = 0;
    } catch { /* no saved progress: start fresh */ }
  }

  save() {
    try { this.storage?.setItem(PROGRESS.key, JSON.stringify(this.data)); } catch { /* storage blocked */ }
  }

  // ------------------------------------------------------------ earning

  get level() { return 1 + Math.floor(this.data.blood / PROGRESS.levelStep); }
  get toNext() { return PROGRESS.levelStep - (this.data.blood % PROGRESS.levelStep); }
  // points earned in all (levels past the first + milestones)
  get earned() { return this.level - 1 + this.data.bonus; }

  // Blood for a kill. Returns the levels gained (0 or more).
  addBlood(amount) {
    const before = this.level;
    this.data.blood += Math.max(0, Math.round(amount));
    this.save();
    return this.level - before;
  }

  bloodFor(enemyStats) { return Math.max(4, Math.round(enemyStats.maxHealth * PROGRESS.bloodPer)); }

  // A one-off milestone (a fight's first clear, a secret, a challenge): +1 point once.
  claim(key) {
    if (this.data.claimed[key]) return false;
    this.data.claimed[key] = true;
    this.data.bonus++;
    this.save();
    return true;
  }

  // ------------------------------------------------------------ the campaign

  get campaign() { return this.data.campaign; }

  // A villager saved (once; later levels and the epilogue read the list)
  rescue(id) {
    if (this.campaign.rescued[id]) return false;
    this.campaign.rescued[id] = true;
    this.save();
    return true;
  }

  isRescued(id) { return !!this.campaign.rescued[id]; }

  // A villager lost (an execution, an escort) — until he's saved on a later try
  lose(id) {
    if (this.campaign.rescued[id] || this.campaign.lost[id]) return false;
    this.campaign.lost[id] = true;
    this.save();
    return true;
  }

  // The villagers saved / lost so far, by id
  rescuedIds() { return Object.keys(this.campaign.rescued); }
  lostIds() { return Object.keys(this.campaign.lost).filter((id) => !this.campaign.rescued[id]); }

  // A checkpoint reached: CONTINUE starts here.
  reach(level, section) {
    const at = this.campaign.at;
    if (at && at.level === level && at.section === section) return;
    this.campaign.at = { level, section };
    this.save();
  }

  // A one-time flag (a sequence's step). Returns true the first time.
  setFlag(key) {
    if (this.campaign.flags[key]) return false;
    this.campaign.flags[key] = true;
    this.save();
    return true;
  }

  // Is this flag set? A flag a level gives (FLAG_BY_LEVEL) also counts as set once that
  // level is finished (saves from before the flag existed), except while that level is
  // being played: Rurik always starts level 1 with his old sword, however often it's played.
  hasFlag(key) {
    if (this.campaign.flags[key]) return true;
    if (key === 'oathkeeper' && GREATSWORD_PREVIEW) return true; // ?greatsword: try the father's sword without playing level 1 (not saved)
    const lv = FLAG_BY_LEVEL[key];
    return !!(lv && this.campaign.levels[lv] && this.playing !== lv);
  }

  // A level begun (scenes/ArenaScene.js): the flags it gives start unset again, so its
  // scene gives them anew (Elder Brann hands over Oathkeeper every time level 1 is played).
  play(stageId) {
    this.playing = stageId;
    for (const [key, lv] of Object.entries(FLAG_BY_LEVEL)) if (lv === stageId) delete this.campaign.flags[key];
  }

  // A level walked out of: CONTINUE now starts the next one. Returns true the first time.
  finishLevel(id, next = null) {
    if (next) this.campaign.at = { level: next, section: 0 };
    if (this.campaign.levels[id]) { this.save(); return false; }
    this.campaign.levels[id] = true;
    this.save();
    return true;
  }

  // ------------------------------------------------------------ trophies (boss loot)

  get trophies() { return this.data.trophies; }
  owns(id) { return !!this.trophies.owned[id]; }
  worn() { return this.trophies.worn.filter((id) => TROPHIES[id]); }

  // A trophy taken. Worn at once if a slot is free. Returns { fresh, worn }.
  addTrophy(id) {
    if (!TROPHIES[id]) return { fresh: false, worn: false };
    const fresh = !this.owns(id);
    this.trophies.owned[id] = true;
    const worn = fresh && this.wear(id);
    this.save();
    return { fresh, worn };
  }

  // Wear one (false when every slot is taken: take one off first)
  wear(id) {
    const T = this.trophies;
    if (!this.owns(id) || T.worn.includes(id) || T.worn.length >= TROPHY_SLOTS) return false;
    T.worn.push(id);
    this.save();
    return true;
  }

  unwear(id) {
    this.trophies.worn = this.trophies.worn.filter((x) => x !== id);
    this.save();
  }

  // ------------------------------------------------------------ coins and the shop (data/shop.js)

  get coins() { return this.data.coins; }
  get gear() { return this.data.gear; }
  // Coins picked up (stage/Coins.js through the arena). Saved now and then by the arena,
  // not on every coin (saveSoon), and at once whenever anything is bought.
  addCoins(n) { this.data.coins = Math.max(0, this.data.coins + Math.round(n)); }
  // Banked at every checkpoint and at a level's end (ArenaScene). Coming into a level starts
  // from the bank: what was found since is back where it was found, never there twice over.
  bankCoins() { this.data.banked = this.data.coins; this.save(); }
  rewindCoins() { this.data.coins = Math.min(this.data.coins, this.data.banked ?? this.data.coins); }
  ownsGear(id) { return !!this.gear.owned[id]; }
  potions(id) { return this.gear.belt.filter((x) => x === id).length; }
  get belt() { return this.gear.belt; }
  get slots() { return this.gear.slots; }
  // what a ware costs right now (the pouch: dearer for each slot)
  priceOf(id) { return id === 'pouch' ? pouchPrice(this.slots) : SHOP_ITEM[id]?.price; }

  // Why this can't be bought right now (null = it can): 'owned', 'full' (no free slot on the
  // belt for a potion), 'max' (the belt can't grow), 'coins'.
  shopBlocker(id) {
    const it = SHOP_ITEM[id];
    if (!it) return 'unknown';
    if (it.kind === 'pouch') { if (this.slots >= BELT.max) return 'max'; }
    else if (it.kind === 'potion') { if (this.belt.length >= this.slots) return 'full'; }
    else if (this.ownsGear(id)) return 'owned';
    if (this.coins < this.priceOf(id)) return 'coins';
    return null;
  }

  buyGear(id) {
    if (this.shopBlocker(id)) return false;
    const it = SHOP_ITEM[id];
    this.data.coins -= this.priceOf(id);
    if (this.data.banked > this.data.coins) this.data.banked = this.data.coins;
    if (it.kind === 'pouch') this.gear.slots++;
    else if (it.kind === 'potion') this.gear.belt.push(id);
    else {
      this.gear.owned[id] = true;
      if (it.kind === 'relic') this.gear.relic = id; // (a new relic goes on at once)
    }
    this.save();
    return true;
  }

  // Wear an owned relic (the trader's: one at a time), or take it off (id null)
  wearRelic(id) {
    if (id && (!this.ownsGear(id) || SHOP_ITEM[id]?.kind !== 'relic')) return false;
    this.gear.relic = id;
    this.save();
    return true;
  }

  // A potion used up in a fight (combat/ShopGear.js): that one, or the one in slot `at`
  usePotion(id, at = -1) {
    const i = at >= 0 && this.belt[at] === id ? at : this.belt.indexOf(id);
    if (i < 0) return false;
    this.gear.belt.splice(i, 1);
    this.save();
    return true;
  }

  // What this hero has on from the shop, for its stats: { pauldron: true, ward: true, ... }
  gearFor(heroId) {
    const g = {};
    for (const id of Object.keys(this.gear.owned)) { const it = SHOP_ITEM[id]; if (it?.kind === 'armour' && it.hero === heroId) g[id] = true; }
    if (this.gear.relic && this.ownsGear(this.gear.relic)) g[this.gear.relic] = true;
    return g;
  }

  // ------------------------------------------------------------ spending

  picks(heroId) { return this.data.picks[heroId] ?? []; }
  spent(heroId) { return this.picks(heroId).reduce((n, id) => n + (nodesOf(heroId).find((x) => x.id === id)?.cost ?? 0), 0); }
  available(heroId) { return this.earned - this.spent(heroId); }
  has(heroId, id) { return this.picks(heroId).includes(id); }

  // Why a node can't be bought right now (null = it can).
  blocker(heroId, id) {
    const n = nodesOf(heroId).find((x) => x.id === id);
    if (!n) return 'unknown';
    if (n.planned) return 'planned'; // (a placeholder branch: shown, not built yet)
    if (n.needs && !this.hasFlag(n.needs)) return 'sealed'; // (Rurik's fire, before Oathkeeper is his)
    if (this.has(heroId, id)) return 'owned';
    const missing = (n.req ?? []).filter((r) => !this.has(heroId, r));
    if (missing.length) return 'locked';
    if ((n.excl ?? []).some((x) => this.has(heroId, x))) return 'excluded';
    if (this.available(heroId) < n.cost) return 'points';
    return null;
  }

  buy(heroId, id) {
    if (this.blocker(heroId, id)) return false;
    this.data.picks[heroId] = [...this.picks(heroId), id];
    this.save();
    return true;
  }

  // Back to level 1 with the starting point: blood, every hero's picks and the one-off
  // point milestones (so first clears pay out again). The campaign's place, the villagers
  // and the trophies are kept. (The title's SETTINGS menu: RESET HERO LEVEL.)
  resetLevel() {
    Object.assign(this.data, { blood: 0, bonus: PROGRESS.startPoints, picks: {}, claimed: {} });
    this.save();
  }

  respec(heroId) {
    this.data.picks[heroId] = [];
    this.save();
  }

  reset() { this.data = fresh(); this.save(); }

  // ------------------------------------------------------------ the hero's stats

  // The hero's stats with his picks and worn trophies applied (a deep copy: the shared data is never touched).
  // His birthright (data/characters.js): before the flag he wears `before` (Rurik: the old
  // sword, no fire), and the picks in a branch that needs it lie dormant until it's set.
  statsFor(heroId, base) {
    const picks = SKILL_TREES[heroId] ? this.picks(heroId) : [];
    const worn = this.worn();
    const bare = base.birthright && !this.hasFlag(base.birthright.flag);
    const gear = this.gearFor(heroId);
    if (!picks.length && !worn.length && !bare && !Object.keys(gear).length) return base;
    const s = deepCopy(base);
    s.gear = gear; // (the shop's pieces he has on: combat/ShopGear.js)
    s.skills = {};
    if (bare) Object.assign(s, deepCopy(base.birthright.before));
    for (const n of nodesOf(heroId)) if (picks.includes(n.id) && n.apply && !(n.needs && !this.hasFlag(n.needs))) n.apply(s);
    for (const id of worn) TROPHIES[id].apply(s); // (worn trophies: data/trophies.js)
    return s;
  }
}

function deepCopy(v) {
  if (Array.isArray(v)) return v.map(deepCopy);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v)) o[k] = deepCopy(v[k]);
    return o;
  }
  return v;
}
