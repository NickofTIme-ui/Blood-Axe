// ironBars.js — The boss bar, the bar over the man you're hitting and the style gauge, all
// cut from the same paintings as the hero's own bars, so the whole HUD is one set of iron:
//
//   assets/ui/hud-source.png   the hero bars (view/hudArt.js). Its health row has a clean run
//                              of channel ending in a spiked cap. The big frame is that half,
//                              from the star at its middle to the spike, and its mirror; the
//                              slim ones are the spiked cap, a run of rail, and the cap again.
//   assets/ui/pause-frame.png  the gold star (phase notches, composure) and the sword crest.
//
// Nothing is stretched: a longer bar is more of the run, each length melting into the
// next. Everything is cut down from bigger paint, at the canvas's own resolution
// (SETTINGS.renderScale), and shown at 1 / renderScale: one texture pixel a screen pixel.

import { canvas, shrink, keyBlack } from './hudArt.js';

export const IRON = {}; // filled by buildIronBars: { ts, boss, twin, foe, champion, gauge, star, notch, crest }

// the health row in the source picture
const ROW = { chTop: 196, chBot: 264, chEnd: 1582, right: 1640, star: 870, runTo: 1285, emptyFrom: 1300, emptyTo: 1555, fillFrom: 420, fillTo: 1235 };
const FULL = { top: 118, bot: 322 }; // the whole frame, upper rail and spikes
const SLIM = { top: 181, bot: 279 }; // only the two rails of the channel
const CAP = 1500;                    // the spiked cap starts here

// key: how big (world px a source px), how long (world px, the whole frame), its fills, and how
// much brighter they're lit (a small bar over a dark crowd has to catch the eye)
const SPECS = {
  boss: { s: 0.25, full: true, fills: ['blood', 'cold'] },
  twin: { s: 0.115, length: 300, fills: ['blood', 'cold'] },
  foe: { s: 0.1, length: 82, lit: 1.5, fills: ['blood'] },
  champion: { s: 0.11, length: 108, lit: 1.5, fills: ['blood'] },
  gauge: { s: 0.08, length: 122, fills: ['gold'] },
};

// Runs [from, to] of a picture laid end to end over `w` px, each melting into the next (a
// mirrored join showed as a V in every scratch).
const MELT = 48;
function runs(src, from, to, y, h, w) {
  const n = to - from;
  const soft = canvas(n, h), sx = soft.getContext('2d');
  sx.drawImage(src, from, y, n, h, 0, 0, n, h);
  const g = sx.createLinearGradient(0, 0, MELT, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  sx.globalCompositeOperation = 'destination-in';
  sx.fillStyle = g; sx.fillRect(0, 0, n, h);
  const out = canvas(w, h), x = out.getContext('2d');
  x.drawImage(src, from, y, n, h, 0, 0, n, h);
  for (let at = n - MELT; at < w; at += n - MELT) x.drawImage(soft, at, 0);
  return out;
}

// every pixel through fn(r, g, b) -> [r, g, b]
function recolour(c, fn) {
  const x = c.getContext('2d', { willReadFrequently: true });
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = fn(d[i], d[i + 1], d[i + 2]);
    d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2];
  }
  x.putImageData(img, 0, 0);
  return c;
}

// the painted green light turned to blood; its scratches and rust stay
const BLOOD = (r, g, b) => { const lit = Math.max(0, g - Math.max(r, b)); return [Math.max(r, Math.min(235, g * 0.92)), Math.max(0, g - lit) * 0.42, Math.max(0, b) * 0.4]; };
// ...or gone cold and violet: warded, nothing you do to him lands in full
const COLD = (r, g, b) => { const m = Math.max(r, g, b); return [m * 0.58 + r * 0.12, m * 0.42 + b * 0.1, m * 0.8]; };
// (the green light that spills from the painted fill onto the iron, taken off)
const NO_SPILL = (r, g, b) => [r, Math.min(g, Math.max(r, b)), b];

// The channel cut out of a frame, round-ended as it's painted.
function cutChannel(x, x0, x1, y0, y1) {
  const r = 22, m = (y0 + y1) / 2;
  x.save();
  x.globalCompositeOperation = 'destination-out';
  x.beginPath();
  x.moveTo(x0 + r, y0); x.lineTo(x1 - r, y0); x.quadraticCurveTo(x1, y0 + 8, x1, m); x.quadraticCurveTo(x1, y1 - 8, x1 - r, y1);
  x.lineTo(x0 + r, y1); x.quadraticCurveTo(x0, y1 - 8, x0, m); x.quadraticCurveTo(x0, y0 + 8, x0 + r, y0);
  x.fill();
  x.restore();
}

// One bar: { frame, track, fill, cold..., canvases } and where its channel sits, world px.
export function cutBar(src, spec, k) {
  const { s } = spec;
  const box = spec.full ? FULL : SLIM, h = box.bot - box.top;
  // the right half (big), or cap (slim), keyed off its black ground
  const from = spec.full ? ROW.star : CAP;
  const half = canvas(ROW.right - from, h);
  half.getContext('2d').drawImage(src, from, box.top, half.width, h, 0, 0, half.width, h);
  const len = spec.full ? half.width * 2 : Math.max(half.width * 2, Math.round(spec.length / s));
  const frame = canvas(len, h), fx = frame.getContext('2d');
  if (!spec.full) {
    const n = len - half.width * 2;
    if (n > 0) fx.drawImage(runs(src, ROW.star + 170, ROW.runTo, box.top, h, n), half.width, 0);
  }
  fx.drawImage(half, len - half.width, 0);
  fx.save(); fx.translate(half.width, 0); fx.scale(-1, 1); fx.drawImage(half, 0, 0); fx.restore();
  recolour(frame, NO_SPILL);
  if (spec.lit) recolour(frame, (r, g, b) => [r * spec.lit, g * spec.lit, b * spec.lit]);
  keyBlack(frame);
  if (spec.full) { // (the dark band between its two upper rails is iron, not a hole)
    fx.globalCompositeOperation = 'destination-over';
    fx.fillStyle = '#15110e';
    fx.fillRect(46, 32, len - 92, 44);
    fx.globalCompositeOperation = 'source-over';
  }
  const edge = ROW.right - ROW.chEnd;
  cutChannel(fx, edge, len - edge, ROW.chTop - box.top, ROW.chBot - box.top);

  const chW = len - edge * 2, chH = ROW.chBot - ROW.chTop;
  const at = (c) => shrink(c, c.width * s * k, c.height * s * k);
  const out = {
    frame: at(frame), track: at(recolour(runs(src, ROW.emptyFrom, ROW.emptyTo, ROW.chTop, chH, chW), NO_SPILL)), fills: {},
    w: len * s, h: h * s, chX: edge * s, chY: (ROW.chTop - box.top) * s, chW: chW * s, chH: chH * s,
  };
  for (const name of spec.fills) {
    // (gold: the stamina row, 277 px further down the picture)
    const c = runs(src, ROW.fillFrom, ROW.fillTo, ROW.chTop + (name === 'gold' ? 277 : 0), chH, chW);
    out.fills[name] = at(name === 'gold' ? c : recolour(recolour(c, name === 'cold' ? COLD : BLOOD), (r, g, b) => [r * (spec.lit ?? 1), g * (spec.lit ?? 1), b * (spec.lit ?? 1)]));
  }
  return out;
}

// The gold star off the pause frame's corner: its clean top-left quarter, four times round.
export function cutStar(pause, size, k) {
  const qx = 17, qy = 80, qw = 39, qh = 52;
  const c = canvas(qw * 2, qh * 2), x = c.getContext('2d');
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    x.save(); x.translate(qw, qh); x.scale(sx, sy); x.drawImage(pause, qx, qy, qw, qh, -qw, -qh, qw, qh); x.restore();
  }
  return shrink(c, size * (qw / qh) * k, size * k);
}

// The pause frame's sword and ring, off its rail.
export function cutCrest(pause, size, k) {
  const X = 612, Y = 16, W = 202, H = 202;
  const c = canvas(W, H), x = c.getContext('2d');
  // (piece by piece: ring, hilt, the guard's two arms, the point)
  const piece = (outline) => { x.save(); x.beginPath(); outline(); x.closePath(); x.clip(); x.drawImage(pause, X, Y, W, H, 0, 0, W, H); x.restore(); };
  const poly = (pts) => () => pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
  piece(() => x.arc(101, 115, 70, 0, Math.PI * 2));
  piece(() => x.rect(76, 0, 50, 120));
  for (const m of [1, -1]) piece(poly([[0, 108], [78, 108], [99, 112], [99, 126], [86, 134], [76, 124], [0, 130]].map(([dx, dy]) => [101 + m * dx, dy])));
  piece(poly([[84, 150], [118, 150], [101, 202]]));
  return shrink(c, size * k, size * k);
}

// All of it into textures (once). False if the paintings didn't load: the callers then draw
// plain bars, as before.
export function buildIronBars(scene, k = 2) {
  const T = scene.textures;
  if (!T.exists('hud-src')) return false;
  if (IRON.boss && T.exists(IRON.boss.frame)) return true;
  const src = T.get('hud-src').getSourceImage();
  const put = (key, c) => { if (T.exists(key)) T.remove(key); T.addCanvas(key, c); return key; };
  IRON.ts = 1 / k;
  for (const [name, spec] of Object.entries(SPECS)) {
    const b = cutBar(src, spec, k);
    const fills = {};
    for (const [f, c] of Object.entries(b.fills)) fills[f] = put(`iron-${name}-${f}`, c);
    IRON[name] = { ...b, frame: put(`iron-${name}-frame`, b.frame), track: put(`iron-${name}-track`, b.track), fills };
  }
  if (T.exists('pause-frame')) {
    const p = T.get('pause-frame').getSourceImage();
    IRON.star = put('iron-star', cutStar(p, 15, k));
    IRON.notch = put('iron-notch', cutStar(p, 10, k));
    IRON.crest = put('iron-crest', cutCrest(p, 34, k));
  }
  return true;
}

// An iron bar on screen: track, the pale chunk just lost, the fill, the frame. (x, y) is the
// frame's top left. Returns its images and set(ratio, shown).
export function ironBar(scene, name, fill = 'blood') {
  const b = IRON[name], ts = IRON.ts;
  const img = (key) => scene.add.image(b.chX, b.chY, key).setOrigin(0).setScale(ts);
  const track = img(b.track);
  const trail = img(b.fills[fill]).setTintFill(0xfff0d0).setAlpha(0.7);
  const bar = img(b.fills[fill]);
  const frame = scene.add.image(0, 0, b.frame).setOrigin(0).setScale(ts);
  return {
    ...b, parts: [track, trail, bar, frame], track, trail, fill: bar, frameImg: frame, look: fill,
    set(ratio, shown = ratio) {
      const w = bar.frame.width, h = bar.frame.height;
      bar.setCrop(0, 0, w * ratio, h);
      trail.setCrop(w * ratio, 0, w * Math.max(0, shown - ratio), h);
    },
    paint(next) { if (next !== this.look && b.fills[next]) { this.look = next; bar.setTexture(b.fills[next]); } },
  };
}
