// levelPacks.js — Which pictures each level needs, worked out from its own data.
//
// Boot used to load every level, enemy, boss and hero before the title: some 4.5 GB of decoded
// pictures. Now Boot loads what the title, the hero select and the menus show, and going into a
// level (scenes/LoadingScene.js) loads that level's PACK and lets go of what it doesn't use.
//
// Every file BootScene.preload asks for belongs to one group (groupOf, by its key):
//
//   menu              the title, the select, the menus. Loaded by Boot, kept for good. A key
//                     nothing below knows is menu too: new art is there from the start, at worst
//                     loaded sooner than it had to be.
//   shared            what any level can use: effects, gore, props, people, portraits, the
//                     castle scenes' art, sounds. Loaded on the way into the first level, kept.
//   enemy:<id>        a foe's painted strips (data/enemyStrips.js); enemy:<id>/guard the three
//                     he wears standing guard in the castle scenes
//   hero:<sheet>      a hero's strips; hero:<sheet>/walk the standing and walking ones, all he
//                     needs as a companion nobody plays
//   theme:<theme>     a level's scenery (data/levelArt.js); piece:<theme>/<name> a layer of it
//                     another level shows too; prop:<theme>/<name> a painted prop of it
//   ground:<name>     one paving (view/envArt.js GROUNDS)
//   backdrop:<name>   a stage's own painted panorama (its data's `backdrop`: the training yard)
//   road              the backdrop of the stages with no theme of their own
//
// levelPack() walks a stage's data for the words that name these things, so a wave or a prop
// added to a level is in its pack without a list to keep. tests/level-packs-test.js proves it.
//
// Plain logic (no Phaser).

import { ARENAS } from './stages.js';
import { ENEMIES, BAD_GUYS, WAVES } from './enemies.js';
import { ENEMY_STRIPS } from './enemyStrips.js';
import { LEVEL_ART } from './levelArt.js';
import { LANTERN_LOOKS } from './lanternPosts.js';
import { HERO_ANIMS } from './heroStrips.js';
import { ANIM_OVERRIDES } from './spriteStrips.js';
import { CHARACTERS } from './characters.js';
import { GROUNDS } from '../view/envArt.js';

// a foe in one of these roles wears a look of his own (scenes/ArenaScene.js makeView)
export const ROLE_LOOKS = { driver: 'wagonmaster', overseer: 'overseer', horn: 'hornblower', net: 'woodsman', headsman: 'headsman', forgemaster: 'forgemaster', crownguard: 'crownguard' };

// Foes the game's code brings on, beside the ones a level's data names (stage/VillageOpening.js
// commanders, stage/KingHakon.js PACK, stage/Tutorial.js, stage/WoodTraps.js's hounds). A plain
// soldier is in every pack: the castle scenes' messenger, the test scenes' men, a fallback.
const CODE_FOES = {
  village: ['penitent', 'gladiator', 'butcher', 'stalker'],
  gallowsWood: ['hound'],
};

// the king's guard in the castle scenes (scenes/CutawayScene.js GUARD_POSTS)
export const CASTLE_GUARD = ['gladiator', 'butcher', 'berserker', 'stalker', 'penitent', 'grunt'];
const GUARD_STRIPS = ['guard', 'walkD', 'walk'];

// Pieces of one level's scenery that the drawing code uses on any level: the rotten planks of a
// crumbling block and its chains (TerrainView), the boulder, a
// chained man's chain and the hanged (NpcView), stepping stones, the street's lamp posts.
const ANYWHERE = {
  mine: ['planks_rotten', 'duckboard_1', 'duckboard_3', 'timber_bridge', 'lift_chain', 'chain'],
  ascent: ['boulder'],
  wood: ['hanged_1', 'water_stone_1', 'water_stone_2', 'water_stone_3', 'water_stone_4', 'water_stone_5', 'water_stone_6'],
  village: ['decor_lantern'],
};
// Layers of one level's scenery that one other place shows: the mine ends in the Ascent's
// daylight (MineView.paintedDaylight), the castle's windows look out on the Keep's sky.
const BORROWED = { ascent: ['sky', 'far', 'mid'], keep: ['sky', 'far'] };
const BORROWS = { hollowMountain: ['piece:ascent/sky', 'piece:ascent/far', 'piece:ascent/mid'] };
// (a prop's painting that goes by other names in the levels: TerrainView, StageView.makeStreetProp)
// (and the siege pieces' other states and parts, view/SiegeAnim.js, wherever one stands)
const ALSO = { cartwreck: ['cart', 'haycart'], ...Object.fromEntries(['hurt', 'broken', 'arm', 'armbroken', 'wheel', 'barrel'].map((k) => [`catapult-${k}`, ['catapult']])) };
const CASTLE_VIEW = ['piece:keep/sky', 'piece:keep/far'];

// ------------------------------------------------------------ whose is this file?

// what the title and the select play (everything else that sounds waits for the first level)
export const MENU_SOUNDS = ['title', 'swingAlt', 'block', 'finisher'];

// the pictures no menu shows (BootScene.preload), by the start of their key
const SHARED = /^(mill-|crusher-|pause-frame|dialogue-frame-|executioner-banner|blood-ink-sheet|guard-fx-atlas|impale-puncture-rim|fx-(aim-line|impale-tip|hakon-arc)$|gfx-ring$|smear-|volley-mark|catapult-mark|siege-stone|kingswrath-mark|blade-(flame|ember|light)$|rurik-oathkeeper-raised|hakon-|king-|malgor-|town-church|church-bearers|shrine-oath-src|water-src|cage-src|caged-|cagecart-bars|vcage-|arrow-src|bolt-src|lantern-src|village-|gates-brazier-src|keep-|map-|bridge-log-src|wood-raft|bodies2?-src|stable-master|gore-|rubble-wall-src|collapse-|rockfall-src|fxsrc-|sprite-palette|hud-|shop-|oathkeeper-art|st-|props-(hd-)?src|pickups-hd-src|sprsrc-|props2src-|portrait-)|-sheet$/;

const HERO_SHEET = /^(ulricOath|ulric|hero-mage|hero-rogue)-(.+?)(-fire)?$/;
const HERO_KEYS = { ulric: 'ulric', ulricOath: 'ulricOath', 'hero-mage': 'mage', 'hero-rogue': 'rogue' };

// the strips a companion can show: standing, walking every way, running
const WALKING = ['idle', 'idleStrip', 'walk', 'walkU', 'walkD', 'walkUD', 'walkDD', 'sprint', 'jump', 'jumpStrip'];
const stripsOf = (anims) => new Set(WALKING.flatMap((n) => [...(anims?.[n]?.needs ?? []), ...(anims?.[n]?.frames ?? []).map((f) => String(f).split(':')[0])]));
const WALK_STRIPS = { mage: stripsOf(HERO_ANIMS.mage), rogue: stripsOf(HERO_ANIMS.rogue), ulric: stripsOf(ANIM_OVERRIDES.ulric), ulricOath: stripsOf(ANIM_OVERRIDES.ulricOath) };

// The group a file belongs to. `type`: the loader's ('image', 'audio', 'json'...).
export function groupOf(key, type = 'image') {
  if (type === 'json') return 'menu'; // (the heroes' frame data: tiny)
  if (type === 'audio') return MENU_SOUNDS.includes(key) ? 'menu' : 'shared';
  if (key === 'ulric' || key === 'ulricOath') return `hero:${key}/walk`;
  if (key.startsWith('hero-src-')) return 'menu';
  let m = HERO_SHEET.exec(key);
  if (m) { const h = HERO_KEYS[m[1]]; return `hero:${h}${WALK_STRIPS[h].has(m[2]) ? '/walk' : ''}`; }
  m = /^eflail-(.+)$/.exec(key); // (a real ball and chain's ball: data/flails.js)
  if (m) return `enemy:${m[1]}`;
  m = /^estrip-([^-]+)-(.+)$/.exec(key);
  if (m) return `enemy:${m[1]}${CASTLE_GUARD.includes(m[1]) && GUARD_STRIPS.includes(m[2]) ? '/guard' : ''}`;
  m = /^lvl(?:src)?-([^-]+)-(.+)$/.exec(key); // (lvl-: a whole picture, loaded under the name it's drawn by: levelArt.js `pictures`)
  if (m) {
    if (m[1] === 'fx' || ANYWHERE[m[1]]?.includes(m[2])) return 'shared';
    if (BORROWED[m[1]]?.includes(m[2])) return `piece:${m[1]}/${m[2]}`;
    if (m[2].startsWith('prop-')) return `prop:${m[1]}/${m[2].slice(5)}`;
    return `theme:${m[1]}`;
  }
  m = /^groundsrc-(.+)$/.exec(key);
  if (m) return `ground:${m[1]}`;
  m = /^(yard)-backdrop(-src)?$/.exec(key);
  if (m) return `backdrop:${m[1]}`;
  if (/^(skysrc|pillarsrc|plxsrc-.+)$/.test(key)) return 'road';
  return SHARED.test(key) ? 'shared' : 'menu';
}

// The group a texture the game MADE from those files belongs to (what goes when it is let go):
// the cut sheets, and whatever was cut again from them later under their name plus a suffix
// (-laid, -vpad4, -fade-..., -soft, -broken, a catapult's arm). null: nobody's, never freed.
const PROP_TEXTURE = new Map();
for (const [theme, A] of Object.entries(LEVEL_ART)) for (const [k, p] of Object.entries(A.props ?? {})) PROP_TEXTURE.set(p.texture ?? `prop-${k}`, [...(PROP_TEXTURE.get(p.texture ?? `prop-${k}`) ?? []), `prop:${theme}/${k}`]);
// (a strip cut into pictures of its own, `horse-gallop-0..5`: view/levelArt.js)
for (const [theme, A] of Object.entries(LEVEL_ART)) for (const [k, s] of Object.entries(A.strips ?? {})) for (let i = 0; i < s.frames; i++) PROP_TEXTURE.set(`${k}-${i}`, [groupOf(`lvlsrc-${theme}-strip-${k}`)]);
const PIECES = Object.fromEntries(Object.entries(BORROWED).map(([t, list]) => [t, [...list, ...(ANYWHERE[t] ?? [])]]));
export function groupsOfTexture(key) {
  if (key.startsWith('eflail-')) return [groupOf(key)];
  let m = /^enemy-([^-]+)-(.+)$/.exec(key);
  if (m) return ENEMY_STRIPS[m[1]] ? [groupOf(`estrip-${m[1]}-${m[2]}`)] : null;
  if (HERO_SHEET.test(key) && !key.startsWith('hero-src-')) return [groupOf(key)];
  if (key === 'ulric' || key === 'ulricOath') return [groupOf(key)];
  m = /^lvl-([^-]+)-(.+)$/.exec(key);
  if (m) {
    const list = PIECES[m[1]] ?? ANYWHERE[m[1]] ?? [];
    const piece = list.find((p) => m[2] === p || m[2].startsWith(`${p}-`));
    return [groupOf(`lvlsrc-${m[1]}-${piece ?? m[2]}`)];
  }
  m = /^ground-(?!edge-)(.+)$/.exec(key);
  if (m) { const g = groupOf(`groundsrc-${m[1]}`); return [g]; }
  if (key === 'sky' || /^pillar-\d+$/.test(key) || (/^plx-/.test(key) && key !== 'plx-fog')) return ['road'];
  if (/^yard-backdrop/.test(key)) return [groupOf(key)];
  if (key.startsWith('epilogue-')) return ['epilogue']; // (loaded by scenes/EpilogueScene.js itself, for the one time it shows)
  // (a prop: whole, broken, and the siege pieces' moving parts, view/SiegeAnim.js)
  return PROP_TEXTURE.get(key) ?? PROP_TEXTURE.get(key.replace(/(-broken)?(-(man\d+|arm|stone|base))?$/, '')) ?? null;
}

// ------------------------------------------------------------ what a level needs

// every word in a level's data, and the parts of the ones with a colon ('phase:bell')
export function wordsOf(data, out = new Set()) {
  if (typeof data === 'string') { out.add(data); for (const w of data.split(':')) out.add(w); }
  else if (Array.isArray(data)) for (const v of data) wordsOf(v, out);
  else if (data && typeof data === 'object') for (const v of Object.values(data)) wordsOf(v, out);
  return out;
}

// the painted strips a kind of foe wears: his own, or his kind's, and a boss's own look
function wears(word, out) {
  const E = ENEMIES[word];
  if (E) {
    out.add(E.strips ?? E.id ?? word);
    if (typeof E.look === 'string') out.add(E.look);
  }
  if (ENEMY_STRIPS[word]) out.add(word);
  if (ROLE_LOOKS[word]) out.add(ROLE_LOOKS[word]);
}

export function foesOf(stageId, { dev = false } = {}) {
  const D = ARENAS[stageId];
  const foes = new Set();
  for (const w of [...wordsOf(D), 'grunt', ...(CODE_FOES[stageId] ?? [])]) wears(w, foes);
  // (the test keys 1-7 and the old endless waves can send any of the first roster)
  if (dev) for (const w of [...BAD_GUYS, ...WAVES.flat()]) wears(w, foes);
  return [...foes].filter((id) => ENEMY_STRIPS[id]);
}

// The groups a run needs. heroes: who is played; oldSword: Rurik may still carry his old one
// here (his other sheet, as well as Oathkeeper's); dev: the test keys are on.
export function levelPack(stageId, { heroes = ['warrior'], oldSword = false, dev = false } = {}) {
  const D = ARENAS[stageId] ?? ARENAS.oath;
  const id = ARENAS[stageId] ? stageId : 'oath';
  const words = wordsOf(D);
  const pack = new Set(['menu', 'shared']);
  const add = (...groups) => { for (const g of groups) pack.add(g); };
  // --- the foes
  for (const foe of foesOf(id, { dev })) { add(`enemy:${foe}`); if (CASTLE_GUARD.includes(foe)) add(`enemy:${foe}/guard`); }
  // --- the heroes: the ones played in full, and in full too the ones who fight beside them;
  // the rest walk along (view/NpcView.js makeCompanions)
  for (const [hero, c] of Object.entries(CHARACTERS)) {
    const full = heroes.includes(hero) || !!D.allies;
    const sheets = hero === 'warrior' ? ['ulricOath', ...(oldSword || id === 'village' ? ['ulric'] : [])] : [c.archetype ?? c.id];
    for (const s of sheets) { add(`hero:${s}/walk`); if (full) add(`hero:${s}`); }
  }
  // --- the scenery
  const themes = new Set(D.theme ? [D.theme] : []);
  for (const l of D.lanternPosts ?? []) if (LANTERN_LOOKS[l.look]) themes.add(LANTERN_LOOKS[l.look].theme);
  for (const t of themes) add(`theme:${t}`, ...(BORROWED[t] ?? []).map((n) => `piece:${t}/${n}`));
  // (props: this level's own, and any other level's painting of a thing that stands here)
  for (const [t, A] of Object.entries(LEVEL_ART)) {
    for (const [k, p] of Object.entries(A.props ?? {})) {
      const name = (p.texture ?? k).replace(/^prop-/, '');
      const own = name.startsWith(`${t}-`); // (its own version of a common thing: never drawn on another level)
      if (t === D.theme || (!own && [k, name, ...(ALSO[name] ?? [])].some((w) => words.has(w)))) add(`prop:${t}/${k}`);
    }
  }
  for (const w of words) if (GROUNDS[w] && w !== D.theme) add(`ground:${w}`);
  if (D.backdrop) add(groupOf(D.backdrop.key));
  if (!D.theme) add('road', ...['cathedral', 'village', 'castle'].map((g) => `ground:${g}`));
  add(...(BORROWS[id] ?? []));
  // --- the king's scene after it
  if (D.cutaway || dev) add(...castlePack()); // (dev: the test menu plays them on any level)
  return pack;
}

// what a castle scene (scenes/CutawayScene.js) needs over what every level has
export function castlePack() {
  return ['enemy:grunt', 'enemy:grunt/guard', ...CASTLE_GUARD.map((id) => `enemy:${id}/guard`), ...CASTLE_VIEW];
}

// The order a level's missing groups are loaded in: everything but the foes, then the foes a few
// at a time. A foe's paintings take more memory than the strips cut from them, and all of a
// level's at once (some 1.8 GB, twice over: the browser's copy and the graphics card's) is what
// a small machine can't hold; each lot is cut and its paintings let go before the next comes in.
const FOES_AT_ONCE = 2;
export function loadOrder(groups) {
  const lots = [new Set()]; const foes = new Map();
  for (const g of groups) {
    const id = /^enemy:([^/]+)/.exec(g)?.[1];
    if (!id) lots[0].add(g);
    else foes.set(id, [...(foes.get(id) ?? []), g]);
  }
  const each = [...foes.values()];
  for (let i = 0; i < each.length; i += FOES_AT_ONCE) lots.push(new Set(each.slice(i, i + FOES_AT_ONCE).flat()));
  return lots.filter((l) => l.size);
}
