// floorArt.js — Painted marks for blows that land on the floor: the split stone and the dust
// driven out along it. They stand where flat drawn rings and zig-zag lines used to (Nick,
// round 2: no flat code-drawn shapes). View only.

import { DEPTH } from '../view/depths.js';
import { FX } from '../view/stripImporter.js';

const rand = (a, b) => a + Math.random() * (b - a);
// (the village streets' painted cracks: black, no colour of their own, so they sit on any floor)
export const CRACKS = ['fx-crack-0', 'fx-crack-1', 'fx-crack-2'];
export const CRACK_FILES = [1, 4, 6].map((n) => `assets/env/village/floor_crack_${n}.png`);

// The floor split open round (x, y), `w` across: three painted cracks crossing at the point,
// tearing open at once, then fading as the dust settles into them.
// `bruise` lays a soft dark patch under them first: the floor's own colour, only darker
// (Nick 2026-12-25: no pale painted crater slab sitting on top of the floor and the blood).
export function groundCrack(scene, x, y, w, { hold = 2400, fade = 1400, depth = DEPTH.decals + 1, bruise = 0 } = {}) {
  const keys = CRACKS.filter((k) => scene.textures.exists(k));
  if (!keys.length) return false;
  if (bruise > 0 && scene.textures.exists('soft')) {
    const b = scene.add.image(x, y, 'soft').setTint(0x000000).setAlpha(0).setDepth(depth - 0.005);
    const k = (w * 0.8) / b.width;
    b.setScale(k * 0.5, k * 0.16);
    scene.tweens.add({ targets: b, alpha: bruise, scaleX: k, scaleY: k * 0.3, duration: 120, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: b, alpha: 0, delay: hold, duration: fade, onComplete: () => b.destroy() });
  }
  keys.forEach((key, i) => {
    const img = scene.add.image(x + rand(-4, 4), y + rand(-2, 2), key).setDepth(depth + i * 0.01)
      .setFlip(i % 2 === 1, i === 2).setAngle([0, 9, -11][i] + rand(-4, 4));
    const s = (w * [1, 0.92, 0.8][i]) / img.width;
    img.setScale(s * 0.45, s * 0.4);
    scene.tweens.add({ targets: img, scaleX: s, scaleY: s * 0.85, duration: 90, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: img, alpha: 0, delay: hold, duration: fade, onComplete: () => img.destroy() });
  });
  return true;
}

// Dust driven out flat along the floor from (x, y) to `r` away on every side: painted puffs,
// low and quick at first, swelling and thinning as they slow.
// The painted ring (FX_STRIPS.dustring) plays as two halves: the far side behind whoever stands
// in it, the near side in front of their feet. Without it, single puffs off the guard sheet.
export function dustRing(scene, x, y, r, { tint = 0xb8a890, n = 10, ms = 420, alpha = 0.6, depth = y + 0.5 } = {}) {
  const P = FX.dustring;
  if (P && scene.mageFX) {
    const h = (r * 2.1 / P.fw) * P.fh; // (its last frame fills the cell: dust out to r)
    const flip = Math.random() < 0.5;
    const o = { h, add: false, flip, alpha: Math.min(1, alpha + 0.25), fps: P.count / (ms * 1.15 / 1000) };
    scene.mageFX.paint('dustring', x, y, { ...o, depth: depth - 1 - r * 0.1 })?.setCrop(0, 0, P.fw, P.fh * 0.5);
    scene.mageFX.paint('dustring', x, y, { ...o, depth })?.setCrop(0, P.fh * 0.5, P.fw, P.fh * 0.5);
    return true;
  }
  const atlas = scene.guardFX?.painted;
  if (!atlas) return false;
  for (let i = 0; i < n; i++) {
    const a = ((i + rand(-0.3, 0.3)) / n) * Math.PI * 2;
    const c = Math.cos(a); const s = Math.sin(a) * 0.27;
    const w = Math.max(16, r * rand(0.34, 0.5));
    const img = scene.add.image(x + c * r * 0.2, y + s * r * 0.2, 'guard-fx-atlas', i % 2 ? 'dust0' : 'dust1')
      .setOrigin(0.5, 0.75).setTint(tint).setAlpha(alpha).setFlipX(c < 0).setDepth(depth + s * r * 0.02);
    const k = w / img.width;
    img.setScale(k * 0.4, k * 0.3);
    scene.tweens.add({ targets: img, x: x + c * r, y: y + s * r, scaleX: k * 1.3, scaleY: k * 1.1, duration: ms * rand(0.8, 1.1), ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: img, alpha: 0, delay: ms * 0.25, duration: ms, ease: 'Quad.easeIn', onComplete: () => img.destroy() });
  }
  return true;
}

let stampN = 0;
const CELL = 4;

// Which CELL-px cells of a w x h mark laid at (x, z) on ground `floor` high lie on that ground
// (1) and which hang over something else (0): a drop, a pit, a taller block, off the lane.
export function floorCover(world, x, z, floor, w, h) {
  const T = world?.terrain;
  const B = world?.bounds;
  const ok = (wx, wz) => (!B || (wz >= B.minZ - 6 && wz <= B.maxZ + 12))
    && (!T || Math.abs(T.groundAt(wx, wz) - floor) <= 6);
  const cols = Math.ceil(w / CELL), rows = Math.ceil(h / CELL);
  const grid = new Uint8Array(cols * rows);
  let out = 0;
  for (let r = 0; r < rows; r++) {
    const wz = z - h / 2 + (r + 0.5) * CELL;
    for (let c = 0; c < cols; c++) {
      const wx = x - w / 2 + (c + 0.5) * CELL;
      if (ok(wx, wz)) grid[r * cols + c] = 1; else out++;
    }
  }
  return { cols, rows, grid, out };
}

// A painted mark laid flat on the ground under (x, z) at height `floor`, drawn w x h px, CUT TO
// THE GROUND IT LIES ON: nothing of it hangs out past a ledge's edge, over a pit or a drop, past
// the lane's front or back edge or up the face of a taller block (Nick 2027-01-01: "around
// ledges it just covers the air and floats"). Where the whole mark fits, it is the painting
// itself; where it doesn't, a copy of it with the overhang faded off (a soft few-px edge).
// Kept at the painting's own sharpness up to 2x (the camera zooms in on it).
// Returns { key, scale, release } (release: drop the cut copy once its images are gone).
export function floorStamp(scene, key, x, z, floor, w, h) {
  const src = scene.textures.get(key).getSourceImage();
  const { cols, rows, grid, out } = floorCover(scene.world, x, z, floor, w, h);
  const res = Math.max(1, Math.min(2, src.width / w));
  if (!out) return { key, scaleX: w / src.width, scaleY: h / src.height, release: () => {} };
  const mask = document.createElement('canvas');
  mask.width = cols; mask.height = rows;
  const m = mask.getContext('2d');
  const img = m.createImageData(cols, rows);
  for (let i = 0; i < grid.length; i++) img.data[i * 4 + 3] = grid[i] ? 255 : 0;
  m.putImageData(img, 0, 0);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * res); cv.height = Math.ceil(h * res);
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0, cv.width, cv.height); // (smoothed up: a soft edge a cell wide)
  const k = `floor-stamp-${++stampN}`;
  scene.textures.addCanvas(k, cv);
  return {
    key: k, scaleX: 1 / res, scaleY: 1 / res,
    release: () => { if (scene.textures.exists(k)) scene.textures.remove(k); },
  };
}
