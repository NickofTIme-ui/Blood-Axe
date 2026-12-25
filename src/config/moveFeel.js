// moveFeel.js — EVERY number for how the three heroes move and swing, in one place: the weight
// in a walk, how a tapped combo flows, the little step a swing takes to reach a man, how long
// a heavy blow holds the man who struck it, and the slash out of a roll.
// The rules that read them: entities/heroFeel.js, entities/fighterStates.js, combat/CombatSystem.js.
// Simulation numbers: ticks are 1/60 s, distances px. (Online: both machines must have the same.)

export const MOVE_FEEL = {
  // WEIGHT ON FOOT. In ticks, whatever the speed (strut or sprint):
  //   up      from standing to full speed        first  share of full speed on the very first tick
  //   stop    from full speed to a stand (stick let go); sprintStop: the same out of a sprint
  //   turn    from full speed to planted when the stick is thrown the other way (then `up` again)
  // Attacks, rolls, blocks and jumps never wait for any of it.
  walk: {
    warrior: { up: 6, first: 0.3, stop: 5, sprintStop: 8, turn: 3 },  // plate and a greatsword: a push, a planted boot
    rogue: { up: 2, first: 0.65, stop: 2, sprintStop: 3, turn: 1 },   // on her toes
    mage: { up: 7, first: 0.3, stop: 9, sprintStop: 11, turn: 4 },  // he floats: drifts off, drifts to rest
  },

  // SWINGS REACH THE MAN IN FRONT: a light, heavy or kick pressed with a man in front just out of
  // the blade's line or reach carries the hero a small step onto him during the wind-up.
  assist: {
    depth: 26,      // px up or down the lane, at most
    forward: 30,    // px toward him, at most
    lineUp: 10,     // near enough in depth: no closer than this
    stopShort: 6,   // px inside his reach the step aims for
    ticks: 4,       // spread over the wind-up, never fewer ticks than this
    away: 0.35,     // stick held this far away from him: no step
    maxHigh: 30,    // px of height between them: not on the same ground
    moves: ['light1', 'light2', 'light3', 'light4', 'launcher', 'heavy', 'kick', 'jab', 'sweep', 'roundhouse', 'updraft', 'thunder'],
  },

  // A HEAVY BLOW THAT DOESN'T KILL holds the man struck for its full freeze, but lets the hero
  // go after `share` of it. heavyFrom: freezes shorter than this are light and hold both alike.
  // (Kills have their own, shorter freezes: config/settings.js.)
  freeze: { heavyFrom: 12, share: 1 / 3, min: 4 },

  // OUT OF A ROLL: attack pressed at any time in the roll comes out as a rising slash from tick
  // `from` on. Never before the roll's safe ticks are spent: he can be hit while he slashes.
  // state: whose painted poses it borrows; move: its numbers (data/characters.js).
  // (Oryn's blink already lets a swing out at kit.blink.actFrom; a press in the blink is kept.)
  rollOut: {
    warrior: { from: 17, state: 'launcher', move: 'rollSlash' },
    rogue: { from: 18, state: 'light4', move: 'rollSlash' },
  },
};
