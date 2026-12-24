// Movement between ticks and the camera's weight (view/SmoothMotion.js, effects/CameraFX.js).
import assert from 'node:assert/strict';
import { STEP_MS, SmoothMotion, TickClock } from '../src/view/SmoothMotion.js';
import { CAMERA, Follow, easeOver, smoothNoise } from '../src/effects/CameraFX.js';

const pic = (x, more = {}) => ({ x, y: 0, rotation: 0, visible: true, scene: {}, ...more });
const man = pic(100); const still = pic(50); const blink = pic(0); const puff = pic(10);
const inner = pic(5); const box = pic(0, { list: [inner] });
const list = [man, still, blink, puff, box];
const M = new SmoothMotion(() => list);

M.before();
man.x += 4; man.rotation += 0.2; blink.x += 400; inner.x += 2;
M.after(1);
M.show(0.25);
assert.equal(man.x, 101); assert.ok(Math.abs(man.rotation - 0.05) < 1e-9);
assert.equal(still.x, 50); assert.equal(blink.x, 400, 'a blink is a jump, not a slide'); assert.equal(inner.x, 5.5);
M.show(0.75); assert.equal(man.x, 103);
puff.x = 99;                                   // (a tween's own picture)
M.restore();
assert.equal(man.x, 104, 'back on his true spot for the game'); assert.equal(man.rotation, 0.2); assert.equal(puff.x, 99);
M.show(0.5); man.x = 300; M.restore();
assert.equal(man.x, 300, 'whoever moved him since keeps him');

// two ticks in one picture: only the last one is slid over
M.before(); still.x += 8; M.after(2); M.show(0.5); assert.equal(still.x, 56); M.restore();

// every screen: the right number of ticks, evenly shown
for (const hz of [60, 75, 120, 144, 240]) {
  const c = new TickClock(); let acc = 0; let ticks = 0; const seen = [];
  for (let i = 0; i < hz * 4; i++) {
    acc += c.feed(1000 / hz + (i % 2 ? 0.2 : -0.2));
    if (c.locked) acc = Math.max(STEP_MS, Math.floor(acc / STEP_MS + 0.01) * STEP_MS);
    while (acc >= STEP_MS - 1e-6) { acc = Math.max(0, acc - STEP_MS); ticks++; }
    seen.push(ticks + (c.locked ? 1 : acc / STEP_MS));
  }
  assert.equal(c.locked, hz === 60);
  assert.ok(Math.abs(ticks - 240) <= 2, `${hz} Hz: ${ticks} ticks in 4 s`);
  const steps = seen.slice(10).map((v, i, a) => (i ? v - a[i - 1] : 60 / hz)).slice(1);
  for (const s of steps) assert.ok(Math.abs(s - 60 / hz) < 0.03, `${hz} Hz: even steps (${s})`);
}

// the camera goes as far in the same time on any screen
const run = (hz) => {
  const F = new Follow(0, 0); let x = 0;
  for (let i = 0; i < hz; i++) { x += 240 / hz; F.step({ x, y: 0, vx: 4, free: true }, { x: CAMERA.ease, y: 0 }, 1000 / hz); }
  return F.x;
};
assert.ok(Math.abs(run(60) - run(240)) < 8);
assert.ok(run(60) > 240, 'it leans ahead of a runner');
const F = new Follow(0, 0);
for (let i = 0; i < 60; i++) F.step({ x: i % 2 ? 9 : -9, y: 0, vx: 0, free: true }, { x: CAMERA.ease, y: 0 }, 16.7);
assert.ok(Math.abs(F.x) < 1, 'shuffling on the spot leaves the view alone');
assert.ok(Math.abs(easeOver(0.12, STEP_MS) - 0.12) < 1e-9);
for (let t = 0; t < 40; t += 0.05) assert.ok(Math.abs(smoothNoise(t + 0.05) - smoothNoise(t)) < 0.2, 'the shake never jumps');
console.log('smooth motion checks passed');
