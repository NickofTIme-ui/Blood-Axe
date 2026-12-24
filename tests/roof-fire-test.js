import assert from 'node:assert/strict';
import { roofFire, placeRoofFire } from '../src/view/RoofFire.js';
import { FX } from '../src/view/stripImporter.js';
import { FireAmbience } from '../src/core/FireAmbience.js';
import { SETTINGS } from '../src/config/settings.js';

const made = (log) => {
  const o = { x: 0, y: 0, visible: true };
  for (const k of ['setOrigin', 'setDepth', 'setFlipX', 'setTint']) o[k] = (...a) => { log.push([k, ...a]); return o; };
  o.setScale = (sx, sy = sx) => { o.sx = sx; o.sy = sy; return o; };
  o.setPosition = (x, y) => { o.x = x; o.y = y; return o; };
  o.setVisible = (v) => { o.visible = v; return o; };
  o.play = (cfg) => { log.push(['play', cfg]); return o; };
  return o;
};
const scene = (log, anims = new Set()) => ({
  events: { once() {} },
  anims: { exists: (k) => anims.has(k), create: (cfg) => { anims.add(cfg.key); log.push(['anim', cfg]); } },
  add: { sprite: () => { const o = made(log); log.push(['sprite', o]); return o; } },
});

// no strip yet: no fire
assert.equal(roofFire(scene([]), 0, 300, 10), null);

FX.rooffire = { key: 'fx-rooffire', count: 8, fw: 480, fh: 120, fps: 12 };
const log = [];
const anims = new Set();
const run = roofFire(scene(log, anims), 1000, 1340, 50, { height: 72, depth: 5 });
assert.equal(log.filter((c) => c[0] === 'anim').length, 1, 'the loop is made once');
assert.ok(run.sprites.length >= 4, 'a 340 px roof burns in more than one tongue, each with its lower lick');
const ends = run.sprites.map((f) => [f.x - 240 * f.sx, f.x + 240 * f.sx]);
assert.ok(ends.every(([l, r]) => l >= 999 && r <= 1341), 'the fire stays on the roof');
assert.ok(new Set(run.sprites.map((f) => f.sy.toFixed(3))).size === run.sprites.length, 'each its own height, not one even band');
assert.ok(run.sprites.every((f) => f.y === 50 && f.visible));
const starts = log.filter((c) => c[0] === 'play').map((c) => c[1]);
assert.ok(starts.every((p) => p.startFrame >= 0 && p.startFrame < 8));

// a short roof: one tongue and its lick, kept on it
const short = roofFire(scene([], anims), 0, 80, 0, { height: 72 });
assert.equal(short.sprites.length, 2);
assert.ok(short.sprites.every((f) => f.x - 240 * f.sx >= -1 && f.x + 240 * f.sx <= 81));

// shaken and gone
placeRoofFire(run, 1003, 52, true);
const was = run.sprites.map((f) => f.x);
placeRoofFire(run, 1000, 52, true);
assert.ok(run.sprites.every((f, i) => Math.abs(was[i] - f.x - 3) < 1e-6) && run.sprites.every((f) => f.y === 52));
placeRoofFire(run, 1003, 52, false);
assert.ok(run.sprites.every((f) => !f.visible));
delete FX.rooffire;

// heard: the village's crackle swells as the screen comes up to a burning roof
{
  let volume = 0;
  const snd = { isPlaying: false, play() { this.isPlaying = true; }, setVolume(v) { volume = v; }, stop() {}, destroy() {} };
  const view = { centerX: 0, width: 960 };
  const sc = { cache: { audio: { exists: () => true } }, sound: { locked: false, add: () => snd, off() {} }, events: { once() {} }, stageData: { fireBed: 1 }, cameras: { main: { worldView: view } }, roofFires: [{ x0: 3000, w: 340, visible: true }] };
  const amb = new FireAmbience(sc);
  const settle = (x) => { view.centerX = x; for (let i = 0; i < 400; i++) amb.update(1000 / 60); return volume; };
  const far = settle(1000); const near = settle(2500); const on = settle(3150);
  assert.ok(Math.abs(far - SETTINGS.audio.sfx * 0.4) < 0.001, 'far from the roofs: the village bed');
  assert.ok(near > far && on > near, 'louder coming up to the roof, loudest on it');
  assert.ok(on >= SETTINGS.audio.sfx * 0.99, 'full crackle on the burning roof');
  sc.roofFires[0].visible = false;
  assert.ok(settle(3150) < on, 'a roof that is gone is quiet');
}
console.log('Roof fire checks passed: separate tongues along the roof, own frames and heights, kept on a short roof, follows a shake; the crackle swells near it.');
