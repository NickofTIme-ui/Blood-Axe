// spriteStrips.js — Extra animation strips (ChatGPT-made, one pose per figure in a row)
// that are cut into frames at boot by view/stripImporter.js, plus the animations that
// use them. A strip that fails to load is simply skipped and the old animation stays.
//
// STRIP FIELDS
//   file     PNG, figures in one row on a plain black (or magenta: bg: 'magenta') background
//   frames   how many poses are in the strip
//   ref      which pose is "standing" for sizing (index, or a height in source px)
//   air      true = keep each pose's height above the ground (jumps, leaps)
//
// ANIMATION FRAMES are 'strip:index' (or plain numbers for the main sheet).
// Attack animations use { phases: { startup: [...], active: [...], recovery: [...] } }.

import { installRurikCombo } from './rurikComboArt.js';
import { installRurikComboPoses } from './rurikCombo.js';

export const CHARACTER_STRIPS = {
  ulric: {
    // walk2 sets the size; the others were drawn "same scale" so they borrow its scale
    // (crouched or tucked poses would otherwise be blown up to full standing height)
    walk2:   { file: 'assets/sprites/strips/ulric_walk2.png', frames: 12, align: 'median', ground: 'drawn' },
    // the same walk seen from other sides (view/Heading.js): U = from behind (walking
    // away, up the screen), D = from the front, UD / DD = three-quarter back / front
    walkU:   { file: 'assets/sprites/strips/ulric_walkU.png', frames: 8, align: 'median', ground: 'drawn' },
    walkD:   { file: 'assets/sprites/strips/ulric_walkD.png', frames: 8, align: 'median', ground: 'drawn' },
    walkUD:  { file: 'assets/sprites/strips/ulric_walkUD.png', frames: 9, align: 'median', ground: 'drawn' }, // (drawn with 9 poses)
    walkDD:  { file: 'assets/sprites/strips/ulric_walkDD.png', frames: 8, align: 'median', ground: 'drawn' },
    rollUp:  { file: 'assets/sprites/strips/ulric_roll_up2.png', frames: 6, ref: 0, target: 116 }, // seen from behind
    rollDown:{ file: 'assets/sprites/strips/ulric_roll_down2.png', frames: 6, ref: 0, target: 116 }, // headfirst dive at the camera
    kick:    { file: 'assets/sprites/strips/ulric_kick2.png', frames: 6, ref: 0, target: 116 }, // first pose = standing
    slash:   { file: 'assets/sprites/strips/ulric_slash.png', frames: 6, ref: 5, target: 116 },
    // 3-hit combo: cross left, return right, overhand (each strip's first pose = standing guard)
    combo1:  { file: 'assets/sprites/strips/ulric_combo1.png', frames: 5, ref: 0, target: 116 },
    combo2:  { file: 'assets/sprites/strips/ulric_combo2.png', frames: 5, scaleFrom: 'combo1' },
    combo3:  { file: 'assets/sprites/strips/ulric_combo3.png', frames: 5, scaleFrom: 'combo1' },
    cleave:  { file: 'assets/sprites/strips/ulric_cleave.png', frames: 6, scaleFrom: 'slash' },
    // hold-attack power thrust: two-handed charge-up (first pose = ready stance) and the
    // lunging thrust (last pose = ready stance)
    charge:  { file: 'assets/sprites/strips/ulric_charge.png', frames: 4, ref: 0, target: 116, ground: 'drawn' },
    thrust:  { file: 'assets/sprites/strips/ulric_thrust.png', frames: 6, ref: 5, target: 116, ground: 'drawn' },
    // stalking forward while fully coiled (played backwards when he backs off)
    // (every pose is the crouched, coiled stance: sized to match charge pose 4, ~89 px)
    chargeWalk: { file: 'assets/sprites/strips/ulric_chargewalk.png', frames: 8, ref: 0, target: 90, align: 'median', ground: 'drawn' },
    // the hero's charge (sprint): head down, blade back, cape streaming
    sprint:  { file: 'assets/sprites/strips/ulric_sprint.png', frames: 8, ref: 0, target: 94, align: 'median', ground: 'drawn' },
    // finishers (combat/Finisher.js), drawn on an invisible victim
    finThroat: { file: 'assets/sprites/strips/ulric_finthroat.png', frames: 8, ref: 0, target: 116, ground: 'drawn' },
    finImpale: { file: 'assets/sprites/strips/ulric_finimpale.png', frames: 8, ref: 7, target: 116, ground: 'drawn', wide: 70 },
    // KINGSFIRE / THE KING'S WRATH: ready, Oathkeeper raised, the roar, driven down, buried
    // (on one knee), wrenched free (last pose = standing tall)
    wrath:   { file: 'assets/sprites/strips/ulric_wrath.png', frames: 6, ref: 5, target: 116, ground: 'drawn' },
    // the RISING CLEAVE (J, J, K): ready, sinking low, the blade ripping up through the man,
    // high follow-through on his toes, recover (first pose = ready stance)
    launcher: { file: 'assets/sprites/strips/ulric_launcher.png', frames: 5, ref: 0, target: 116, ground: 'drawn' },
  },
};

// OATHKEEPER IN HIS HAND: Nick's repaint of the strips above with the blade of his blood.
// His look from the moment Elder Brann puts it in his hands at the end of level 1
// (data/stageVillage.js, the 'elder' scene; Progress.statsFor picks the sheet). Until then
// he carries his old sword (ulric). The wrath was painted with Oathkeeper already.
const OATH_DIR = 'assets/sprites/strips/oathkeeper/';
const REPAINTED = new Set(['walk2', 'walkU', 'walkD', 'walkUD', 'walkDD', 'rollUp', 'rollDown', 'kick', 'slash', 'combo1', 'combo2', 'combo3', 'cleave', 'charge', 'thrust', 'chargeWalk', 'sprint', 'finThroat', 'finImpale', 'launcher']);
CHARACTER_STRIPS.ulricOath = Object.fromEntries(Object.entries(CHARACTER_STRIPS.ulric).map(([name, s]) => (
  [name, REPAINTED.has(name) ? { ...s, file: OATH_DIR + s.file.split('/').pop() } : s]
)));
// Oathkeeper-only strips (ChatGPT, 16 Oct 2026): the moves that still came off his old
// main sheet (ulric.png: jump, air slash, block, Firebolt throw, hit, knockdown, getup),
// plus the Leap Smash and the Shoulder Smash, which borrowed other strips' poses. Each is
// sized on its standing pose like the others.
Object.assign(CHARACTER_STRIPS.ulricOath, {
  // ready, blade drawn back over the shoulder, coiled, the throw, follow-through, ready
  cast:      { file: OATH_DIR + 'ulric_cast.png', frames: 6, ref: 0, target: 116 },
  // ready, raising the guard, holding it, a hit on the guard
  block:     { file: OATH_DIR + 'ulric_block.png', frames: 4, ref: 0, target: 116 },
  // hit, hit again, knocked flying, lying, up on one knee, standing
  hurt:      { file: OATH_DIR + 'ulric_hurt.png', frames: 6, ref: 5, target: 116 },
  // crouch, high with the blade up, the chop, buried, wrenching it out, standing
  leapsmash: { file: OATH_DIR + 'ulric_leapsmash.png', frames: 6, ref: 5, target: 116 },
  // crouch, leap, top, falling, air wind-up x2, the air slash, follow-through (no standing
  // pose: painted at the Leap Smash's size, so it sizes from it)
  air:       { file: OATH_DIR + 'ulric_air.png', frames: 8, scaleFrom: 'leapsmash' },
  // the last stride, shoulder dropped, impact, driving through, the skid, ready
  shoulder:  { file: OATH_DIR + 'ulric_shoulder.png', frames: 6, ref: 5, target: 116 },
});

const seq = (strip, ids) => ids.map((i) => `${strip}:${i}`);

// RURIK'S SIZE, POSE TO POSE (Nick 2026-12-07 "shrinks a little" standing, 2026-12-08
// "shrinks when he runs too", 2026-12-20 "again the sizing of rurik from standing idle to
// swinging changes ... get everything tightened up"). One body size for every pose: the V3
// combo's (now V4, same size) (rurikCombo.js) and the repainted ready stance's (idleHD, rurikIdle.js), which
// are drawn as they are. Measured 2026-12-20 by laying each family's coil/ready pose over
// the sweep's first pose from the feet (heads, shoulders and stance width lined up): every
// older sheet (one compile scale, tools/compile-hero-hd.mjs) x1.30, the V2 painted swings and
// the grab/neck grip painted at their size x1.15. The sprint is folded forward and reads
// smaller beside his stance, so it gets 3% more. Grown from the feet (view/SpriteFighterView.js,
// eased across pose changes); the HD sheets are 2x, so even x1.34 draws at 0.67 of the
// texture: no blur. Left at 1: V3, idleHD, the throat cut and the hold painted with the man in
// it, the impale (lined up with the man). A sheet not listed (a new one) is drawn as it is:
// lay it over swingSweepV3 pose 0 before adding it.
// 'base' = the old main sheet (numbered frames) the old sword still uses for jumps, hits.
// HOW BIG HE IS (Nick 2026-12-22 "rurik is a giant now ... a big hero say 6 foot 5 but not
// gigantic"). The table below only makes his poses match each other, at the V3 combo's body
// size, and that left him about 155 world px tall mid-walk beside a 103 px grunt.
// RURIK_SIZE brings every pose down together, from the feet: about 127 px, a head over the
// (hunched) grunts and level with the gladiator. To resize him, change this one number.
// Skipped: the finishers that are lined up with, or painted with, the victim. They were never
// grown, so they already sit close to this size. Still sharp: the sheets are 2x.
export const RURIK_SIZE = 0.82;
// his walk's stride in world px: 290 sheet px of painted step (measured on the planted boots) at 2x sheets and his size (HERO_VISUAL_SCALE 1.05 x 1.05)
const WALK_STRIDE = Math.round(290 / 2 * 1.05 * 1.05 * RURIK_SIZE);
export const RURIK_SIZE_SKIP = (strip) => strip.startsWith('pair_') || ['finCut', 'finThroat', 'finImpale'].includes(strip);
const OLD_SCALE = 1.30;
const V2_SCALE = 1.15;
export const RURIK_SHEET_GROW = {
  base: OLD_SCALE,
  combo1: OLD_SCALE, combo2: OLD_SCALE, combo3: OLD_SCALE, slash: OLD_SCALE, cleave: OLD_SCALE,
  walk2: OLD_SCALE, walkU: OLD_SCALE, walkD: OLD_SCALE, walkUD: OLD_SCALE, walkDD: OLD_SCALE,
  sprint: 1.34, chargeWalk: OLD_SCALE, charge: OLD_SCALE, thrust: OLD_SCALE, launcher: OLD_SCALE,
  rollUp: OLD_SCALE, rollDown: OLD_SCALE, kick: OLD_SCALE, shoulder: OLD_SCALE, wrath: OLD_SCALE,
  cast: OLD_SCALE, block: OLD_SCALE, hurt: OLD_SCALE, leapsmash: OLD_SCALE, air: OLD_SCALE,
  swingCrossV2: V2_SCALE, swingReturnV2: V2_SCALE, swingChopV2: V2_SCALE, grab: V2_SCALE, neck: V2_SCALE,
};

export const ANIM_OVERRIDES = {
  ulric: {
    // heavy, lumbering, determined: slower cadence + a planted bob (SpriteFighterView)
    // idle: his ready stance, painted at the swings' size (data/rurikIdle.js), with smooth
    // eased breathing on top (SpriteFighterView)
    idle: { needs: ['idleHD'], frames: seq('idleHD', [0]), fps: 1, loop: true, breathe: true },
    // Continuous, distance-driven march; use every drawing without duplicate holds.
    // THE HERO STRUT (ChatGPT 2026-11-10, round 3: a true walk, feet low; docs/rurik-strut/).
    // Two steps of six poses: heel strike, weight down, the back foot lifting, passing, knee
    // forward, the reach (leg swung out ahead, about to land); then the other leg. The poses
    // were picked and ordered by hand from a 12-pose sheet plus two painted reach poses
    // (docs/rurik-strut/bake-*.json, tools/bake-walk-strip.py).
    // stride: world px per full cycle (the art's own is about 117; a touch more reads heavier);
    // keys: where each pose sits in the cycle, from how far the planted foot has slid back, so
    // the foot on the ground stays put while he moves over it (view/MarchCycle.js);
    // sink: an eased weight drop on each footfall (view/SpriteFighterView.js).
    // (the strut, kept for reference: replaced by the 8-pose walk below)
    // walk: { needs: ['walk2'], frames: seq('walk2', [0, 1, 2, 3, 4, 6, 7, 8, 9, 10]), fps: 11, loop: true, march: true, stride: 120, sink: 2.2, keys: [0, 0.092, 0.189, 0.282, 0.38, 0.5, 0.561, 0.614, 0.768, 0.88] },
    // THE WALK (ChatGPT 6.3 Astra; legs 22 Dec 2026, Nick: "the best ive seen from the footwork";
    // upper body swayed by code 26 Dec, data/rurikIdle.js; the 25 Dec walkV5 repaint was turned down). The legs were painted over a computed gait: twelve evenly spaced poses, the
    // foot on the ground sliding back at one speed, so no keys. stride is the ground the painted
    // foot covers in a cycle at his size on screen (290 sheet px): it follows RURIK_SIZE, or his
    // feet would slide. Art and tools: art/rurik-poses/v5-walk/, tools/rurik-poses/walk-guides.py.
    walk: { needs: ['walk12'], frames: seq('walk12', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), fps: 12, loop: true, march: true, stride: WALK_STRIDE, sink: 0.8 },
    walkU: { needs: ['walkU'], frames: seq('walkU', [0, 1, 2, 3, 4, 5, 6, 7]), fps: 11, loop: true, march: true },
    walkD: { needs: ['walkD'], frames: seq('walkD', [0, 1, 2, 3, 4, 5, 6, 7]), fps: 11, loop: true, march: true },
    walkUD: { needs: ['walkUD'], frames: seq('walkUD', [0, 1, 2, 3, 4, 5, 6, 7, 8]), fps: 11, loop: true, march: true },
    walkDD: { needs: ['walkDD'], frames: seq('walkDD', [0, 1, 2, 3, 4, 5, 6, 7]), fps: 11, loop: true, march: true },
    sprint: { needs: ['sprint'], frames: seq('sprint', [0, 1, 2, 3, 4, 5, 6, 7]), fps: 16, loop: true },
    dodgeUp: { needs: ['rollUp'], frames: seq('rollUp', [0, 1, 2, 3, 4, 5]) },
    dodgeDown: { needs: ['rollDown'], frames: seq('rollDown', [0, 1, 2, 3, 4, 5]) },
    // SHOULDER SMASH (sprint + J): the last strides into the plant, flat out through the men
    // (the charge's own poses, at double speed under the lean the view adds), then planted
    // back on his heels into the ready stance. (A painted strip, ulric_shoulder.png, would
    // replace this: docs/rurik-art-prompts.md.)
    shoulder: { needs: ['sprint', 'kick', 'combo1'], phases: { startup: seq('sprint', [6, 7]), active: seq('sprint', [0, 1, 2, 3, 4, 5, 6, 7]), recovery: [...seq('kick', [4, 4]), ...seq('combo1', [0])] } },
    // Sparta kick: short ready beat, a long coiled chamber (the recoil), then the drive
    kick: { needs: ['kick'], phases: { startup: seq('kick', [0, 1, 1, 1]), active: seq('kick', [2, 3]), recovery: seq('kick', [3, 4, 5]) } },
    // 1st tap: cross slash (high front -> low behind the back hip)
    light1: { needs: ['combo1'], phases: { startup: seq('combo1', [0, 1]), active: seq('combo1', [2, 3]), recovery: seq('combo1', [4]) } },
    // 2nd tap: the return (low behind -> up and across to the right)
    light2: { needs: ['combo2'], phases: { startup: seq('combo2', [0, 1]), active: seq('combo2', [2, 3]), recovery: seq('combo2', [4]) } },
    // 3rd tap: overhand
    light3: { needs: ['combo3'], phases: { startup: seq('combo3', [0, 1, 2]), active: seq('combo3', [3]), recovery: seq('combo3', [3, 4]) } },
    heavy: { needs: ['cleave'], phases: { startup: seq('cleave', [0, 1, 2, 2, 2, 3]), active: seq('cleave', [4]), recovery: seq('cleave', [4, 4, 5]) } },
    // charge: poses 1-3 by how long he's been loading (SpriteFighterView)
    charge: { needs: ['charge'], frames: seq('charge', [0, 1, 2, 3]) },
    // moving while charged: lingers on each foot's weight-down frame, like his walk
    chargeWalk: { needs: ['chargeWalk'], frames: seq('chargeWalk', [0, 1, 1, 2, 3, 4, 5, 5, 6, 7]) },
    // finisher poses keyed to the timeline frames (FINISHERS in combat/Finisher.js):
    // throat — reach in, grab, blade across at 24 (the slit), let him drop at 52
    // impale — coil, drive it in at 18, lift (pose 8, ChatGPT 2026-10-25), heave him up
    //          at 32 and hold him there (legs dangling), knee up with him still on the
    //          blade at 70 (9), kick him off it at 78 (10) (IMPALE in combat/Finisher.js).
    //          Poses 4 and 5 (overhead, knee-up with the sword high) hang him out of reach.
    fin_impale: { needs: ['finImpale'], keys: [[0, 'finImpale:0'], [13, 'finImpale:1'], [18, 'finImpale:2'], [24, 'finImpale:8'], [32, 'finImpale:3'], [70, 'finImpale:9'], [78, 'finImpale:10'], [96, 'finImpale:7']] },
    // throat (THROAT in combat/Finisher.js): reach, SEIZE at 9 (his fist in the man's hair),
    // the blade set, ripped across at 28, held, SHOVED off at 54, standing over him
    fin_throat: { needs: ['finThroat'], keys: [[0, 'finThroat:0'], [4, 'finThroat:1'], [16, 'finThroat:2'], [26, 'finThroat:3'], [30, 'finThroat:4'], [44, 'finThroat:5'], [52, 'finThroat:6'], [74, 'finThroat:7']] },
    // ...his own painted throat cut when it's in (data/throatArt.js): 0 the lunge, 1 the
    // seize (fist in his hair, yanking back, sword cocked), 2 the edge set under the chin,
    // 3 RIPPED across (full twist), 4 holding him as he bucks, 5 the shove, 6 the blood
    // flicked off the blade, 7 standing over him
    fin_throatCut: { needs: ['finCut'], keys: [[0, 'finCut:0'], [9, 'finCut:4'], [17, 'finCut:2'], [26, 'finCut:4'], [44, 'finCut:5'], [52, 'finCut:6'], [74, 'finCut:7']] },
    launcher: { needs: ['launcher'], phases: { startup: seq('launcher', [0, 1]), active: seq('launcher', [2, 3]), recovery: seq('launcher', [3, 4]) } },
    // Kingsfire (SpriteFighterView): the startup poses spread over the gathering, the
    // drive and the buried blade on the release, wrenched free at the end
    kingsfire: { needs: ['wrath'], phases: { startup: seq('wrath', [0, 1, 2]), active: seq('wrath', [3, 4]), recovery: seq('wrath', [5]) } },
    // launch off the rear foot, arms and blade driven fully out and HELD, then pull back
    thrust: { needs: ['thrust'], phases: { startup: seq('thrust', [0, 1]), active: seq('thrust', [2, 3, 3, 3]), recovery: seq('thrust', [3, 3, 4, 5]) } },
    // GRAB AND THROW (combat/Grab.js, SpriteFighterView grabFrame): 0 ready, 1 the lunge,
    // 2 hauling him in, 3 the heave, 4 the yoke, 5 the yoke mid-stride, 6 leaning back,
    // 7 the throw (data/grabArt.js; until his strip is in he borrows the nearest poses)
    grab: { needs: ['grab'], poses: seq('grab', [0, 1, 2, 3, 4, 5, 6, 7]) },
    // the bouncer's grip: 0 ready, 1 the clamp, 2-5 the frog-march, 6 wound up, 7 the shove
    neck: { needs: ['neck'], poses: seq('neck', [0, 1, 2, 3, 4, 5, 6, 7]) },
  },
};
// With Oathkeeper: the same moves, plus his own poses for what still came off the old sheet
// (each only once its strip is in: `needs`)
ANIM_OVERRIDES.ulricOath = {
  ...ANIM_OVERRIDES.ulric,
  // Firebolt: wind-up (draw back, coil), then the throw and the follow-through (SpriteFighterView
  // 'cast': two wind-up frames, then the rest across the recovery)
  cast: { needs: ['cast'], frames: seq('cast', [1, 2, 3, 4, 5]) },
  jump: { needs: ['air'], rise: seq('air', [1]), fall: seq('air', [3]), crouch: seq('air', [0]), peak: seq('air', [2]) },
  airAttack: { needs: ['air'], phases: { startup: seq('air', [4, 5]), active: seq('air', [6]), recovery: seq('air', [7]) } },
  block: { needs: ['block'], frames: seq('block', [2]), fps: 1, loop: true, raise: seq('block', [1]), impact: seq('block', [3]) },
  hitstun: { needs: ['hurt'], frames: seq('hurt', [0, 1]), fps: 8, loop: false },
  knockdown: { needs: ['hurt'], air: seq('hurt', [2]), lying: seq('hurt', [3]) },
  getup: { needs: ['hurt'], frames: seq('hurt', [4, 5]), fps: 1, spread: true },
  // Leap Smash (SpriteFighterView 'plunge'): hang, drop, buried, wrenched out, standing
  plunge: { needs: ['leapsmash'], up: seq('leapsmash', [0, 1]), down: seq('leapsmash', [2]), buried: seq('leapsmash', [3, 4, 5]) },
  shoulder: { needs: ['shoulder'], phases: { startup: seq('shoulder', [0, 1]), active: seq('shoulder', [2, 3]), recovery: seq('shoulder', [4, 5]) } },
  // the greatsword Sparta kick (Nick 2026-12-13): ready, coil back, knee to the chest, the locked
  // leg drives out at chest height with a war cry, follow through, stomp down
  kick: { needs: ['kick'], phases: { startup: seq('kick', [0, 1, 2, 2]), active: seq('kick', [3, 4]), recovery: seq('kick', [4, 4, 5]) } },
};

installRurikCombo(CHARACTER_STRIPS,ANIM_OVERRIDES);
installRurikComboPoses(ANIM_OVERRIDES); // (the third set replaces it where painted: data/rurikCombo.js)

// Effects strips: equal cells, trimmed and scaled to `height` px.
export const FX_STRIPS = {
  // Rurik's Firebolt (Nick 2026-12-27 "make it amazing", then "cartoony, not mean and fierce"):
  // ChatGPT's violent white-hot ball, torn flame and black smoke, cut off black by
  // tools/firebolt/cut-fire.py (art/firebolt/raw/flight.png)
  firebolt: { file: 'assets/fx/firebolt-fierce-strip.png', frames: 8, height: 64, fps: 16 },
  // Rurik's Hearthfire Bolt (Oathkeeper Wakes, view/ProjectileView.js): the same fire burnt
  // white-gold (tools/firebolt/hearth-tone.py), half again the Firebolt's size
  hearthfire: { file: 'assets/fx/hearthfire-fierce-strip.png', frames: 8, height: 92, fps: 16 },
  // the Firebolt bursting on a man, a wall or the floor (scenes/ArenaScene.js fireImpact): flash,
  // blast, torn flame, black smoke rolling off (ChatGPT, art/firebolt/raw/burst.png)
  boltburst: { file: 'assets/fx/firebolt-burst-strip.png', frames: 8, height: 150, fps: 20 },
  // the Firebolt smashing into a man (ChatGPT 2026-12-27, Nick: "a large generic fire flashes ... needs way
  // better art and execution"): a white-hot contact, liquid fire splattering on forward and up, dripping,
  // dying into black smoke. Directional: painted flying right, contact at the cell's left-low third
  // the Firebolt and its tail as ONE burning mass (ChatGPT 2026-12-27, Nick: "still dont like the look of the
  // tail and fireball it looks cartoonish"): a churning knot of flame, no dome, greasy smoke behind; flying right
  firecomet: { file: 'assets/fx/firebolt-comet-strip.png', frames: 4, height: 120, fps: 12 },
  // the Firebolt as living fire (view/FireBolt.js, 2027-01-02): its churning head, the flames it sheds
  // (flame tearing off, then smoke) and single tongues of fire, kept close to their painted size
  firehead: { file: 'assets/fx/firebolt-head-strip.png', frames: 4, height: 290 },
  firepuff: { file: 'assets/fx/firebolt-puff-strip.png', frames: 7, height: 300 },
  firerock: { file: 'assets/fx/rockfall-bits-strip.png', frames: 12, height: 120 },
  firetongue: { file: 'assets/fx/firebolt-tongue-strip.png', frames: 8, height: 240 },
  firehit: { file: 'assets/fx/firebolt-hit-strip.png', frames: 8, height: 170, fps: 16 },
  // a tongue of fire burning up off the man it hit, for a second (ChatGPT 2026-12-27; base at the bottom)
  firecling: { file: 'assets/fx/firebolt-cling-strip.png', frames: 8, height: 90, fps: 18 },
  // the long comet tail of flame and black smoke streaming behind the Firebolt (ChatGPT 2026-12-27,
  // Nick: "its the trail behind the fireball that needs work its old art!"); its hot point is the right edge
  firetrail: { file: 'assets/fx/firebolt-trail-strip.png', frames: 4, height: 80, fps: 14 },
  // the fire gathering in his open hand through the cast's wind-up (view/CastFire.js; looping)
  firecharge: { file: 'assets/fx/firebolt-charge-strip.png', frames: 8, height: 56, fps: 18 },
  // a Kingsfire / King's Wrath pillar (effects/WrathFX.js): crack, burst, the column, smoke,
  // embers, on magenta
  kingsfire: { file: 'assets/fx/kingsfire-pillar-strip.png', frames: 8, height: 340, fps: 15, bg: 'magenta' },
  // the column of fire a floor grate throws up (view/StageView.js); drawn at half scale
  firepit: { file: 'assets/fx/firepit-strip.png', frames: 8, height: 300, fps: 16 },
  // a torch's flame, looping, on magenta (view/TorchFlame.js): every torch post, brazier and
  // small roof fire in the levels; until the file exists the old drawn flame stands in
  torchflame: { file: 'assets/fx/torch-flame-strip.png', frames: 8, height: 128, fps: 12, bg: 'magenta' },
  // fire running along a roof's ridge (view/RoofFire.js, the Burning Roofs): 8 wide, low bands
  // of flame on magenta, 2 across and 4 down, each one's foot on the same line (ChatGPT)
  rooffire: { file: 'assets/fx/rooffire-strip.png', frames: 8, columns: 2, rows: 4, height: 120, fps: 12, bg: 'magenta' },
  // a column of thick smoke rising off a fire, lit from under (view/SmokeColumn.js: the Longhall,
  // the Ashen Road's roofs): 8 looping frames, 4 across and 2 down, already cut out with soft
  // edges (tools/bake-smoke-column.py from ChatGPT's sheet on white, 2026-12-02)
  smokecolumn: { file: 'assets/fx/smoke-column-strip.png', frames: 8, columns: 4, rows: 2, height: 256, fps: 7 },
  // the Crusher Hall's steam vents (view/SteamJet.js): a jet of white steam blasting up out of a
  // grate, 8 looping frames in a row, already cut out with soft edges (tools/bake-steam-jet.py
  // from ChatGPT's sheet on black, 2026-12-27)
  steamjet: { file: 'assets/fx/steam-jet-strip.png', frames: 8, columns: 8, rows: 1, height: 512, fps: 14 },
  // THE ROCKFALL WARNING (Nick 2026-12-27 "this line that shows where the rocks will fall is low
  // budget", view/RockfallFX.js; ChatGPT, art/rockfall-fx/, cut by tools/cut-rockfall-fx.py,
  // transparent): grit and pebbles pouring from the cracked roof (8 looping frames), 12 stone
  // chips for the trickle and the burst, 3 spreads of gravel and dust on the floor where it lands
  rockgrit: { file: 'assets/fx/rockfall-grit-strip.png', frames: 8, height: 400, fps: 14 },
  rockbits: { file: 'assets/fx/rockfall-bits-strip.png', frames: 12, height: 48 },
  rockpatch: { file: 'assets/fx/rockfall-patch-strip.png', frames: 3, height: 90 },
  // the Mage's stone wall: 6 jagged slab variants on magenta (effects/MageFX.js); until
  // the file exists the slabs are drawn as rock shapes
  earthwall: { file: 'assets/fx/earthwall-strip.png', frames: 6, height: 260, bg: 'magenta' },
  // his SPIKED wall (and the stone of his Impaling Spires): 6 slabs bristling with stone
  // spikes on both faces, and the same 6 soaked red once men have been run through on them
  // (ChatGPT, 2026-11-05: art/mage-wall/, repacked one slab to a cell)
  spikedwall: { file: 'assets/fx/spikedwall-strip.png', frames: 6, height: 300, bg: 'magenta' },
  spikedwallRed: { file: 'assets/fx/spikedwall-red-strip.png', frames: 6, height: 300, bg: 'magenta' },
  // IMPALING SPIRES' own stone (Nick 2026-12-21 "the rock that comes from the ground needs way
  // better art"; ChatGPT, art/spire-finisher/, cut by tools/cut-spire-art.py, transparent):
  // 4 black basalt spires bristling with stone thorns, each bursting out of a collar of upheaved slabs; 12 pieces
  // of them for the shatter; 3 ember-lit floor cracks (thin end at the staff); 6 blood runs
  magespire: { file: 'assets/fx/mage-spire-strip.png', frames: 4, height: 900 },
  spirechunks: { file: 'assets/fx/mage-spire-chunks.png', frames: 12, columns: 4, rows: 3, height: 96 },
  spirefissure: { file: 'assets/fx/mage-spire-fissure.png', frames: 3, columns: 1, rows: 3, height: 120 },
  spireblood: { file: 'assets/fx/mage-spire-blood.png', frames: 6, height: 300 },
  // ORYN'S PAINTED MAGIC (effects/MageFX.js paint(), ChatGPT 2026-11-24, docs/mage-art-
  // prompts.md section 14; cut from art/mage-fx/ by tools/cut-mage-fx.py). The glow sheets
  // were painted on black and cut with their light as alpha: drawn additively.
  // six vertical lightning bolts, stretched between any two points
  magebolts: { file: 'assets/fx/mage-bolts-strip.png', frames: 6, height: 360 },
  // a lightning hit bursting on a man: spark, star burst, ring, embers
  magezap: { file: 'assets/fx/mage-zap-strip.png', frames: 8, height: 160, fps: 24 },
  // ORYN'S STORM HAMMER (ChatGPT 2026-12-20, art/hammer-fx/, cut by tools/hammer-fx/cut-glow.py):
  // the crystal's discharge bursting on the man it hits (blue-white star, ring, violet arcs)
  hammerzap: { file: 'assets/fx/mage-hammer-impact-strip.png', frames: 8, height: 160, fps: 26 },
  // a heavy blow's lightning exploding along the floor, feet on the ground line
  hammerslam: { file: 'assets/fx/mage-hammer-slam-strip.png', frames: 8, height: 120, fps: 20 },
  // arcs crackling round the crystal in the hammer's head (the middle left dark for it)
  hammercrackle: { file: 'assets/fx/mage-hammer-crackle-strip.png', frames: 8, height: 120, fps: 22 },
  // six blue-violet bolts (vertical, top to bottom of the cell) for the hammer's discharges
  hammerbolts: { file: 'assets/fx/mage-hammer-bolts-strip.png', frames: 6, height: 360 },
  // a sky strike's blast on the floor (solid: fire and its smoke), feet on the ground line
  magethunder: { file: 'assets/fx/mage-thunder-strip.png', frames: 8, height: 160, fps: 18 },
  // THE JUMP + Y SLAM (Nick 2026-12-27, effects/SlamFX.js; ChatGPT, art/slam-fx/): steel into
  // stone, the floor heaving up, dust and broken stone thrown out both ways (solid), feet on the ground line
  slamquake: { file: 'assets/fx/slam-quake-strip.png', frames: 8, columns: 4, rows: 2, height: 256, fps: 18 },
  // the ring of dust a heavy blow drives out flat along the floor (solid; effects/floorArt.js
  // dustRing; ChatGPT 2027-01-01, cut by tools/cut-hit-fx.py), every ring on its cell's middle
  dustring: { file: 'assets/fx/dust-ring-strip.png', frames: 6, columns: 2, rows: 3, height: 216, fps: 15 },
  // Meteor Drop's eruption of fire and rock on its ring of runes (solid)
  magemeteor: { file: 'assets/fx/mage-meteor-strip.png', frames: 8, height: 160, fps: 16 },
  // the force blast's wave, rolling out to the right from the palm (left-aligned cells)
  mageforce: { file: 'assets/fx/mage-force-strip.png', frames: 6, height: 160, fps: 22 },
  // the blink: his shape in violet light, splitting into shards, a flash, a line (played
  // backwards when he arrives)
  mageblink: { file: 'assets/fx/mage-blink-strip.png', frames: 6, height: 200, fps: 20 },
  // the rune circle on the floor (storm field, sky strike, Tempest): dim | blazing
  magerunes: { file: 'assets/fx/mage-runes-floor-strip.png', frames: 2, height: 140 },
  // his ward on a block | a parry: a disc of amber runes seen edge-on
  mageward: { file: 'assets/fx/mage-ward-strip.png', frames: 2, height: 160 },
  // Stone Spikes: six spikes of rock with glowing seams, bases on one line (solid)
  magespikes: { file: 'assets/fx/mage-spikes-strip.png', frames: 6, height: 200 },
  // the ball of magic swelling at his lantern (held bolt) or palm (held force), looping
  magecharge: { file: 'assets/fx/mage-charge-strip.png', frames: 6, height: 96 },
  // ARCANE RUPTURE (Y finisher): the prison sphere of turning gold rune rings round the
  // man he crushes, looping as it turns
  magecage: { file: 'assets/fx/mage-cage-strip.png', frames: 8, height: 240 },
  // Vexa's kit (effects/RogueFX.js, view/ProjectileView.js), painted on magenta; until each
  // file exists the old code drawing stands in. Widow mine, seen from the front and a little
  // above: folded shut | claws half out | armed, violet light | set off, red light.
  widowmine: { file: 'assets/fx/widow-mine-strip.png', frames: 4, height: 64, bg: 'magenta' },
  // one flat four-pointed throwing star, face-on
  shuriken: { file: 'assets/fx/rogue-shuriken.png', frames: 1, height: 64, bg: 'magenta' },
  // one throwing knife, side-on, point to the right
  throwknife: { file: 'assets/fx/rogue-knife.png', frames: 1, height: 32, bg: 'magenta' },
  // the BLOODTETHER (23 Dec, ChatGPT; effects/RogueFX.js drawTethers): one repeat of its chain
  // (half an edge-on link, a face-on one, half an edge-on), and the harpoon dagger, point right
  tetherchain: { file: 'assets/fx/bloodtether-chain.png', frames: 1, height: 24, bg: 'magenta' },
  tetherblade: { file: 'assets/fx/bloodtether-blade.png', frames: 1, height: 44, bg: 'magenta' },
  // the Mark of Death sigil that hangs over an EXPOSED man
  deathmark: { file: 'assets/fx/death-mark.png', frames: 1, height: 64, bg: 'magenta' },
};

