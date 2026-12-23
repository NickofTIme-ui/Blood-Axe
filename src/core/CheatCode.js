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
    this.presses = 0;   // every button fed in, ever (a menu uses it to see a press came after another)
  }

  // A button pressed at time t. Returns true when it completes the code.
  push(button, t) {
    this.presses++;
    if (t - this.last > this.gapMs) this.at = 0;
    this.last = t;
    if (this.code[this.at] === button) this.at++;
    else this.at = this.code[0] === button ? 1 : 0;
    if (this.at === this.code.length) { this.at = 0; return true; }
    return false;
  }
}
