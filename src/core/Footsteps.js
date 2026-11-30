// Footsteps.js — A hero's feet on wood (Nick's recordings, 2026-11-30): the two takes
// alternating (1, 2, 1, 2), the walk pair at a walk and the run pair at a sprint. Only on
// timber: a log or plank bridge (terrain mat 'log' / 'plank') and the village's beams, decks
// and roofs (its blocks are timber). The stride itself is counted in core/BattlefieldAudio.js
// with the other steps (stone, grass), which play everywhere else.

const WALK = ['woodWalk1', 'woodWalk2'];
const RUN = ['woodRun1', 'woodRun2'];

// standing on timber? (b: the block under him, theme: the level's)
export function onWood(b, theme) {
  if (!b) return false;
  if (b.mat === 'log' || b.mat === 'plank') return true;
  return theme === 'village' && !b.mat;
}

// The wood step for this stride, or null off timber. state.foot flips each wood step.
export function woodStep(scene, f, state) {
  const b = scene.stage?.terrain?.blockAt?.(f.x, f.z);
  if (!b || Math.abs(f.h - b.top) > 3 || !onWood(b, scene.stageData?.theme)) return null;
  state.foot = (state.foot ?? 0) ^ 1;
  return (f.sprinting ? RUN : WALK)[state.foot];
}
