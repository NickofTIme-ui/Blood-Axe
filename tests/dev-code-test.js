import assert from 'node:assert/strict';
import { CheatCode, HeldPadCode } from '../src/core/CheatCode.js';
import { DEV, TEST_OPEN, DEV_CODE, TEST, toggleTestMode, setDevModes } from '../src/config/testMode.js';

assert.deepEqual(DEV_CODE, ['A', 'B', 'A', 'X', 'A', 'B', 'B']);
const run = (code, buttons, gap = 200) => buttons.map((b, i) => code.push(b, i * gap));

// the code in one go
let c = new CheatCode(DEV_CODE);
assert.deepEqual(run(c, DEV_CODE), [false, false, false, false, false, false, true]);
// a wrong button in the middle starts it again; the full code afterwards still works
c = new CheatCode(DEV_CODE);
assert.equal(run(c, ['A', 'B', 'B', ...DEV_CODE]).at(-1), true);
assert.equal(run(new CheatCode(DEV_CODE), ['A', 'B', 'A', 'X', 'A', 'B', 'X']).at(-1), false);
// a stray A right before the code still counts (A A B A X A B B)
assert.equal(run(new CheatCode(DEV_CODE), ['A', ...DEV_CODE]).at(-1), true);
// too slow between presses: no
assert.equal(run(new CheatCode(DEV_CODE), DEV_CODE, 2000).at(-1), false);

// on the title: a bumper held says "this is the code", at any pace; without it the buttons are the menu's
{
  const at = { A: 0, B: 1, X: 2, LB: 4, RB: 5 };
  const pad = (...names) => [{ buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: names.some((n) => at[n] === i) })) }];
  const enter = (h, hold, buttons) => buttons.map((b) => { const r = h.read(pad(...hold, b)); h.read(pad(...hold)); return r; });
  for (const bumper of ['LB', 'RB']) {
    const r = enter(new HeldPadCode(DEV_CODE), [bumper], DEV_CODE);
    assert.deepEqual(r.map((x) => x.done), [false, false, false, false, false, false, true]);
    assert.ok(r.every((x) => x.holding));
  }
  assert.ok(enter(new HeldPadCode(DEV_CODE), [], DEV_CODE).every((x) => !x.holding && !x.done));
  // letting go half way starts it again
  const h = new HeldPadCode(DEV_CODE);
  enter(h, ['LB'], DEV_CODE.slice(0, 5));
  h.read(pad());
  assert.ok(enter(h, ['LB'], DEV_CODE.slice(5)).every((x) => !x.done));
  assert.equal(enter(h, ['LB'], DEV_CODE).at(-1).done, true);
}

// players: no developer modes; test mode only while TEST_OPEN
assert.equal(DEV.on, false);
assert.equal(toggleTestMode(), TEST_OPEN); // (open to everyone for now: config/testMode.js)
if (TEST.on) toggleTestMode();
assert.equal(TEST.on, false);
// unlocked: test mode works; hiding the modes again turns test mode off
setDevModes(true);
assert.equal(toggleTestMode(), true);
setDevModes(false);
assert.equal(TEST.on, false);
console.log('Developer code: LB/RB held + A B A X A B B unlocks, test mode hidden from players.');
