// The camera pass (view/postGrade.js) sets every number its shader asks for. (uContrast was
// once swallowed by a comment on the same line: contrast 0, the whole fight flat grey.)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/view/postGrade.js', import.meta.url), 'utf8');
const [, shader, code] = src.match(/const FRAG = `([\s\S]*?)`;([\s\S]*)/);
const live = code.replace(/\/\/.*$/gm, '');
for (const [, name] of shader.matchAll(/^uniform \w+ (\w+)/gm)) {
  if (name === 'uMainSampler') continue; // (Phaser's own)
  assert.ok(new RegExp(`set\\w+\\('${name}'`).test(live), `${name} is set`);
}
console.log('post-grade-test: ok');
