// PaintedSmear.js — Rurik's sword smears, PAINTED (ChatGPT 2026-12-07, Nick: "he's swinging a
// heavy broadsword ... the art for the smear needs to be redone, stepping up the quality").
//
// Each blade has one painted band (assets/fx/smear/, cut by tools/cut-smear-art.py): a long
// horizontal smear, its tail breaking into wisps on the left, the heavy crescent of the leading
// edge on the right, the blade's razor edge as a bright line along the top (EDGE of the way
// down), the body of the cut dissolving below it. Here that band is bent along the path the
// blade actually takes (a Phaser Rope whose vertices are written directly, so the ribbon can
// be any width at any point): the top of the painting on the path of the sword's tip, the
// bottom toward the hilt. It is drawn twice: once black (normal blend, a little wider), the
// mass of the swing that reads on a bright fire-lit street, then the painting itself, additive.
//
// The path comes in as a function of t (0 = tail, 1 = head) returning the edge point, the
// unit direction in toward the hilt and the band's thickness in px:
//   path(t) -> { x, y, ix, iy, T }
// See arcPath (a swing about a pivot, the move's `smear` block) and bladePath (the blade
// landmarks of the painted combo poses, data/rurikComboArt.js).

export const SMEAR_TEX = { gold: 'smear-gold', steel: 'smear-steel' };
const EDGE = 0.28;          // where the bright edge line sits in the painting, from the top
const N = 28;               // points along the ribbon
const D2R = Math.PI / 180;

export class PaintedSmear {
  constructor(scene) {
    this.scene = scene;
    this.ok = scene.renderer?.type === Phaser.WEBGL && scene.textures.exists(SMEAR_TEX.gold);
    this.ropes = {};
  }

  rope(texKey, shade) {
    const id = `${texKey}${shade ? ':shade' : ''}`;
    if (this.ropes[id]) return this.ropes[id];
    const r = this.scene.add.rope(0, 0, texKey, null, N, true);
    if (shade) {
      r.tintFill = true;
      r.setColors(0x140804);
    } else r.setBlendMode(Phaser.BlendModes.ADD);
    r.setVisible(false);
    this.ropes[id] = r;
    return r;
  }

  hide() {
    for (const r of Object.values(this.ropes)) r.setVisible(false);
  }

  // Draw the band along `path`. alpha fades the whole thing, depth places it.
  // tint: the light's colour (the steel band turned violet for Oryn's hammer).
  // shadeA: how dark the mass under it is (0 = none).
  draw(texKey, path, { alpha = 1, depth = 0, shadeA = 0.42, shadeGrow = 1.12, tint = null } = {}) {
    if (!this.ok) return false;
    const glow = this.rope(texKey, false);
    const shade = this.rope(texKey, true);
    const pts = [];
    for (let i = 0; i < N; i++) pts.push(path(i / (N - 1)));
    write(glow, pts, 1);
    write(shade, pts, shadeGrow);
    // the alpha along the length: the very tail eases in, so the ribbon never starts on a cut
    const al = [], sl = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const a = alpha * Math.min(1, t * 5 + 0.1);
      al.push(a, a);
      sl.push(a * shadeA, a * shadeA);
    }
    if (tint != null) glow.setColors(tint);
    glow.alphas.set(al);
    shade.alphas.set(sl);
    glow.setVisible(true).setDepth(depth + 0.01);
    shade.setVisible(true).setDepth(depth);
    return true;
  }

  destroy() {
    for (const r of Object.values(this.ropes)) r.destroy();
    this.ropes = {};
  }
}

// outer (top of the painting) and inner (bottom) vertex of each point, straight into the
// rope's vertex buffer: the edge line (EDGE of the way down) lands on the path
function write(rope, pts, grow) {
  const v = rope.vertices;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const T = p.T * grow;
    const up = EDGE * T, down = (1 - EDGE) * T;
    v[i * 4] = p.x - p.ix * up;
    v[i * 4 + 1] = p.y - p.iy * up;
    v[i * 4 + 2] = p.x + p.ix * down;
    v[i * 4 + 3] = p.y + p.iy * down;
  }
  rope.dirty = false;
}

// A swing about a pivot (px, py): the edge on radius r from angle `tail` to angle `head`
// (degrees, 0 = ahead, 90 = down), mirrored by `facing`; the band T px thick, swelling toward
// the head (the painting does the rest of the taper).
export function arcPath({ px, py, r, tail, head, facing, T }) {
  return (t) => {
    const a = (tail + (head - tail) * t) * D2R;
    const c = Math.cos(a) * facing, s = Math.sin(a);
    const thick = Math.min(T * (0.8 + 0.2 * t), r * 1.15);
    return { x: px + c * r, y: py + s * r, ix: -c, iy: -s, T: thick };
  };
}

// The blade's own path through the painted poses: samples [{hilt, tip}] (world px), oldest
// first. Between two poses the blade turns about its hilt (angle and length eased), so the
// ribbon curves the way a swing does instead of cutting corners. from/to (0..1) pick the part
// of the path shown (the tail chases the head as it fades).
// A pose held for several frames is one stop on the path, and the band is laid out by how far
// the tip travels, so the painting is never bunched up into a seam where he holds a pose.
// flat (0..1): how far a side-to-side cut is squashed toward the ground plane, so it reads as a
// blade going round him at waist height and not as a wheel standing on edge.
export function bladePath(all, { from = 0, to = 1, thick = 0.9, flat = 0 } = {}) {
  const samples = all.filter((s, i) => !s.blade || s.blade !== all[i + 1]?.blade);
  const segs = samples.length - 1;
  const far = [0];                      // distance the tip has gone by each stop
  for (let k = 0; k < segs; k++) {
    let d = 0, p = blade(samples[k], samples[k + 1], 0, flat);
    for (let i = 1; i <= 8; i++) { const q = blade(samples[k], samples[k + 1], i / 8, flat); d += Math.hypot(q.tx - p.tx, q.ty - p.ty); p = q; }
    far.push(far[k] + Math.max(d, 1e-3));
  }
  const at = (u) => {
    if (segs < 1) return blade(samples[0], samples[0], 0, 0);
    const x = Math.min(1, Math.max(0, u)) * far[segs];
    let k = 0;
    while (k < segs - 1 && x > far[k + 1]) k++;
    return blade(samples[k], samples[k + 1], Math.min(1, (x - far[k]) / (far[k + 1] - far[k])), flat);
  };
  // a flat cut is one round sweep: ease the corners where the painted poses meet (the two ends stay put)
  const round = (u) => {
    const w = Math.min(0.09, u, 1 - u);
    if (!flat || w <= 0) return at(u);
    const q = [at(u - w), at(u - w / 2), at(u), at(u + w / 2), at(u + w)], mean = (f) => q.reduce((n, b) => n + b[f], 0) / q.length;
    return { tx: mean('tx'), ty: mean('ty'), dx: mean('dx'), dy: mean('dy'), len: mean('len') };
  };
  return (t) => {
    const b = round(from + (to - from) * t);
    return { x: b.tx, y: b.ty, ix: -b.dx, iy: -b.dy, T: b.len * thick };
  };
}

function blade(a, b, k, flat) {
  const aa = Math.atan2(a.tip.y - a.hilt.y, a.tip.x - a.hilt.x);
  let ab = Math.atan2(b.tip.y - b.hilt.y, b.tip.x - b.hilt.x);
  while (ab - aa > Math.PI) ab -= Math.PI * 2;
  while (ab - aa < -Math.PI) ab += Math.PI * 2;
  const ang = aa + (ab - aa) * k;
  const la = Math.hypot(a.tip.x - a.hilt.x, a.tip.y - a.hilt.y);
  const lb = Math.hypot(b.tip.x - b.hilt.x, b.tip.y - b.hilt.y);
  const full = la + (lb - la) * k;
  // seen from the side, a level circle is a thin ellipse: no squash at the two painted poses
  const sq = 1 - flat * Math.sin(Math.PI * k);
  const vx = Math.cos(ang) * full, vy = Math.sin(ang) * full * sq;
  const len = Math.hypot(vx, vy);
  const hx = a.hilt.x + (b.hilt.x - a.hilt.x) * k;
  const hy = a.hilt.y + (b.hilt.y - a.hilt.y) * k;
  const dx = vx / (len || 1), dy = vy / (len || 1);
  return { tx: hx + dx * len, ty: hy + dy * len, dx, dy, len };
}
