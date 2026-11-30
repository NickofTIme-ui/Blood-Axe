// Footsteps.js — A hero's feet on wood (Nick's recordings, 2026-11-30): a step sound for each
// stride, the two takes alternating (1, 2, 1, 2), the walk pair at a walk and the run pair
// at a sprint. Only on wood: a log or plank bridge (terrain mat 'log' / 'plank') and the
// village's beams, decks and roofs (its blocks are timber). The open ground stays quiet.
// View only: it reads where the heroes are, nothing here touches the simulation.

import { playSfx } from './Sfx.js';

const WALK = { keys: ['woodWalk1', 'woodWalk2'], stride: 62, volume: 0.55 };
const RUN = { keys: ['woodRun1', 'woodRun2'], stride: 92, volume: 0.6 };

// standing on timber? (b: the block under him, theme: the level's)
export function onWood(b, theme) {
  if (!b) return false;
  if (b.mat === 'log' || b.mat === 'plank') return true;
  return theme === 'village' && !b.mat;
}

export class Footsteps {
  constructor(scene) {
    this.scene = scene;
    this.feet = new Map(); // hero -> { x, z, run, foot }
  }

  update() {
    const s = this.scene;
    const T = s.stage?.terrain;
    if (!T || s.leaving) return;
    const theme = s.stageData?.theme;
    for (const f of s.players ?? []) {
      let m = this.feet.get(f);
      if (!m) { m = { x: f.x, z: f.z, run: 0, foot: 0 }; this.feet.set(f, m); }
      const d = Math.hypot(f.x - m.x, (f.z - m.z) * 1.4);
      m.x = f.x; m.z = f.z;
      const b = T.blockAt(f.x, f.z);
      const grounded = f.grounded && b && Math.abs(f.h - b.top) < 3;
      if (f.state !== 'walk' || !grounded || !onWood(b, theme) || d > 60) { m.run = 0; continue; }
      const gait = f.sprinting ? RUN : WALK;
      m.run += d;
      if (m.run < gait.stride) continue;
      m.run -= gait.stride;
      m.foot ^= 1;
      const loud = f === s.player ? 1 : 0.7;
      playSfx(s, gait.keys[m.foot], { volume: gait.volume * loud, spread: 70, minGapMs: 0 });
    }
  }
}
