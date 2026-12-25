// rumbleFeel.js — The pad's small shakes: a blow landing, a blow taken (core/HitRumble.js).
// Each is [strong motor 0-1 (low, heavy), weak motor 0-1 (high, buzzy), ms].
//
// These sit UNDER the big ones, which are set where they happen (crits 0.6/0.6 for 120 ms,
// finishers, quakes, and config/guardFeel.js `rumble` for blocks and parries): keep every
// number here below a crit's, or the big moments stop standing out.

export const RUMBLE_FEEL = {
  // your blow lands: a tick in the fingers, or a thump in the palm
  hitLight:  [0, 0.32, 40],
  hitHeavy:  [0.38, 0.28, 90],
  // you are hit: the low motor alone, a duller, longer knock
  hurtLight: [0.26, 0, 100],
  hurtHeavy: [0.55, 0, 130],

  // what counts as heavy: a move that floors a man or freezes this many frames (Rurik's first two
  // cuts are 7 and 8, his overhand 13, his cleave 18)...
  heavyHitstop: 12,
  // ...and, for a blow you take, also one worth this share of your full health
  heavyShare: 0.12,

  // NO BUZZING IN A CROWD: a pad plays one shake at a time. A weaker or equal one is dropped
  // while another runs and for this long after it; a stronger one cuts in at once.
  restMs: 90,
};
