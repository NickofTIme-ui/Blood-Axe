// The cast shadows' sums (view/GroundCopies.js): which way they fall, and that they stay on the feet.
import assert from 'node:assert/strict';
import { castFrom, layFlat } from '../src/view/GroundCopies.js';

const sky = { a: 0.5, lean: 0.3 };
assert.deepEqual(castFrom(null, sky), { a: 0.5, lean: 0.3, k: 0.5 }, 'no fire near: the sky\'s own shadow');
const right = castFrom({ v: 0.6, dx: 80, dz: 60 }, sky);
const left = castFrom({ v: 0.6, dx: -80, dz: 60 }, sky);
assert.ok(right.lean > 0.5 && left.lean < -0.5, 'leans away from the fire');
assert.ok(right.a > sky.a && right.a <= 1, 'darker by a fire');
assert.ok(right.k > 0 && castFrom({ v: 0.6, dx: 10, dz: -80 }, sky).k < 0, 'a fire nearer the camera throws it up the street');

// the turn-stretch-turn makes exactly the slant asked for
for (const [slide, k] of [[0, 0.5], [0.4, 0.5], [-0.8, 0.5], [0.8, -0.5], [0.3, 0.05]]) {
  const L = layFlat(slide, k);
  const at = (x, y) => {
    const x1 = (x * Math.cos(L.theta) - y * Math.sin(L.theta)) * L.sx;
    const y1 = (x * Math.sin(L.theta) + y * Math.cos(L.theta)) * L.sy;
    return [x1 * Math.cos(L.phi) - y1 * Math.sin(L.phi), x1 * Math.sin(L.phi) + y1 * Math.cos(L.phi)];
  };
  const near = (p, q) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9, `${slide}/${k}: ${p} not ${q}`);
  near(at(40, 0), [40, 0]);     // a foot out to the side stays where it stands
  near(at(-40, 0), [-40, 0]);
  near(at(0, -100), [slide * 100, k * 100]); // his head
}
console.log('ground copies checks passed');
