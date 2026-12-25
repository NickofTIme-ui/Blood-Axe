// soundFeel.js — Where a sound sits and how the music follows the fight: every number, one file.
// (core/SoundPlace.js places the sounds, core/MusicFlow.js and core/Music.js move the music.)
// Sizes along the ground are in SCREENS (1 = the width the camera shows), times in ms.

export const SOUND_FEEL = {
  // A SOUND IN THE WORLD: panned by where it is on screen, quieter once it's well off it.
  // (UI, the music and the level's own beds are given no place, so they stay in the middle.)
  place: {
    maxPan: 0.6,    // at the screen's edge and beyond (1 would be one ear only)
    edge: 0.1,      // this far past the edge it's still at full level
    fade: 1,        // ...then it falls away over this much more
    far: 0.35,      // ...to this share of its level: far off is faint, never silent
    warnFar: 0.7,   // the same for a warning of something coming (a volley loosed, a stampede)
    follow: 0.02,   // a loop that moves: re-panned once it has shifted this much
  },

  // THE MUSIC: each looped level track has its own level and a low-pass in front of the
  // speakers. There is no drum stem to bring in (nothing licensed for it), so the fight is the
  // whole track opened up, and the walk between fights the same track heard a room away.
  music: {
    // level: times the track's usual level; hz: the low-pass; ms: about how long it takes to
    // get there (most of the way in a third of it)
    open:  { level: 1,    hz: 20000, ms: 700 },   // as recorded: bosses, sanctuary, scenes, menus
    fight: { level: 1.12, hz: 20000, ms: 700 },   // up fast as steel is drawn
    calm:  { level: 0.72, hz: 3200,  ms: 4500 },  // settling back over a few seconds
    holdMs: 1800,   // no foe near for this long before it settles (not between two waves)
    reach: 1000,    // px: a living foe this near a hero is in the fight
    // under a big finisher: pulled down quickly, held, let back up
    dip: { level: 0.45, downMs: 90, holdMs: 320, upMs: 1100 },
  },
};
