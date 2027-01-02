// CheatCode.js — Follows a run of button presses and says when a secret code is complete
// (the developer code on the title screen: config/testMode.js DEV_CODE). Pure logic, no
// devices: the scene feeds it the buttons it saw pressed, with the time in ms.
//
// A wrong button starts the code again (counting itself as the first button if it fits),
// and so does a pause longer than `gapMs` between two presses.

export class CheatCode {
  constructor(code, gapMs = 1500) {
    this.code = code;
    this.gapMs = gapMs;
    this.at = 0;        // how many of the code's buttons are in so far
    this.last = -Infinity;
  }

  // A button pressed at time t. Returns true when it completes the code.
  push(button, t) {
    if (t - this.last > this.gapMs) this.at = 0;
    this.last = t;
    if (this.code[this.at] === button) this.at++;
    else this.at = this.code[0] === button ? 1 : 0;
    if (this.at === this.code.length) { this.at = 0; return true; }
    return false;
  }
}

// The code put in on a gamepad while a bumper (LB or RB) is held. Holding it is what says
// "this is the code, not a menu choice", so the menu ignores A / B / X meanwhile and there is
// no hurry between presses. Letting go starts the code again.
const BUMPERS = [4, 5];
const PAD_BUTTONS = [['A', 0], ['B', 1], ['X', 2]];

export class HeldPadCode {
  constructor(code) {
    this.cheat = new CheatCode(code, Infinity);
    this.prev = {};
  }

  // Once a frame, with the connected pads. holding: a bumper is down; done: that press finished it.
  read(pads) {
    const pressed = (i) => pads.some((p) => p.buttons[i]?.pressed);
    const holding = BUMPERS.some(pressed);
    if (!holding) this.cheat.at = 0;
    let done = false;
    for (const [name, i] of PAD_BUTTONS) {
      const down = pressed(i);
      if (holding && down && !this.prev[name] && this.cheat.push(name, 0)) done = true;
      this.prev[name] = down;
    }
    return { holding, done };
  }
}
