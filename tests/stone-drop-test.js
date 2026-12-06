// Catapult/ember stones must come in on a straight line and land dead on their mark
// (Nick 2026-12-06: "these rocks trajectory always turns right at the end").
import assert from 'node:assert/strict';
import { stoneDrop } from '../src/view/SiegeFlight.js';

for (const side of [-1, 1]) {
  const x = 500, y = 400;
  const end = stoneDrop(x, y, 1, side);
  assert.equal(end.x, x, 'lands on the mark x');
  assert.equal(end.y, y - 12, 'lands on the mark y');
  const start = stoneDrop(x, y, 0, side);
  const dir = Math.atan2(end.y - start.y, end.x - start.x);
  let lastY = -Infinity;
  for (let i = 0; i <= 100; i++) {
    const p = stoneDrop(x, y, i / 100, side);
    if (i > 0 && i < 100) {
      const a = Math.atan2(end.y - p.y, end.x - p.x);
      assert.ok(Math.abs(a - dir) < 1e-9, `on the straight line at ${i}%`);
    }
    assert.ok(Math.abs(Math.atan2(p.vy, p.vx) - dir) < 1e-9, `tail along the line at ${i}%`);
    assert.ok(p.y > lastY, 'always falling'); lastY = p.y;
  }
  // gathers speed as it falls (no slowing into the ground)
  const v = (t) => { const a = stoneDrop(x, y, t, side), b = stoneDrop(x, y, t + 0.01, side); return Math.hypot(b.x - a.x, b.y - a.y); };
  assert.ok(v(0.9) > v(0.5) && v(0.5) > v(0.1), 'accelerates');
}
console.log('stone-drop-test: ok');
