// guardFeel.js — EVERY number for how blocking, parrying, ripostes and guard breaks feel,
// in one place (Nick, 2026-12-18: "centralize all new tuning values ... so I can easily
// tweak the feel later"). Change a number here and nothing else needs touching.
//
// Who reads it:
//   simulation  entities/fighterStates.js (parry window, whiff, block buffer, multi-hit
//               safety, riposte lunge), combat/CombatSystem.js (hitstop, knockback,
//               slide, riposte window), ai/CombatDirector.js (crowd tag-in delay),
//               data/characters.js (each hero's parry window / whiff)
//   view        view/GuardFX.js (sparks, dust, rings, glints, ward, stun stars, camera
//               kicks, zoom pulses, sounds), view/GuardPose.js (the hero's brace, tremble
//               and recoil), view/SpriteEnemyView.js (enemy guard reads, punish tint),
//               scenes/HUDScene.js (stamina bar strain pulse)
//
// UNITS: times in MILLISECONDS, distances in PIXELS, speeds in PIXELS PER SECOND. The game
// steps at a fixed 60 ticks a second (one tick = 16.7 ms) so both machines of an online game
// stay in step: the simulation counts ticks, and every *Ms number below is rounded to whole
// ticks once at load (GUARD.T). 45 ms is 3 ticks (50 ms), 110 ms is 7 ticks (117 ms), etc.

const TICK_MS = 1000 / 60;
const ticks = (ms) => Math.max(0, Math.round(ms / TICK_MS));

export const GUARD = {
  // ------------------------------------------------------------ mechanics (simulation)
  // the parry: the first parryWindowMs of a fresh block press turn a blow aside. Tapped
  // and nothing came: a short guard-raise commit (parryWhiffMs) before he can act again.
  parryWindowMs: 150,
  parryWhiffMs: 165,
  // per-hero tweaks on top (Vexa's light guard: a hair longer window, quicker whiff)
  heroParry: {
    rogue: { parryWindowMs: 165, parryWhiffMs: 150 },
  },

  // the riposte: after a parry his next melee hit on that man is a sure, harder critical
  riposteWindowMs: 800,
  riposteMult: 1.6,       // x damage on the riposte (stacks with the crit)
  riposteExtraHitstopMs: 130, // added freeze on the riposte blow
  // ...and the riposte's swing carries him in to reach the man he parried (no whiffing out
  // of range): a quick lunge, only if the man stands further than the swing's reach
  riposteLunge: {
    maxGapPx: 190,   // further than this past his reach: no lunge (he's gone)
    speed: 620,      // px/s of the step in
    maxMs: 150,      // never longer than this
    stopShortPx: 8,  // stops this far inside his reach
  },

  // how far a parried man is thrown back (px/s at the start of his stumble; it eases out
  // over his stumble, ~11 px in all at 70). A plain block's rebound stays as it was.
  parryKnockback: 70,
  parryStumbleMs: 370,
  blockRebound: 90,
  blockStumbleMs: 170,

  // CROWDS: a man parried or guard-broken loses his turn; the next man may not step in to
  // take it for this long (was the director's usual 220 ms), and the man already holding a
  // turn on that hero holds his swing this long, so nobody cuts the riposte off.
  tagInDelayMs: 700,
  crowdHoldOffMs: 350,

  // BLOCK TO COUNTER: an attack, heavy or kick pressed while the guard is still up (or
  // while a blow is jarring it) is kept this long, and fires the tick the guard comes down
  counterBufferMs: 120,

  // MULTI-HIT SAFETY: a boss or an armoured swing doesn't rebound off the guard, it keeps
  // coming. Each of its blows jars the guard for at most joltBlockstunMs, and after
  // rollAfterMs of any jar a roll (or a fresh block tap = a new parry) gets him out.
  multiHit: { joltBlockstunMs: 130, rollAfterMs: 90 },

  // the hero's own slide back off a plain block (px, heavier blows toward the top)
  playerBlockSlidePx: [12, 18],
  playerGuardBreakPush: 120, // px/s: thrown back when his guard caves

  // FREEZE FRAMES (hitstop) for each defensive moment
  hitstop: {
    blockMs: 45,        // a plain block (both fighters)
    parryMs: 110,       // a parry: both held in the clash pose
    guardBreakMs: 100,  // a guard giving way (player or enemy)
    guardKickExtraMs: 50, // a kick smashing an enemy's guard open: ADDED to the kick's own freeze
                          // (plain kick 233 ms -> 283 ms), so it always lands heavier than a plain kick
  },

  // GAMEPAD RUMBLE (view only): [strong motor 0-1, weak motor 0-1, ms]. Only when a hero is in it.
  rumble: {
    block:        [0.15, 0.35, 60],
    blockStrain:  [0.35, 0.6, 90],
    parry:        [0.55, 0.9, 120],
    riposte:      [0.9, 0.7, 170],
    guardKick:    [0.8, 0.5, 150],
    guardBreakEnemy: [0.45, 0.4, 110],
    guardBreakHero:  [1, 0.5, 280],  // your own guard caving: the heaviest
    unblockable:  [0.2, 0, 120],     // a low knock under the warning chime
  },

  // a riposte that KILLS: a short slow-motion beat on the finishing blow
  riposteKillSlowmo: { scale: 0.3, ms: 240 },

  // THE RIPOSTE KILLS (Nick 2026-12-19: "when a strike is parried your next swing is almost
  // always a violent killshot with exception to really big guys and bosses. its a reward for
  // parrying"): a riposte kills any man outright, with a big overkill so he comes apart,
  // unless he's a boss, has this much health or more, or is drawn this much bigger.
  riposteKill: { spareHealth: 125, spareSize: 1.25 },

  // NEAR BREAKING (view only): under this stamina share while guarding, a red vignette
  // pulses at the screen's edges (only for the local heroes' guards)
  dangerBelow: 0.15,
  dangerVignette: { alpha: 0.75, pulseMs: 260 },

  // A HERO'S GUARD HOLDS a set number of blows (Nick 2026-12-19: "hold a block for 3 full
  // hits then he gets stunned"): the 4th blocked blow in a row breaks it, whatever his stamina.
  // The count starts over once no blow has landed on his guard for guardHitsResetMs.
  playerGuardHits: 3,
  guardHitsResetMs: 1500,

  guardBreakStunMs: 920,  // how long a broken guard leaves him open (was 55 ticks)
  strainBelow: 0.3,       // stamina share under which a held guard shows the strain

  // ------------------------------------------------------------ camera (view only)
  camera: {
    // kickPx: a shove of the view the way the blow travelled; kickMs: how fast it springs
    // back. shake: px of rattle, shakeMs its length. zoom: a pulse in (x the base zoom).
    block:      { kickPx: 5,  kickMs: 120, shake: 1.2, shakeMs: 70 },
    parry:      { kickPx: 12, kickMs: 170, shake: 3.5, shakeMs: 120, zoom: 1.045, zoomInMs: 45, zoomOutMs: 280 },
    // the guard break's shake is LOW and heavy: a slow sway (Hz) under a light rattle
    guardBreak: { kickPx: 9,  kickMs: 240, shake: 2.5, shakeMs: 150, lowPx: 9, lowHz: 7, lowMs: 380 },
    guardKick:  { kickPx: 16, kickMs: 190, shake: 6, shakeMs: 160, zoom: 1.03, zoomInMs: 40, zoomOutMs: 220 },
    riposte:    { kickPx: 14, kickMs: 200, shake: 7, shakeMs: 180, zoom: 1.05, zoomInMs: 40, zoomOutMs: 300 },
  },

  // ------------------------------------------------------------ the look (view only)
  vfx: {
    // warm forge-steel palette (no neon): hot core, amber body, ember tail
    sparkHot: 0xfff3d6, sparkWarm: 0xffc46a, sparkEmber: 0xe5742a,
    strainHot: 0xff8a3a, strainEmber: 0xd8401c, // guard under strain: hotter, angrier
    steelCold: 0xdfe8ff,   // the parry window's glint / rim on the blade
    riposteGold: 0xffd27a, // the primed riposte's aura
    dust: 0x9a8668,        // foot dust off a slide
    enemyGuard: 0xcad6e6,  // a hero's blow on an enemy's raised guard: cold, dull
    vulnerable: 0xffe0a0,  // an enemy open after his blow was turned
    danger: 0xd8141e,      // the unblockable wind-up: crimson
    ward: 0xffb456,        // the Mage's ward: amber runes
    wardCrack: 0xfff0c8,
    stun: 0xffd890,
    // particle counts and sizes (x1 = the old spark size)
    blockSparks: 6, parrySparks: 12, breakShards: 7, arrowSplinters: 10, guardKickSparks: 10,
    sparkScale: 0.6, dustScale: 1, ringScale: 1,
    glowScale: 0.35,     // the rim light round a hero (parry window, strain, riposte): kept faint
    parryRing: { growTo: 2.4, ms: 220 },
    clashStar: { size: 0.6, ms: 110 },
    // the painted hit-spark animations (view/GuardFX.js impact): px across on screen, frame time,
    // and where in the frame the blow lands (x, y share; the burst flies off to the right of it)
    impact: { block: 100, blockStrain: 115, enemyGuard: 70, parry: 120, guardBreak: 115, riposte: 135 },
    impactAdd: false,   // true: the painted sparks add light (brighter, washes out on bright floors)
    impactFrameMs: 40,
    impactOrigin: { block: [0.17, 0.5], parry: [0.28, 0.55] },
    riposteGlintEveryMs: 260,
    stunOrbit: { count: 3, rx: 22, ry: 7, speed: 0.12 },
  },

  // ------------------------------------------------------------ the sound (view only)
  // each layer: [sound key, volume, pitch (cents), spread (+/- cents, random)]
  audio: {
    blockRurik:   [['guardThud', 0.75, 0, 120], ['block', 0.35, -700, 80]],  // heavy thud + muted scrape
    blockOther:   [['guardThud', 0.6, 150, 120]],
    blockMage:    [['arcanePulse', 0.7, 0, 140], ['guardThud', 0.3, 300, 120]],
    parry:        [['parryRing', 0.8, 0, 90], ['dkBodyBig', 0.6, -900, 120]],  // + one of Nick's parries
    riposte:      [['riposteCrunch', 0.9, 0, 110], ['dkBone', 0.45, -200, 120]],
    enemyGuard:   [['guardClank', 0.75, 0, 160]],
    guardBreak:   [['guardShatter', 0.95, 0, 90], ['dkSlam', 0.65, -900, 80]],
    warnChime:    [['warnChime', 0.85, 0, 40]],
    strainCreak:  [['guardThud', 0.35, 700, 200]],
  },
};

// The tick copies the simulation counts (see UNITS above)
GUARD.T = {
  parryWindow: ticks(GUARD.parryWindowMs),
  parryWhiff: ticks(GUARD.parryWhiffMs),
  riposteWindow: ticks(GUARD.riposteWindowMs),
  riposteExtraHitstop: ticks(GUARD.riposteExtraHitstopMs),
  riposteLungeMax: ticks(GUARD.riposteLunge.maxMs),
  parryStumble: ticks(GUARD.parryStumbleMs),
  blockStumble: ticks(GUARD.blockStumbleMs),
  tagInDelay: ticks(GUARD.tagInDelayMs),
  crowdHoldOff: ticks(GUARD.crowdHoldOffMs),
  counterBuffer: ticks(GUARD.counterBufferMs),
  joltBlockstun: ticks(GUARD.multiHit.joltBlockstunMs),
  rollAfter: ticks(GUARD.multiHit.rollAfterMs),
  blockHitstop: ticks(GUARD.hitstop.blockMs),
  parryHitstop: ticks(GUARD.hitstop.parryMs),
  guardBreakHitstop: ticks(GUARD.hitstop.guardBreakMs),
  guardKickExtraHitstop: ticks(GUARD.hitstop.guardKickExtraMs),
  guardHitsReset: ticks(GUARD.guardHitsResetMs),
  guardBreakStun: ticks(GUARD.guardBreakStunMs),
};

// A hero's parry stats (data/characters.js): { parryWindow, parryWhiffRecovery } in ticks
export function heroParry(id) {
  const o = GUARD.heroParry[id] ?? {};
  return {
    parryWindow: ticks(o.parryWindowMs ?? GUARD.parryWindowMs),
    parryWhiffRecovery: ticks(o.parryWhiffMs ?? GUARD.parryWhiffMs),
  };
}

// How much guard a fighter has left, 0..1 (drives the strain looks: tremble, hot sparks, the
// Mage's cracks, the red edge, the stamina bar's throb). A hero's guard counts blows
// (playerGuardHits); an enemy's runs on stamina.
export function guardLeft(f) {
  if (f.team === 'player') {
    const frame = f.world?.frame ?? 0;
    const hits = frame - (f.guardHitAt ?? -1e9) > GUARD.T.guardHitsReset ? 0 : (f.guardHits ?? 0);
    return Math.max(0, 1 - hits / GUARD.playerGuardHits);
  }
  return f.stamina / Math.max(1, f.stats.maxStamina);
}

// Does a riposte kill this man outright? (not bosses, not the really big men)
export function riposteKills(def) {
  const s = def.stats, K = GUARD.riposteKill;
  return !s.boss && !s.machine && s.maxHealth < K.spareHealth && (s.tuned?.size ?? 1) < K.spareSize;
}
