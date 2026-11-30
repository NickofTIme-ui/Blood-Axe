// Level ambience (core/LevelAmbience.js): the level's bed loops from the start, follows
// the slider value, fades out when leaving; the river swells only near a `water` section.
import assert from 'node:assert/strict';
import { LevelAmbience } from '../src/core/LevelAmbience.js';
import { SFX } from '../src/core/Sfx.js';
import { STAGE_WOOD } from '../src/data/stageWood.js';
import { STAGE_MINE } from '../src/data/stageMine.js';

assert.equal(STAGE_WOOD.ambience.key, 'forestRain');
assert.equal(STAGE_MINE.ambience.key, 'caveAmbience');
for (const k of ['forestRain', 'caveAmbience', 'riverLoop', 'fireAmbience', 'hearthfireCast', 'mageRockWall', 'nickSwing1', 'nickBlock2', 'nickFlesh3', 'nickParry3']) assert.ok(SFX[k], k);
assert.ok(STAGE_WOOD.sections.some((s) => s.water) && STAGE_MINE.sections.some((s) => s.water));

const made = {};
const mk = (key) => (made[key] = { key, vol: 0, isPlaying: false, play() { this.isPlaying = true; }, setVolume(v) { this.vol = v; }, stop() { this.isPlaying = false; }, destroy() { this.gone = true; } });
let shutdown;
const view = { centerX: 0, width: 960 };
const scene = {
  stageData: STAGE_WOOD, cache: { audio: { exists: () => true } },
  sound: { locked: false, add: (k) => mk(k), once() {}, off() {} },
  events: { once(e, fn) { shutdown = fn; } }, cameras: { main: { worldView: view } },
};
const a = new LevelAmbience(scene);
assert.ok(made.forestRain.isPlaying && made.riverLoop.isPlaying);
for (let i = 0; i < 200; i++) a.update(50);
assert.ok(made.forestRain.vol > 0.3, 'rain audible');
assert.ok(made.riverLoop.vol < 0.01, 'no river on the wood road');
view.centerX = 5000;
for (let i = 0; i < 200; i++) a.update(50);
assert.ok(made.riverLoop.vol > 0.3, 'river at the ford');
scene.leaving = true;
for (let i = 0; i < 200; i++) a.update(50);
assert.ok(made.forestRain.vol < 0.01 && made.riverLoop.vol < 0.01, 'fades out leaving');
shutdown();
assert.ok(made.forestRain.gone && made.riverLoop.gone);
console.log('Level ambience checks passed: rain/cave beds loop, river swells at the water, fade out, cleaned up.');
{
  const { onWood } = await import('../src/core/Footsteps.js');
  assert.ok(onWood({ mat: 'log' }, 'wood') && onWood({}, 'village') && !onWood({}, 'mine') && !onWood({ mat: 'iron' }, 'village') && !onWood(null, 'village'));
  console.log('Footsteps checks passed: wood only (logs, planks, the village timber).');
}
