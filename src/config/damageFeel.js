// damageFeel.js — EVERY NUMBER for how a hero takes hits, wins health back and earns magic
// (Nick, 2026-12-24: "improve when main characters take hits and damage, as well as the
// health and magic bar... challenging, rewarding, fun, and more strategic").
// The rules live in combat/Vitality.js; the bars in scenes/HUDScene.js; the screen edges and
// heartbeat in view/VitalityFX.js. Change a number here and nothing else needs touching.
// Times are in frames (60 a second) unless the name says ms.

export const DAMAGE_FEEL = {
  // HOW HARD (Nick, 2026-12-25: "the game needs to be more difficult, still have too much HP"):
  // every enemy blow and arrow that lands on a hero does this much more. 1.4 = a hero lasts
  // about 70% as long as before. (Traps keep their own share of his health.)
  incoming: 1.4,

  // THREE HITS AND DEAD (Nick, 2026-12-27: "make the game much harder, im about to add items
  // that will help, 3 hits and dead"): every clean enemy blow or arrow on a hero takes this
  // share of his full health, whatever hit him and however strong he is (a heavy or a boss's
  // blow no less). `mercy`: frames he can't be touched after one lands, so a flurry can't
  // take all three in a split second. Off in the practice yard. (Traps, fire and falls keep
  // their own shares.) on: false brings back the old damage (incoming, below).
  lethalHits: {
    on: true,
    hits: 3,
    mercy: 40,
    practice: false,
  },

  // WIN IT BACK: part of every blow a hero takes stays on his health bar as a dark red chunk.
  // Strike back while it's there and each clean hit wins some of it back; let it sit and it
  // drains away.
  rally: {
    on: true,
    share: 0.5,          // of the health a blow takes that can still be won back
    hold: 180,           // frames the chunk waits (3 s) before it starts to drain
    drainPerSec: 0.08,   // then it drains this share of max health a second
    perDamage: 0.7,      // a clean hit wins back this much per point of damage it does...
    perHitFlat: 0.015,   // ...plus this share of max health...
    perHitCap: 0.08,     // ...but never more than this share of max health from one hit
    perKill: 0.06,       // a kill wins back this share of max health on top
  },

  // BREAK FREE: caught in hitstun (or a broken guard), hold BLOCK and press ATTACK to blast
  // free. Every man close by is thrown off; it costs a share of the hero's magic.
  breakaway: {
    on: true,
    cost: 0.5,           // share of max magic it costs (not enough magic, no break free)
    pressWindow: 6,      // frames an attack press counts for while held in a stun
    radius: 175,         // px either side of him the blast reaches
    depth: 70,           // px up and down the lane
    push: 460,           // how hard men are thrown off (px/s), and how high
    lift: 300,
    damage: 6,           // a little damage (never a kill)
    bossPush: 160,       // a boss is only shoved back a step
    iframes: 30,         // the hero can't be touched for this long after
    states: ['hitstun', 'guardBreak', 'stagger'],
  },

  // MAGIC FROM FIGHTING: magic comes from fighting well as well as on its own over time.
  // (shares of the hero's max magic)
  mana: {
    on: true,
    perHit: 0.04,        // each clean hit he lands
    perKill: 0.08,       // each kill
    perParry: 0.15,      // each blow he parries
    hero: { warrior: 1, rogue: 1, mage: 0.4 }, // (Oryn's staff already refills him on melee)
  },

  // HITS YOU CAN FEEL (and fair ones): a light blow makes a hero flinch (a shorter stun), a
  // heavy one staggers him (a longer one, pushed further). A string of blows landing one after
  // another hurts a little less each time, so a crowd can't beat him from full to nothing.
  hits: {
    lightBelow: 0.06,    // a blow under this share of max health is light...
    lightStun: 0.6,      // ...and stuns him this much as long
    heavyFrom: 0.15,     // a blow from this share up is heavy...
    heavyStun: 1.25,     // ...stuns him this much longer
    heavyPush: 1.4,      // ...and knocks him this much further
    stringWindow: 50,    // frames between blows that still count as one string
    stringStep: 0.1,     // each blow in a string does this much less...
    stringFloor: 0.7,    // ...down to this share
  },

  // LAST STAND: once per checkpoint, a blow that would kill a hero leaves him on 1 health,
  // with a moment nobody can touch him.
  lastStand: {
    on: false,           // (off with three hits and dead: it would make it four)
    iframes: 75,
  },

  // LOW HEALTH: under this share the screen's edges pulse red and a heartbeat sounds
  // (faster the lower he is). A big blow flashes the edges red.
  low: {
    below: 0.25,
    vignette: 0.55,      // how strong the edges get at the very bottom
    beatMs: [900, 520],  // heartbeat gap at the threshold, and at 1 health
    volume: 0.5,
    bigHitFlash: 0.12,   // a blow taking this share of max health or more flashes the edges
  },

  // HURT IN THE LEVEL: under this share a hero looks hurt where he stands (no blood on him):
  // he breathes hard, hunches, winces now and then, and drops of blood fall at his feet. The
  // world drains of colour and goes muffled as he nears death.
  hurt: {
    below: 0.4,
    breath: 0.022,       // how much his chest heaves (share of his height) at the very bottom
    hunchDeg: 3,         // how far he leans over
    winceMs: [3200, 1600], // gap between winces at the threshold and at 1 health
    dripBelow: 0.3,      // drops of blood fall below this share...
    dripMs: 700,         // ...one every this often
    drainBelow: 0.3,     // colour drains below this share...
    drain: 0.55,         // ...to this much less colour at 1 health
    muffleBelow: 0.2,    // sound goes muffled below this share
    muffleHz: 900,       // how muffled at 1 health (Hz of the low-pass)
  },

  // THE HURT PORTRAIT by the bars: five faces, fresh to near death. A face for health above
  // each share (the last face below them all). A blow shows the next face for flinchMs.
  portrait: {
    stages: [0.8, 0.6, 0.4, 0.2],
    flinchMs: 380,
  },

  // THE BARS: a shake and a white flash when a hero is hit; notches on the magic bar at what
  // his spell and break free cost; the bar glows once he can afford his spell.
  bars: {
    shakePx: 4,
    shakeMs: 220,
    flashMs: 140,
    rallyColor: 0x7a0f12,
    pulseBelow: 0.34,    // the health and the iron round it throb red under this share (one hit left)
    trailHoldMs: 250,    // the pale trail waits this long after a loss before it runs down
    readyFlashMs: 160,   // the magic flashes when there's enough for his spell again
    notchColor: 0xfff1c0,
  },
};
