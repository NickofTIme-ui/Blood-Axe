// Sfx.js — Sound effects. Each effect is listed in SFX and loaded by BootScene.
// playSfx() varies pitch and volume a little every time so repeats don't sound robotic,
// and rate-limits each sound so a pile-up of hits doesn't turn into noise.
// Volume: SETTINGS.audio.sfx (M mutes music only).
//
// A SOUND IN THE WORLD is given `x` (a world x, or the fighter / prop / hazard making it): it is
// panned to its place on screen and fades when far off it (core/SoundPlace.js). No `x` (menus,
// the story, level beds): the middle, at full level, as before.

import { SETTINGS } from '../config/settings.js';
import { SOUND_FEEL } from '../config/soundFeel.js';
import { placeSound } from './SoundPlace.js';

export const SFX = {
  heroRoll: 'assets/audio/sfx/hero-roll.wav',
  stoneStep: 'assets/audio/sfx/stone-chain-step.wav',
  sprintStep: 'assets/audio/sfx/sprint-step.wav', // the same step brought up to full level (the original is very quiet): sprinting
  stoneJump: 'assets/audio/sfx/stone-jump.wav',
  doorOpen1: 'assets/audio/sfx/door-open-1.wav',
  doorOpen2: 'assets/audio/sfx/door-open-2.wav',
  doorClose1: 'assets/audio/sfx/door-close-1.wav',
  doorClose2: 'assets/audio/sfx/door-close-2.wav',
  gateOpen: 'assets/audio/sfx/gate-open.wav',
  gateClose: 'assets/audio/sfx/gate-close.wav',
  lockUnlock: 'assets/audio/sfx/lock-unlock.wav',
  chestOpen1: 'assets/audio/sfx/chest-open-1.wav',
  chestOpen2: 'assets/audio/sfx/chest-open-2.wav',
  chestOpen3: 'assets/audio/sfx/chest-open.mp3', // Nick's chest (2026-11-30), mixed in with the two above
  cageUnlock: 'assets/audio/sfx/nick-unlock.mp3',  // Nick's lock giving way: a cage swinging open (2026-11-30)
  chestClose1: 'assets/audio/sfx/chest-close-1.wav',
  chestClose2: 'assets/audio/sfx/chest-close-2.wav',
  swordUnsheath1: 'assets/audio/sfx/sword-unsheath-1.wav',
  swordUnsheath2: 'assets/audio/sfx/sword-unsheath-2.wav',
  swordSheath1: 'assets/audio/sfx/sword-sheath-1.wav',
  swordSheath2: 'assets/audio/sfx/sword-sheath-2.wav',
  bowShot1: 'assets/audio/sfx/bow-shot-1-audible.wav',
  bowShot2: 'assets/audio/sfx/bow-shot-2-audible.wav',
  block: 'assets/audio/sfx/block-clash.mp3', // sword on armour / shield: blocks, parries, guard breaks
  clash: 'assets/audio/sfx/sword-clash.mp3', // ambient: mixed low, now and then when the fight is busy
  whiff: 'assets/audio/sfx/swing-miss.mp3',  // a light swing that hits nothing
  swingAlt: 'assets/audio/sfx/swing-alt.mp3',      // extra swing sound, mixed in at random
  roll: 'assets/audio/sfx/roll.mp3',               // body hitting the ground mid dodge-roll
  jump: 'assets/audio/sfx/jump.mp3',               // jumping: soft on take-off, full on landing
  kick: 'assets/audio/sfx/kick-impact.wav',        // Sparta kick landing (and bodies bowled over)
  fireWhoosh: 'assets/audio/sfx/fire-whoosh.mp3',  // Firebolt cast (plays with the lava loop)
  fireLoop: 'assets/audio/sfx/fire-lava-loop.mp3', // Firebolt in flight: loops until it lands
  fireImpact: 'assets/audio/sfx/fire-impact.mp3',  // Firebolt bursting on a body or the ground
  // anything burning, under the rest (core/FireAmbience.js): Nick's torch loop since 2026-11-30
  // (was fire-ambience.mp3, kept in the folder)
  fireAmbience: ['assets/audio/sfx/torch-loop.ogg', 'assets/audio/sfx/torch-loop.mp3'],
  // a level's own sound bed, looped all through it (core/LevelAmbience.js; Nick's recordings,
  // 2026-11-30): ogg loops without a gap, the mp3 is there for browsers without ogg
  forestRain: ['assets/audio/sfx/forest-rain.ogg', 'assets/audio/sfx/forest-rain.mp3'], // the Gallows Wood
  riverLoop: ['assets/audio/sfx/river-loop.ogg', 'assets/audio/sfx/river-loop.mp3'], // running water, swelling near a river (a section's `water`)
  caveAmbience: ['assets/audio/sfx/cave-ambience.ogg', 'assets/audio/sfx/cave-ambience.mp3'], // the Hollow Mountain
  hearthfireCast: 'assets/audio/sfx/hearthfire-cast.mp3', // Rurik's Hearthfire Bolt leaving his hand (Nick, 2026-11-30)
  nickSwing1: 'assets/audio/sfx/nick-swing-1.mp3', // Nick's sword swings, mixed in with the rest (2026-11-30)
  nickSwing2: 'assets/audio/sfx/nick-swing-2.mp3',
  nickSwing3: 'assets/audio/sfx/nick-swing-3.mp3',
  nickBlock1: 'assets/audio/sfx/nick-block-1.mp3', // Nick's sword blocks, mixed in with block-clash (2026-11-30)
  nickBlock2: 'assets/audio/sfx/nick-block-2.mp3',
  nickFlesh1: 'assets/audio/sfx/nick-flesh-1.mp3', // Nick's sword-into-flesh hits, in FLESH_CUT (2026-11-30)
  nickFlesh2: 'assets/audio/sfx/nick-flesh-2.mp3',
  nickFlesh3: 'assets/audio/sfx/nick-flesh-3.mp3',
  nickParry1: 'assets/audio/sfx/nick-parry-1.mp3', // Nick's parries: every parry now (2026-11-30)
  nickParry2: 'assets/audio/sfx/nick-parry-2.mp3',
  nickParry3: 'assets/audio/sfx/nick-parry-3.mp3',
  woodWalk1: 'assets/audio/sfx/wood-walk-1.mp3', // a hero's steps on timber, alternating (core/Footsteps.js; Nick, 2026-11-30)
  woodWalk2: 'assets/audio/sfx/wood-walk-2.mp3',
  woodRun1: 'assets/audio/sfx/wood-run-1.mp3',   // the same at a sprint
  woodRun2: 'assets/audio/sfx/wood-run-2.mp3',
  mageRockWall: 'assets/audio/sfx/mage-rock-wall.mp3',    // the Mage's earth wall bursting up (Nick, 2026-11-30)
  second: 'assets/audio/sfx/combo-second.mp3',     // 2nd swing of the light combo (the return)
  finisher: 'assets/audio/sfx/combo-finisher.mp3', // 3rd swing of the light combo (the overhand)
  heavySwing: 'assets/audio/sfx/heavy-swing.mp3',  // heavy two-handed swing (on the button press)
  // Graveoath's swing (Nick 2026-12-20): deep whoom + the edge's wind-cut + a gritty low tail,
  // three takes (tools/sfx/make-graveoath-swoosh.py), under every greatsword swing
  graveoath1: 'assets/audio/sfx/graveoath-swoosh-1.wav',
  graveoath2: 'assets/audio/sfx/graveoath-swoosh-2.wav',
  graveoath3: 'assets/audio/sfx/graveoath-swoosh-3.wav',
  // a man going over a cliff or into a pit (not into water): one picked at random per fall
  fallScream1: 'assets/audio/sfx/fall-scream-1.mp3',
  fallScream2: 'assets/audio/sfx/fall-scream-2.mp3',
  fallScream3: 'assets/audio/sfx/fall-scream-3.mp3',
  // a man going into water: layered as one sound by playSplash() below
  waterSplash: 'assets/audio/sfx/water-splash.mp3', // the strong splash going in
  waterAir: 'assets/audio/sfx/water-air.mp3',       // his air let go under the water, trailing under it
  waterBubble: 'assets/audio/sfx/water-bubble.mp3', // the last bubble
  bloodSplatter: 'assets/audio/sfx/blood-splatter.mp3', // a man cut in half (split, cleaved, or by a finisher)
  goreLand: 'assets/audio/sfx/gore-land.mp3',           // a body part hitting the floor (landThud below)
  headOff: 'assets/audio/sfx/head-off.mp3',             // a head cut off (taking turns with limbOff)
  limbOff: 'assets/audio/sfx/limb-off.mp3',             // an arm (or a head, or legs) cut off
  bladeOut: 'assets/audio/sfx/blade-out.mp3',           // the sword pulled out of an impaled man
  stationaryKill: 'assets/audio/sfx/stationary-kill.mp3', // Nick's: a blade biting flesh, mixed into sword and Rogue hits
  // two more blade-in-flesh hits, taking turns with stationaryKill on sword cuts (FLESH_CUT below)
  // from Daniel Barros's free Deadly Kombat library: see deadly-kombat-LICENSE.txt
  bladeHit7: 'assets/audio/sfx/blade-hit-07.wav',
  bladeHit8: 'assets/audio/sfx/blade-hit-08.wav',
  splitGore: 'assets/audio/sfx/guts-and-gore-59.wav', // same pack: wet gore under the splatter when a man splits top to bottom
  impaleKick: 'assets/audio/sfx/face-hit-finisher-19.wav', // same pack: the boot landing as Rurik kicks a man off his sword (impale finisher)
  // the rest of Nick's Deadly Kombat picks (2026-11-15), same licence: trimmed and made mono.
  // Played through the lists below (DK) so every take gets a turn.
  dkWood1: 'assets/audio/sfx/wood-bat-finisher-01.wav',   // a blade biting the notched pine
  dkWood2: 'assets/audio/sfx/wood-bat-finisher-05.wav',
  dkBody1: 'assets/audio/sfx/body-hit-small-11.wav',      // a blow landing on a body
  dkBody2: 'assets/audio/sfx/body-hit-small-20.wav',
  dkBody3: 'assets/audio/sfx/body-hit-small-23.wav',
  dkBody4: 'assets/audio/sfx/body-hit-small-79.wav',
  dkBodyBig1: 'assets/audio/sfx/body-hit-large-32.wav',   // ...a heavy one
  dkBodyBig2: 'assets/audio/sfx/body-hit-large-44.wav',
  dkBodyBig3: 'assets/audio/sfx/body-hit-large-76.wav',
  dkFace1: 'assets/audio/sfx/face-hit-large-20.wav',      // ...in the face
  dkFace2: 'assets/audio/sfx/face-hit-large-29.wav',
  dkFace3: 'assets/audio/sfx/face-hit-large-78.wav',
  dkKill1: 'assets/audio/sfx/body-hit-finisher-27.wav',   // the killing blow
  dkKill2: 'assets/audio/sfx/body-hit-finisher-52.wav',
  dkBone: 'assets/audio/sfx/bone-breaking-53.wav',        // bones going: crits
  dkWhoosh1: 'assets/audio/sfx/punch-short-whoosh-16.wav', // quick swishes (Vexa's cuts, blink, stars)
  dkWhoosh2: 'assets/audio/sfx/punch-short-whoosh-30.wav',
  dkWhoosh3: 'assets/audio/sfx/kick-short-whoosh-12.wav',
  dkWhoosh4: 'assets/audio/sfx/kick-short-whoosh-23.wav',
  dkWhooshLong1: 'assets/audio/sfx/punch-long-whoosh-21.wav', // big swings (Vexa's flourish, the Mage's wall)
  dkWhooshLong2: 'assets/audio/sfx/punch-long-whoosh-30.wav',
  dkBlast: 'assets/audio/sfx/kick-long-whoosh-19.wav',    // the Mage's force blast rushing out
  dkSlam: 'assets/audio/sfx/block-large-71.wav',          // a heavy thud: the Mage's wall slamming down
  dkPop: 'assets/audio/sfx/block-small-69.wav',           // a short knock: the Mage blinking back in
  // the Mage's lightning: made in code by tools/sfx-gen/electric.js (ours outright, no licence)
  elecCharge: 'assets/audio/sfx/elec-charge.wav',   // hum and sparks building in the lantern
  elecZap: 'assets/audio/sfx/elec-zap.wav',         // a bolt leaving the staff
  elecShock: 'assets/audio/sfx/elec-shock.wav',     // a bolt biting into a body: stuttering buzz
  elecJump: 'assets/audio/sfx/elec-jump.wav',
  // the defence sounds: made in code by tools/sfx-gen/guard.js (ours outright, no licence),
  // layered with the recorded ones by view/GuardFX.js (config/guardFeel.js audio)
  guardThud: 'assets/audio/sfx/guard-thud.wav',         // a plain block: heavy thud up the arms
  parryRing: 'assets/audio/sfx/parry-ring.wav',         // a parry: the blade ringing like a bell
  riposteCrunch: 'assets/audio/sfx/riposte-crunch.wav', // the riposte landing: a crunching finisher
  guardClank: 'assets/audio/sfx/guard-clank.wav',       // a hero's blow on an enemy's guard: dull clank
  guardShatter: 'assets/audio/sfx/guard-shatter.wav',   // a guard caving: crack, shards, low thump
  arcanePulse: 'assets/audio/sfx/arcane-pulse.wav',     // the Mage's ward taking a blow
  warnChime: 'assets/audio/sfx/warn-chime.wav',         // an unblockable wind-up: don't hold block       // a fork jumping on to the next body
  elecThunder: 'assets/audio/sfx/elec-thunder.wav', // thunderclap (spare: lightningStrike took its place)
  // Nick's own picks (2026-10-17), trimmed: the shock leads Y (chain lightning), the strike is the big bolt
  mageShock: 'assets/audio/sfx/mage-shock.mp3',            // the Y press: the bolt leaving the staff
  lightningStrike: 'assets/audio/sfx/lightning-strike.mp3', // a full lightning bolt: overcharge, 3rd chain hit, Thunderhead, Storm Judgment
  // Vexa's own (2026-11-04): made in code by tools/sfx-gen/rogue.js (ours outright, no licence)
  rogueSwish1: 'assets/audio/sfx/rogue-swish-1.wav',     // dagger cuts through the air
  rogueSwish2: 'assets/audio/sfx/rogue-swish-2.wav',
  rogueSwish3: 'assets/audio/sfx/rogue-swish-3.wav',
  rogueFlourish: 'assets/audio/sfx/rogue-flourish.wav',  // the big ones: 4th hit, Viper Strike, Shadow Rush
  rogueStab: 'assets/audio/sfx/rogue-stab.wav',          // a dagger going in (backstab, Night Falls)
  rogueGuard: 'assets/audio/sfx/rogue-guard.wav',        // steel catching steel on her guard
  rogueStarThrow: 'assets/audio/sfx/rogue-star-throw.wav', // a shuriken leaving her hand
  rogueStarHit: 'assets/audio/sfx/rogue-star-hit.wav',   // ...and biting in
  // the widow mine: recorded Kenney CC0 samples (Nick picked them over the code-made set,
  // 2026-11-14; assets/audio/sfx/kenney-LICENSE.txt)
  rogueMineSet: 'assets/audio/sfx/mine-set.wav',     // steel disc set down, claws latch
  rogueMineArm: 'assets/audio/sfx/mine-arm.wav',     // ...armed: a hard click
  rogueMineBeep: 'assets/audio/sfx/mine-tick.wav',   // ...a man close enough: tick-tick
  rogueMineBlast: 'assets/audio/sfx/mine-blast.wav', // ...and it goes off: boom, crunch, debris
  rogueVanish: 'assets/audio/sfx/rogue-vanish.wav',      // gone into smoke
  rogueSmoke: 'assets/audio/sfx/rogue-smoke.wav',        // the smoke bomb
  rogueNight: 'assets/audio/sfx/rogue-night.wav',        // Night Falls coming down
  // Gallows Wood's: real recordings (2026-11-18, tools/sfx-gen/wood-recorded.sh; public domain / CC0:
  // the howl and the crows from the National Park Service's Yellowstone sound library, the rest
  // from Wikimedia Commons; list in assets/audio/sfx/wood-recorded-SOURCES.txt) and Kenney CC0
  woodHowl: 'assets/audio/sfx/wood-howl.wav',       // hounds baying out of the trees
  woodHorn: 'assets/audio/sfx/wood-horn.wav',       // the hornblower's call; the Houndmaster's pack
  woodWhistle: 'assets/audio/sfx/wood-whistle.wav', // the Houndmaster's whistle: his hounds lunge
  woodCreak: 'assets/audio/sfx/wood-creak.wav',     // a bough creaking under men about to drop
  woodChop: 'assets/audio/sfx/wood-chop.wav',       // a blade biting into the notched pine
  woodFall: 'assets/audio/sfx/wood-fall.wav',       // the pine going over and crashing down
  woodLogs: 'assets/audio/sfx/wood-logs.wav',       // the log pile thundering down the bank
  woodSnare: 'assets/audio/sfx/wood-snare.wav',     // a snare springing: whoosh, the cord cracking taut, the sapling groaning
  snareYelp1: 'assets/audio/sfx/snare-yelp-1.wav',  // ...and the man it snatches off his feet yelling
  snareYelp2: 'assets/audio/sfx/snare-yelp-2.wav',
  woodNet: 'assets/audio/sfx/wood-net.wav',         // a weighted net thrown
  woodWhip: 'assets/audio/sfx/wood-whip.wav',       // the Wagonmaster's whip
  ascentWind: 'assets/audio/sfx/ascent-wind.wav',       // the Shattered Ascent's bed of mountain wind (looped; tools/sfx-gen/ascent.js)
  ascentGust: 'assets/audio/sfx/ascent-gust.wav',       // a gust coming down off the peaks (stage/AscentWind.js)
  ascentLaunch: 'assets/audio/sfx/ascent-launch.wav',   // a catapult on the heights letting go
  ascentWhistle: 'assets/audio/sfx/ascent-whistle.wav', // its stone falling toward you
  woodRain: 'assets/audio/sfx/wood-rain.wav',       // the wood's bed of rain and wind (looped)
  woodCrows: 'assets/audio/sfx/wood-crows.wav',     // crows going up out of the trees: caws, wings
  woodWade: 'assets/audio/sfx/wood-wade.wav',       // a step through the ford's shallows
  collapseRumble: 'assets/audio/sfx/collapse-rumble.wav', // Hollow Mountain's chase: the mountain coming down behind you (looped; tools/sfx-gen/collapse.js)
  collapseStart: 'assets/audio/sfx/collapse-start.wav',   // ...the crack as the wall comes on
  collapseCrush: 'assets/audio/sfx/collapse-crush.wav',   // ...and a man it takes: stone, bone, a wet burst
};

// Recorded voices and effects (2026-11-24): cut and levelled by tools/sfx-gen/voices.py from
// free packs (CC0, public domain or CC-BY: every source and the credit it needs is listed in
// assets/audio/sfx/CREDITS-recorded.txt). Each set is numbered takes, e.g. man-pain-1..16.mp3.
const TAKES = {
  manPain: ['man-pain', 16], manDeath: ['man-death', 10], manYell: ['man-yell', 8],          // the enemy foot soldiers
  brutePain: ['brute-pain', 5], bruteDeath: ['brute-death', 4], bruteYell: ['brute-yell', 2], // ghouls
  heroPain: ['hero-pain', 5],                                                                 // Rurik and the Mage
  vexaAttack: ['vexa-attack', 6], vexaPain: ['vexa-pain', 7], vexaDeath: ['vexa-death', 2],
  vexaSlice: ['vexa-slice', 2], vexaSteel: ['vexa-steel', 3],                                 // her knives (Kenney)
  houndBark: ['hound-bark', 10], houndGrowl: ['hound-growl', 1], houndYelp: ['hound-yelp', 2],
  horseWhinny: ['horse-whinny', 4],
  mageSpell: ['mage-spell', 4], mageStone: ['mage-stone', 4], mageFire: ['mage-fire', 3],
  // the Ore Crusher (Kenney CC0 metal impacts, tools/sfx-gen/crusher-kenney.sh): its iron
  // hull ringing when struck, and the machine wrecked (crash, clatter, steam)
  crusherClank: ['crusher-clank', 4], crusherWreck: ['crusher-wreck', 2],
  // its second set (Nick 2026-12-27 "hes a rusty metal huge enemy": tools/sfx-gen/crusher-v2.sh,
  // Kenney CC0 pitched right down): struck, rolling (groans, piston chugs), its three moves
  crusherHit: ['crusher-hit', 3], crusherCreak: ['crusher-creak', 2], crusherChug: ['crusher-chug', 2],
  crusherHiss: ['crusher-hiss', 1], crusherCharge: ['crusher-charge', 1], crusherRaise: ['crusher-raise', 1],
  crusherSlam: ['crusher-slam', 2], crusherGrind: ['crusher-grind', 1],
  // the sound-gap fill, batch 1 (2026-11-29, tools/sfx-gen/kenney-batch1.sh; Kenney CC0):
  woodBreak: ['wood-break', 3], woodKnock: ['wood-knock', 3], // barrels, crates, stalls, carts breaking / struck
  potBreak: ['pot-break', 3], glassBreak: ['glass-break', 2],  // urns; the lamp's panes
  bellToll: ['bell-toll', 2], bellStrike: ['bell-strike', 3],  // the challenge bell rung / struck
  coinDrop: ['coin-drop', 2],                                  // a spilled coin bouncing
  coins: ['coins', 2], jar: ['jar', 3],                        // treasure and trophies; health and mana jars
  dig: ['dig', 4],                                             // the miners' picks through the rock (Hollow Mountain)
  grassStep: ['grass-step', 5],                                // a hero's steps in Gallows Wood
  grabCloth: ['grab-cloth', 4],
  // Nick's picks (2026-11-30): sword-combat grunts pitched down to sound more evil (an
  // enemy knocked down or killed), and gore stabs under a man split in two
  // the Ironbound (2026-12-31, tools/sfx-gen/ironbound.sh; CC0): men behind iron
  ironPain: ['iron-pain', 4], ironDeath: ['iron-death', 3], ironStep: ['iron-step', 4], ironPlate: ['iron-plate', 3], ironBreath: ['iron-breath', 2],
  evilCry: ['evil-cry', 4], splitStab: ['split-stab', 2],
  swordStab: ['sword-stab', 3], // Nick's sword-stab hits, in FLESH_CUT                                // a fist closing on a man's tunic (the grab)
};
// ...as lists for playSfx (one take picked at random each time): REC.manPain etc.
export const REC = {};
for (const [key, [file, n]] of Object.entries(TAKES)) {
  REC[key] = [];
  for (let i = 1; i <= n; i++) {
    SFX[`${key}${i}`] = `assets/audio/sfx/${file}-${i}.mp3`;
    REC[key].push([`${key}${i}`, 1]);
  }
}
Object.assign(SFX, {
  coinSilver: 'assets/audio/sfx/coin-silver.mp3', coinGold: 'assets/audio/sfx/coin-gold.mp3', coinCrown: 'assets/audio/sfx/coin-crown.mp3', // one coin taken (tools/sfx-gen/coins.py)
  heroDeath: 'assets/audio/sfx/hero-death.mp3',
  houndSniff: 'assets/audio/sfx/hound-sniff.mp3',
  horseGallop: 'assets/audio/sfx/horse-gallop.mp3', // the stables' stampede going by
  mageBlink: 'assets/audio/sfx/mage-blink.mp3',
  uiMove: 'assets/audio/sfx/ui-move.mp3', uiSelect: 'assets/audio/sfx/ui-select.mp3', uiConfirm: 'assets/audio/sfx/ui-confirm.mp3',
  uiError: 'assets/audio/sfx/ui-error.mp3', uiBack: 'assets/audio/sfx/ui-back.mp3',
});

const lastPlayed = {};

// A looping sound tied to something (a projectile in flight). Returns a handle with
// stop(fadeMs) — always call it, e.g. from the owner's destroy(). With `x` it stays on its
// owner as he, it or the camera moves.
export function startLoop(scene, key, { volume = 1, fadeInMs = 80, x, far } = {}) {
  if (!scene.cache.audio.exists(key) || scene.sound.locked) return { stop() {}, setVolume() {} };
  const target = (SETTINGS.audio.sfx ?? 0.8) * volume;
  const snd = scene.sound.add(key, { loop: true, volume: 0 });
  snd.play();
  // (placed: the fades run on `lv`, and the sound gets that times its distance)
  const lv = x == null ? snd : { volume: 0 };
  let unplace = () => {};
  if (x != null) {
    let pan = 0;
    const follow = () => {
      const at = placeSound(scene, x, far);
      snd.volume = lv.volume * at.gain;
      if (Math.abs(at.pan - pan) > SOUND_FEEL.place.follow) snd.pan = pan = at.pan;
    };
    unplace = () => { scene.events.off('postupdate', follow); scene.events.off('shutdown', unplace); };
    scene.events.on('postupdate', follow);
    scene.events.once('shutdown', unplace);
    follow();
  }
  scene.tweens.add({ targets: lv, volume: target, duration: fadeInMs });
  let stopped = false;
  return {
    // (a new level, of the sfx volume like `volume`, reached over fadeMs)
    setVolume(v, fadeMs = 1000) {
      if (stopped) return;
      scene.tweens.killTweensOf(lv);
      scene.tweens.add({ targets: lv, volume: (SETTINGS.audio.sfx ?? 0.8) * v, duration: fadeMs });
    },
    stop(fadeMs = 250) {
      if (stopped) return;
      stopped = true;
      scene.tweens.killTweensOf(lv);
      if (!scene.sys.isActive() || fadeMs <= 0) { unplace(); snd.stop(); snd.destroy(); return; }
      scene.tweens.add({ targets: lv, volume: 0, duration: fadeMs, onComplete: () => { unplace(); snd.destroy(); } });
      // belt and braces: never let a loop outlive its fade
      scene.time.delayedCall(fadeMs + 100, () => { unplace(); if (snd.isPlaying) { snd.stop(); snd.destroy(); } });
    },
  };
}

// A man going into water, as one sound: the splash, his air let go under it a moment
// later, then the last bubble as the splash dies away.
export function playSplash(scene, x) {
  playSfx(scene, 'waterSplash', { x, volume: 1, spread: 60, minGapMs: 0 });
  scene.time.delayedCall(350, () => playSfx(scene, 'waterAir', { x, volume: 0.55, spread: 60, minGapMs: 0 }));
  scene.time.delayedCall(2300, () => playSfx(scene, 'waterBubble', { x, volume: 0.8, spread: 60, minGapMs: 0 }));
}

// A body part hitting the floor. A man blown apart drops a dozen pieces at once: each
// sound holds the floor a moment, so they come as a few wet thuds, not a roar.
export function landThud(scene, small = false, x) {
  playSfx(scene, 'goreLand', { x, volume: small ? 0.45 : 0.85, pitch: small ? 250 : 0, spread: 200, minGapMs: 110 });
}

// The cut-in-half splatter was mixed hot next to the swings: it is played at this
// share of the volume its caller asks for.
const TRIM = { bloodSplatter: 0.75 };

// Some hits get Nick's blade-in-flesh sound mixed in, so a run of cuts doesn't all sound
// the same: about half of them, and never three in a row the same way.
let fleshRun = 0, fleshLast = false;
export function fleshBite(chance = 0.5) {
  let bite = Math.random() < chance;
  if (fleshRun >= 2 && bite === fleshLast) bite = !bite;
  fleshRun = bite === fleshLast ? fleshRun + 1 : 1;
  fleshLast = bite;
  return bite;
}

// The blade-in-flesh sound for a sword cut: one of these, picked at random.
// (Nick's three flesh hits mixed in, 2026-11-30: flesh only, never on iron)
export const FLESH_CUT = [['stationaryKill', 1], ['bladeHit7', 1], ['bladeHit8', 1], ['nickFlesh1', 1], ['nickFlesh2', 1], ['nickFlesh3', 1], ['swordStab1', 1], ['swordStab2', 1], ['swordStab3', 1]];
export const PARRY = [['nickParry1', 1], ['nickParry2', 1], ['nickParry3', 1]];

// Deadly Kombat takes, as lists for playSfx (one picked at random each time)
export const DK = {
  wood: [['dkWood1', 1], ['dkWood2', 1]],
  body: [['dkBody1', 1], ['dkBody2', 1], ['dkBody3', 1], ['dkBody4', 1]],
  bodyBig: [['dkBodyBig1', 1], ['dkBodyBig2', 1], ['dkBodyBig3', 1]],
  face: [['dkFace1', 1], ['dkFace2', 1], ['dkFace3', 1]],
  kill: [['dkKill1', 1], ['dkKill2', 1]],
  whoosh: [['dkWhoosh1', 1], ['dkWhoosh2', 1], ['dkWhoosh3', 1], ['dkWhoosh4', 1]],
  whooshLong: [['dkWhooshLong1', 1], ['dkWhooshLong2', 1]],
};

// key can be a list of [key, weight] pairs to pick one at random (variations).
export function playSfx(scene, key, { volume = 1, pitch = 0, spread = 150, minGapMs = 45, x, far } = {}) {
  if (Array.isArray(key)) {
    const total = key.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    key = key.find(([, w]) => (r -= w) <= 0)?.[0] ?? key[0][0];
  }
  if (!scene.cache.audio.exists(key) || scene.sound.locked) return;
  const now = performance.now();
  if (now - (lastPlayed[key] ?? 0) < minGapMs) return;
  lastPlayed[key] = now;
  const at = placeSound(scene, x, far);
  scene.sound.play(key, {
    volume: (SETTINGS.audio.sfx ?? 0.8) * volume * (TRIM[key] ?? 1) * (0.85 + Math.random() * 0.3) * at.gain,
    detune: pitch + (Math.random() - 0.5) * 2 * spread,
    ...(at.pan ? { pan: at.pan } : null),
  });
}
