// release-drop.mjs - writes tools/release-drop.json: the pictures and sounds in assets/ that the
// game never asks for (superseded strips, the pre-HD hero strips, review sheets...). The itch
// build (tools/build-release.py) leaves them out; the repo keeps them.
// Re-run after art is retired: node tools/release-drop.mjs
// tests/release-drop-test.js fails if the list ever names a file the game asks for.

import fs from 'node:fs';
import { askedFiles, assetFiles, KEEP } from './game-files.mjs';

const root = new URL('..', import.meta.url).pathname;
const asked = await askedFiles(root);
const drop = assetFiles(root).filter((f) => !asked.has(f) && !KEEP.some((k) => f.startsWith(k)));
fs.writeFileSync(new URL('./release-drop.json', import.meta.url), JSON.stringify(drop, null, 1) + '\n');
const mb = drop.reduce((s, f) => s + fs.statSync(root + f).size, 0) / 2 ** 20;
console.log(`${drop.length} files the game never asks for (${mb.toFixed(1)} MB in the repo) -> tools/release-drop.json`);
