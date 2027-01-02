// The five changes of 2027-01-02 that make the game look and run better (view/roundShapes.js,
// packedFrames.js, smallPaint.js, steady.js, effects/GutRope.js): their sums.
import assert from 'node:assert/strict';
import { sidesFor } from '../src/view/roundShapes.js';
import { paintedBox, shelves, wholeW, wholeH, wholeUV, paintedShare, drawWhole, addPacked } from '../src/view/packedFrames.js';
import { keptSize } from '../src/view/smallPaint.js';
import { Governor, STEADY, FULL } from '../src/view/steady.js';

// circles: never more than a tenth of a pixel off the true curve, never more sides than before
for (const r of [0.5, 2, 5, 12, 40, 200]) {
  const n = sidesFor(r);
  assert.ok(n >= 8 && n <= 100);
  if (n < 100) assert.ok(r * (1 - Math.cos(Math.PI / n)) <= 0.101, `radius ${r}: ${n} sides`);
}
assert.ok(sidesFor(5) < 20);

// the painted box of a pose
const W = 20; const px = new Uint32Array(W * 10);
const dot = (x, y, a = 255) => { px[y * W + x] = a << 24; };
dot(12, 3); dot(15, 7); dot(11, 5); dot(18, 1, 1); // (the last too faint to see)
assert.deepEqual(paintedBox(px, W, 10, 0, 10, 10), [1, 3, 6, 8]);
assert.equal(paintedBox(px, W, 0, 0, 10, 10), null);

// packed poses never overlap and never leave the sheet
const boxes = Array.from({ length: 23 }, (_, i) => ({ w: 40 + (i * 37) % 160, h: 60 + (i * 53) % 210 }));
const L = shelves(boxes);
boxes.forEach((a, i) => {
  const p = L.at[i];
  assert.ok(p.x >= 0 && p.y >= 0 && p.x + a.w <= L.w && p.y + a.h <= L.h);
  boxes.forEach((b, j) => { if (j > i) { const q = L.at[j]; assert.ok(p.x + a.w < q.x || q.x + b.w < p.x || p.y + a.h < q.y || q.y + b.h < p.y, `${i} and ${j} apart`); } });
});
assert.ok(L.w <= 4096 && L.h <= 4096);

// a packed frame answers for the whole pose
const fake = { add(name, _s, x, y, w, h) {
  return (this[name] = { cutX: x, cutY: y, cutWidth: w, cutHeight: h, source: { width: 200, height: 100, image: 'sheet' },
    setTrim(rw, rh, ox, oy) { this.realWidth = rw; this.realHeight = rh; this.x = ox; this.y = oy; } });
} };
addPacked(fake, [{ x: 50, y: 10, w: 40, h: 60, ox: 30, oy: 20 }], 160, 90);
const f = fake.f0;
assert.deepEqual([wholeW(f), wholeH(f), f.width, f.height], [160, 90, 160, 90]);
assert.deepEqual(wholeUV(f), [20 / 200, -10 / 100, 180 / 200, 80 / 100]);
assert.deepEqual(paintedShare(f), [30 / 160, 20 / 90, 70 / 160, 80 / 90]);
let call; drawWhole({ drawImage: (...a) => { call = a; } }, f);
assert.deepEqual(call, ['sheet', 50, 10, 40, 60, 30, 20, 40, 60]);
// ...and a plain one as it always did
const plain = { cutX: 5, cutY: 6, cutWidth: 7, cutHeight: 8, source: { image: 's' } };
drawWhole({ drawImage: (...a) => { call = a; } }, plain);
assert.deepEqual([wholeW(plain), wholeH(plain), ...call], [7, 8, 's', 5, 6, 7, 8, 0, 0, 7, 8]);

// paintings shown small: kept a little finer than the screen, never touched when shown near full size
assert.equal(keptSize(900, 900, 1 / 1.5), null);
assert.equal(keptSize(40, 900, 0.1), null);
const [kw, kh] = keptSize(800, 1200, 0.125);
assert.ok(kw / 800 >= 0.125 * 1.3 && kw / 800 <= 0.125 * 1.45 && Math.abs(kw / kh - 2 / 3) < 0.01);
const [tw, th] = keptSize(1024, 1024, 0.125 / 1.35);
assert.ok((tw & (tw - 1)) || (th & (th - 1)), 'never both powers of two');

// the frame rate: 60 (or faster) never changes anything
const run = (g, ms, n) => { let l; for (let i = 0; i < n; i++) l = g.feed(typeof ms === 'function' ? ms(g.level) : ms); return l; };
assert.equal(run(new Governor(), 16.7, 20000), FULL);
assert.equal(run(new Governor(), 7, 20000), FULL);
const g60 = new Governor(); for (let i = 0; i < 6000; i++) g60.feed(i % 300 === 0 ? 45 : 16.7); assert.equal(g60.level, FULL, 'single slow pictures are not a slow computer');
// a card that gets there two steps down stops there
assert.equal(run(new Governor(), (l) => (l >= 2 ? 24 : 16.7), 20000), 1);
// a screen (or browser) that is simply slower than 60 gets everything back, for good
const g30 = new Governor(); run(g30, 33.3, 20000); assert.equal(g30.level, FULL); assert.ok(g30.gaveUp);
assert.ok(STEADY.slow > 1000 / 60);
console.log('look-run-better-test: ok');
