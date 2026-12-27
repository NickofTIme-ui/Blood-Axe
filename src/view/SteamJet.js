// SteamJet.js — The Crusher Hall's scalding steam (Hollow Mountain, `look: 'steam'` hazards),
// painted: FX.steamjet (assets/fx/steam-jet-strip.png, ChatGPT 2026-12-27, cut by
// tools/bake-steam-jet.py), a looping jet of white steam blasting up out of a grate.
// Nick 2026-12-27 ("whatever this is supposed to be, not good"): the old jet was fourteen
// small smoke stamps stacked in a column, which read as a row of grey blobs.
//
// Two copies of the loop, out of phase and a touch apart, so the billows never roll in step.
// `set(level, ms)`: 0 = nothing, a little = the hiss of the warning (a short wisp at the grate),
// 1 = the full jet. The jet shoots up fast (it grows from the foot, its top racing up) and
// thins away from the top down when the vent shuts.

import { FX } from './stripImporter.js';

const ANIM = 'steamjet-loop';

// (x, y): the grate (the jet's foot). `height`: the full jet, world px. `lean`: radians, for
// the burst steam main (its jet leans forward out of the split pipe).
export function steamJet(scene, x, y, { height = 240, depth = 0, seed = 1, lean = 0, alpha = 0.95, copies = 2, spread = 14 } = {}) {
  const F = FX.steamjet;
  if (!F) return null;
  if (!scene.anims.exists(ANIM)) {
    scene.anims.create({ key: ANIM, frames: Array.from({ length: F.count }, (_, i) => ({ key: F.key, frame: `f${i}` })), frameRate: F.fps, repeat: -1 });
  }
  let k = (seed * 7919) % 233280;
  const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
  const base = height / F.fh;
  const parts = Array.from({ length: copies }, (_, n) => {
    const sp = scene.add.sprite(x, y, F.key, 'f0').setOrigin(0.5, 0.985).setDepth(depth + n * 0.001)
      .setRotation(lean).setFlipX(n % 2 === 1).setVisible(false);
    sp.play({ key: ANIM, startFrame: (Math.floor(r() * F.count) + n * 3) % F.count, frameRate: F.fps * (0.9 + r() * 0.25) });
    return { sp, dx: n ? (n % 2 ? 1 : -1) * spread * (0.6 + r() * 0.6) : 0, size: n ? 0.82 + r() * 0.12 : 1, a: n ? 0.75 : 1 };
  });
  const jet = {
    parts, level: -1,
    // level 0..1 (how much steam), reach 0..1 (how far up it has shot so far)
    set(level, reach = 1) {
      level = Math.max(0, Math.min(1, level)); reach = Math.max(0.05, Math.min(1, reach));
      for (const p of parts) {
        if (level < 0.01) { p.sp.setVisible(false); continue; }
        // (a hiss is a short, thin wisp; the jet is tall and full, and narrows a little as it starts)
        const sy = base * p.size * (0.22 + 0.78 * level) * reach;
        const sx = base * p.size * (0.55 + 0.45 * level) * (0.75 + 0.25 * reach);
        p.sp.setVisible(true).setScale(sx, sy).setAlpha(alpha * p.a * (0.35 + 0.65 * level));
      }
      return jet;
    },
    place(nx, ny) { for (const p of parts) p.sp.setPosition(nx + p.dx, ny); return jet; },
    hide() { for (const p of parts) p.sp.setVisible(false); return jet; },
    destroy() { for (const p of parts) p.sp.destroy(); },
  };
  return jet.place(x, y);
}
