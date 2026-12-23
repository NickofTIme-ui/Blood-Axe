// The level light and the air (view/LevelLight.js, view/LevelAir.js): the sums behind them.
import assert from 'node:assert/strict';
import { AIR, lightOn } from '../src/view/LevelLight.js';
import { GROUND, SHAFTS, blurFor, rippleOf } from '../src/view/LevelAir.js';

const themes = ['village', 'wood', 'mine', 'ascent', 'gates', 'keep'];
for (const t of themes) {
  assert.ok(AIR[t] && GROUND[t], `${t} has its light and its ground`);
  assert.ok(AIR[t].air.every((v) => v >= 0.7 && v <= 1), `${t}: never dimmed to mud`);
}
assert.deepEqual(themes.filter((t) => AIR[t].wet), ['wood'], 'only the rain wets anyone');

// a fire near him gives him back his own paint; faded right out, the light does nothing
assert.deepEqual(lightOn(AIR.wood, 1).air, [1, 1, 1]);
assert.deepEqual(lightOn(AIR.wood, 0).air.map((v) => +v.toFixed(3)), AIR.wood.air);
const off = lightOn(AIR.wood, 0, 0);
assert.ok(off.air.every((v) => v === 1) && off.rim.every((v) => v === 0) && off.wet === 0);

// only heavy blows ripple
assert.equal(rippleOf({ move: { shake: 2 } }), 0);
assert.ok(rippleOf({ move: { shake: 12 } }) > rippleOf({ move: { shake: 8 } }));
assert.equal(rippleOf({ superCrit: true, move: {} }), 1);

// the lane is never out of focus; the farther a layer, the softer
assert.equal(blurFor(1), 0);
assert.ok(blurFor(0.05) > blurFor(0.4) && blurFor(0.4) > 0 && blurFor(1.3) > 0);

for (const S of Object.values(SHAFTS)) for (const [a, b] of S.spans) assert.ok(b > a);
console.log('level air checks passed');
