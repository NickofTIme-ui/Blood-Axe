// LyingHalf.js — What a man cut across looks like once each half of him is DOWN.
//
// While they fly, the halves are his standing picture cut in two (effects/SpriteCut.js).
// But a standing picture turned on its side is as tall as he was deep: a hunched back, a
// cloak and bent arms stood up off the floor like a block (Nick 2026-12-23: "still looks
// blocky and standing up"). So as a half comes down it gives way to the same half of his
// painted LYING pose (react strip, pose 5: flat on his back), torn across at the place he
// was cut: ragged, never a ruled line, with wet meat along the tear.

import { wholeW, wholeH, drawWhole } from '../view/packedFrames.js';
import { lyingPose } from '../view/Ragdoll.js';
import { RAGDOLL_GEAR } from '../data/ragdollGear.js';
import { crushHeadPixels } from './HeadCrush.js';
import { measure } from '../view/frameMeasure.js';

// the cuts that go ACROSS him (a split down his length has no lying half painted)
export const ACROSS = ['waist', 'waistPerch', 'diagDown', 'diagUp', 'legs'];
const RAG = 7;    // how far the tear wanders either way (frame px, res 2)
const TORN = 5;   // open meat along it
const SOAK = 16;  // blood soaked into cloth and skin past that
const MEAT = [[0x3c, 0x02, 0x07], [0x5e, 0x07, 0x0e], [0x84, 0x10, 0x16], [0xa4, 0x26, 0x26]];
let made = 0;

// His head on the lying pose, from the crown to the neck at x = neck, caved in where it lies
// (effects/HeadCrush.js), its outline read off the picture column by column.
function crushLyingHead(img, crown, neck, seed) {
  const { data: d, width: W, height: H } = img;
  const a = Math.round(Math.min(crown, neck)) - 4, b = Math.round(Math.max(crown, neck));
  const top = [], bot = [];
  for (let x = Math.max(0, a); x <= Math.min(W - 1, b); x += 2) {
    let y0 = -1, y1 = -1;
    for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] >= 40) { if (y0 < 0) y0 = y; y1 = y; }
    if (y0 >= 0) { top.push([x, y0 - 1]); bot.push([x, y1 + 1]); }
  }
  if (top.length < 3) return false;
  const at = crown < neck ? top.at(-1) : top[0], under = crown < neck ? bot.at(-1) : bot[0];
  return crushHeadPixels(img, { head: [...top, ...bot.reverse()], neck: [[neck, at[1]], [neck, under[1]]] }, (seed * 1e5) | 0);
}

// Which way across the tear a weapon goes: with the half whose hand held it, whole.
const masks = new Map(); // (notes -> their masks: the same for every man of his kind)
function gearMask(W, H, notes) {
  if (!notes?.length) return null;
  if (masks.has(notes)) return masks.get(notes);
  const out = notes.map((g) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round';
    for (const poly of [...(g.polys ?? []), ...(g.end ? [g.end.poly] : [])]) {
      x.beginPath(); poly.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill();
    }
    if (g.ball) { x.beginPath(); x.arc(g.ball[0], g.ball[1], g.ball[2] + 1.5, 0, Math.PI * 2); x.fill(); }
    if (g.kind === 'flail') {
      const end = g.ball ?? g.end.at;
      x.lineWidth = g.chainW ?? 9;
      x.beginPath(); (g.chain ?? [g.hand]).forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineTo(end[0], end[1]); x.stroke();
    }
    return { at: (g.grip ?? g.hand)[0], px: x.getImageData(0, 0, W, H).data };
  });
  masks.set(notes, out);
  return out;
}

// Clear every scrap not joined to the body or a weapon; returns which pixels are his: 2 the
// body itself, 1 other big pieces painted apart from it (a hand, a crossbow by his side).
function crumbs(d, W, H, gear, from = 0, to = W * H) {
  const id = new Int32Array(W * H), sizes = [0], stack = [];
  const solid = (i) => d[i * 4 + 3] >= 40 && !gear?.some((g) => g.px[i * 4 + 3] > 100);
  for (let i = from; i < to; i++) {
    if (id[i] || !solid(i)) continue;
    const n = sizes.length; sizes.push(0);
    id[i] = n; stack.push(i);
    while (stack.length) {
      const q = stack.pop(), x = q % W; sizes[n]++;
      for (const r of [x > 0 ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (r >= 0 && r < W * H && !id[r] && solid(r)) { id[r] = n; stack.push(r); }
    }
  }
  const most = Math.max(...sizes), big = most * 0.12, body = new Uint8Array(W * H);
  for (let i = from; i < to; i++) {
    if (sizes[id[i]] >= big && id[i]) body[i] = sizes[id[i]] === most ? 2 : 1;
    else if (!gear?.some((g) => g.px[i * 4 + 3] > 100)) d[i * 4 + 3] = id[i] ? 0 : Math.min(d[i * 4 + 3], 39);
  }
  return body;
}

// One half of the lying pose, torn across `t` of the way from the crown to the feet.
//   lie  { sheet, ref, gearId, t, slope, seed } (SpriteCut.split; both halves share it, so
//        their torn ends match)
//   top  the head's half, else the legs'
// Returns { key, w, h, cut: {x, y} (low in the wound, where the guts run out), mid, base (his
// underside), x0, x1, headLeft } in frame px, or null if this enemy has no pose lying flat.
export function lyingHalf(scene, lie, top) {
  try {
    const B = lyingPose(scene, lie.sheet, lie.ref, lie.gearId);
    if (!B) return null;
    const [strip, n] = lie.ref.split(':');
    const fr = scene.textures.getFrame(`${lie.sheet.key}-${strip}`, `f${n}`);
    const W = wholeW(fr), H = wholeH(fr);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    drawWhole(ctx, fr);
    const img = ctx.getImageData(0, 0, W, H), d = img.data;
    const along = B.headLeft ? 1 : -1; // (+x runs from his head to his feet, or the other way)
    const head = B.pts[0].x, feet = B.pts[4].x;
    // (skull crushed, lying whole: the wound is his head, caved in below)
    const cx = lie.crush ? head : head + (feet - head) * lie.t, cy = B.pts[2].y;
    const gear = gearMask(W, H, RAGDOLL_GEAR[lie.gearId]?.[lie.ref]);
    const s = lie.seed;
    // (he lies flat: only the rows he and his weapon fill are worked on, the rest is cleared)
    const box = measure(scene, `${lie.sheet.key}-${strip}`, `f${n}`);
    const Y0 = Math.max(0, (box.y0 ?? 0) - 4), Y1 = Math.min(H, (box.y1 ?? H - 1) + 5);
    d.fill(0, 0, Y0 * W * 4); d.fill(0, Y1 * W * 4);
    // the tear, row by row: long bends, short tatters
    const tear = new Float32Array(H);
    for (let y = 0; y < H; y++) {
      tear[y] = lie.slope * (y - cy) + RAG * (Math.sin(y * 0.13 + s) * 0.55 + Math.sin(y * 0.41 + s * 2.3) * 0.3 + Math.sin(y * 1.13 + s * 4.1) * 0.25);
    }
    let sx = 0, count = 0, hi = 0;
    for (let y = Y0; y < Y1; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      if (d[o + 3] < 8) continue;
      const held = gear?.find((g) => g.px[o + 3] > 100);
      // how far inside this half, measured along him from the tear
      const from = ((held ? held.at : x) - cx) * along - (held ? 0 : tear[y]);
      const inside = lie.crush ? Infinity : top ? -from : from;
      if (inside < 0) { d[o + 3] = 0; continue; }
      sx += x; count++;
      if (held) continue;
      if (inside < TORN + 6) hi = Math.max(hi, y);
      const grain = Math.sin(x * 0.9 + y * 1.7) + Math.sin(x * 0.31 - y * 0.8) * 1.3;
      const torn = TORN + Math.sin(y * 0.7 + s) * 2;
      if (inside < torn) {
        const m = MEAT[Math.max(0, Math.min(3, Math.round(1.3 + grain * 0.7)))];
        d[o] = m[0]; d[o + 1] = m[1]; d[o + 2] = m[2];
      } else if (inside < SOAK) {
        const k = 0.7 * (1 - (inside - torn) / (SOAK - torn)) * (0.75 + 0.25 * Math.sin(x * 1.3 + y * 0.4));
        d[o] = d[o] * (1 - k) + 0x5a * k; d[o + 1] = d[o + 1] * (1 - k) + 0x04 * k; d[o + 2] = d[o + 2] * (1 - k) + 0x08 * k;
      }
    }
    if (count < 200) return null;
    // scraps the tear (or a weapon that went with the other half) left hanging on their own
    const mine = crumbs(d, W, H, gear, Y0 * W, Y1 * W);
    if (lie.crush) crushLyingHead(img, head, head + (feet - head) * lie.t, lie.seed);
    // where he rests: the underside of the body itself (a weapon lies on the ground nearer us)
    const rows = new Int32Array(H); let x0 = W, x1 = -1;
    for (let i = Y0 * W; i < Y1 * W; i++) if (mine[i]) { if (mine[i] === 2) rows[(i / W) | 0]++; x0 = Math.min(x0, i % W); x1 = Math.max(x1, i % W); }
    let base = H - 1; while (base > 0 && rows[base] < 10) base--;
    ctx.putImageData(img, 0, 0);
    const key = `lyinghalf-${++made}`;
    scene.textures.addCanvas(key, c).setFilter(Phaser.Textures.FilterMode.LINEAR);
    return { key, w: W, h: H, cut: { x: cx, y: Math.min(base - 3, Math.max(base - 9, hi)) }, mid: sx / count, base, x0, x1, headLeft: B.headLeft };
  } catch { return null; }
}
