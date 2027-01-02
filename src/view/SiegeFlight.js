// One continuous ballistic descent. Derivatives are shared by the fire/smoke tail.
export function siegeFlight(x,y,t,side=1){
 const f=Math.max(0,Math.min(1,t));
 return {x:x+side*300*(1-f),y:y-520*(1-f)-680*f*(1-f)-12,vx:-side*300,vy:-160+1360*f};
}

// A stone dropping onto its mark (non-destructive bombards: the Keep's embers, etc.).
// Nick 2026-12-06: "these rocks trajectory always turns right at the end, it gotta come in
// straight". It used to slow its fall as it came down while still drifting sideways, so the
// path bent flat at the bottom. Now it rides one straight line onto the mark, gathering speed
// as it falls (f*f), and lands dead on it (x, y-12) at t=1.
export const STONE_DROP={height:720,drift:140};
export function stoneDrop(x,y,t,side=1){
 const f=Math.max(0,Math.min(1,t)),e=1-f*f,v=2*f+.15;
 return {x:x+side*STONE_DROP.drift*e,y:y-STONE_DROP.height*e-12,vx:-side*STONE_DROP.drift*v,vy:STONE_DROP.height*v};
}

// A stone thrown from a catapult you can see: one real arc from its cup (`from`, where the arm
// let it go) up and over and down onto the mark (x, y). t: 0..1 from the throw to the landing.
export const LOB = { near: 1000, rise: 120 };
export function siegeLob(from, x, y, t) {
  const f = Math.max(0, Math.min(1, t)); const dx = x - from.x; const dy = y - 12 - from.y;
  const H = LOB.rise + Math.abs(dx) * 0.08;
  return { x: from.x + dx * f, y: from.y + dy * f - H * 4 * f * (1 - f), vx: dx, vy: dy - H * 4 * (1 - 2 * f) };
}
