// adrift.js — Ash, embers and dust hanging in the air of the level, not on the glass.
//
// Each fleck keeps its own running x and y; this says where that is on the screen just now,
// wrapping round its edges. `near`: 1 = it hangs in the lane, less = further off (it slips by
// slower as the camera moves). Flecks used to be kept at screen places, so the whole swarm slid
// along with the camera; and wrapped by hand while the camera had no size yet (its first few
// frames), which herded them all into one column for the rest of the level.

const EDGE = 20;
const mod = (v, n) => ((v % n) + n) % n;

export function adrift(m, view, near = 1) {
  return {
    x: view.x - EDGE + mod(m.x - view.x * near, Math.max(1, view.width) + EDGE * 2),
    y: view.y - EDGE + mod(m.y - view.y * near, Math.max(1, view.height) + EDGE * 2),
  };
}
