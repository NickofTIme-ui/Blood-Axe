// SeamSmoke.js — a low band of smoke and ash drifting along the foot of the backdrop, where
// a section's paving meets the painted houses on a ruled straight line (the stables and the
// north gate: Nick, 2026-12-02 "ground-to-backdrop seam is a hard straight line ... add a low
// smoke or ash band along it").
//
// A section opts in with `seamSmoke` (data/stageVillage.js): true, or
//   { x0, x1, feather, alpha, tint, rise, dy }
// (x0/x1 default to the section; `feather` px of fade at each end so it never starts on a
// hard edge; `rise`: how far above the seam the smoke climbs; `dy`: the seam's height when the
// paving's top has been rubbed back, StageView groundTopFade). Soft puffs, drawn once into a
// canvas texture here, slide slowly along the seam with the wind, swelling and thinning as
// they go; they wrap round inside the band and fade out at its ends. Over the floor and the
// backdrop's foot, under the section's darkness wash, the fighters and the props.

import { SETTINGS } from '../config/settings.js';
import { DEPTH } from './depths.js';

const PUFF = 'seam-smoke-puff';
const rand = (a, b) => a + Math.random() * (b - a);

// One soft, lumpy, wider-than-tall puff: a cluster of radial gradients, densest low down.
function makePuff(scene) {
  if (scene.textures.exists(PUFF)) return;
  const W = 256; const H = 96;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const x = W * (0.18 + rnd() * 0.64);
    const y = H * (0.42 + rnd() * 0.3);
    const r = 18 + rnd() * 30;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.3 + rnd() * 0.2;
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // keep it inside its own soft oval, so no puff ever shows a square corner
  c.globalCompositeOperation = 'destination-in';
  const m = c.createRadialGradient(W / 2, H * 0.58, 0, W / 2, H * 0.58, W / 2);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.6, 'rgba(0,0,0,0.85)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  c.setTransform(1, 0, 0, H / W, 0, 0);
  c.fillStyle = m; c.fillRect(0, 0, W, W);
  scene.textures.addCanvas(PUFF, cv);
}

export class SeamSmoke {
  constructor(scene, sections) {
    this.scene = scene;
    this.puffs = [];
    this.bands = [];
    const seam = SETTINGS.world.floorTop - 50; // (where every section's paving starts)
    for (const sec of sections) {
      if (!sec.seamSmoke) continue;
      const o = sec.seamSmoke === true ? {} : sec.seamSmoke;
      const band = {
        x0: o.x0 ?? sec.x0, x1: o.x1 ?? sec.x1, feather: o.feather ?? 220,
        alpha: o.alpha ?? 0.65, tint: o.tint ?? 0x8a7c74, rise: o.rise ?? 26, seam: seam + (o.dy ?? 0),
      };
      this.bands.push(band);
      makePuff(scene);
      this.soot(band);
      // two layers: a dense dark one hugging the seam, a paler one higher and slower
      for (const layer of [{ k: 0, n: 90, y: [-6, 16], w: [220, 320], h: [46, 66], v: [7, 14], a: 1, tint: band.tint },
        { k: 1, n: 130, y: [-band.rise, 2], w: [260, 380], h: [50, 74], v: [4, 9], a: 0.6, tint: 0xa89a90 }]) {
        for (let x = band.x0 - 120; x < band.x1 + 120; x += layer.n * rand(0.8, 1.2)) {
          const img = scene.add.image(x, band.seam + rand(...layer.y), PUFF).setDepth(DEPTH.floor + 2.9 + layer.k * 0.01)
            .setTint(layer.tint).setFlipX(Math.random() < 0.5);
          const w = rand(...layer.w); const h = rand(...layer.h);
          img.setDisplaySize(w, h);
          this.puffs.push({ img, band, baseY: img.y, sx: img.scaleX, sy: img.scaleY, vx: rand(...layer.v), a: layer.a * band.alpha, ph: rand(0, Math.PI * 2), rate: rand(0.15, 0.3) });
        }
      }
    }
    this.update(0);
  }

  // a still, soft soot shadow right on the seam under the puffs (so the line is gone even
  // where the drift thins), feathered at both ends of the band. One small painted end piece,
  // its inner column drawn out for the middle and turned round for the other end. (It was laid
  // down as thousands of little rectangles, drawn again every frame, 2026-12-27.)
  soot(b) {
    const s = this.scene; const f = Math.round(Math.min(b.feather, (b.x1 - b.x0) / 2));
    const key = `seam-soot-${f}`; const UP = 26; const H = UP + 24;
    if (!s.textures.exists(key)) {
      const c = document.createElement('canvas'); c.width = f + 2; c.height = H;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const down = ctx.createLinearGradient(0, UP - 4, 0, H); // (below the seam)
      down.addColorStop(0, 'rgba(22,16,14,0.32)'); down.addColorStop(1, 'rgba(22,16,14,0)');
      ctx.fillStyle = down; ctx.fillRect(0, UP - 4, c.width, H - UP + 4);
      const up = ctx.createLinearGradient(0, UP - 5, 0, 0);   // (and a fainter breath above it)
      up.addColorStop(0, 'rgba(22,16,14,0.18)'); up.addColorStop(1, 'rgba(22,16,14,0)');
      ctx.fillStyle = up; ctx.fillRect(0, 0, c.width, UP - 4);
      ctx.globalCompositeOperation = 'destination-in';
      const across = ctx.createLinearGradient(0, 0, f, 0);
      for (let i = 0; i <= 10; i++) { const t = i / 10; across.addColorStop(t, `rgba(0,0,0,${t * t * (3 - 2 * t)})`); }
      ctx.fillStyle = across; ctx.fillRect(0, 0, c.width, H);
      const t = s.textures.addCanvas(key, c); t.add('end', 0, 0, 0, f, H); t.add('mid', 0, f, 0, 1, H);
    }
    const y = b.seam - UP; const put = (x, frame) => s.add.image(x, y, key, frame).setOrigin(0).setDepth(DEPTH.floor + 2.85);
    put(b.x0, 'end'); put(b.x1 - f, 'end').setFlipX(true);
    if (b.x1 - b.x0 > f * 2) put(b.x0 + f, 'mid').setDisplaySize(b.x1 - b.x0 - f * 2, H);
  }

  // 1 inside the band, easing to 0 over `feather` at either end
  edge(b, x) {
    const t = Math.max(0, Math.min(1, (x - b.x0) / b.feather, (b.x1 - x) / b.feather));
    return t * t * (3 - 2 * t);
  }

  update(dt = (this.scene.viewDelta ?? this.scene.game.loop.delta)) {
    const s = Math.min(0.1, dt / 1000);
    const now = this.scene.time.now / 1000;
    const cam = this.scene.cameras.main;
    const L = cam.scrollX - 300; const R = cam.scrollX + cam.width / cam.zoom + 300;
    for (const p of this.puffs) {
      const b = p.band;
      p.img.x += p.vx * s;
      if (p.img.x > b.x1 + 160) p.img.x -= (b.x1 - b.x0) + 320;
      const on = p.img.x > L && p.img.x < R;
      p.img.setVisible(on);
      if (!on) continue;
      const w = Math.sin(now * p.rate * Math.PI * 2 + p.ph);
      p.img.y = p.baseY + w * 3;
      p.img.setScale(p.sx * (1 + 0.08 * w), p.sy * (1 + 0.12 * w));
      p.img.setAlpha(p.a * (0.8 + 0.2 * w) * this.edge(b, p.img.x));
    }
  }
}
