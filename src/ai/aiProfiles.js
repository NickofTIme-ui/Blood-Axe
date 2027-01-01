// aiProfiles.js — Every tuning number for how enemies fight as a group, in one place.
//
// Two things live here:
//   DIRECTOR   the attack-token rules (ai/CombatDirector.js): how many men may be on one
//              hero at once, how far apart their swings must start, how aggro is split
//              between two heroes.
//   PROFILES   one object per archetype (soldier, berserker, hound, houndmaster, ranged):
//              where its men stand, how they wait, when they guard, how long they pause
//              after a swing. Each enemy kind is mapped to one of them in KIND_PROFILE.
//
// Distances are in pixels, times in MILLISECONDS. The game itself steps at a fixed 60
// ticks a second (core/World.js) and must step the same on both machines of an online
// game, so the brains count ticks: every *Ms value is turned into ticks once, at load
// (ticks(), and the *T copies below). Change a number here and that's all it takes.
//
// The kind's own numbers in data/enemies.js (reach, wind-up frames, block chance, combo
// chance, specials) still apply: these profiles sit on top of them.

export const TICK_MS = 1000 / 60;
export const ticks = (ms) => Math.max(0, Math.round(ms / TICK_MS));

// --------------------------------------------------------------- the director
export const DIRECTOR = {
  maxAttackers: 2,      // melee men allowed on one hero at once (a stage section can set its own: section.maxAttackers)
  maxAttackersSolo: 2,  // ...when only one hero is in the fight
  swingGapMs: 320,      // two men on one hero never START a swing closer together than this
  grantGapMs: 220,      // a freed token waits at least this long before the next man gets it
  retargetMs: 250,      // how often a man re-weighs which hero to go for (staggered between men)
  loadPenalty: 230,     // px added to a hero's distance for each man already on him (co-op split)
  stickiness: 90,       // px bonus for the hero he's already on (no flipping back and forth)
  wallPenalty: 5000,    // a hero behind a Mage's wall counts as this much further
  approachTimeoutMs: 3200, // a token holder who can't reach his slot in this long hands it back
  aggroRange: 900,      // further than this from every hero: he doesn't ask for a token
};

// --------------------------------------------------------------- archetypes
// slotX        how far to the side of the hero a token holder stands (x his attackRange)
// slotDepth    depth offset of a second man on the same side (rarely needed)
// holdRange    how far out a man without a token waits ([min, max] px, rolled per man)
// holdDepth    depth spread of the waiting ring around the hero's line (px each step)
// strafeMs     how long one strafe step lasts; strafeDepth how far it drifts (px)
// strafePace   walk pace while strafing (0..1 of his walk)
// feintChance  chance, per strafe step, of a half step in and back (a feint, not a swing)
// flankChance  chance, per strafe step, he circles round to the hero's emptier side
// settleMs     arrived in his slot: he plants his feet this long before he swings
//              (no swing on the same tick he arrives)
// recoverMs    after his swing ends: he stands this long, open (the punish window)
// swingsPerToken  [min, max] swings he gets before he hands the token on and backs off
// separation   radius x/z (px) and strength of the soft push away from his own men
// guard        { baseScale, spamHits, spamWindowMs, spamScale } the kind's blockChance is
//              multiplied by baseScale, or by spamScale once the hero has started spamHits
//              light swings at him inside spamWindowMs
// heavyScale   x the kind's heavyChance
// heavyWindupMs / heavyRecoverMs  added to the kind's heavy (and charge) move at load
// priority     px taken off his distance when the director picks who gets a token next
export const PROFILES = {
  soldier: {
    slotX: 0.82, slotDepth: 18,
    holdRange: [150, 205], holdDepth: 34,
    strafeMs: 900, strafeDepth: 26, strafePace: 0.45,
    feintChance: 0.18, flankChance: 0.35,
    settleMs: 180, recoverMs: 420, swingsPerToken: [1, 2],
    separation: { rx: 64, rz: 26, strength: 0.9 },
    guard: { baseScale: 0.35, spamHits: 3, spamWindowMs: 1200, spamScale: 1.9 },
    heavyScale: 1, heavyWindupMs: 0, heavyRecoverMs: 0,
    priority: 0,
  },
  // the Ironbound: drilled, not brave. They plant their feet and stand dead still a beat
  // before a blow, hardly drift while they wait, never feint, and step in one at a time
  ironbound: {
    slotX: 0.84, slotDepth: 18,
    holdRange: [145, 185], holdDepth: 34,
    strafeMs: 1500, strafeDepth: 12, strafePace: 0.35,
    feintChance: 0, flankChance: 0.2,
    settleMs: 300, recoverMs: 420, swingsPerToken: [1, 2],
    separation: { rx: 64, rz: 26, strength: 0.9 },
    guard: { baseScale: 0.4, spamHits: 3, spamWindowMs: 1200, spamScale: 1.9 },
    heavyScale: 1, heavyWindupMs: 0, heavyRecoverMs: 0,
    priority: 0,
  },
  // the Iron Gates' winch twins (boss look 'twin'; Nick 2027-01-01 "so easy"): a pair that
  // has fought side by side all their lives. They close in tight, circle to take a hero from
  // both sides, feint, give almost no breather after a swing and string 2-3 blows a turn.
  // Wind-ups stay their kind's (the TELEGRAPH rule): what's shorter is the gap between swings.
  twin: {
    slotX: 0.8, slotDepth: 16,
    holdRange: [110, 150], holdDepth: 28,
    strafeMs: 650, strafeDepth: 24, strafePace: 0.6,
    feintChance: 0.3, flankChance: 0.75,
    settleMs: 110, recoverMs: 260, swingsPerToken: [2, 3],
    separation: { rx: 60, rz: 24, strength: 0.8 },
    guard: { baseScale: 1, spamHits: 3, spamWindowMs: 1200, spamScale: 1.25 },
    heavyScale: 1.2, heavyWindupMs: 0, heavyRecoverMs: 0,
    priority: 120,
  },
  berserker: {
    slotX: 0.78, slotDepth: 14,
    holdRange: [120, 160], holdDepth: 30,
    strafeMs: 650, strafeDepth: 18, strafePace: 0.6,
    feintChance: 0.3, flankChance: 0.1,
    settleMs: 120, recoverMs: 650, swingsPerToken: [2, 3],
    separation: { rx: 46, rz: 18, strength: 0.35 }, // (shoulders through his own men)
    guard: { baseScale: 0.25, spamHits: 99, spamWindowMs: 1200, spamScale: 1 },
    heavyScale: 1.7, heavyWindupMs: 150, heavyRecoverMs: 250,
    priority: 80, // (first in when a token frees up)
  },
  hound: {
    slotX: 1, slotDepth: 0,
    holdRange: [170, 230], holdDepth: 40,
    strafeMs: 700, strafeDepth: 30, strafePace: 0.6,
    feintChance: 0, flankChance: 0,
    settleMs: 0, recoverMs: 300, swingsPerToken: [1, 1], // (one lunge, then it peels back out)
    separation: { rx: 56, rz: 22, strength: 0.8 },
    guard: { baseScale: 0, spamHits: 99, spamWindowMs: 1200, spamScale: 0 },
    heavyScale: 1, heavyWindupMs: 0, heavyRecoverMs: 0,
    priority: 40,
  },
  houndmaster: {
    slotX: 0.9, slotDepth: 0,
    holdRange: [190, 240], holdDepth: 24,
    strafeMs: 1000, strafeDepth: 22, strafePace: 0.45,
    feintChance: 0.1, flankChance: 0,
    settleMs: 200, recoverMs: 500, swingsPerToken: [1, 2],
    separation: { rx: 64, rz: 26, strength: 0.6 },
    guard: { baseScale: 0.6, spamHits: 3, spamWindowMs: 1200, spamScale: 1.6 },
    heavyScale: 1, heavyWindupMs: 0, heavyRecoverMs: 0,
    priority: 0,
    // he keeps his distance: a hero this close and he backs off, up to retreatMs at a time
    // (then he fights; retreatCoolMs before he backs off again)
    retreatInside: 115, retreatMs: 1100, retreatCoolMs: 1600,
  },
  ranged: {
    // never takes a melee token; holds its own band (data/bowmanEnemy.js BOWMAN.range,
    // data/gatesEnemies.js ARBALEST.range), squares up on the hero's depth line and shoots.
    ranged: true,
    slotX: 1, slotDepth: 0,
    holdRange: [0, 0], holdDepth: 30,
    strafeMs: 1000, strafeDepth: 0, strafePace: 0.5,
    feintChance: 0, flankChance: 0,
    settleMs: 0, recoverMs: 300, swingsPerToken: [1, 1],
    separation: { rx: 60, rz: 26, strength: 0.8 },
    guard: { baseScale: 0.5, spamHits: 99, spamWindowMs: 1200, spamScale: 1 },
    heavyScale: 1, heavyWindupMs: 0, heavyRecoverMs: 0,
    priority: 0,
    // a hero inside this (x his kind's tooClose) and he backs away; only cornered does he
    // stand and kick or club
    backOff: 1.6,
  },
};

// Which archetype each enemy kind fights as (anything not listed: soldier).
export const KIND_PROFILE = {
  grunt: 'soldier', thrall: 'soldier', siegeguard: 'soldier', warden5: 'soldier', ironclad: 'soldier',
  butcher: 'soldier', stalker: 'soldier', penitent: 'soldier', ghoul: 'soldier', gladiator: 'soldier',
  berserker: 'berserker', stonebreaker: 'berserker', crusher: 'berserker', executioner: 'berserker',
  ironbound: 'ironbound',
  hound: 'hound',
  bowman: 'ranged', arbalest: 'ranged',
};
// A boss in a look of his own fights as that look's archetype (stage/Stage.js makeBoss `look`).
export const LOOK_PROFILE = { twin: 'twin', houndmaster: 'houndmaster', orsk: 'berserker', forgemaster: 'berserker' };

// The tick copies of every *Ms number (what the brains actually count).
for (const p of Object.values(PROFILES)) {
  p.strafeT = ticks(p.strafeMs);
  p.settleT = ticks(p.settleMs);
  p.recoverT = ticks(p.recoverMs);
  p.guard.spamWindowT = ticks(p.guard.spamWindowMs);
  if (p.retreatMs) { p.retreatT = ticks(p.retreatMs); p.retreatCoolT = ticks(p.retreatCoolMs); }
}
DIRECTOR.swingGapT = ticks(DIRECTOR.swingGapMs);
DIRECTOR.grantGapT = ticks(DIRECTOR.grantGapMs);
DIRECTOR.retargetT = Math.max(1, ticks(DIRECTOR.retargetMs));
DIRECTOR.approachTimeoutT = ticks(DIRECTOR.approachTimeoutMs);

export function profileFor(stats) {
  const id = (stats.look && LOOK_PROFILE[stats.look]) || KIND_PROFILE[stats.id] || 'soldier';
  return PROFILES[id];
}

// At load (data/enemies.js, after every kind is in): a berserker's heavy blows get the
// longer, readable wind-up and the longer recovery (his punish window). Each kind gets its
// own copy of the move, so a soldier sharing the move keeps his.
export function installProfiles(ENEMIES) {
  for (const e of Object.values(ENEMIES)) {
    const p = profileFor(e);
    if (!p.heavyWindupMs && !p.heavyRecoverMs) continue;
    const moves = { ...e.moves };
    for (const k of ['heavy', 'charge']) {
      const m = moves[k];
      if (!m || typeof m.startup !== 'number') continue;
      const add = ticks(p.heavyWindupMs);
      moves[k] = {
        ...m, startup: m.startup + add, recovery: m.recovery + ticks(p.heavyRecoverMs),
        chains: m.chains?.map((c) => ({ ...c, from: c.from + add, to: c.to + add })),
      };
    }
    e.moves = moves;
  }
}
