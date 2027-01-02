// Feet planted (view/footPrint.js): finding a pose's boots, its sole line and a walk's stride.
import assert from 'node:assert/strict';
import { feetIn, plantedFoot, strideOf } from '../src/view/footPrint.js';

// a little figure, w x h alpha: a body, two legs ending in boots at x0 and x1 (bottoms y0, y1),
// and a thin sword hanging below the boots
function figure(w, h, boots, sword = null) {
  const a = new Uint8Array(w * h);
  const fill = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && x < w && y >= 0 && y < h) a[y * w + x] = 255; };
  fill(40, 10, 60, 60); // body
  for (const [x, bottom] of boots) { fill(x - 3, 60, x + 3, bottom - 6); fill(x - 6, bottom - 6, x + 6, bottom); }
  if (sword) fill(sword, 40, sword, sword ? 98 : 0);
  return a;
}
const W = 100; const H = 100;
const stance = feetIn(figure(W, H, [[35, 90], [65, 90]], 80), W, H);
assert.equal(stance.sole, 90, 'the sole is the boots, not the sword hanging below them');
assert.equal(stance.feet.length, 2, 'two boots');
assert.ok(Math.abs(stance.feet[0].x - 35) < 1 && Math.abs(stance.feet[1].x - 65) < 1, 'each boot found where it is');

const step = feetIn(figure(W, H, [[45, 90], [62, 82]]), W, H);
assert.equal(step.sole, 90);
assert.ok(Math.abs(plantedFoot(step).x - 45) < 1, 'the planted boot is the lowest');
assert.equal(step.feet.find((f) => f.x > 55).y, 82, 'the lifted boot is 8 px up');

// a walk: boots 30 px apart at the widest -> 60 px a cycle (two steps)
const walk = [[[35, 90], [65, 90]], [[40, 90], [60, 84]], [[45, 90], [52, 80]], [[50, 90], [44, 84]]].map((b) => feetIn(figure(W, H, b), W, H));
const st = strideOf(walk);
assert.ok(st && Math.abs(st.stride - 60) < 2, `stride ${st?.stride}`);
assert.equal(strideOf([feetIn(figure(W, H, [[50, 90]]), W, H)]), null, 'no pose with both boots down: no stride');
// The firelight on a man is a copy of his picture: taken after the boot settle, or it slips off
// his head at every footfall (Nick 2027-01-02: "ruriks head is blinking").
const arena = (await import('node:fs')).readFileSync(new URL('../src/scenes/ArenaScene.js', import.meta.url), 'utf8');
const views = arena.slice(arena.indexOf('  updateViews() {'));
assert.ok(views.indexOf('this.fireLight?.update()') > views.indexOf('this.footContact?.update()'), 'the firelight copy is taken after the boot settle');
console.log('foot contact checks passed');
