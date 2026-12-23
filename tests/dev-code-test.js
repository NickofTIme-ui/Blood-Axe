import assert from 'node:assert/strict';
import { CheatCode } from '../src/core/CheatCode.js';
import { DEV, DEV_CODE, TEST, toggleTestMode, setDevModes } from '../src/config/testMode.js';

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

// players: no developer modes, and test mode can't be switched on
assert.equal(DEV.on, false);
assert.equal(toggleTestMode(), false);
assert.equal(TEST.on, false);
// unlocked: test mode works; hiding the modes again turns test mode off
setDevModes(true);
assert.equal(toggleTestMode(), true);
setDevModes(false);
assert.equal(TEST.on, false);
console.log('Developer code: A B A X A B B unlocks, test mode hidden from players.');
