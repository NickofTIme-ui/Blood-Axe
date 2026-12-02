import assert from 'node:assert/strict';
import { hallBlaze } from '../src/view/LonghallFire.js';
import { smokeColumn } from '../src/view/SmokeColumn.js';
import { FX } from '../src/view/stripImporter.js';

// how hard the Longhall burns through the Ash Captain's fight
const hall = { id: 'hall' };
const varek = (health) => ({ alive: health > 0, health, stats: { maxHealth: 100 } });
assert.equal(hallBlaze({ section: hall, boss: null }), 0.3, 'just caught, before he comes');
const fresh = hallBlaze({ section: hall, boss: varek(100) });
const half = hallBlaze({ section: hall, boss: varek(50) });
const low = hallBlaze({ section: hall, boss: varek(10) });
assert.ok(fresh > 0.3 && half > fresh && low > half, 'worse with every wound he takes');
assert.ok(hallBlaze({ section: hall, boss: varek(100) }, 60) > fresh, 'and the longer the fight runs');
assert.equal(hallBlaze({ section: hall, boss: varek(0) }), 1, 'full when he falls');
assert.equal(hallBlaze({ section: hall, boss: null, hallFallen: true }), 1, 'and stays full');
assert.equal(hallBlaze({ section: { id: 'square' }, boss: varek(10) }), 0.3, 'another section\'s boss is not his');

// a smoke column: nothing without its strip; grows with its level
const sprite = () => {
  const o = { visible: true };
  for (const k of ['setOrigin', 'setDepth', 'setFlipX', 'setScrollFactor', 'play']) o[k] = () => o;
  o.setScale = (x, y) => { o.sx = x; o.sy = y; return o; };
  o.setAlpha = (a) => { o.a = a; return o; };
  o.setVisible = (v) => { o.visible = v; return o; };
  o.setPosition = (x, y) => { o.x = x; o.y = y; return o; };
  o.destroy = () => {};
  return o;
};
const anims = new Set();
const scene = { anims: { exists: (k) => anims.has(k), create: (c) => anims.add(c.key) }, add: { sprite } };
assert.equal(smokeColumn(scene, 0, 0), null);
FX.smokecolumn = { key: 'fx-smokecolumn', count: 8, fw: 250, fh: 256, fps: 7 };
const col = smokeColumn(scene, 500, 300, { height: 256, level: 0.2 });
assert.equal(col.parts.length, 2, 'two plumes, out of step');
const thin = col.parts[0].sp.sy; const faint = col.parts[0].sp.a;
col.setLevel(1);
assert.ok(col.parts[0].sp.sy > thin && col.parts[0].sp.a > faint, 'taller and thicker at full');
assert.ok(Math.abs(col.parts[0].sp.sy - 1) < 1e-9, 'full height at level 1');
col.setLevel(0);
assert.ok(col.parts.every((p) => !p.sp.visible), 'gone at nothing');
assert.equal(col.parts[0].sp.x, 500);
delete FX.smokecolumn;
console.log('longhall fire: ok');
