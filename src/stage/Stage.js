// Stage.js — Runs THE OATH ROAD (data/stage.js): sections, waves, the locked camera
// bounds, checkpoints, breakable props and their pickups, fire grates and pendulum
// blades, the boss, and the end. Pure logic on top of the World (no drawing — the
// views and ArenaScene listen to its events), so the tests can drive it.
//
// Events (on world.events):
//   sectionStart { index, section }     sectionClear { index, section, last }
//   propKick { prop, dir, by }  (a crate or chest kicked off down the lane)
//   bladeStruck { hazard, by, dir, force }  (a pendulum blade smashed back by a hero)
//   propHit / propBreak { prop }      pickup { pickup, fighter }
//   hazardWarn / hazardFire { hazard }  hazardHit { hazard, fighter }
//   secretFound { prop, count, total }  bossSpawn { boss }  bossRage { boss }
//   beamCrash { hazard }  (a burning beam comes down)
//   stageWon { stats }
//
// Campaign levels (data/stageVillage.js) add, all optional:
//   story / npcs        dialogue and villagers to save (stage/Story.js)
//   section.fightAt     its waves hold until a hero gets this far (walk in, look, then fight)
//   section.spawns      where its men come from ({ x, z }, or one list per wave). Nobody
//                       pops into view: a spot someone can see when the wave comes is
//                       swapped for a start off-screen on that side (he walks or jumps on).
//                       inPlace: already standing there. The first wave's inPlace men are
//                       set down when the way to their section opens, out of sight, and
//                       wait (`lurking`: not yet counted as foes) until their fight starts
//   section.fightAfter  ...and (or) until this story beat has played (the north gate's
//                       stragglers come only once Oathkeeper is in Rurik's hand)
//   exit: { x, after }  the level ends when a hero walks out here, once the last section
//                       is won and the beat `after` has played (not the moment it's won)
//   boss.entrance.freeze: false   he walks in without freezing the heroes (a sub-boss)
//   boss.escort: [types]          brought on with him (the Houndmaster's two hounds)
//   boss.twin: { type, name, health, damage }   a second boss beside him (the Iron Gates'
//                       twins): both must die; when one falls the other takes his place on
//                       the HUD and fights harder (`boss.grief`: { damage, speed } x).
//                       Emits twinFall { fallen, left }; story beats 'twin:<section>'
//   boss.ai / boss.grief.ai       his brain's numbers over his kind's (data/enemies.js ai), and
//                       how the twin left standing changes them
//   section.gatesUpForBoss        its drop gates finish the drop they're in and stay up while
//                       its boss (either twin) stands: the whole room to fight in
//   prop.opens + prop.tag         with a tag, the way opens only once every prop with that
//                       tag is broken (the Iron Gates' two winch chains)
//   hazard.if / hazard.unless     a hazard only runs if the story's condition holds
//                       ('saved:<npcId>': the rescued come back to help)
//   bombard.friendly: true        stones thrown by your own people (the rescued, from the
//                       walls): aimed at the Ashen, never at a boss; they hurt only the Ashen
//   bombard.look: 'arrows'        an arrow volley instead of stones: lighter, it staggers
//                       (hitstun) instead of knocking him flat (an archer post: prop
//                       'archers', tagged with the volley's `silence`)
//   bombard.upto: '<sectionId>'   it keeps shooting from its own section through that one
//                       (the archers or the catapult stand further on: you come under fire
//                       long before you reach them; smash them and it stops)
//   section.needs: '<tag>'        its fight isn't won until every prop with that tag is
//                       broken (the Shattered Ascent's catapults); propsDown { tag } is
//                       emitted when the last one goes (story beats 'broken:<tag>')
//   boss.phases: [{ id, at, adds?, ai?, damage?, speed?, rage? }]   BOSS PHASES: under `at`
//                       of his health he moves on to the next phase (in order, each once):
//                       new men (`adds`), his brain's numbers changed (`ai`: e.g. a shorter
//                       attackCooldown), harder (`damage` x) or faster (`speed` x). Emits
//                       bossPhase { boss, phase, index }; story beats 'phase:<section>:<id>';
//                       hazards `when: 'phase:<id>'` only run from that phase on. `rage: true`
//                       also counts as his rage (bossRage, `when: 'rage'`). Without phases a
//                       boss has one: at half health he rages and calls his `adds`.
//   boss.sentence: { speaker, last, crimes }   beaten, he kneels, hears these charges and is
//                       executed by the hero who beat him (stage/Sentence.js); false: no
//                       sentence (a machine)
//   sequence            a scripted ending (stage/Sequence.js: the judgment)
//   hazard 'drift'      THE BLACK KEEP's moving air and floors: everyone in x0..x1 is pushed
//                       (vx, vz px/s; or `bands`: [{ z0, z1, vx, vz }], each depth its own way,
//                       the Ash Mill's turning stone). With `period` it blows in gusts: `warn`
//                       frames of warning (gustWarn), then `for` frames of push (gustStart),
//                       once a period; without, it never stops. `shelter: { z }`: anyone this
//                       far back (behind the parapet) is out of it. `ground: true`: only men on
//                       their feet are carried (a floor, not a wind). `silence: '<tag>'`: it
//                       stops once every prop with that tag is broken. `until: 'phase:<id>'`
//                       (any hazard): it stops once the boss reaches that phase
//                       (`until: 'clear'`: once its own section's fight is won)
//   terrain block `carry: vx`     whoever stands on it is carried along at vx px/s (the Crucible
//                       Line's buckets, running back toward the furnace)
//   section.spawns[].drop: px     he comes down from above, dropped this high over the spot,
//                       even in view (from a floor going by: the Burning Spire's hoist)
//   boss.duel: { composure, ward, open, counter }   KING VAURATH's duel: he takes only `ward`
//                       of the damage until his composure breaks: every parry of his blow and
//                       every guard broken counts; at `composure` he staggers, wide open and
//                       taking full damage, for `open` frames (kingOpen). Hit while he guards,
//                       he answers at once (`counter`: { damage, reach }; emberCounter).
//                       Only in his first phase. Emits kingComposure { boss, count, of }
//   boss.lock: true | { ... }   KING VAURATH's blade lock: parry his glide and the blades lock;
//                       mash attack to throw his guard wide (stage/BladeLock.js, LOCK)
//   boss.lastSwing: { at, move }   in his last phase, down to `at` of his health, he puts all
//                       he has left into one blow (`move`), the world slowed round it: parry
//                       it or get clear. Emits kingLastSwing { boss }
//   boss.phases[]: ward: { tag, mult }   while any prop with that tag stands he takes only
//                       `mult` of the damage (the Keep's ember conduits feed him)
//                  hold: { tag, x, z, heart: { x, z } }   he is out of reach (invincible,
//                       still, at x/z: inside the colossus) until every prop with the tag is
//                       broken; then he drops into the heart (heart x/z), stunned, to be hit
//                       (heartOpen)
//                  release: true   his brain back: he fights again
//                  squeeze: { x0, x1 }   the room closes in on these ends, a little at a time
//   section.frees: '<npcId>'      its fight isn't won until that villager is freed (Vincent's
//                       cage on the Iron Gates' guardroom landing)
//   hazard 'ballista'   VINCENT'S GATE SCORPION (the Iron Gates): a great crossbow on a cart,
//                       manned by the man you freed (`if: 'saved:vincent'`). In a fight it
//                       picks the lane with the most Ashen in it, rolls round to it (the
//                       lane glows for `warn` frames), and looses a bolt that flies the
//                       length of the yard and skewers every Ashen man in that lane (never a
//                       hero, never a boss). `bossShot: '<phase id>'`: once the boss reaches
//                       that phase, one bolt for HIM: it knocks him flat and takes `share` of
//                       his health (never the last of it: the kill is yours). Emits boltAim,
//                       boltLoose { hazard, bolt }, boltHit { hazard, bolt, fighter }
//                       follow: true   the cart rolls up the road behind the heroes (CART_FOLLOW)
//                       park: true     ...parked at x while they're still in the section before
//
// new Stage(world, data, opts): opts.rescued / opts.lost (villagers already saved / lost in
// this level: a saved checkpoint), opts.saved (every level's saved, from the campaign save),
// opts.flags (the campaign's one-time flags: a sequence's progress). start(players,
// { section }) starts at a later section's checkpoint.

import { SiegeWorks, SIEGE, towerMen } from './SiegeWorks.js';
import { Coins } from './Coins.js';
import { SHOP } from '../data/shop.js';
import { soakBlow, cheatDeath } from '../combat/ShopGear.js';
import { BOWMAN } from '../data/bowmanEnemy.js';
import { lanternPostFeet } from '../data/lanternPosts.js';
import { KeepSetPieces } from './KeepSetPieces.js';
import { BladeLock } from './BladeLock.js';
import { seatKing, updateThroneKing } from './ThroneKing.js';
import { updateWardenHook } from './WardenHook.js';
import { setupKickCarts, updateKickCarts } from './KickCart.js';
import { updateDropGate, updateCaltrops, underGate } from './GatesTraps.js';
import { Tutorial } from './Tutorial.js';
import { STAGE, PICKUPS, PROPS, PROP_LOOKS, PROP_VARIANTS } from '../data/stage.js';
import { ENEMIES, HORDE_SIZE } from '../data/enemies.js';
import { createEnemy, grow, offscreenX, inView, ENTER } from '../entities/Enemy.js';
import { toWorldBox, overlaps } from '../combat/Boxes.js';
import { Terrain, PIT_LOST, STEP } from './Terrain.js';
import { Story } from './Story.js';
import { Sequence } from './Sequence.js';
import { Sentence } from './Sentence.js';
import { LOOT } from '../data/trophies.js';
import { Controller } from '../core/Controller.js';
import { installOrsk } from '../entities/OrskDuel.js';
import { AscentSiege } from './AscentSiege.js';
import { VillageOpening } from './VillageOpening.js';
import { MillRescue } from './MillRescue.js';
import { WellRescue } from './WellRescue.js';
import { WoodOpening } from './WoodOpening.js';
import { WoodTraps, TRAPS } from './WoodTraps.js';
import { KingHakon } from './KingHakon.js';
import { parSeconds } from '../progression/LevelRank.js';
import { resetVitality } from '../combat/Vitality.js';

// the back of the lane on a stage that doesn't set its own `laneTop` (the foot of the back wall)
const LANE_TOP = 250;
const PAD = 30;           // keep everyone this far inside the section's ends
const WAVE_GAP = 50;      // frames between one wave dying and the next arriving
const REVIVE_AFTER = 360; // ticks a fallen hero lies there before he rises beside his partner (co-op)
const ADVANCE_AT = 300;  // px past the next section's start that locks you into it
const SEALED = 200;      // px: a wall across the lane this tall can't be climbed (nobody comes on from behind it)
const STUCK_AFTER = 180;  // frames a man walking on can stand stuck (a stream, a ledge) before he's brought round
const ENTRANCE_IN_SIGHT = 200; // a boss walking in stops at least this far inside the right edge of the heroes' screen
const ENTRANCE_PACE = 1.35; // a boss's entrance (walk in, the field frozen, the awe after) runs this much faster than its data

// Fire grate: idle -> glowing warning -> eruption (frames)
const FIRE = { period: 210, warn: 110, burst: 160, tick: 14, damage: 9 };
// A rest shrine: stand at it (no fight on) and you're healed; stand still this long and
// you kneel to rest (the skill tree opens: ArenaScene)
const REST = { reach: 46, depth: 34, kneel: 50 };
// A fall into a pit: a hero loses this share of his health (a fifth; never the last of it) and is
// back on the last safe ground he stood on, untouchable for a moment
const PIT = { damage: 0.2, guard: 60 };
const PIT_DROP = -20; // sunk this far below the floor over a pit: he's going over (pitDrop)
// Pendulum blade
// (driven: struck by a hero — how long it whips about, how much wider and faster, its damage)
// (bleed: how much of the extra swing a struck blade keeps each frame once it's no longer driven)
const BLADE = { period: 150, length: 320, damage: 20, bleed: 0.985, driven: { frames: 150, wide: 2, haste: 1, damage: 60 } };
// A kicked crate or chest: how fast and far it skids (px/s, px), how close to an enemy's
// lane it must pass to strike him, and the burst (reach along the lane, across it, damage)
const KICKED = { kinds: ['crate', 'chest'], speed: 620, range: 560, lane: 26, radius: 95, depth: 44, damage: 34 };
// A burning beam falling (hazard 'beam'): it creaks and sheds embers for `warn` frames,
// its shadow growing on the ground, then comes down on whoever is under it, either side
// (enemies too). `when: 'rage'` beams only fall while the section's boss is raging.
// The stables' stampede: px a frame, the space between horses, how close a horse must be
// to run you down (each side of him), the damage, and how far sideways a horse goes for
// each px it comes down the yard on its way out of the stable door to its lane; and the
// most Ashen men a lane's `fodder` may bring on (no more sent while this many stand)
const STAMPEDE = { period: 330, warn: 90, speed: 13, gap: 120, reach: 46, damage: 20, slant: 1.1, maxFoes: 12 };
// The mine's collapse: how far ahead of the falling rock it still hits you, the damage,
// how far ahead a `lethal` one takes him (its spikes in his back), how far on it throws him (and how much firm ground there must be: the knockdown carries him
// on), and how far behind the hindmost hero it falls before it runs at `chaseMult` its speed
// to catch up (it stays on screen, at your back)
const COLLAPSE = { grace: 75, reach: 30, kill: 85, damage: 24, throw: 170, land: 120, chase: 420, chaseMult: 2.2, leashPull: 0.05, leashMax: 220 };
const BEAM = { period: 230, warn: 80, damage: 22, lethalH: 60 };
// The Shattered Ascent's catapults (hazard 'bombard'): a volley every `period` frames, each
// stone aimed at a hero (a little off where he stands), its landing spot shown for `warn`
// frames; what it hits (either side) within `radius` along the lane and `depth` across it.
// No stone is aimed within `pitClear` px of a drop (nobody is shelled off a bridge or a ledge).
// An arrow volley (`look: 'arrows'`) is the same, lighter: it staggers (ARROW) instead of
// knocking him flat, so it only needs to keep clear of the very edge of a drop (`arrowClear`).
const BOMBARD = { period: 200, warn: 75, shots: 2, radius: 64, depth: 46, damage: 20, spread: 110, pitClear: 170, arrowClear: 45 };
const ARROW = { stun: 22 };
// Archer posts shoot 40% slower than their data says (Nick, 2026-11-03): the time between
// arrow volleys is stretched by this much; the landing warning stays the same.
const ARROW_SLOW = 1.4;
// Vincent's Gate Scorpion (hazard 'ballista'): frames between shots, the lane's warning, the
// bolt's speed (px a frame) and reach, how near the lane a man must be to be skewered (and how
// high he can be), the damage; the cart's roll across the yard (px a frame); the boss shot's
// warning and its share of his health
const BALLISTA = { period: 240, warn: 70, speed: 30, range: 1700, depth: 30, high: 110, damage: 80, roll: 4, bossWarn: 90, share: 0.15, first: 90 };
// `follow: true` (Nick 2027-01-01: "he steadily rolls forward behind you, not jumping around
// and spawning in front of you"): the cart rolls up the road BEHIND the heroes instead of
// standing at hz.x. One cart for its crew, shared by every follow-hazard of that crew, so
// it carries on from yard to yard. behind: px its centre stays behind the rearmost hero;
// pace: its fastest roll (px a frame; it eases in as it closes up); catchUp: further
// behind than this it's brought up (only ever out of sight); intro: frames of the view's
// turn (VincentView CART.turn) before it first rolls. `park: true`: while the heroes are still in the
// section before, it stands parked at hz.x (the cart turned the Ashen's way, Vincent by it)
const CART_FOLLOW = { behind: 240, pace: 3, ease: 0.03, creep: 0.8, catchUp: 700, intro: 70 };
// The Black Keep's wind and moving floors (hazard 'drift'): a gust's warning and push
// (frames), by default; how fast a squeezed room closes in (px a frame)
const DRIFT = { warn: 90, for: 120, margin: 75 }; // (margin: a hero is never pushed within this many frames' push of a drop)
const SQUEEZE = 0.6;
// King Vaurath's duel (boss.duel): the defaults
const DUEL = { composure: 3, ward: 0.3, open: 160, counter: { damage: 14, reach: 130 } };
// A twin whose brother falls: harder and faster (boss.grief overrides)
const GRIEF = { damage: 1.3, speed: 1.2 };

// Footprints of the solid things in the street (half width, half depth, height): the
// breakables by kind, the painted clutter by kind (its half width a share of its drawn w).
const SOLID_PROPS = { barrel: 0.42, crate: 0.46, urn: 0.42, chest: 0.46, bell: 0.3, lamppost: 0.3, haycart: 0.42, fence: 0.48, stall: 0.48, trestle: 0.48, rack: 0.46, handcart: 0.44, pine: 0.4 }; // (pine: Gallows Wood's; its own trunk/stump box, Stage.pineFoot. Nick 2026-11-15/2026-12-20: you walked through them)
const SOLID_DEPTH = 9; // px each side of a prop's foot line
const SOLID_DEEP = { haycart: 16, stall: 14, handcart: 14, trestle: 12 }; // (a cart is deeper than a barrel)
// SMASHING THINGS (Nick, 2026-11-02: "if a guy gets knocked flying into barrels it all
// smashes nicely"): a prop that breaks with force behind it knocks into the ones packed
// round it. `power` is how hard: a light swing 1 (the next barrel only rocks and cracks),
// a heavy 2, a man flung into them or a kicked crate bursting 3; each prop it passes to
// takes one less, so a body through a row of barrels goes through two or three of them.
const CHAIN = {
  kinds: ['barrel', 'crate', 'urn', 'chest', 'lamppost', 'haycart', 'fence', 'stall', 'trestle', 'rack', 'handcart'],
  gap: 16,      // px between their sides: still touching
  depth: 28,    // px up or down the lane
  delay: 5,     // ticks before the next one goes (a ripple you can see, not all at once)
  body: 3,      // a man flung or charging into one
};
// A lamp post knocked over: it falls for `fall` ticks, lands `reach` px along the street, and
// its lantern's oil burns there (a blaze, `oil` ticks); a hay cart it lands on catches and
// burns (`cart` ticks). Anyone standing in a blaze burns like in a fire grate.
const LAMP = { fall: 30, reach: 150, oil: 260, oilW: 76, oilD: 30, cart: 720 };
// Knocked about, not only broken (Nick, 2026-11-02: "you could knock a crate over or off
// something it's standing on"): a crate up on another is knocked off by a blow (or shaken off
// when the one under it is hit), tumbles down and lands. (Barrels used to tip and roll off down
// the lane; Nick 2026-12-16: "no roll", so they only crack and burst.)
const TUMBLE = { off: 3.2, shake: 1.6 };
const DECOR_FOOT = { signpost: { w: 0.18, d: 6, h: 140 }, lantern: { w: 0.18, d: 6, h: 140 }, debris: { w: 0.36, d: 10, h: 40 }, debris2: { w: 0.36, d: 10, h: 40 } };
// the notched pine's trunk/stump footprint (Stage.pineFoot): px from its foot either side
// (front: the side the notch faces, the way it falls), each side of its foot line, and the
// stump's height once the trunk's down
const PINE_STUMP = { front: 53, back: 40, d: 14, h: 118 };
// Vincent's cage footprint (its painted base, ~105 px wide at VCAGE_H): px either side of its
// middle, its foot line's offset and half depth, and too tall to jump
const VCAGE_FOOT = { hw: 46, dz: -4, hd: 12, h: 180 };
const SOLID_EDGE = 6; // how close a man gets to one (px)

export class Stage {
  constructor(world, data = STAGE, opts = {}) {
    this.world = world;
    this.data = data;
    this.opts = opts;
    this.sections = data.sections;
    this.index = -1;
    this.phase = 'idle';
    this.props = [];
    this.pickups = [];
    this.hazards = [];
    this.secretsTotal = 0;
    world.stage = this; // (the travelling shop's pieces reach back for the fire: combat/ShopGear.js)
    // COINS (stage/Coins.js) and THE TRAVELLING TRADER at the start of the level (data/shop.js)
    this.coins = new Coins(this);
    this.trader = data.trader ? { ...data.trader, y: 0 } : null;
    this.traderPrompt = null;
    // how far back the lane goes: to the foot of the painted back wall, not the old floorTop
    // 50 px short of it (an invisible wall in front of open floor; Nick, 2026-11-03: "more
    // room to move"). A stage whose painting runs back further says so with `laneTop`.
    world.bounds.minZ = data.laneTop ?? LANE_TOP;
    // ledges, pits, lifts and rotten planks (stage/Terrain.js): stages without them have none
    // (built after the lane: a piece drawn to the lane's old back or front edge reaches the new one)
    this.terrain = data.terrain ? new Terrain(world, data.terrain) : null;
    world.terrain = this.terrain;
    // dialogue and villagers (stage/Story.js): campaign levels only
    // (a stage with a boss has a story too: his sentence is spoken, stage/Sentence.js)
    this.story = data.story || data.npcs || data.sections.some((sec) => sec.boss) ? new Story(this, data) : null;
    // a scripted ending (the judgment): stage/Sequence.js
    this.sequence = data.sequence ? new Sequence(this, data.sequence, opts.flags ?? {}) : null;
    // every captain beaten kneels, hears his crimes and is executed (stage/Sentence.js)
    this.sentence = new Sentence(this);
    if(data.id==='village')this.millRescue=new MillRescue(this);
    if(data.wellRescue&&this.story)this.wellRescue=new WellRescue(this); // (the boy over the well: stage/WellRescue.js)
    this.stats = { kills: 0, finishers: 0, secrets: 0, deaths: 0, frames: 0, damage: 0 };
    this.par = parSeconds(data); // (the level's grade: progression/LevelRank.js)
    let id = 1;
    for (const [si, sec] of this.sections.entries()) {
      for (const p of sec.props ?? []) {
        const def = PROPS[p.kind];
        // (y: the ground it stands on — a ledge's top on a stage with terrain; or given, for
        // one standing inside the invisible block that makes it solid: the barn's barricade)
        const y = p.y ?? (this.terrain ? Math.max(0, this.terrain.groundAt(p.x, p.z)) : 0);
        // (size: this one drawn and hit bigger or smaller than its kind's default)
        const sz = p.size ?? 1;
        const pr = { id: id++, section: si, ...p, ...def, w: def.w * sz, h: def.h * sz, y, hp: def.hp, broken: false, hitBy: new Set() };
        // (`stack`: stacked on the prop listed just before it; it comes down when that one goes)
        // (several can stand on one table or stall: each on the last one that isn't itself up on something)
        if (p.stack) {
          const under = [...this.props].reverse().find((q) => q.section === si && q.under === undefined);
          pr.under = under.id; pr.x = under.x + (p.dx ?? 0); pr.z = under.z + 1; pr.y = under.y + under.h - 5;
          pr.floorY = under.y;
        }
        this.props.push(pr);
        if (p.secret) this.secretsTotal++;
      }
      for (const h of sec.hazards ?? []) this.hazards.push({ id: id++, section: si, ...h, t: h.phase ?? 0, cool: new Map() });
    }
    this.fitLooks();
    setupKickCarts(this); // (the mine mouth's loose ore cart: kick it down the rails, stage/KickCart.js)
    // the archer towers and catapults: men shaken off, the topple, the pitch going up (stage/SiegeWorks.js)
    if (this.props.some((pr) => pr.kind === 'archers' || pr.kind === 'catapult')) this.siegeWorks = new SiegeWorks(this);
    if (data.id === 'shatteredAscent') this.ascentSiege = new AscentSiege(this);
    // the Black Keep's drum formation and rising fire (stage/KeepSetPieces.js)
    if (this.sections.some((s) => s.formation || s.rise)) this.keep = new KeepSetPieces(this);
    // King Vaurath's blade lock: parry his glide and it's strength against strength (stage/BladeLock.js)
    if (this.sections.some((s) => s.boss?.lock)) this.bladeLock = new BladeLock(this);
    // Gallows Wood's own traps and men (stage/WoodTraps.js): pines, log piles, snares, stakes,
    // the ford's current, the hornblower and the woodsman's net
    if (data.traps || this.props.some((pr) => pr.kind === 'pine' || pr.kind === 'logpile')) this.woodTraps = new WoodTraps(this);
    // Things in the street you can't walk through (Nick, 2026-10-25: "you can walk through
    // most of them"): the small breakables while they stand, and the painted clutter
    // (data `decor`, `pikes`). Fighters slide round them like the terrain's walls and jump
    // over the low ones (entities/Fighter.js integrate).
    this.solidDecor = [
      ...(data.decor ?? []).map((d) => ({ x: d.x, z: d.z - 6, hw: d.w * (DECOR_FOOT[d.kind]?.w ?? 0.3), hd: DECOR_FOOT[d.kind]?.d ?? 8, top: DECOR_FOOT[d.kind]?.h ?? 90 })),
      ...(data.pikes ?? []).map((pk) => ({ x: pk.x, z: pk.z - 4, hw: (40 + (pk.n ?? 3) * 34) * 0.6 * 0.4, hd: 8, top: 120 })),
      // the painted lantern posts standing about the level (data/lanternPosts.js): scenery you go round
      ...lanternPostFeet(data.lanternPosts),
    ];
    world.solidAt = (x, z, h) => this.solidAt(x, z, h);
    world.dangerAt = (x, z, h) => this.dangerAt(x, z, h);
    world.workAhead = (f, reach) => this.workAhead(f, reach);
    // (`upto`: a bombardment that keeps falling on the sections after its own, up to and
    // including that one: the archers ahead shoot at you all the way until you reach them)
    for (const hz of this.hazards) hz.last = hz.upto ? Math.max(hz.section, this.sections.findIndex((s) => s.id === hz.upto)) : hz.section;
    // The Ashen Bowmen's high shots (data/bowmanEnemy.js, entities/Bowman.js): a quiet
    // arrow volley that never looses by itself (no `shots`); each bowman's high shot puts one
    // landing mark down (loftArrows), its three arrows flying from his bow, at heroes only.
    this.bowShots = { id: 'bowShots', type: 'bombard', look: 'arrows', section: 0, last: this.sections.length, shots: 0, t: 0, cool: new Map(), shells: [], radius: 46, depth: 36, damage: 9, perVolley: 3, atHeroes: true };
    this.hazards.push(this.bowShots);
    world.events.on('bowmanLoft', (e) => this.loftArrows(e));
    // (a man flung or charging into a crate smashes it: entities/Fighter.js bump)
    world.events.on('solidSmashed', ({ prop, dir }) => { if (prop.kind !== 'bell') this.strikeProp(prop, dir, CHAIN.body); });
    this.chain = [];   // props about to be knocked by the one that just went (CHAIN)
    this.blazes = [];  // burning lamp oil, a burning hay cart (LAMP)
    this.propTick = 0;
    world.events.on('kill', (e) => {
      if (e.defender?.team !== 'enemy') return;
      this.stats.kills++;
      if (e.finisher) this.stats.finishers++;
      this.dropLoot(e.defender);
      this.dropPurse(e.defender);
      this.twinFell(e.defender);
    });
    // health the heroes lost, for the level's grade (progression/LevelRank.js)
    world.events.on('hit', (e) => { if (e.defender?.team === 'player' && e.damage > 0) this.stats.damage += e.damage; });
    // a boss the story spares (beaten to his knees: stage/Sequence.js) still gives up his trophy
    world.events.on('hit', (e) => { if (e.defender?.spare && e.defender.health <= 1) this.dropLoot(e.defender); });
    // King Vaurath's duel (boss.duel): his composure, and his answer to a blow into his guard
    this.counterHz = { id: 'emberCounter', cool: new Map() };
    world.events.on('parry', (e) => { if (e.attacker && e.attacker === this.duelist()) this.shake(e.attacker); });
    world.events.on('guardBreak', (e) => { if (e.defender && e.defender === this.duelist()) this.shake(e.defender); });
    world.events.on('block', (e) => {
      const b = this.duelist();
      if (!b || e.defender !== b || e.attacker?.team !== 'player') return;
      const C = { ...DUEL.counter, ...(this.section.boss.duel.counter ?? {}) };
      if (Math.abs(e.attacker.x - b.x) > C.reach || this.counterHz.cool.has(e.attacker.id)) return;
      b.facing = Math.sign(e.attacker.x - b.x) || b.facing;
      this.hurt(this.counterHz, e.attacker, C.damage, b.facing, 'blade');
      this.world.events.emit('emberCounter', { boss: b, target: e.attacker });
    });
  }

  get section() { return this.sections[this.index]; }
  // The hero things are measured from (spawns, the way on): the first one still standing.
  get player() { return this.players?.find((p) => p.alive) ?? this.players?.[0]; }

  // players: the hero, or the heroes (co-op), in player order.
  // section: start at this section's checkpoint (what came before counts as done).
  start(players, { section = 0 } = {}) {
    this.players = Array.isArray(players) ? players : [players];
    const k = Math.max(0, Math.min(this.sections.length - 1, section | 0));
    if(k<=3)this.millRescue?.prepare();
    if (k > 0) {
      this.cleared = k - 1;
      this.story?.skipTo(k);
    }
    this.enterSection(k, true);
    this.sequence?.resume();
    // THE PRACTICE YARD (data/stagePractice.js): one move at a time (stage/Tutorial.js)
    if (this.data.practice) this.tutorial = new Tutorial(this);
  }

  // ------------------------------------------------------------ sections

  enterSection(i, teleport = false) {
    this.opening?.cancel();
    const sec = this.sections[i];
    this.index = i;
    this.checkpoint = i;
    for (const p of this.players ?? []) p.lastStandUsed = false; // (a fresh last stand each checkpoint: combat/Vitality.js)
    this.waveIndex = 0;
    this.waveDelay = 40;
    this.phase = 'fight';
    this.bossSpawned = false;
    this.boss = null;
    this.regularSpawned = false;
    this.fightOn = sec.fightAt == null && sec.fightAfter == null; // (a section with fightAt / fightAfter: its waves wait)
    this.lockBounds(sec.x0, sec.x1);
    if (teleport) {
      // (a section can name where its heroes stand: on a stage with ledges and pits the
      // default spot may be neither)
      const at = sec.spawn ?? { x: sec.x0 + 140, z: 440 };
      (this.players ?? []).forEach((p, i) => {
        p.x = at.x - i * 46; p.z = Math.min(this.world.bounds.maxZ, at.z + i * 26);
        this.placeOnGround(p);
        p.safe = { x: p.x, z: p.z };
      });
      this.placeWaiting(i, true); // (the level comes up with them already there)
    }
    // its first wave already waiting out there (placeWaiting): that wave is in
    if (this.waiting === i) this.waveIndex = 1;
    // (come in past the road some other way, a test start or a checkpoint: the king has
    // already been met, or never will be; his section's fight doesn't wait for him)
    if (this.data.king && (!this.king || this.king.waiting) && i >= this.sections.findIndex((s) => s.id === this.data.king.section) && this.story) {
      this.king?.cancel(); this.king = null;
      const b = this.story.beats.find((x) => x.id === 'kingParting');
      if (b && !this.story.done.has(b.id)) { b.fired = true; this.story.done.add(b.id); if (sec.fightAfter === b.id) this.fightOn = true; }
    }
    // KING HAKON (stage/KingHakon.js): already holding the square ahead, out of sight, from
    // the start of the stretch before it
    const KD = this.data.king;
    if (KD && !this.king && this.sections[i + 1]?.id === KD.section && !this.story?.done.has('kingParting')) this.king = new KingHakon(this, KD);
    if (this.fightOn) this.wakeWaiting();
    this.world.events.emit('sectionStart', { index: i, section: sec });
    // KING VAURATH on his throne from before his room comes into view (stage/ThroneKing.js):
    // seated when the stretch before it is cleared (clearSection), or here at a checkpoint
    const gone = (f) => !f || !f.alive || f.removeMe;
    if (sec.boss?.throne && this.story) { if (teleport && gone(this.throned)) this.throned = seatKing(this, sec); }
    else if (this.throned && !this.sections[i + 1]?.boss?.throne) { this.throned.removeMe = true; this.throned = null; }
    if(i===0 && teleport && this.data.openingFormation) this.opening = new VillageOpening(this);
    // (Gallows Wood: the walk in to the tree line, stage/WoodOpening.js)
    else if (i === 0 && teleport && this.data.openingScene === 'treeLine' && this.story) this.opening = new WoodOpening(this);
    // (picked up past the start: the villager Varek struck down at the opening lies where he fell)
    else if (this.data.openingFormation && !this.opening) { const n = this.story?.npc('captive'); if (n) n.state = 'dead'; }
  }

  lockBounds(x0, x1) {
    const b = this.world.bounds;
    b.minX = x0 + PAD;
    b.maxX = x1 - PAD;
  }

  // The fight in the current section is over: open the way on (or win).
  clearSection() {
    const last = this.index === this.sections.length - 1;
    this.phase = last ? 'won' : 'clear';
    this.cleared = this.index;
    this.world.events.emit('sectionClear', { index: this.index, section: this.section, last });
    if (last) {
      // a campaign level ends at its exit, walked out of (update); the rest end here
      if (this.data.exit) this.phase = 'exit';
      else this.win();
      return;
    }
    const next = this.sections[this.index + 1];
    this.lockBounds(this.section.x0, next.x1);
    this.placeWaiting(this.index + 1); // (the next fight's men, already at their posts)
    // (and the King already on his throne up ahead, long before it's in sight)
    if (next.boss?.throne && this.story && (!this.throned?.alive || this.throned.removeMe)) this.throned = seatKing(this, next);
  }

  // The first wave of section i, when its spots say the men are already standing there
  // (inPlace): set them down now, while nobody can see those spots, so that they're there
  // when the heroes come (not popping in before their eyes). They stand and wait, not yet
  // counted as foes, until their fight starts (wakeWaiting). A spot already in view: no;
  // that wave comes on from off-screen when its time comes (spawnWave). (fresh: the level
  // is only now coming up, at a checkpoint: nobody has seen anything yet)
  placeWaiting(i, fresh = false) {
    const sec = this.sections[i];
    let sp = sec?.spawns;
    if (Array.isArray(sp?.[0])) sp = sp[0];
    const roster = sec?.waves?.[0];
    if (this.waiting === i || !roster?.length || !sp?.length || !sp.every((at) => at.inPlace)) return;
    const heroes = this.players.filter((p) => p.alive);
    if (!fresh && roster.some((_, k) => inView(this.world, heroes, sp[k % sp.length].x))) return;
    roster.forEach((type, k) => {
      const at = sp[k % sp.length];
      const e = createEnemy(this.world, type, at.x + (k >= sp.length ? 40 : 0), at.z);
      e.lurking = i;
      if (at.worry) e.worry = { x: at.worry.x, z: at.worry.z }; // (a hound at a tree: entities/Enemy.js)
      e.facing = Math.sign((heroes[0]?.x ?? at.x) - e.x) || -1;
      if (this.terrain) { e.floor = this.terrain.groundAt(e.x, e.z); e.h = e.floor; }
    });
    this.waiting = i;
  }

  // Their fight has started: the men waiting at their posts come for the heroes.
  wakeWaiting() {
    for (const f of this.world.fighters) if (f.team === 'enemy'&&f.lurking===this.index) f.lurking = null;
  }

  win() {
    if (this.wonOnce) return;
    this.wonOnce = true;
    this.phase = 'won';
    this.world.events.emit('stageWon', { stats: { ...this.stats, secretsTotal: this.secretsTotal, ...this.gradeStats() } });
  }

  // What the level's grade reads besides the running stats (progression/LevelRank.js): the
  // best style rank and combo any hero reached, a hero's full health (the damage is shared
  // in co-op, so it's measured against both heroes' health), and the par time.
  gradeStats() {
    const ps = this.players ?? [];
    return {
      peakStyle: Math.max(0, ...ps.map((p) => p.style?.peak ?? 0)),
      bestCombo: Math.max(0, ...ps.map((p) => p.style?.best ?? 0)),
      maxHealth: ps.reduce((s, p) => s + (p.stats?.maxHealth ?? 100), 0) || 100,
      par: this.par,
    };
  }

  // Died: back to the last checkpoint, healed, with the section's fight reset.
  respawn() {
    this.stats.deaths++;
    this.world.hold = null;
    for (const f of this.world.fighters) if (f.team === 'enemy') f.removeMe = true;
    this.waiting = null; // (and whoever stood waiting at his post is set down again)
    this.world.barriers?.clear();
    this.world.mines?.clear();
    for (const p of this.players) this.restore(p, 1);
    const won = this.cleared === this.checkpoint; // died (a trap) after the fight here was already won
    this.story?.resetSection(this.checkpoint);
    if(this.checkpoint===3)this.millRescue?.reset();
    if(this.wellRescue&&this.checkpoint===this.wellRescue.section)this.wellRescue.reset();
    this.woodTraps?.reset(this.checkpoint);
    for (const hz of this.hazards) if (hz.type === 'collapse' && hz.section <= this.checkpoint) hz.front = null; // (the rock starts again behind you)
    for (const hz of this.hazards) if (hz.type === 'bombard') hz.shells = []; // (nothing left in the air)
    this.siegeWorks?.reset();
    this.chain = []; this.blazes = this.blazes.filter((b) => b.cart); // (spilt oil out; a cart alight burns on)
    for (const hz of this.hazards) if (hz.type === 'ballista') { hz.bolts = []; hz.aim = null; hz.next = null; hz.bossDone = false; } // (and the scorpion reloads)
    // (a follow-cart ahead of where the heroes come back: it drops back out of sight and rolls up again)
    const back = this.sections[this.checkpoint]?.spawn?.x;
    if (back != null) for (const c of Object.values(this.carts ?? {})) c.x = Math.min(c.x, back - CART_FOLLOW.behind - 520);
    // (a wagon still rolling here goes back to where it started, its people still in it)
    for (const pr of this.props) {
      if (pr.roll?.from == null || pr.section !== this.checkpoint || pr.broken) continue;
      pr.x = pr.roll.from; pr.escaped = false;
      this.world.events.emit('propReset', { prop: pr });
    }
    this.enterSection(this.checkpoint, true);
    if (won) {
      // ...then it stays won: no fighting the same waves twice
      this.waveIndex = (this.section.waves ?? []).length;
      for (const f of this.world.fighters) if (f.lurking === this.checkpoint) f.removeMe = true;
      this.clearSection();
    }
  }

  // Put a hero back on his feet with this share of his health.
  restore(p, share) {
    p.health = Math.max(1, p.stats.maxHealth * share);
    p.mana = p.stats.maxMana;
    resetVitality(p); // (no red chunk left over, a fresh last stand: combat/Vitality.js)
    p.stamina = p.stats.maxStamina;
    p.dead = false;
    p.crushed = false;
    p.downFor = 0;
    p.awe = 0;
    p.vx = p.vz = p.vh = 0;
    this.placeOnGround(p);
    p.fsm.change('idle');
  }

  // Stand him on whatever ground is under him (the floor, or a ledge).
  placeOnGround(p) {
    p.floor = this.terrain ? this.terrain.groundAt(p.x, p.z) : 0;
    p.floorBlock = this.terrain?.blockAt(p.x, p.z) ?? null;
    p.h = p.floor;
  }

  // ------------------------------------------------------------ rest shrines

  // The shrine near a hero (this section's or the next one's), or null.
  restNear(p) {
    for (const sec of [this.section, this.sections[this.index + 1]]) {
      const r = sec?.rest;
      if (r && Math.abs(p.x - r.x) <= REST.reach && Math.abs(p.z - r.z) <= REST.depth && p.grounded) return r;
    }
    return null;
  }

  updateRests() {
    for (const p of this.players) {
      const r = p.alive ? this.restNear(p) : null;
      if (!r || this.livingFoes().length) { p.restAt = null; p.restStill = 0; continue; }
      if (p.restAt !== r) {
        // reached it: healed whole, every time you come to it
        p.restAt = r;
        p.restStill = 0;
        p.restOpened = false;
        p.health = p.stats.maxHealth; p.mana = p.stats.maxMana; p.stamina = p.stats.maxStamina;
        this.world.events.emit('restTouch', { fighter: p, rest: r });
      }
      const still = !p.controller.moveX && !p.controller.moveZ && ['idle'].includes(p.state);
      p.restStill = still ? p.restStill + 1 : 0;
      if (p.restStill >= REST.kneel && !p.restOpened) {
        p.restOpened = true;
        this.world.events.emit('restKneel', { fighter: p, rest: r });
      }
    }
  }

  // ------------------------------------------------------------ the bell (an optional fight)

  ringBell(pr) {
    const before = new Set(this.world.fighters);
    this.spawnWave(pr.challenge);
    const foes = this.world.fighters.filter((f) => !before.has(f));
    this.challenge = { prop: pr, foes };
    this.world.events.emit('challengeStart', { prop: pr, foes });
  }

  updateChallenge() {
    const c = this.challenge;
    if (!c || c.foes.some((f) => f.alive)) return;
    this.challenge = null;
    this.world.events.emit('challengeWon', { prop: c.prop });
  }

  // ------------------------------------------------------------ falls

  // Heroes remember the last firm ground they stood on (not a lift, not a rotten plank,
  // not the lip of a pit). Whoever drops into a pit is gone from the fight: an enemy dies,
  // a hero is put back on that ground a little hurt — never more than ten seconds lost.
  updateFalls() {
    const T = this.terrain;
    if (!T) return;
    for (const p of this.players) {
      if (!p.alive || !p.grounded) continue;
      const firm = [[0, 0], [-22, 0], [22, 0], [0, -14], [0, 14]].every(([dx, dz]) =>
        T.safeAt(p.x + dx, p.z + dz) && T.groundAt(p.x + dx, p.z + dz) === p.floor);
      if (firm) p.safe = { x: p.x, z: p.z };
    }
    for (const f of this.world.fighters) {
      // (once per fall, as he drops past the lip: the views scream)
      if (f.h >= -1) f.pitDropping = false;
      else if (f.alive && !f.pitDropping && f.floor < -1 && f.h < PIT_DROP) {
        f.pitDropping = true;
        this.world.events.emit('pitDrop', { fighter: f });
      }
      if (!f.alive || f.removeMe || !(f.h < PIT_LOST)) continue; // (only a pit lets anyone sink this low)
      if (f.team === 'player') this.pitRecover(f);
      else this.pitKill(f);
    }
  }

  pitRecover(p) {
    const at = p.safe ?? this.section.spawn ?? { x: this.section.x0 + 140, z: 440 };
    p.health = Math.max(1, p.health - p.stats.maxHealth * PIT.damage);
    p.x = at.x; p.z = at.z;
    p.vx = p.vz = p.vh = 0;
    this.placeOnGround(p);
    p.pitGuard = PIT.guard;
    p.fsm.change('idle');
    this.stats.falls = (this.stats.falls ?? 0) + 1;
    this.world.events.emit('pitFall', { fighter: p, to: at });
  }

  pitKill(f) {
    f.health = 0;
    f.fsm.change('dead');
    f.removeMe = true;
    const e = {
      attacker: f.lastAttacker ?? null, defender: f, dir: Math.sign(f.vx) || 1, kind: 'hazard', hazard: 'pit', pit: true,
      move: { cut: 'blunt', damage: 0, hitstop: 0, noBlood: true }, x: f.x, z: f.z, h: f.h, damage: 0, fatality: 'none',
    };
    this.world.events.emit('pitFall', { fighter: f });
    this.world.events.emit('kill', e);
  }

  // Co-op: a fallen hero isn't out while his partner still stands — after a while he
  // drags himself up at his partner's side on half health. Both down = the run is lost
  // (back to the checkpoint, together).
  updateDowned() {
    if (this.players.length < 2) return;
    const up = this.players.filter((p) => p.alive);
    for (const p of this.players) {
      if (p.alive || !up.length || p.state !== 'dead') { p.downFor = 0; continue; }
      p.downFor = (p.downFor ?? 0) + 1;
      if (p.downFor < REVIVE_AFTER) continue;
      const mate = up[0];
      const b = this.world.bounds;
      this.restore(p, 0.5);
      p.x = Math.max(b.minX, Math.min(b.maxX, mate.x - mate.facing * 50));
      p.z = mate.z;
      this.world.events.emit('revive', { fighter: p, by: mate });
    }
  }

  // A man walking on from off-screen who can't get here (a stream or a ledge between him and
  // the heroes) would hold the fight open for good, out of sight. Stuck too long, he's
  // brought round to the other side; stuck there as well, he's let go. Stuck where someone
  // can see him (he's 'entering' until within ENTER.onScreen of a hero, less than half a
  // screen), he's simply arrived: he'd vanish before their eyes otherwise.
  updateLatecomers() {
    const heroes = this.players.filter((p) => p.alive);
    for (const e of this.world.fighters) {
      if (e.team !== 'enemy' || !e.alive || !e.entering || e.state === 'bossEntrance') continue;
      const moved = Math.abs(e.x - (e.enterX ?? NaN)) > 1;
      e.enterX = moved ? e.x : e.enterX;
      e.enterStill = moved ? 0 : (e.enterStill ?? 0) + 1;
      if (e.enterStill < STUCK_AFTER) continue;
      e.enterStill = 0;
      if (inView(this.world, heroes, e.x)) {
        const b = this.world.bounds;
        e.x = Math.max(b.minX, Math.min(b.maxX, e.x));
        e.entering = false; e.unbounded = false;
        continue;
      }
      if (e.broughtRound) { e.removeMe = true; e.health = 0; continue; }
      e.broughtRound = true;
      const side = Math.sign(e.x - (this.player?.x ?? e.x)) || 1;
      e.x = offscreenX(this.world, heroes, -side, 0);
      e.enterX = e.x;
      this.setOnGround(e);
    }
  }

  // (men waiting at their posts for a fight not yet started don't count: placeWaiting)
  livingFoes() {
    return this.world.fighters.filter((f) => f.team === 'enemy' && f.alive && f.lurking == null && !f.throneWait);
  }

  spawnWave(roster) {
    const b = this.world.bounds;
    const heroes = this.players.filter((p) => p.alive);
    // a section with ledges and pits names where its men come from (`spawns`: { x, z },
    // usually just off-screen on firm ground); each is set down on whatever ground is there
    // (or one list per wave: spawns[waveIndex])
    let sp = this.section.spawns;
    if (Array.isArray(sp?.[0])) sp = sp[Math.max(0, Math.min(sp.length - 1, this.waveIndex - 1))];
    if (sp?.length) {
      const late = [0, 0]; // (how many have been sent round off-screen on each side)
      roster.forEach((type, k) => {
        const at = sp[(this.spawnCursor = ((this.spawnCursor ?? -1) + 1)) % sp.length];
        const x = at.x + (k >= sp.length ? Math.sign(at.x - heroes[0]?.x || 1) * 40 : 0);
        if (at.drop) {
          // down from above (a floor going by): out of sight over the top of the screen, then he falls
          const e = createEnemy(this.world, type, x, at.z, { entering: false });
          e.floor = this.terrain ? this.terrain.groundAt(e.x, e.z) : 0;
          e.h = e.floor + at.drop; e.vh = 0; e.dropIn = true;
          // (an ambush in the wood: he waits up in the branches while the crows go up and the
          // boughs creak, then drops: stage/WoodTraps.js, view/WoodTrapsView.js)
          if (at.tell) { e.hang = at.tell; e.hangH = e.h; this.world.events.emit('ambushTell', { fighter: e, x: e.x, z: e.z, tell: at.tell }); }
          return;
        }
        if (!inView(this.world, heroes, x)) {
          const e = createEnemy(this.world, type, x, at.z, { entering: !at.inPlace });
          if (at.worry) e.worry = { x: at.worry.x, z: at.worry.z };
          if (this.terrain) { e.floor = this.terrain.groundAt(e.x, e.z); e.h = e.floor; }
          return;
        }
        // someone can see that spot: he comes on from off-screen on its side instead, in its lane
        let side = this.section.entranceSide ?? (Math.sign(x - (heroes[0]?.x ?? x)) || 1);
        if (this.sealedSide(side, heroes)) side = -side;
        const e = createEnemy(this.world, type, offscreenX(this.world, heroes, side, late[side > 0 ? 1 : 0]++), at.z, { entering: true });
        if (at.worry) e.worry = { x: at.worry.x, z: at.worry.z }; // (he runs on to the tree)
        this.setOnGround(e);
      });
      return;
    }
    roster.forEach((type, k) => {
      // from off-screen, alternating sides; they walk on (Enemy.js offscreenX). Not from
      // behind a wall nobody can climb (a portcullis still down): he'd stand there for good
      let side = this.section.entranceSide ?? (k % 2 === 0 ? 1 : -1);
      if (this.sealedSide(side, heroes)) side = -side;
      const x = offscreenX(this.world, heroes, side, k >> 1);
      const z = b.minZ + 20 + ((k * 71) % Math.max(1, b.maxZ - b.minZ - 40)); // spread over the lane
      const e = createEnemy(this.world, type, x, z, { entering: true });
      this.setOnGround(e);
    });
  }

  // Is there a wall across the whole lane, too tall to climb, between the heroes and that
  // side of the room (a portcullis down, a fall of rock)?
  sealedSide(side, heroes) {
    const T = this.terrain; const b = this.world.bounds;
    if (!T || !heroes.length) return false;
    const x = heroes[0].x;
    return T.blocks.some((w) => w.solid && w.top >= SEALED && w.z0 <= b.minZ && w.z1 >= b.maxZ
      && (side > 0 ? w.x0 > x && w.x0 < b.maxX + 400 : w.x1 < x && w.x1 > b.minX - 400));
  }

  // A man brought on from off-screen stands on whatever is there (a roof behind the yard:
  // up on it, not buried inside it, where he'd be walled in for good); over a pit, the
  // nearest ground further out.
  setOnGround(e) {
    const T = this.terrain;
    if (!T) return;
    const out = Math.sign(e.x - (this.player?.x ?? e.x)) || 1;
    for (let d = 0; d <= 600; d += 20) {
      const g = T.groundAt(e.x + out * d, e.z);
      if (g < -1) continue;
      e.x += out * d;
      e.floor = g; e.h = g;
      return;
    }
  }

  spawnBoss() {
    const sec = this.section;
    const def = sec.boss;
    const E = def.entrance;
    // with an entrance he starts off the right edge of the room and walks in (the
    // 'bossEntrance' state); otherwise he still never pops into view: he comes on from
    // off-screen like any man of a wave (his twin a step behind him)
    // (King Vaurath, already on his throne: his name, his music and the held exchange; the
    // field stands still till he has come down to you: stage/ThroneKing.js)
    if (this.throned?.alive && def.throne) {
      const boss = this.throned;
      this.boss = boss; this.bossSpawned = true; this.twins = null; boss.throneWait = false;
      this.world.holdStill(1e6, [boss]);
      this.world.events.emit('bossSpawn', { boss, entrance: true });
      return;
    }
    const heroes = this.players.filter((p) => p.alive);
    const side = this.sealedSide(1, heroes) ? -1 : 1;
    // (an entrance starts just off the heroes' screen, never further: past the end of a room
    // wider than the screen he'd walk a long way with the field frozen)
    const x = E ? Math.min(sec.x1 + E.from, offscreenX(this.world, heroes, 1) + E.from) : offscreenX(this.world, heroes, side, 0);
    const boss = this.makeBoss(def, x, 430, !E);
    this.boss = boss;
    this.bossSpawned = true;
    // (the twins: his brother at his side, a little further back and down the lane)
    this.twins = null;
    if (def.twin) {
      const twin = E
        ? this.makeBoss({ damage: 1, health: 1, ...def.twin }, Math.min(x + 90, sec.x1 + E.from), 360)
        : this.makeBoss({ damage: 1, health: 1, ...def.twin }, offscreenX(this.world, heroes, side, 2), 360, true);
      twin.phase = Infinity; // (no phases of his own)
      this.twins = [boss, twin];
    }
    if (E) {
      // ...and he stops where the heroes can see him: a room wider than the screen put him
      // off its right edge, frozen there through his awe, behind the gathered folk at the
      // King's throne (Nick, 2026-12-04: "the boss spawns off screen in a bugged spot")
      const inSight = offscreenX(this.world, heroes, 1) - ENTER.margin - ENTRANCE_IN_SIGHT;
      const toX = Math.max(this.world.bounds.minX + 60, Math.min(sec.x1 - E.to, inSight));
      // every entrance runs ENTRANCE_PACE times faster than its level data says: a quicker
      // stride, stomps closer together (the walk cycle keeps time with them), a shorter awe
      const speed = E.speed * ENTRANCE_PACE;
      const stepEvery = Math.max(1, Math.round(E.stepEvery / ENTRANCE_PACE));
      boss.fsm.change('bossEntrance', { toX, speed, stepEvery });
      if (this.twins) this.twins[1].fsm.change('bossEntrance', { toX: toX + 70, speed, stepEvery });
      // the whole field stands frozen while he comes (and a moment after): heroes, every
      // other foe (his escort too), arrows in flight, traps (World.holdStill)
      const frames = Math.ceil(((x - toX) / speed) * 60) + Math.round((E.awe ?? 0) / ENTRANCE_PACE);
      if (E.freeze !== false) this.world.holdStill(frames, this.twins ?? [boss]);
    }
    if (def.escort?.length) this.spawnWave(def.escort); // (the men or dogs he brings with him)
    this.world.events.emit('bossSpawn', { boss, entrance: !!E });
  }

  // A boss is the same fighter, harder: more health, harder hits, never flinches from light blows.
  // (entering: he walks on from off-screen, x being there)
  makeBoss(def, x, z, entering = false) {
    const base = ENEMIES[def.type];
    const boss = createEnemy(this.world, def.type, x, z, { entering });
    this.setOnGround(boss);
    boss.stats = {
      ...base, name: def.name, boss: true, size: def.size ?? 1, // size: drawn this much bigger (looks only)
      look: def.look, // his own painted strips (data/enemyStrips.js), when they exist
      maxHealth: Math.round(base.maxHealth * def.health),
      meleeMult: (base.meleeMult ?? 1) * def.damage,
      knockdownFrames: Math.round((base.knockdownFrames ?? 40) * 0.6),
    };
    // boss.ai: his brain's numbers, over his kind's (the winch twins: they press, guard and
    // rush far more than a pit champion in a wave; wind-ups untouched, the TELEGRAPH rule)
    if (def.ai && boss.controller) boss.controller.ai = { ...boss.controller.ai, ...def.ai };
    if (def.grow) grow(boss, def.grow); // (grown: drawn bigger AND hit and hurt over more ground)
    boss.health = boss.stats.maxHealth;
    boss.dye = null; // (his own colours: no grunt's dye)
    boss.phase = 0; // (how many of his phase thresholds he has passed)
    if (def.look === 'orsk') installOrsk(boss);
    return boss;
  }

  // One of the twins is dead: the other takes his place (on the HUD) and fights harder.
  twinFell(f) {
    const tw = this.twins;
    if (!tw || !tw.includes(f)) return;
    const left = tw.find((q) => q !== f && q.alive);
    this.twins = null;
    if (!left) return;
    const G = { ...GRIEF, ...(this.section?.boss?.grief ?? {}) };
    left.stats.meleeMult *= G.damage;
    left.stats.walkSpeed *= G.speed; left.stats.depthSpeed *= G.speed;
    if (G.ai && left.controller) left.controller.ai = { ...left.controller.ai, ...G.ai }; // (grief.ai: how his brain changes)
    left.raged = true;
    left.phase = Infinity;
    this.boss = left;
    this.world.events.emit('twinFall', { fallen: f, left });
  }

  // ------------------------------------------------------------ per frame

  // THE VETERAN HOUSEHOLD (a level's `veteran.enemies`: the Black Keep): the King's own men
  // use everything they have. Each man, once, as he comes: he guards more, strings his
  // blows together, reaches for his heavy and his specials more often, and doesn't stand
  // about between swings. Never faster wind-ups (the TELEGRAPH rule stays) and never more
  // health: just a better fighter. Bosses are tuned by hand already.
  veteranize() {
    const V = { block: 0.12, combo: 0.2, heavy: 0.08, cooldown: 0.78, special: 0.7, threat: 1.15, ...this.data.veteran.tune };
    for (const f of this.world.fighters) {
      if (f.team !== 'enemy' || f.vet || f.stats.boss || !f.controller?.ai) continue;
      f.vet = true;
      const ai = (f.controller.ai = { ...f.controller.ai });
      const up = (v, by, cap) => Math.max(v ?? 0, Math.min(cap, (v ?? 0) + by)); // (never less than he had)
      ai.blockChance = up(ai.blockChance, V.block, 0.5);
      ai.comboChance = up(ai.comboChance, V.combo, 0.85);
      ai.heavyChance = up(ai.heavyChance, V.heavy, 0.5);
      if (ai.attackCooldown) ai.attackCooldown = ai.attackCooldown.map((n) => Math.round(n * V.cooldown));
      if (ai.specialEvery) ai.specialEvery = Math.round(ai.specialEvery * V.special);
      if (ai.threatRange) ai.threatRange *= V.threat;
    }
  }

  update() {
    if (!this.player || this.phase === 'idle') return;
    if(this.opening?.active) {
      this.story?.update();
      this.opening.update();
      return;
    }
    this.opening?.tail(); // (the commanders still running off)
    if (this.data.veteran?.enemies) this.veteranize();
    this.keep?.update();
    this.bladeLock?.update();
    if (this.walkOut) { this.updateWalkOut(); return; }
    // KING HAKON in the market square (stage/KingHakon.js): met on the way in from the road;
    // while he fights and the two of them talk, the stage is his
    if (this.king?.waiting) this.king.update(); // (holding the square till a hero comes up the road)
    if (this.king?.active && this.king.holding) {
      this.story?.update();
      this.king.update();
      this.wellRescue?.update(); // (the boy over the well, there behind him while they talk)
      return;
    }
    this.king?.tail(); // (running off up the lane)
    this.stats.frames++;
    this.tutorial?.update();
    const p = this.player;
    this.updateFalls();
    this.updateRests();
    this.updateChallenge();
    if (!this.hazardsOff && !this.world.hold) this.updateHazards(); // (held still while a boss walks in)
    if (!this.world.hold) this.updateCarry();
    this.updateProps();
    this.millRescue?.update();
    this.wellRescue?.update();
    if (!this.world.hold) this.woodTraps?.update();
    this.ascentSiege?.update();
    this.updatePickups();
    this.coins.update();
    this.updateTrader();
    this.updateDowned();
    if (!this.world.hold) this.updateLatecomers(); // (standing still while a boss walks in is not being stuck)
    this.story?.update();
    if (this.throned) updateThroneKing(this);
    if(this.story?.holding && !this.sentence.running && !this.sequence?.running)return;
    // a scripted ending running: it has the stage until it's done
    if (this.sequence?.update()) return;
    // a beaten boss on his knees, hearing his sentence: the fight stands still
    if (this.sentence.update()) return;

    const b = this.boss;
    if (b && b.alive) { this.updateBossPhases(b); this.updateBossRules(b); }
    for (const [id, c] of this.counterHz.cool) { if (c <= 1) this.counterHz.cool.delete(id); else this.counterHz.cool.set(id, c - 1); }

    if (this.phase === 'fight') {
      const sec = this.section;
      if (!this.fightOn) {
        if (sec.fightAt != null && !this.players.some((q) => q.alive && q.x >= sec.fightAt)) return;
        if (sec.fightAfter && !this.story?.done.has(sec.fightAfter)) return;
        this.fightOn = true;
        this.wakeWaiting();
        this.waveDelay = Math.min(this.waveDelay, 10);
        this.world.events.emit('fightStart', { index: this.index, section: sec });
      }
      if (sec.boss?.throne && this.throned?.alive && !this.bossSpawned) { this.spawnBoss(); return; } // (the King, seated: the room is his already)
      if (this.livingFoes().length) return;
      if (this.waveDelay > 0) { this.waveDelay--; return; }
      if (this.waveIndex < sec.waves.length) {
        const roster = sec.waves[this.waveIndex++];
        this.spawnWave(roster);
        if (roster.length >= HORDE_SIZE) this.world.events.emit('horde', { section: sec, count: roster.length });
        this.world.events.emit('waveStart', { section: sec, wave: this.waveIndex }); // (1 = the first)
        this.waveDelay = WAVE_GAP;
        return;
      }
      if(sec.regular && !this.regularSpawned) {
        this.regularSpawned=true;
        const def=sec.regular;
        const f=createEnemy(this.world,def.type,offscreenX(this.world,this.players,1),380,{entering:true});
        f.stats={...f.stats,name:def.name,named:true,size:def.size??1,boss:false,noFinisher:true,maxHealth:Math.round(f.stats.maxHealth*(def.health??1))};
        f.health=f.stats.maxHealth;
        this.setOnGround(f);
        if(def.escort?.length)this.spawnWave(def.escort);
        this.world.events.emit('regularEncounter',{fighter:f,section:sec});
        this.story?.cue(def.beat);
        return;
      }
      if (sec.boss && !this.bossSpawned) { this.spawnBoss(); return; }
      if (sec.needs && this.props.some((pr) => pr.tag === sec.needs && !pr.broken)) return; // (the catapults still stand)
      if (sec.frees && this.story && !this.story.isRescued(sec.frees)) return; // (he's still in his cage)
      if(sec.id==='mill' && this.millRescue && !this.millRescue.resolved)return;
      if (this.stampedeSending()) return; // (the herd is still running, and men still coming into it)
      this.clearSection();
    } else if (this.phase === 'clear') {
      const next = this.sections[this.index + 1];
      if (this.players.some((q) => q.alive && q.x > next.x0 + ADVANCE_AT)) this.enterSection(this.index + 1);
    } else if (this.phase === 'exit') {
      // the level's last stretch is won: walk out of it (once its last words are said)
      const E = this.data.exit;
      const said = !E.after || this.story?.done.has(E.after);
      if (said && !this.story?.busy && this.players.some((q) => q.alive && q.x >= E.x)) {
        // (`gate`: the heroes walk up the road and out through it into the dark)
        if (E.gate) this.walkOut = { age: 0 };
        this.win();
      }
    }
  }

  // The level walked out of through its gate (data `exit.gate` {x, z}): each hero turns his
  // back on the street, walks up the road into the gateway and is lost in the dark beyond
  // (Nick, 2026-11-23: the level just stopped in front of the gate). Ticks only: online-safe.
  updateWalkOut() {
    const W = this.walkOut;
    const G = this.data.exit.gate;
    W.age++;
    this.world.holdStill(2);
    for (const [i, p] of this.players.entries()) {
      if (!p.alive) continue;
      const tx = G.x + (i ? 26 : 0) * (i % 2 ? -1 : 1); const tz = G.z;
      const dx = tx - p.x; const dz = tz - p.z;
      const d = Math.hypot(dx, dz);
      const step = Math.min(d, 3.2);
      const moving = d > 1;
      if (moving) { p.x += (dx / d) * step; p.z += (dz / d) * step; }
      p.vx = moving ? (dx / Math.max(d, 1)) * 190 : 0; p.vz = 0; p.h = p.floor = 0; p.vh = 0;
      if (Math.abs(dx) > 4) p.facing = dx > 0 ? 1 : -1;
      p.sprinting = false; p.unbounded = true; p.invincible = true;
      const state = moving ? 'walk' : 'idle';
      if (p.state !== state) p.fsm.change(state);
      p.fsm.frame++;
      // into the gateway's shadow: fading over the last stretch of road, gone at the gate
      const left = Math.max(0, p.z - tz);
      p.goneOut = moving ? Math.min(1, left / 60) : 0; // (arrived: gone, not a last faint shape of him)
    }
  }

  // ------------------------------------------------------------ the Black Keep

  // The boss of this section while his duel is on (boss.duel, his first phase only), or null.
  duelist() {
    const b = this.boss;
    return b && b.alive && b.phase === 0 && this.section?.boss?.duel && !this.sentence.running ? b : null;
  }

  // His composure cracks (a parry of his blow, a guard broken): at the count he staggers open.
  shake(b) {
    const D = { ...DUEL, ...this.section.boss.duel };
    b.composure = (b.composure ?? 0) + 1;
    this.world.events.emit('kingComposure', { boss: b, count: b.composure, of: D.composure });
    if (b.composure < D.composure) return;
    b.composure = 0;
    b.openFor = D.open;
    b.fsm.change('stagger', { frames: D.open });
    b.vx = 0;
    this.world.events.emit('kingOpen', { boss: b, frames: D.open });
  }

  // The rules of the fight that change with his phase: how much of a blow he takes, where he
  // is held, whether he thinks, how big the room is (see the top: boss.duel, boss.phases[]).
  updateBossRules(b) {
    const def = this.section?.boss;
    if (!def || b !== this.boss) return;
    const phases = this.bossPhases();
    const ph = b.phase > 0 ? phases[b.phase - 1] : null;
    const standing = (tag) => this.props.some((pr) => pr.tag === tag && !pr.broken);
    if (b.openFor > 0) b.openFor--;
    if (b.phase === 0 && def.duel) b.ward = b.openFor > 0 ? 1 : (def.duel.ward ?? DUEL.ward);
    else if (ph?.ward) b.ward = standing(ph.ward.tag) ? ph.ward.mult : 1;
    else if (b.ward != null) b.ward = 1;
    // held out of reach (the colossus) until its weak points are broken; then the heart
    const H = ph?.hold;
    if (H && !b.heartOpen) {
      if (!b.held) {
        b.held = true;
        b.brain ??= b.controller;
        b.controller = new Controller();
        b.invincible = true;
        if (b.state !== 'idle') b.fsm.change('idle');
        this.world.events.emit('bossHeld', { boss: b });
      }
      b.x = H.x; b.z = H.z; b.vx = b.vz = 0;
      b.invincible = true; // (every frame: the fighter's own frame clears it)
      this.placeOnGround(b);
      if (!standing(H.tag)) {
        b.heartOpen = true;
        b.invincible = false;
        const at = H.heart ?? H;
        b.x = at.x; b.z = at.z;
        this.placeOnGround(b);
        this.world.events.emit('heartOpen', { boss: b });
      }
    }
    if (ph?.release && b.brain) {
      b.controller = b.brain; b.brain = null;
      b.held = false; b.invincible = false;
    }
    // his last swing: everything he has left in one blow, the world slowed round it
    const LS = def.lastSwing;
    if (LS && !b.lastSwung && b.phase >= phases.length && !b.held && b.health > 1 && b.health <= b.stats.maxHealth * (LS.at ?? 0.12)) b.lastSwung = 'due';
    // (it comes as soon as he's free to swing: not mid-blow, not down)
    if (b.lastSwung === 'due' && ['idle', 'walk', 'block'].includes(b.state) && !this.bladeLock?.active) {
      b.lastSwung = true;
      if (b.state === 'block') b.fsm.change('idle');
      b.controller.registerPress(LS.move ?? 'heavy');
      this.world.events.emit('kingLastSwing', { boss: b });
    }
    // the room closing in
    const S = ph?.squeeze;
    if (S) {
      const B = this.world.bounds;
      B.minX = Math.min(S.x0 + PAD, B.minX + SQUEEZE);
      B.maxX = Math.max(S.x1 - PAD, B.maxX - SQUEEZE);
    }
  }

  // Hazard 'drift': the wind on the causeway, the turning millstone, the hoist tilting (see the top).
  driftState(hz) {
    if (!hz.period) return 'blow';
    const F = hz.for ?? DRIFT.for; const W = hz.warn ?? DRIFT.warn;
    const k = hz.t % hz.period;
    return k >= hz.period - F ? 'blow' : k >= hz.period - F - W ? 'warn' : 'idle';
  }

  updateDrift(hz) {
    const silenced = hz.silence && !this.props.some((pr) => pr.tag === hz.silence && !pr.broken); // (the mill's pins broken: the stone stops)
    if (silenced || !this.beamLive(hz) || this.story?.holding || this.sentence.running) { hz.state = 'idle'; return; }
    const st = this.driftState(hz);
    if (st !== hz.state) {
      if (st === 'warn') this.world.events.emit('gustWarn', { hazard: hz });
      if (st === 'blow') this.world.events.emit('gustStart', { hazard: hz });
      hz.state = st;
    }
    if (st !== 'blow') return;
    const T = this.terrain; const B = this.world.bounds;
    for (const f of this.world.fighters) {
      if (!f.alive || f.entering || f.held || f.stats.machine || f.state === 'executed' || f.state === 'execute' || f.state === 'grabbed') continue;
      if (f.x < hz.x0 || f.x > hz.x1 || (hz.ground && !f.grounded)) continue;
      if (hz.shelter && f.z <= hz.shelter.z) continue;
      const band = hz.bands ? hz.bands.find((q) => f.z >= q.z0 && f.z < q.z1) : hz;
      if (!band) continue;
      const dx = (band.vx ?? 0) / 60; const dz = (band.vz ?? 0) / 60;
      // (the heroes and their allies are never blown off an edge: the push stops a good step short
      // of any drop. Nick, 2026-11-27: "i dont like the wind blowing the players off the maps".
      // The King's men can still go over.)
      const safe = (x, z) => f.team !== 'player' || (f.grounded && !['knockdown', 'hitstun', 'stagger'].includes(f.state) && (!T || (!T.inPit(x, z) && T.groundAt(x, z) >= T.groundAt(f.x, f.z) - 2)));
      if (dx && !T?.wallAt(f.x + dx * 4, f.z, f.h) && safe(f.x + dx * DRIFT.margin, f.z)) f.x = Math.max(B.minX, Math.min(B.maxX, f.x + dx));
      if (dz && !T?.wallAt(f.x, f.z + dz * 4, f.h) && safe(f.x, f.z + dz * DRIFT.margin)) f.z = Math.max(B.minZ, Math.min(B.maxZ, f.z + dz));
    }
  }

  // Terrain blocks with `carry`: the Crucible Line's buckets carry whoever stands in them.
  updateCarry() {
    const T = this.terrain;
    if (!T) return;
    for (const f of this.world.fighters) {
      const c = f.floorBlock?.carry;
      if (!c || !f.alive || !f.grounded || f.state === 'executed' || f.state === 'execute') continue;
      const dx = c / 60;
      if (!T.wallAt(f.x + dx * 4, f.z, f.h)) f.x += dx;
    }
  }

  // Boss phases (see the top): each threshold of his health passed, once, in order.
  bossPhases() {
    const def = this.section?.boss;
    return def?.phases ?? [{ id: 'rage', at: 0.5, adds: def?.adds, rage: true }];
  }

  updateBossPhases(b) {
    const phases = this.bossPhases();
    while (b.phase < phases.length && b.health < b.stats.maxHealth * phases[b.phase].at) {
      const ph = phases[b.phase++];
      b.phaseId = ph.id;
      if (ph.ai) b.controller.ai = { ...b.controller.ai, ...ph.ai };
      if (ph.damage) b.stats.meleeMult *= ph.damage;
      if (ph.speed) { b.stats.walkSpeed *= ph.speed; b.stats.depthSpeed *= ph.speed; }
      if (ph.adds?.length) this.spawnWave(ph.adds);
      this.world.events.emit('bossPhase', { boss: b, phase: ph, index: b.phase });
      if (ph.rage && !b.raged) { b.raged = true; this.world.events.emit('bossRage', { boss: b }); }
    }
  }

  // Has the boss here reached this phase (by id)?
  bossInPhase(id) {
    const b = this.boss;
    if (!b || !b.alive) return false;
    const i = this.bossPhases().findIndex((p) => p.id === id);
    return i >= 0 && b.phase > i;
  }

  // ------------------------------------------------------------ props & pickups

  updateProps() {
    this.chestPrompt = null;
    this.updateDiggers();
    if (!this.world.hold && !this.story?.holding) {
      for (const f of this.players ?? [this.player]) {
        if (!f?.alive || !f.grounded || !['idle','walk'].includes(f.state)) continue;
        const pr = this.props.filter(p=>p.kind==='chest' && !p.broken && !p.opened && !p.fly && Math.abs(p.x-f.x)<76 && Math.abs(p.z-f.z)<38 && Math.abs((p.y??0)-(f.h??0))<28).sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0];
        if (!pr) continue;
        this.chestPrompt = pr;
        if (f.controller.consume('padUp',6)) this.openChest(pr,f);
      }
    }
    for (const f of this.world.fighters) {
      // a swing's hitbox, or a blast of force (the Mage: f.propStrike, one tick)
      const ps = f.propStrike;
      const info = f.activeAttack ?? (ps ? (ps.key ?? (ps.key = { move: { breaksGuard: true } })) : null);
      if (f.team !== 'player' || !info) continue;
      const hb = f.activeAttack ? toWorldBox(f, info.hitbox ?? info.move.hitbox) : ps.box;
      for (const pr of this.props) {
        if (pr.broken || pr.opened || pr.hitBy.has(info)) continue;
        // (`lift`: drawn higher on the wall behind, so a blow at the boards as drawn lands too)
        const hw = (pr.hitW ?? pr.w) / 2;
        const box = { left: pr.x - hw, right: pr.x + hw, bottom: pr.y, top: pr.y + pr.h + (pr.lift ?? 0), z: pr.z };
        const depth = f.activeAttack ? (pr.reach ?? 30) : Math.max(ps.depth, pr.reach ?? 0);
        // (the convoy's horses, in harness ahead of the wagon: a blow on them lands on it, and
        // they shy in their traces: view/StageView.js horses)
        const team = pr.harness && pr.roll && !pr.escaped
          ? { left: pr.x + pr.w / 2 + pr.harness[0], right: pr.x + pr.w / 2 + pr.harness[1], bottom: pr.y, top: pr.y + pr.harness[2], z: pr.z } : null;
        const onTeam = !overlaps(hb, box, depth) && team && overlaps(hb, team, depth);
        if (!onTeam && !overlaps(hb, box, depth)) continue;
        pr.hitBy.add(info);
        if (onTeam) pr.teamHit = this.world.frame;
        // a kick doesn't break a crate or a chest: it sends it skidding off down the lane
        // (Rurik's Sparta kick, the Rogue's crescent kick, the Mage's force blast)
        const shoves = f.activeAttack ? info.move.bowl || info.move.fx === 'rkick' : true;
        if (shoves && KICKED.kinds.includes(pr.kind) && !pr.fall && !(pr.y > (this.terrain ? Math.max(0, this.terrain.groundAt(pr.x, pr.z)) : 0) + 4)) {
          if (!pr.fly) {
            pr.fly = { dir: f.facing, left: KICKED.range };
            this.world.events.emit('propKick', { prop: pr, dir: f.facing, by: f });
          }
          continue;
        }
        const heavy = f.activeAttack ? (info.move.breaksGuard || info.move.bowl ? 2 : 1) : ps.smash;
        const dir = Math.sign(pr.x - f.x) || f.facing;
        if (heavy < 2 && this.knockAbout(pr, dir)) continue; // (knocked off its stack, or over)
        pr.hp -= heavy; // heavies and kicks smash
        if (pr.hp > 0) { this.world.events.emit('propHit', { prop: pr, dir }); this.shakeOff(pr, dir); continue; }
        this.breakProp(pr, dir, false, Math.min(2, heavy));
      }
    }
    this.updateKicked();
    updateKickCarts(this);
    this.updateRolling();
    this.propTick++;
    this.updateChain();
    this.updateStacks();
    this.siegeWorks?.update();
    this.updateBlazes();
  }

  // Each prop takes its size from its painted look (data/stage.js PROP_LOOKS), so what's seen,
  // struck and stood on match; one with things stood on it gets a flat-topped look, and those
  // stand on the middle of its top face, never out past its edge. A look not named in the
  // level is picked by the prop's id, so it's the same every game (and on both online machines).
  fitLooks() {
    const byId = new Map(this.props.map((q) => [q.id, q]));
    const flat = (k) => PROP_LOOKS[k]?.top && !PROP_LOOKS[k].open && !PROP_LOOKS[k].round;
    for (const pr of this.props) {
      const under = pr.under != null ? byId.get(pr.under) : null;
      if (!pr.look && PROP_VARIANTS[pr.kind]) {
        const bearing = this.props.some((q) => q.under === pr.id);
        let pool = PROP_VARIANTS[pr.kind].filter((k) => (!bearing || flat(k)) && (!under?.vw || PROP_LOOKS[k].h * PROP_LOOKS[k].ar <= under.vw * 0.95));
        if (!pool.length) pool = PROP_VARIANTS[pr.kind];
        pr.look = pool[(pr.id * 7 + (pr.x >> 4)) % pool.length];
      } else if (!pr.look && PROP_LOOKS[pr.kind]) pr.look = pr.kind;
      const L = PROP_LOOKS[pr.look];
      if (!L || L.kind !== pr.kind) continue;
      // (a little bigger or smaller than the next: no two alike)
      let hh = (pr.id * 2654435761) >>> 0; hh = (hh ^ (hh >>> 15)) * 2246822519 >>> 0;
      const j = ['barrel', 'crate', 'urn'].includes(pr.kind) ? 0.94 + ((hh & 0xffff) / 0xffff) * 0.12 : 1;
      pr.h = Math.round(L.h * j * (pr.size ?? 1));
      pr.vw = Math.round(pr.h * L.ar);
      pr.w = Math.round(pr.vw * (['barrel', 'crate', 'urn', 'chest'].includes(pr.kind) ? 0.86 : 0.92));
      if (under) {
        const room = Math.max(0, ((under.vw ?? under.w) - pr.vw) / 2);
        pr.x = under.x + Math.max(-room, Math.min(room, pr.dx ?? 0));
        pr.y = under.y + Math.round(under.h * (PROP_LOOKS[under.look]?.top ?? 0.92));
      }
    }
  }

  // A fall of rock with people behind it (`dug: { from, every }`, the mine's last passage):
  // once you've broken it down to `from`, the trapped miners hear you and dig from their side
  // too, one blow of their picks every `every` frames, so the way opens faster while the
  // roof comes down (level 3 polish, 2026-11-27: the freed help dig).
  updateDiggers() {
    if (this.world.hold || this.story?.holding) return;
    for (const pr of this.props) {
      if (!pr.dug || pr.broken || pr.opened || pr.hp > pr.dug.from) continue;
      if (!pr.digging) { pr.digging = 1; this.world.events.emit('diggersHeard', { prop: pr }); }
      if (++pr.digging % pr.dug.every !== 0) continue;
      pr.hp -= 1;
      if (pr.hp > 0) { this.world.events.emit('propHit', { prop: pr, dir: -1, chain: true }); this.world.events.emit('diggerBlow', { prop: pr }); this.shakeOff?.(pr, -1); continue; }
      this.breakProp(pr, -1, false, 1);
    }
  }

  // A blow of `power` on a prop from outside a swing (a man flung into it, the next one in a
  // row going over): it loses that much and breaks, or rocks and cracks.
  strikeProp(pr, dir, power) {
    if (pr.broken || pr.opened || pr.escaped) return;
    if (!CHAIN.kinds.includes(pr.kind)) { this.breakProp(pr, dir); return; } // (as before: one bump and it's gone)
    if (power < 2 && this.knockAbout(pr, dir)) return;
    pr.hp -= power;
    if (pr.hp > 0) { this.world.events.emit('propHit', { prop: pr, dir, chain: true }); this.shakeOff(pr, dir); return; }
    this.breakProp(pr, dir, false, power);
  }

  // A light blow that moves it rather than breaks it: a crate up on another is knocked off.
  // True: done.
  knockAbout(pr, dir) {
    if (pr.broken || pr.fall || pr.tumble) return false;
    if (pr.under != null) {
      pr.under = null;
      pr.fall = { vh: 2.6, dir: dir * TUMBLE.off, spin: 1 };
      this.world.events.emit('propKnocked', { prop: pr, dir });
      return true;
    }
    // (a barrel no longer tips over and rolls off down the lane: Nick 2026-12-16 "no roll,
    // just cool satisfying breaks". A light blow cracks it where it stands; see StageView.propHit)
    return false;
  }

  // the one stacked on it is shaken off by the blow
  shakeOff(pr, dir) {
    for (const q of this.props) {
      if (q.under !== pr.id || q.broken || q.fall) continue;
      q.under = null;
      q.fall = { vh: 1.8, dir: dir * TUMBLE.shake, spin: 1 };
      this.world.events.emit('propKnocked', { prop: q, dir });
    }
  }

  // The ones packed against a prop that broke with force get knocked in turn (CHAIN).
  knockNeighbours(pr, dir, power) {
    if (power <= 0) return;
    for (const q of this.props) {
      if (q === pr || q.broken || q.opened || !CHAIN.kinds.includes(q.kind) || q.under === pr.id) continue;
      const dx = q.x - pr.x;
      if (Math.abs(q.z - pr.z) > CHAIN.depth || Math.abs(dx) > (pr.w + q.w) / 2 + CHAIN.gap) continue;
      if (Math.abs(dx) > 12 && Math.sign(dx) !== dir) continue; // (only the ones it's driven into)
      if (this.chain.some((c) => c.id === q.id)) continue;
      this.chain.push({ id: q.id, dir, power: power - 1 || 1, at: this.propTick + CHAIN.delay + Math.round(Math.abs(dx) / 20) });
    }
  }

  updateChain() {
    if (!this.chain.length) return;
    const due = this.chain.filter((c) => c.at <= this.propTick);
    this.chain = this.chain.filter((c) => c.at > this.propTick);
    for (const c of due) {
      const q = this.props.find((p) => p.id === c.id);
      if (q) this.strikeProp(q, c.dir, c.power);
    }
  }

  // One stacked on a prop that broke comes down: it drops, lands with a crack (and may go).
  updateStacks() {
    for (const pr of this.props) {
      const d = pr.fall;
      if (!d || pr.broken) continue;
      d.vh -= 0.7;
      pr.y += d.vh;
      pr.x += d.dir;
      if (pr.y > (pr.floorY ?? 0)) continue;
      pr.y = pr.floorY ?? 0;
      pr.fall = null;
      this.world.events.emit('propLand', { prop: pr });
      this.strikeProp(pr, d.dir, 1);
    }
  }

  // Lamp oil and a hay cart alight: they burn whoever stands in them, then go out.
  updateBlazes() {
    for (const b of this.blazes) {
      if (b.at === this.propTick && b.lamp) this.lampLands(b);
      if (b.at > this.propTick) continue;
      b.left--;
      for (const [id, c] of b.hz.cool) { if (c <= 1) b.hz.cool.delete(id); else b.hz.cool.set(id, c - 1); }
      if (b.left <= 0) { if (b.cart) { b.cart.burning = false; b.cart.burnt = true; this.world.events.emit('propBurnt', { prop: b.cart }); } continue; }
      for (const f of this.world.fighters) {
        if (b.foes && f.team === 'player') continue; // (a hero's own Hellfire Flask)
        if (Math.abs(f.x - b.x) > b.w / 2 || Math.abs(f.z - b.z) > b.d / 2 || f.h - b.y > 40) continue;
        this.hurt(b.hz, f, FIRE.damage, Math.sign(f.x - b.x) || 1, 'fire');
      }
    }
    this.blazes = this.blazes.filter((b) => b.left > 0);
  }

  // The lamp post comes down: what it lands on is smashed, its oil spills burning, and a hay
  // cart it falls on catches.
  lampLands(b) {
    const pr = b.lamp;
    this.world.events.emit('propImpact', { prop: pr, x: b.x, z: b.z, dir: b.dir });
    for (const q of this.props) {
      if (q === pr || q.broken || !CHAIN.kinds.includes(q.kind) || Math.abs(q.z - pr.z) > 34) continue;
      const lo = Math.min(pr.x, b.x + b.dir * 20); const hi = Math.max(pr.x, b.x + b.dir * 20);
      if (q.x + q.w / 2 < lo || q.x - q.w / 2 > hi) continue;
      if (q.kind === 'haycart' && !q.burning && !q.burnt) this.ignite(q);
      else if (q.kind !== 'haycart') this.chain.push({ id: q.id, dir: b.dir, power: 2, at: this.propTick + 1 });
    }
  }

  ignite(cart) {
    cart.burning = true;
    this.blazes.push({ x: cart.x, z: cart.z, y: cart.y ?? 0, w: cart.w * 0.9, d: 44, left: LAMP.cart, at: this.propTick, cart, hz: { cool: new Map() } });
    this.world.events.emit('propIgnite', { prop: cart });
  }

  // A terrain block with this `tag` stops being there (a portcullis raised by its
  // counterweight, a fall of rock dug out): the way on is open.
  openWay(tag) {
    for (const b of this.terrain?.blocks ?? []) {
      if (b.tag !== tag || b.gone) continue;
      b.solid = false;
      b.gone = true;
      this.world.events.emit('wayOpen', { block: b, tag });
    }
  }

  // A prop with `roll: { to, speed }` (the convoy's wagon) rolls away once its section's
  // fight is on, at speed px/s; reaching `to` it's gone up the road (escaped), and whoever
  // was in it with it (Story: rescue 'convoy').
  updateRolling() {
    for (const pr of this.props) {
      const R = pr.roll;
      if (!R || pr.broken || pr.escaped) continue;
      R.from ??= pr.x;
      if (pr.section !== this.index || !this.fightOn || pr.halted) continue; // (halted: stage/WoodTraps.js; on the prop, not its shared `roll` data)
      pr.x = Math.min(R.to, pr.x + R.speed / 60);
      if (pr.x >= R.to) {
        pr.escaped = true;
        this.world.events.emit('propEscaped', { prop: pr });
      }
    }
  }

  // Something of the level's own to strike (a rope, a lock, a cage, a rock fall: not the street's
  // barrels and crates) right in front of him: his swing is for that, so it isn't drawn off to
  // a man further up or down the lane (entities/heroFeel.js planAssist).
  workAhead(f, reach) {
    return this.props.some((pr) => !pr.broken && !pr.opened && !pr.escaped && !CHAIN.kinds.includes(pr.kind)
      && Math.abs(pr.z - f.z) <= (pr.reach ?? 30) && Math.abs((pr.y ?? 0) - f.h) < 90
      && (pr.x - f.x) * f.facing + (pr.hitW ?? pr.w) / 2 > 0 && (pr.x - f.x) * f.facing - (pr.hitW ?? pr.w) / 2 < reach);
  }

  // Ground that hurts at (x, z) for feet at height h, whether or not it's biting this very tick
  // (a fire grate between bursts counts): a hero sliding to a stop or stepping into a swing is
  // never carried onto it (entities/heroFeel.js). Walking onto it is still his own affair.
  dangerAt(x, z, h = 0) {
    const inBox = (q, w = q.w, d = q.d) => Math.abs(x - q.x) <= w / 2 && Math.abs(z - q.z) <= d / 2 && Math.abs(h - (q.y ?? 0)) <= 40;
    for (const hz of this.hazards) {
      if (this.index < hz.section - 1 || this.index > hz.last + 1) continue;
      if (hz.type === 'fire' || hz.type === 'beam') { if (inBox(hz)) return true; }
      else if (hz.type === 'blade') { if (Math.abs(x - hz.x) <= (hz.swing ?? 0) + 30 && Math.abs(z - hz.z) <= 20) return true; }
      else if (hz.type === 'caltrops') { if (Math.abs(x - hz.x) <= hz.w / 2 && z >= hz.z0 && z <= hz.z1 && h <= 4) return true; }
      else if (hz.type === 'dropgate') { if (hz.gate && hz.gate.phase !== 'up' && underGate(hz, x, z, 14)) return true; }
      else if (hz.type === 'stampede') { if (hz.live && x >= hz.x0 && x <= hz.x1 && Math.abs(z - hz.z) <= hz.d / 2) return true; }
      else if (hz.type === 'bombard') { if (hz.shells?.some((s) => Math.abs(x - s.x) <= (s.radius ?? hz.radius ?? 40) && Math.abs(z - s.z) <= (s.depth ?? hz.depth ?? 30))) return true; }
    }
    if (this.blazes.some((b) => b.left > 0 && inBox(b))) return true;
    for (const t of this.woodTraps?.traps ?? []) {
      if (t.type === 'stakes' ? inBox(t) : t.type === 'snare' ? !t.sprung && inBox(t, TRAPS.snare.reach * 2, TRAPS.snare.reach * 1.4)
        : t.type === 'deadfall' && (t.state ?? 'set') === 'set' && inBox(t, TRAPS.deadfall.wire * 2, TRAPS.deadfall.lane * 2)) return true;
    }
    return false;
  }

  // A solid prop or piece of clutter at (x, z) for feet at height h (null: the way is clear).
  // A prop knocked flying, broken, or hung on the back wall isn't one.
  solidAt(x, z, h) {
    for (const pr of this.props) {
      if (pr.kind === 'pine') { const r = this.pineFoot(pr, x, z, h); if (r) return r; continue; }
      const k = SOLID_PROPS[pr.kind];
      if (!k || pr.broken || pr.fly || pr.lift || pr.escaped || pr.fall || pr.tumble) continue;
      const y = pr.y ?? 0;
      if (h >= y + pr.h - STEP || h + 60 < y) continue; // (over it, or on the ground under its ledge)
      const dz = SOLID_DEEP[pr.kind] ?? SOLID_DEPTH;
      if (Math.abs(x - pr.x) < pr.w * k + SOLID_EDGE && Math.abs(z - pr.z) < dz + SOLID_EDGE) return { soft: true, prop: pr, x0: pr.x - pr.w * k, x1: pr.x + pr.w * k, z0: pr.z - dz, z1: pr.z + dz };
    }
    // Vincent's iron cage at the Iron Gates (view/NpcView.js drawGatewright): it stands where
    // he was held, locked or open, and you go round it. Nick, 2027-01-01: "you can walk
    // through his cage". Its lock is picked from in front (Story.pickLock reaches over it).
    for (const n of this.story?.npcs ?? []) {
      if (n.pose !== 'gatewright' || !['trapped', 'free'].includes(n.state)) continue;
      const y = n.h ?? 0; const c = VCAGE_FOOT;
      if (h >= y + c.h - STEP || h + 60 < y) continue;
      const cz = n.home.z + c.dz;
      if (Math.abs(x - n.home.x) < c.hw + SOLID_EDGE && Math.abs(z - cz) < c.hd + SOLID_EDGE) return { soft: true, x0: n.home.x - c.hw, x1: n.home.x + c.hw, z0: cz - c.hd, z1: cz + c.hd };
    }
    for (const d of this.solidDecor) {
      if (h >= d.top - STEP) continue;
      if (Math.abs(x - d.x) < d.hw + SOLID_EDGE && Math.abs(z - d.z) < d.hd + SOLID_EDGE) return { soft: true, x0: d.x - d.hw, x1: d.x + d.hw, z0: d.z - d.hd, z1: d.z + d.hd };
    }
    return null;
  }

  // Gallows Wood's notched pine: its trunk standing, and once it's chopped, its stump (roots and
  // the foot of the trunk, up to the notch) still stands where it was. Nick, 2026-12-20: "you can
  // walk through the tree" (the stump). The box is the painted trunk's width just above the
  // roots (view/WoodTrapsView.js: trap_pine_stump at 430/720, mirrored when it falls right),
  // not the old narrow 22px one; too tall to step over, a jump clears it.
  pineFoot(pr, x, z, h) {
    if (pr.fly || pr.lift || pr.escaped) return null;
    const y = pr.y ?? 0;
    const top = pr.broken ? PINE_STUMP.h : pr.h;
    if (h >= y + top - STEP || h + 60 < y) return null;
    const flip = (pr.fellDir ?? 1) > 0;
    const x0 = pr.x - (flip ? PINE_STUMP.back : PINE_STUMP.front); const x1 = pr.x + (flip ? PINE_STUMP.front : PINE_STUMP.back);
    const z0 = pr.z - PINE_STUMP.d; const z1 = pr.z + PINE_STUMP.d;
    if (x > x0 - SOLID_EDGE && x < x1 + SOLID_EDGE && z > z0 - SOLID_EDGE && z < z1 + SOLID_EDGE) return { soft: true, prop: pr, x0, x1, z0, z1 };
    return null;
  }

  breakProp(pr, dir, blast = false, power = 0) {
    if (pr.broken || pr.opened) return;
    pr.broken = true;
    pr.fly = null;
    pr.fall = null;
    this.world.events.emit('propBreak', { prop: pr, dir, blast, power });
    // what was stacked on it comes down (updateStacks); the ones packed round it get knocked
    for (const q of this.props) {
      if (q.under !== pr.id || q.broken) continue;
      q.under = null;
      q.fall = { vh: 1.5, dir: dir * 0.7 || 0 };
    }
    this.knockNeighbours(pr, dir, blast ? 3 : power);
    // a lamp post topples the way it was struck (LAMP)
    if (pr.kind === 'lamppost') {
      const d = dir || 1;
      this.blazes.push({ lamp: pr, x: pr.x + d * LAMP.reach, z: pr.z + 4, y: pr.y ?? 0, w: LAMP.oilW, d: LAMP.oilD, dir: d, left: LAMP.oil, at: this.propTick + LAMP.fall, hz: { cool: new Map() } });
    }
    const lastOfTag = !pr.tag || !this.props.some((q) => q.tag === pr.tag && !q.broken);
    if (pr.opens && lastOfTag) this.openWay(pr.opens); // (two chains on one gate: both must go)
    if (pr.tag && lastOfTag) this.world.events.emit('propsDown', { tag: pr.tag });
    if (pr.challenge) this.ringBell(pr);
    // coins spill from the breakables (data/shop.js COINS)
    if (pr.kind === 'barrel' || pr.kind === 'crate' || pr.kind === 'urn') this.coins.spill(pr.kind, pr.x, pr.z + 6, pr.y ?? 0);
    if (pr.drop) {
      // a wall's shrine sits in the alcove behind it; everything else rolls out in front
      const z = pr.kind === 'wall' ? pr.z + 6 : Math.min(this.world.bounds.maxZ - 5, pr.z + 14);
      this.pickups.push({ kind: pr.drop, x: pr.x, z, y: pr.y ?? 0, age: 0, taken: false, secret: !!pr.secret });
    }
  }

  openChest(pr, by) {
    if (pr.kind !== 'chest' || pr.broken || pr.opened) return;
    pr.opened = true;
    pr.fly = null;
    this.world.events.emit('chestOpen', {prop:pr,by});
    this.coins.spill('chest', pr.x, pr.z + 10, pr.y ?? 0); // (a chest bursts with coins: data/shop.js)
    if (pr.drop) this.pickups.push({kind:pr.drop,x:pr.x,z:Math.min(this.world.bounds.maxZ-5,pr.z+14),y:pr.y??0,age:0,taken:false,secret:!!pr.secret});
  }

  // BOSS LOOT: a boss always drops a trophy; an elite (a big man) sometimes does. Which
  // trophy it is gets decided when it's picked up (data/trophies.js pickTrophy), so the
  // stage — and an online game's two copies of it — only agree on where it lies.
  dropLoot(f) {
    if (f.lootDropped || f.team !== 'enemy') return;
    const boss = !!f.stats.boss;
    if (!boss && (f.stats.maxHealth < LOOT.eliteHealth || this.world.roll(f.id, 4100) >= LOOT.eliteChance)) return;
    f.lootDropped = true;
    const x = Math.max(this.world.bounds.minX + 20, Math.min(this.world.bounds.maxX - 20, f.x));
    const z = Math.max(this.world.bounds.minZ + 5, Math.min(this.world.bounds.maxZ - 5, f.z + 10));
    const y = this.terrain ? Math.max(0, this.terrain.groundAt(x, z)) : 0;
    const pk = { kind: 'trophy', from: boss ? 'boss' : 'elite', boss: f.stats.name, x, z, y, age: 0, taken: false };
    this.pickups.push(pk);
    this.world.events.emit('lootDrop', { pickup: pk, fighter: f });
  }

  // A man drops a coin or two as he falls, a big man or a boss a purse (data/shop.js COINS)
  dropPurse(f) {
    if (f.pursed || f.team !== 'enemy' || f.dummy) return;
    f.pursed = true;
    this.coins.fell(f.stats.boss ? 'boss' : f.stats.maxHealth >= LOOT.eliteHealth ? 'elite' : 'foe', f.x, f.z, this.terrain ? Math.max(0, this.terrain.groundAt(f.x, f.z)) : 0);
  }

  // A Phoenix Feather burns up (combat/ShopGear.js): everyone near the hero is set alight
  phoenixBlast(f, P) {
    const hz = { cool: new Map(), x: f.x, z: f.z };
    for (const m of [...this.world.fighters]) {
      if (m.team !== 'enemy' || !m.alive || Math.abs(m.x - f.x) > P.burnR || Math.abs(m.z - f.z) > P.burnD) continue;
      this.hurt(hz, m, m.stats.boss ? m.stats.maxHealth * 0.08 : m.stats.maxHealth * 2, Math.sign(m.x - f.x) || 1, 'fire');
    }
  }

  // A Hellfire Flask thrown (combat/ShopGear.js): a pool of fire ahead of the hero that burns
  // the men in it (never the heroes: `foes`)
  hellfire(f, H) {
    const b = this.world.bounds;
    let x = Math.max(b.minX + H.w / 2, Math.min(b.maxX - H.w / 2, f.x + (f.facing || 1) * H.ahead));
    // (over a pit it breaks short, on the last firm ground: fire doesn't burn on air)
    for (let i = 0; i < 10 && this.terrain && this.terrain.groundAt(x, f.z) < -20; i++) x += (f.x - x) * 0.25;
    const y = this.terrain ? Math.max(0, this.terrain.groundAt(x, f.z)) : 0;
    this.blazes.push({ x, z: f.z, y, w: H.w, d: H.d, left: H.frames, at: this.propTick + 15, foes: true, flask: true, hz: { cool: new Map() } });
    this.world.events.emit('hellfire', { fighter: f, x, z: f.z });
  }

  // THE TRAVELLING TRADER (data/shop.js): a hero standing by him can trade, once no fight is
  // on near him. `traderPrompt`: { hero, open } for the view; 'shopOpen' asks the arena.
  updateTrader() {
    const T = this.trader;
    this.traderPrompt = null;
    if (!T || this.world.hold || this.story?.holding) return;
    T.y = this.terrain ? Math.max(0, this.terrain.groundAt(T.x, T.z)) : 0;
    for (const f of this.players ?? []) {
      if (!f?.alive || !f.grounded || !['idle', 'walk'].includes(f.state)) continue;
      if (Math.abs(f.x - T.x) > SHOP.reach || Math.abs(f.z - T.z) > SHOP.depth) continue;
      const fight = this.world.fighters.some((m) => m.team === 'enemy' && m.alive && !m.dummy && !m.lurking && Math.abs(m.x - T.x) < SHOP.fightNear);
      this.traderPrompt = { hero: f, open: !fight };
      if (f.controller.consume('padUp', 6)) this.world.events.emit(fight ? 'shopShut' : 'shopOpen', { fighter: f, trader: T });
      break;
    }
  }

  // Kicked crates and chests: they skid along the lane and burst on the first enemy they
  // reach, hurting and flooring everyone close by. One that meets nobody breaks where it stops.
  updateKicked() {
    const end = this.sections[this.sections.length - 1].x1 - PAD;
    for (const pr of this.props) {
      const fl = pr.fly;
      if (!fl || pr.broken) continue;
      const step = KICKED.speed / 60;
      pr.x += fl.dir * step;
      // (off the end of a ledge, or into its side: it breaks there)
      const offEdge = this.terrain && this.terrain.groundAt(pr.x + fl.dir * pr.w / 2, pr.z) !== (pr.y || 0) && this.terrain.groundAt(pr.x, pr.z) !== (pr.y || 0);
      fl.left -= step;
      const near = (f, rx, rz) => f.team === 'enemy' && f.alive && Math.abs(f.x - pr.x) <= rx && Math.abs(f.z - pr.z) <= rz;
      const struck = this.world.fighters.some((f) => near(f, pr.w / 2 + 16, KICKED.lane));
      if (!struck && !offEdge && fl.left > 0 && pr.x > PAD && pr.x < end) continue;
      if (struck) {
        const hz = { cool: new Map(), x: pr.x, z: pr.z };
        for (const f of this.world.fighters) {
          if (near(f, KICKED.radius, KICKED.depth)) this.hurt(hz, f, KICKED.damage, Math.sign(f.x - pr.x) || fl.dir, 'crate');
        }
      }
      this.breakProp(pr, fl.dir, struck);
    }
  }

  updatePickups() {
    for (const pk of this.pickups) {
      pk.age++;
      if (pk.taken || pk.age < 20) continue;
      const p = this.players.find((q) => q.alive && Math.abs(q.x - pk.x) <= 30 && Math.abs(q.z - pk.z) <= 24 && Math.abs(q.h - (pk.y ?? 0)) <= 40);
      if (!p) continue;
      pk.taken = true;
      const def = PICKUPS[pk.kind];
      if (def.heal) p.health = Math.min(p.stats.maxHealth, p.health + p.stats.maxHealth * def.heal);
      if (def.mana) p.mana = p.stats.maxMana;
      // a treasure is worth a fortune to the trader (data/shop.js COINS.treasure)
      if (def.score) this.coins.spill('treasure', pk.x, pk.z, pk.y ?? 0);
      if (pk.secret) {
        this.stats.secrets++;
        this.world.events.emit('secretFound', { pickup: pk, count: this.stats.secrets, total: this.secretsTotal });
      }
      this.world.events.emit('pickup', { pickup: pk, def, fighter: p });
    }
    this.pickups = this.pickups.filter((pk) => !pk.taken);
  }

  // ------------------------------------------------------------ hazards

  updateHazards() {
    for (const hz of this.hazards) {
      // only the hazards near the action run (the rest wait, so their timing is fresh)
      if (this.index < hz.section - 1 || this.index > hz.last + 1) {
        if (hz.type === 'bombard' && hz.shells?.length) hz.shells = []; // (left behind: its marks don't stay frozen on the ground)
        continue;
      }
      hz.t++;
      for (const [id, c] of hz.cool) { if (c <= 1) hz.cool.delete(id); else hz.cool.set(id, c - 1); }
      if (hz.type === 'fire') this.updateFire(hz);
      else if (hz.type === 'beam') this.updateBeam(hz);
      else if (hz.type === 'stampede') this.updateStampede(hz);
      else if (hz.type === 'collapse') this.updateCollapse(hz);
      else if (hz.type === 'bombard') this.updateBombard(hz);
      else if (hz.type === 'ballista') this.updateBallista(hz);
      else if (hz.type === 'drift') this.updateDrift(hz);
      else if (hz.type === 'hook') updateWardenHook(this, hz);
      else if (hz.type === 'dropgate') {
        // (section.gatesUpForBoss: once its boss is on, each gate finishes the drop it's in
        // and then stays up until he's dead, so the fight has the whole room. The winch
        // twins, Nick 2027-01-01: "you dont have much space to fight them in")
        if (hz.gate?.phase === 'up' && this.gatesHeldUp(hz)) { hz.t--; continue; }
        updateDropGate(this, hz); // (the Iron Gates: stage/GatesTraps.js)
      }
      else if (hz.type === 'caltrops') updateCaltrops(this, hz);
      else this.updateBlade(hz);
    }
  }

  // a drop gate held up while its section's boss (or either twin) still stands
  gatesHeldUp(hz) {
    const sec = this.sections[hz.section];
    return !!sec?.gatesUpForBoss && this.index === hz.section && this.bossSpawned && !!this.boss?.alive;
  }

  // phase of a fire grate: 'idle' | 'warn' | 'burst'
  firePhase(hz) {
    const t = hz.t % FIRE.period;
    return t < FIRE.warn ? 'idle' : t < FIRE.burst ? 'warn' : 'burst';
  }

  // The fire grates erupting right now, near the action (for effects/Burn.js).
  activeFires() {
    return this.hazards.filter((hz) => hz.type === 'fire' && hz.look !== 'steam' && Math.abs(hz.section - this.index) <= 1 && this.firePhase(hz) === 'burst');
  }

  updateFire(hz) {
    if (!this.beamLive(hz)) { hz.t = hz.phase ?? 0; return; } // (a `when` not met yet: it stays cold)
    const t = hz.t % FIRE.period;
    if (t === FIRE.warn) this.world.events.emit('hazardWarn', { hazard: hz });
    if (t === FIRE.burst) this.world.events.emit('hazardFire', { hazard: hz });
    if (this.firePhase(hz) !== 'burst') return;
    for (const f of this.world.fighters) {
      if (Math.abs(f.x - hz.x) > hz.w / 2 || Math.abs(f.z - hz.z) > hz.d / 2 || f.h - (hz.y ?? 0) > 40) continue;
      this.hurt(hz, f, FIRE.damage, Math.sign(f.x - hz.x) || 1, hz.look === 'steam' ? 'steam' : 'fire');
    }
  }

  // Is a falling-beam (or fire-grate) hazard live right now? ('rage': only while its boss rages;
  // 'phase:<id>': only once he has reached that phase)
  beamLive(hz) {
    if ((hz.if || hz.unless) && this.story && !this.story.ok(hz)) return false; // (the rescued come back to help: only if they were saved)
    if (hz.until?.startsWith('phase:') && this.bossInPhase(hz.until.slice(6))) return false; // (its time is over)
    if (hz.until === 'clear' && this.index === hz.section && this.phase !== 'fight') return false; // (its section's fight won: the bowmen are gone)
    if (!hz.when) return true;
    if (hz.when.startsWith('freed:')) return !!this.story?.rescued.has(hz.when.slice(6));
    if (hz.when.startsWith('broken:')) return this.props.some((pr) => pr.tag === hz.when.slice(7) && pr.broken); // (a thing smashed sets it off: the mine's steam main)
    if (hz.when.startsWith('wave:')) return this.index === hz.section && this.phase === 'fight' && this.waveIndex >= +hz.when.slice(5); // (from that wave of its section's fight on: the Keep's three headsmen)
    if (hz.when.startsWith('rise:')) return this.index === hz.section && (this.keep?.rise.level ?? 0) >= +hz.when.slice(5); // (the Keep's prison wing: the fire has reached this tier)
    const b = this.boss;
    if (!b || !b.alive || this.index < hz.section || this.index > hz.last) return false;
    if (hz.when === 'boss') return true;
    if (hz.when === 'rage') return !!b.raged;
    return hz.when.startsWith('phase:') && this.bossInPhase(hz.when.slice(6));
  }

  // phase of a beam: 'idle' | 'warn' (creaking, its shadow on the ground); it falls as the
  // warning ends. (warnT: 0..1 through the warning, for the view)
  beamPhase(hz) {
    const P = hz.period ?? BEAM.period; const W = hz.warn ?? BEAM.warn;
    const k = hz.t % P;
    return k >= P - W ? { phase: 'warn', warnT: (k - (P - W)) / W, since: Infinity } : { phase: 'idle', warnT: 0, since: k };
  }

  updateBeam(hz) {
    if (!this.beamLive(hz)) { hz.t = hz.phase ?? 0; hz.wasLive = false; return; }
    if (!hz.wasLive) { hz.wasLive = true; hz.t = hz.phase ?? 0; } // (starts its count when it goes live)
    const P = hz.period ?? BEAM.period;
    if (hz.t % P !== 0 || hz.t === 0) return;
    // it comes down
    const y = this.terrain ? Math.max(0, this.terrain.groundAt(hz.x, hz.z)) : 0;
    hz.y = y;
    this.world.events.emit('beamCrash', { hazard: hz });
    for (const f of this.world.fighters) {
      if (Math.abs(f.x - hz.x) > hz.w / 2 || Math.abs(f.z - hz.z) > hz.d / 2 || f.h - y > BEAM.lethalH) continue;
      this.hurt(hz, f, BEAM.damage, Math.sign(f.x - hz.x) || 1, 'beam');
    }
  }

  // A stampede lane (the village stables): `count` horses burst out of the stable door
  // (`door`: {x, z}, its threshold), slant down across the yard to their lane (z) and run
  // it flat out to its end (x1, or x0 for dir -1), every `period` frames, `runs` times, then
  // they're gone. Each run is warned first (`warn` frames: the path it will take lights up).
  // Whoever is in their way when they pass is trampled: knocked flat and thrown along it.
  // (No door: they run the whole lane, from x0, or x1 going back.)
  // `fodder`: a roster sent on each time a run is warned, from off-screen on the side the
  // herd is running to, down its lane, so they walk straight into it (while the fight is on).
  // `look: 'cart'` (Hollow Mountain): runaway ore carts loosed down the rails instead, `speed`
  // px a frame and `gap` px apart; the same rules (jump clear, or be run down; an enemy in
  // their way is smashed apart, so knock them onto the rails).
  // Its state for the view: stampedeState(hz) -> { phase: 'idle'|'warn'|'run', warnT, heads, dir, path }
  // (heads: { x, z, i, out }: out = px it has come out of the door)
  stampedePath(hz) {
    if (hz.path) return hz.path;
    const dir = hz.dir ?? 1;
    const end = dir > 0 ? hz.x1 : hz.x0;
    const d = hz.door;
    const pts = d
      ? [{ x: d.x, z: d.z }, { x: d.x + dir * Math.max(0, hz.z - d.z) * STAMPEDE.slant, z: hz.z }, { x: end, z: hz.z }]
      : [{ x: dir > 0 ? hz.x0 : hz.x1, z: hz.z }, { x: end, z: hz.z }];
    const segs = [];
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      segs.push({ a: pts[i - 1], b: pts[i], s0: len, l });
      len += l;
    }
    hz.path = { dir, pts, segs, len };
    return hz.path;
  }

  // the point s px along a stampede's path (on past its end, the way the last stretch runs)
  stampedeAt(path, s) {
    const sg = path.segs.find((q) => s <= q.s0 + q.l) ?? path.segs[path.segs.length - 1];
    const u = sg.l ? (s - sg.s0) / sg.l : 0;
    return { x: sg.a.x + (sg.b.x - sg.a.x) * u, z: sg.a.z + (sg.b.z - sg.a.z) * u };
  }

  stampedeState(hz) {
    const P = hz.period ?? STAMPEDE.period;
    const W = hz.warn ?? STAMPEDE.warn;
    const path = this.stampedePath(hz);
    const idle = { phase: 'idle', warnT: 0, heads: [], dir: path.dir, path };
    if (!hz.live || hz.lt < 0) return idle;
    const k = hz.lt % P;
    if (hz.lt >= P * (hz.runs ?? Infinity)) return idle;
    if (k < W) return { ...idle, phase: 'warn', warnT: k / W };
    const lead = (k - W) * (hz.speed ?? STAMPEDE.speed);
    const gap = hz.gap ?? STAMPEDE.gap;
    const heads = [];
    for (let i = 0; i < (hz.count ?? 3); i++) {
      const out = lead - i * gap;
      if (out < 0 || out > path.len + gap) continue; // (still inside, or gone)
      const at = this.stampedeAt(path, out);
      // (a little out of line, so they read as a herd, not a train; carts keep to their rails)
      if (hz.look !== 'cart') at.z += ((i * 37) % 3 - 1) * hz.d * 0.22;
      heads.push({ x: at.x, z: at.z, i, out });
    }
    if (!heads.length) return idle;
    return { ...idle, phase: 'run', heads };
  }

  updateStampede(hz) {
    // (`during: 'fight'`: only while its own section's fight is on; it starts over each time)
    if (hz.during === 'fight' && !(this.index === hz.section && this.phase === 'fight')) {
      if (hz.live && this.stampedeState(hz).phase === 'run') { hz.lt++; return; } // (a cart already loose runs on out)
      hz.live = false; return;
    }
    if (!hz.live) {
      if (!this.beamLive(hz)) return;
      hz.live = true;
      hz.lt = -(hz.phase ?? 0); // (the lanes go in turn)
    }
    hz.lt++;
    if (hz.lt < 0) return;
    const S = this.stampedeState(hz);
    const k = hz.lt % (hz.period ?? STAMPEDE.period);
    if (S.phase === 'warn' && k === 0) {
      this.world.events.emit('stampedeWarn', { hazard: hz });
      this.sendFodder(hz);
    }
    if (k === (hz.warn ?? STAMPEDE.warn) && S.phase === 'run') this.world.events.emit('stampedeBurst', { hazard: hz });
    if (S.phase !== 'run') return;
    // the herd goes straight through whatever stands in its lane: barrels, crates, a cart
    for (const pr of this.props) {
      if (pr.broken || !CHAIN.kinds.includes(pr.kind) || pr.kind === 'lamppost') continue;
      if (S.heads.some((hd) => Math.abs(pr.x - hd.x) <= STAMPEDE.reach + pr.w / 2 && Math.abs(pr.z - hd.z) <= hz.d / 2 + 8)) this.breakProp(pr, S.dir, false, 3);
    }
    for (const f of this.world.fighters) {
      if (f.h > 70) continue; // (jumped clear)
      const hit = S.heads.find((hd) => Math.abs(f.x - hd.x) <= (hz.reach ?? STAMPEDE.reach) && Math.abs(f.z - hd.z) <= hz.d / 2);
      if (!hit) continue;
      if (hz.cool.has(f.id)) continue;
      this.hurt(hz, f, STAMPEDE.damage, S.dir, 'trample');
    }
  }

  // a stampede in this section still to run that sends men down its lane (its fight goes on till it's done)
  stampedeSending() {
    return this.hazards.some((hz) => hz.type === 'stampede' && hz.fodder?.length && hz.section === this.index
      && hz.live && hz.lt < (hz.period ?? STAMPEDE.period) * (hz.runs ?? 1));
  }

  sendFodder(hz) {
    if (!hz.fodder?.length || this.index !== hz.section || this.boss?.alive) return; // (even with its waves beaten: they come for the horses' freer)
    const room = STAMPEDE.maxFoes - this.livingFoes().length;
    if (room <= 0) return;
    const heroes = this.players.filter((p) => p.alive);
    const side = this.stampedePath(hz).dir;
    hz.fodder.slice(0, room).forEach((type, k) => {
      const e = createEnemy(this.world, type, offscreenX(this.world, heroes, side, k), hz.z + ((k % 3) - 1) * hz.d * 0.3, { entering: true });
      this.setOnGround(e);
    });
  }

  // The mine coming down behind you (Hollow Mountain): once its section starts, a front of
  // falling rock runs from x0 toward `to` at `speed` px/s, lurching on at `surge.mult` times
  // that for `surge.for` frames every `surge.every`. Anyone it catches is battered and thrown
  // on ahead of it, onto firm ground (never into the drop); it stops at `to` (the way on is up
  // to you from there). The chase runs over several sections, one collapse in each: the next
  // one picks up where the last one's rock was (it doesn't jump ahead), and a death puts it
  // back at its own x0.
  updateCollapse(hz) {
    if (hz.section !== this.index) { if (hz.section > this.index) hz.front = null; return; }
    if (hz.front == null) {
      hz.front = hz.x0;
      hz.run = 0;
      // (taking over from the last stretch's rock, which goes with it)
      for (const o of this.hazards) {
        if (o.type !== 'collapse' || o === hz || o.front == null) continue;
        hz.front = Math.min(hz.front, o.front);
        o.front = null;
      }
      const chained = hz.front < hz.x0;
      // (a fresh start, at the stretch's checkpoint: the mountain rumbles for a beat before the
      // wall comes on, so a man just stood up there has time to see it and run; level 3 review)
      hz.grace = chained ? 0 : COLLAPSE.grace;
      this.world.events.emit('collapseStart', { hazard: hz, chained });
    }
    if (this.story?.holding) return; // (not while a held scene plays)
    if (hz.grace > 0) { hz.grace--; return; }
    hz.surging = !!hz.surge && hz.run % hz.surge.every >= hz.surge.every - hz.surge.for;
    hz.run++;
    const C = COLLAPSE;
    const last = Math.min(...this.players.filter((q) => q.alive).map((q) => q.x));
    // (a `steady` wall comes on at one speed, never lurching or running to catch up: Nick 2026-11-28)
    const k = hz.steady ? 1 : (hz.surging ? hz.surge.mult : 1) * (last - hz.front > C.chase ? C.chaseMult : 1);
    let step = hz.speed * k / 60;
    // (a `leash`: never left far behind, off the screen; it eases up to a sprinter's pace,
    // its extra speed growing with how far back it is, so it never jumps: Nick 2026-12-27)
    if (hz.leash && Number.isFinite(last)) step += Math.min(C.leashMax / 60, Math.max(0, last - hz.leash - hz.front) * C.leashPull);
    hz.front = Math.min(hz.to, hz.front + step);
    for (const f of this.world.fighters) {
      if (!f.alive || f.x > hz.front + (hz.lethal ? C.kill : C.reach)) continue;
      // a `lethal` wall doesn't knock you on: it takes you, and you burst under it (no dodge
      // through a falling mountain); a man kept alive by test mode is still thrown clear
      if (hz.lethal && !f.immortal && !f.spare && !f.cinematic && !f.entering) { this.crushUnder(hz, f); continue; }
      const hit = !hz.cool.has(f.id) && !f.invincible;
      this.hurt(hz, f, hz.damage ?? C.damage, 1, 'beam');
      f.x = this.collapseLanding(f, hz.front + C.reach + (hit ? C.throw : 4));
    }
  }

  // Caught by a lethal collapse: crushed, torn apart under the rock (Gore.blowApart, thrown on
  // ahead of it), the whole screen shaking (StageView 'collapseCrush').
  crushUnder(hz, f) {
    f.health = 0;
    f.flash = 6;
    f.fsm.change('dead');
    const e = {
      attacker: null, defender: f, dir: 1, kind: 'hazard', hazard: 'collapse',
      move: { cut: 'crush', damage: 999, hitstop: 8, fx: 'trample' },
      // (a hero's painted body can't be torn like an enemy's: he's hidden and burst in meat by
      // StageView 'collapseCrush' / ArenaScene instead, `crushed` until he rises again)
      x: f.x, z: f.z, h: f.h + f.stats.body.h * 0.5, damage: 999, fatality: f.team === 'player' ? 'none' : 'explode',
    };
    f.fatality = e.fatality;
    f.crushed = true;
    this.world.events.emit('hazardHit', { hazard: hz, fighter: f, kind: 'collapse' });
    this.world.events.emit('collapseCrush', { hazard: hz, fighter: f });
    this.world.events.emit('hit', e);
    this.world.events.emit('kill', e);
  }

  // Where the collapse throws a man it caught: the first spot at or past x with firm ground
  // under him wide enough to land on (not a drop, not a rotten plank).
  collapseLanding(f, x) {
    const T = this.terrain;
    if (!T) return Math.max(f.x, x);
    const firm = (at) => T.safeAt(at, f.z) && T.groundAt(at, f.z) >= 0;
    let at = Math.max(f.x, x);
    for (let k = 0; k < 120 && !(firm(at) && firm(at + COLLAPSE.land)); k++) at += 10;
    // (onto a ledge: stood on it, not inside it)
    const g = T.groundAt(at, f.z);
    if (g > f.h) { f.h = f.floor = g; f.floorBlock = T.blockAt(at, f.z); }
    return at;
  }

  // How many stones a bombardment throws a volley right now: its `shots`, but never more
  // than the catapults (props tagged `silence`) still standing; none once they're all gone
  // or before its `when`.
  bombardShots(hz) {
    if (this.index < hz.section || this.index > hz.last || !this.beamLive(hz)) return 0;
    const n = hz.shots ?? BOMBARD.shots;
    if (!hz.silence) return n;
    const standing = this.props.filter((pr) => pr.tag === hz.silence && !pr.broken).length;
    return Math.min(n, standing);
  }

  // A bowman's high shot (event 'bowmanLoft'): one landing mark where he aimed, kept off a
  // drop's very edge and inside the lane; its arrows leave his bow now (the view flies them
  // from `src`) and land after the warning.
  loftArrows({ fighter: f, x, z }) {
    const hz = this.bowShots;
    if (!hz || this.story?.holding) return;
    const b = this.world.bounds;
    x = Math.max(b.minX + 20, Math.min(b.maxX - 20, x));
    z = Math.max(b.minZ + 10, Math.min(b.maxZ - 10, z));
    if (this.nearDrop(x, z, BOMBARD.arrowClear)) return;
    hz.shells.push({ x, z, from: hz.t, land: hz.t + BOWMAN.loft.warn, post: null, src: { x: f.x + f.facing * 20, y: f.z - (f.floor ?? 0) - 120 } });
    this.world.events.emit('shellLaunch', { hazard: hz, count: 1 });
  }

  // The catapults on the heights (the Shattered Ascent): every `period` frames a volley,
  // a stone aimed near each hero in turn (where it will land is known at once: the view
  // shows its shadow); after `warn` frames it lands and hurts whoever is under it, Ashen
  // men too. Not while a held scene plays. (World.roll: the same on every machine.)
  updateBombard(hz) {
    hz.shells ??= [];
    const B = BOMBARD;
    const held = this.story?.holding;
    const shots = this.bombardShots(hz);
    // Boss-support archers launch their first warned volley at fight start,
    // rather than waiting for the next arbitrary point in the section's clock.
    if (hz.when === 'boss' && shots && !held && !hz.bombardStarted) {
      hz.bombardStarted = true;
      hz.t = 0;
    }
    if (!shots) { hz.shells = hz.shells.filter((s) => s.land >= hz.t); }
    // a post wrecked: what it had in the air is gone, its marks off the ground with it
    if (hz.silence && hz.shells.length && !hz.destructive) {
      const down = new Set(this.props.filter((pr) => pr.tag === hz.silence && pr.broken).map((pr) => pr.id));
      if (down.size) hz.shells = hz.shells.filter((s) => s.post == null || !down.has(s.post));
    }
    const arrows = hz.look === 'arrows';
    const P = Math.round((hz.period ?? B.period) * (arrows ? ARROW_SLOW : 1));
    if (shots && !held && hz.t % P === 0) {
      // (your own people's stones go for the Ashen, never for a boss: he's yours)
      const heroes = hz.friendly
        ? this.livingFoes().filter((e) => !e.entering && !e.stats.boss)
        : this.players.filter((p) => p.alive);
      const b = this.world.bounds;
      // which post looses each one (Nick, 2026-11-23: wreck a post and its marks go with it)
      const posts = hz.silence ? this.props.filter((pr) => pr.tag === hz.silence && !pr.broken) : [];
      let fired = 0;
      const volley = Math.floor(hz.t / P); // (they take turns: with three catapults up, a different two throw each time)
      const shells = [];
      for (let i = 0; i < shots && heroes.length; i++) {
        const p = heroes[i % heroes.length];
        const covered = (q) => hz.cover && q.x >= hz.cover.x0 && q.x <= hz.cover.x1 && q.z >= hz.cover.z0 && q.z <= hz.cover.z1;
        if (covered(p)) continue;
        const r = this.world.rngFor(hz.id, hz.t + i);
        const ahead = Math.sign(p.vx || p.facing || 1);
        let x = p.x + (r() * 2 - 1) * B.spread * 0.6 + ahead * (i % 2 ? B.spread : B.spread * 0.3);
        const z = Math.max(b.minZ + 10, Math.min(b.maxZ - 10, p.z + (r() * 2 - 1) * 50));
        x = Math.max(b.minX + 20, Math.min(b.maxX - 20, x));
        if (!hz.scenery && this.nearDrop(x, z, arrows ? B.arrowClear : B.pitClear)) continue;
        if (!hz.scenery && hz.spare?.some(([a, b2]) => x >= a && x <= b2)) continue; // (`spare`: stretches no stone is thrown at: the Ascent's causeway, where a blast would throw a man off it)
        const scenic = hz.scenery?.[(Math.floor(hz.t / P) + i) % hz.scenery.length];
        if (scenic && Math.abs(scenic.x - p.x) > 600) continue;
        const post = posts.length ? posts[(volley + i) % posts.length] : null;
        // one after another, not all on one beat (stage/SiegeWorks.js stagger); a tower short
        // of men covers less ground with fewer arrows (thin)
        const s = { x: scenic?.x ?? x, z: scenic?.z ?? z, from: hz.t, land: hz.t + (hz.warn ?? B.warn) + fired * (arrows ? SIEGE.stagger.arrows : SIEGE.stagger.stones), post: post?.id ?? null };
        if (arrows && post) {
          const men = towerMen(post);
          s.arrows = SIEGE.thin.arrows[men];
          s.radius = (hz.radius ?? B.radius) * SIEGE.thin.radius[men];
          s.depth = (hz.depth ?? B.depth) * SIEGE.thin.radius[men];
        }
        hz.shells.push(s); shells.push(s);
        fired++;
      }
      if (fired) this.world.events.emit('shellLaunch', { hazard: hz, count: fired, shells });
    }
    for (const s of hz.shells) {
      if (s.land !== hz.t) continue;
      const y = this.terrain ? Math.max(0, this.terrain.groundAt(s.x, s.z)) : 0;
      s.y = y;
      this.world.events.emit('shellLand', { hazard: hz, shell: s });
      if (hz.visualOnly) continue;
      for (const f of this.world.fighters) {
        if (hz.friendly && (f.team !== 'enemy' || f.stats.boss)) continue;
        if (hz.atHeroes && f.team !== 'player') continue; // (a bowman's high shot: he aims over his own men)
        if (hz.cover && f.x >= hz.cover.x0 && f.x <= hz.cover.x1 && f.z >= hz.cover.z0 && f.z <= hz.cover.z1) continue;
        if (Math.abs(f.x - s.x) > (s.radius ?? hz.radius ?? B.radius) || Math.abs(f.z - s.z) > (s.depth ?? hz.depth ?? B.depth) || Math.abs(f.h - y) > 70) continue;
        const direct=hz.destructive&&!arrows&&f.team==='enemy'&&!f.stats.boss&&Math.abs(f.x-s.x)<=48&&Math.abs(f.z-s.z)<=30;
        const damage=hz.destructive&&f.team==='enemy'&&!f.stats.boss?(direct?f.health+f.stats.maxHealth:85):(hz.damage??B.damage);
        this.hurt(hz,f,damage,Math.sign(f.x-s.x)||1,direct?'siege':hz.destructive?'siegeBlast':arrows?'arrow':'beam');
      }
    }
    hz.shells = hz.shells.filter((s) => s.land > hz.t);
  }

  // Vincent's Gate Scorpion (see the top). Its cart stands at hz.x, rolling up and down
  // the yard (hz.carZ) to the lane it aims along. (No dice: the same on every machine.)
  updateBallista(hz) {
    const B = BALLISTA;
    hz.bolts ??= [];
    hz.carZ ??= hz.z;
    this.flyBolts(hz);
    // manned: the man who works it was saved, and we're in its yard (the view draws him at it)
    const ok = !(hz.if || hz.unless) || !this.story || this.story.ok(hz);
    if (hz.follow) {
      // parked in the section before, once he's made his way to it (gathered)
      const crew = hz.crew && this.story?.npc?.(hz.crew);
      hz.parked = this.index === hz.section - 1 && !!hz.park && (!crew || crew.state === 'gathered');
      hz.manned = ok && (hz.parked || (this.index >= hz.section && this.index <= hz.last));
      if (hz.manned) this.rollCart(hz);
      if (hz.parked) { hz.aim = null; return; }
    } else hz.manned = hz.section === this.index && ok;
    if (!hz.manned || !this.fightOn || this.story?.holding) { hz.aim = null; return; }
    const b = this.boss;
    if (hz.aim) {
      if (hz.aim.boss) hz.aim.z = b?.alive ? b.z : hz.aim.z; // (it follows him)
      const dz = hz.aim.z - hz.carZ;
      hz.carZ += Math.sign(dz) * Math.min(Math.abs(dz), B.roll);
      if (hz.t >= hz.aim.fire) this.looseBolt(hz);
      return;
    }
    hz.next ??= hz.t + (hz.first ?? B.first);
    if (hz.t < hz.next) return;
    if (hz.bossShot && !hz.bossDone && b?.alive && !b.entering && this.bossInPhase(hz.bossShot)) {
      hz.bossDone = true;
      hz.aim = { z: b.z, from: hz.t, fire: hz.t + (hz.bossWarn ?? B.bossWarn), boss: true };
      this.world.events.emit('boltAim', { hazard: hz, boss: true });
      return;
    }
    if (!this.beamLive(hz)) return;
    // the lane with the most of them in it, ahead of the cart
    const foes = this.livingFoes().filter((e) => !e.entering && !e.stats.boss && e.x > hz.x + 40);
    let best = null; let most = 0;
    for (const e of foes) {
      const n = foes.filter((q) => Math.abs(q.z - e.z) <= B.depth).length;
      if (n > most) { most = n; best = e.z; }
    }
    if (best == null) return;
    hz.aim = { z: best, from: hz.t, fire: hz.t + (hz.warn ?? B.warn), count: most };
    this.world.events.emit('boltAim', { hazard: hz, boss: false });
  }

  // A follow-cart's roll (CART_FOLLOW): up the road behind the rearmost hero, never back,
  // never past him; still while Vincent winds and aims, and while a held scene plays.
  rollCart(hz) {
    const F = CART_FOLLOW;
    const cart = (this.carts ??= {})[hz.crew ?? 'crew'] ??= { x: hz.x };
    if (hz.parked) { cart.x = hz.x; hz.goT = null; return; }
    hz.goT ??= hz.noIntro ? -Infinity : hz.t; // (a later yard: it's already turned)
    const heroes = this.players.filter((p) => p.alive);
    if (heroes.length) {
      const want = Math.min(...heroes.map((p) => p.x)) - F.behind;
      // far behind (a checkpoint further on, a hero who ran ahead): brought up, out of sight
      if (want - cart.x > F.catchUp) cart.x = Math.max(cart.x, Math.min(want - F.catchUp, offscreenX(this.world, heroes, -1) - 260));
      const d = want - cart.x;
      if (d > 0 && !hz.aim && !this.story?.holding && hz.t - hz.goT >= F.intro) cart.x += Math.min(d, Math.max(F.creep, Math.min(F.pace, d * F.ease)));
    }
    hz.x = cart.x;
  }

  looseBolt(hz) {
    const a = hz.aim;
    hz.aim = null;
    hz.carZ = a.z;
    hz.next = hz.t + (hz.period ?? BALLISTA.period);
    const bolt = { x: hz.x + 90, z: a.z, h: 56, from: hz.t, boss: !!a.boss, hit: new Set(), done: false };
    hz.bolts.push(bolt);
    this.world.events.emit('boltLoose', { hazard: hz, bolt });
  }

  // The bolts in flight: each sweeps on along its lane, through every Ashen man in it.
  flyBolts(hz) {
    const B = BALLISTA;
    const maxX = Math.min(hz.x + B.range, (this.world.bounds?.maxX ?? Infinity) + 80);
    for (const bolt of hz.bolts) {
      const x0 = bolt.x;
      bolt.x += B.speed;
      for (const f of this.world.fighters) {
        if (f.team !== 'enemy' || !f.alive || f.entering || bolt.hit.has(f.id)) continue;
        if (f.stats.boss && !bolt.boss) continue; // (he's yours)
        if (f.x < x0 - 20 || f.x > bolt.x + 20 || Math.abs(f.z - bolt.z) > B.depth || f.h > B.high) continue;
        bolt.hit.add(f.id);
        const dmg = f.stats.boss ? Math.min(f.stats.maxHealth * (hz.share ?? B.share), f.health - 1) : f.health+f.stats.maxHealth;
        if (f.stats.boss) hz.cool.delete(f.id);
        this.hurt(hz, f, Math.max(0, dmg), 1, f.stats.boss?'bolt':'siege');
        this.world.events.emit('boltHit', { hazard: hz, bolt, fighter: f });
      }
      if (bolt.x >= maxX) bolt.done = true;
    }
    hz.bolts = hz.bolts.filter((q) => !q.done);
  }

  // Is there a drop (a pit) within BOMBARD.pitClear of this spot along the lane?
  nearDrop(x, z, clear = BOMBARD.pitClear) {
    const T = this.terrain;
    if (!T) return false;
    for (let d = -clear; d <= clear; d += 15) if (T.groundAt(x + d, z) < -1) return true;
    return false;
  }

  // The blade's angle (radians) and tip position. amp / rate: how much wider and faster
  // than its resting swing it is going (both 1 at rest; raised when a hero strikes it).
  bladeState(hz) {
    const max = Math.asin(Math.min(0.95, (hz.swing * (hz.amp ?? 1)) / BLADE.length));
    const a = max * Math.sin((hz.t / BLADE.period) * Math.PI * 2);
    const speed = Math.cos((hz.t / BLADE.period) * Math.PI * 2); // + = swinging right
    // (omega: radians per frame, for the view's chain)
    const omega = max * speed * ((Math.PI * 2) / BLADE.period) * (hz.rate ?? 1);
    return { a, tipX: hz.x + Math.sin(a) * BLADE.length, speed, omega };
  }

  updateBlade(hz) {
    const D = BLADE.driven;
    if (hz.driven && --hz.driven <= 0) hz.driven = 0;
    // It's heavy: while driven it holds the wide, fast swing a hero's blow gave it; after
    // that the extra bleeds away over a few swings (never a jump in where it is).
    const bleed = (v, rest) => rest + (v - rest) * BLADE.bleed;
    hz.amp = hz.driven ? D.wide : bleed(hz.amp ?? 1, 1);
    hz.rate = hz.driven ? 1 + D.haste : bleed(hz.rate ?? 1, 1);
    hz.t += hz.rate - 1; // (on top of the frame's own step)
    if (!hz.driven) this.strikeBlade(hz);
    const s = this.bladeState(hz);
    if (Math.abs(s.speed) < 0.55) return; // only the fast bottom of the swing cuts
    for (const f of this.world.fighters) {
      if (Math.abs(f.x - s.tipX) > (hz.driven ? 40 : 30) || Math.abs(f.z - hz.z) > (hz.driven ? 30 : 20) || Math.abs(f.h - (hz.y ?? 0)) > 70) continue;
      if (hz.driven && f.team === 'player') continue; // sent on its way by a hero: it's his blade now
      this.hurt(hz, f, hz.driven ? D.damage : BLADE.damage, Math.sign(s.speed), 'blade');
    }
  }

  // A hero's swing (Ulric's sword, the Rogue's daggers) or the Mage's force blast catching
  // the blade smashes it back the other way: for a while it whips through twice as wide and
  // fast, away from him first, and cuts down only his enemies.
  strikeBlade(hz) {
    const s = this.bladeState(hz);
    for (const f of this.world.fighters) {
      if (f.team !== 'player' || !f.alive) continue;
      const ps = f.propStrike;
      if (!f.activeAttack && !ps) continue;
      const hb = f.activeAttack ? toWorldBox(f, f.activeAttack.hitbox ?? f.activeAttack.move.hitbox) : ps.box;
      const reach = f.activeAttack ? 34 : ps.depth;
      if (hb.right < s.tipX - 26 || hb.left > s.tipX + 26 || Math.abs(f.z - hz.z) > reach) continue;
      // The blow reverses it where it is, flying away from him, with the wide swing's
      // energy: the point of its new arc that is here and heading his way out.
      hz.driven = BLADE.driven.frames;
      hz.amp = BLADE.driven.wide;
      hz.rate = 1 + BLADE.driven.haste;
      const max = Math.asin(Math.min(0.95, (hz.swing * hz.amp) / BLADE.length));
      const phase = Math.asin(Math.max(-1, Math.min(1, s.a / max)));
      hz.t = ((f.facing > 0 ? phase : Math.PI - phase) / (Math.PI * 2)) * BLADE.period;
      hz.cool.clear();
      hz.cool.set(f.id, 30);
      this.world.events.emit('bladeStruck', { hazard: hz, by: f, dir: f.facing, force: !f.activeAttack });
      return;
    }
  }

  // A hazard hurting anyone (players and enemies alike).
  hurt(hz, f, dmg, dir, kind) {
    const crushed=(kind==='trample'||kind==='siege')&&f.team!=='player'&&!f.stats.boss;
    if (!f.alive || (f.invincible&&!crushed) || f.entering || f.cinematic || f.state === 'executed' || f.state === 'execute' || f.state === 'grabbed' || hz.cool.has(f.id)) return;
    if(crushed)dmg=f.health+f.stats.maxHealth;
    // the Mage's staff twirl: arrows glance off the spinning staff (combat/Mage.js)
    if (kind === 'arrow' && f.twirling) { hz.cool.set(f.id, 20); this.world.events.emit('arrowDeflect', { fighter: f, dir }); return; }
    if ((f.spare || f.immortal) && f.health - dmg < 1) dmg = Math.max(0, f.health - 1); // (beaten to his knees, never killed: Sequence.js; immortal: config/testMode.js)
    // a hero: a piece from the travelling shop may take it, or cheat the death (combat/ShopGear.js)
    if (f.team === 'player' && kind !== 'pit') {
      if (soakBlow(this.world, f, null, dir)) { hz.cool.set(f.id, 50); return; }
      dmg = cheatDeath(this.world, f, dmg);
    }
    const vent = kind === 'fire' || kind === 'steam'; // (the mine's steam vents scald like a fire grate, but nothing catches)
    if (vent && f.state === 'knockdown' && f.lyingSince === null) return; // already thrown clear
    hz.cool.set(f.id, vent ? FIRE.tick * 3 : 50);
    f.health = Math.max(f.spare || f.immortal ? 1 : 0, f.health - dmg);
    f.flash = 6;
    const lethal = f.health <= 0;
    // an enemy the fire kills doesn't get thrown clear: he burns where he stands, then
    // drops (the 'burning' state; effects/Burn.js chars the body)
    if(crushed&&lethal)f.fsm.change('dead');
    else if (lethal && kind === 'fire' && f.team === 'enemy') f.fsm.change('burning', { dir });
    else if (kind === 'arrow' && !lethal && f.state !== 'knockdown' && f.h - (f.floor ?? 0) < 2) f.fsm.change('hitstun', { frames: ARROW.stun }); // (feathered: he staggers, keeps his feet)
    else {
      f.fsm.change('knockdown', vent || kind === 'beam' || kind === 'arrow'
        ? { vx: dir * 160, vh: 260 }
        : kind==='siegeBlast'?{vx:dir*560,vh:420}:kind === 'trample' ? { vx: dir * 620, vh: 380 } : kind === 'log' ? { vx: dir * 640, vh: 470 } : kind === 'bolt' ? { vx: dir * 760, vh: 240 } : { vx: dir * 420, vh: 320 });
    }
    const e = {
      attacker: null, defender: f, dir, kind: 'hazard', hazard: kind,
      move: { cut: crushed ? 'crush' : kind === 'fire' ? 'fire' : kind === 'bolt' || kind === 'arrow' ? 'pierce' : kind === 'siegeBlast' || kind === 'crate' || kind === 'beam' || kind === 'trample' || kind === 'log' || kind === 'steam' ? 'blunt' : 'slash', damage: dmg, hitstop: 6, fx: crushed?(hz.fx ?? 'trample'):undefined },
      x: f.x, z: f.z, h: f.h + f.stats.body.h * 0.5, damage: dmg, fatality: crushed?'explode':'none',
    };
    this.world.events.emit('hazardHit', { hazard: hz, fighter: f, kind });
    this.world.events.emit('hit', e);
    if (lethal) { f.fatality = e.fatality; this.world.events.emit('kill', e); }
  }
}
