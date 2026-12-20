// HeadCrush.js — A skull caved in (Nick 2026-12-20: "make this guy's head smashed in, to
// make the game feel more brutal").
//
// SKULL CRUSHED used to pop a painted man's head off whole and throw it in the air, so
// what lay there afterwards was a tidy headless body, or a whole head somewhere. Now the
// head STAYS ON and is mashed: his own painted head pixels are squashed down into his
// shoulders (shorter, a little wider: flattened by the blow), the crown torn open in a
// ragged crater of dark meat with pale brain and splinters of skull in it, a few shards
// of bone sticking up out of the wreck, and blood soaked down through what's left of his
// face and hair. Only his own pixels are moved and recoloured, at the picture's own
// resolution, so it is exactly as sharp as the art around it (Nick's sharpness rule).
//
// Pure pixels: no Phaser here, so tools/check-head-crush.mjs can render it offline.
//
//   crushPixels(src, W, H, opts) -> Uint8ClampedArray (W*H*4) holding ONLY the crushed
//   head (alpha 0 everywhere else), to be drawn over the body it sits on.
//     src      RGBA pixels the head is taken from (the whole frame is fine)
//     neck     { x, y } where the head meets the body (frame px)
//     axis     { x, y } unit vector from the neck toward the crown
//     isHead   (x, y) => bool: which of src's pixels are head (default: all of them
//              on the crown's side of the neck)
//     squash   how much of his head's height is left (default 0.46)
//     seed     a number, so each crushed head is its own mess

const MEAT = [[0x3a, 0x02, 0x06], [0x5a, 0x04, 0x0a], [0x86, 0x0e, 0x16], [0xa8, 0x1a, 0x20], [0xc4, 0x34, 0x30]];
const BRAIN = [[0xb8, 0x7c, 0x7a], [0xd0, 0x98, 0x92], [0x9a, 0x5a, 0x5e]];
const BONE = [[0xe8, 0xdc, 0xc0], [0xcf, 0xbf, 0x9e], [0xa8, 0x96, 0x78]];

function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function crushPixels(src, W, H, { neck, axis, isHead = null, squash = 0.74, seed = 1, box = null } = {}) {
  const out = new Uint8ClampedArray(W * H * 4);
  const R = rng(seed);
  const ax = axis.x, ay = axis.y;
  const px = -ay, py = ax; // across the head
  const T = (x, y) => (x - neck.x) * ax + (y - neck.y) * ay;
  const U = (x, y) => (x - neck.x) * px + (y - neck.y) * py;
  const head = (x, y) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    if (src[(y * W + x) * 4 + 3] < 40) return false;
    return isHead ? isHead(x, y) : T(x + 0.5, y + 0.5) > 0;
  };
  // the head's outline as seen from the neck: for each step across, how far up it goes
  let u0 = Infinity, u1 = -Infinity, len = 0, n = 0;
  const tops = new Map();
  const [bx0, by0, bx1, by1] = box ?? [0, 0, W - 1, H - 1];
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    if (!head(x, y)) continue;
    const t = T(x + 0.5, y + 0.5), u = U(x + 0.5, y + 0.5);
    if (t < 0) continue;
    const b = Math.round(u);
    if (!(tops.get(b) >= t)) tops.set(b, t);
    if (u < u0) u0 = u; if (u > u1) u1 = u;
    if (t > len) len = t;
    n++;
  }
  if (n < 12 || len < 4) return null;
  const WIDEN = 1.12;
  const uc = (u0 + u1) / 2, span = (u1 - u0) * WIDEN, half = span / 2;
  const topAt = (u) => { // the squashed outline's height here (0 past the sides)
    const us = Math.round(uc + (u - uc) / WIDEN);
    let t = 0;
    for (let k = -1; k <= 1; k++) t = Math.max(t, tops.get(us + k) ?? 0);
    return t * squash;
  };
  const ph = [R() * 6, R() * 6, R() * 6, R() * 6];
  // the blow caved the crown in: a broad dip, off-centre, with a torn, toothed edge
  const at = uc + (R() - 0.5) * half * 0.5;
  const deep = len * squash * (0.34 + R() * 0.12);
  const dip = (u) => {
    const s = (u - at) / (half * 0.78);
    const g = Math.exp(-s * s * 1.6);
    const teeth = Math.sin(u * 1.7 + ph[0]) * 0.5 + Math.sin(u * 3.1 + ph[1]) * 0.35 + (R() - 0.5) * 0.5;
    return Math.max(0, deep * g + teeth * 1.2 * g);
  };
  // the open wound under the dip: this deep (along the axis) before the face is whole
  const WOUND = Math.max(3, len * squash * 0.16);
  // splinters of skull standing up round the edge of the dip
  const shards = [];
  const nShards = 2 + Math.floor(R() * 3);
  for (let i = 0; i < nShards; i++) {
    const side = i % 2 ? 1 : -1;
    const u = at + side * half * (0.35 + R() * 0.4);
    const base = topAt(u) - dip(u) - 1;
    if (base > 2) shards.push({ u, base, len: 1.5 + R() * Math.max(1.5, len * 0.07), w: 1.2 + R() * 1.2, lean: side * (0.1 + R() * 0.3), shade: Math.floor(R() * 2) });
  }
  // blood running down from the wound over his face
  const runs = [];
  for (let i = 0, m = 3 + Math.floor(R() * 4); i < m; i++) runs.push({ u: at + (R() - 0.5) * half * 1.3, w: 0.8 + R() * 1.4, len: len * (0.25 + R() * 0.55) });
  const blot = (x, y, k) => Math.sin(x * 0.53 * k + ph[2]) * Math.sin(y * 0.47 * k + ph[3]) + Math.sin((x + y) * 0.21 * k + ph[0]) * 0.6;
  // the area the crushed head can cover (frame px)
  const corners = [];
  for (const t of [-len * 0.6, len + 8]) for (const u of [u0 - span * 0.15, u1 + span * 0.15]) corners.push([neck.x + ax * t + px * u, neck.y + ay * t + py * u]);
  const X0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[0])))), X1 = Math.min(W - 1, Math.ceil(Math.max(...corners.map((c) => c[0]))));
  const Y0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c[1])))), Y1 = Math.min(H - 1, Math.ceil(Math.max(...corners.map((c) => c[1]))));
  const put = (o, c) => { out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255; };
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const t = T(x + 0.5, y + 0.5), u = U(x + 0.5, y + 0.5);
    const o = (y * W + x) * 4;
    if (t < 0) { // (his chin and jaw below the neck line: as painted, a shade darker)
      if (head(x, y)) put(o, [src[o] * 0.86, src[o + 1] * 0.8, src[o + 2] * 0.8]);
      continue;
    }
    let shard = null;
    for (const s of shards) {
      const along = t - s.base;
      if (along < 0 || along > s.len) continue;
      const w = s.w * (1 - along / s.len) + 0.3;
      if (Math.abs(u - (s.u + s.lean * along)) <= w) { shard = s; break; }
    }
    if (shard) { put(o, BONE[Math.min(2, shard.shade + (along0(t, shard) > shard.len * 0.6 ? 1 : 0))]); continue; }
    const top = topAt(u);
    if (top <= 0) continue;
    const cut = top - dip(u);
    if (t > cut) continue;
    // where this pixel came from on the whole head: pressed down and spread sideways
    const ts = t / squash, us = uc + (u - uc) / WIDEN;
    const sx = Math.round(neck.x + ax * ts + px * us - 0.5), sy = Math.round(neck.y + ay * ts + py * us - 0.5);
    if (!head(sx, sy)) continue;
    const so = (sy * W + sx) * 4;
    let r = src[so] * 0.86, g = src[so + 1] * 0.8, b = src[so + 2] * 0.8; // (bruised, a shade darker)
    const below = cut - t; // how far under the torn edge
    const inDip = dip(u) > 1.5;
    if (inDip && below < WOUND) {
      // the open wound: dark rim, wet meat, brain showing, chips of bone
      const v = blot(x, y, 2.2) + (R() - 0.5) * 0.6;
      let c;
      if (below < 1.2) c = MEAT[v > 0.3 ? 1 : 0];
      else if (v > 0.25) c = BRAIN[v > 0.95 ? 1 : v > 0.55 ? 0 : 2];
      else if (R() < 0.06) c = BONE[1 + Math.floor(R() * 2)];
      else c = MEAT[Math.max(1, Math.min(4, Math.round(2 + v * 1.3)))];
      const m = below > WOUND - 1.5 ? 0.6 : 1;
      // (deeper in the hole is darker: it has depth, not a flat red patch)
      const sh = 1 - 0.35 * Math.min(1, below / WOUND);
      r = (r * (1 - m) + c[0] * m) * sh; g = (g * (1 - m) + c[1] * m) * sh; b = (b * (1 - m) + c[2] * m) * sh;
      if (R() < 0.03) { r = Math.min(255, r + 60); g = Math.min(255, g + 36); b = Math.min(255, b + 36); }
    } else if (!inDip && below < 1.5 && t > top * 0.5) {
      // the skull's broken rim either side of the dip: a pale edge of bone
      const c = BONE[R() < 0.5 ? 1 : 2];
      r = r * 0.3 + c[0] * 0.7; g = g * 0.3 + c[1] * 0.7; b = b * 0.3 + c[2] * 0.7;
    } else {
      // blood soaked through his hair and face, running down from the wound
      let soak = Math.max(0, 0.04 + blot(x, y, 1) * 0.06 + Math.max(0, 1 - below / Math.max(1, len * squash * 0.4)) * 0.3);
      for (const run of runs) {
        const d = Math.abs(u - run.u - Math.sin(t * 0.4 + run.u) * 0.8);
        if (d < run.w && below < run.len) soak = Math.max(soak, 0.7 * (1 - below / run.len) + 0.1);
      }
      soak = Math.min(0.85, soak);
      r = r * (1 - soak) + 0x74 * soak; g = g * (1 - soak) + 0x06 * soak; b = b * (1 - soak) + 0x0a * soak;
    }
    put(o, [r, g, b]);
  }
  // nothing left uncovered low on the head, by the neck: where the squashed picture
  // didn't reach, his own pixels stay (a shade darker), so no gap opens over the shoulders
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const o = (y * W + x) * 4;
    if (out[o + 3] || !head(x, y)) continue;
    const t = T(x + 0.5, y + 0.5);
    if (t < len * 0.4) put(o, [src[o] * 0.8, src[o + 1] * 0.72, src[o + 2] * 0.72]);
  }
  return out;
}
const along0 = (t, s) => t - s.base;

// The head's own pixels, taken off the picture (alpha cleared), before the crushed head
// is drawn over the neck: `img` is ImageData-like (data, width, height).
export function clearHead(img, { neck, axis, isHead = null, box = null }) {
  const { data, width: W, height: H } = img;
  const [bx0, by0, bx1, by1] = box ?? [0, 0, W - 1, H - 1];
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    const o = (y * W + x) * 4;
    if (!data[o + 3]) continue;
    const t = (x + 0.5 - neck.x) * axis.x + (y + 0.5 - neck.y) * axis.y;
    if (isHead ? isHead(x, y) : t > 0) data[o + 3] = 0;
  }
}

// Draw `crushed` (crushPixels' result) over `img` (ImageData-like), alpha-over.
export function stamp(img, crushed) {
  const d = img.data;
  for (let i = 0; i < crushed.length; i += 4) {
    if (!crushed[i + 3]) continue;
    d[i] = crushed[i]; d[i + 1] = crushed[i + 1]; d[i + 2] = crushed[i + 2]; d[i + 3] = 255;
  }
}

// A head outlined by hand (data/ragdollGear.js EXECUTION_HEAD: { head: polygon, neck:
// [[ax, ay], [bx, by]] } in the frame's px) caved in, in place, on `img` (ImageData-like,
// changed). False if there's too little head there to crush.
export function crushHeadPixels(img, { head, neck: [[ax, ay], [bx, by]] }, seed = 1) {
  const neck = { x: (ax + bx) / 2, y: (ay + by) / 2 };
  const mid = head.reduce((m, [x, y]) => ({ x: m.x + x / head.length, y: m.y + y / head.length }), { x: 0, y: 0 });
  const l = Math.hypot(mid.x - neck.x, mid.y - neck.y) || 1;
  const axis = { x: (mid.x - neck.x) / l, y: (mid.y - neck.y) / l };
  const isHead = (x, y) => inside(head, x + 0.5, y + 0.5);
  // (only the head's own box is looked at: this runs on the killing blow itself)
  const xs = head.map((p) => p[0]), ys = head.map((p) => p[1]);
  const box = [Math.max(0, Math.floor(Math.min(...xs)) - 6), Math.max(0, Math.floor(Math.min(...ys)) - 6),
    Math.min(img.width - 1, Math.ceil(Math.max(...xs)) + 6), Math.min(img.height - 1, Math.ceil(Math.max(...ys)) + 6)];
  const crushed = crushPixels(img.data, img.width, img.height, { neck, axis, isHead, seed, box });
  if (!crushed) return false;
  // (the painted outline round his head sits a pixel or two outside the measured outline:
  // that goes too, or it's left hanging in the air as a thin ring where his head was)
  const near = (x, y) => isHead(x, y) || (((x + 0.5 - neck.x) * axis.x + (y + 0.5 - neck.y) * axis.y) > l && polyDist(head, x + 0.5, y + 0.5) <= 4.5);
  clearHead(img, { neck, axis, isHead: near, box });
  stamp(img, crushed);
  return true;
}

function inside(poly, x, y) {
  let at = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) at = !at;
  }
  return at;
}

function polyDist(poly, x, y) {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}
