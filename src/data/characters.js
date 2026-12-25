// characters.js — ALL playable character stats and move frame data live here.
// Tweak numbers freely; to add a character, copy a block and give it a new id.
//
// ---------------------------------------------------------------------------
// STAT GUIDE
//   maxHealth / maxStamina / maxMana     meter sizes
//   staminaRegen, manaRegen              points per second
//   staminaRegenDelay                    frames after spending stamina before regen resumes
//   walkSpeed / depthSpeed               px per second (left-right / up-down on the floor)
//   jumpStrength, gravity                px/s launch speed and px/s² pull
//   airControl                           0..1, how quickly you can steer in the air
//   airJumps                             extra jumps in mid-air (1 = double jump)
//   meleeMult / magicMult                damage multipliers
//   manaOnMelee                          mana gained per point of damage a clean melee hit deals (0/absent = none)
//   blockReduction                       0..1, share of damage blocked (0.8 = take 20%)
//   guardEfficiency                      multiplies stamina lost when blocking (lower = better)
//   dodge { iframes, duration, recovery, speed, cost }
//   parryWindow                          frames at the start of a block that count as a parry
//   parryWhiffRecovery                   frames stuck if you tap block and nothing hits you
//   knockdownFrames / getupFrames / staggerFrames
//   body { w, h }                        size of the hurtbox (and placeholder art)
//   look { color, accent, skin }         placeholder art colours only
//   sprite                               optional sprite sheet key from data/sprites.js
//
// MOVE GUIDE (all timings in frames, 60 per second)
//   cut                                  how a kill with it tears enemies apart (see combat/Fatality.js):
//                                        slash, cleave, chop, pierce, blunt, fire, crush
//   startup / active / recovery          see combat/MoveRunner.js
//   damage, hitstun                      damage dealt, frames the victim is stunned
//   hitstop                              freeze frames on impact (bigger = heavier feel)
//   shake                                screen shake strength in px (0 = none)
//   knockback { x, y }                   push speed; y > 0 launches the victim (with knockdown)
//   knockdown                            true = victim is knocked off their feet
//   breaksGuard                          true = instantly breaks a block
//   guardDamage                          stamina a blocker loses
//   staminaCost                          stamina needed to start the move
//   lunge                                forward speed during startup+active
//   hitbox { x, y, w, h, depth? }        relative to feet, facing right (see combat/Boxes.js)
//   chains  [{ button, next, from, to }] press `button` between frames from..to to go to `next`
//           (from: startup + active + 1 or later. A hero's chain never cuts a swing short of its
//           last active frame whatever it says here: entities/fighterStates.js)
//   cancels [{ from, to, into: [...] }]  actions allowed to interrupt the move during from..to
// ---------------------------------------------------------------------------

// The forward Sparta kick (Right Trigger / O). Breaks any guard or shield, launches the
// victim, and sends them BOWLING into anyone behind them (`bowl`).
import { heroParry } from '../config/guardFeel.js';
export const SPARTA_KICK = {
  cut: 'blunt', fx: 'kick', bowl: true,
  startup: 10, active: 5, recovery: 20,
  damage: 8, hitstun: 30, hitstop: 14, shake: 10,
  knockback: { x: 660, y: 220 }, knockdown: true, breaksGuard: true,
  guardDamage: 80,
  recoil: 70,   // rocks back onto the back leg during the chamber...
  lunge: 420,   // ...then drives the whole body forward behind the heel
  hitbox: { x: 14, y: 26, w: 60, h: 56 },
  cancels: [{ from: 16, to: 32, into: ['dodge', 'block', 'attack'] }],
};

export const CHARACTERS = {
  // =========================================================== WARRIOR
  warrior: {
    id: 'warrior',
    name: 'Rurik',
    className: 'Warrior',
    title: "THE KING'S SON", // (data/oathkeeper.js: his sword, its lore)
    blade: 'Graveoath',
    // a beaten boss's sentence (stage/Sentence.js): the people's king passes it and swings
    // Oathkeeper himself, the brutal downward cleave through the neck
    sentence: { move: 'heavy', fatality: 'decap', cut: 'chop', as: 'Rurik, son of Hakon' },
    description: "The king's son. Graveoath, the blade of his blood, burns in his hand alone. Slow, heavy, unbreakable. His fire is his fury.",
    sprite: 'ulricOath',      // pixel-art sheet (see data/sprites.js); remove to use placeholder shapes
    // HIS BIRTHRIGHT: in the campaign he starts with his old soldier's sword and no fire. At
    // the end of level 1 his dying father gives him Oathkeeper (the
    // campaign flag below: data/stageVillage.js 'elder'); its fire is his from then on.
    // Until then Progress.statsFor lays `before` over him and the branches that need the
    // flag (data/skills.js THE KING'S WRATH) stay shut.
    birthright: { flag: 'oathkeeper', before: { sprite: 'ulric', spell: null, blade: null } },
    body: { w: 46, h: 108 },
    look: { color: 0x8a3b2e, accent: 0xc8c8c8, skin: 0xd8a57c },

    maxHealth: 170, maxStamina: 100, maxMana: 40,
    staminaRegen: 30, staminaRegenDelay: 40, manaRegen: 1.5,
    walkSpeed: 165, depthSpeed: 115,
    // on foot he struts at 0.8 of that (132 px/s), so his painted walk (data/spriteStrips.js,
    // stride 125) can step slow and heavy without his feet outrunning him; sprint and jumps are full speed
    walkPace: 0.8,
    // (higher for platforming: rises ~122 px, a little heavier pull so it stays snappy)
    jumpStrength: 680, gravity: 1900, airControl: 0.14, airJumps: 0,
    sprint: { speed: 1.55 }, // the hero's charge: head down, blade back, cape streaming
    meleeMult: 1.3, magicMult: 0.7,
    blockReduction: 0.85, guardEfficiency: 0.8,
    dodge: { iframes: 11, duration: 18, recovery: 9, speed: 785, cost: 16 },
    ...heroParry('warrior'), // (config/guardFeel.js)
    knockdownFrames: 42, getupFrames: 18, staggerFrames: 48,

    moves: {
      // smear: the swoosh drawn along the blade's path (view/Smear.js).
      //   arc [from, to] in degrees (0 = straight ahead, 90 = straight down, -90 = straight up),
      //   r = radius, cx/cy = pivot relative to his feet, w = thickness
      light1: { // 1st tap: clean cross slash, high-front down and across to the back hip
        cut: 'slash',
        startup: 8, active: 3, recovery: 14,
        damage: 11, hitstun: 22, hitstop: 7, shake: 2,
        knockback: { x: 90, y: 0 }, guardDamage: 10, lunge: 70,
        hitbox: { x: 4, y: 24, w: 80, h: 64 },
        smear: { arc: [-80, 150], r: 72, cx: 6, cy: 70, w: 30 },
        chains: [
          { button: 'attack', next: 'light2', from: 12, to: 25 },
          { button: 'heavy', next: 'heavy', from: 12, to: 25 },
        ],
        cancels: [{ from: 12, to: 25, into: ['dodge', 'block', 'kick'] }],
      },
      light2: { // 2nd tap: the RISING CLEAVE — dragged low behind him, then ripped up through the man and over his head
        cut: 'slash',
        startup: 8, active: 3, recovery: 15,
        damage: 12, hitstun: 22, hitstop: 8, shake: 3,
        knockback: { x: 110, y: 0 }, guardDamage: 10, lunge: 70,
        hitbox: { x: 4, y: 30, w: 84, h: 60 },
        smear: { arc: [155, -40], r: 74, cx: 6, cy: 70, w: 30 },
        chains: [
          { button: 'attack', next: 'light3', from: 12, to: 26 },
          { button: 'heavy', next: 'launcher', from: 12, to: 26 }, // J, J, K: the RISING CLEAVE
        ],
        cancels: [{ from: 12, to: 26, into: ['dodge', 'block', 'kick'] }],
      },
      light3: { // 3rd tap: the OVERHEAD CHOP — lifted over his head, then straight down, north to south, into the floor
        cut: 'chop',
        startup: 12, active: 6, recovery: 22, // (six frames: each of the chop's three painted poses shows)
        damage: 21, hitstun: 26, hitstop: 13, shake: 8,
        knockback: { x: 300, y: 320 }, knockdown: true, guardDamage: 22, lunge: 110,
        hitbox: { x: 6, y: 10, w: 82, h: 84 },
        smear: { arc: [-90, 70], r: 80, cx: 6, cy: 70, w: 36 },
        cancels: [{ from: 20, to: 40, into: ['dodge', 'kick'] }],
      },
      heavy: { // brutal downward cleave
        cut: 'chop', overhead: true,
        startup: 20, active: 6, recovery: 28, // (six frames: each pose of the way down shows)
        damage: 34, hitstun: 30, hitstop: 18, shake: 12,
        knockback: { x: 360, y: 380 }, knockdown: true, breaksGuard: true,
        guardDamage: 40, staminaCost: 12, lunge: 130,
        hitbox: { x: 4, y: 0, w: 92, h: 100 },
        smear: { arc: [-120, 100], r: 88, cx: 10, cy: 70, w: 40, heavy: true },
        fx: 'quake',
        cancels: [
          { from: 1, to: 12, into: ['dodge', 'block'] },   // feint out of the wind-up
          { from: 32, to: 54, into: ['dodge'] },
        ],
      },
      kick: { ...SPARTA_KICK },
      // SPRINT + J: the SHOULDER SMASH. He drops his shoulder and runs straight through
      // them: nothing stops him once he's going (armoured to the end of the run), every man
      // in his path is hit once and thrown ahead of him, bowling over whoever is behind,
      // a raised guard is smashed open, crates and barrels burst. The run spends itself in
      // a skid; a slash, cleave or roll can come out of the skid.
      shoulder: {
        cut: 'blunt', fx: 'shoulder', shoulder: true, bowl: true, pierce: true, superArmor: true,
        startup: 6, active: 16, recovery: 20,
        damage: 16, hitstun: 30, hitstop: 9, shake: 7,
        knockback: { x: 860, y: 380 }, knockdown: true, breaksGuard: true, guardDamage: 80,
        staminaCost: 14, lunge: 480,
        hitbox: { x: 8, y: 26, w: 58, h: 74, depth: 26 },
        cancels: [{ from: 30, to: 42, into: ['attack', 'heavy', 'dodge', 'block'] }],
      },
      // J, J, K — the RISING CLEAVE: an upward rip that throws him straight into the air.
      // Jump out of it and keep him up there (combat/Juggle.js).
      launcher: {
        cut: 'slash', launch: true,
        startup: 9, active: 4, recovery: 19,
        damage: 14, hitstun: 30, hitstop: 11, shake: 5,
        knockback: { x: 24, y: 660 }, knockdown: true, guardDamage: 24, staminaCost: 8, lunge: 60,
        hitbox: { x: 4, y: 8, w: 80, h: 104 },
        smear: { arc: [120, -110], r: 82, cx: 6, cy: 70, w: 36, heavy: true },
        // J, J, K, K (pad X, X, Y, Y): once it has connected, the SUNDER
        chains: [{ button: 'heavy', next: 'sunder', from: 14, to: 32, onHit: true }],
        cancels: [{ from: 14, to: 32, into: ['jump', 'dodge'] }],
      },
      // OUT OF A ROLL (attack pressed in it): he comes up off the floor behind the blade, a
      // short rising slash on the Rising Cleave's poses. It lifts nobody and he can be hit
      // through it; the combo goes on from it. When: config/moveFeel.js rollOut.
      rollSlash: {
        cut: 'slash', poseOf: 'launcher',
        startup: 6, active: 4, recovery: 16,
        damage: 12, hitstun: 24, hitstop: 7, shake: 3,
        knockback: { x: 110, y: 0 }, guardDamage: 12, lunge: 110,
        hitbox: { x: 4, y: 12, w: 80, h: 92 },
        smear: { arc: [120, -80], r: 76, cx: 6, cy: 70, w: 32 },
        chains: [
          { button: 'attack', next: 'light2', from: 11, to: 26 },
          { button: 'heavy', next: 'heavy', from: 11, to: 26 },
        ],
        cancels: [{ from: 11, to: 26, into: ['dodge', 'block', 'kick'] }],
      },
      // the SUNDER: feet planted, he splits the man he launched in half with one overhead
      // cut as he drops (combat/Juggle.js SUNDER; timings there, not startup/active/
      // recovery). A man in the air always dies to it.
      sunder: {
        cut: 'chop', overhead: true, sunder: true, spike: true,
        startup: 0, active: 0, recovery: 0,
        damage: 34, hitstun: 30, hitstop: 14, shake: 12,
        knockback: { x: 60, y: 0 }, knockdown: true, breaksGuard: true, guardDamage: 60, staminaCost: 10,
        hitbox: { x: -4, y: 0, w: 104, h: 230 }, // (from the floor to well over his head: the whole cut)
        smear: { arc: [-110, 95], r: 92, cx: 8, cy: 74, w: 44, heavy: true },
      },
      air: {
        cut: 'chop',
        startup: 6, active: 14, recovery: 0,
        damage: 12, hitstun: 20, hitstop: 7, shake: 2,
        knockback: { x: 140, y: 0 }, guardDamage: 10,
        hitbox: { x: 0, y: 0, w: 64, h: 50 },
        smear: { arc: [-120, 110], r: 76, cx: 8, cy: 60, w: 34, heavy: true, sweep: 5 },
      },
      // HOLD attack: two-handed charge, then release into the impaling power thrust.
      // Numbers are for a FULL charge; a partial charge scales damage/reach down (see
      // fighterStates.js 'charge'/'thrust'). The hitbox grows forward over the active
      // frames like the blade driving out, and `pierce` lets it run through a whole line.
      thrust: {
        cut: 'pierce', impale: true, pierce: true,
        startup: 4, active: 8, recovery: 20,
        damage: 28, hitstun: 32, hitstop: 12, shake: 6,
        knockback: { x: 170, y: 0 }, guardDamage: 40, breaksGuard: true,
        lunge: 240,
        hitbox: { x: 12, y: 42, w: 150, h: 30, depth: 16, grow: 0.35 },
      },
    },
    // Hold-to-charge tuning (warrior only)
    charge: {
      holdFrames: 14,   // attack held this long (~0.23 s, through the tap slash) = charge
      fullFrames: 30,   // frames to full power (0.5 s)
      minLevel: 0.4,    // an early release still thrusts, at this much power
    },

    spell: {
      name: 'Firebolt', cost: 30, startup: 14, recovery: 20,
      cancels: [{ from: 20, to: 34, into: ['dodge'] }],
      projectile: {
        cut: 'fire', look: 'firebolt',
        count: 1, speed: 620, lifetime: 70, y: 52, w: 46, h: 28,
        damage: 24, hitstun: 26, hitstop: 9, shake: 5,
        knockback: { x: 300, y: 300 }, knockdown: true, guardDamage: 35,
        pierce: false, color: 0xff6a1a,
      },
    },
  },

  // =========================================================== MAGE
  // A floating war mage: staff fighting up close, lightning and force at range, a blink
  // instead of a roll, and arcane barriers that cut the battlefield in two. His kit
  // replaces buttons through `states` (fighterStates.js stateFor) and all of its tuning
  // lives in `kit` below — the logic is combat/Mage.js, the barriers combat/Barrier.js,
  // the look view/MageView.js, the magic effects/MageFX.js.
  mage: {
    id: 'mage',
    name: 'Oryn',
    className: 'Mage',
    description: 'War sorcerer who wields the Thundermaul. Floats, blinks, chains lightning through crowds and splits the field with barriers. Frail up close.',
    archetype: 'mage', // (view, sounds and finishers pick his own versions by this)
    // a beaten boss's sentence (stage/Sentence.js): no blade, so the staff's spinning slam,
    // full on the skull
    sentence: { move: 'light3', fatality: 'headPop', cut: 'blunt' },
    body: { w: 40, h: 96 },
    look: { color: 0x1c2550, accent: 0x6a4a2a, skin: 0xd8b494 },
    // the buttons his kit replaces: dodge = BLINK, heavy = CHAIN LIGHTNING,
    // kick = FORCE BLAST, magic = ARCANE BARRIER (tap fire, hold earth)
    // (in the air: heavy = METEOR DROP, the shared 'plunge' state with his kit.plunge;
    // kick = DOWNBURST, magic = FALLING BULWARK; on the run: heavy = COMET. 2026-11-26)
    states: { dodge: 'blink', heavy: 'bolt', kick: 'force', cast: 'ward', charge: 'twirl', airHeavy: 'plunge', airKick: 'downburst', airMagic: 'wardDrop' },

    maxHealth: 100, maxStamina: 90, maxMana: 120,
    // (his mana is meant to come from fighting: a slow trickle on its own, a lot from the
    // staff, so the lightning is the payoff for getting stuck in, not a button to hold back and spam)
    staminaRegen: 30, staminaRegenDelay: 36, manaRegen: 3,
    walkSpeed: 172, depthSpeed: 122,
    // no jump: a levitation rise (a softer pull = slower up and down; about 130 px high, just under the Rogue's).
    // In the air he can blink once (dodge) and bring the staff down (attack).
    jumpStrength: 650, gravity: 1300, airControl: 0.2, airJumps: 0, // (rises ~162 px: just under Vexa)
    sprint: { speed: 1.7 },  // he flies: laid forward along the staff, robes streaming
    meleeMult: 0.85, magicMult: 1.25, // (spell damage below is before this x1.25)
    manaOnMelee: 1.5, // his staff blows refill his mana: 1.5 mana per point of damage dealt
    blockReduction: 0.72, guardEfficiency: 1.15,
    // the blink's timing (the dodge numbers the rest of the game reads): invulnerable for
    // `iframes`, gone for duration, then `recovery`
    dodge: { iframes: 12, duration: 10, recovery: 8, speed: 0, cost: 18 },
    ...heroParry('mage'), // (config/guardFeel.js)
    knockdownFrames: 40, getupFrames: 26, staggerFrames: 50,

    hover: { height: 12, drift: 2.4, driftRate: 0.05 }, // view only: he floats above his feet
    // HOLD X: past `holdFrames` the opening swing flows into the STAFF TWIRL (not a thrust)
    charge: { holdFrames: 14, fullFrames: 30, minLevel: 0.4 },

    moves: {
      // the STORM HAMMER (Nick 2026-12-20): a long staff with an iron war-hammer head round
      // a caged storm crystal. Two-handed, long reach, blunt, and heavier than the old staff:
      // each blow holds a beat longer on contact and shakes a little more.
      // Every hammer blow crackles: a blue-violet arc off the crystal (smear, palette
      // 'arcane'), a shock through the man it lands on, and a STATIC mark (`static`:
      // marks added; combat/Mage.js) that his chain lightning sets off.
      light1: { // HAMMER SWEEP: wound back over the shoulder, whipped round flat into him (2026-12-21: heavier)
        cut: 'blunt', fx: 'staff', static: 1,
        startup: 9, active: 3, recovery: 14,
        damage: 9, hitstun: 22, hitstop: 9, shake: 3,
        knockback: { x: 170, y: 0 }, guardDamage: 11, lunge: 60,
        hitbox: { x: 6, y: 34, w: 84, h: 44 },
        smear: { arc: [-60, 40], r: 84, cx: 0, cy: 70, w: 26, palette: 'arcane' },
        chains: [
          { button: 'attack', next: 'light2', from: 13, to: 26 },
          { button: 'heavy', next: 'heavy', from: 13, to: 26 },
        ],
        cancels: [{ from: 13, to: 26, into: ['dodge', 'block', 'kick', 'magic'] }],
      },
      light2: { // HAMMER UPPERCUT: dragged low behind him, ripped up through him
        cut: 'blunt', fx: 'staff', static: 1,
        startup: 8, active: 3, recovery: 15,
        damage: 10, hitstun: 22, hitstop: 10, shake: 4,
        knockback: { x: 190, y: 0 }, guardDamage: 12, lunge: 60,
        hitbox: { x: 6, y: 26, w: 86, h: 52 },
        smear: { arc: [70, -50], r: 84, cx: 0, cy: 66, w: 26, palette: 'arcane' },
        chains: [
          { button: 'attack', next: 'light3', from: 12, to: 26 },
          { button: 'heavy', next: 'heavy', from: 12, to: 26 },
          { button: 'kick', next: 'updraft', from: 12, to: 26 }, // X, X, RT: the UPDRAFT
        ],
        cancels: [{ from: 12, to: 26, into: ['dodge', 'block', 'kick', 'magic'] }],
      },
      // X, X, RT: the UPDRAFT (his launcher, as Rurik's Rising Cleave). The staff sweeps up
      // from the floor and a column of wind under the man throws him high; jump after him,
      // or Y once it has connected for the SKYFALL BOLT.
      updraft: {
        cut: 'blunt', fx: 'updraft', static: 1, launch: true,
        startup: 8, active: 4, recovery: 18,
        damage: 11, hitstun: 30, hitstop: 9, shake: 4,
        knockback: { x: 20, y: 700 }, knockdown: true, guardDamage: 22, manaCost: 8, lunge: 50,
        hitbox: { x: 4, y: 0, w: 86, h: 112 },
        smear: { arc: [120, -110], r: 84, cx: 4, cy: 70, w: 32, heavy: true, palette: 'arcane' },
        chains: [{ button: 'heavy', next: 'skyfall', from: 13, to: 30, onHit: true }],
        cancels: [{ from: 12, to: 30, into: ['jump', 'dodge'] }],
      },
      // X, X, RT, Y: the SKYFALL BOLT (his Sunder). He points the staff at the man he threw
      // up, and the sky answers: a bolt out of the clouds through him. A man in the air
      // never survives it (he comes apart up there); one already down takes a heavy strike,
      // and anyone close under it is thrown down. The strike itself is combat/Mage.js.
      skyfall: {
        cut: 'shock', fx: 'skyfall', noBlood: true,
        startup: 12, active: 1, recovery: 22,
        damage: 30, hitstun: 40, hitstop: 12, shake: 12,
        knockback: { x: 200, y: 300 }, knockdown: true, breaksGuard: true, guardDamage: 60, manaCost: 14,
        hitbox: { x: 0, y: 0, w: 0, h: 0 },
        cancels: [{ from: 24, to: 35, into: ['dodge'] }],
      },
      // spinning slam that lets out a pressure pulse: it sends men FLYING (bowling over
      // whoever is behind, into walls and onto his spiked wall)
      light3: { // OVERHEAD SLAM: raised, cocked behind his head, brought down into the floor
        cut: 'blunt', fx: 'pulse', static: 2, bowl: true,
        startup: 15, active: 4, recovery: 24,
        damage: 17, hitstun: 26, hitstop: 14, shake: 9,
        knockback: { x: 560, y: 340 }, knockdown: true, guardDamage: 26, lunge: 90,
        hitbox: { x: 0, y: 0, w: 100, h: 70, depth: 30 },
        smear: { arc: [-150, 80], r: 92, cx: 4, cy: 74, w: 34, heavy: true, palette: 'arcane' },
        cancels: [{ from: 21, to: 43, into: ['dodge', 'kick', 'magic'] }],
      },
      // CHAIN LIGHTNING (the 'bolt' state). The frame data of the cast; the bolt itself
      // is `kit.bolt`.
      heavy: {
        cut: 'fire', fx: 'lightning', noBlood: true,
        startup: 13, active: 1, recovery: 22,
        damage: 0, hitstun: 30, hitstop: 8, shake: 4,
        knockback: { x: 160, y: 0 }, guardDamage: 26, staminaCost: 0, manaCost: 20, lunge: 0,
        hitbox: { x: 0, y: 0, w: 0, h: 0 },
        cancels: [{ from: 1, to: 8, into: ['dodge', 'block'] }, { from: 26, to: 36, into: ['dodge'] }],
      },
      // FORCE BLAST (the 'force' state); the blast itself is `kit.force`
      kick: {
        cut: 'crush', fx: 'force', noBlood: true,
        startup: 10, active: 1, recovery: 20,
        damage: 0, hitstun: 30, hitstop: 7, shake: 6,
        knockback: { x: 0, y: 0 }, guardDamage: 60, manaCost: 12, lunge: 0,
        hitbox: { x: 0, y: 0, w: 0, h: 0 },
        cancels: [{ from: 18, to: 31, into: ['dodge', 'attack', 'block'] }],
      },
      air: { // a downward hammer chop out of the levitation
        cut: 'blunt', fx: 'staff', static: 1,
        smear: { arc: [-120, 90], r: 80, cx: 4, cy: 64, w: 28, palette: 'arcane' },
        startup: 4, active: 12, recovery: 0,
        damage: 10, hitstun: 20, hitstop: 7, shake: 2,
        knockback: { x: 130, y: 0 }, guardDamage: 9,
        hitbox: { x: 0, y: -10, w: 70, h: 60 },
      },
      // TAP FORWARD + X: the HAMMER RAM (was the lantern jab). The hammer's iron face driven
      // straight into him: long reach, it caves him in, and it pins him in place.
      jab: {
        cut: 'blunt', fx: 'jab', static: 1,
        startup: 6, active: 3, recovery: 15,
        damage: 12, hitstun: 30, hitstop: 9, shake: 3,
        knockback: { x: 90, y: 0 }, guardDamage: 14, lunge: 150,
        hitbox: { x: 24, y: 52, w: 104, h: 30 },
        chains: [{ button: 'attack', next: 'light2', from: 10, to: 22 }, { button: 'heavy', next: 'heavy', from: 10, to: 22 }],
        cancels: [{ from: 10, to: 22, into: ['dodge', 'block', 'kick', 'magic'] }],
      },
      // HOLD X: the STAFF TWIRL. He spins the staff in front of him: a hit every
      // `every` frames while it's held (arrows off it), then a final crack on release
      // (combat/Mage.js 'twirl'; numbers in kit.twirl).
      twirl: {
        cut: 'blunt', fx: 'twirl', static: 1,
        startup: 0, active: 4, recovery: 0,
        damage: 4, hitstun: 18, hitstop: 3, shake: 1,
        knockback: { x: 70, y: 0 }, guardDamage: 6,
        hitbox: { x: 0, y: 20, w: 86, h: 74, depth: 30 },
      },
      twirlEnd: {
        cut: 'blunt', fx: 'pulse', static: 1, bowl: true,
        startup: 2, active: 4, recovery: 18,
        damage: 12, hitstun: 26, hitstop: 10, shake: 6,
        knockback: { x: 460, y: 260 }, knockdown: true, guardDamage: 20, lunge: 60,
        hitbox: { x: 0, y: 10, w: 96, h: 80, depth: 30 },
        smear: { arc: [-160, 60], r: 90, cx: 2, cy: 72, w: 34, heavy: true, palette: 'arcane' },
        cancels: [{ from: 12, to: 24, into: ['dodge', 'block'] }],
      },
      // SPRINT + X: the POLE-VAULT KICK. He plants the staff ahead, swings up on it and
      // drives both boots into the first man's chest: a gap-closer that bowls a line over.
      shoulder: {
        cut: 'blunt', fx: 'vault', bowl: true, static: 1,
        startup: 9, active: 8, recovery: 22,
        damage: 14, hitstun: 30, hitstop: 11, shake: 7,
        knockback: { x: 700, y: 300 }, knockdown: true, breaksGuard: true, guardDamage: 60,
        staminaCost: 14, lunge: 520,
        hitbox: { x: 12, y: 30, w: 62, h: 56 },
        cancels: [{ from: 22, to: 38, into: ['attack', 'heavy', 'dodge', 'block'] }],
      },
      // SPRINT + Y: the COMET (2026-11-26). He goes to lightning and streaks along the lane
      // straight through the men in his way: each one he passes is shocked, spun and marked
      // with Static, and he re-forms past the last. Untouchable while he's light. The run's
      // numbers are kit.comet; this gates the button (and its mana).
      comet: {
        cut: 'shock', fx: 'comet', noBlood: true, static: 2, maims: 0.25,
        startup: 6, active: 9, recovery: 16,
        damage: 12, hitstun: 30, hitstop: 4, shake: 4,
        knockback: { x: 260, y: 220 }, knockdown: true, breaksGuard: true, guardDamage: 40,
        manaCost: 16,
        hitbox: { x: 0, y: 0, w: 0, h: 0 },
        cancels: [{ from: 16, to: 31, into: ['attack', 'heavy', 'dodge', 'block'] }],
      },
      // Y, Y, then X: THUNDER STAFF. The lightning held in the staff and brought down on
      // the man in front: a huge electrified smash (sets off his Static like a bolt does).
      thunder: {
        cut: 'shock', fx: 'thunderStaff', discharge: true, maims: 0.6, // (can blow an arm off: a runner)
        startup: 8, active: 4, recovery: 22,
        damage: 22, hitstun: 34, hitstop: 14, shake: 10,
        knockback: { x: 480, y: 360 }, knockdown: true, breaksGuard: true, guardDamage: 40, lunge: 110,
        manaCost: 10,
        hitbox: { x: 0, y: 0, w: 104, h: 96, depth: 32 },
        smear: { arc: [-130, 95], r: 96, cx: 6, cy: 74, w: 40, heavy: true, palette: 'storm' },
        cancels: [{ from: 16, to: 34, into: ['dodge', 'block'] }],
      },
    },

    // magic = the barrier (`kit.barrier`); this only gates the button
    spell: { name: 'Arcane Barrier', cost: 50, startup: 0, recovery: 0 },

    kit: {
      // CHAIN LIGHTNING — hold heavy for the overcharge
      bolt: {
        range: 250, depth: 40,       // how far ahead the first strike reaches (380 before: too safe from afar)
        damage: 14, chainDamage: 10, // first target / each jump (x magicMult)
        falloff: 0.85,               // each generation of jumps x this
        radius: 150,                 // how far a jump can reach from the last body
        touch: 14,                   // gap that counts as "touching" (jumps there first)
        close: 60,                   // "extremely close"
        maxJumps: 4, branches: 2,    // total jumps; a body can fork into this many
        jumpFrames: 3,               // frames between one generation of jumps and the next
                                     // (mana: moves.heavy.manaCost)
        hitstun: 30, knockback: 150,
        // THREE-HIT COMBO: press heavy again after each bolt. Per strike 1, 2, 3:
        combo: {
          damage: [1.6, 1.9, 3.0],   // x damage / chainDamage
          hitstop: [10, 12, 18],
          shake: [6, 8, 14],
          knockback: [1.2, 1.4, 2.6],
          knockdown: [false, false, true],
          manaCost: [0, 12, 16],     // the 2nd and 3rd strikes cost this on top of the cast
          startup: 6,                // a follow-up's wind-up (frames)
          window: [4, 22],           // frames after a bolt when the next press counts
        },
        charge: {                    // overcharge: heavy still held when the cast is ready
          maxFrames: 36,             // longest it can be held
          fullFrames: 28,            // held this long = fully charged
          damage: 1.6, jumps: 3, branches: 3, knockdown: true,
          // a man the full overcharge would kill is thrown up (`lift`) and blows apart
          // `delay` frames later, in the air (combat/Storm.js burst)
          burst: { lift: 430, delay: 20 },
        },
      },
      // STATIC — what his staff leaves on a man and his lightning sets off (combat/Mage.js).
      // An UNMARKED man only gets a short zap that barely chains; a marked one takes the
      // full strike (more per mark) and the bolt forks on from him at full strength.
      static: {
        max: 3, life: 360,           // marks held / frames they last after the last one
        perMark: 0.3,                // x damage per mark on the man struck (on top of x1)
        unmarked: { damage: 0.45, jumps: 1, branches: 1 }, // a bolt into a man with no marks
      },
      // STAFF TWIRL (hold X): a hit every `every` frames, up to `maxFrames`; arrows glance off
      twirl: { every: 8, maxFrames: 90, minFrames: 16, speed: 0.35 },
      // FORCE BLAST — the cone of invisible force
      force: {
        // (Nick 2026-12-20 "basic needs to be stronger ... delay shortened": was 7 dmg, 190
        // reach, 70deg, 640/260 throw, 260 brute shove, 90 cooldown)
        damage: 12, radius: 225, angle: 80,  // degrees, full cone width (damage x magicMult)
        knockback: 840, lift: 310,           // launch speed of a normal man
        heavyHealth: 160,                    // max health from which a man only staggers
        staggerFrames: 40, heavyKnockback: 400,
        cooldown: 45,                        // frames before it can be used again (mana: moves.kick.manaCost)
        // hold kick to build it: released (or full) it's this much stronger at full charge
        charge: { maxFrames: 40, fullFrames: 34, damage: 2.0, knockback: 1.45, radius: 1.25, floorsBrutes: true },
      },
      // BLINK — teleport in place of the roll
      blink: {
        distance: 273,   // px in the input direction (the roll covered ~230; +30% on the first 210)
        vanishAt: 3,     // frame the body is gone (the sparks have taken it)
        arriveAt: 5,     // frame he re-forms at the far end
        actFrom: 9,      // frame attacks may cut in
        cooldown: 0,     // optional extra lockout (frames) after a blink
      },
      // METEOR DROP (heavy in the air; skill-free, his air heavy as Rurik's Leap Smash is
      // his): a beat hung at the top with the staff raised, then he drives down like a
      // falling star; where he lands the floor bursts, everyone close is thrown down and
      // marked with Static (combat/Skills.js 'plunge'). Cools down so it can't be pogoed.
      plunge: { speed: 1250, radius: 120, depth: 48, damage: 22, launch: 300, bounce: 0, minHeight: 30, hang: 9, cooldown: 120, static: 1, meteor: true },
      // DOWNBURST (kick in the air, 2026-11-26): he turns the Force Blast down under him. The
      // men below and just ahead are slammed into the floor (a man in the air is spiked down
      // and bounces), the dust blows out flat, and the blast kicks HIM back up into a short
      // hang (one per time in the air). `reach` ahead / `behind` back from his feet,
      // `depth` across the lane; `below`: how far under him it reaches.
      downburst: { manaCost: 8, cooldown: 50, startup: 6, recovery: 14, reach: 150, behind: 50, depth: 46, below: 260, damage: 10, push: 180, rebound: 380, static: 1 },
      // FALLING BULWARK (magic in the air, 2026-11-26): the Earthen Bulwark dropped out of
      // the sky instead of raised from the floor. It lands `distance` ahead of him: every man
      // under it is crushed flat (`damage`, Static) and thrown to the nearer side, then it
      // stands as an ordinary wall (same mana and cooldown as the barrier).
      wardDrop: { distance: 120, castAt: 8, recovery: 12, damage: 24, lift: 240, push: 220, reach: 22, static: 2 },
      // the COMET (sprint + heavy, 2026-11-26; moves.comet is the blow): `distance` px along
      // the lane in `frames` frames, hitting every man within `width` of his line (`height`:
      // a man up in the air higher than this is flown under)
      comet: { distance: 360, frames: 9, width: 34, height: 100, cooldown: 70 },
      // STONE SPIKES (skill tree, THE CATACLYSM; D-pad down / H): the staff into the floor
      // and a line of stone spikes bursts out along it, one after another, throwing each man
      // it reaches up into the air (combat/Storm.js 'spikes')
      spikes: { cost: 30, cooldown: 180, startup: 12, recovery: 20, count: 7, step: 46, first: 50, every: 3, depth: 34, damage: 18, lift: 560, knockback: 120 },
      // THE TEMPEST (skill tree, THE CATACLYSM's last; D-pad down with the mana): he rises,
      // the sky goes black, and lightning falls on every one of his enemies in reach, in waves
      tempest: { cost: 70, cooldown: 900, startup: 24, recovery: 40, range: 760, waves: 3, waveGap: 26, step: 4, damage: 26, radius: 64 },
      // ARCANE BARRIER — the EARTHEN BULWARK (combat/Barrier.js)
      barrier: {
        kind: 'earth',
        maxWalls: 1,     // walls of his standing at once (Second Wall: 2)
        castAt: 12,      // frames from the press until it erupts
        recovery: 16,
        cooldown: 540,   // frames (9 s) before another barrier
        distance: 150,   // px ahead of him
        edgeMargin: 70,  // never closer than this to the stage's ends
        clearance: 30,   // a man on the line is pushed this far to the nearer side
        standoff: 12,    // everyone is held this far off the wall's face (no sinking into it)
        collapse: 30,    // frames the wall takes to come down (no collision while it does)
        earth: {
          duration: 600, thickness: 46, hp: 300, // hp: every enemy can batter it down (0 = timed only)
          spikes: { speed: 300, graze: 150, grazeDamage: 10, bossDamage: 30, slide: 6, maxSlide: 46, style: 120 },
        },
        // THE SPIKED WALL (Nick, 2026-11-04): stone spikes on both faces. A man who slams
        // into a face at `speed` px/s or more (thrown, kicked, blasted, bowled) is IMPALED:
        // he dies pinned to it and hangs there, sliding down `slide` px a second, until the
        // wall comes down. Slower than that but over `graze`: he's torn by the spikes
        // (`grazeDamage`) and bounces off. A boss is never pinned: `bossDamage` and off.
      },
      // FINISHERS on runners (combat/Mage.js MAGE_FINISHERS)
      finisher: { reach: 230, depth: 40 },
    },
  },

  // =========================================================== ROGUE
  // The fastest hero: four-hit dagger combo, Viper Strike lunge, the best dodge (with a
  // perfect-dodge SHADOW WINDOW), EXPOSED (her precision hits open an enemy up to the
  // whole team), WIDOW MINES, ALLY VAULT off a teammate, and from the air the SHURIKEN
  // FAN / DEATH FROM ABOVE and the FALLING VIPER dive. Her second set (2026-11-04, one for
  // each of Rurik's slots): SHADOW RUSH (sprint + attack), BACKSTAB (hold attack), THOUSAND
  // CUTS (heavy after the 4th hit launches), FADE (jump + away out of an attack), and from
  // her skill tree SMOKE BOMB and NIGHT FALLS (D-pad down). Logic: combat/Rogue.js,
  // combat/RogueMoves.js and combat/Mine.js; tuning: `kit` below.
  rogue: {
    id: 'rogue',
    name: 'Vexa',
    className: 'Rogue',
    description: 'The fastest killer alive. Bloodtether, her twin blades on chains, hooks a man from afar. She drags him in, or flies to him. Light armour.',
    archetype: 'rogue',
    // a beaten boss's sentence (stage/Sentence.js): the spinning double-blade cross, both
    // daggers through the neck at once
    sentence: { move: 'light3', fatality: 'decap', cut: 'slash' },
    body: { w: 36, h: 92 }, // (her hurtbox matches the picture: petite, under a grunt's 96)
    look: { color: 0x4a2a5e, accent: 0xb0b8c0, skin: 0xd2a07a },
    // the buttons her kit replaces (fighterStates.js stateFor):
    //   heavy = VIPER STRIKE (a man out of its reach: BLOODTETHER hook), kick = crescent kick / knife throw at range / sweep (down),
    //   magic = WIDOW MINE (dropped on the move), in the air: kick = SHURIKEN FAN,
    //   heavy = FALLING VIPER; jump at a teammate = ALLY VAULT
    states: { heavy: 'viper', kick: 'rkick', cast: 'mine', airKick: 'fan', airHeavy: 'dive' },

    maxHealth: 105, maxStamina: 110, maxMana: 60,
    staminaRegen: 42, staminaRegenDelay: 26, manaRegen: 2.5,
    walkSpeed: 235, depthSpeed: 165,
    jumpStrength: 800, gravity: 1900, airControl: 0.34, airJumps: 1, // (rises ~168 px: the highest)
    sprint: { speed: 1.6 },  // low and flat out, arms swept back, daggers trailing // the highest jump of the three
    meleeMult: 0.9, magicMult: 1.0,
    blockReduction: 0.62, guardEfficiency: 1.4, // a light guard: heavy blows break it fast
    // the best dodge in the game: long, quick, invulnerable for most of it
    dodge: { iframes: 17, duration: 20, recovery: 4, speed: 980, cost: 10 },
    ...heroParry('rogue'), // (config/guardFeel.js)
    knockdownFrames: 26, getupFrames: 12, staggerFrames: 42, // springs straight back up

    moves: {
      light1: { // fast diagonal slash, lead dagger
        cut: 'slash', fx: 'dagger',
        startup: 3, active: 2, recovery: 9,
        damage: 6, hitstun: 18, hitstop: 3, shake: 0,
        knockback: { x: 50, y: 0 }, guardDamage: 6, lunge: 80,
        hitbox: { x: 8, y: 36, w: 56, h: 40 },
        chains: [{ button: 'attack', next: 'light2', from: 6, to: 14 }, { button: 'heavy', next: 'heavy', from: 6, to: 14 }],
        cancels: [{ from: 5, to: 14, into: ['dodge', 'block', 'kick', 'jump', 'magic'] }],
      },
      light2: { // reverse slash, rear dagger
        cut: 'slash', fx: 'dagger',
        startup: 3, active: 2, recovery: 9,
        damage: 6, hitstun: 18, hitstop: 3, shake: 0,
        knockback: { x: 60, y: 0 }, guardDamage: 6, lunge: 80,
        hitbox: { x: 8, y: 30, w: 58, h: 44 },
        chains: [{ button: 'attack', next: 'light3', from: 6, to: 14 }, { button: 'heavy', next: 'heavy', from: 6, to: 14 }],
        cancels: [{ from: 5, to: 14, into: ['dodge', 'block', 'kick', 'jump', 'magic'] }],
      },
      light3: { // spinning double-blade cross, stepping through
        cut: 'slash', fx: 'dagger',
        startup: 4, active: 3, recovery: 10,
        damage: 8, hitstun: 20, hitstop: 4, shake: 1,
        knockback: { x: 80, y: 0 }, guardDamage: 8, lunge: 150,
        hitbox: { x: 0, y: 28, w: 66, h: 50 },
        chains: [{ button: 'attack', next: 'light4', from: 8, to: 17 }, { button: 'heavy', next: 'heavy', from: 8, to: 17 }],
        cancels: [{ from: 6, to: 17, into: ['dodge', 'block', 'kick', 'jump', 'magic'] }],
      },
      light4: { // drop low, rotate, explode upward: rising double-dagger strike
        cut: 'slash', fx: 'dagger', expose: true,
        startup: 7, active: 3, recovery: 16,
        damage: 14, hitstun: 26, hitstop: 8, shake: 4,
        knockback: { x: 120, y: 470 }, knockdown: true, guardDamage: 18, lunge: 120, // (a true launcher: jump after him, or heavy for THOUSAND CUTS)
        hitbox: { x: 4, y: 20, w: 64, h: 74 },
        chains: [{ button: 'heavy', next: 'cuts', onHit: true, from: 11, to: 26 }],
        cancels: [{ from: 11, to: 26, into: ['dodge', 'jump', 'magic'] }],
      },
      // OUT OF A ROLL (attack pressed in it): up out of the tuck, both daggers rising, on the
      // fourth cut's poses. No launch; the combo goes on from it (config/moveFeel.js rollOut).
      rollSlash: {
        cut: 'slash', fx: 'dagger', poseOf: 'light4',
        startup: 4, active: 3, recovery: 10,
        damage: 8, hitstun: 20, hitstop: 4, shake: 1,
        knockback: { x: 70, y: 0 }, guardDamage: 8, lunge: 140,
        hitbox: { x: 4, y: 20, w: 62, h: 66 },
        chains: [{ button: 'attack', next: 'light2', from: 8, to: 17 }, { button: 'heavy', next: 'heavy', from: 8, to: 17 }],
        cancels: [{ from: 8, to: 17, into: ['dodge', 'block', 'kick', 'jump', 'magic'] }],
      },
      // THOUSAND CUTS (attack x4, then heavy once the 4th has launched him; the 'cuts'
      // state, combat/Rogue.js): she springs up after him, a flurry of slashes keeps him in
      // the air, and a heel spikes him into the dirt. Each slash is `cuts`, the heel `cutsSpike`.
      cuts: {
        cut: 'slash', fx: 'dagger',
        startup: 0, active: 2, recovery: 0,
        damage: 4, hitstun: 30, hitstop: 2, shake: 0,
        knockback: { x: 10, y: 150 }, guardDamage: 6, staminaCost: 14,
        hitbox: { x: -24, y: -30, w: 84, h: 110 },
      },
      cutsSpike: {
        cut: 'blunt', fx: 'rkick', spike: true, markCash: true,
        startup: 0, active: 3, recovery: 0,
        damage: 14, hitstun: 30, hitstop: 8, shake: 5,
        knockback: { x: 40, y: 0 }, guardDamage: 20,
        hitbox: { x: -24, y: -40, w: 84, h: 120 },
      },
      // SHADOW RUSH (sprint + attack; the 'rush' state): she blurs low through the whole
      // line, cuts every man once in passing, and skids to a stop behind them, turned back
      // to face them. Untouchable while she's moving.
      rush: {
        cut: 'slash', fx: 'viper', pierce: true,
        startup: 3, active: 14, recovery: 14,
        damage: 12, hitstun: 30, hitstop: 4, shake: 2,
        knockback: { x: 60, y: 0 }, guardDamage: 20, breaksGuard: true, staminaCost: 16,
        lunge: 1300,                     // px/s through the active frames (~300 px)
        hitbox: { x: -10, y: 20, w: 64, h: 60 },
        cancels: [{ from: 22, to: 31, into: ['dodge', 'jump', 'attack', 'heavy', 'kick'] }],
      },
      // BACKSTAB (HOLD attack; the 'backstab' state): a puff of smoke, gone, and she's
      // behind the nearest man with a dagger in his kidneys. Can't be blocked; it exposes him,
      // and it cashes in a mark she left on him herself (a super critical).
      backstab: {
        cut: 'pierce', fx: 'dagger', expose: true, markCash: true, unblockable: true,
        startup: 3, active: 3, recovery: 16,
        damage: 26, hitstun: 40, hitstop: 9, shake: 4,
        knockback: { x: 160, y: 0 }, guardDamage: 40,
        hitbox: { x: 0, y: 26, w: 60, h: 54 },
        cancels: [{ from: 10, to: 22, into: ['dodge', 'jump', 'attack', 'heavy', 'kick'] }],
      },
      // VIPER STRIKE (the 'viper' state): crouch, burst through, strike in passing
      heavy: {
        cut: 'slash', fx: 'viper', expose: true, pierce: true,
        startup: 5, active: 9, recovery: 12,
        damage: 18, hitstun: 30, hitstop: 6, shake: 3,
        knockback: { x: 120, y: 0 }, guardDamage: 26, breaksGuard: true, staminaCost: 14,
        lunge: 1150,                     // px/s through the active frames (~170 px)
        hitbox: { x: -10, y: 26, w: 70, h: 52 },
        cancels: [{ from: 1, to: 4, into: ['dodge'] }, { from: 18, to: 26, into: ['dodge', 'jump', 'attack'] }],
      },
      // crescent heel kick: fast, interrupts, moderate push (the 'rkick' state picks it)
      kick: {
        cut: 'blunt', fx: 'rkick',
        startup: 5, active: 4, recovery: 12,
        damage: 6, hitstun: 26, hitstop: 5, shake: 2,
        knockback: { x: 260, y: 0 }, guardDamage: 30, lunge: 90,
        hitbox: { x: 6, y: 50, w: 64, h: 40 },
        // land it and press kick again: the SPINNING ROUNDHOUSE to the head (Nick, 24 Nov 2026)
        chains: [{ button: 'kick', next: 'roundhouse', onHit: true, from: 10, to: 19 }],
        cancels: [{ from: 9, to: 21, into: ['dodge', 'attack', 'jump', 'magic'] }],
      },
      // SPINNING ROUNDHOUSE (kick, then kick again once the first has landed; the
      // 'roundhouse' state): she turns her back, spins, and her heel takes him in the head.
      // Lunges in after the man the crescent kick pushed back, and knocks him flat.
      roundhouse: {
        cut: 'blunt', fx: 'rkick',
        startup: 7, active: 4, recovery: 15,
        damage: 12, hitstun: 30, hitstop: 9, shake: 4,
        knockback: { x: 320, y: 180 }, knockdown: true, guardDamage: 34, lunge: 170,
        hitbox: { x: 0, y: 52, w: 84, h: 62 },
        cancels: [{ from: 13, to: 26, into: ['dodge', 'attack', 'jump', 'magic'] }],
      },
      sweep: { // down + kick: a low spinning sweep that takes the legs
        cut: 'blunt', fx: 'rkick',
        startup: 6, active: 4, recovery: 14,
        damage: 5, hitstun: 24, hitstop: 5, shake: 2,
        knockback: { x: 90, y: 200 }, knockdown: true, guardDamage: 20, lunge: 60,
        hitbox: { x: 0, y: 0, w: 70, h: 26 },
        cancels: [{ from: 10, to: 24, into: ['dodge', 'attack', 'jump'] }],
      },
      air: {
        cut: 'slash', fx: 'dagger',
        startup: 3, active: 12, recovery: 0,
        damage: 7, hitstun: 18, hitstop: 3, shake: 0,
        knockback: { x: 110, y: 0 }, guardDamage: 6,
        hitbox: { x: 0, y: 0, w: 56, h: 48 },
      },
      // FALLING VIPER (the 'dive' state): the hitbox rides the dive
      dive: {
        cut: 'pierce', fx: 'dive', expose: true,
        startup: 0, active: 60, recovery: 0,
        damage: 22, hitstun: 34, hitstop: 8, shake: 5,
        knockback: { x: 60, y: 0 }, guardDamage: 30, breaksGuard: true,
        hitbox: { x: -6, y: -30, w: 60, h: 90, depth: 28 },
      },
    },

    // magic gates the Widow Mine (the mine's own limits are kit.mine)
    spell: { name: 'Widow Mine', cost: 20, startup: 0, recovery: 0 }, // mana per mine (dropped, planted or out of a roll)
    // HOLD attack: keep the button down through the first slash and she goes into the
    // BACKSTAB instead of the next cut (fighterStates.js makeAttackState)
    charge: { holdFrames: 12, state: 'backstab' },

    kit: {
      // EXPOSED: her precision hits open a weakness the whole team can exploit
      expose: {
        duration: 345,      // frames (5.75 s)
        bonus: 0.25,        // +25% damage from her own hits while marked
        // MARK OF DEATH: another player's hit on a marked man is a SUPER CRITICAL —
        // this many times the damage, the heaviest gore, and it spends the mark
        crit: 2.3, critConsumes: true,
        refresh: true,      // a new trigger restarts the timer (it never stacks)
        cooldown: 0,        // frames before the same enemy can be exposed again after it ends
        minHealth: 0,       // only enemies with at least this much max health (0 = any)
        bosses: true,       // bosses can be exposed
      },
      // SHADOW WINDOW: a dodge that slips a blow in its first frames
      shadow: { window: 9, counter: 45 }, // perfect-dodge frames; frames after the dodge to answer it (Exposed on the hit)
      // VIPER STRIKE through a crowd
      viper: { maxTargets: 3 },
      // SHURIKEN (the kick button with nobody in kicking distance): thrown as fast as the
      // button is pressed; an enemy within kickReach gets the crescent kick instead
      knife: {
        kickReach: 90,      // an enemy this close ahead gets kicked instead
        range: 520, cooldown: 0,
        startup: 3, recovery: 6, again: 4, // (again: frames after the throw before the next press takes)
        projectile: {
          cut: 'pierce', look: 'shuriken', fx: 'shuriken',
          count: 1, speed: 940, lifetime: 40, y: 58, w: 14, h: 14,
          damage: 9, hitstun: 18, hitstop: 3, shake: 0, // (was 4: Nick, 2026-11-14, "does no damage")
          knockback: { x: 60, y: 0 }, guardDamage: 6, pierce: false, color: 0xd8dde4,
        },
      },
      // BLOODTETHER (Nick, 2026-12-23): her daggers on chains (combat/Bloodtether.js).
      // HEAVY with nobody in VIPER STRIKE's reach but a man further off throws one.
      tether: {
        minRange: 200, range: 460, depth: 60, // who can be hooked (px ahead / either side in depth)
        cost: 14, cooldown: 70,              // stamina; frames before the next hook
        startup: 6, speed: 1700,             // wind-up frames; the blade's flight (px/s)
        retract: 8,                          // frames to wind the chain back in
        choose: 14,                          // frames hooked in which attack/heavy/jump picks the pull
        heavyHealth: 160,                    // this much health and he's too heavy to yank
        yankFrames: 11, yankStop: 46, yankLift: 26,  // GET OVER HERE
        reelFrames: 10, reelStop: 44, reelLift: 30,  // REEL IN
        flipFrames: 24, flipPast: 62, flipOver: 40,  // FLIP OVER: lands this far past him, this high over his head
        cancelAfter: 6, recovery: 16,        // after the stab: when she can act, when she's done
        hook: {   // the blade sinking in
          cut: 'pierce', fx: 'dagger',
          damage: 5, hitstun: 30, hitstop: 2, shake: 1,
          knockback: { x: 0, y: 0 }, guardDamage: 10,
        },
        stab: {   // the other blade, on arrival (yank or reel)
          cut: 'pierce', fx: 'dagger',
          damage: 16, hitstun: 28, hitstop: 4, shake: 3,
          knockback: { x: 90, y: 0 }, guardDamage: 18,
        },
        flipCut: { // the cut from the air over his head
          cut: 'slash', fx: 'dagger',
          damage: 14, hitstun: 34, hitstop: 3, shake: 2,
          knockback: { x: 0, y: 0 }, guardDamage: 18,
        },
      },
      // WIDOW MINE
      mine: {
        maxActive: 2,       // a third one replaces the oldest
        cooldown: 75,       // frames between drops
        arm: 26,            // frames until it's live
        life: 900,          // frames it waits (15 s) before it fizzles
        trigger: 44,        // enemy this close (px) sets it off...
        cue: 8,             // ...after this many frames of warning
        inner: 45, outer: 135, // full damage inside `inner`, falling to `falloff` at `outer`
        damage: 40, falloff: 0.3,
        launch: 640, lift: 380,
        heavyHealth: 160, heavyLaunch: 0.4, // brutes are thrown this much as far
        boss: 0.5,          // bosses take this share of damage and barely move
        hitCooldown: 30,    // frames before another blast can hurt the same man (no stacking)
        bits: 0.5,          // a close kill blows him to bits this often; otherwise his legs come off
        // STUCK: pressed mid-roll while rolling through a man, it's planted on him
        stickReach: 46,     // how near (px) he must be to her as she rolls
        stickFuse: 62,      // frames until it goes off on him
        dread: 44,          // for the last of them he stands frozen, realising
        stuckKill: 0.85,    // an ordinary soldier is blown to bits this often...
        stuckMult: 1.7,     // ...the rest, brutes and bosses take this much of a mine's damage
      },
      // ALLY VAULT
      vault: {
        range: 80, depth: 30,  // how close the teammate must be
        approach: 0.4,         // she must be moving toward them at least this fast (share of run speed)
        plant: 6,              // frames on the shoulder
        launch: 1010,          // upward speed (a normal jump is jumpStrength)
        forward: 260,          // carried on over the ally
        cooldown: 50,          // frames before the same teammate can be vaulted again
        apex: 14,              // frames either side of the top of a vault that count as "the apex"
      },
      // SHURIKEN FAN / DEATH FROM ABOVE
      fan: {
        count: 5, dfaCount: 10, spread: 70, dfaSpread: 150,
        range: 300, startup: 4, recovery: 10, hang: 0.35, cooldown: 30, stamina: 20,
        projectile: {
          cut: 'pierce', look: 'shuriken', fx: 'shuriken',
          count: 1, speed: 760, lifetime: 50, y: 0, w: 14, h: 14,
          damage: 6, hitstun: 20, hitstop: 2, shake: 0,
          knockback: { x: 50, y: 0 }, guardDamage: 6, pierce: false, color: 0xcfd8e0,
        },
      },
      // FALLING VIPER
      dive: { minHeight: 22, range: 260, depth: 70, speed: 820, land: 14, stagger: 60, staggerFrames: 18 },
      finisher: { reach: 160, depth: 34 },
      // BACKSTAB: how far she can reach a man, frames she's gone in the smoke, how far
      // behind him she comes out; with nobody in reach she steps `step` px ahead out of it
      backstab: { range: 300, depth: 90, vanish: 8, behind: 36, step: 120, cooldown: 30 },
      // THOUSAND CUTS: frames to reach him, slashes, frames between them, landing frames
      cuts: { rise: 7, hits: 6, every: 4, drop: 900, land: 14, offset: 30 },
      // FADE: JUMP while holding AWAY out of any of her attacks: a low back-flip out of
      // reach, untouchable for `iframes`, and an attack can come out of it as she lands
      fade: { speed: 640, hop: 330, iframes: 12, cost: 8, from: 6 },
      // SMOKE BOMB and NIGHT FALLS (skill tree, THE NIGHTBLADE; D-pad down / H)
      smoke: { cost: 25, cooldown: 240, radius: 130, daze: 60, veil: 90 },
      nightfall: { cost: 60, targets: 6, range: 520, depth: 160, every: 11, behind: 30, damage: 60, boss: 0.5, cooldown: 600 },
    },
  },
};
