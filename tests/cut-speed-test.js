// The quick ways a cut body is measured and sorted into parts (view/frameMeasure.js) must give
// exactly what a plain look at every pixel gives: they run on the killing blow itself.
import assert from 'node:assert/strict';
import { measurePixels, partsOf } from '../src/view/frameMeasure.js';

let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function plainMeasure(d, w, h) {
  const rows = []; const cols = new Array(w).fill(0); const spans = new Array(w).fill(null);
  for (let y = 0; y < h; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (a < 0) a = x; b = x; cols[x]++; if (!spans[x]) spans[x] = [y, y]; else spans[x][1] = y; }
    rows.push(a < 0 ? null : [a, b]);
  }
  return { rows, cols, spans };
}
function plainParts(d, w, h) {
  const of = new Int32Array(w * h).fill(-1); const out = [];
  for (let i = 0; i < w * h; i++) {
    if (!d[i * 4 + 3] || of[i] >= 0) continue;
    const id = out.length; const p = { n: 0, x0: w, x1: -1, y0: h, y1: -1, sx: 0, sy: 0 }; const todo = [i]; of[i] = id;
    while (todo.length) {
      const q = todo.pop(); const x = q % w, y = (q / w) | 0;
      p.n++; p.sx += x; p.sy += y; p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y);
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const nx = x + k, ny = y + j; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const r = ny * w + nx; if (d[r * 4 + 3] && of[r] < 0) { of[r] = id; todo.push(r); }
      }
    }
    out.push(p);
  }
  return out;
}

for (let round = 0; round < 160; round++) {
  const w = 5 + Math.floor(rnd() * 40), h = 5 + Math.floor(rnd() * 40); const fill = rnd();
  const d = new Uint8ClampedArray(w * h * 4);
  const box = { x0: Math.floor(rnd() * 3), y0: Math.floor(rnd() * 3), x1: w - 1 - Math.floor(rnd() * 3), y1: h - 1 - Math.floor(rnd() * 3) };
  for (let y = box.y0; y <= box.y1; y++) for (let x = box.x0; x <= box.x1; x++) if (rnd() < fill) d[(y * w + x) * 4 + 3] = 255;
  for (const b of [null, box]) {
    const m = measurePixels(d, w, h, b), want = plainMeasure(d, w, h);
    assert.deepEqual({ rows: m.rows, cols: m.cols, spans: m.spans }, want);
    const used = want.rows.map((r, y) => (r ? y : -1)).filter((y) => y >= 0);
    if (used.length) assert.deepEqual([m.y0, m.y1, m.top], [used[0], used.at(-1), used[0]]); else assert.equal(m.y0, undefined);
    const parts = partsOf(d, w, h, b);
    assert.deepEqual(parts.map(({ runs, ...p }) => p), plainParts(d, w, h));
    assert.equal(parts.reduce((a, p) => { for (let i = 0; i < p.runs.length; i += 3) a += p.runs[i + 2] - p.runs[i + 1] + 1; return a; }, 0), parts.reduce((a, p) => a + p.n, 0));
  }
}
console.log('cut speed: measuring and parting a cut body match a plain read of every pixel');
