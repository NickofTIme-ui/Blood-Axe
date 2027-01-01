import { installProfiles } from '../ai/aiProfiles.js';
import {installAscentEnemies} from './ascentEnemies.js';
import {installGatesEnemies} from './gatesEnemies.js';
import { installBowman } from './bowmanEnemy.js';
import { installIronbound } from './ironboundEnemy.js';
// enemies.js â€” Enemy stats, moves and AI tuning. Same stat format as characters.js
// (see the guide at the top of that file), plus:
//
//   art              which pixel-art rig draws it (view/enemyArt.js)
//   title            flavour line shown under the name when it spawns
//
// EXTRA MOVE FIELDS (enemies only)
//   anim             pose set used by view/EnemyView.js: slash, backslash, chop, stab, stabB,
//                    thrust, uppercut, swingChain, slamChain, spin, hook, bash, charge
//   superArmor       true = hits don't interrupt this move during startup/active
//   needs            'armB' / 'armF' â€” move is unusable once that arm has been cut off
//   chain            true = the weapon is on a chain; the view flings it out to the hitbox
//   fx               'quake' = dust + shake when the move's active frames begin
//   special1         an extra move the AI can press (players have no button for it)
//   special2         a second one
//   unblockable      true = no parry or guard stops it; it always lands as a clean hit
//   cooldown         frames before the same move can be used again
//   shockwave        { speed, range, width, clear, damage, launch, lift }: on the first
//                    active frame the floor splits and a wave rolls out both ways
//                    (combat/Quake.js); feet above `clear` px let it pass under
//
// AI GUIDE
//   attackRange     distance (px) at which it starts swinging
//   minRange        backs off if closer than this
//   alignZ          how closely it lines up in depth before attacking
//   waitRange       distance it hangs back at when others are already crowding you
//   maxCrowd        how many enemies may crowd the player before others wait
//   threatRange     distance at which it notices your attacks (to maybe block)
//   attackCooldown  [min, max] frames between attack decisions
//   heavyChance / comboChance / blockChance   0..1 probabilities
//   comboLength     extra chained hits when it decides to combo (1 = 2-hit, 2 = 3-hit)
//   blockHold       [min, max] frames it keeps blocking
//   specials        [{ press, min, max, chance }] rolled every `specialEvery` frames when
//                   the player is between min..max px away (e.g. hook from range, charge)
//
// VARIETY (no two men in a wave the same; entities/Enemy.js vary())
//   variety          { speed, size, toughness, dyes }, rolled once per man as he spawns:
//     speed          [min, max] times his walk (and depth) speed
//     size           [min, max] times his drawn height (looks only, like a boss's size)
//     toughness      how much of his size goes into his health: 1 = a man 10% taller has
//                    10% more, 0 = all the same
//     dyes           colours his clothes can be dyed (view/dye.js), null = as painted

// WINDUP_EXTRA (Nick, 2026-11-03: "the hits come too fast", more time to block): every
// enemy wind-up below is lengthened by this many frames when the file loads (150 ms), and
// its combo windows move with it, so the numbers written here keep their rhythm (a cut
// "held back a beat" is still held back) and the pass at the end of this file does the rest.
export const WINDUP_EXTRA = 9;

// TELEGRAPH (Nick, 2026-10-26: "every attack has a brief second you can roll or block"):
// the shortest wind-up (startup frames, 60 a second) any enemy swing may have, so the
// pose, and the small tell or the red danger glint (view/dangerCue.js), give you time to
// answer. A swing he opens with: 30 (500 ms). A combo's next cut, already coming at you:
// 27 (450 ms). One that breaks a guard or can't be blocked: 39 (650 ms). (Raised by
// WINDUP_EXTRA on 2026-11-03 from 21 / 18 / 30.) A combo's next
// cut comes only after the last one has struck (its chain opens after the active frames),
// never cut in over a wind-up. Enforced by tests/enemy-telegraph-test.js.
export const TELEGRAPH = { open: 30, follow: 27, heavy: 39 };

// Shared physics for all humanoid enemies.
const BASE = {
  maxMana: 0, manaRegen: 0,
  staminaRegen: 20, staminaRegenDelay: 50,
  jumpStrength: 560, gravity: 1700, airControl: 0.08, airJumps: 0, // (hops ~92 px: up ledges after you)
  magicMult: 1.0,
  dodge: { iframes: 8, duration: 18, recovery: 10, speed: 480, cost: 30 },
  parryWindow: 4, parryWhiffRecovery: 16,
  spell: null,
};

export const ENEMIES = {
  // =========================================================== GRUNT (fodder)
  grunt: {
    ...BASE,
    id: 'grunt',
    name: 'Ashen Grunt',
    title: 'Rusted sword, empty eyes',
    art: 'grunt',
    body: { w: 44, h: 96 },
    look: { color: 0x5b6b2f, accent: 0x777777, skin: 0x9aa37a },

    variety: {
      speed: [0.78, 1.25], size: [1.0, 1.16], toughness: 1.5,
      dyes: [null, null, 'crimson', 'frost', 'violet', 'ash', 'rust', 'moss'],
    },

    maxHealth: 70, maxStamina: 60,
    walkSpeed: 115, depthSpeed: 85,
    meleeMult: 1.0,
    blockReduction: 0.8, guardEfficiency: 1.0,
    knockdownFrames: 50, getupFrames: 20, staggerFrames: 50,

    moves: {
      light1: {
        anim: 'slash', cut: 'slash',
        startup: 21, active: 3, recovery: 16,
        damage: 8, hitstun: 20, hitstop: 4, shake: 1,
        knockback: { x: 80, y: 0 }, guardDamage: 12, lunge: 40,
        hitbox: { x: 8, y: 40, w: 56, h: 34 },
        chains: [{ button: 'attack', next: 'light2', from: 25, to: 40 }],
      },
      light2: {
        anim: 'backslash', cut: 'slash',
        startup: 18, active: 3, recovery: 20,
        damage: 9, hitstun: 22, hitstop: 5, shake: 2,
        knockback: { x: 180, y: 220 }, knockdown: true, guardDamage: 14, lunge: 60,
        hitbox: { x: 8, y: 30, w: 58, h: 40 },
      },
      heavy: {
        anim: 'chop', cut: 'chop',
        startup: 30, active: 4, recovery: 26,       // long, readable wind-up
        damage: 18, hitstun: 28, hitstop: 9, shake: 5,
        knockback: { x: 280, y: 300 }, knockdown: true, breaksGuard: true,
        guardDamage: 30, staminaCost: 0, lunge: 90,
        hitbox: { x: 4, y: 20, w: 76, h: 60 },
      },
    },

    ai: {
      attackRange: 66, minRange: 34, alignZ: 10,
      waitRange: 190, maxCrowd: 2,
      threatRange: 120,
      attackCooldown: [45, 100],
      heavyChance: 0.2, comboChance: 0.45,
      blockChance: 0.3, blockHold: [24, 45],
    },
  },

  // =========================================================== THRALL (horde fodder)
  // The press-ganged: a grunt's kit and none of his nerve. They come in HORDES of ten
  // (stage/Stage.js announces a wave that big) to be cut down by the armful: little health,
  // rarely block, wait their turn round you. Wear the grunt's painted strips (`strips`).
  thrall: {
    ...BASE,
    id: 'thrall',
    strips: 'grunt',
    name: 'Ashen Thrall',
    title: 'Chained to the Legion',
    art: 'grunt',
    body: { w: 44, h: 96 },
    look: { color: 0x4a5428, accent: 0x666666, skin: 0x8a937a },
    variety: {
      speed: [0.78, 1.25], size: [1.0, 1.16], toughness: 1,
      dyes: [null, null, 'crimson', 'frost', 'violet', 'ash', 'rust', 'moss'],
    },

    maxHealth: 30, maxStamina: 40,
    walkSpeed: 128, depthSpeed: 92,
    meleeMult: 0.8,
    blockReduction: 0.6, guardEfficiency: 1.4,
    knockdownFrames: 40, getupFrames: 18, staggerFrames: 50,
    moves: {}, // (the grunt's: filled in below)
    ai: {
      attackRange: 66, minRange: 34, alignZ: 10,
      waitRange: 170, maxCrowd: 3,
      threatRange: 110,
      attackCooldown: [60, 130],
      heavyChance: 0.08, comboChance: 0.3,
      blockChance: 0.05, blockHold: [16, 30],
    },
  },

  // =========================================================== WAR HOUND (Gallows Wood)
  // The Houndmaster's pack: a huge black mastiff in spiked plates. Low, fast, never blocks;
  // a snapping bite and a leaping pounce that floors you. Few hits put one down. No painted
  // strips yet (assets/enemies/strips/hound_*.png, docs/campaign/art-levels-1-2.md):
  // drawn in code by view/HoundView.js. Not rigged, so it doesn't come apart.
  hound: {
    ...BASE,
    id: 'hound',
    name: 'War Hound',
    title: 'Fed on the fallen',
    view: 'hound',
    hunts: true, // (it hunts like a dog: entities/HoundHunt.js)
    body: { w: 70, h: 52 },
    look: { color: 0x1a1614, accent: 0x5a5660, skin: 0x2a2220 },

    variety: { speed: [0.85, 1.15] }, // (drawn in code: no size or dye yet)

    maxHealth: 42, maxStamina: 60,
    walkSpeed: 235, depthSpeed: 160,
    meleeMult: 1.0,
    blockReduction: 0, guardEfficiency: 1.0,
    knockdownFrames: 34, getupFrames: 12, staggerFrames: 36,
    jumpStrength: 600,

    moves: {
      light1: { // the snap: a short lunge, jaws first
        anim: 'bite', cut: 'pierce',
        startup: 21, active: 3, recovery: 18,
        damage: 7, hitstun: 18, hitstop: 4, shake: 1,
        knockback: { x: 60, y: 0 }, guardDamage: 10, lunge: 110,
        hitbox: { x: 20, y: 14, w: 52, h: 30 },
      },
      heavy: { // the pounce: a long leap that bowls you over
        anim: 'pounce', cut: 'pierce',
        startup: 21, active: 7, recovery: 26,
        damage: 13, hitstun: 26, hitstop: 7, shake: 3,
        knockback: { x: 240, y: 240 }, knockdown: true,
        guardDamage: 26, lunge: 340,
        hitbox: { x: 16, y: 10, w: 64, h: 44 },
      },
    },

    ai: {
      attackRange: 80, minRange: 30, alignZ: 12,
      waitRange: 230, maxCrowd: 3,
      threatRange: 0,
      attackCooldown: [26, 64],
      heavyChance: 0.3, comboChance: 0,
      blockChance: 0, blockHold: [0, 0],
      specials: [],
    },
  },

  // =========================================================== THE ORE CRUSHER (Hollow Mountain)
  // A rusted steam war machine: an iron hulk on a spoked wheel, a spiked drum grinding in
  // front, a great iron hammer on a boom over it, a furnace in its belly. Slow, and iron
  // doesn't flinch (`machine`: never staggered or knocked down, never blocks, never bleeds),
  // so you hit it between its blows. Put together from painted parts by view/CrusherView.js
  // (Nick 2026-12-27: a steam charge and a bucket slam). A regular enemy (Hollow Mountain sends
  // it five times, twice in pairs).
  //   light1    the drum spun up and shoved in (close)
  //   heavy     the bucket hauled up, held shuddering, smashed down in front (mid range)
  //   special1  the vents scream for over a second, then it charges with the bucket down
  crusher: {
    ...BASE,
    id: 'crusher',
    name: 'The Ore Crusher',
    title: 'A war machine of the Ashen King',
    view: 'crusher',
    machine: true,
    body: { w: 145, h: 130 },
    look: { color: 0x2a2826, accent: 0x8a5a2a, skin: 0x3a3634 },

    maxHealth: 70, maxStamina: 200, // (a grunt's)
    walkSpeed: 50, depthSpeed: 38,
    meleeMult: 1.0,
    blockReduction: 0, guardEfficiency: 1.0,
    knockdownFrames: 10, getupFrames: 10, staggerFrames: 10,
    jumpStrength: 0,

    moves: {
      light1: { // THE GRIND: the drum spun up to a scream and shoved in
        anim: 'grind', cut: 'crush',
        startup: 24, active: 16, recovery: 24,
        damage: 10, hitstun: 22, hitstop: 4, shake: 3,
        knockback: { x: 240, y: 140 }, knockdown: true, guardDamage: 24, lunge: 55,
        hitbox: { x: 45, y: 0, w: 85, h: 75 },
      },
      heavy: { // THE HAMMER: hauled up, held shuddering, smashed down in front of it
        anim: 'slam', cut: 'crush',
        startup: 50, active: 5, recovery: 40,
        damage: 30, hitstun: 30, hitstop: 12, shake: 10,
        knockback: { x: 260, y: 380 }, knockdown: true, breaksGuard: true,
        guardDamage: 60, lunge: 0,
        hitbox: { x: 80, y: 0, w: 130, h: 95, depth: 32 },
      },
      special1: { // THE STEAM CHARGE: steam builds (startup, rocking back on its springs), then
        // it lets go and runs everyone in front of it down
        anim: 'charge', cut: 'blunt', superArmor: true,
        startup: 72, active: 40, recovery: 40,
        damage: 22, hitstun: 30, hitstop: 8, shake: 8,
        knockback: { x: 420, y: 340 }, knockdown: true, breaksGuard: true,
        guardDamage: 50, recoil: 4, lunge: 360,
        hitbox: { x: 15, y: 0, w: 115, h: 110, depth: 28 },
      },
    },

    ai: {
      attackRange: 165, minRange: 70, alignZ: 24,
      waitRange: 240, maxCrowd: 1,
      threatRange: 0,
      attackCooldown: [40, 90],
      heavyChance: 0.5, comboChance: 0,
      blockChance: 0, blockHold: [0, 0],
      specialEvery: 60,
      specials: [{ press: 'special1', min: 170, max: 400, chance: 0.5 }],
    },
  },

  // =========================================================== 1. GORRAK THE FLAYER
  // Wild-haired butcher. Cleaver in the right hand, a chained meat hook in the left.
  // Hooks you in from range, then hacks. Kill the left arm and the hook is gone.
  butcher: {
    ...BASE,
    id: 'butcher',
    name: 'Gorrak the Flayer',
    title: 'Butcher of the Pit Road',
    art: 'butcher',
    body: { w: 54, h: 112 },
    look: { color: 0x6b4a32, accent: 0xc8c8c8, skin: 0xb06a48 },

    variety: { speed: [0.88, 1.14], size: [0.94, 1.06], toughness: 1 },
    tuned: { size: 1.29, damage: 1.2, speed: 0.9 }, // (Nick, 2026-10-26: bigger, harder, slower)

    maxHealth: 130, maxStamina: 80,
    walkSpeed: 110, depthSpeed: 80,
    meleeMult: 1.0,
    blockReduction: 0.75, guardEfficiency: 1.0,
    knockdownFrames: 46, getupFrames: 22, staggerFrames: 50,

    moves: {
      light1: { // Hack â€” diagonal cleaver chop
        anim: 'slash', cut: 'cleave',
        startup: 21, active: 3, recovery: 16,
        damage: 10, hitstun: 22, hitstop: 5, shake: 2,
        knockback: { x: 90, y: 0 }, guardDamage: 14, lunge: 45,
        hitbox: { x: 10, y: 40, w: 64, h: 44 },
        chains: [{ button: 'attack', next: 'light2', from: 25, to: 39 }],
      },
      light2: { // Backhand Hack
        anim: 'backslash', cut: 'cleave',
        startup: 18, active: 3, recovery: 22,
        damage: 12, hitstun: 24, hitstop: 7, shake: 3,
        knockback: { x: 220, y: 240 }, knockdown: true, guardDamage: 16, lunge: 60,
        hitbox: { x: 8, y: 30, w: 66, h: 50 },
      },
      heavy: { // Butcher's Block â€” huge overhead chop
        anim: 'chop', cut: 'chop',
        startup: 36, active: 4, recovery: 28, // big overhead: long, readable wind-up
        damage: 24, hitstun: 30, hitstop: 11, shake: 7,
        knockback: { x: 300, y: 320 }, knockdown: true, breaksGuard: true,
        guardDamage: 34, lunge: 80,
        hitbox: { x: 6, y: 0, w: 82, h: 100 },
      },
      special1: { // Meat Hook â€” chain hook thrown from the left hand, yanks you in
        anim: 'hook', chain: true, needs: 'armB', cut: 'pierce',
        startup: 42, active: 6, recovery: 30, // long whirl first so you can see it coming
        damage: 6, hitstun: 38, hitstop: 8, shake: 3,
        knockback: { x: -1100, y: 0 }, guardDamage: 10,
        hitbox: { x: 40, y: 50, w: 170, h: 28 },
      },
    },

    ai: {
      attackRange: 74, minRange: 36, alignZ: 10,
      waitRange: 200, maxCrowd: 2,
      threatRange: 120,
      attackCooldown: [40, 90],
      heavyChance: 0.25, comboChance: 0.5, comboLength: 1,
      blockChance: 0.2, blockHold: [20, 40],
      specialEvery: 30,
      specials: [{ press: 'special1', min: 110, max: 205, chance: 0.45 }],
    },
  },

  // =========================================================== 2. SLIV THE HOLLOW
  // Hooded stalker with two long daggers and a chain-sickle. All pokes: fast stabs,
  // a 3-hit combo, a long lunging shank, and a sickle whipped out on its chain.
  stalker: {
    ...BASE,
    id: 'stalker',
    name: 'Sliv the Hollow',
    title: 'The knife in the dark',
    art: 'stalker',
    body: { w: 40, h: 104 },
    look: { color: 0x4a5230, accent: 0xc8c8c8, skin: 0xa8704e },

    // (his hood and rags are painted in the same olive cloth as the grunts': dyed the same way)
    variety: { speed: [0.88, 1.14], size: [0.94, 1.06], toughness: 1, dyes: [null, null, 'crimson', 'frost', 'violet', 'ash', 'rust', 'moss'] },
    tuned: { size: 1.1, speed: 1.05 }, // (Nick, 2026-10-26: bigger and quicker)

    maxHealth: 80, maxStamina: 90,
    walkSpeed: 175, depthSpeed: 120,
    meleeMult: 1.0,
    blockReduction: 0.7, guardEfficiency: 1.2,
    knockdownFrames: 40, getupFrames: 16, staggerFrames: 44,

    moves: {
      light1: { // Quick Poke â€” right dagger
        anim: 'stab', cut: 'pierce',
        startup: 21, active: 2, recovery: 12,
        damage: 6, hitstun: 18, hitstop: 3, shake: 0,
        knockback: { x: 50, y: 0 }, guardDamage: 8, lunge: 70,
        hitbox: { x: 12, y: 50, w: 58, h: 22 },
        chains: [{ button: 'attack', next: 'light2', from: 24, to: 35 }],
      },
      light2: { // Double Poke â€” left dagger
        anim: 'stabB', cut: 'pierce',
        startup: 18, active: 2, recovery: 12,
        damage: 6, hitstun: 18, hitstop: 3, shake: 0,
        knockback: { x: 60, y: 0 }, guardDamage: 8, lunge: 70,
        hitbox: { x: 12, y: 44, w: 58, h: 22 },
        chains: [{ button: 'attack', next: 'light3', from: 21, to: 32 }],
      },
      light3: { // Gut Stab â€” both blades, knocks down
        anim: 'thrust', cut: 'pierce',
        startup: 18, active: 3, recovery: 20,
        damage: 11, hitstun: 24, hitstop: 7, shake: 3,
        knockback: { x: 240, y: 200 }, knockdown: true, guardDamage: 14, lunge: 120,
        hitbox: { x: 10, y: 36, w: 66, h: 28 },
      },
      heavy: { // Lunging Shank â€” dives across the floor, blade first
        anim: 'thrust', cut: 'pierce',
        startup: 30, active: 8, recovery: 24,
        damage: 17, hitstun: 28, hitstop: 9, shake: 4,
        knockback: { x: 300, y: 260 }, knockdown: true, breaksGuard: true,
        guardDamage: 28, lunge: 330,
        hitbox: { x: 14, y: 40, w: 60, h: 28 },
      },
      special1: { // Chain Sickle â€” whipped out on its chain
        anim: 'hook', chain: true, needs: 'armB', cut: 'slash',
        startup: 36, active: 5, recovery: 24, // long whirl first so you can see it coming
        damage: 10, hitstun: 26, hitstop: 6, shake: 2,
        knockback: { x: 140, y: 0 }, guardDamage: 14,
        hitbox: { x: 40, y: 56, w: 170, h: 26 },
      },
    },

    ai: {
      attackRange: 72, minRange: 40, alignZ: 10,
      waitRange: 210, maxCrowd: 2,
      threatRange: 130,
      attackCooldown: [30, 70],
      heavyChance: 0.15, comboChance: 0.6, comboLength: 2,
      blockChance: 0.15, blockHold: [16, 30],
      specialEvery: 26,
      specials: [
        { press: 'heavy', min: 130, max: 190, chance: 0.35 },
        { press: 'special1', min: 110, max: 205, chance: 0.4 },
      ],
    },
  },

  // =========================================================== 3. THE IRON PENITENT
  // Chained giant in an iron mask, swinging a spiked ball on a long chain. Huge reach,
  // slow, and his overhead crash and chain storm can't be interrupted.
  penitent: {
    ...BASE,
    id: 'penitent',
    name: 'The Iron Penitent',
    title: 'Chained to his sins, swinging them',
    art: 'penitent',
    body: { w: 66, h: 128 },
    look: { color: 0x5a3a2a, accent: 0x6a6a70, skin: 0xa8664a },

    variety: { speed: [0.88, 1.14], size: [0.94, 1.06], toughness: 1 },

    maxHealth: 230, maxStamina: 140,
    walkSpeed: 78, depthSpeed: 60,
    meleeMult: 1.0,
    blockReduction: 0.8, guardEfficiency: 0.8,
    knockdownFrames: 38, getupFrames: 26, staggerFrames: 40,

    moves: {
      light1: { // Flail Swing â€” ball flies out on the chain
        anim: 'swingChain', chain: true, cut: 'blunt',
        startup: 32, active: 4, recovery: 20,
        damage: 14, hitstun: 24, hitstop: 7, shake: 3,
        knockback: { x: 180, y: 0 }, guardDamage: 20, lunge: 20,
        hitbox: { x: 30, y: 30, w: 100, h: 50 },
        chains: [{ button: 'attack', next: 'light2', from: 37, to: 52 }],
      },
      light2: { // Return Swing
        anim: 'swingChain', chain: true, cut: 'blunt',
        startup: 30, active: 4, recovery: 26,
        damage: 16, hitstun: 26, hitstop: 8, shake: 4,
        knockback: { x: 300, y: 300 }, knockdown: true, guardDamage: 24, lunge: 20,
        hitbox: { x: 30, y: 20, w: 100, h: 56 },
      },
      heavy: { // Penance â€” overhead crash, ground shakes
        anim: 'slamChain', chain: true, cut: 'blunt', superArmor: true, fx: 'quake',
        startup: 42, active: 5, recovery: 32,
        damage: 30, hitstun: 32, hitstop: 12, shake: 9,
        knockback: { x: 320, y: 420 }, knockdown: true, breaksGuard: true,
        guardDamage: 45, lunge: 10,
        hitbox: { x: 20, y: 0, w: 130, h: 60, depth: 36 },
      },
      special1: { // Chain Storm â€” whirls the flail all the way round
        anim: 'spin', chain: true, cut: 'blunt', superArmor: true,
        startup: 36, active: 16, recovery: 30,
        damage: 18, hitstun: 28, hitstop: 8, shake: 5,
        knockback: { x: 340, y: 340 }, knockdown: true, guardDamage: 30, lunge: 60,
        hitbox: { x: -115, y: 20, w: 230, h: 60, depth: 30 },
      },
    },

    ai: {
      attackRange: 118, minRange: 50, alignZ: 12,
      waitRange: 240, maxCrowd: 2,
      threatRange: 110,
      attackCooldown: [55, 110],
      heavyChance: 0.3, comboChance: 0.4, comboLength: 1,
      blockChance: 0, blockHold: [20, 30],
      specialEvery: 40,
      specials: [{ press: 'special1', min: 0, max: 110, chance: 0.35 }],
    },
  },

  // =========================================================== 4. VORN SKULLSPLITTER
  // Mohawked berserker with a skull pauldron and a massive cleaver-axe. Fast, reckless
  // axe combos and an unstoppable berserk rush.
  berserker: {
    ...BASE,
    id: 'berserker',
    name: 'Vorn Skullsplitter',
    title: 'Wears his trophies',
    art: 'berserker',
    body: { w: 50, h: 112 },
    look: { color: 0x5a3a26, accent: 0xc8c8c8, skin: 0xb46e4a },

    variety: { speed: [0.88, 1.14], size: [0.94, 1.06], toughness: 1 },
    tuned: { size: 1.3 }, // (Nick, 2026-11-26: "Vorn is too small, make him 30 percent bigger")

    maxHealth: 120, maxStamina: 100,
    walkSpeed: 145, depthSpeed: 100,
    meleeMult: 1.0,
    blockReduction: 0.7, guardEfficiency: 1.1,
    knockdownFrames: 40, getupFrames: 18, staggerFrames: 44,

    moves: {
      light1: { // Axe Hack
        anim: 'slash', cut: 'cleave',
        startup: 21, active: 3, recovery: 14,
        damage: 10, hitstun: 22, hitstop: 5, shake: 2,
        knockback: { x: 90, y: 0 }, guardDamage: 12, lunge: 60,
        hitbox: { x: 10, y: 40, w: 66, h: 44 },
        chains: [{ button: 'attack', next: 'light2', from: 25, to: 38 }],
      },
      light2: { // Rising Hack
        anim: 'uppercut', cut: 'cleave',
        startup: 18, active: 3, recovery: 16,
        damage: 10, hitstun: 22, hitstop: 5, shake: 2,
        knockback: { x: 100, y: 0 }, guardDamage: 12, lunge: 60,
        hitbox: { x: 8, y: 40, w: 66, h: 60 },
        chains: [{ button: 'attack', next: 'light3', from: 22, to: 37 }],
      },
      light3: { // Skull Splitter
        anim: 'chop', cut: 'chop',
        startup: 18, active: 4, recovery: 24,
        damage: 16, hitstun: 26, hitstop: 9, shake: 5,
        knockback: { x: 280, y: 300 }, knockdown: true, guardDamage: 20, lunge: 90,
        hitbox: { x: 6, y: 10, w: 76, h: 90 },
      },
      heavy: { // Headsman â€” enormous overhead
        anim: 'chop', cut: 'chop',
        startup: 32, active: 4, recovery: 28,
        damage: 26, hitstun: 30, hitstop: 12, shake: 7,
        knockback: { x: 340, y: 340 }, knockdown: true, breaksGuard: true,
        guardDamage: 40, lunge: 110,
        hitbox: { x: 6, y: 0, w: 84, h: 110 },
      },
      special1: { // Berserk Rush â€” shoulder barge, can't be stopped
        anim: 'charge', cut: 'blunt', superArmor: true,
        startup: 30, active: 18, recovery: 22,
        damage: 14, hitstun: 26, hitstop: 8, shake: 5,
        knockback: { x: 360, y: 300 }, knockdown: true, breaksGuard: true,
        guardDamage: 30, lunge: 400,
        hitbox: { x: 10, y: 20, w: 46, h: 80 },
      },
    },

    ai: {
      attackRange: 72, minRange: 34, alignZ: 10,
      waitRange: 190, maxCrowd: 2,
      threatRange: 110,
      attackCooldown: [28, 65],
      heavyChance: 0.2, comboChance: 0.6, comboLength: 2,
      blockChance: 0.1, blockHold: [16, 28],
      specialEvery: 36,
      specials: [{ press: 'special1', min: 170, max: 320, chance: 0.4 }],
    },
  },

  // =========================================================== 5. GRUBB ROTCHAIN
  // Hooded grave-ghoul: a rusty knife in the left hand, a spiked mace on a chain in
  // the right. Knife up close, chain-mace swings and whirls at mid range.
  ghoul: {
    ...BASE,
    id: 'ghoul',
    name: 'Grubb Rotchain',
    title: 'Digs up what you bury',
    art: 'ghoul',
    body: { w: 44, h: 104 },
    look: { color: 0x4a5230, accent: 0x7a7a80, skin: 0xa06a4a },

    // (his grey-green skin sits in the cloth's colour band too, so only dyes that keep it a
    // dead man's colour: bleached or sooted rags, never pink or blue skin)
    variety: { speed: [0.88, 1.14], size: [0.94, 1.06], toughness: 1, dyes: [null, null, 'ash', 'soot'] },

    maxHealth: 95, maxStamina: 80,
    walkSpeed: 125, depthSpeed: 90,
    meleeMult: 1.0,
    blockReduction: 0.7, guardEfficiency: 1.1,
    knockdownFrames: 44, getupFrames: 18, staggerFrames: 46,

    moves: {
      light1: { // Rusty Knife â€” quick slash with the left hand
        anim: 'stabB', cut: 'slash', needs: 'armB',
        startup: 21, active: 3, recovery: 14,
        damage: 7, hitstun: 20, hitstop: 4, shake: 1,
        knockback: { x: 70, y: 0 }, guardDamage: 10, lunge: 55,
        hitbox: { x: 10, y: 45, w: 54, h: 30 },
        chains: [{ button: 'attack', next: 'light2', from: 25, to: 38 }],
      },
      light2: { // Chain Mace â€” swung out on its chain
        anim: 'swingChain', chain: true, cut: 'blunt',
        startup: 30, active: 4, recovery: 22,
        damage: 12, hitstun: 24, hitstop: 7, shake: 3,
        knockback: { x: 240, y: 260 }, knockdown: true, guardDamage: 18, lunge: 30,
        hitbox: { x: 24, y: 30, w: 86, h: 50 },
      },
      heavy: { // Skull Crusher â€” overhead chain-mace slam
        anim: 'slamChain', chain: true, cut: 'blunt', fx: 'quake',
        startup: 38, active: 4, recovery: 28,
        damage: 20, hitstun: 30, hitstop: 10, shake: 6,
        knockback: { x: 280, y: 360 }, knockdown: true, breaksGuard: true,
        guardDamage: 34, lunge: 30,
        hitbox: { x: 24, y: 0, w: 96, h: 70 },
      },
      special1: { // Mace Whirl â€” spins the chain-mace while stalking forward
        anim: 'spin', chain: true, cut: 'blunt',
        startup: 28, active: 20, recovery: 24,
        damage: 13, hitstun: 26, hitstop: 6, shake: 3,
        knockback: { x: 280, y: 260 }, knockdown: true, guardDamage: 20, lunge: 110,
        hitbox: { x: -95, y: 30, w: 190, h: 50 },
      },
    },

    ai: {
      attackRange: 80, minRange: 36, alignZ: 10,
      waitRange: 200, maxCrowd: 2,
      threatRange: 120,
      attackCooldown: [38, 85],
      heavyChance: 0.25, comboChance: 0.55, comboLength: 1,
      blockChance: 0.15, blockHold: [18, 34],
      specialEvery: 36,
      specials: [{ press: 'special1', min: 60, max: 150, chance: 0.35 }],
    },
  },

  // =========================================================== 6. PITLORD KRAGG
  // Arena champion: spiked helm, spiked round shield, spiked mace. Blocks a lot â€”
  // break his guard with heavies, or cut his shield arm off.
  gladiator: {
    ...BASE,
    id: 'gladiator',
    name: 'Pitlord Kragg',
    title: 'Champion of the blood pits',
    art: 'gladiator',
    body: { w: 56, h: 118 },
    look: { color: 0x7a1414, accent: 0x8a8a90, skin: 0xb06a48 },

    variety: { speed: [0.88, 1.14], size: [0.94, 1.06], toughness: 1 },

    maxHealth: 170, maxStamina: 130,
    walkSpeed: 100, depthSpeed: 75,
    meleeMult: 1.0,
    blockReduction: 0.95, guardEfficiency: 0.55,
    knockdownFrames: 42, getupFrames: 20, staggerFrames: 48,

    moves: {
      light1: { // Mace Bash
        anim: 'slash', cut: 'blunt',
        startup: 21, active: 3, recovery: 16,
        damage: 11, hitstun: 22, hitstop: 6, shake: 2,
        knockback: { x: 110, y: 0 }, guardDamage: 14, lunge: 45,
        hitbox: { x: 10, y: 45, w: 64, h: 44 },
        chains: [{ button: 'attack', next: 'light2', from: 25, to: 40 }],
      },
      light2: { // Mace Uppercut â€” launches
        anim: 'uppercut', cut: 'blunt',
        startup: 18, active: 3, recovery: 22,
        damage: 12, hitstun: 24, hitstop: 7, shake: 4,
        knockback: { x: 150, y: 520 }, knockdown: true, guardDamage: 16, lunge: 50,
        hitbox: { x: 8, y: 40, w: 62, h: 70 },
      },
      heavy: { // Crowd Breaker â€” overhead mace
        anim: 'chop', cut: 'blunt',
        startup: 34, active: 4, recovery: 28,
        damage: 26, hitstun: 30, hitstop: 11, shake: 7,
        knockback: { x: 320, y: 340 }, knockdown: true, breaksGuard: true,
        guardDamage: 40, lunge: 80,
        hitbox: { x: 6, y: 0, w: 80, h: 106 },
      },
      special1: { // Shield Rush â€” spiked shield charge
        anim: 'bash', cut: 'blunt', needs: 'armB',
        startup: 30, active: 12, recovery: 24,
        damage: 12, hitstun: 36, hitstop: 8, shake: 5,
        knockback: { x: 380, y: 200 }, knockdown: true, breaksGuard: true,
        guardDamage: 40, lunge: 360,
        hitbox: { x: 16, y: 20, w: 40, h: 90 },
      },
    },

    ai: {
      attackRange: 74, minRange: 38, alignZ: 10,
      waitRange: 200, maxCrowd: 2,
      threatRange: 140,
      attackCooldown: [45, 95],
      heavyChance: 0.25, comboChance: 0.45, comboLength: 1,
      blockChance: 0.55, blockHold: [40, 80],
      specialEvery: 36,
      specials: [{ press: 'special1', min: 150, max: 260, chance: 0.4 }],
    },
  },

  // =========================================================== 7. THE WARLORD
  // Warlord-General of the Ashen Legion, the boss at the end of the road: nearly twice a
  // man's height, a spiked gauntlet the size of a shield and a cleaver-glaive. Slow, but
  // everything he does reaches far and hits like a falling wall. (Painted strips only:
  // data/enemyStrips.js; cell: 2 = his frames are cut twice the usual size.)
  warlord: {
    ...BASE,
    id: 'warlord',
    name: 'Warlord Malgor',
    title: 'General of the Ashen Legion',
    art: 'gladiator', // (the hidden doll underneath: never drawn)
    cell: 2,
    body: { w: 92, h: 184 },
    look: { color: 0x2a2a30, accent: 0xb08a4a, skin: 0x8a6a58 },

    maxHealth: 240, maxStamina: 200,
    walkSpeed: 84, depthSpeed: 62,
    meleeMult: 1.0,
    blockReduction: 0.9, guardEfficiency: 0.45,
    knockdownFrames: 46, getupFrames: 26, staggerFrames: 40,

    moves: {
      light1: { // Gauntlet Backhand
        anim: 'slash', cut: 'blunt',
        startup: 21, active: 4, recovery: 18,
        damage: 13, hitstun: 24, hitstop: 7, shake: 3,
        knockback: { x: 200, y: 0 }, guardDamage: 18, lunge: 60,
        hitbox: { x: 16, y: 60, w: 104, h: 76 },
        chains: [{ button: 'attack', next: 'light2', from: 26, to: 42 }],
      },
      light2: { // Glaive Sweep: wide and level, clears the lane
        anim: 'slash', cut: 'cleave',
        startup: 18, active: 4, recovery: 24,
        damage: 16, hitstun: 26, hitstop: 8, shake: 5,
        knockback: { x: 300, y: 260 }, knockdown: true, guardDamage: 24, lunge: 70,
        hitbox: { x: 10, y: 50, w: 156, h: 70, depth: 26 },
      },
      heavy: { // Headsman's Fall: the glaive straight down
        anim: 'chop', cut: 'chop',
        startup: 38, active: 4, recovery: 34,
        damage: 32, hitstun: 32, hitstop: 12, shake: 9,
        knockback: { x: 340, y: 380 }, knockdown: true, breaksGuard: true,
        guardDamage: 50, lunge: 90,
        hitbox: { x: 8, y: 0, w: 138, h: 176 },
      },
      special1: { // Bull Charge: the spiked shoulder, the length of the room
        anim: 'bash', cut: 'blunt',
        startup: 30, active: 18, recovery: 30,
        damage: 18, hitstun: 38, hitstop: 9, shake: 7,
        knockback: { x: 460, y: 260 }, knockdown: true, breaksGuard: true,
        guardDamage: 50, lunge: 430,
        hitbox: { x: 20, y: 20, w: 74, h: 150 },
      },
      special2: { // Earthbreaker: the glaive raised high and brought down into the floor.
        // No guard stops it and the whole screen shakes; the floor splits and a wave of
        // stone rolls out both ways across the lane (combat/Quake.js): jump it or go down.
        anim: 'chop', cut: 'chop', unblockable: true, superArmor: true,
        startup: 50, active: 5, recovery: 44,
        damage: 30, hitstun: 34, hitstop: 12, shake: 16,
        knockback: { x: 360, y: 400 }, knockdown: true, lunge: 30,
        hitbox: { x: 10, y: 0, w: 140, h: 176 },
        cooldown: 420, // (seven seconds before he can do it again)
        shockwave: {
          speed: 420,  // px/s along the floor
          range: 620,  // how far each wave rolls from the impact
          width: 34,   // the front of broken stone
          clear: 26,   // feet higher than this off the floor and it rolls under you
          damage: 14, launch: 220, lift: 300,
        },
      },
    },

    ai: {
      attackRange: 124, minRange: 60, alignZ: 14,
      waitRange: 260, maxCrowd: 2,
      threatRange: 200,
      attackCooldown: [40, 85],
      heavyChance: 0.3, comboChance: 0.5, comboLength: 1,
      blockChance: 0.3, blockHold: [30, 60],
      specialEvery: 30,
      specials: [
        { press: 'special2', min: 0, max: 380, chance: 0.3 },
        { press: 'special1', min: 200, max: 420, chance: 0.5 },
      ],
    },
  },
};

// =========================================================== 8. THE KING
// KING VAURATH, THE ASHEN CROWN: the last fight of the campaign (data/stageKeep.js). Taller
// and leaner than any man of his: a ruler, not a brute. A black greatsword, exact footwork,
// three quick cuts with the last held back, a long thrust, and ash and ember in his free
// hand. He guards often and answers a blow into his guard at once (Stage boss.duel).
// Drawn on the gladiator's doll in black and gold until his painted strips exist
// (final-boss-mockups/ in the project files: the approved face design).
ENEMIES.king = {
  ...BASE,
  id: 'king',
  name: 'King Vaurath',
  title: 'The Ashen Crown',
  art: 'gladiator',
  body: { w: 58, h: 132 },
  look: { color: 0x141218, accent: 0xc8a040, skin: 0xb89a88 },

  maxHealth: 260, maxStamina: 220,
  walkSpeed: 118, depthSpeed: 86,
  meleeMult: 1.0,
  blockReduction: 0.95, guardEfficiency: 0.4,
  knockdownFrames: 36, getupFrames: 18, staggerFrames: 44,

  moves: {
    light1: { // the first cut
      anim: 'slash', cut: 'slash',
      startup: 21, active: 3, recovery: 14,
      damage: 11, hitstun: 20, hitstop: 6, shake: 2,
      knockback: { x: 120, y: 0 }, guardDamage: 14, lunge: 50,
      hitbox: { x: 12, y: 46, w: 92, h: 50 },
      chains: [{ button: 'attack', next: 'light2', from: 25, to: 38 }],
    },
    light2: { // the second, back the other way
      anim: 'backslash', cut: 'slash',
      startup: 18, active: 3, recovery: 16,
      damage: 12, hitstun: 22, hitstop: 6, shake: 3,
      knockback: { x: 140, y: 0 }, guardDamage: 16, lunge: 50,
      hitbox: { x: 12, y: 44, w: 92, h: 52 },
      chains: [{ button: 'attack', next: 'light3', from: 22, to: 43 }],
    },
    light3: { // the third, held back a beat: it catches the early dodge
      anim: 'chop', cut: 'cleave',
      startup: 22, active: 4, recovery: 22,
      damage: 16, hitstun: 26, hitstop: 9, shake: 5,
      knockback: { x: 300, y: 300 }, knockdown: true, guardDamage: 26, lunge: 70,
      hitbox: { x: 10, y: 20, w: 110, h: 100 },
    },
    heavy: { // the thrust: a long straight lunge, a gleam on the blade first
      anim: 'thrust', cut: 'pierce',
      startup: 30, active: 5, recovery: 26,
      damage: 22, hitstun: 30, hitstop: 10, shake: 6,
      knockback: { x: 380, y: 200 }, knockdown: true, breaksGuard: true,
      guardDamage: 40, lunge: 200,
      hitbox: { x: 20, y: 50, w: 150, h: 36 },
    },
    special1: { // the glide: across a third of the room and through you
      anim: 'stab', cut: 'pierce', superArmor: true,
      startup: 24, active: 14, recovery: 28,
      damage: 18, hitstun: 32, hitstop: 8, shake: 5,
      knockback: { x: 420, y: 240 }, knockdown: true,
      guardDamage: 40, lunge: 380,
      hitbox: { x: 16, y: 40, w: 90, h: 60 },
    },
    special2: { // the ash wave: the greatsword into the floor, ash rolling out both ways
      anim: 'chop', cut: 'chop', unblockable: true, superArmor: true,
      startup: 44, active: 5, recovery: 40,
      damage: 22, hitstun: 30, hitstop: 10, shake: 12,
      knockback: { x: 300, y: 360 }, knockdown: true, lunge: 20,
      hitbox: { x: 10, y: 0, w: 120, h: 130 },
      cooldown: 480,
      shockwave: { speed: 400, range: 560, width: 32, clear: 26, damage: 12, launch: 200, lift: 280 },
    },
  },

  ai: {
    attackRange: 110, minRange: 50, alignZ: 12,
    waitRange: 240, maxCrowd: 1,
    threatRange: 190,
    attackCooldown: [34, 70],
    heavyChance: 0.3, comboChance: 0.7, comboLength: 2,
    blockChance: 0.6, blockHold: [26, 50],
    specialEvery: 40,
    specials: [
      { press: 'special1', min: 200, max: 420, chance: 0.45 },
      { press: 'special2', min: 0, max: 300, chance: 0.15 },
    ],
  },
};

// Wave line-ups for the test arena. After the last one, waves are random mixes.
// the thrall swings the grunt's sword
ENEMIES.thrall.moves = ENEMIES.grunt.moves;

// A wave this big is a HORDE (stage/Stage.js announces it).
export const HORDE_SIZE = 7;

export const WAVES = [
  ['grunt', 'grunt', 'butcher'],
  ['stalker', 'grunt', 'ghoul'],
  ['berserker', 'butcher', 'grunt', 'grunt'],
  ['gladiator', 'stalker', 'ghoul'],
  ['penitent', 'grunt', 'grunt', 'stalker'],
  ['gladiator', 'berserker', 'butcher', 'ghoul'],
  ['penitent', 'gladiator', 'berserker', 'stalker', 'ghoul', 'butcher'],
];

export const BAD_GUYS = ['butcher', 'stalker', 'penitent', 'berserker', 'ghoul', 'gladiator'];
// The hangman at the mill (stage/MillRescue.js): the butcher's cleaver work, but no hook (he
// has none). In its place the HEADSMAN'S RUSH: the cleaver up over his head as he charges
// in, then down. He presses in hard, crowd or no crowd (Nick, 2026-10-24: he has to fight).
ENEMIES.executioner={...ENEMIES.butcher,id:'executioner',name:'The Hangman',title:'Kill him before he pulls the lever',maxHealth:105,boss:false,variety:null,
  moves:{...ENEMIES.butcher.moves,
    special1:{anim:'chop',cut:'chop',startup:26,active:4,recovery:30,damage:18,hitstun:30,hitstop:10,shake:6,
      knockback:{x:280,y:300},knockdown:true,guardDamage:28,lunge:240,hitbox:{x:6,y:0,w:84,h:100}}},
  ai:{...ENEMIES.butcher.ai,attackRange:80,maxCrowd:9,threatRange:140,attackCooldown:[20,46],
    heavyChance:0.3,comboChance:0.75,blockChance:0.3,specialEvery:24,
    specials:[{press:'special1',min:110,max:230,chance:0.5}]}};

// The longer wind-ups (WINDUP_EXTRA, top of the file): each move once (the thrall and the
// hangman share moves with the grunt and the butcher), its combo window moved by the same.
{
  const done = new Set();
  for (const e of Object.values(ENEMIES)) {
    for (const m of Object.values(e.moves ?? {})) {
      if (done.has(m) || typeof m.startup !== 'number') continue;
      done.add(m);
      m.startup += WINDUP_EXTRA;
      for (const c of m.chains ?? []) { c.from += WINDUP_EXTRA; c.to += WINDUP_EXTRA; }
    }
  }
}

installAscentEnemies(ENEMIES);
installGatesEnemies(ENEMIES); // (the Iron Gates garrison: data/gatesEnemies.js)
installBowman(ENEMIES); // (the Ashen Bowman, in every level: data/bowmanEnemy.js)
installIronbound(ENEMIES); // (the iron-masked axemen beside the grunts: data/ironboundEnemy.js)
installProfiles(ENEMIES); // (a berserker's longer heavy wind-up and recovery: ai/aiProfiles.js)
