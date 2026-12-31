// frameMeasure.js — Where the drawn figure is inside one painted frame: which rows and
// columns hold solid pixels. Read once per frame and kept. Used to cut a painted pose into
// pieces at the right places (view/ImpaledRig.js, view/Ragdoll.js).
//
//   rows[y] = [x0, x1] (the solid span of row y) or null
//   spans[x] = [y0, y1] (the solid span of column x) or null
//   cols[x] = how many solid pixels column x has
//   x0 x1 y0 y1: the figure's box; top: its first solid row

const measured = new Map();

export function measure(scene, key, name) {
  const id = `${key}|${name}`;
  if (measured.has(id)) return measured.get(id);
  const fr = scene.textures.getFrame(key, name);
  let m;
  try {
    const c = document.createElement('canvas');
    c.width = fr.cutWidth; c.height = fr.cutHeight;
    c.getContext('2d', { willReadFrequently: true }).drawImage(fr.source.image, fr.cutX, fr.cutY, c.width, c.height, 0, 0, c.width, c.height);
    m = measureCanvas(c);
  } catch { m = { w: fr.cutWidth, h: fr.cutHeight, rows: null, cols: null, spans: null, top: 0 }; }
  measured.set(id, m);
  return m;
}

// The same for a canvas of its own. (A canvas whose pixels were measured as it was painted, see
// remember(), isn't read back: reading one takes several ms, and a killing blow measured the
// same two halves of a man twice over, 2026-12-27.)
const known = new WeakMap();
export function remember(canvas, m) { if (canvas) known.set(canvas, m); return m; }
export function forget(canvas) { known.delete(canvas); } // (it was painted on since)
export function measureCanvas(c) {
  const m = known.get(c);
  if (m) return m;
  const w = c.width;
  const h = c.height;
  return measurePixels(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, w, h);
}

// The same from RGBA pixels. box { x0, x1, y0, y1 }: there is nothing outside it (optional).
export function measurePixels(d, w, h, box = null) {
  const bx0 = Math.max(0, box?.x0 ?? 0), bx1 = Math.min(w - 1, box?.x1 ?? w - 1);
  const by0 = Math.max(0, box?.y0 ?? 0), by1 = Math.min(h - 1, box?.y1 ?? h - 1);
  const rows = new Array(h).fill(null);
  const cols = new Array(w).fill(0);
  const s0 = new Int32Array(w).fill(-1), s1 = new Int32Array(w);
  let X0 = w, X1 = -1, Y0 = -1, Y1 = -1;
  for (let y = by0; y <= by1; y++) {
    let x0 = -1;
    let x1 = -1;
    for (let x = bx0, a = (y * w + bx0) * 4 + 3; x <= bx1; x++, a += 4) {
      if (d[a] > 40) {
        if (x0 < 0) x0 = x; x1 = x; cols[x]++;
        if (s0[x] < 0) s0[x] = y; s1[x] = y;
      }
    }
    if (x0 < 0) continue;
    rows[y] = [x0, x1];
    if (Y0 < 0) Y0 = y; Y1 = y;
    if (x0 < X0) X0 = x0; if (x1 > X1) X1 = x1;
  }
  const spans = Array.from(s0, (a, x) => (a < 0 ? null : [a, s1[x]]));
  const m = { w, h, rows, cols, spans, top: Math.max(0, Y0) };
  if (Y0 >= 0) { m.y0 = Y0; m.y1 = Y1; m.x0 = X0; m.x1 = X1; } // the figure's box
  return m;
}

// The separate parts of a picture (pixels touching side by side or corner to corner), in the
// order they're met from the top left. RGBA pixels in; a part: { n, x0, x1, y0, y1, sx, sy,
// runs: [y, from, to, ...] } (n pixels, their box, the sums of their x and y, and their rows).
export function partsOf(d, w, h, box = null) {
  const bx0 = Math.max(0, box?.x0 ?? 0), bx1 = Math.min(w - 1, box?.x1 ?? w - 1);
  const by0 = Math.max(0, box?.y0 ?? 0), by1 = Math.min(h - 1, box?.y1 ?? h - 1);
  const R = []; // y, from, to
  const up = []; // each run's leader
  const lead = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  let a0 = 0, a1 = 0, lastY = -9; // the runs of the row above
  for (let y = by0; y <= by1; y++) {
    const from = up.length;
    let q = a0;
    for (let x = bx0; x <= bx1; x++) {
      if (!d[(y * w + x) * 4 + 3]) continue;
      const x0 = x;
      while (x < bx1 && d[(y * w + x + 1) * 4 + 3]) x++;
      const id = up.length;
      up.push(id); R.push(y, x0, x);
      if (lastY !== y - 1) continue;
      while (q < a1 && R[q * 3 + 2] < x0 - 1) q++;
      for (let k = q; k < a1 && R[k * 3 + 1] <= x + 1; k++) {
        const p = lead(k), r = lead(id);
        if (p !== r) up[Math.max(p, r)] = Math.min(p, r);
      }
    }
    if (up.length > from) { a0 = from; a1 = up.length; lastY = y; }
  }
  const parts = new Map();
  for (let i = 0; i < up.length; i++) {
    const id = lead(i), y = R[i * 3], x0 = R[i * 3 + 1], x1 = R[i * 3 + 2], n = x1 - x0 + 1;
    let p = parts.get(id);
    if (!p) parts.set(id, p = { n: 0, x0: w, x1: -1, y0: h, y1: -1, sx: 0, sy: 0, runs: [] });
    p.n += n; p.sx += (x0 + x1) * n / 2; p.sy += y * n;
    if (x0 < p.x0) p.x0 = x0; if (x1 > p.x1) p.x1 = x1; if (y < p.y0) p.y0 = y; if (y > p.y1) p.y1 = y;
    p.runs.push(y, x0, x1);
  }
  return [...parts.values()];
}

// centre of the body across a few rows around y (frame px), or `fallback`
export function midAt(m, y, fallback) {
  if (!m.rows) return fallback;
  let a = 0;
  let n = 0;
  for (let k = -4; k <= 4; k++) {
    const r = m.rows[Math.round(y) + k];
    if (r) { a += (r[0] + r[1]) / 2; n++; }
  }
  return n ? a / n : fallback;
}

// the same across a few columns around x: the middle of a lying body at x
export function midAcross(m, x, fallback) {
  if (!m.spans) return fallback;
  let a = 0;
  let n = 0;
  for (let k = -4; k <= 4; k++) {
    const s = m.spans[Math.round(x) + k];
    if (s) { a += (s[0] + s[1]) / 2; n++; }
  }
  return n ? a / n : fallback;
}
