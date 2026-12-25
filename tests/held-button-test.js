// A controller button already held when a screen opens must not count as a press there:
// Character Select from the pause menu opened on the same frame as the (A) that chose it and
// picked a hero at once, dropping you back into the level (Nick, 2026-12-25).
import assert from 'node:assert/strict';
globalThis.Phaser = { Input: { Keyboard: { KeyCodes: new Proxy({}, { get: (_, k) => (typeof k === 'string' ? k.length : undefined) }) } } };
const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
const pad = { connected: true, mapping: 'standard', buttons, axes: [0, 0] };
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
const { InputManager } = await import('../src/core/InputManager.js');
const { CONTROLS } = await import('../src/config/controls.js');
const kb = { addKey: () => ({ isDown: false }), on() {}, off() {} };
const scene = { input: { keyboard: kb }, events: { once() {} } };
const A = CONTROLS.gamepad.confirm[0];

buttons[A].pressed = true; // (still holding the A that chose "Character Select")
const c = new InputManager(scene, undefined, { menu: true });
c.tick(false);
assert.equal(c.consume('confirm'), false, 'a held A is not a fresh press on the new screen');
buttons[A].pressed = false; c.tick(false);
buttons[A].pressed = true; c.tick(false);
assert.equal(c.consume('confirm'), true, 'let go and pressed again: it counts');

const { PauseMenu } = await import('../src/view/PauseMenu.js');
const menu = new PauseMenu({}, {});
menu.render = () => {};
menu.leaving = true; // (last run left through Character Select)
menu.show(true);
assert.equal(menu.leaving, false, 'the kept pause menu forgets last run\'s exit');
console.log('held-button test passed');
