// RockfallFX.js — The painted warning and crash of a falling rock (Stage 'beam', look 'rock':
// the mine and the Black Keep). View only.
//
// Nick 2026-12-27 ("this line that shows where the rocks will fall is low budget", and "the
// effects too that are old"): the warning was a flat code-drawn bar from the top of the screen
// to the floor, a ring of round dots on the floor and round glowing specks falling, and the
// landing only a grey ellipse. Now all of it is painted (ChatGPT, data/spriteStrips.js
// FX_STRIPS rockgrit / rockbits / rockpatch, and the slam's dust-and-stone burst slamquake):
//   - grit and pebbles pouring from the cracked roof, a looping stream that thickens as the
//     warning runs out,
//   - real stone chips dropping out of it and bouncing on the floor,
//   - gravel and dust gathering on the floor where it will land (no ring, no hole),
//   - on the crash, a wall of dust and broken stone thrown out both ways, and chips flying.
// Missing art: false, and StageView's old drawing stands in.

import { FX } from './stripImporter.js';

const rand = (a, b) => a + Math.random() * (b - a);

export const ROCKFALL_FX = {
  streamFps: 14,
  streamWide: 1.7,     // the stream's width, times its painted width at full height
  patchWide: 2.1,      // the gravel spread on the floor, times the rock's width
  chipEvery: 5,        // ticks between stone chips dropping out of the stream
  burstChips: 10,      // chips thrown out on the crash
  burstHigh: 1.75,     // the dust burst's height, times the rock's width
};

export function paintedRockfallFx(scene) {
  return !!(FX.rockgrit && FX.rockpatch);
}

// The floor patch and the stream while the rock hangs (warnT 0..1); f > 0 once it is falling.
export function rockfallWarnFx(scene, hz, gy, y, top, warnT, f) {
  if (!paintedRockfallFx(scene)) return false;
  const G = FX.rockgrit, P = FX.rockpatch;
  hz.patchFrame ??= `f${Math.abs(Math.round(hz.x / 37)) % P.count}`;
  hz.patch ??= scene.add.image(0, 0, P.key, hz.patchFrame).setOrigin(0.5, 0.62);
  hz.grit ??= scene.add.image(0, 0, G.key, 'f0').setOrigin(0.5, 0);
  // gravel gathering where it will land: spreading and thickening as the warning runs out
  const pw = hz.w * ROCKFALL_FX.patchWide * (0.7 + 0.3 * warnT);
  hz.patch.setFrame(hz.patchFrame).setScale(pw / P.fw).setPosition(hz.x, gy).setDepth(hz.z - 0.6)
    .setAlpha(0.55 + 0.45 * Math.min(1, warnT * 1.5)).setVisible(true);
  // the stream: from the roof to the floor, a trickle at first, pouring hard at the end; it
  // stops the moment the rock lets go
  if (f > 0) hz.grit.setVisible(false);
  else {
    const fall = Math.max(40, gy - top);
    const sc = fall / G.fh;
    const fr = Math.floor((hz.t * ROCKFALL_FX.streamFps) / 60 + hz.x) % G.count;
    hz.grit.setFrame(`f${fr}`).setPosition(hz.x + Math.sin(hz.t * 0.05) * 1.5, top)
      .setScale(sc * ROCKFALL_FX.streamWide * (0.55 + 0.45 * warnT), sc).setDepth(hz.z + 0.9)
      .setAlpha(0.45 + 0.55 * warnT).setVisible(true);
    // real stone chips dropping out of it
    if (FX.rockbits && hz.t % ROCKFALL_FX.chipEvery === 0) chip(scene, hz, y + gy - top - 10, rand(-8, 8), -rand(10, 60), rand(0.3, 0.6));
  }
  return true;
}

// The crash (call every frame after the drop, with `since` ticks since it landed): the burst
// once, the gravel staying a moment and fading with the heap.
export function rockfallDownFx(scene, hz, gy, since, a) {
  if (!paintedRockfallFx(scene)) return false;
  hz.grit?.setVisible(false);
  if (!hz.crashed && since < 4) {
    hz.crashed = true;
    scene.mageFX?.paint('slamquake', hz.x, gy + 4, { h: hz.w * ROCKFALL_FX.burstHigh, oy: 1, depth: hz.z + 30, add: false, flip: Math.random() < 0.5 });
    if (FX.rockbits) for (let i = 0; i < ROCKFALL_FX.burstChips; i++) {
      const s = i % 2 ? 1 : -1;
      chip(scene, hz, 6, s * rand(60, 220), -rand(-60, 30), rand(0.4, 0.9), rand(120, 320));
    }
  }
  hz.patch?.setAlpha(a).setVisible(a > 0.02);
  return true;
}

export function hideRockfallFx(hz) {
  hz.grit?.setVisible(false);
  hz.patch?.setVisible(false);
}

// a painted stone chip, through the gore system so it falls, bounces and settles on the floor
function chip(scene, hz, h, vx, vz, scale, vh = -rand(20, 80)) {
  const B = FX.rockbits;
  scene.gore?.spawn({ x: hz.x + rand(-hz.w / 4, hz.w / 4), z: hz.z + rand(-6, 6), h, vx, vz, vh, tint: 0xffffff, texture: B.key, frame: `f${Math.floor(Math.random() * B.count)}`, scale, decal: false, life: 70, spin: rand(-0.3, 0.3) });
}
