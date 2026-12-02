// SmokeColumn.js — A column of thick smoke rising off something burning (FX.smokecolumn:
// assets/fx/smoke-column-strip.png, ChatGPT 2026-12-02, cut by tools/bake-smoke-column.py).
// Two copies of the looping plume, a step apart and out of phase, so the billows never roll
// in step. `setLevel(0..1)` grows it from a thin wisp to a full column (the Longhall's smoke
// thickening through the Ash Captain's fight: view/LonghallFire.js). Shared with the Ashen
// Road's back-wall roofs. Until the strip is in, no smoke is drawn (returns null).

import { FX } from './stripImporter.js';

const ANIM = 'smokecolumn-loop';

// A column rooted at (x, y) (its foot on whatever burns), about `height` world px tall at
// full level. `lean`: -1 mirrors it (drifting left). `scrollFactor` for backdrop layers.
export function smokeColumn(scene, x, y, { height = 260, depth = 0, seed = 1, lean = 1, alpha = 0.85, level = 1, scrollFactor = 1 } = {}) {
  const F = FX.smokecolumn;
  if (!F) return null;
  if (!scene.anims.exists(ANIM)) {
    scene.anims.create({ key: ANIM, frames: Array.from({ length: F.count }, (_, i) => ({ key: F.key, frame: `f${i}` })), frameRate: F.fps, repeat: -1 });
  }
  let k = (seed * 7919) % 233280;
  const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
  const base = height / F.fh;
  // (the plume's foot sits about a third of the way across its cut frame; it billows out right)
  const footX = 0.32;
  const parts = [0, 1].map((n) => {
    const sp = scene.add.sprite(x, y, F.key, 'f0')
      .setOrigin(lean < 0 ? 1 - footX : footX, 0.98).setDepth(depth - n * 0.001).setFlipX(lean < 0)
      .setScrollFactor(scrollFactor);
    sp.play({ key: ANIM, startFrame: (Math.floor(r() * F.count) + n * 4) % F.count, frameRate: F.fps * (0.85 + r() * 0.3) });
    return { sp, dx: n ? (r() - 0.5) * height * 0.12 : 0, size: n ? 0.8 + r() * 0.12 : 1, a: n ? 0.7 : 1 };
  });
  const col = {
    parts, x, y, base, alpha, level: -1,
    setLevel(v) {
      v = Math.max(0, Math.min(1, v));
      if (Math.abs(v - col.level) < 0.002) return col;
      col.level = v;
      // (a wisp at nothing, a full column at 1: it grows taller faster than it widens)
      const sy = base * (0.3 + 0.7 * v); const sx = base * (0.5 + 0.5 * v);
      for (const p of parts) {
        p.sp.setScale(sx * p.size, sy * p.size).setAlpha(alpha * p.a * (0.45 + 0.55 * v)).setVisible(v > 0.01);
      }
      return col;
    },
    place(nx, ny) {
      col.x = nx; col.y = ny;
      for (const p of parts) p.sp.setPosition(nx + p.dx, ny);
      return col;
    },
    destroy() { for (const p of parts) p.sp.destroy(); },
  };
  col.place(x, y);
  return col.setLevel(level);
}
