// stageMine.js — THE CAMPAIGN, LEVEL 3: HOLLOW MOUNTAIN (docs/campaign/plan.md). The pass
// is buried, so the Oath Keepers follow the convoy's tracks under the mountain, into the
// old mine where the Ashen King works his captives to death. Torchlit rock, cold blue
// water, iron. Everything here is drawn in code (view/MineView.js, view/CrusherView.js);
// the painted art is requested in docs/campaign/art-levels-1-2.md.
//
// Same format as data/stageWood.js. New here: terrain blocks with a `tag` that a prop's
// `opens` takes away (a portcullis raised by its counterweight, a fall of rock dug out:
// Stage.openWay), the collapse (hazard 'collapse': a front of falling rock that chases you),
// falling rocks (beam hazards with `look: 'rock'`) and a war machine (`crusher`), a regular
// enemy here: it comes on five times, twice in pairs.
// Built for the weakest jumper, walking, no upgrades (ups of 85 at most, gaps of 60 at
// most); a test walks it with every hero.
//
// THE ROUTE
//   I   THE MINE MOUTH        the old mine road; the others go ahead down a side gallery; the
//                             convoy's guards at the cart rails
//   II  THE WORKINGS          captives chained to posts at the ore face, their overseers:
//                             strike the shackles. A shrine
//   III THE LIFT SHAFT        up the old workings onto a gallery over the shaft, planks over the
//                             drop; a lift to a high ledge (optional: a boy left up there); down
//                             to a portcullis chained to its counterweight: break the chain
//   IV  THE UNDERGROUND RIVER stepping stones over cold black water, a log over the second
//                             channel; THE CHAIN WARDEN on the far bank
//   V   THE CRUSHER HALL      a shrine; the furnace vents; two Ore Crushers at once
//   VI  THE COLLAPSE          the mine coming down behind you, a wall of rock spikes: run, over
//                             planks, over a spur of rock, under falling rock
//   VII THE BROKEN GALLERY    still running: up onto the old gallery and pillar to pillar over the
//                             drop, the rotten ones giving way
//   VIII THE LAST LEAP        through a rain of rock, over the chasm on planks that climb to the
//                             far bank; dig out the escape passage (the miners inside)
//   IX  THE FAR SIDE          daylight on the mountain's far face; the saved gather; on

const FULL = { z0: 282, z1: 520 };
// The chase's wall of rock (Nick 2026-11-28: "real stakes"): one constant speed the whole way
// (no lurching; see `leash` for a man who outruns it), and it kills whoever it touches: he bursts under it
// and rises again at the stretch's checkpoint (Stage.updateCollapse / crushUnder).
// `leash` (Nick 2026-12-27, "didn't see the wall until the end"): a sprinting hero left the
// wall far off the screen behind him, so it never falls more than this many px behind the
// hindmost hero; when he outruns it, it eases up to his pace (never jumps), its spikes always
// in view at the left of the screen. A walker never outruns it, so for him it's unchanged.
const WALL = { speed: 150, steady: true, lethal: true, leash: 380 };

export const STAGE_MINE = {
  // THE TRAVELLING TRADER waits here at the start (data/shop.js; Nick 2026-12-27)
  trader: { x: 380, z: 300 },
  id: 'hollowMountain',
  name: 'HOLLOW MOUNTAIN',
  chapter: 'III',
  next: { id: 'shatteredAscent', name: 'THE SHATTERED ASCENT', chapter: 'IV' },
  doneTitle: 'OUT OF THE MOUNTAIN',
  width: 11700,
  theme: 'mine',
  tall: true,
  castle: { x: 760, scale: 0.8, detail: 0.6 }, // (seen only from the far side, at the end)
  music: 'caves', // (core/Music.js)
  ambience: { key: 'caveAmbience', volume: 0.6, label: 'CAVE' }, // looped all through the level (core/LevelAmbience.js)
  companions: { leaveAfter: 'opening', meet: 11100, farewell: 'daylight' },

  sections: [
    {
      id: 'mouth', ground: 'm-mouth', groundFade: 160, name: 'THE MINE MOUTH', x0: 0, x1: 1300,
      spawn: { x: 150, z: 440 },
      objective: 'Follow the tracks into the mountain',
      hint: 'Hop the ore cart',
      fightAt: 860,
      waves: [['grunt', 'grunt', 'stalker', 'bowman'], ['butcher:overseer', 'grunt', 'stalker']], // (an overseer; the Crusher is only heard here, pounding deeper in)
      props: [
        { kind: 'crate', x: 1180, z: 480, drop: 'health' },
        { kind: 'barrel', x: 420, z: 300, drop: null },
      ],
      hazards: [],
    },
    {
      id: 'workings', ground: 'm-workings', groundFade: 160, name: 'THE WORKINGS', x0: 1300, x1: 2800,
      spawn: { x: 1360, z: 440 },
      objective: 'Strike the shackles',
      hint: 'Break the posts they are chained to. Mind the rails: jump the carts',
      fightAt: 1600,
      waves: [['grunt', 'crusher', 'grunt', 'grunt', 'arbalest'], ['crusher', 'crusher', 'stalker'], ['ghoul', 'butcher:overseer', 'ghoul', 'crusher', 'ghoul']], // (a Crusher, then two; then the overseer and the ghouls up out of the deep shafts. No thralls: they're the Iron Gates')
      props: [
        { kind: 'shackle', tag: 'tobin', x: 1900, z: 300, drop: null },
        { kind: 'shackle', tag: 'hilde', x: 2160, z: 300, drop: null },
        { kind: 'shackle', tag: 'miners', x: 2440, z: 300, drop: null },
        { kind: 'barrel', x: 2620, z: 490, drop: 'health' },
      ],
      hazards: [
        // the overseers knock the chocks out up the line: loaded ore carts down the rails at you
        // while the fight is on (jump clear, or knock them onto the rails: a cart smashes a man
        // apart). z 357: between the two rails painted on the floor (ground_workings: z ~334
        // and ~380, measured in game 2026-12-27), so it runs on them. Stage.updateStampede,
        // view/OreCarts.js
        { type: 'stampede', look: 'cart', during: 'fight', x0: 1250, x1: 2850, z: 357, d: 46, dir: -1, count: 1, speed: 9, reach: 60, period: 380, warn: 110, phase: 150 },
      ],
      rest: { x: 2700, z: 320, kind: 'oath' },
    },
    {
      id: 'shaft', ground: 'm-shaft', groundFade: 160, name: 'THE LIFT SHAFT', x0: 2800, x1: 4300,
      spawn: { x: 2860, z: 440 },
      objective: 'Raise the portcullis',
      hint: 'Break the counterweight\'s chain to raise the gate',
      fightAt: 3860,
      waves: [['grunt', 'stalker', 'grunt', 'bowman'], ['butcher:overseer', 'ghoul']],
      props: [ { kind: 'chest', x: 3280, z: 264, drop: null },
        // the counterweight: its chain holds the portcullis down (`opens` the terrain tagged
        // 'portcullis')
        { kind: 'counterweight', tag: 'counterweight', x: 3950, z: 300, opens: 'portcullis', drop: null },
        { kind: 'crate', x: 3900, z: 490, drop: 'mana' },
      ],
      hazards: [],
    },
    {
      id: 'river', ground: 'm-river', groundFade: 160, name: 'THE UNDERGROUND RIVER', x0: 4300, x1: 5800, water: 1,
      spawn: { x: 4360, z: 440 },
      objective: 'Kill the Chain Warden',
      hint: 'Stepping stones: tap jump from stone to stone. Jump the Warden\'s hook',
      fightAt: 5260,
      waves: [['crusher', 'stalker', 'grunt']],
      props: [ { kind: 'chest', x: 5480, z: 264, drop: null },{ kind: 'barrel', x: 5700, z: 300, drop: 'health' }],
      hazards: [
        // the Warden's hook on its chain: thrown down the lane, hauls a hero in hand over hand
        // (jump it, or step out of its line; faster in his rage). stage/WardenHook.js
        { type: 'hook', x: 5400, z: 400 },
      ],
      // the keeper of the chains: the Ghoul's kind, grown into the mine's jailer
      boss: {
        type: 'ghoul', look: 'warden', name: 'The Chain Warden', health: 5.2, damage: 1.1, size: 1.12, grow: 1.2, // (Nick, 2026-11-28: 20% bigger, double health) (his own painted strips: a head over the ghouls)
        entrance: { from: 140, to: 320, speed: 66, stepEvery: 30, awe: 20 },
        // beaten: his crimes and his sentence (stage/Sentence.js)
        sentence: {
          speaker: 'WARDEN',
          crimes: [
            'You chained our people in the dark and worked them for the King\'s iron.',
            'You whipped the old until they fell, and left them where they fell.',
          ],
          last: 'Every chain in this mountain is mine. Even now.',
          silent: true, // (asked for his last words, he says nothing)
        },
        phases: [
          { id: 'chains', at: 0.5, rage: true, adds: ['ghoul', 'grunt'], damage: 1.2, speed: 1.15 },
        ],
      },
    },
    {
      id: 'crusher', ground: 'm-hall', groundFade: 160, name: 'THE CRUSHER HALL', x0: 5800, x1: 7300,
      spawn: { x: 5860, z: 440 },
      objective: 'Wreck the Ore Crushers',
      hint: 'Iron does not flinch: hit it between its blows. Burst the steam pipe on them',
      fightAt: 6150,
      waves: [['grunt', 'grunt', 'stalker', 'arbalest'], ['crusher', 'crusher', 'grunt', 'bowman']],
      props: [ { kind: 'chest', x: 7090, z: 264, drop: null },
        { kind: 'crate', x: 7200, z: 480, drop: 'health' },
        // the furnace's steam main along the back of the hall: burst it and the steam scalds the
        // lane in front of it from then on (lure them in front of it)
        { kind: 'steammain', tag: 'steammain', x: 6620, z: 296, drop: null },
      ],
      hazards: [
        { type: 'fire', look: 'steam', pipe: true, when: 'broken:steammain', x: 6620, z: 345, w: 320, d: 70, phase: 40 },
        // the hall's steam vents: the furnace's boiler blowing off through the floor grates (fire
        // on the ground is the village's; here it scalds: hiss and wisps, then a white jet)
        // (both off the rails painted across the hall's floor, z 355-403: Nick 2026-11-28)
        { type: 'fire', look: 'steam', x: 6400, z: 485, w: 110, d: 60, phase: 0 },
        { type: 'fire', look: 'steam', x: 6850, z: 470, w: 110, d: 60, phase: 105 },
      ],
      rest: { x: 5900, z: 320, kind: 'oath' },
    },
    // ---- THE CHASE (VI-VIII): the mine coming down behind you, a wall of rock spikes that
    // never stops and never slows (WALL): touch it and you die. Three stretches, each a
    // checkpoint; the wall picks up where it was when you run into the next one
    // (Stage.updateCollapse). Planks that give way, a broken gallery of pillars over the
    // drop, a gauntlet of falling rock, and a last leap over the chasm to the passage.
    {
      id: 'collapse', ground: 'm-collapse', groundFade: 160, name: 'THE COLLAPSE', x0: 7300, x1: 8600,
      spawn: { x: 7380, z: 440 },
      objective: 'Run! Outrun the falling mountain',
      hint: 'Do not stop. The rock will not',
      waves: [],
      props: [],
      hazards: [
        { type: 'collapse', x0: 7200, to: 8900, ...WALL },
        { type: 'beam', look: 'rock', x: 7560, z: 420, w: 80, d: 80, period: 170, warn: 70, phase: 60 },
        { type: 'beam', look: 'rock', x: 7980, z: 360, w: 80, d: 80, period: 150, warn: 60, phase: 120 },
        { type: 'beam', look: 'rock', x: 8230, z: 420, w: 90, d: 90, period: 140, warn: 60, phase: 10 },
        { type: 'beam', look: 'rock', x: 8460, z: 460, w: 80, d: 80, period: 160, warn: 60, phase: 90 },
      ],
    },
    {
      id: 'gallery', ground: 'm-collapse', groundFade: 160, name: 'THE BROKEN GALLERY', x0: 8600, x1: 9900,
      spawn: { x: 8680, z: 440 },
      objective: 'Run! Leap the broken gallery',
      hint: 'Pillar to pillar. The rotten ones fall away under you',
      waves: [],
      props: [],
      hazards: [
        { type: 'collapse', x0: 8500, to: 9900, ...WALL },
        { type: 'beam', look: 'rock', x: 8820, z: 420, w: 90, d: 90, period: 150, warn: 60, phase: 30 },
        { type: 'beam', look: 'rock', x: 9700, z: 415, w: 90, d: 100, period: 130, warn: 55, phase: 70 },
        { type: 'beam', look: 'rock', x: 9840, z: 400, w: 90, d: 100, period: 140, warn: 60, phase: 0 },
      ],
    },
    {
      id: 'leap', ground: 'm-collapse', groundFade: 160, name: 'THE LAST LEAP', x0: 9900, x1: 11000,
      spawn: { x: 9980, z: 440 },
      objective: 'Run! Over the chasm, dig out the passage',
      hint: 'Through the falling rock, over the chasm. Break the fallen rock at the end',
      waves: [],
      props: [
        // the escape passage, choked with fallen rock: the last miners are behind it
        { kind: 'rubble', tag: 'passage', x: 10820, z: 400, opens: 'passage', drop: null, dug: { from: 5, every: 75 },
          // (Nick 2026-12-27, "hard to tell anything": the thing you break was a small picture hidden
          // behind a second heap. Now it's ONE painting, the caved-in timbered passage filling the
          // lane, and a blow anywhere along its foot digs it: `reach`)
          reach: 155, art: { x: 10950, foot: 528, w: 420, depth: 283, cave: { x0: 10800, x1: 11760 } } }, // (break it once and the miners behind it dig from their side too: Stage.updateDiggers)
      ],
      hazards: [
        { type: 'collapse', x0: 9800, to: 10620, ...WALL },
        // the gauntlet: the roof coming down in a rain of rock
        { type: 'beam', look: 'rock', x: 10020, z: 340, w: 90, d: 90, period: 110, warn: 50, phase: 0 },
        { type: 'beam', look: 'rock', x: 10090, z: 450, w: 90, d: 90, period: 110, warn: 50, phase: 35 },
        { type: 'beam', look: 'rock', x: 10160, z: 380, w: 90, d: 90, period: 110, warn: 50, phase: 70 },
        { type: 'beam', look: 'rock', x: 10230, z: 470, w: 90, d: 90, period: 110, warn: 50, phase: 15 },
        // (and near whoever stops to dig at the passage: off to the back of the lane, not on the
        // dig spot itself, and slower, so it keeps you moving without being unfair; Nick 2026-11-28)
        { type: 'beam', look: 'rock', x: 10740, z: 305, w: 80, d: 70, period: 170, warn: 75, phase: 50 },
      ],
    },
    {
      id: 'far', ground: 'm-far', groundFade: 360, name: 'THE FAR SIDE', x0: 11000, x1: 11700,
      spawn: { x: 11060, z: 440 },
      objective: 'Out into the light',
      hint: '',
      waves: [],
      props: [],
      hazards: [],
    },
  ],

  // out onto the mountain's far face once the last words are said
  exit: { x: 11500, after: 'daylight' },

  terrain: [
    // ---- I THE MINE MOUTH: an ore cart on its rails to hop (or walk round), or to KICK (or
    // shoulder-smash) off down them into the Ashen: it smashes apart every man in its way
    // (Nick 2026-12-27, stage/KickCart.js). On the rails as painted on the mouth's floor: far
    // rail z ~334, near rail z ~380 (measured in game 2026-12-27; it stood off them, at 396).
    // Its painting stands with its wheels on the near rail (bottom at z1 + 4).
    { kind: 'block', look: 'orecart', tag: 'kickcart', kickCart: { rails: [334, 380] }, x0: 600, x1: 690, z0: 334, z1: 376, top: 40 },

    // ---- III THE LIFT SHAFT: up the old workings onto the gallery, planks over the shaft
    { kind: 'block', x0: 3000, x1: 3200, ...FULL, top: 70 },              // +70
    { kind: 'block', x0: 3200, x1: 3420, ...FULL, top: 140 },             // +70: the gallery
    { kind: 'pit', x0: 3420, x1: 3620, ...FULL },                        // the shaft
    { kind: 'crumble', x0: 3460, x1: 3520, z0: 350, z1: 470, top: 140, fall: 40, back: 200 }, // gap 40
    { kind: 'crumble', x0: 3565, x1: 3620, z0: 350, z1: 470, top: 140, fall: 40, back: 200 }, // gap 45
    { kind: 'block', x0: 3620, x1: 3760, ...FULL, top: 140 },             // the gallery goes on
    // (the lift up to the high ledge at the back: the optional rescue)
    { kind: 'lift', x0: 3650, x1: 3730, z0: 282, z1: 340, top: 140, move: { axis: 'top', range: 60, period: 260, phase: 0, ride: true } }, // (it carries you up while you stand on it)
    { kind: 'block', x0: 3540, x1: 3650, z0: 282, z1: 330, top: 200 },    // the high ledge (low enough that the camera keeps Pip in frame: at 225 his head was cut off, level 3 polish)
    { kind: 'block', x0: 3760, x1: 3840, ...FULL, top: 70 },              // down
    // the portcullis: iron, chained to its counterweight (gone once that's broken)
    { kind: 'block', tag: 'portcullis', mat: 'iron', x0: 4160, x1: 4190, ...FULL, top: 300 },

    // ---- IV THE UNDERGROUND RIVER: stones over the first channel, a log over the second
    { kind: 'pit', x0: 4500, x1: 4760, ...FULL },
    { kind: 'block', x0: 4550, x1: 4600, z0: 360, z1: 480, top: 20 },    // gap 50
    { kind: 'block', x0: 4655, x1: 4705, z0: 360, z1: 480, top: 20 },    // gap 55, then 55 to the bank
    { kind: 'pit', x0: 5000, x1: 5180, ...FULL },
    { kind: 'block', x0: 4980, x1: 5200, z0: 380, z1: 470, top: 10, mat: 'log' },

    // ---- VI THE COLLAPSE: a chasm with planks over it, then up over a spur of rock and down
    { kind: 'pit', x0: 7700, x1: 7900, ...FULL },
    { kind: 'crumble', x0: 7740, x1: 7800, z0: 350, z1: 480, top: 0, fall: 30, back: 160 }, // gap 40
    { kind: 'crumble', x0: 7845, x1: 7900, z0: 350, z1: 480, top: 0, fall: 30, back: 160 }, // gap 45
    { kind: 'block', x0: 8100, x1: 8180, ...FULL, top: 60 },              // +60
    { kind: 'block', x0: 8180, x1: 8330, ...FULL, top: 130 },             // +70: the spur
    { kind: 'block', x0: 8330, x1: 8400, ...FULL, top: 60 },              // down

    // ---- VII THE BROKEN GALLERY: up onto the old gallery, then pillar to pillar over the drop
    { kind: 'block', x0: 8780, x1: 8870, ...FULL, top: 70 },              // +70
    { kind: 'block', x0: 8870, x1: 9000, ...FULL, top: 140 },             // +70: the gallery
    { kind: 'pit', x0: 9000, x1: 9520, ...FULL },                         // the drop
    { kind: 'block', x0: 9050, x1: 9110, z0: 350, z1: 480, top: 140 },    // gap 50
    { kind: 'crumble', x0: 9165, x1: 9220, z0: 350, z1: 480, top: 140, fall: 26, back: 180 }, // gap 55
    { kind: 'block', x0: 9275, x1: 9335, z0: 350, z1: 480, top: 140 },   // gap 55
    { kind: 'crumble', x0: 9390, x1: 9445, z0: 350, z1: 480, top: 140, fall: 26, back: 180 }, // gap 55
    { kind: 'block', x0: 9500, x1: 9640, ...FULL, top: 140 },             // gap 55: the far end
    { kind: 'block', x0: 9640, x1: 9740, ...FULL, top: 70 },              // down

    // ---- VIII THE LAST LEAP: the rain of rock, then the chasm on planks that climb to the far
    // bank, and the choked passage
    { kind: 'pit', x0: 10400, x1: 10660, ...FULL },
    { kind: 'crumble', x0: 10450, x1: 10505, z0: 350, z1: 480, top: 0, fall: 24, back: 160 },   // gap 50
    { kind: 'crumble', x0: 10560, x1: 10610, z0: 350, z1: 480, top: 40, fall: 24, back: 160 },  // gap 55, +40
    { kind: 'block', x0: 10660, x1: 10740, ...FULL, top: 40 },            // gap 50: the far bank
    { kind: 'block', tag: 'passage', mat: 'rubble', drawnBy: 'prop', x0: 10880, x1: 10950, ...FULL, top: 320 },
  ],

  // Each climb as ONE painting (view/TerrainView.js drawClimbs), wired and waiting for its art:
  // assets/env/mine/<art>.png on magenta, laid over exactly this rectangle of the world, in place
  // of the ledges, faces and drops inside it (they're baked from the level's own floors till
  // then). The prompts and the outlines to paint to: docs/art-prompts-round2-levels.md,
  // tools/climb-guides.mjs. Move a ledge and its painting must be done again.
  climbs: [
    { art: 'climb_shaft', x0: 2880, x1: 3960, y0: 40, y1: 580 },
    { art: 'climb_spur', x0: 7980, x1: 8520, y0: 40, y1: 580 },
    { art: 'climb_gallery', x0: 8640, x1: 9900, y0: 40, y1: 580 },
  ],

  // torches on the walls marking the way
  lanternLight: { color: 0xffb050, r: 290, k: 0.9 },
  lanterns: [
    { x: 500, z: 290 }, { x: 1500, z: 290 }, { x: 2700, z: 290 }, { x: 3200, z: 290 }, { x: 4140, z: 290 },
    { x: 4900, z: 290 }, { x: 5900, z: 290 }, { x: 7300, z: 290 }, { x: 8000, z: 290 }, { x: 8800, z: 290 },
    { x: 9700, z: 290 }, { x: 10360, z: 290 }, { x: 10780, z: 290 },
  ],

  // lantern posts standing about as scenery (data/lanternPosts.js, view/LanternView.js; ChatGPT
  // 2026-12-08, Nick: "add a few more ... for each map"): the slavers' ember lanterns off the
  // pit-props, and on chains from iron tripods
  lanternPosts: [
    { look: 'minePitprop', x: 900, z: 300 },              // the mine's mouth
    { look: 'mineTripod', x: 1150, z: 300 },              // the mouth, before the workings
    { look: 'minePitprop', x: 6330, z: 300, flip: true }, // the crusher hall
    { look: 'mineTripod', x: 6950, z: 300 },              // the crusher hall, past the steam main
    { look: 'minePitprop', x: 9580, z: 300 },             // the gallery, on the far side of the pit
  ],

  // the dead (view only): worked to death and left where they fell
  bodies: [{ x: 1100, z: 480, pose: 1 }, { x: 2000, z: 500, pose: 0 }, { x: 3900, z: 330, pose: 2 }, { x: 5500, z: 480, pose: 1 }],

  npcs: [
    {
      id: 'tobin', name: 'Old Tobin', x: 1900, z: 312, pose: 'chained', rescue: 'wreckage', tag: 'tobin',
      flee: { x: 1400, z: 480 }, gather: { x: 11490, z: 360 }, gatherPose: ['wave'],
    },
    {
      id: 'hilde', name: 'Hilde', x: 2160, z: 312, pose: 'chained', rescue: 'wreckage', tag: 'hilde',
      flee: { x: 1400, z: 400 }, gather: { x: 11600, z: 392 }, gatherPose: ['wave'],
    },
    {
      id: 'miners', name: 'the chained miners', x: 2440, z: 312, pose: 'chained', group: true, rescue: 'wreckage', tag: 'miners',
      flee: { x: 1400, z: 330 }, gather: { x: 11560, z: 312 },
    },
    // (optional: left on the high ledge when the lift was cut; reach him)
    { id: 'pip', name: 'Pip', art: 'pip', x: 3600, z: 300, pose: 'child', rescue: 'reach', flee: null, gather: { x: 11540, z: 448 } },
    // behind the fallen rock in the escape passage: Bram (Hilde's man, "tell Bram I'm alive") and
    // two more of the mine's own, painted like the chained men, not the village folk (Nick,
    // 2027-01-01: the end of the level "looks random and not cohesive": three bright outlined
    // villagers in front of the grey miners). keepCrowd: these three, not a deal from data/folk.js
    {
      id: 'passage', name: 'the miners in the passage', x: 10990, z: 400, pose: 'group', rescue: 'wreckage', tag: 'passage',
      crowd: ['prisoner-bram', 'miner', 'miner-old'], keepCrowd: true,
      flee: { x: 11680, z: 420 }, gather: { x: 11680, z: 420 },
    },
  ],

  story: [
    {
      id: 'opening', on: 'start', hold: true, delay: 150,
      lines: [["ORYN", "The old mine. The tracks go in, and nothing comes out."], ["VEXA", "A side gallery. Oryn and I will find another way."], ["RURIK", "We will follow the tracks. Whoever they chained down here comes out."]],
    },
    { id: 'pounding', at: 700, calm: true, lines: [['RURIK', 'Hear that? Something big, deeper in. Pounding the rock.']] },
    { id: 'hammers', at: 1440, lines: [] },
    { id: 'tobin', on: 'rescued:tobin', lines: [["TOBIN", "Oathkeepers! By the GODS! Bless you!"]] },
    { id: 'hilde', on: 'rescued:hilde', lines: [["HILDE", "You came for us. Tell Bram I'm alive, if he still is."]] },
    { id: 'miners', on: 'rescued:miners', lines: [['MINER', 'Out, lads! Toward the light, and don\'t stop!']] },
    { id: 'shaft', at: 2900, calm: true, lines: [['VEXA', '(echoing from far off) The gate below hangs on a counterweight. Break the chain!']] },
    { id: 'pipCry', at: 3150, lines: [['PIP', 'HEEELP!']] }, // (Nick, 2026-12-13: all Pip says)
    { id: 'pip', on: 'rescued:pip', lines: [] },
    { id: 'river', at: 4400, calm: true, lines: [['ORYN', '(from the dark) There\'s a river under the mountain. Fall in and it keeps you.']] },
    { id: 'warden', on: 'boss:river', lines: [["WARDEN", "Every chain in this mountain is mine. The ones who drop go up to the Keep's forge... and come back ASHEN."]] },
    { id: 'wardenChains', on: 'phase:river:chains', lines: [['WARDEN', 'Up, ghouls! Drag them to the water!']] },
    { id: 'hall', at: 5880, calm: true, lines: [['ORYN', '(from above) Something big in the next hall. Kneel at the shrine. You\'ll need it.']] },
    { id: 'crusher', at: 6150, lines: [['OVERSEER', 'Stoke the furnace! Let them meet the Crushers!']] },
    {
      id: 'collapse', on: 'clear:crusher', calm: true,
      lines: [['RURIK', 'The roof\'s coming down. Run!']],
    },
    { id: 'gallery', at: 8720, lines: [['RURIK', 'The gallery\'s broken! Jump, and don\'t look down!']] },
    { id: 'leap', at: 10000, lines: [['VOICE', '(the whole mountain groaning) It\'s all coming down! Faster!']] },
    { id: 'passageCry', at: 10300, lines: [['VOICE', 'Here! Behind the rocks! We\'re trapped!']] },
    { id: 'passage', on: 'rescued:passage', lines: [['MINER', 'Daylight! I see daylight! Go, go!']] },
    { id: 'gathered', at: 11160, calm: true, if: 'rescued:tobin', lines: [["TOBIN", "Thank you, Oathkeepers. We are only here because of you."]] },
    {
      id: 'daylight', at: 11300, calm: true, hold: true,
      lines: [
        ['VEXA', 'Daylight. And there, across the gorge... the Black Keep.'],
        ['ORYN', 'A lantern up on the goat path. Nicholas. The stubborn old goat kept his word.'],
        ['VEXA', 'The convoy took the cliff road. Only the cliffs stand between us and his gates.', { unless: 'saved:convoy' }],
        ['VEXA', 'The cliff road is all that stands between us and his gates.', { if: 'saved:convoy' }],
        ['RURIK', 'Then we climb. He\'s running out of mountain.'],
      ],
    },
  ],

  // the third castle cutaway, after the level (scenes/CutawayScene.js)
  cutaway: 'collapse',
};
