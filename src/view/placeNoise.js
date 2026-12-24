// placeNoise.js — A steady pseudo-random number in 0..1 for a place (or index) `i` and a
// question `k`: the same every visit and on both screens, so copied props can differ in
// size, turn and soot without anything flickering or drifting between players.
export const wobble = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
