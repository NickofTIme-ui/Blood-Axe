// SlamFX.js — The painted jump + Y slam (Nick 2026-12-27 "needs better effects art"). View only.
//
// slam-quake-strip.png (ChatGPT, data/spriteStrips.js FX_STRIPS.slamquake): side on, feet on the
// ground line: the white-hot flash where the steel meets stone, the floor heaving up in slabs
// round it, a wall of dust and broken stone thrown out both ways, the dust settling. Painted
// solid (not glow). A BIG landing (a long drop, config/slamFeel.js) plays it wider with a
// second, flipped copy rolling out behind it, so the blast reads bigger without going soft.
//
// Drawn through MageFX.paint (it plays any FX strip). Missing art: nothing, the cracks, rocks
// and dust of ArenaScene's leapSmash still show.

import { FX } from '../view/stripImporter.js';

// (the strip was recut 2026-12-31 without its empty headroom: this keeps the blast its old size)
const TRIM = 331 / 362;

export function slamPaint(painter, x, z, h, big = false) {
  if (!painter || !FX.slamquake) return;
  h *= TRIM;
  const flip = Math.random() < 0.5;
  painter.paint('slamquake', x, z + 4, { h, oy: 1, depth: z + 1.2, add: false, flip });
  if (big) painter.paint('slamquake', x, z + 2, { h: h * 0.9, oy: 1, depth: z + 0.9, add: false, flip: !flip, sx: 1.5, alpha: 0.8, from: 1 });
}
