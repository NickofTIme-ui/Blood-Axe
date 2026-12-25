// Loading level by level (src/data/levelPacks.js): walks every stage's data, and the code that
// draws it, and proves that whatever a level can show is in its pack; then lets levels go and
// takes them back in turn (src/view/packs.js) and proves nothing needed is ever let go.
import assert from 'node:assert/strict';
import fs from 'node:fs';

class Scene { constructor(key) { this.key = key; } }
globalThis.Phaser = { Scene, Math: { Clamp: (v, a, b) => Math.min(b, Math.max(a, v)) }, BlendModes: {}, Textures: { FilterMode: {} }, GameObjects: {}, Display: {} };
globalThis.window ??= globalThis; globalThis.location ??= { search: '' };
globalThis.document ??= { getElementById: () => null, querySelector: () => null, addEventListener() {}, createElement: () => ({ style: {}, getContext: () => null }) };

const { BootScene } = await import('../src/scenes/BootScene.js');
const P = await import('../src/data/levelPacks.js');
const { ARENAS } = await import('../src/data/stages.js');
const { ENEMIES, BAD_GUYS } = await import('../src/data/enemies.js');
const { ENEMY_STRIPS } = await import('../src/data/enemyStrips.js');
const { LEVEL_ART } = await import('../src/data/levelArt.js');
const { LANTERN_LOOKS } = await import('../src/data/lanternPosts.js');
const { HERO_ANIMS } = await import('../src/data/heroStrips.js');
const { ANIM_OVERRIDES } = await import('../src/data/spriteStrips.js');
const { CHARACTERS } = await import('../src/data/characters.js');
const { GROUNDS } = await import('../src/view/envArt.js');
const packs = await import('../src/view/packs.js');
const { NetSession, loopPair } = await import('../src/net/Session.js');

let n = 0;
const ok = (c, msg) => { n++; assert.ok(c, msg); };
const read = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const all = (dir) => fs.readdirSync(new URL(`../src/${dir}`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${dir}/${f}`);

// ---- every file the game asks for, as Boot lists them
const files = [];
class Loader { image(key, url) { this.addFile({ type: 'image', key, url }); } spritesheet(key, url) { this.addFile({ type: 'spritesheet', key, url }); } json(key, url) { this.addFile({ type: 'json', key, url }); } audio(key, url) { this.addFile({ type: 'audio', key, url }); } addFile(f) { files.push(...[f].flat()); } on() {} }
const boot = Object.assign(new BootScene(), { load: new Loader(), cameras: { main: { setOrigin() { return this; }, setZoom() { return this; } } } });
boot.queueArt();
const groupOf = new Map(files.map((f) => [`${f.type === 'audio' || f.type === 'json' ? f.type : 'image'}|${f.key}`, P.groupOf(f.key, f.type)]));
const inPack = (pack, key) => { const g = groupOf.get(`image|${key}`); return !!g && pack.has(g); };
ok(files.length > 1200, `only ${files.length} files listed`);

// (the sieve: Boot's own preload takes the menus' files and nothing else)
{
  const taken = files.length;
  packs.sift(boot, new Set(['menu'])); boot.queueArt(); packs.unsift(boot);
  const got = files.splice(taken);
  ok(got.length && got.every((f) => P.groupOf(f.key, f.type) === 'menu'), 'boot takes more than the menus');
  ok(got.length < 40, `boot asks for ${got.length} files`);
  ok(!Object.hasOwn(boot.load, 'addFile'), 'the sieve is taken off again');
}

// ---- what the menus show and play is there from the start
for (const f of ['scenes/TitleScene.js', 'scenes/SelectScene.js', 'view/TitleBackdrop.js']) {
  const src = read(f);
  for (const [, key] of src.matchAll(/(?:exists|image)\((?:[^()'"`]*, *)*'([\w-]+)'/g)) if (!key.startsWith('__')) ok(groupOf.get(`image|${key}`) === 'menu', `${f} shows ${key}, which boot doesn't load`);
  for (const [, args] of src.matchAll(/playSfx\(this, ([^{]+)/g)) for (const [, key] of args.matchAll(/'(\w+)'/g)) ok(P.MENU_SOUNDS.includes(key), `${f} plays ${key}, which boot doesn't load`);
  for (const [, key] of src.matchAll(/playMusic\(this, '(\w+)'/g)) ok(P.MENU_SOUNDS.includes(key), `${f} plays ${key}`);
}
for (const id of Object.keys(CHARACTERS)) ok(groupOf.get(`image|hero-src-${id}`) === 'menu' && groupOf.get(`image|select-portrait-${id}`) === 'menu', `${id} on the select`);
ok(P.groupOf('some-new-title-art') === 'menu' && P.groupOf('newSound', 'audio') === 'shared', 'art nobody has sorted yet is loaded');

// ---- the foes
const sheetsOf = (word, role) => { // (ArenaScene.makeView)
  const E = ENEMIES[word];
  return [P.ROLE_LOOKS[role], typeof E?.look === 'string' ? E.look : null, E?.strips ?? E?.id ?? word].filter((id) => id && ENEMY_STRIPS[id]);
};
const wholeFoe = (pack, id, where) => { for (const name of Object.keys(ENEMY_STRIPS[id])) ok(inPack(pack, `estrip-${id}-${name}`), `${where}: ${id}'s ${name} isn't in the pack`); };
// every object in the data, whatever holds it
const objects = (v, out = []) => { if (Array.isArray(v)) v.forEach((x) => objects(x, out)); else if (v && typeof v === 'object') { out.push(v); Object.values(v).forEach((x) => objects(x, out)); } return out; };
// the code that sends foes of its own, and the stages it runs in
const SENDERS = { 'stage/VillageOpening.js': ['village'], 'stage/KingHakon.js': ['village'], 'stage/MillRescue.js': ['village'], 'stage/WellRescue.js': ['village'], 'stage/Tutorial.js': ['practice'], 'stage/WoodTraps.js': ['gallowsWood'] };
for (const f of [...all('stage'), ...all('entities')]) if (/createEnemy\(/.test(read(f)) && !['stage/Stage.js', 'entities/Enemy.js'].includes(f)) ok(SENDERS[f], `${f} sends foes: say in which stages (and add them to CODE_FOES)`);

for (const [stageId, D] of Object.entries(ARENAS)) for (const heroes of [['warrior'], ['mage'], ['rogue'], ['warrior', 'mage'], ['mage', 'rogue'], ['rogue', 'rogue']]) for (const oldSword of [false, true]) {
  const pack = P.levelPack(stageId, { heroes, oldSword });
  const at = `${stageId} (${heroes})`;
  ok(pack.has('menu') && pack.has('shared'), at);
  for (const o of objects(D)) {
    for (const v of Object.values(o)) for (const w of [v].flat(3)) {
      if (typeof w !== 'string') continue;
      for (const word of w.split(':')) if (ENEMIES[word] || ENEMY_STRIPS[word]) for (const id of sheetsOf(word, o.role)) wholeFoe(pack, id, at);
    }
    if (o.role && P.ROLE_LOOKS[o.role]) wholeFoe(pack, P.ROLE_LOOKS[o.role], at);
    if (typeof o.look === 'string' && ENEMY_STRIPS[o.look]) wholeFoe(pack, o.look, at);
  }
  wholeFoe(pack, 'grunt', at);
  for (const [f, stages] of Object.entries(SENDERS)) if (stages.includes(stageId) && fs.existsSync(new URL(`../src/${f}`, import.meta.url))) {
    for (const [, word] of read(f).matchAll(/'(\w+)'/g)) if (ENEMIES[word] && word !== 'king') for (const id of sheetsOf(word)) wholeFoe(pack, id, `${at}, ${f}`);
  }
  // (KingHakon.js's 'king' marks his men, it isn't King Vaurath)
  // a boss is seen in his kind's strips for the moment before he puts on his own look
  for (const o of objects(D)) if (o.type && ENEMIES[o.type] && o.look) for (const id of sheetsOf(o.type)) wholeFoe(pack, id, at);

  // ---- the heroes: whoever is played (or fights beside you) in full; the rest can walk
  for (const [hero, c] of Object.entries(CHARACTERS)) {
    const full = heroes.includes(hero) || D.allies;
    const looks = hero === 'warrior' ? [c.sprite, ...(oldSword || stageId === 'village' ? [c.birthright.before.sprite] : [])] : [c.archetype];
    for (const look of looks) {
      const key = hero === 'warrior' ? look : `hero-${look}`;
      const mine = files.filter((f) => f.type === 'image' && (f.key === key || f.key.startsWith(`${key}-`)));
      ok(mine.length > 20, `${key}: ${mine.length} strips`);
      if (full) for (const f of mine) ok(inPack(pack, f.key), `${at}: ${f.key}`);
      const A = hero === 'warrior' ? ANIM_OVERRIDES[look] : HERO_ANIMS[look];
      for (const a of ['idle', 'idleStrip', 'walk', 'walkU', 'walkD', 'walkUD', 'walkDD', 'sprint']) for (const s of new Set((A[a]?.frames ?? []).map((q) => q.split(':')[0]))) ok(inPack(pack, `${key}-${s}`), `${at}: ${hero} can't ${a} (${s})`);
      if (hero === 'warrior') ok(inPack(pack, look), `${at}: ${look}'s first sheet`);
    }
  }

  // ---- the scenery: all of its own theme, its lanterns, its floors
  for (const f of files) if (D.theme && f.key.startsWith(`lvlsrc-${D.theme}-`)) ok(inPack(pack, f.key), `${at}: ${f.key}`);
  for (const l of D.lanternPosts ?? []) { const L = LANTERN_LOOKS[l.look]; if (L) ok(inPack(pack, `lvlsrc-${L.theme}-${L.art}`), `${at}: lantern ${l.look}`); }
  for (const s of D.sections ?? []) if (GROUNDS[s.ground]) ok(inPack(pack, `groundsrc-${s.ground}`), `${at}: floor ${s.ground}`);
  if (!D.theme) for (const k of ['skysrc', 'pillarsrc', 'groundsrc-cathedral']) ok(inPack(pack, k), `${at}: ${k}`);

  // ---- the props: each is drawn with the same painting as when every level was in memory
  // (StageView.propKey, on the painted props of all levels and of this pack's alone)
  const painted = (has) => new Set(Object.entries(LEVEL_ART).flatMap(([t, A]) => Object.entries(A.props ?? {}).filter(([k]) => has(`lvlsrc-${t}-prop-${k}`)).map(([k, p]) => p.texture ?? `prop-${k}`)));
  const every = painted(() => true); const here = painted((k) => inPack(pack, k));
  const pick = (kind, set) => (D.theme && set.has(`prop-${D.theme}-${kind}`) ? `prop-${D.theme}-${kind}` : set.has(`prop-${kind}`) ? `prop-${kind}` : null);
  for (const o of objects(D)) for (const w of [o.kind, o.look, o.type]) if (typeof w === 'string') {
    ok(pick(w, every) === pick(w, here), `${at}: ${w} loses its painting`);
    if (['cart', 'haycart'].includes(w)) ok(here.has('cartwreck'), `${at}: the cart`);
  }
  // ---- the king's scene after it: his guard's poses, the messenger, the Keep outside
  if (D.cutaway) {
    for (const id of P.CASTLE_GUARD) for (const s of ['guard', 'walkD', 'walk']) if (ENEMY_STRIPS[id][s]) ok(inPack(pack, `estrip-${id}-${s}`), `${at}: castle guard ${id}/${s}`);
    for (const s of ['sky', 'far']) ok(inPack(pack, `lvlsrc-keep-${s}`), `${at}: the Keep's ${s}`);
  }
}
{ // the castle's guard, as CutawayScene posts them; the test menu can play the scenes anywhere; the test keys' foes
  const posts = [...read('scenes/CutawayScene.js').matchAll(/\{ id: '(\w+)', strip: '(\w+)'/g)];
  ok(posts.length >= 6, 'guard posts found');
  for (const [, id, strip] of posts) ok(P.groupOf(`estrip-${id}-${strip}`) === `enemy:${id}/guard`, `${id} on guard`);
  for (const s of Object.keys(ARENAS)) {
    const dev = P.levelPack(s, { dev: true });
    for (const g of P.castlePack()) ok(dev.has(g), `${s}: test menu, ${g}`);
    for (const id of BAD_GUYS) for (const look of sheetsOf(id)) wholeFoe(dev, look, `${s}: test keys`);
  }
}

// ---- code that names one level's painting: drawn on that level only, or in every pack.
// OWN: the files that only run on that theme, and pieces checked by hand to be guarded by it
const OWN = { 'view/VillageView.js': 'village', 'view/WoodView.js': 'wood', 'view/WoodWeather.js': 'wood', 'view/WoodTrapsView.js': 'wood', 'view/MineView.js': 'mine', 'view/OreCarts.js': 'mine', 'view/AscentView.js': 'ascent', 'view/AscentRouteView.js': 'ascent', 'view/AscentFinish.js': 'ascent', 'view/AscentPlates.js': 'ascent', 'view/AscentDestruction.js': 'ascent', 'view/GatesView.js': 'gates', 'view/KeepView.js': 'keep' };
const GUARDED = new Set([ // (TerrainView: each behind `this.mine`, `this.village`, `this.theme === ...`)
  'mine/chasm', 'mine/chasm_wide', 'mine/pillar', 'mine/portcullis', 'mine/lift', 'mine/stone_0', 'mine/ore_cart',
  'keep/surf-chasm', 'keep/tile-forge', 'keep/surf-crucible', 'keep/surf-chain', 'ascent/gorge', 'gates/surf-rock_front', 'gates/surf-ledge_lip',
  'village/roof_gap', 'village/surf-roof_front', 'village/roof_gable', 'village/roof_house',
]);
const BORROWERS = { 'view/MineView.js': 'hollowMountain', 'scenes/CutawayScene.js': 'village' };
for (const f of [...all('view'), ...all('effects'), ...all('scenes'), ...all('stage'), ...all('entities')]) {
  const src = read(f);
  const named = [...src.matchAll(/artKey\('(\w+)', *'([\w-]+)'\)/g), ...src.matchAll(/'lvl-(\w+?)-([\w-]+?)'/g)].map((m) => [m[1], m[2]]);
  for (const [theme, name] of named) {
    const key = `lvlsrc-${theme}-${name}`;
    if (!groupOf.has(`image|${key}`)) continue; // (a stand-in's or a derived name)
    const g = P.groupOf(key);
    ok(g === 'shared' || OWN[f] === theme || GUARDED.has(`${theme}/${name}`) || P.levelPack(BORROWERS[f] ?? 'practice').has(g), `${f} draws ${theme}/${name} on any level, but only its own loads it (levelPacks.js ANYWHERE)`);
  }
}
for (const k of ['ascent-sky', 'ascent-far', 'ascent-mid']) ok(P.levelPack('hollowMountain').has(P.groupOf(`lvlsrc-${k}`)), `the mine's end: ${k}`);

// ---- loaded in lots: every group once, a foe never split, no more than two foes together
for (const s of Object.keys(ARENAS)) {
  const pack = P.levelPack(s, { dev: true }); const lots = P.loadOrder(pack);
  assert.deepEqual(lots.flatMap((l) => [...l]).sort(), [...pack].sort(), `${s}: the lots are the pack`); n++;
  ok(lots[0].has('shared') && ![...lots[0]].some((g) => g.startsWith('enemy:')), `${s}: the foes come last`);
  const at = new Map();
  lots.forEach((l, i) => { const ids = new Set([...l].filter((g) => g.startsWith('enemy:')).map((g) => g.slice(6).split('/')[0])); ok(ids.size <= 2, `${s}: ${ids.size} foes at once`); for (const id of ids) { ok(!at.has(id), `${s}: ${id} split`); at.set(id, i); } });
}

// ---- nothing is orphaned: every group is in some run's pack
{
  const used = new Set();
  for (const s of Object.keys(ARENAS)) for (const g of P.levelPack(s, { heroes: Object.keys(CHARACTERS), oldSword: true, dev: true })) used.add(g);
  const lost = [...new Set(groupOf.values())].filter((g) => !used.has(g));
  assert.deepEqual(lost, [], 'groups no level loads'); n++;
}

// ------------------------------------------------------------ letting go and taking back

// the textures made from a file (BootScene, levelArt.js), and some cut from those later
function madeFrom(key) {
  let m;
  if ((m = /^estrip-(.+)$/.exec(key))) return [`enemy-${m[1]}`];
  if ((m = /^groundsrc-(.+)$/.exec(key))) return [`ground-${m[1]}`];
  if ((m = /^plxsrc-(.+)$/.exec(key))) return [`plx-${m[1]}`];
  if (key === 'skysrc') return ['sky'];
  if (key === 'pillarsrc') return ['pillar-0', 'pillar-1', 'pillar-2', 'pillar-3'];
  if ((m = /^fxsrc-(.+)$/.exec(key))) return [`fx-${m[1]}`];
  if ((m = /^sprsrc-(.+)$/.exec(key))) return [`spr-${m[1]}`];
  if ((m = /^props2src-(.+)$/.exec(key))) return [`prop-crate-${m[1]}`];
  if ((m = /^lvlsrc-(\w+)-(.+)$/.exec(key))) {
    const p = m[2].startsWith('prop-') && LEVEL_ART[m[1]].props[m[2].slice(5)];
    if (p) { const t = p.texture ?? m[2]; return p.pair ? [t, `${t}-broken`, `${t}-arm`] : [t]; }
    if (m[2].startsWith('strip-')) return Array.from({ length: LEVEL_ART[m[1]].strips[m[2].slice(6)].frames }, (_, i) => `${m[2].slice(6)}-${i}`);
    const k = `lvl-${m[1]}-${m[2]}`;
    return m[2] === 'ground' ? [k, `${k}-laid`] : [k, `${k}-vpad4`, `${k}-fade-0.1-0.1-0-0`, `${k}-soft`];
  }
  return [key];
}
const T = { map: new Map(), exists(k) { return this.map.has(k); }, getTextureKeys() { return [...this.map.keys()]; }, get(k) { return { source: [this.img?.get(k)].filter(Boolean).map((image) => ({ image })) }; }, remove(k) { assert.ok(this.map.delete(k), `${k} removed twice`); } };
const reg = new Map(); const registry = { get: (k) => reg.get(k), set: (k, v) => reg.set(k, v) };
const onScreen = []; const anims = {};
const scene = { textures: T, registry, game: { scene: { scenes: [{ children: { list: onScreen } }] }, anims: { anims: { entries: anims } } } };
const foreign = ['__DEFAULT', 'glow', 'rag-grunt|f3', 'shockmask-x', 'piece-head-1', 'shrine-oath-village', 'ground-edge-3000', 'plx-fog', 'hero-warrior', 'hero-mage', 'body-0', 'ulricless']; // (nobody's: made by the game, never let go)
for (const k of foreign) T.map.set(k, 1);

function enter(stage, opts) { // (LoadingScene, without the pictures)
  const pack = P.levelPack(stage, opts);
  const groups = new Set(packs.missing(pack));
  const freed = packs.freeUnused(scene, pack);
  const sheets = {}; const levelArt = [];
  for (const f of files) if (f.type !== 'audio' && f.type !== 'json' && groups.has(P.groupOf(f.key, f.type))) for (const k of madeFrom(f.key)) {
    ok(!T.exists(k) || k.startsWith('prop-bell'), `${stage}: ${k} made again while still here`);
    T.map.set(k, 1);
    if (k.startsWith('lvl-') || f.key.includes('-prop-')) levelArt.push(k);
    const e = /^enemy-(\w+)-/.exec(k); if (e && groups.has(`enemy:${e[1]}`)) sheets[e[1]] = { key: `enemy-${e[1]}` };
  }
  registry.set('enemySprites', { ...registry.get('enemySprites'), ...sheets });
  packs.publish(scene, 'levelArt', levelArt);
  packs.publish(scene, 'grounds', T.getTextureKeys().filter((k) => /^ground-(?!edge)/.test(k)).map((k) => k.slice(7)));
  packs.markLoaded(groups);
  // everything its pack promises is here, and nothing another level left behind
  for (const f of files) {
    if (f.type === 'audio' || f.type === 'json') continue;
    const g = P.groupOf(f.key, f.type);
    for (const k of madeFrom(f.key)) {
      if (pack.has(g)) ok(T.exists(k), `${stage}: ${k} is gone`);
      const owners = P.groupsOfTexture(k);
      if (g !== 'menu' && g !== 'shared') ok(owners?.includes(g), `${k} should belong to ${g}, not ${owners}`);
      else ok(!owners || owners.every((o) => o === 'menu' || o === 'shared'), `${k} is for good, not ${owners}'s`);
      if (T.exists(k) && !held.has(k) && owners) ok(owners.some((o) => pack.has(o)), `${stage}: ${k} left behind`);
    }
  }
  for (const k of foreign) ok(T.exists(k), `${k} was nobody's to let go`);
  for (const k of registry.get('levelArt')) ok(T.exists(k), `levelArt still lists ${k}`);
  for (const g of registry.get('grounds')) ok(T.exists(`ground-${g}`), `grounds still lists ${g}`);
  for (const id of Object.keys(registry.get('enemySprites'))) ok(pack.has(`enemy:${id}`), `${stage}: ${id}'s sheet still listed`);
  assert.deepEqual(packs.missing(pack), []); n++;
  return { keys: T.getTextureKeys().sort(), freed };
}
const held = new Set();
packs.markLoaded(['menu']); // (Boot's)
for (const f of files) if (f.type === 'image' && P.groupOf(f.key) === 'menu') T.map.set(f.key, 1);
const story = ['village', 'gallowsWood', 'hollowMountain', 'shatteredAscent', 'ironGates', 'blackKeep'];
const first = {};
for (const s of [...story, ...Object.keys(ARENAS)]) first[s] = enter(s).keys;
for (const s of [...story].reverse()) assert.deepEqual(enter(s).keys, first[s], `${s} comes back whole`);
// a restart lets nothing go and loads nothing; other heroes only change the heroes
ok(enter('village').freed.length === 0, 'a restart frees nothing');
{
  const was = T.getTextureKeys();
  const { freed } = enter('village', { heroes: ['rogue'] });
  ok(freed.length && freed.every((k) => /^ulric/.test(k)), `another hero: ${freed.filter((k) => !/^ulric/.test(k)).slice(0, 3)}`);
  ok(was.length > 0 && T.exists('hero-rogue-combo1'), 'the rogue is in');
}
// what is still shown, or an animation holds, is not let go under it
enter('village');
held.add('lvl-village-wall'); held.add('enemy-ghoul-walk');
onScreen.push({ list: [{ texture: { key: 'lvl-village-wall' } }] }); anims.x = { frames: [{ textureKey: 'enemy-ghoul-walk' }] };
{
  const pack = P.levelPack('gallowsWood');
  const freed = packs.freeUnused(scene, pack);
  ok(T.exists('lvl-village-wall') && T.exists('enemy-ghoul-walk') && freed.includes('enemy-ghoul-react'), 'held textures stay');
}

// the pixels go with a texture, but not a picture another texture still shows
{
  const cv = { tagName: 'CANVAS', width: 9, height: 9 }; const shared = { tagName: 'CANVAS', width: 9, height: 9 };
  T.img = new Map([['gone', cv], ['src', shared], ['prop', shared]]);
  for (const k of T.img.keys()) T.map.set(k, 1);
  packs.dropTextures(T, ['gone', 'src']);
  ok(cv.width === 0 && shared.width === 9 && !T.exists('src') && T.exists('prop'), 'emptied, unless still shown');
  T.map.delete('prop'); T.img = null;
}

// a canvas made into a texture isn't read back and kept (Phaser would, twice the memory)
{
  const { leanCanvases } = await import('../src/view/leanCanvases.js');
  class Ctx { getImageData() { return { data: 'pixels' }; } }
  const ctx = new Ctx(); const canvas = { getContext: () => ctx };
  const tm = { addCanvas(key, cv) { return { key, imageData: cv.getContext('2d').getImageData(0, 0, 1, 1) }; } };
  leanCanvases(tm); leanCanvases(tm);
  ok(tm.addCanvas('k', canvas).imageData === null, 'no copy kept');
  ok(ctx.getImageData().data === 'pixels', 'and the canvas can still be read');
  ok(!/\.(getPixels?|setPixel|getData)\(/.test([...all('view'), ...all('effects'), ...all('scenes')].map(read).join('')), 'nothing draws on a texture pixel by pixel');
}

// files that don't come: asked for again, plainly; what still fails is tried on the next way in
{
  const { LoadingScene } = await import('../src/scenes/LoadingScene.js');
  const urls = []; let opens = (u) => !u.includes('bad');
  globalThis.Image = class { set src(u) { urls.push(u); setTimeout(() => (opens(u) ? this.onload() : this.onerror())); } };
  const L = new LoadingScene(); const tex = new Map([['in', 1]]);
  Object.assign(L, { textures: { exists: (k) => tex.has(k), addImage: (k, i) => tex.set(k, i) }, groups: new Set(['enemy:ghoul']), short: null });
  let built = 0; L.build = () => { built++; };
  L.asked = new Map(['in', 'dropped', 'gone', 'bad'].map((key) => [`image|${key}`, { type: 'image', key, url: `${key}.png` }]));
  L.absent = new Set(['image|gone']);
  await L.rescue();
  ok(built === 1 && tex.has('dropped') && !tex.has('bad') && urls.join() === 'dropped.png,bad.png', `asked again: ${urls}`);
  assert.deepEqual(L.lost().map((f) => f.key), ['bad']); n++;
  packs.markLoaded(['enemy:ghoul']); packs.forget(['enemy:ghoul']);
  ok(packs.missing(new Set(['enemy:ghoul'])).length === 1, 'a group with a hole in it is loaded again next time');
}

// ------------------------------------------------------------ the gate, and two machines
{
  const started = [];
  const arena = { registry, scene: { start: (k, d) => started.push([k, d]) } };
  packs.markLoaded(P.levelPack('practice', { oldSword: true }));
  ok(!packs.goLoad(arena, { stage: 'practice' }) && !started.length, 'all in: straight on');
  ok(packs.goLoad(arena, { stage: 'blackKeep', section: 3 }) && started[0][0] === 'Loading' && started[0][1].section === 3, 'not in: by the loading screen, with the same data');
  ok(!packs.goLoad(arena, { stage: 'blackKeep', loaded: true }), 'from the loading screen: straight on');
  ok(packs.goLoad(arena, { stage: 'practice', mode: 'net' }), 'online: always by the loading screen');

  const [a, b] = loopPair(2, 2);
  const A = new NetSession(a, 0, null, 7); const B = new NetSession(b, 1, null, 7);
  const tick = () => { a.flush(); b.flush(); };
  A.sayLoaded(); for (let i = 0; i < 9; i++) tick();
  ok(!A.bothLoaded && B.partnerLoads === 1, 'the quick one waits');
  B.sayLoaded(); ok(B.bothLoaded, 'the slow one goes at once');
  for (let i = 0; i < 9; i++) tick(); ok(A.bothLoaded, 'and then the quick one');
  // the next level: A is there first, his word reaches B while B still plays the last one
  A.sayLoaded(); for (let i = 0; i < 9; i++) tick(); B.sayLoaded(); ok(B.bothLoaded && !A.bothLoaded, 'counted, not missed');
  b.close(); ok(A.bothLoaded, 'a partner who leaves is not waited for');
}

console.log(`level packs: ${files.length} files in ${new Set(groupOf.values()).size} groups; ${n} checks passed`);
