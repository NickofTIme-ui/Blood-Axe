// Oathkeeper's fire (view/BladeFire.js, data/bladeFire.js): every baked sheet exists and
// has a line per pose; the blaze after magic rises, holds about a second and settles
// back to the shimmer; the flames ride the blade and only on the father's sword.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BLADE_FIRE } from '../src/data/bladeFire.js';
import { HERO_HD } from '../src/data/heroHdAssets.js';
import { RURIK_COMBO_V3_SHEETS } from '../src/data/rurikComboV3.js';

globalThis.Phaser = { BlendModes: { ADD: 1 }, Textures: { FilterMode: { LINEAR: 0 } } };
const { BladeFire, blazePower } = await import('../src/view/BladeFire.js');

const sheets = [...HERO_HD.sheets, ...RURIK_COMBO_V3_SHEETS].filter(s => s.key === 'ulricOath' && s.baseFirst == null);
for (const s of sheets) {
  const d = BLADE_FIRE[s.name];
  assert.ok(d, `fire baked for ${s.name}`);
  assert.ok(fs.existsSync(d.glow), `glow sheet ${d.glow}`);
  assert.equal(d.blades.length, s.frames, `a blade line per pose of ${s.name}`);
  for (const b of d.blades) if (b) assert.ok(b.length >= 5 && b.slice(0, 5).every(Number.isFinite));
}
for (const f of ['assets/fx/blade-flame-strip.png', 'assets/fx/blade-ember.png', 'assets/fx/blade-light.png']) assert.ok(fs.existsSync(f), f);

assert.equal(blazePower(null), 0, 'shimmer before any magic');
assert.ok(blazePower(75) > 0.3 && blazePower(75) < 0.7, 'rising');
assert.equal(blazePower(600), 1, 'full blaze');
assert.ok(blazePower(1500) > 0 && blazePower(1500) < 1, 'settling');
assert.equal(blazePower(2500), 0, 'back to the shimmer');

// a fake scene: count what is shown
const made = [];
const img = () => { const o = { visible: false }; for (const k of ['setOrigin', 'setBlendMode', 'setPosition', 'setScale', 'setAngle', 'setDepth', 'setAlpha', 'setRotation', 'setFrame', 'setTexture']) o[k] = () => o; o.setVisible = v => { o.visible = v; return o; }; o.destroy = () => {}; made.push(o); return o; };
let now = 1000;
const scene = { time: { get now() { return now; } }, textures: { exists: () => true }, add: { image: img } };
const fire = new BladeFire(scene);
const name = 'walk2', idx = BLADE_FIRE.walk2.blades.findIndex(b => b && !b[5]);
const view = { lastFrameRef: `${name}:${idx}` };
const s = { x: 400, y: 500, scaleX: 0.5, scaleY: 0.5, originX: 0.5, originY: 0.77, angle: 0, rotation: 0, depth: 300, visible: true, frame: { width: 696, height: 600 } };
const f = { state: 'walk', fsm: { enterCount: 1 }, vx: 130 };
for (let i = 0; i < 10; i++) { now += 16; fire.update(view, s, f, 1); }
const shownFlames = () => fire.flames.filter(fl => fl.visible).length;
const shimmer = shownFlames();
assert.ok(shimmer >= 2 && shimmer <= 6, `a few wisps normally (${shimmer})`);
assert.ok(fire.glow.visible, 'the knotwork glows');
assert.ok(fire.wind.x < 0, 'walking right, the flames trail back');
f.state = 'cast'; f.fsm.enterCount = 2;
for (let i = 0; i < 30; i++) { now += 16; fire.update(view, s, f, 1); }
assert.ok(shownFlames() >= 12, 'the blaze after magic');
f.state = 'idle';
for (let i = 0; i < 200; i++) { now += 16; fire.update(view, s, f, 1); }
assert.equal(shownFlames(), shimmer, 'settles back to the shimmer');
view.lastFrameRef = 7; // a pose off the HD sheets: no fire
for (let i = 0; i < 20; i++) { now += 16; fire.update(view, s, f, 1); }
assert.equal(shownFlames(), 0);
console.log('blade fire ok');
