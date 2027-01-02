// enemyStrips.js — Hand-animated sprite strips for the named enemies (ChatGPT-made, in
// Ulric's pixel-art style). Cut into frames at boot by view/stripImporter.js at twice the
// detail (res 2) and drawn by view/SpriteEnemyView.js. The old paper doll (EnemyView)
// still runs hidden underneath so the gore system can take the body apart, and it takes
// over drawing once the enemy has lost an arm.
//
// Every enemy uses the same six strips (one row of poses on black, facing right):
//   walk     8 frames, a looping walk cycle
//   react    6 frames: 0 ready stance, 1 breathing in, 2 block, 3 hit, 4 knocked flying, 5 dead
//   atk1     5 frames: 0 ready, 1 wind-up, 2 strike, 3 follow-through, 4 recover
//   atk2     5 frames, same layout
//   heavy    6 frames: 0 ready, 1 wind-up, 2 full wind-up, 3 strike, 4 impact, 5 recover
//   special  6 frames, laid out per enemy (see its anims below)
//
// An enemy switches to sprites only once ALL six of its strips load (until then it keeps
// the paper doll). Preview a strip with tools/strip-preview.html?file=...&frames=N.

import { FLAILS } from './flails.js';
import { FLAIL_NOTES } from './flailNotes.js';

const DIR = 'assets/enemies/strips';
// walk: centred on the chest (median) and kept on the drawn baseline, so swinging arms
// and dangling weapons can't make the body jitter between frames. Attacks keep their
// drawn baseline too (impact debris below the feet mustn't lift the body).
// Directional walks (view/Heading.js): the same 8-frame cycle seen from the back (U),
// the front (D), three-quarter back (UD) and three-quarter front (DD), facing right
// where it applies. List the views an enemy has here once the strips are in
// assets/enemies/strips as <id>_walkU.png, _walkD.png, _walkUD.png, _walkDD.png (a view
// he doesn't have falls back to the nearest he does, then to the side walk).
// (which views are drawn so far, and how many poses each strip has — usually 8)
const DIR_WALKS = {
  grunt: { U: 8, D: 8 }, butcher: { U: 8, D: 9 }, stalker: { U: 8, D: 8 }, penitent: { U: 8, D: 8 },
  berserker: { U: 8, D: 8 }, ghoul: { U: 8, D: 8 }, gladiator: { U: 8, D: 8 },
};
const dirWalks = (id) => Object.fromEntries(Object.entries(DIR_WALKS[id] ?? {}).map(([d, frames]) =>
  [`walk${d}`, { file: `${DIR}/${id}_walk${d}.png`, frames, align: 'median', ground: 'drawn', optional: true }]));
// How tall each man's cowering crouch (pose 0 of cowerB / cowerF / cowerN) stands next to
// him upright, so the crouch is drawn at the same body size as his flee and walk. (Sized
// from pose 0 as if it were a standing man, the crouch came out 10-25% too big, and a runner
// visibly shrank each time he bolted out of his cower: Nick, 2026-11-24, Gorrak running
// from the Mage.) Measured by matching the poses' painted body area to the flee cycle's.
const COWER_SHARE = {
  grunt: { B: 0.87, F: 0.82, N: 0.81 }, stalker: { B: 0.91, F: 0.82, N: 0.88 },
  butcher: { B: 0.9, F: 0.82, N: 0.86 }, ghoul: { B: 0.92, F: 0.85, N: 0.86 },
  penitent: { B: 0.93, F: 0.83, N: 0.95 }, berserker: { B: 0.84, F: 0.89, N: 0.88 },
  gladiator: { B: 0.93, F: 0.93, N: 0.78 },
  // the newer foes (their fear sets, 2026-11-29: each cower opens in a deep crouch). Without
  // these the crouch was sized as a standing man, so the whole set came out a third too big
  // and the Overseer died HUGE (Nick, 2026-12-27). Same body-area match to the flee cycle.
  overseer: { B: 0.74, F: 0.76, N: 0.78 }, wagonmaster: { B: 0.78, F: 0.79, N: 0.8 },
  hornblower: { B: 0.77, F: 0.77, N: 0.69 }, woodsman: { B: 0.89, F: 0.76, N: 0.74 },
  executioner: { B: 0.81, F: 0.78, N: 0.77 }, siegeguard: { B: 0.77, F: 0.82, N: 0.85 },
  stonebreaker: { B: 0.76, F: 0.78, N: 0.77 }, warden5: { B: 0.79, F: 0.65, N: 0.81 },
  ironclad: { B: 0.83, F: 0.83, N: 0.83 },
};
const cowerRef = (id, side) => (COWER_SHARE[id]?.[side] ? { refFrac: [0, COWER_SHARE[id][side]] } : { ref: 0 });
const set = (id) => ({
  ...dirWalks(id),
  walk: { file: `${DIR}/${id}_walk.png`, frames: 8, align: 'median', ground: 'drawn' },
  react: { file: `${DIR}/${id}_react.png`, frames: 6, ref: 0 },
  atk1: { file: `${DIR}/${id}_atk1.png`, frames: 5, ref: 0, ground: 'drawn' },
  atk2: { file: `${DIR}/${id}_atk2.png`, frames: 5, ref: 0, ground: 'drawn' },
  heavy: { file: `${DIR}/${id}_heavy.png`, frames: 6, ref: 0, ground: 'drawn' },
  special: { file: `${DIR}/${id}_special.png`, frames: 6, ref: 0, ground: 'drawn' },
  // after losing an arm (B = back arm, F = front/weapon arm) he's terrified and runs:
  // flee = 8-frame panicked run looking back; cower = 6 frames (cower, flinch, beg,
  // hit, knocked flying, dead). Optional: without them the old doll takes over.
  // The stumps are drawn as flat magenta marker patches (the image filter won't draw
  // gore) and painted into raw wounds at load (wounds: true -> view/woundPaint.js).
  fleeB: { file: `${DIR}/${id}_fleeB.png`, frames: 8, align: 'median', ground: 'drawn', optional: true, wounds: true },
  cowerB: { file: `${DIR}/${id}_cowerB.png`, frames: 6, ...cowerRef(id, 'B'), optional: true, wounds: true },
  fleeF: { file: `${DIR}/${id}_fleeF.png`, frames: 8, align: 'median', ground: 'drawn', optional: true, wounds: true },
  cowerF: { file: `${DIR}/${id}_cowerF.png`, frames: 6, ...cowerRef(id, 'F'), optional: true, wounds: true },
  // N = both arms gone
  fleeN: { file: `${DIR}/${id}_fleeN.png`, frames: 8, align: 'median', ground: 'drawn', optional: true, wounds: true },
  cowerN: { file: `${DIR}/${id}_cowerN.png`, frames: 6, ...cowerRef(id, 'N'), optional: true, wounds: true },
  // a Rogue's mine is stuck on his chest (combat/Mine.js): 4 poses, one per way of taking
  // it (f.doom.kind): 0 rigid, staring at it / 1 looking back, pleading / 2 hopping,
  // pulling at it / 3 leaning away from it. Optional: without it the hit/idle poses stand in.
  doom: { file: `${DIR}/${id}_doom.png`, frames: 4, ref: 0, ground: 'drawn', optional: true },
  // jumping up a ledge / a gap: 0 crouch, 1 push-off rising, 2 tucked at the top, 3 landing
  // crouch. Hopping DOWN off a ledge: 0 stepping off (looking down), 1 dropping (legs
  // reaching for the ground), 2 landing. Optional: without them his own frames are bent
  // into the shapes (view/SpriteEnemyView.js). Prompts: docs/enemy-jump-art-prompts.md
  // (no pose stands up straight, so each is sized from a pose of known height: the
  // push-off is nearly a standing man, the drop's legs-down pose about a standing man)
  jump: { file: `${DIR}/${id}_jump.png`, frames: 4, refFrac: [1, 0.95], ground: 'drawn', optional: true },
  drop: { file: `${DIR}/${id}_drop.png`, frames: 3, refFrac: [1, 1], ground: 'drawn', optional: true },
  // beaten, on his knees for his sentence (stage/Sentence.js; bosses only): 0 dropping onto
  // one knee, 1 on both knees, head bowed, 2 on his knees, head raised (his last words).
  // Optional: without it his standing pose is sunk to the knee. Prompts:
  // docs/kneel-art-prompts.md
  // (sized from pose 1, on both knees with his head bowed: about 0.68 of him standing)
  kneel: { file: `${DIR}/${id}_kneel.png`, frames: 3, refFrac: [1, 0.68], ground: 'drawn', optional: true },
});

// Run poses left out of a man's flee cycle: ChatGPT painted a few strides as a deep
// lunge or a sliding crouch, ~3/4 of his height, so once a stride the runner dropped
// and popped back up and read as shrinking as he ran away (Nick, 2026-12-18, the Ashen
// grunts; the thralls wear the same strips). Measured with the importer: grunt fleeB
// pose 5 stands 155 of ~200, fleeN poses 5-6 168 and 156.
const FLEE_SKIP = {
  grunt: { B: [5], N: [5, 6] },
};

// The scared set of animations for a one-armed enemy (side = 'B' or 'F'; N = both arms).
export function scaredAnims(side, id) {
  const fl = `flee${side}`;
  const cw = `cower${side}`;
  const skip = FLEE_SKIP[id]?.[side] ?? [];
  const run = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => !skip.includes(i));
  return {
    walk: { needs: [fl], frames: seq(fl, run), fps: Math.round((13 * run.length) / 8), loop: true },
    idle: { needs: [cw], frames: seq(cw, [0, 1]), fps: 7, loop: true, tremble: true },
    block: { needs: [cw], frames: seq(cw, [2]) },
    hit: { needs: [cw], frames: seq(cw, [3]) },
    air: { needs: [cw], frames: seq(cw, [4]) },
    lying: { needs: [cw], frames: seq(cw, [5]) },
    getup: { needs: [cw], frames: seq(cw, [5, 4, 0]) },
  };
}

// per-strip fixes on top of the standard set
const bossSet = (id) => Object.fromEntries(['walk', 'react', 'atk1', 'atk2', 'heavy', 'special', 'kneel', 'jump', 'drop'].map((n) => [n, set(id)[n]]));
const fix = (strips, extra) => {
  for (const [k, v] of Object.entries(extra)) strips[k] = { ...strips[k], ...v };
  return strips;
};

export const ENEMY_STRIPS = {
  // the fodder: no special move, so no special strip
  grunt: {...(({ special, ...rest }) => rest)(set('grunt')),
    impaled:{file:`${DIR}/grunt_impaled.png`,frames:4,ref:0,optional:true}},
  butcher: fix((({ kneel, ...rest }) => rest)(set('butcher')), {
    doom: { holes: [[182, 279]] }, // the gap between the hook's chain and his leg
  }),
  berserker: fix(set('berserker'), {
    heavy: { erase: [[1452, 540, 1492, 670]] }, // rubble touching the previous pose's axe head
  }),
  gladiator: fix(set('gladiator'), {
    // the swung mace head touches the next pose: cut a gap, then give it to the strike pose
    atk1: { erase: [[1146, 560, 1172, 618], [1098, 612, 1150, 640]] },
  }),
  stalker: fix(set('stalker'), {
    drop: { erase: [[0, 458, 158, 724], [0, 484, 300, 724], [236, 466, 300, 724]] }, // the cliff edge he steps off
    react: { erase: [[1690, 210, 1800, 320]] }, // dagger flung from the knocked-down pose
    special: { own: [[280, 150, 420, 330, 1]] },  // the swung sickle belongs to pose 2
  }),
  penitent: fix(set('penitent'), {
    drop: { erase: [[0, 474, 196, 724], [0, 488, 340, 724], [298, 476, 340, 724]] }, // the cliff edge he steps off
    // the little surprise ticks drawn round his helmet (no marks over heads: body language
    // only), and the gaps closed off by the flail's chain
    doom: { holes: [[721, 280], [1244, 276], [1781, 326], [210, 283], [1404, 283]], erase: [[737, 96, 757, 130], [712, 118, 736, 136], [767, 113, 788, 141], [751, 134, 759, 145], [739, 142, 751, 154], [711, 147, 738, 160], [732, 165, 748, 174],
      [1306, 107, 1345, 147], [1441, 125, 1467, 154], [1449, 159, 1484, 175],
      [1744, 121, 1764, 153], [1726, 144, 1743, 165], [1766, 148, 1783, 167], [1796, 147, 1820, 169], [1801, 172, 1818, 183], [1677, 203, 1701, 217], [1692, 225, 1708, 237]] },
  }),
  ghoul: set('ghoul'),
  // the boss: painted on magenta (his black cape would vanish into a black background),
  // and the standard six strips only (he can't be maimed, so no scared sets)
  warlord: Object.fromEntries(['walk', 'react', 'atk1', 'atk2', 'heavy', 'special', 'kneel'].map((n) => [n, { ...set('warlord')[n], bg: 'magenta' }])),
  // bosses with their own look over another kind's moves (a boss's `look`, data/stage*.js):
  // Orsk (the Berserker's moves) and the Gate Twins (the Gladiator's), the same strips laid
  // out the same way. Until all six are in, he wears his kind's. Prompts:
  // docs/boss-look-art-prompts.md
  orsk: bossSet('orsk'),
  twin: bossSet('twin'),
  // Gallows Wood (ChatGPT, 2026-11-18, docs/campaign/level2-art-round3.md): the convoy's
  // Wagonmaster ('butcher:driver', the Butcher's moves: a bullwhip for the cleaver, a
  // cudgel, the whip's lash for the hook) and the Houndmaster (the Stalker's moves)
  wagonmaster: bossSet('wagonmaster'),
  houndmaster: bossSet('houndmaster'),
  // Hollow Mountain: the Chain Warden ('ghoul' with `look: 'warden'`, the Ghoul's moves: his
  // hook on its chain for the spiked ball, a short iron club for the knife). ChatGPT 2026-11-26
  // Repainted 2026-12-27 on magenta and keyed to alpha (Nick: "soooo crappy, the black around his
  // edges"): the old strips were dark paintings on black with a soft black glow cut in as a rim.
  // `wide`: his hook thrown out on its full chain ran off the standard cell.
  warden: Object.fromEntries(Object.entries(bossSet('warden')).map(([n, v]) => [n, { ...v, wide: 60 }])),
  // ...and its Overseers ('butcher:overseer', the Butcher's moves: a studded club for the
  // cleaver, a whip for the chain hook). ChatGPT 2026-11-26
  overseer: bossSet('overseer'),
  // Gallows Wood's two men with jobs (stage/WoodTraps.js roles): the HORNBLOWER ('grunt:horn',
  // the Grunt's moves: hooded in red, a horn baldric; his horn itself is drawn on him by
  // view/WoodTrapsView.js) and the net WOODSMAN ('stalker:net', the Stalker's moves).
  // ChatGPT 2026-11-27, repainted over the grunt's and stalker's own strips pose for pose
  hornblower: (({ special, ...rest }) => rest)(bossSet('hornblower')),
  woodsman: fix(bossSet('woodsman'), {
    react: { erase: [[1655, 210, 1752, 300]] }, // (the knife flung from the knocked-down pose, as the Stalker's)
    special: { own: [[280, 120, 420, 330, 1]] }, // the swung sickle belongs to pose 2 (as the Stalker's)
  }),
};
// hanging limp on Rurik's blade (the impale finisher, view/ImpaledRig.js): intact, back
// arm gone, front arm gone, both gone. ChatGPT, 2026-10-25 (the grunt's came first)
for (const id of ['stalker', 'butcher', 'ghoul', 'penitent', 'berserker', 'gladiator']) {
  ENEMY_STRIPS[id].impaled = { file: `${DIR}/${id}_impaled.png`, frames: 4, ref: 0, optional: true };
}

// thrown head first like a missile (the grab and throw, combat/Grab.js): 0 his ready stance
// (for the size), 1-4 flying flat, head to the right. ChatGPT, 2026-11-02. Optional: without
// it his stance is turned head first instead (view/SpriteEnemyView.js grabSpin)
for (const id of ['grunt', 'stalker', 'butcher', 'ghoul', 'penitent', 'berserker', 'gladiator']) {
  ENEMY_STRIPS[id].fly = { file: `${DIR}/${id}_fly.png`, frames: 5, ref: 0, optional: true };
}

// (the yoked-up `_held` strips were dropped with the overhead lift, 2026-11-03; originals in
// project files grab-throw/enemy-held/)
// by the scruff (the bouncer's grip): 0 stance, 1 seized from behind, 2-5 frog-marched on his
// toes, flailing (a loop). Listed once painted; until then the neck grab shows his walk
const SCRUFF_DRAWN = ['grunt', 'stalker', 'butcher', 'ghoul', 'penitent', 'berserker', 'gladiator']; // ChatGPT, 2026-11-03
for (const id of SCRUFF_DRAWN) {
  ENEMY_STRIPS[id].scruff = { file: `${DIR}/${id}_scruff.png`, frames: 6, ref: 0, optional: true };
}

// the THROAT finisher (combat/Finisher.js THROAT, view/SpriteEnemyView.js): 0-2 seized by
// the hair, head wrenched back (0 back arm gone, 1 front arm gone, 2 both gone), 3-5 down
// on his knees clutching his neck (same order). ChatGPT, 2026-11-05; originals in project
// files throat-finisher/. Sized from pose 0 (up on his toes: about a standing man).
const THROAT_DRAWN = ['grunt', 'stalker', 'butcher', 'ghoul', 'penitent', 'berserker', 'gladiator'];
for (const id of THROAT_DRAWN) {
  ENEMY_STRIPS[id].throat = { file: `${DIR}/${id}_throat.png`, frames: 6, refFrac: [0, 1.0], ground: 'drawn', optional: true };
}

const seq = (strip, ids) => ids.map((i) => `${strip}:${i}`);
// the standard phase layouts
const quick = (s) => ({ needs: [s], phases: { startup: seq(s, [0, 1]), active: seq(s, [2]), recovery: seq(s, [3, 4]) } });
const big = (s) => ({ needs: [s], phases: { startup: seq(s, [0, 1, 2, 2]), active: seq(s, [3]), recovery: seq(s, [4, 4, 5]) } });

const COMMON = {
  // one clean key pose; the breathing is smooth eased motion on top (SpriteEnemyView),
  // not a flip between two slightly different drawings (that read as a twitch)
  idle: { needs: ['react'], frames: seq('react', [0]), fps: 1, loop: true, breathe: true },
  // heavy, lumbering: linger on each foot's contact + weight-down frames (1-2, 5-6 in the
  // drawn order), move quicker through the passing/lift frames. Steps are driven by how
  // fast the enemy actually moves (view/SpriteEnemyView.js), so feet don't skate.
  walk: { needs: ['walk'], frames: seq('walk', [0, 1, 1, 2, 3, 4, 5, 5, 6, 7]), fps: 9, loop: true, lumber: true },
  // the same walk seen from other sides (only the ones whose strips exist are used)
  ...Object.fromEntries(['U', 'D', 'UD', 'DD'].map((d) =>
    [`walk${d}`, { needs: [`walk${d}`], frames: seq(`walk${d}`, [0, 1, 1, 2, 3, 4, 5, 5, 6, 7]), fps: 9, loop: true, lumber: true }])),
  block: { needs: ['react'], frames: seq('react', [2]) },
  hit: { needs: ['react'], frames: seq('react', [3]) },
  air: { needs: ['react'], frames: seq('react', [4]) },
  lying: { needs: ['react'], frames: seq('react', [5]) },
  getup: { needs: ['react'], frames: seq('react', [5, 4, 0]) },
  // stuck with a mine: one pose per f.doom.kind (picked in SpriteEnemyView)
  doom: { needs: ['doom'], frames: seq('doom', [0, 1, 2, 3]) },
  // ledges (stage/Terrain.js): the painted jump and drop, when they exist
  jump: { needs: ['jump'], frames: seq('jump', [0, 1, 2, 3]) },
  drop: { needs: ['drop'], frames: seq('drop', [0, 1, 2]) },
  // on his knees for his sentence, when painted (picked in SpriteEnemyView)
  kneel: { needs: ['kneel'], frames: seq('kneel', [0, 1, 2]) },
  // thrown head first (combat/Grab.js), when painted
  missile: { needs: ['fly'], frames: seq('fly', [1, 2, 3, 4]), fps: 10, loop: true },
  nabbed: { needs: ['scruff'], frames: seq('scruff', [1]) },
  marched: { needs: ['scruff'], frames: seq('scruff', [2, 3, 4, 5]), fps: 10, loop: true },
  // his blow turned on a guard or a parry (view/Recoil.js), when painted
  recoil: { needs: ['recoil'], frames: seq('recoil', [0, 1, 2, 3, 4, 5]) },
};

export const ENEMY_ANIMS = {
  grunt: {
    ...COMMON,
    light1: quick('atk1'), light2: quick('atk2'), heavy: big('heavy'),
  },
  butcher: {
    ...COMMON,
    light1: quick('atk1'), light2: quick('atk2'), heavy: big('heavy'),
    // Meat Hook: 0 ready, 1-3 whirling the hook overhead, 4 throw (arm out), 5 yank back
    special1: { needs: ['special'], phases: { startup: seq('special', [0, 1, 2, 3, 1, 2, 3]), active: seq('special', [4]), recovery: seq('special', [4, 5, 5]) } },
  },
  stalker: {
    ...COMMON,
    light1: quick('atk1'), light2: quick('atk2'),
    light3: big('heavy'), heavy: big('heavy'),
    special1: { needs: ['special'], phases: { startup: seq('special', [0, 1, 2, 3, 1, 2, 3]), active: seq('special', [4]), recovery: seq('special', [4, 5, 5]) } },
  },
  penitent: {
    ...COMMON,
    light1: quick('atk1'), light2: quick('atk2'), heavy: big('heavy'),
    // Chain Storm: 0 ready, 1 wind, 2-5 whirling round (looped while active)
    special1: { needs: ['special'], phases: { startup: seq('special', [0, 1]), active: seq('special', [2, 3, 4, 5, 2, 3, 4, 5]), recovery: seq('special', [1, 0]) } },
  },
  berserker: {
    ...COMMON,
    light1: quick('atk1'), light2: quick('atk2'),
    light3: big('heavy'), heavy: big('heavy'),
    // Berserk Rush: 0 ready, 1 crouch, 2-4 charging run, 5 shoulder impact
    special1: { needs: ['special'], phases: { startup: seq('special', [0, 1]), active: seq('special', [2, 3, 4, 2, 3, 4, 5]), recovery: seq('special', [5, 1]) } },
  },
  ghoul: {
    ...COMMON,
    light1: quick('atk1'), light2: quick('atk2'), heavy: big('heavy'),
    special1: { needs: ['special'], phases: { startup: seq('special', [0, 1]), active: seq('special', [2, 3, 4, 5, 2, 3, 4, 5]), recovery: seq('special', [1, 0]) } },
  },
  warlord: {
    ...COMMON,
    light1: quick('atk1'), light2: quick('atk2'), heavy: big('heavy'),
    // Bull Charge: 0 ready, 1 crouch and roar, 2-4 charging, 5 the impact
    special1: { needs: ['special'], phases: { startup: seq('special', [0, 1, 1]), active: seq('special', [2, 3, 4, 2, 3, 4, 5]), recovery: seq('special', [5, 5, 1]) } },
    // Earthbreaker: the Headsman's Fall poses, held long at the top of the lift (the
    // tell), then down into the floor and a long, heavy pull back out
    special2: { needs: ['heavy'], phases: { startup: seq('heavy', [0, 1, 2, 2, 2, 2, 2]), active: seq('heavy', [3]), recovery: seq('heavy', [4, 4, 4, 4, 5]) } },
  },
  gladiator: {
    ...COMMON,
    light1: quick('atk1'), light2: quick('atk2'), heavy: big('heavy'),
    // Shield Rush: 0 ready, 1 shield up crouch, 2-4 charging behind the shield, 5 bash
    special1: { needs: ['special'], phases: { startup: seq('special', [0, 1]), active: seq('special', [2, 3, 4, 2, 3, 5]), recovery: seq('special', [5, 1]) } },
  },
};

// a boss's own look -> the kind whose moves (and size) he has
export const LOOKS = { orsk: 'berserker', twin: 'gladiator', wagonmaster: 'butcher', houndmaster: 'stalker', warden: 'ghoul', overseer: 'butcher', forgemaster: 'berserker', crownguard: 'gladiator', headsman: 'butcher', hornblower: 'grunt', woodsman: 'stalker' };
for (const [look, kind] of Object.entries(LOOKS)) ENEMY_ANIMS[look] = ENEMY_ANIMS[kind];
ENEMY_STRIPS.executioner=Object.fromEntries(Object.entries({walk:8,react:6,atk1:5,atk2:5,heavy:6,special:6}).map(([name,frames])=>[name,{file:`assets/npcs/mill-rescue/executioner-${name}.png`,frames,ref:0,ground:'drawn'}]));
// (the Headsman's Rush: his overhead chop, held high through the charge)
ENEMY_ANIMS.executioner={...ENEMY_ANIMS.butcher,special1:{needs:['heavy'],phases:{startup:seq('heavy',[0,1,2,2,2]),active:seq('heavy',[3]),recovery:seq('heavy',[4,4,5])}}};

// THE BLACK KEEP's own (ChatGPT 2026-11-27, chat "Generate Black Keep Tile Art"): the
// Forgemaster (the Berserker's moves: a glowing forge hammer) and Ser Aldous of the Crown
// Guard (the Gladiator's), and the King's Headsman on the scaffold (the Butcher's: Bull
// Charge is his Headsman's Rush, Earthbreaker his Headsman's Fall). Until all six of his strips are in, he wears his kind's.
for (const id of ['forgemaster', 'crownguard', 'headsman']) ENEMY_STRIPS[id] = Object.fromEntries(Object.entries({ walk: 8, react: 6, atk1: 5, atk2: 5, heavy: 6, special: 6 }).map(([name, frames]) => [name, { file: `${DIR}/${id}_${name}.png`, frames, ref: 0, ground: 'drawn' }]));
// ...and their kneel for the sentence (ChatGPT 2026-11-29, chat "Create sprite strip" in the Bloody Axe
// project): 0 dropping onto one knee, 1 both knees head bowed, 2 head raised. Optional: without
// it his standing pose is sunk to the knee
for (const id of ['forgemaster', 'crownguard', 'headsman']) ENEMY_STRIPS[id].kneel = { ...set(id).kneel };

// the king's guard in the Black Keep's throne room between levels (scenes/CutawayScene.js):
// three front-view poses (ChatGPT, 2026-12-05): 0 at strict attention, 1 the discipline
// cracking (eyes sliding sideways), 2 terrified where he stands. Nick: rigid in the first
// scene, scared by the third. Optional: without it the guard stands in his walkD pose.
for (const id of ['gladiator', 'butcher', 'berserker', 'stalker', 'penitent', 'grunt']) ENEMY_STRIPS[id].guard = { file: `${DIR}/${id}_guard.png`, frames: 3, ref: 0, ground: 'drawn', optional: true };

// Orsk: dedicated armoured siege commander, no flag; six gameplay strips.
ENEMY_STRIPS.orsk = Object.fromEntries(Object.entries({ walk: 8, react: 6, atk1: 5, atk2: 5, heavy: 6, special: 6 }).map(([name, frames]) => [name, { file: `${DIR}/orsk_${name}.png`, frames, ref: 0, ground: 'drawn' }]));
// (his kneel, repainted 2026-11-29 in his armoured look: the old orsk_kneel.png was the red-haired Orsk)
ENEMY_STRIPS.orsk.kneel = { ...set('orsk').kneel };

// Dedicated, complete animation sets for the mountain siege garrison.
for(const id of ['siegeguard','stonebreaker'])ENEMY_STRIPS[id]=Object.fromEntries(Object.entries({walk:8,react:6,atk1:5,atk2:5,heavy:6,special:6}).map(([name,frames])=>[name,{file:DIR+'/'+id+'_'+name+'.png',frames,ref:0,ground:'drawn',wide:36}]));
ENEMY_ANIMS.siegeguard={...ENEMY_ANIMS.grunt,special1:ENEMY_ANIMS.berserker.special1};
ENEMY_ANIMS.stonebreaker={...ENEMY_ANIMS.berserker};

// THE IRON GATES' garrison (data/gatesEnemies.js): the Gate Warden behind his pavise, the
// Iron Guard in plate, the Arbalester. ChatGPT 2026-11-27, chat "BA · Level 5 · Iron Gates
// foes"; prompts in project files level5-art/prompts.md. Each strip as laid out there.
for (const id of ['warden5', 'ironclad', 'arbalest']) ENEMY_STRIPS[id] = Object.fromEntries(Object.entries({ walk: 8, react: 6, atk1: 5, atk2: 5, heavy: 6, special: 6 }).map(([name, frames]) => [name, { file: `${DIR}/${id}_${name}.png`, frames, ref: 0, ground: 'drawn', wide: 36 }]));
// the charge (both of them): 0 crouch, 1 push off, 2-3 running, 4 impact, 5 recover
const GATES_CHARGE = { needs: ['special'], phases: { startup: seq('special', [0, 1, 1]), active: seq('special', [2, 3, 2, 3, 4]), recovery: seq('special', [4, 5]) } };
ENEMY_ANIMS.warden5 = { ...COMMON, light1: quick('atk1'), light2: quick('atk2'), heavy: big('heavy'), special1: GATES_CHARGE };
ENEMY_ANIMS.ironclad = { ...COMMON, light1: quick('atk1'), light2: quick('atk2'), heavy: big('heavy'), special1: GATES_CHARGE };
ENEMY_ANIMS.arbalest = {
  ...COMMON, light1: quick('atk1'),
  // the shot: 0 raise, 1 aim, 2 aim steady (held: the red line), 3 loose, 4 lower
  special1: { needs: ['atk2'], phases: { startup: seq('atk2', [0, 1, 2, 2, 2, 2, 2]), active: seq('atk2', [3]), recovery: seq('atk2', [3, 4]) } },
  // the windlass: 0 nose down, foot in the stirrup, 1-3 cranking (twice round), 4 the bolt in, 5 up
  heavy: { needs: ['heavy'], phases: { startup: seq('heavy', [0, 1, 2, 3, 1, 2, 3, 4]), active: seq('heavy', [5]), recovery: seq('heavy', [5]) } },
};
// THE ASHEN BOWMAN (data/bowmanEnemy.js): the archers on the ground in every level. ChatGPT
// 2026-12-12, chat "Sprite Strip Clarification" (after the Arbalester, same scale); prompts in
// docs/bowman-art-prompts.md.
ENEMY_STRIPS.bowman = Object.fromEntries(Object.entries({ walk: 8, react: 6, atk1: 5, atk2: 5, heavy: 6 }).map(([name, frames]) => [name, { file: `${DIR}/bowman_${name}.png`, frames, ref: 0, ground: 'drawn', wide: 36 }]));
ENEMY_ANIMS.bowman = {
  ...COMMON,
  // the kick: 0 ready, 1 knee up, 2 kick out, 3 full extension, 4 recover
  light1: quick('atk1'),
  // the flat shot: 0 arrow to the string, 1 raising the bow, 2 full draw (held: the tell), 3 loose, 4 lowering
  special1: { needs: ['atk2'], phases: { startup: seq('atk2', [0, 1, 2, 2, 2, 2]), active: seq('atk2', [3]), recovery: seq('atk2', [3, 4]) } },
  // the high shot: 0 reaching to the quiver, 1 nocking, 2 drawing up at the sky, 3 full draw up (held), 4 loose, 5 lowering
  heavy: { needs: ['heavy'], phases: { startup: seq('heavy', [0, 1, 2, 3, 3, 3]), active: seq('heavy', [4]), recovery: seq('heavy', [4, 5]) } },
};
// BOTH ARCHERS REPAINTED (Nick, 25 December 2026: "both archers need an upgrade to their art,
// and outlines"): the Bowman's and the Arbalester's fighting strips painted again by ChatGPT
// (chats "Repaint Bowman Walk Cycle" / the Arbalester's), sharper, lit, with a solid dark
// outline, on magenta. On black their dark leather and iron ran into the background and the
// old "black pockets" cut-out punched holes through their arms and chests. Refs:
// art/archers/refs/. The fear/fly/finisher sets are still the old drawings.
for (const [id, names] of [['bowman', ['walk', 'react', 'atk1', 'atk2', 'heavy']], ['arbalest', ['walk', 'react', 'atk1', 'atk2', 'heavy', 'special']]]) {
  for (const n of names) ENEMY_STRIPS[id][n] = { ...ENEMY_STRIPS[id][n], bg: 'magenta' };
}
// King Vaurath, the Ashen Crown (the Black Keep's last boss): his own painted body at last,
// on magenta (black and ember armour). ChatGPT, 27 November 2026; prompts
// docs/keep-king-strip-prompts.md. Over the standard set: chop (the held-back third cut, also
// the ash wave held at the top) and cast (his sorcery: the Keep obeying him, f.stripPose).
ENEMY_STRIPS.king = Object.fromEntries(Object.entries({
  ...(({ jump, drop, ...rest }) => rest)(bossSet('king')), // (the throne room has no ledges)
  chop: { file: `${DIR}/king_chop.png`, frames: 5, ref: 0, ground: 'drawn' },
  cast: { file: `${DIR}/king_cast.png`, frames: 6, ref: 0, ground: 'drawn', optional: true },
  // on his throne when the heroes find him (stage/ThroneKing.js; ChatGPT 2027-01-01, chat
  // "Create Vaurath Sprite Strip"): 0 seated at ease, chin on his fist, 1 seated, leaning in,
  // pointing, 2 rising, 3 standing before the throne (sized off this one)
  throne: { file: `${DIR}/king_throne.png`, frames: 4, ref: 3, ground: 'drawn', optional: true },
}).map(([n, s]) => [n, { ...s, bg: 'magenta' }]));
ENEMY_ANIMS.king = {
  ...COMMON,
  light1: quick('atk1'), light2: quick('atk2'),
  // the third cut: both hands high, HELD at the top (the tell), then down to the floor
  light3: { needs: ['chop'], phases: { startup: seq('chop', [0, 1, 2, 2]), active: seq('chop', [3]), recovery: seq('chop', [3, 4]) } },
  // the thrust: drawn back to the hip, coiled, the long lunge, full reach
  heavy: { needs: ['heavy'], phases: { startup: seq('heavy', [0, 1, 2, 2]), active: seq('heavy', [3, 4]), recovery: seq('heavy', [4, 5]) } },
  // the glide: dropping low, then low over the floor with the blade levelled, the stab at the end
  special1: { needs: ['special'], phases: { startup: seq('special', [0, 1, 1]), active: seq('special', [2, 3, 4, 2, 3, 4]), recovery: seq('special', [5, 5, 0]) } },
  // the ash wave: the chop held long overhead, then into the floor
  special2: { needs: ['chop'], phases: { startup: seq('chop', [0, 1, 2, 2, 2, 2, 2]), active: seq('chop', [3]), recovery: seq('chop', [3, 3, 3, 4]) } },
};

// THE NEWER FOES' FEAR (ChatGPT, from 29 Nov 2026, chat "Create sprite strip" in the Bloody Axe
// project): one arm gone, they run and cower like the regular kinds (fleeB/cowerB, fleeF/cowerF,
// fleeN/cowerN, laid out as set() says, stumps as magenta patches). Each set is optional and
// used as soon as both its strips are in (a missing side borrows the nearest one he has:
// view/SpriteEnemyView.js animSet). The Hangman's other strips live in assets/npcs/mill-rescue, his fear
// ones here with the rest.
const FEAR = ['fleeB', 'cowerB', 'fleeF', 'cowerF', 'fleeN', 'cowerN'];
for (const id of ['siegeguard', 'stonebreaker', 'warden5', 'ironclad', 'arbalest', 'bowman', 'overseer', 'wagonmaster', 'hornblower', 'woodsman', 'executioner']) {
  const wide = ENEMY_STRIPS[id].walk?.wide;
  for (const n of FEAR) ENEMY_STRIPS[id][n] = { ...set(id)[n], ...(wide ? { wide } : {}) };
}

// THE NEWER FOES THROWN AND GRABBED (Nick's old-art sweep, 2026-12-16; ChatGPT, chat "Create
// siege guard sprite strip"): `fly` and `scruff` laid out as the regular kinds' (above). Listed
// as each pair is painted; until then the neck grab shows his walk and the throw his stance
const GRAB_DRAWN = ['siegeguard', 'bowman', 'arbalest', 'stonebreaker', 'ironclad', 'warden5', 'overseer', 'wagonmaster', 'hornblower', 'woodsman', 'executioner'];
for (const id of GRAB_DRAWN) {
  const wide = ENEMY_STRIPS[id].walk?.wide;
  ENEMY_STRIPS[id].fly = { file: `${DIR}/${id}_fly.png`, frames: 5, ref: 0, optional: true, ...(wide ? { wide } : {}) };
  ENEMY_STRIPS[id].scruff = { file: `${DIR}/${id}_scruff.png`, frames: 6, ref: 0, optional: true, ...(wide ? { wide } : {}) };
}

// ... and impaled (layout as the regular kinds' `impaled`) and THROAT cut (as `throat`), same
// chat, 2026-12-17; keyed to alpha (tools/key-black-strip.py). Listed as each is painted
const FINISH_DRAWN = ['siegeguard', 'bowman', 'arbalest', 'stonebreaker', 'ironclad', 'warden5', 'overseer', 'wagonmaster', 'hornblower', 'woodsman', 'executioner'];
for (const id of FINISH_DRAWN) {
  const wide = ENEMY_STRIPS[id].walk?.wide;
  ENEMY_STRIPS[id].impaled = { file: `${DIR}/${id}_impaled.png`, frames: 4, ref: 0, optional: true, ...(wide ? { wide } : {}) };
  ENEMY_STRIPS[id].throat = { file: `${DIR}/${id}_throat.png`, frames: 6, refFrac: [0, 1.0], ground: 'drawn', optional: true, ...(wide ? { wide } : {}) };
}

// thrown back off a hero's guard (view/Recoil.js; Nick 2026-12-05: "they just shake frozen"):
// 0 his ready stance (the size), 1 jolted as his blade bounces off, 2 weapon knocked wide,
// chest open, leaning back, 3 stumbling a step back, 4 dazed, guard down, 5 bringing his
// guard back up. ChatGPT, 2026-12-05 (prompt: docs/enemy-recoil-art-prompts.md). Optional:
// without it his hit pose, walk (backwards) and stance stand in.
// where each pose stands: his hips (arms and weapons fly every way in these poses, and the
// importer's chest band would put the body somewhere else each frame). Measured by
// tools/recoil-centers.html.
export const RECOIL_CENTERS = {
  grunt: [0.0886, 0.2454, 0.4318, 0.5894, 0.7523, 0.8967],
  stalker: [0.0765, 0.2331, 0.4125, 0.5846, 0.7451, 0.9009],
  butcher: [0.0761, 0.236, 0.4123, 0.5932, 0.748, 0.9132],
  ghoul: [0.0793, 0.2327, 0.4288, 0.5843, 0.7533, 0.9127],
  penitent: [0.089, 0.2362, 0.4105, 0.6029, 0.76, 0.9186],
  berserker: [0.081, 0.237, 0.3937, 0.5816, 0.7575, 0.9197],
  gladiator: [0.0812, 0.2535, 0.4355, 0.5807, 0.7491, 0.9135], // (hips; bulky repaint 2026-12-27)
  wagonmaster: [0.0846, 0.251, 0.4288, 0.5897, 0.7486, 0.9183],
  overseer: [0.0837, 0.2529, 0.4209, 0.5888, 0.7491, 0.9171],
  hornblower: [0.0821, 0.2496, 0.4177, 0.5885, 0.7484, 0.9153],
  woodsman: [0.0846, 0.2515, 0.4197, 0.5848, 0.7494, 0.9179],
  executioner: [0.0848, 0.2574, 0.4383, 0.5825, 0.7517, 0.9179],
  siegeguard: [0.0816, 0.2496, 0.4202, 0.5859, 0.7488, 0.9155],
  stonebreaker: [0.0797, 0.2585, 0.4453, 0.5789, 0.7516, 0.9147],
  warden5: [0.0893, 0.2561, 0.4194, 0.5828, 0.75, 0.9226],
  ironclad: [0.0768, 0.2553, 0.4371, 0.6001, 0.7487, 0.9145],
  bowman: [0.0843, 0.2435, 0.4282, 0.5909, 0.748, 0.9141],
  arbalest: [0.0783, 0.2503, 0.42, 0.5788, 0.7463, 0.9119],
};
export const RECOIL_DRAWN = ['grunt', 'stalker', 'butcher', 'ghoul', 'penitent', 'berserker', 'gladiator',
  'wagonmaster', 'overseer', 'hornblower', 'woodsman', 'executioner', 'siegeguard',
  'stonebreaker', 'warden5', 'ironclad', 'bowman', 'arbalest'];
for (const id of RECOIL_DRAWN) {
  if (!ENEMY_STRIPS[id]) continue;
  ENEMY_STRIPS[id].recoil = { file: `${DIR}/${id}_recoil.png`, frames: 6, ref: 0, centers: RECOIL_CENTERS[id], ground: 'drawn', optional: true, ...(ENEMY_STRIPS[id].walk?.wide ? { wide: ENEMY_STRIPS[id].walk.wide } : {}) };
}

// FULLER SWINGS (Nick's AAA pass, item 3, 2026-12-24: "enemies with too few animation frames").
// A swing was five drawings, so a blow popped from raised to landed. Where they're painted, a
// foe's swings are eight: 0 ready, 1 weight back, 2 rising, 3 full wind-up, 4 the smear on the
// way through, 5 the blow landing, 6 following through, 7 gathering himself; and his flinch is
// three: 0 the jolt, 1 thrown furthest back, 2 finding his feet. The hits land on the same
// ticks as ever: only what's drawn over them changes. swing1 / swing2 / smash stand in for
// atk1 / atk2 / heavy (a smash has nine: one more on the way up). Listed as each is painted
// (ChatGPT in-betweens laid among the old five: tools/build-full-swing.py); without one the
// old drawings play.
export const FULL_SWINGS = {
  grunt: ['swing1', 'swing2', 'smash'],
  ghoul: ['swing1', 'swing2', 'smash'],
  butcher: ['swing1', 'swing2', 'smash'],
  berserker: ['swing1', 'swing2', 'smash'],
  stalker: ['swing1', 'swing2'], // (his heavy is a leap: six poses already)
  penitent: ['swing1', 'swing2', 'smash'], // (2026-12-25, enemy plan phase 2)
  gladiator: ['swing1', 'swing2', 'smash'], // (2026-12-25)
};
const full = (s, old) => ({
  needs: [s],
  phases: s === 'smash'
    ? { startup: seq(s, [1, 2, 3, 4, 4]), active: seq(s, [5, 6, 6]), recovery: seq(s, [7, 7, 7, 8]) }
    : { startup: seq(s, [0, 1, 2, 3, 3]), active: seq(s, [4, 5, 5]), recovery: seq(s, [5, 6, 6, 7]) },
  else: old,
});
const STANDS_FOR = { swing1: 'atk1', swing2: 'atk2', smash: 'heavy' };
for (const [id, names] of Object.entries(FULL_SWINGS)) {
  const wide = ENEMY_STRIPS[id].walk?.wide;
  for (const n of names) {
    ENEMY_STRIPS[id][n] = { file: `${DIR}/${id}_${n}.png`, frames: { hurt: 3, smash: 9 }[n] ?? 8, ref: 0, ground: 'drawn', optional: true, ...(wide ? { wide } : {}) };
    if (n === 'hurt') { ENEMY_ANIMS[id].hurt = { needs: ['hurt'], frames: seq('hurt', [0, 1, 2]) }; continue; }
    for (const [move, a] of Object.entries(ENEMY_ANIMS[id])) {
      if (a.phases && a.needs?.length === 1 && a.needs[0] === STANDS_FOR[n] && !/^special/.test(move)) ENEMY_ANIMS[id][move] = full(n, a);
    }
  }
}

// The animation to use, given the strips that loaded: itself, else what it stands in for.
export function drawnAnim(o, have) {
  while (o && !(o.needs ?? []).every((n) => have.has(n))) o = o.else;
  return o ?? null;
}

// LIFE BETWEEN BLOWS (Nick's enemy plan, phase 2, 2026-12-25: "comprehensive strategy to improve
// enemy looks and animations"). ChatGPT, cut by tools/build-enemy-strip.py; every one of these
// strips starts with his OLD ready stance (cell 0: the game sizes the strip off it, so the new
// drawings stand exactly as tall as everything else he has), then:
//   idle  1 ready, 2 breathing in, grip tightening, 3 weight back, eyeing his man, 4 breathing out
//   taunt 1 spots his man, head up, 2 roaring, weapon high, 3 beckoning: come on, 4 settling
//   hurt  1 the jolt, 2 thrown furthest back, 3 finding his feet
//   knock 1 flung back off his feet, 2 flat on his back, 3 up on an elbow, 4 on one knee, 5 rising
// Listed as each is painted; without one the old react poses play.
export const LIFE_DRAWN = {
  grunt: ['idle', 'taunt', 'hurt', 'knock'],
  stalker: ['idle', 'taunt', 'hurt', 'knock'],
  butcher: ['idle', 'taunt', 'hurt', 'knock'],
  penitent: ['idle', 'taunt', 'hurt', 'knock'],
  berserker: ['idle', 'taunt', 'hurt', 'knock'],
  ghoul: ['idle', 'taunt', 'hurt', 'knock'],
  gladiator: ['idle', 'taunt', 'hurt', 'knock'],
  wagonmaster: ['idle', 'taunt', 'hurt', 'knock'],
  overseer: ['idle', 'taunt', 'hurt', 'knock'],
  hornblower: ['idle', 'taunt', 'hurt', 'knock'],
  woodsman: ['idle', 'taunt', 'hurt', 'knock'],
  executioner: ['idle', 'taunt', 'hurt', 'knock'],
  siegeguard: ['idle', 'taunt', 'hurt', 'knock'],
  stonebreaker: ['idle', 'taunt', 'hurt', 'knock'],
  warden5: ['idle', 'taunt', 'hurt', 'knock'],
  warden: ['idle', 'taunt', 'hurt', 'knock'],
  ironclad: ['idle', 'taunt', 'hurt', 'knock'],
  bowman: ['idle', 'taunt', 'hurt', 'knock'],
  arbalest: ['idle', 'taunt', 'hurt', 'knock'],
};
const LIFE_FRAMES = { idle: 5, taunt: 5, hurt: 4, knock: 6 };
for (const [id, names] of Object.entries(LIFE_DRAWN)) {
  const wide = ENEMY_STRIPS[id].walk?.wide;
  for (const n of names) {
    ENEMY_STRIPS[id][n] = { file: `${DIR}/${id}_${n}.png`, frames: LIFE_FRAMES[n], ref: 0, ground: 'drawn', optional: true, ...(wide ? { wide } : {}) };
  }
}

// Sheets re-keyed to alpha by tools/rekey-dark-halo.py (ChatGPT's dark glow faded out, the black
// pockets between arm, chain and leg cleared): the importer keeps their soft edges instead of
// cutting them solid. Brother Cinder / the penitent, Nick 2026-12-25 ("lots of black around his
// outline"). Add an enemy here after running the tool over all of his strips.
export const SOFT_EDGE = ['penitent'];
for (const id of SOFT_EDGE) for (const v of Object.values(ENEMY_STRIPS[id])) if (v?.file) v.softEdge = true;
// (ENEMY_ANIMS of a boss look is his kind's very object, so each falls back with `else`)
for (const id of Object.keys(LIFE_DRAWN)) {
  const A = ENEMY_ANIMS[id];
  if (A.idle?.needs?.[0] === 'idle') continue; // (shared with a look already done)
  // the poses held a beat each (a quick flip between near-same drawings reads as a twitch);
  // the breathing on top (SpriteEnemyView) carries on
  A.idle = { needs: ['idle'], frames: seq('idle', [1, 1, 2, 2, 2, 1, 1, 3, 3, 3, 1, 1, 4, 4, 4]), fps: 5, loop: true, breathe: true, else: A.idle };
  A.hurt = A.hurt ?? { needs: ['hurt'], frames: seq('hurt', [1, 2, 3]) };
  A.taunt = { needs: ['taunt'], frames: seq('taunt', [1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4]), fps: 6 };
  A.knockAir = { needs: ['knock'], frames: seq('knock', [1]) };
  A.knockLie = { needs: ['knock'], frames: seq('knock', [2]) };
  A.knockUp = { needs: ['knock'], frames: seq('knock', [2, 3, 4, 5]) };
}
// the archers' life and recoil strips are painted on magenta like the rest of theirs
for (const id of ['bowman', 'arbalest']) {
  for (const n of ['idle', 'taunt', 'hurt', 'knock', 'recoil']) if (ENEMY_STRIPS[id][n]) ENEMY_STRIPS[id][n].bg = 'magenta';
}

// A real ball and chain (data/flails.js): every one of his strips has its painted flail cut off
// (view/flailCut.js), the poses a hand had to point out included.
for (const [id, F] of Object.entries(FLAILS)) {
  for (const [name, v] of Object.entries(ENEMY_STRIPS[id] ?? {})) if (v?.file && !F.none?.includes(name)) v.flail = { template: id, like: 0.45, ...(F.fix[name] ? { fix: F.fix[name] } : {}) };
}
// ...and the strips ChatGPT has repainted without it have nothing left to cut: where his fist and
// the ball were is written down (data/flailNotes.js)
for (const [name, N] of Object.entries(FLAIL_NOTES)) if (ENEMY_STRIPS.penitent?.[name]) ENEMY_STRIPS.penitent[name].flail = { ...N };

// THE IRONBOUND (data/ironboundEnemy.js; Nick, 2026-12-31): painted by ChatGPT on magenta after
// the picture he approved, chat "Create Ironbound Walk Cycle"; every strip laid out, sized and
// keyed to soft alpha by tools/cut-ironbound.py (sheets in the project files, ironbound/raw), so his hips stand
// on the middle of every cell and his feet on one line. The whole list the grunt has, but no
// taunt: he makes no show of anything.
const IRON_FRAMES = {
  walk: 8, walkU: 8, walkD: 8, react: 6, atk1: 5, atk2: 5, heavy: 6, swing1: 8, swing2: 8, smash: 9,
  idle: 5, hurt: 4, knock: 6, recoil: 6, doom: 4, jump: 4, drop: 3, kneel: 3, fly: 5, scruff: 6, fleeF: 8, cowerF: 6,
  fleeB: 8, cowerB: 6, fleeN: 8, cowerN: 6, impaled: 4, throat: 6,
};
const IRON_SIZE = {
  jump: [1, 1.153], drop: [1, 1.153], kneel: [1, 0.779], impaled: [0, 0.971], throat: [0, 1.079],
  cowerF: [0, 0.908], cowerB: [0, 0.916], cowerN: [0, 0.916],
};
ENEMY_STRIPS.ironbound = Object.fromEntries(Object.entries(IRON_FRAMES).map(([n, frames]) => {
  const { align, ...std } = set('ironbound')[n] ?? {};
  return [n, {
    ref: 0, ...std, file: `${DIR}/ironbound_${n}.png`, frames, ground: 'drawn', wide: 36, softEdge: true,
    centers: Array.from({ length: frames }, (_, k) => (k + 0.5) / frames),
    ...(['walk', 'react', 'atk1', 'atk2', 'heavy'].includes(n) ? {} : { optional: true }),
    ...(['impaled', 'throat'].includes(n) ? { wounds: true } : {}), // (his stumps are markers there too)
  }];
}));
// (the ones with no standing man in them: how tall a pose is beside him standing, read off the
// cut strips: python3 tools/cut-ironbound.py --heights)
for (const [n, refFrac] of Object.entries(IRON_SIZE)) {
  const { ref, ...rest } = ENEMY_STRIPS.ironbound[n];
  ENEMY_STRIPS.ironbound[n] = { ...rest, refFrac };
}
ENEMY_ANIMS.ironbound = {
  ...COMMON,
  light1: full('swing1', quick('atk1')), light2: full('swing2', quick('atk2')), heavy: full('smash', big('heavy')),
  // he hardly moves: long still holds, one slow breath behind the iron
  idle: { needs: ['idle'], frames: seq('idle', [1, 1, 1, 1, 2, 2, 2, 1, 1, 1, 1, 4, 4, 4, 1, 1, 3, 3, 3, 3]), fps: 4, loop: true, breathe: true, else: COMMON.idle },
  hurt: { needs: ['hurt'], frames: seq('hurt', [1, 2, 3]) },
  knockAir: { needs: ['knock'], frames: seq('knock', [1]) },
  knockLie: { needs: ['knock'], frames: seq('knock', [2]) },
  knockUp: { needs: ['knock'], frames: seq('knock', [2, 3, 4, 5]) },
};
