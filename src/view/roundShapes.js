// roundShapes.js — Circles drawn with as many sides as they need (2027-01-02).
//
// The engine draws every circle with 100 sides, whatever its size. The guts left on the
// floor after a fight are hundreds of little circles each, and they made every frame after a
// few kills four or five times slower. A drop 3 px across looks the same with 10 sides, so
// each circle now gets only enough sides that its edge is never more than a tenth of a screen
// pixel off the true curve. View only.

import { SETTINGS } from '../config/settings.js';

const OFF = 0.1;        // how far a side may sit inside the true circle (screen px)
const MOST = 100;       // what the engine uses
const CLOSER = 1.3;     // room for the camera pushing in

// sides needed by a circle `px` screen pixels in radius
export function sidesFor(px) {
  if (!(px > 0)) return 8;
  const n = Math.ceil(Math.PI / Math.sqrt((2 * OFF) / px));
  return Math.max(8, Math.min(MOST, n));
}

const COS = new Map(); // sides -> [x0, y0, x1, y1, ...] round a circle of radius 1
function ring(n) {
  let r = COS.get(n);
  if (!r) {
    r = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; r[i * 2] = Math.cos(a); r[i * 2 + 1] = Math.sin(a); }
    COS.set(n, r);
  }
  return r;
}

const onScreen = (g, radius) => Math.abs(radius) * (SETTINGS.renderScale ?? 1) * CLOSER
  * Math.max(1, Math.abs(g.scaleX ?? 1), Math.abs(g.scaleY ?? 1));
// (only shapes drawn straight to the screen: ones made into a picture or a mask keep the engine's own)
const live = (g) => !!g.displayList && g.scene?.sys?.renderer?.type === Phaser.WEBGL;

export function installRoundShapes() {
  const P = Phaser.GameObjects?.Graphics?.prototype;
  if (!P || P.oathRound) return;
  P.oathRound = true;
  const fill = P.fillCircle; const stroke = P.strokeCircle;
  P.fillCircle = function fillCircle(x, y, radius) {
    if (!live(this)) return fill.call(this, x, y, radius);
    const n = sidesFor(onScreen(this, radius)); const r = ring(n);
    const ax = x + r[0] * radius; const ay = y + r[1] * radius;
    for (let i = 1; i < n - 1; i++) {
      this.fillTriangle(ax, ay, x + r[i * 2] * radius, y + r[i * 2 + 1] * radius, x + r[i * 2 + 2] * radius, y + r[i * 2 + 3] * radius);
    }
    return this;
  };
  P.strokeCircle = function strokeCircle(x, y, radius) {
    if (!live(this)) return stroke.call(this, x, y, radius);
    const n = sidesFor(onScreen(this, radius) + (this._lineWidth ?? 1)); const r = ring(n);
    this.beginPath();
    this.moveTo(x + r[0] * radius, y + r[1] * radius);
    for (let i = 1; i < n; i++) this.lineTo(x + r[i * 2] * radius, y + r[i * 2 + 1] * radius);
    this.lineTo(x + r[0] * radius, y + r[1] * radius);
    return this.strokePath();
  };
}
