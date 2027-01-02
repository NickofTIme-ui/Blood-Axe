// The itch build leaves out the files listed in tools/release-drop.json (tools/build-release.py).
// This proves none of them is a file the game asks for: bring one back into use and this fails.
// Fix: node tools/release-drop.mjs (writes the list again).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { askedFiles, KEEP } from '../tools/game-files.mjs';

const root = new URL('..', import.meta.url).pathname;
const drop = JSON.parse(fs.readFileSync(new URL('../tools/release-drop.json', import.meta.url), 'utf8'));
const asked = await askedFiles(root);
assert.ok(asked.size > 1200, `only ${asked.size} files listed`);
const src = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) src.push(fs.readFileSync(p, 'utf8')); } };
walk(`${root}src`);
const index = fs.readFileSync(`${root}index.html`, 'utf8');
for (const f of drop) {
  assert.ok(!asked.has(f), `${f} is left out of the itch build but the game loads it (node tools/release-drop.mjs)`);
  assert.ok(!KEEP.some((k) => f.startsWith(k)), `${f} is in a folder the game reads on its own`);
  assert.ok(!index.includes(f), `${f} is left out of the itch build but index.html uses it`);
  // a path written out in the code but not loaded by Boot is fine (data the HD sheets replaced); a
  // scene loading it itself is not
  for (const s of src) if (s.includes(f)) assert.ok(!new RegExp(`load\\.\\w+\\([^)]*['"\`]${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(s), `${f} is loaded by a scene`);
}
console.log(`release drop checks passed: ${drop.length} files left out, none of them asked for`);
