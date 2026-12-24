// RoofFire.js — Fire running along a burning roof's ridge (FX.rooffire:
// assets/fx/rooffire-strip.png, data/spriteStrips.js): a few painted, looping tongues of
// flame, each on its own frame, pace, height and facing so the run never flickers in step. The Burning Roofs' roofs (view/TerrainView.js
// drawVillageBlock); Nick, 2026-10-24. Until the strip is in, no fire is drawn.

import { FX } from './stripImporter.js';

const ANIM = 'rooffire-loop';

// A burning ridge isn't one even band: the fire stands up in a few tongues where the roof has
// caught, each its own height and width, and is out between them (the ridge there only glows).
// Where they stand on a run `w` long: [{ x: the middle, h: share of the full height, w }].
export function tongues(w, r) {
  const n = Math.max(1, Math.min(4, Math.round(w / 120)));
  return Array.from({ length: n }, (_, i) => {
    const h = 0.7 + r() * 0.75;
    return { x: w * (i + 0.5 + (r() - 0.5) * 0.55) / n, h, w: Math.min(w * 0.9, 74 + 62 * h * (0.7 + r() * 0.6)) };
  });
}

// Lays a run of flame along (x0..x1), rooted on y, about `height` world px tall. Returns the
// run ({ sprites, x0, y }) for placeRoofFire, or null with no strip.
export function roofFire(scene, x0, x1, y, { height = 70, depth = 0, seed = 1 } = {}) {
  const F = FX.rooffire;
  if (!F || x1 - x0 < 20) return null;
  if (!scene.anims.exists(ANIM)) {
    scene.anims.create({ key: ANIM, frames: Array.from({ length: F.count }, (_, i) => ({ key: F.key, frame: `f${i}` })), frameRate: F.fps, repeat: -1 });
  }
  let k = (seed * 7919) % 233280;
  const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
  const sprites = [];
  for (const t of tongues(x1 - x0, r)) {
    // the tongue, and a lower lick leaning off one side of it
    for (const [dx, kh, kw] of [[0, 1, 1], [(r() < 0.5 ? -1 : 1) * t.w * 0.42, 0.55, 0.7]]) {
      const h = height * t.h * kh; const w = t.w * kw;
      const f = scene.add.sprite(0, 0, F.key, 'f0').setOrigin(0.5, 0.97).setScale(w / F.fw, h / F.fh).setDepth(depth).setFlipX(r() < 0.5)
        .setTint(0xffd2a4); // (orange, not white-hot yellow)
      f.dx = Math.max(w / 2, Math.min(x1 - x0 - w / 2, t.x + dx));
      f.play({ key: ANIM, startFrame: Math.floor(r() * F.count), frameRate: F.fps * (0.8 + r() * 0.4) });
      sprites.push(f);
    }
  }
  const run = { sprites, x0, w: x1 - x0, y };
  // (heard as well as seen: core/FireAmbience.js turns the crackle up as you near a run)
  if (!scene.roofFires) { scene.roofFires = []; scene.events?.once('shutdown', () => { scene.roofFires = null; }); }
  scene.roofFires.push(run);
  return placeRoofFire(run, x0, y, true);
}

// Moves a run with its roof (a shake), or hides it (the roof gone).
export function placeRoofFire(run, x0, y, visible) {
  if (!run) return run;
  run.x0 = x0; run.visible = visible;
  for (const f of run.sprites) f.setPosition(x0 + f.dx, y).setVisible(visible);
  return run;
}
