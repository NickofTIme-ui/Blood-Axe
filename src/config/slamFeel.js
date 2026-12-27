// slamFeel.js — How hard the jump + Y slam lands (Nick 2026-12-27: "higher damage and the
// higher you jump from the higher the damage caused").
//
// The DROP is how far the hero falls from the top of the leap to where the blow lands, so a
// leap off a roof or a ledge hits far harder than a hop on the flat. It works for every hero's
// jump + Y: Rurik's Leap Smash and Oryn's Meteor Drop (combat/Skills.js 'plunge') and Vexa's
// Falling Viper (combat/Rogue.js 'dive').
//
//   power = 1 + perPx * (drop - from), never below 1, never above max
//   damage = the move's damage * power; the shake, rumble and effects grow with power too.

export const SLAM_FEEL = {
  // the first `from` px of drop add nothing (a hop barely off the floor is a plain slam)
  from: 30,
  // each px of drop past that adds this share of the damage. Rurik's full jump on the flat
  // falls ~125 px: x1.67. Off a roof (~260 px drop): about x2.6.
  perPx: 0.007,
  // the most a drop can multiply the blow by
  max: 3,
  // the radius of the blast grows by this share of the extra power (power 2 = 25% wider)
  radiusGrow: 0.25,
  // from this power up the landing is a BIG one: heavier shake, longer rumble, bigger burst
  big: 1.8,
};

// How hard a slam lands after falling `drop` px.
export function slamPower(drop) {
  const S = SLAM_FEEL;
  return Math.max(1, Math.min(S.max, 1 + S.perPx * (Math.max(0, drop) - S.from)));
}
