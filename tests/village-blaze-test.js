// The Ashen Road's back wall (view/VillageBlaze.js): the painted fire found in the wall's
// picture is grouped into patches; a roof fire is told from a lit window.
import assert from 'node:assert/strict';
import { firePatches } from '../src/view/VillageBlaze.js';

// a fake 2D canvas: a 200 x 100 picture, dark, with a big blaze up in the roof (20..80, 5..40)
// and a small lit window (150..160, 60..70)
const W = 200; const H = 100;
const px = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) { px[i * 4] = 30; px[i * 4 + 1] = 25; px[i * 4 + 2] = 20; px[i * 4 + 3] = 255; }
const paint = (x0, x1, y0, y1) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; px[i] = 250; px[i + 1] = 140; px[i + 2] = 30; }
};
paint(20, 80, 5, 40);
paint(150, 160, 60, 70);
paint(5, 6, 90, 91); // (a lone spark: ignored)
globalThis.document = {
  createElement: () => ({
    getContext: () => ({ drawImage() {}, getImageData: () => ({ data: px }) }),
  }),
};

const p = firePatches({}, W, H).sort((a, b) => b.n - a.n);
assert.equal(p.length, 2, 'the blaze and the window, not the spark');
const [roof, win] = p;
assert.ok(roof.n > 600 && roof.top < H * 0.35, 'the roof fire is big and high');
assert.ok(win.n < 600, 'the window is small');
assert.ok(Math.abs(roof.x - 50) <= 5 && Math.abs(win.x - 155) <= 5, 'patches sit where the fire is');
console.log('village-blaze-test: ok');
