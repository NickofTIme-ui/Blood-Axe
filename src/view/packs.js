// packs.js — The pictures in memory: which groups (data/levelPacks.js) are loaded, letting go
// of the ones the next level doesn't use, and the gate on the way into a level.

import { groupOf, groupsOfTexture, levelPack, CASTLE_GUARD } from '../data/levelPacks.js';
import { sharedProgress } from '../progression/Progress.js';
import { DEV, TEST } from '../config/testMode.js';

const loaded = new Set();
export const isLoaded = (group) => loaded.has(group);
export const markLoaded = (groups) => { for (const g of groups) loaded.add(g); };
export const forget = (groups) => { for (const g of groups) loaded.delete(g); };
export const missing = (pack) => [...pack].filter((g) => !loaded.has(g));

// Everything BootScene.queueArt asks for goes past here: only files of these groups (or that
// `want` picks) are queued, the rest is not even fetched.
export function sift(scene, groups, want = null) {
  const pick = want ?? ((f) => groups.has(groupOf(f.key, f.type)));
  const add = Object.getPrototypeOf(scene.load).addFile;
  scene.load.addFile = function sifted(files) { return add.call(this, (Array.isArray(files) ? files : [files]).filter(pick)); };
}
export function unsift(scene) { delete scene.load.addFile; }

// The pack for a run: `data` is what ArenaScene is started with.
export function packFor(scene, data) {
  const net = data.mode === 'net';
  return levelPack(data.stage, {
    heroes: data.players ?? [data.characterId ?? 'warrior'],
    // (a campaign not yet past Hakon's gift, or one jumped about in: Rurik has his old sword)
    oldSword: !net && !sharedProgress(scene.registry).hasFlag('oathkeeper'),
    dev: !net && (DEV.on || TEST.on),
  });
}

// ArenaScene.create asks first: true = this level's pictures aren't all in, and the loading
// screen has taken over (it starts the arena again with the same data, `loaded`). Online every
// start goes by it, loaded or not, so the two machines always wait for each other there.
export function goLoad(scene, data) {
  if (data.loaded || (data.mode !== 'net' && !missing(packFor(scene, data)).length)) return false;
  scene.scene.start('Loading', data);
  return true;
}

// A list the arena reads from the registry (the painted levels' keys, the floors...): what was
// just made is added to what is there, and what has been let go drops out.
export function publish(scene, name, made, exists = () => true) {
  const all = [...new Set([...(scene.registry.get(name) ?? []), ...made])].filter(exists);
  scene.registry.set(name, made instanceof Set ? new Set(all) : all);
}

// every texture something on screen, or an animation, still holds
function inUse(game) {
  const keys = new Set();
  const look = (o) => { for (const t of [o?.texture, o?.displayTexture]) if (t?.key) keys.add(t.key); for (const c of (Array.isArray(o?.list) ? o.list : [])) look(c); };
  for (const s of game.scene?.scenes ?? []) for (const o of s.children?.list ?? []) look(o);
  for (const a of Object.values(game.anims?.anims?.entries ?? {})) for (const f of a.frames ?? []) keys.add(f.textureKey);
  return keys;
}

// Take textures away, and their pixels with them. The graphics card's copy goes at once; the
// browser keeps its own (the picture, or the canvas it was cut on: as much again) until it next
// tidies up, which it is in no hurry to do, so those are emptied by hand. Not one that another
// texture shows too (a see-through prop's painting is its texture as it stands).
export function dropTextures(T, keys) {
  const images = new Set();
  for (const key of keys) { for (const s of T.get(key).source ?? []) images.add(s.image); T.remove(key); }
  for (const key of images.size ? T.getTextureKeys() : []) for (const s of T.get(key).source ?? []) images.delete(s.image);
  for (const img of images) {
    if (img?.tagName === 'CANVAS') { img.width = 0; img.height = 0; } else if (img?.tagName === 'IMG') img.removeAttribute('src');
  }
}

// Let go of every loaded group the pack doesn't name, and of the textures made from it. A
// texture nobody owns (data/levelPacks.js groupsOfTexture: null) stays, and so does one that is
// still in use. Returns the keys freed.
export function freeUnused(scene, pack) {
  const T = scene.textures; const R = scene.registry;
  const held = inUse(scene.game);
  const freed = [];
  for (const key of T.getTextureKeys()) {
    const groups = groupsOfTexture(key);
    if (!groups || groups.some((g) => pack.has(g)) || held.has(key)) continue;
    freed.push(key);
  }
  dropTextures(T, freed);
  for (const g of [...loaded]) if (!pack.has(g)) loaded.delete(g);
  // what was noted down about them goes too, so nothing asks for a picture that has gone
  const sheets = { ...R.get('enemySprites') }; const guard = { ...R.get('castleFigures') };
  for (const id of Object.keys(sheets)) if (!loaded.has(`enemy:${id}`)) delete sheets[id];
  for (const id of CASTLE_GUARD) if (!loaded.has(`enemy:${id}/guard`)) delete guard[id];
  R.set('enemySprites', sheets); R.set('castleFigures', guard);
  const cuts = R.get('siegeCuts'); // (view/SiegeAnim.js: a catapult's parts)
  if (cuts) for (const key of freed) delete cuts[key];
  publish(scene, 'levelArt', [], (k) => T.exists(k));
  publish(scene, 'grounds', [], (n) => T.exists(`ground-${n}`));
  publish(scene, 'parallax', [], (n) => T.exists(`plx-${n}`));
  if (!T.exists('sky')) R.set('sky', false);
  if (!T.exists('pillar-0')) R.set('pillars', 0);
  return freed;
}
