// VillageBlaze.js — THE BURNING VILLAGE's back wall brought to life (Nick, 2026-12-02: "the
// village isn't burning enough on the Ashen Road ... add smoke columns, a few burning gables
// and flickering window glow so it reads as a raid from the first second").
//
// The back wall (assets/env/village/wall*.png, ChatGPT, repainted with its gables ablaze) is
// one tile sprite, and a tile sprite never shows a repainted fire mask (view/PaintedFire.js),
// so its fire stood still. Here the painted fire is found in the wall's own picture (the same
// test PaintedFire uses: bright orange pixels), grouped into patches, and every patch along
// the street gets:
//   - a firelight glow over it, flickering on its own beat (windows and doorways);
//   - on the big patches up in the roofs (the burning gables): live painted flame tongues
//     (view/TorchFlame.js) along the patch's top, a wide heat glow, and a column of smoke
//     rolling up off it (the Longhall's painted smoke: view/SmokeColumn.js).
// Nothing is drawn in code: the light is the shared 'glow' sprite, the flames and smoke are
// ChatGPT strips. Built once; update() runs the flicker.

import { DEPTH } from './depths.js';
import { firePixel } from './PaintedFire.js';
import { torchFlame } from './TorchFlame.js';
import { smokeColumn } from './SmokeColumn.js';

const FIRE = 0xff7a2a;
const HOT = 0xffb050;
const CELL = 5; // (display px per cell when grouping the fire)

// Seeded random (the street is the same every time).
function rng(seed) {
  let k = seed;
  return () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
}

// The patches of painted fire in a picture shown `dispW` x `dispH`: [{ x, y, w, h, n }] in
// display px, x/y the patch's centre.
export function firePatches(img, dispW, dispH) {
  const W = Math.round(dispW); const H = Math.round(dispH);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  const cw = Math.ceil(W / CELL); const ch = Math.ceil(H / CELL);
  const count = new Uint16Array(cw * ch);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (firePixel(px[i], px[i + 1], px[i + 2], px[i + 3])) count[Math.floor(y / CELL) * cw + Math.floor(x / CELL)]++;
    }
  }
  const hot = (k) => count[k] >= 4;
  const seen = new Uint8Array(cw * ch);
  const out = [];
  for (let k = 0; k < cw * ch; k++) {
    if (seen[k] || !hot(k)) continue;
    // flood the patch (8-way)
    const stack = [k]; seen[k] = 1;
    let x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1, n = 0;
    while (stack.length) {
      const q = stack.pop(); const qx = q % cw; const qy = (q - qx) / cw;
      x0 = Math.min(x0, qx); x1 = Math.max(x1, qx); y0 = Math.min(y0, qy); y1 = Math.max(y1, qy); n += count[q];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = qx + dx; const ny = qy + dy;
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
          const nk = ny * cw + nx;
          if (!seen[nk] && hot(nk)) { seen[nk] = 1; stack.push(nk); }
        }
      }
    }
    if (n < 10) continue; // (a stray orange pixel or two: a lantern's spark, not a fire)
    out.push({ x: (x0 + x1 + 1) / 2 * CELL, y: (y0 + y1 + 1) / 2 * CELL, w: (x1 - x0 + 1) * CELL, h: (y1 - y0 + 1) * CELL, top: y0 * CELL, n });
  }
  return out;
}

export class VillageBlaze {
  // `wall`: the back wall's tile sprite (view/levelArt.js PaintedLevel.wall)
  constructor(scene, wall) {
    this.scene = scene;
    this.flickers = [];
    this.smokes = [];
    if (!wall) return;
    const img = scene.textures.get(wall.texture.key).getSourceImage();
    const s = wall.tileScaleX;
    const period = img.width * s; const h = img.height * s;
    const patches = firePatches(img, period, h);
    const r = rng(77);
    const base = DEPTH.floor - 0.995; // (over the wall, under the set pieces standing in front of it)
    for (let rep = 0; rep * period < wall.width; rep++) {
      for (const p of patches) {
        const x = wall.x + rep * period + p.x;
        if (x > wall.x + wall.width - 10) continue;
        const y = wall.y + p.y;
        // the firelight over it, breathing (a window's glow, or a whole gable's)
        const gw = Math.min(200, Math.max(26, p.w * 1.9)); const gh = Math.min(200, Math.max(24, p.h * 1.9));
        const glow = scene.add.image(x, y, 'glow').setDisplaySize(gw, gh).setTint(FIRE)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(base);
        const big = p.n > 600 && p.top < h * 0.25; // (a fire up in the roofs, not a window)
        this.flickers.push({ img: glow, base: big ? 0.34 : 0.3, amp: big ? 0.16 : 0.14, rate: 0.1 + r() * 0.14, ph: r() * 40 });
        if (!big) continue;
        // a burning gable: live flames along its top, a wide heat glow up into the smoke
        const tongues = Math.max(2, Math.round(p.w / 34));
        for (let i = 0; i < tongues; i++) {
          const fx = x - p.w * 0.4 + (p.w * 0.8) * (tongues === 1 ? 0.5 : i / (tongues - 1)) + (r() - 0.5) * 8;
          const fl = torchFlame(scene, fx, wall.y + p.top + 8 + r() * 10, { height: 34 + r() * 30 + Math.min(40, p.h * 0.4), depth: base + 0.001, alpha: 0.92 });
          fl.setTint?.(HOT, HOT, FIRE, FIRE);
        }
        const heat = scene.add.image(x, wall.y + p.top - 20, 'glow').setDisplaySize(p.w * 3, p.h * 2.6 + 80).setTint(FIRE)
          .setBlendMode(Phaser.BlendModes.ADD).setDepth(base);
        this.flickers.push({ img: heat, base: 0.24, amp: 0.1, rate: 0.05 + r() * 0.05, ph: r() * 40 });
        this.smokeColumn(x, wall.y + p.top + 6, Math.max(60, p.w), r);
      }
    }
  }

  // A column of the Longhall's painted smoke (view/SmokeColumn.js) rolling up off a burning
  // roof, leaning with the wind, a little thinner than the Longhall's own (it's further back)
  smokeColumn(x, y, w, r) {
    const col = smokeColumn(this.scene, x, y, { height: 200 + Math.min(160, w * 1.3), depth: DEPTH.floor - 1.01,
      seed: Math.round(x), lean: r() < 0.75 ? 1 : -1, alpha: 0.62 });
    if (col) this.smokes.push(col);
  }

  update(t) {
    for (const f of this.flickers) {
      f.img.setAlpha(Math.max(0, f.base + Math.sin(t * f.rate + f.ph) * f.amp * 0.7 + Math.sin(t * f.rate * 2.7 + f.ph * 1.3) * f.amp * 0.3 + (Math.random() - 0.5) * f.amp * 0.5));
    }
  }
}
