// footPrint.js — Where a painted pose's feet are (Nick 2026-12-23, "how can we make the feet
// feel planted in the grounds of the game"). Pure maths on a frame's pixels, no Phaser, so the
// tests can run it.
//
//   feetIn(alpha, w, h) -> { sole, feet: [{ x, y, w }], top } | null
//     alpha    the frame's alpha channel, row by row (w * h values; or RGBA data with stride 4)
//     sole     the row the planted sole sits on (frame px): the lowest FOOT, not the lowest pixel,
//              so a dangling mace, a sword tip or a drip of blood below the boots can't count
//     feet     each boot (or both, when they overlap): its middle x, its lowest row, its width
//
// The legs end in blobs at the bottom of the figure. Each column's lowest solid pixel is read
// in the bottom third of the figure; columns side by side whose bottoms are close are one boot.
// A run thinner than a boot (a blade, a spear butt, a chain) is not a foot.

const SOLID = 60;

export function feetIn(alpha, w, h, stride = 1) {
  const at = (x, y) => alpha[(y * w + x) * stride + (stride === 4 ? 3 : 0)];
  let y0 = -1; let y1 = -1;
  for (let y = 0; y < h && y0 < 0; y++) for (let x = 0; x < w; x++) if (at(x, y) > SOLID) { y0 = y; break; }
  for (let y = h - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < w; x++) if (at(x, y) > SOLID) { y1 = y; break; }
  if (y0 < 0 || y1 - y0 < 12) return null;
  const tall = y1 - y0 + 1;
  const floor = y1 - Math.round(tall * 0.34); // (only the bottom third: the legs)
  const low = new Int32Array(w).fill(-1);
  for (let x = 0; x < w; x++) {
    for (let y = y1; y >= floor; y--) if (at(x, y) > SOLID) { low[x] = y; break; }
  }
  // runs of columns with a bottom, split where the bottom jumps (two boots side by side)
  const minW = Math.max(3, Math.round(tall * 0.035));
  const step = Math.max(3, Math.round(tall * 0.03));
  const runs = [];
  let cur = null;
  for (let x = 0; x < w; x++) {
    const y = low[x];
    if (y < 0) { cur = null; continue; }
    if (cur && Math.abs(y - cur.last) <= step) { cur.x1 = x; cur.last = y; if (y > cur.y) cur.y = y; continue; }
    cur = { x0: x, x1: x, y, last: y };
    runs.push(cur);
  }
  // a boot: wide enough, and its bottom in the lowest fifth of the figure
  const reach = y1 - Math.round(tall * 0.2);
  let feet = runs.filter((r) => r.x1 - r.x0 + 1 >= minW && r.y >= reach);
  if (!feet.length) return { sole: y1, feet: [], top: y0, tall };
  // each boot's middle: the columns that reach within a few px of its own bottom (its sole)
  feet = feet.map((r) => {
    let sx = 0; let n = 0;
    for (let x = r.x0; x <= r.x1; x++) if (low[x] >= r.y - 3) { sx += x; n++; }
    return { x: n ? sx / n : (r.x0 + r.x1) / 2, y: r.y, w: r.x1 - r.x0 + 1 };
  });
  const sole = Math.max(...feet.map((f) => f.y));
  return { sole, feet, top: y0, tall };
}

// The planted boot (the lowest; the nearer `prevX` when two are level) and how far each boot
// is off the ground, in frame px.
export function plantedFoot(fp, prevX = null) {
  if (!fp?.feet.length) return null;
  const down = fp.feet.filter((f) => fp.sole - f.y <= 2);
  if (prevX == null || down.length < 2) return down.reduce((a, b) => (b.y > a.y ? b : a));
  return down.reduce((a, b) => (Math.abs(b.x - prevX) < Math.abs(a.x - prevX) ? b : a));
}

// How much ground one full cycle of a walk covers (frame px): two steps, each as long as the
// widest the boots are drawn apart with both of them on the ground (the heel strike). The
// painted cycles don't slide the planted boot back evenly pose by pose (some hold it, some
// jump it), so the cycle is played evenly and only its length is measured: played over this
// much ground, the boots land where the man really is. `poses`: feetIn() of each pose of the
// cycle. Null when no pose shows both boots down.
export function strideOf(poses) {
  let span = 0;
  for (const p of poses) {
    if (!p?.feet.length) continue;
    const big = Math.max(4, p.tall * 0.1);
    const down = p.feet.filter((f) => p.sole - f.y <= 3 && f.w >= big);
    if (down.length < 2) continue;
    const xs = down.map((f) => f.x);
    const d = Math.max(...xs) - Math.min(...xs);
    if (d < p.tall * 0.65 && d > span) span = d;
  }
  return span > 0 ? { stride: span * 2, span } : null;
}
