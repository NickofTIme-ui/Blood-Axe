// Every number the full-screen grade shader reads must be sent to it. One that isn't is 0:
// with no uContrast the whole picture turned flat grey (2026-12-25, a comment had swallowed it).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
for (const file of ['src/view/postGrade.js', 'dist/game.js']) {
  const code = readFileSync(new URL('../' + file, import.meta.url), 'utf8').split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n');
  const from = code.indexOf('OATH_GRADE_FS');
  const names = [...code.slice(from, from + 3000).matchAll(/uniform \w+ (u\w+)/g)].map((m) => m[1]).filter((n) => n !== 'uMainSampler');
  assert.ok(names.length >= 10, `${file}: found the shader's inputs`);
  for (const n of names) assert.match(code, new RegExp(`set\\w+\\(\\s*["']${n}["']`), `${file}: ${n} is never set`);
}
console.log('post-grade-test: ok');
