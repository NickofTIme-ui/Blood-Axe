// game-files.mjs - every file the game can ask for, as the game itself lists them.
//
// BootScene.queueArt is the one list of every picture and sound (LoadingScene goes through the
// same list level by level), so it is run here against a stand-in loader that only writes the
// paths down. A few screens load a file or two of their own, and the page itself plays the films
// and the fonts: those are added by folder (KEEP). Used by tools/release-drop.mjs (which files
// the itch build can leave out) and tests/release-drop-test.js (that it never leaves out one
// the game asks for).

import fs from 'node:fs';
import path from 'node:path';

// folders the game reads outside BootScene.queueArt: the hero select (scenes/SelectScene.js),
// the skill tree (data/skillTreeArt.js), the epilogue (scenes/EpilogueScene.js), the films and
// fonts of index.html
export const KEEP = ['assets/ui/select/', 'assets/ui/skilltree/', 'assets/scenes/', 'assets/video/', 'assets/fonts/'];
export const MEDIA = /\.(png|jpe?g|webp|wav|mp3|ogg)$/i;

export async function askedFiles(root) {
  class Scene { constructor(key) { this.key = key; } }
  globalThis.Phaser ??= { Scene, Math: { Clamp: (v, a, b) => Math.min(b, Math.max(a, v)) }, BlendModes: {}, Textures: { FilterMode: {} }, GameObjects: {}, Display: {} };
  globalThis.window ??= globalThis; globalThis.location ??= { search: '' };
  globalThis.document ??= { getElementById: () => null, querySelector: () => null, addEventListener() {}, createElement: () => ({ style: {}, getContext: () => null }) };
  const { BootScene } = await import(new URL(`file://${path.resolve(root)}/src/scenes/BootScene.js`).href);
  const files = [];
  class Loader {
    image(key, url) { this.addFile({ url }); } spritesheet(key, url) { this.addFile({ url }); }
    json(key, url) { this.addFile({ url }); } audio(key, url) { this.addFile({ url }); }
    addFile(f) { files.push(...[f].flat()); } on() {} once() {}
  }
  const boot = Object.assign(new BootScene(), { load: new Loader(), cameras: { main: { setOrigin() { return this; }, setZoom() { return this; } } } });
  boot.queueArt();
  const asked = new Set();
  for (const f of files) for (const u of [f.url].flat()) if (typeof u === 'string') asked.add(u.replace(/^\.\//, ''));
  return asked;
}

// every picture and sound in assets/ (not the 'incoming' folders, which the build leaves out)
export function assetFiles(root) {
  const out = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) { if (e.name !== 'incoming') walk(r); } else if (MEDIA.test(e.name)) out.push(r);
    }
  };
  walk('assets');
  return out.sort();
}
