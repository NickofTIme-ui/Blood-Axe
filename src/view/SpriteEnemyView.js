// SpriteEnemyView.js — Draws a named enemy with hand-animated sprite strips
// (data/enemyStrips.js), the same way SpriteFighterView draws Ulric: attack frames are
// synced to the move's frame data, so the strike pose is on screen exactly while the
// hitbox is out.
//
// The paper doll (EnemyView) keeps running underneath, hidden. It does three jobs:
//   - the gore system takes IT apart (snapshot / sever / hideAll), so kills still gib
//   - once an arm is cut off, the doll takes over drawing (the strips have both arms)
//   - its shadow, and its hook maths for chain throws
//
// Frames are imported at res 2 (twice the detail) and drawn at half scale.

import { recoilBeat, recoilCell, recoilBody, joltBody } from './Recoil.js';
import { EnemyView } from './EnemyView.js';
import { movePhase } from '../combat/MoveRunner.js';
import { P as ART_PX } from './enemyArt.js';
import { drawSmear, smearSparks } from './Smear.js';
import { ImpaledRig } from './ImpaledRig.js';
import { Ragdoll } from './Ragdoll.js';
import { depthScale } from './depths.js';
import { EXECUTION_HEAD } from '../data/ragdollGear.js';
import { hangSprite } from './SnareHang.js';
import { Heading, headingAnim } from './Heading.js';
import { applyBurn, unBurn } from '../effects/Burn.js';
import { walkStride, posesFor } from './FootContact.js';

// how much bigger the painted lying pose is drawn than the rest of his strips
const LYING_GROW = 1.15;
const FEAR_GROW = 1.12; // (fleeing and cowering poses)
import { IMPALE, THROAT } from '../combat/Finisher.js';
// yoked: past this much of the lift he's drawn with his painted overhead struggle, laid flat
const GRAB_FLAT = 0.7; // (the shock of being seized holds for most of the hoist)
import { BodyFeel, easedSpread, swingBody } from './animFeel.js';
import { dangerEdge, dangerGlint, isDanger } from './dangerCue.js';
import { SENTENCE } from '../stage/Sentence.js';
import { dyeImage } from './dye.js';
import { chainPath, drawChain } from './chainDraw.js';
import { FlailSim } from './FlailSim.js';
import { ShockArmour, METAL, SHOCK } from './ShockArmour.js';

// On his knees for his sentence (stage/Sentence.js) without painted kneeling art: his
// standing frame sinks this share of his height into the floor, cropped at the knee.
const KNEE = 0.27;
// struck dead standing: game ticks in the painted hit pose, then until he's lying flat
const DIE = { hit: 5, fall: 16 };

// How one man goes down (SpriteEnemyView 'dead'): rock (how far back the blow rocks him),
// throw (how far he's carried), rest (the tilt he lies at, degrees). From his id, so it's
// the same each time and on both machines.
function deathVariety(id) {
  let h = 2166136261;
  for (const c of String(id ?? 0)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = (k) => ((h >>> (k * 8)) & 255) / 255;
  return { rock: 0.75 + r(0) * 0.6, throw: 0.7 + r(1) * 0.7, rest: (r(2) - 0.5) * 2.4 };
}

// the men near an execution: how long they're shaken (game ticks) and how far it carries (px)
const SHAKEN = { ticks: 26, reach: 320 };
function watchExecutions(world) {
  if (world.viewExecWatch) return;
  world.viewExecWatch = true;
  world.events.on('kill', (e) => {
    const v = e?.defender;
    if (!(e?.finisher || e?.sentence) || !v) return;
    world.viewLastExecution = { x: v.x, z: v.z, at: world.frame ?? 0, victim: v };
  });
}

const ATTACKS = ['light1', 'light2', 'light3', 'heavy', 'special1', 'special2', 'airAttack'];

// Swing smears by pose set, sized for a 108px-tall body (scaled to each enemy).
// Pokes, charges and chain throws get none — only real arcs smear.
// the shades men's gear comes in (multiplied over the paint: none strong enough to read as a colour)
const GEAR_SHADES = [null, 0xefe9e2, 0xe2e7ee, 0xfff1e0, 0xe6ddd2, 0xeef2ea];

const SMEARS = {
  slash:     { arc: [-80, 150], r: 70, cx: 6, cy: 70, w: 26 },
  backslash: { arc: [150, -40], r: 70, cx: 6, cy: 70, w: 26 },
  chop:      { arc: [-120, 95], r: 84, cx: 10, cy: 72, w: 36, heavy: true },
  uppercut:  { arc: [110, -95], r: 74, cx: 8, cy: 64, w: 28 },
};
const smearCache = new WeakMap();
function enemySmearMove(move, bodyH) {
  if (!SMEARS[move.anim] || move.chain) return null;
  let m = smearCache.get(move);
  if (!m) {
    const b = SMEARS[move.anim];
    const k = bodyH / 108;
    m = { ...move, smear: { ...b, r: b.r * k, cy: b.cy * k, cx: b.cx * k, w: b.w * k, enemy: true } };
    smearCache.set(move, m);
  }
  return m;
}

function spread(list, t) {
  return list[Math.min(list.length - 1, Math.max(0, Math.floor(t * list.length)))];
}
const lerp = (a, b, t) => a + (b - a) * t;
// how hard a swing reads in his body (swingBody, view/animFeel.js): heavies and specials
// coil deeper and drive harder than jabs
const SWING_K = { light1: 0.45, light2: 0.5, light3: 0.7, heavy: 1, special1: 0.9, special2: 0.9, airAttack: 0.45 };

export class SpriteEnemyView {
  constructor(scene, fighter, sheet) {
    this.scene = scene;
    this.f = fighter;
    this.sheet = sheet; // { key, anims, scared, res }
    this.A = sheet.anims; // the animation set being drawn (see animSet())
    this.puppet = new EnemyView(scene, fighter);
    this.puppet.root.setVisible(false);
    this.res = sheet.res;
    this.sprite = scene.add.image(fighter.x, fighter.z, `${sheet.key}-walk`, 'f0')
      .setOrigin(sheet.ax / sheet.fw, sheet.ay / sheet.fh);
    this.chain = scene.add.graphics();
    this.smear = scene.add.graphics().setBlendMode(Phaser.BlendModes.NORMAL);
    this.hook = null;
    const hookDef = this.puppet.parts.hookItem?.def ?? (this.puppet.art.rig.offHangs ? this.puppet.parts.off?.def : null);
    if (hookDef) this.hook = scene.add.image(0, 0, hookDef.key).setOrigin(hookDef.ox / hookDef.w, hookDef.oy / hookDef.h).setVisible(false);
    this.hookDef = hookDef;
    // a real ball and chain where his painted one was cut off (data/flails.js)
    this.flail = FlailSim.for(scene, sheet.key.replace(/^enemy-/, ''), sheet);
    this.lastRef = null;
    // no two men of a kind in step or quite the same colour (Nick, 2026-12-24: five brutes marched
    // like one): each starts his stride somewhere else and his gear is a shade off the next man's
    const own = (((fighter.id ?? 0) * 0.618) % 1 + 1) % 1;
    this.ownStep = own;
    this.ownTint = fighter.isBoss || fighter.stats.boss ? null : GEAR_SHADES[Math.floor(own * 97) % GEAR_SHADES.length];
    this.heading = new Heading();
    // squash, stretch, state blends (view/animFeel.js); big men and bosses move heavier
    this.feel = new BodyFeel(fighter, { mass: Math.max(1, fighter.stats.body.h / 108) });
  }

  get hidden() { return this.puppet.hidden; }

  anim(name) {
    return this.A[name] ?? null;
  }

  // Which animation set to draw: the normal one, or — once he's lost an arm and is
  // running for his life — the scared set for that arm (null = no art, use the doll).
  animSet() {
    const m = this.f.maimed ?? {};
    if (!m.armF && !m.armB) return this.sheet.anims;
    const side = m.armF && m.armB ? 'N' : m.armB ? 'B' : 'F';
    // art for this exact wound not in yet: the nearest scared set, else the normal new
    // sprite (stumps still bleed) — never the old low-res doll
    const sc = this.sheet.scared ?? {};
    return sc[side] ?? sc.B ?? sc.F ?? sc.N ?? this.sheet.anims;
  }

  frameFor() {
    const f = this.f;
    const st = f.state;
    const fr = f.fsm.frame;
    const A = this.A;
    const loop = (a) => a.frames[Math.floor((fr * a.fps) / 60) % a.frames.length];
    // a pose the stage holds him in (stage/WellRescue.js: the butcher with the boy at arm's length)
    if (f.stripPose && f.alive) return f.stripPose;

    if (ATTACKS.includes(st) && f.move) {
      const atk = this.anim(st);
      if (atk) {
        const m = f.move;
        const ph = atk.phases;
        const phase = movePhase(m, fr);
        // (wind-up and recovery eased so the key poses hold; the strike stays on its frames)
        if (phase === 'startup') return easedSpread(ph.startup, (fr - 1) / m.startup);
        if (phase === 'active') return spread(ph.active, (fr - m.startup - 1) / Math.max(1, m.active));
        return easedSpread(ph.recovery, (fr - m.startup - m.active - 1) / Math.max(1, m.recovery));
      }
      return A.idle.frames[0];
    }
    // ledges (stage/Terrain.js): crouch, jump, hop down, land
    this.ledge = this.ledgePose();
    if (this.ledge) return this.ledge.ref;
    // a man cut down beside him: he flinches behind his guard for a moment (shaken())
    if (st === 'idle' && this.shaken() > 0 && A.block) return A.block.frames[0];
    // just stopped walking: finish the step instead of snapping to the idle pose
    if (st === 'idle' && this.walkHold > 0 && this.lastWalkRef) return this.lastWalkRef;
    switch (st) {
      case 'walk':
      // a boss striding into his arena: the same walk, footfalls on his stomps
      case 'bossEntrance': {
        this.lastWalkRef = this.walkFrame();
        this.walkHold = 7;
        return this.lastWalkRef;
      }
      case 'dodge': return loop({ ...A.walk, fps: 20 });
      case 'block':
      case 'parry': return A.block.frames[0];
      case 'hitstun':
        if (A.hurt) return fr < 14 ? A.hurt.frames[fr < 3 ? 0 : fr < 9 ? 1 : 2] : A.idle.frames[0];
        return fr < 10 ? A.hit.frames[0] : A.idle.frames[0];
      case 'stagger': {
        // knocked back off a guard or a parry: jolt, stumble, daze, guard up (view/Recoil.js)
        const b = recoilBeat(f);
        if (b) return recoilCell(b, A);
        return A.hit.frames[0];
      }
      case 'burning':
      case 'guardBreak': return A.hit.frames[0];
      case 'knockdown':
        if (f.lyingSince === null && f.thrown?.missile && !f.thrown.landed) return A.missile ? loop({ fps: 10, ...A.missile }) : A.idle.frames[0];
        // (his painted knock-down when he has one: flung back, flat on his back)
        return f.lyingSince === null ? (A.knockAir ?? A.air).frames[0] : (A.knockLie ?? A.lying).frames[0];
      case 'getup': return easedSpread((A.knockUp ?? A.getup).frames, fr / f.stats.getupFrames);
      // struck dead on his feet: the blow lands (hit), he goes over (knocked flying), down
      case 'dead': {
        // hung on the Mage's spiked wall (combat/Barrier.js): limp on the spike, his painted
        // impaled pose when he has one (its intact one), else the blow landing
        if (f.wallPin) return this.scene.textures.exists(`${this.sheet.key}-impaled`) ? 'impaled:0' : A.hit.frames[0];
        // (not deadAge: that stops while he burns, and he'd burn standing; and one who
        // died where he lay doesn't get up to go down again)
        const age = f.diedLying ? DIE.fall : f.deadFor ?? fr;
        return age < DIE.hit ? A.hit.frames[0] : age < DIE.fall && A.air ? A.air.frames[0] : A.lying.frames[0];
      }
      // beaten, on his knees for his sentence (stage/Sentence.js): the painted kneel when
      // there is one (0 going down, 1 head bowed, 2 head raised for his last words), else
      // a jolt of the hit pose, then his standing pose sunk to the knee (update())
      case 'kneel':
        if (A.kneel) return A.kneel.frames[fr < SENTENCE.drop * 0.5 ? 0 : f.defiant ? 2 : 1];
        return fr < 8 ? A.hit.frames[0] : A.idle.frames[0];
      case 'jump': return A.air.frames[0];
      // picked up and yoked overhead (combat/Grab.js): his stance, upright, turned flat by
      // grabSpin (the hit and knocked-flying poses lean back: turned, they'd hang askew)
      // by the scruff of the neck (the bouncer): legs still going, feet scrabbling at the floor
      case 'grabbed':
        // by the neck: frog-marched on his toes, flailing (his own strip), else his shocked
        // seized pose (feet off the ground), else his walk
        if (f.byNeck) return A.marched ? (fr < 12 ? A.nabbed.frames[0] : loop(A.marched)) : A.seized ? A.seized.frames[0] : loop({ ...A.walk, fps: 16 });
        // yoked: seized (the shock), then struggling overhead, when painted (grabSpin lays it flat)
        if (A.struggle) return (f.grabRot ?? 0) < GRAB_FLAT ? A.seized.frames[0] : loop(A.struggle);
        return A.idle.frames[0];
      // thrown head first like a missile: his own flying pose when it's painted (anims.missile)
      // held by an executioner: struggling in his grip / run through / frozen in terror
      case 'executed':
        // run through by the Mage's spire (IMPALING SPIRES): hanging limp on the stone
        if (f.spirePin && f.health <= 0) return this.scene.textures.exists(`${this.sheet.key}-impaled`) ? 'impaled:0' : A.hit.frames[0];
        // caught, but still running: a few more stumbling strides before he's stopped
        if (f.execRun && f.health > 0) return A.walk.frames[Math.floor((fr * (A.walk.fps ?? 12)) / 60) % A.walk.frames.length];
        // the throat (combat/Finisher.js THROAT): seized with his head wrenched back, then on
        // his knees clutching his neck — his painted <id>_throat poses for the arm he has
        // left when they're in, else his hit pose and his cowering crouch
        { const tp = this.throatPhase(f);
          if (tp) {
            const painted = this.scene.textures.exists(`${this.sheet.key}-throat`);
            const m = f.maimed ?? {};
            const arm = m.armB && m.armF ? 2 : m.armF ? 1 : 0; // 0 back arm gone, 1 front arm gone, 2 both
            if (tp.knees) return painted ? `throat:${3 + arm}` : (A.block ?? A.hit).frames[0];
            return painted ? `throat:${arm}` : A.hit.frames[0];
          } }
        return f.execBy?.exec?.kind === 'chain' && f.health > 0 ? A.idle.frames[0] : A.hit.frames[0];
      default: {
        // a taunt now and then while he waits (taunting())
        const tt = this.taunting();
        if (tt !== null) return spread(A.taunt.frames, tt);
        // his idle on his own beat, not his neighbour's
        const n = A.idle.frames.length;
        return A.idle.frames[(Math.floor((fr * A.idle.fps) / 60) + Math.floor(this.ownStep * n)) % n];
      }
    }
  }

  // Where his taunt has got to (0..1), or null: none playing. Look only (the AI decides
  // nothing from it). He taunts the first time he stands waiting with a hero in sight, then
  // now and then while he keeps waiting: every 6 to 11 seconds, his own gap from his id.
  taunting() {
    const f = this.f;
    const A = this.A;
    if (!A.taunt || f.state !== 'idle' || !f.alive || f.team === 'player' || A !== this.sheet.anims) { this.tauntAt = null; return null; }
    const tick = f.world?.frame ?? 0;
    const len = Math.round((A.taunt.frames.length * 60) / A.taunt.fps);
    if (this.tauntAt != null) {
      const t = (tick - this.tauntAt) / len;
      if (t >= 0 && t < 1) return t;
      this.tauntAt = null;
      this.nextTaunt = tick + 360 + Math.floor(this.ownStep * 300);
    }
    if (f.fsm.frame < 20) return null; // (only once he's stood a moment)
    const seen = this.nextTaunt == null;
    if (!seen && tick < this.nextTaunt) return null;
    const heroes = (f.world?.fighters ?? []).filter((h) => h.team === 'player' && h.alive);
    if (!heroes.some((h) => Math.abs(h.x - f.x) < 560 && Math.abs(h.x - f.x) > 90)) return null;
    this.tauntAt = tick;
    return 0;
  }

  // How shaken he is (1 just now .. 0 gone) by a comrade EXECUTED near him (Nick's enemy
  // plan, phase 1, 2026-12-25): the men around a finisher flinch and lean away from it.
  // Look only: what they do (the AI) is untouched, so online games can't drift apart.
  shaken() {
    const f = this.f;
    const w = f.world;
    if (!w || !f.alive || f.team === 'player' || f.isBoss || f.stats.boss) return 0;
    watchExecutions(w);
    const e = w.viewLastExecution;
    if (!e || e.victim === f) return 0;
    const t = (w.frame ?? 0) - e.at;
    if (t < 0 || t >= SHAKEN.ticks) return 0;
    const d = Math.hypot(f.x - e.x, (f.z - e.z) * 2);
    if (d > SHAKEN.reach) return 0;
    this.shakenFrom = Math.sign(f.x - e.x) || 1;
    return (1 - t / SHAKEN.ticks) * (1 - 0.5 * d / SHAKEN.reach);
  }

  // Where a throat cut on him has got to (null: not being cut, or not yet seized).
  throatPhase(f) {
    const ex = f.execBy?.state === 'execute' ? f.execBy.exec : null;
    if (!ex || ex.kind !== 'throat' || !ex.fired.has('seize')) return null;
    const has = (b) => ex.fired.has(b);
    return { t: f.execBy.fsm.frame, slit: has('slit'), shove: has('shove'), knees: has('knees'), topple: has('topple') };
  }

  // Jumping and hopping down off ledges (entities/Enemy.js terrainSteer sets f.jumpPrep
  // while he crouches and f.airKind 'jump' | 'drop' in the air). The painted jump / drop
  // strips when they exist; until then his own walk frames, squashed and stretched into
  // the shapes: crouch (squat, sinks) -> push-off (stretched up, leaning in) -> top (tucked)
  // -> fall (legs reaching) -> landing (squashed, springing back). Null: not on a ledge move.
  ledgePose() {
    const f = this.f;
    const A = this.A;
    const st = f.state;
    const W = A.walk?.frames;
    if (!W) return null;
    const J = A.jump?.frames;
    const D = A.drop?.frames;
    const now = f.world?.frame ?? 0;
    const grounded = st === 'idle' || st === 'walk';
    if (st === 'jump') this.airKind = f.airKind ?? f.landedKind ?? 'fall';
    if (f.jumpPrep > 0 && grounded) {
      const drop = f.prepKind === 'drop';
      return drop
        ? { ref: D?.[0] ?? W[0], sy: D ? 1 : 0.94, sx: 1, dy: D ? 0 : 2, angle: D ? 0 : 7 } // leaning out, looking down
        : { ref: J?.[0] ?? W[0], sy: J ? 1 : 0.84, sx: J ? 1 : 1.07, dy: J ? 0 : 5, angle: 0 }; // the squat
    }
    if (st === 'jump') {
      if (f.airKind === 'drop') {
        const falling = f.vh < 0;
        return { ref: D ? D[falling ? 1 : 0] : W[falling ? 2 : 5], sy: D ? 1 : falling ? 1.06 : 0.97, sx: 1, dy: 0, angle: D ? 0 : falling ? -3 : 6 };
      }
      if (f.vh > 160) return { ref: J?.[1] ?? W[3], sy: J ? 1 : 1.09, sx: J ? 1 : 0.93, dy: 0, angle: J ? 0 : -5 };
      if (f.vh > -160) return { ref: J?.[2] ?? W[1], sy: J ? 1 : 0.9, sx: J ? 1 : 1.05, dy: 0, angle: 0 };
      return { ref: J?.[2] ?? W[5], sy: J ? 1 : 1.05, sx: J ? 1 : 0.96, dy: 0, angle: J ? 0 : 3 };
    }
    // landed a moment ago (from a jump, a hop down or a fall): squashed, springing back
    if (grounded && f.landFrame && now - f.landFrame < 8 && this.airKind) {
      const t = (now - f.landFrame) / 8;
      const ref = this.airKind === 'drop' ? D?.[2] : J?.[3];
      const painted = !!ref;
      return { ref: ref ?? W[0], sy: painted ? 1 : 0.84 + 0.16 * t, sx: painted ? 1 : 1.08 - 0.08 * t, dy: painted ? 0 : 5 * (1 - t), angle: 0 };
    }
    if (grounded && f.landFrame && now - f.landFrame >= 8) this.airKind = null;
    return null;
  }

  // Walk cycle, advanced once per GAME tick (not per screen refresh) at a rate that
  // follows how fast the enemy is really moving, eased so stop-start AI movement doesn't
  // make the legs stutter. Backing away plays the cycle backwards.
  walkFrame() {
    const f = this.f;
    const tick = f.world?.frame ?? 0;
    const steps = Math.max(0, Math.min(5, tick - (this.walkTick ?? tick)));
    this.walkTick = tick;
    // back / front / three-quarter view by where he's heading (view/Heading.js)
    if (steps > 0) this.heading.update(f.vx, f.vz);
    const a = headingAnim(this.A, this.heading.dir);
    const n = a.frames.length;
    // walking in from off-screen: one step (half the cycle) per 'bossStomp', timed so
    // each stomp's screen shake lands on a planted foot (refs 1-2 and 6-7 of the cycle)
    const E = f.state === 'bossEntrance' ? f.entrance : null;
    if (E?.stepEvery) {
      this.walkT = 1.5 + (f.fsm.frame * n) / (2 * E.stepEvery);
      this.walkIdx = ((Math.floor(this.walkT) % n) + n) % n;
      return a.frames[this.walkIdx];
    }
    const back = f.vx * f.facing < -5 ? -1 : 1;
    // the feet planted (Nick 2026-12-23): the cycle played over the ground he really covers,
    // one full cycle per stride his painted legs take (view/FootContact.js), so a boot on the
    // ground stays on its spot while he moves over it. (Measured on his side walk; the back
    // and front views take the same steps.)
    // (a terrified run: both feet are off the ground between strides, so it covers more ground
    // than the boots measured apart on it)
    const stride = (walkStride(this.scene, this.A.walk ?? a, (strip) => `${this.sheet.key}-${strip}`) ?? 0) * (this.A === this.sheet.anims ? 1 : 1.4);
    const last = this.walkFrom; this.walkFrom = { x: f.x, z: f.z };
    if (stride && last && steps > 0) {
      const dist = Math.hypot(f.x - last.x, (f.z - last.z) * (f.stats.walkSpeed / (f.stats.depthSpeed || f.stats.walkSpeed)));
      const k = depthScale(f.z) / this.res * (f.stats?.size ?? 1);
      if (dist < 40) this.walkT = (this.walkT ?? this.ownStep * n) + posesFor(dist, n, stride, k) * back;
      this.walkIdx = ((Math.floor(this.walkT ?? this.ownStep * n) % n) + n) % n;
      return a.frames[this.walkIdx];
    }
    const speed = Math.hypot(f.vx, f.vz) / Math.max(1, f.stats.walkSpeed);
    this.walkRate = lerp(this.walkRate ?? 0.6, Math.max(0.35, Math.min(1.15, speed)), 0.12);
    this.walkT = (this.walkT ?? 0) + steps * (a.fps / 60) * this.walkRate * back;
    this.walkIdx = ((Math.floor(this.walkT) % n) + n) % n;
    return a.frames[this.walkIdx];
  }

  setFrameRef(ref) {
    if (ref === this.lastRef) return;
    this.lastRef = ref;
    const [strip, i] = ref.split(':');
    this.sprite.setTexture(`${this.sheet.key}-${strip}`, `f${i}`);
  }

  // A finisher cut him in pieces: the pieces take over from the sprite
  // (effects/SpriteCut.js). Called by the arena on the game tick it happens (the pieces
  // are part of the fight — they knock men down — so it can't wait for a screen refresh).
  applyCut() {
    const f = this.f;
    if (this.cutAway || !f.execCut || !this.scene.cuts || this.puppet.hidden) return;
    // (cut the pose he was struck in — exactly what was on screen — not whatever his
    // state has moved on to: he may already count as dead, and that pose is lying down)
    this.pieces = this.scene.cuts.split(this, f.execCut, f.execBy?.facing ?? f.facing);
    this.scene.world.events.emit('finisherSplit', { victim: f, cut: f.execCut, pieces: this.pieces, view: this });
    this.cutAway = true;
    this.sprite.setVisible(false);
    this.puppet.root.setVisible(false);
  }

  update() {
    const f = this.f;
    const P = this.puppet;
    // his clothes' colour (view/dye.js; rolled just after the view is made, so set here)
    if (this.sprite.dye !== f.dye) dyeImage(this.scene, this.sprite, f.dye);
    P.update();
    this.chain.clear();
    this.smear.clear();
    this.hook?.setVisible(false);
    this.shock?.hide(); // (drawn again below while it lasts)
    this.applyCut();
    // (King Vaurath in his throne: painted together with it, view/KeepView.js)
    const seated = f.enthroned != null && this.scene.terrainView?.backdrop?.thrones;
    if (seated) { P.root.setVisible(false); this.sprite.setVisible(false); this.shadow?.setVisible(false); this.enthroned = true; return; }
    if (this.enthroned) { this.enthroned = false; this.shadow?.setVisible(true); }
    if (P.hidden || this.cutAway) { this.sprite.setVisible(false); this.rig?.hide(); this.flail?.release(this, !this.cutAway); return; }

    // lost an arm: the scared one-armed art — or, without it, the doll (shows the stump)
    const A = this.animSet();
    const doll = !A;
    P.root.setVisible(doll);
    this.sprite.setVisible(!doll);
    if (doll) { this.flail?.release(this); return; } // (the doll has no ball of its own: his goes down on its chain)
    if (A !== this.A) { this.A = A; this.lastWalkRef = null; this.walkHold = 0; }
    // scared = lost an arm (drawn with the scared art if it exists, else the normal art)
    const scared = !!(f.maimed?.armF || f.maimed?.armB);

    const st = f.state;
    const fr = f.fsm.frame;
    const tick = f.world?.frame ?? 0;
    const dt = Math.max(0, tick - (this.lastTick ?? tick));
    this.lastTick = tick;
    const striding = st === 'walk' || st === 'bossEntrance';
    if (!striding && this.walkHold > 0) this.walkHold -= dt;
    if (!striding && st !== 'idle') this.walkHold = 0;
    this.setFrameRef(this.frameFor());

    // run through and hoisted on the blade: he hangs from it in pieces (view/ImpaledRig.js)
    const by = f.execBy;
    if (st === 'executed' && f.health <= 0 && by?.state === 'execute' && by.exec?.kind === 'impale' && !by.exec.fired.has('kick')) {
      this.rig = this.rig ?? new ImpaledRig(this.scene, this.sheet);
      this.sprite.setVisible(false);
      this.rig.draw(f, by, A.hit.frames[0], P.visFacing, A.lying?.frames[0]);
      this.rig.tint(f.hitstop > 0 && by.fsm.frame <= IMPALE.stab + 1 && f.hitstop > IMPALE.hitstop - 2);
      this.flail?.release(this); // (it falls from his hand as he's run through)
      return;
    }
    if(this.rig?.on&&this.rig.releaseOffset)this.impaleRelease={...this.rig.releaseOffset,tick};
    this.rig?.hide();

    // floored, or dead: his own painted poses, whole (knocked flying, then lying). The old
    // cut-up ragdoll (view/Ragdoll.js) folded the lying picture at neck, hips and knees and
    // read as a paper cut-out; it's kept only for halves a killing blow has cut apart.

    // same whole-body tint language as the doll: hit flash, wind-up telegraph, stagger
    const s = this.sprite;
    const m = f.move;
    s.clearTint();
    if(f.stats.armorTint)s.setTint(f.stats.armorTint);
    const winding = ATTACKS.includes(st) && m && isDanger(st, m) && fr <= m.startup;
    dangerEdge(s, winding && !(f.flash > 0), 0.5 + 0.5 * Math.cos(fr * Math.PI / 3));
    if (f.flash > 0) {
      // (struck: view/HitFlash.js lights him, no tint)
    } else if (f.glintAt != null && tick - f.glintAt >= 0 && tick - f.glintAt < 5) {
      s.setTint(0xdde6ff); // a blow glanced off his plate (combat/GatesArmor.js)
    } else if (winding) {
      // (the red edge, set above)
    } else if (st === 'block') {
      // GUARD UP (2026-12-18 overhaul): a cool steel cast over him while he turtles, flaring
      // cold when a hero's blow rings off it ("only chip: kick him")
      const gh = this.scene.guardFX?.lastGuardHit(f);
      const ago = gh?.kind === 'enemy' ? this.scene.time.now - gh.at : 1e9;
      s.setTint(ago < 90 ? 0xc4d2ea : 0xe6ecf4);
    } else if (st === 'stagger' && f.recoil) {
      // off a parry, stood there open: a warm pulse says HIT HIM NOW; off a plain block a
      // softer one through his stumble (the punish window: view/Recoil.js)
      const b = recoilBeat(f);
      if (b?.kind === 'parry' && (b.phase === 'dazed' || b.phase === 'stumble' || b.phase === 'wide') && Math.floor(fr / 6) % 2 === 0) s.setTint(0xffdc96);
      else if (b?.kind === 'block' && (b.phase === 'stumble' || b.phase === 'settle') && Math.floor(fr / 6) % 2 === 0) s.setTint(0xfff0d0);
    } else if ((st === 'stagger' || st === 'guardBreak') && Math.floor(fr / 4) % 2 === 0) {
      s.setTint(0xffe080);
    } else if (this.ownTint && !f.stats.armorTint) s.setTint(this.ownTint);
    // ...and the danger glint at its start (view/dangerCue.js): a shape, not only a colour;
    // a plain swing gets the small tell (each new swing, a combo's next cut too)
    const swingUp = ATTACKS.includes(st) && m && fr <= m.startup && f.team !== 'player';
    const swing = swingUp ? f.fsm.enterCount : null;
    if (swingUp && swing !== this.wasWinding && f.alive) dangerGlint(this.scene, f, m.startup, !isDanger(st, m));
    this.wasWinding = swing;
    this.prevFlash = f.flash;
    // scorched / roasting / charred (effects/Burn.js): his own art, darkened in stages,
    // from the side that's in the fire
    if (f.burn && !(f.flash > 0)) applyBurn(s, f.burn);
    else unBurn(s);

    // a little life on top of the frames: recoil shove on hits, wobble when staggered
    let dx = 0;
    let dy = 0;
    let angle = 0;
    // lumbering weight: the body sinks onto each planted foot and rises through the
    // passing pose, with a slow side-to-side roll of the shoulders (bigger brutes more)
    const walking = striding || (st === 'idle' && this.walkHold > 0);
    if (walking && A.walk?.lumber) {
      const n = A.walk.frames.length;
      const c = ((((this.walkT ?? 0) % n) + n) % n) / n; // 0..1 through the cycle (2 steps)
      const step = (c * 2) % 1;
      const mass = Math.min(1.4, f.stats.body.h / 108);
      dy = Math.max(0, Math.cos((step - 0.18) * Math.PI * 2)) * 1.8 * mass;
      angle = Math.sin(c * Math.PI * 2) * 1.3 * mass;
    }
    if (scared) {
      // shaking with terror while he cowers; a frantic, off-balance lurch while running
      if (st === 'idle' && !(this.walkHold > 0)) { dx = (Math.random() - 0.5) * 1.6; dy = (Math.random() - 0.5) * 0.8; }
      if (walking) angle = Math.sin((this.walkT ?? 0) * 1.7) * 3;
      // the stump keeps bleeding
      const gore = this.scene.gore;
      if (gore?.level > 0 && f.alive && P.age % 5 === 0) {
        const back = f.maimed?.armB;
        const sx = f.x + f.facing * (back ? -6 : 8);
        const sy = f.z - f.h - f.stats.body.h * 0.74;
        gore.spawn({
          x: sx, z: f.z + (Math.random() - 0.5) * 3, h: f.z - sy,
          vx: -f.facing * (20 + Math.random() * 60), vz: (Math.random() - 0.5) * 20, vh: 40 + Math.random() * 80,
          tint: 0x8a0303, scale: 0.3 + Math.random() * 0.3,
        });
      }
    }
    // idle breathing: a slow, eased rise and fall of the chest (a hair of vertical
    // stretch from the feet up), a small bob and a gentle weight shift. Each enemy on
    // his own rhythm so a crowd doesn't breathe in step.
    let breathe = 0;
    if (st === 'idle' && !walking && A.idle?.breathe) {
      this.breathPhase = this.breathPhase ?? Math.random() * Math.PI * 2;
      this.breathRate = this.breathRate ?? 0.045 + Math.random() * 0.015;
      const b = Math.sin(this.breathPhase + tick * this.breathRate);
      const eased = b * Math.abs(b) ** 0.3; // lingers a moment at full in / full out
      breathe = eased;
      dy += -eased * 0.6;
      angle += Math.sin(this.breathPhase * 0.7 + tick * this.breathRate * 0.5) * 0.35;
    }
    if (st === 'hitstun') {
      dx = -Math.max(0, 6 - fr) * 1.2;
      // the blow rocks him back from the waist and he rights himself with a little
      // overshoot (a harder knock rocks him further)
      const k = Math.max(0, 1 - fr / 14);
      const hard = Math.min(1.6, 0.8 + Math.abs(f.vx) / 260);
      angle += (-7 * k * k + Math.sin(Math.min(1, fr / 14) * Math.PI) * 1.6 * (1 - k)) * hard;
    }
    const sh = this.shaken();
    if (sh > 0 && (st === 'idle' || st === 'walk')) {
      // leaning away from where the man fell, a half step back
      const away = this.shakenFrom * f.facing; // +1: it happened behind him
      angle += 4 * sh * away;
      dx += 3 * sh * away * (st === 'idle' ? 1 : 0.4);
    }
    if (st === 'executed') {
      // shaking in the grip; once the blade's in him his head goes back and he jerks
      const kind = f.execBy?.exec?.kind;
      dx = (Math.random() - 0.5) * (f.health > 0 ? 1.6 : 2.6);
      dy = (Math.random() - 0.5) * 0.8;
      if (f.spirePin && f.health <= 0) {
        // on the spire: a few violent jerks, then hanging still
        const t = (f.world?.frame ?? 0) - f.spirePin.at;
        dx = 0; dy = 0;
        angle = 4 + (t < 40 ? Math.sin(t * 1.5) * 6 * (1 - t / 40) : 0);
      } else if (kind === 'chain') {
        dx = 0; dy = 0;
        const hit = f.execStruck;
        if (hit) {
          // the blade is through him: his body goes with it for an instant — shoulders
          // dragged down a falling cut, snatched up by a rising one, wrenched round by
          // the flat one — before he comes apart
          this.struckAge = (this.struckAge ?? 0) + 1;
          const a = Math.min(1, this.struckAge / 3);
          const same = hit.dir === f.facing ? 1 : -1;
          angle = (hit.style === 'down' ? -9 : hit.style === 'up' ? 8 : 5) * a * same;
          dx = (hit.style === 'down' ? -2 : 3) * a * same;
          dy = hit.style === 'down' ? 2 * a : hit.style === 'up' ? -2 * a : 0;
        } else this.struckAge = 0;
      } else if (this.throatPhase(f)) {
        // the throat, as a body would take it (no more shaking in place):
        const tp = this.throatPhase(f);
        const t = tp.t;
        const sink = !this.scene.textures.exists(`${this.sheet.key}-throat`); // (no painted kneel: his crouch sunk lower)
        if (!tp.slit) {
          // a fist in his hair: hauled back off his stride onto Rurik's chest, up on his
          // toes, head wrenched back, his feet scrabbling at the ground
          const k = Math.min(1, (t - THROAT.seize) / 4);
          dx = -THROAT.yank * k + Math.sin(t * 0.9) * 1.2 * k;
          dy = -2 * k;
          angle = -9 * k + Math.sin(t * 0.7) * 2 * k;
        } else if (!tp.shove) {
          // throat open: he bucks in the grip, hard at first, weaker with every pump
          const a = t - THROAT.slit;
          const w = Math.max(0, 1 - a / 24);
          dx = -THROAT.yank + Math.sin(a * 1.3) * 2.6 * w;
          dy = -2 * w - Math.abs(Math.sin(a * 0.9)) * 2 * w;
          angle = -13 * w - 3 + Math.sin(a * 1.1) * 5 * w;
        } else if (!tp.knees) {
          // thrown off forward: two stumbling steps, folding over as his legs go
          const a = (t - THROAT.shove) / (THROAT.knees - THROAT.shove);
          dx = -THROAT.yank * (1 - a);
          dy = -Math.abs(Math.sin(a * Math.PI * 2)) * 3;
          angle = -3 + 16 * a;
        } else if (!tp.topple) {
          // down on his knees, swaying, all the strength going out of him
          const a = t - THROAT.knees;
          const land = Math.max(0, 1 - a / 6);
          dy = land * -3 + (sink ? f.stats.body.h * 0.12 * depthScale(f.z) : 0);
          angle = (sink ? 8 : 2) + Math.sin(a * 0.3) * 3 * Math.max(0.2, 1 - a / 24) + a * 0.15;
        } else {
          // ...and over, onto his face
          const a = Math.min(1, (t - THROAT.topple) / (THROAT.down - THROAT.topple));
          dy = sink ? f.stats.body.h * 0.12 * depthScale(f.z) : 0;
          angle = 6 + 80 * a * a;
        }
      } else if (f.health <= 0 && kind === 'throat') angle = -9 - Math.sin(fr * 0.9) * 2.5;
      else if (f.health <= 0 && kind === 'impale') angle = -5 - Math.sin(fr * 0.7) * 2;
    }
    const rb = st === 'stagger' ? recoilBeat(f) : null;
    if (rb) {
      const o = recoilBody(rb, !!A.recoil);
      angle = o.lean; dx = o.shove; dy = o.bob;
    } else if (st === 'stagger' || st === 'guardBreak') angle = Math.sin(fr * 0.35) * 4;
    // a boss's blow turned on a guard: he jolts and carries on
    const jb = !rb && ATTACKS.includes(st) ? joltBody(f, tick) : null;
    if (jb) { angle += jb.lean; dx += jb.shove; }
    // a hero's blow ringing off his raised guard: a hard little shudder; and the guard
    // coming up reads as a lean back behind it (2026-12-18 overhaul)
    const gh = this.scene.guardFX?.lastGuardHit(f);
    if (st === 'block' && gh?.kind === 'enemy') {
      const t = (this.scene.time.now - gh.at) / 160;
      if (t >= 0 && t < 1) { const k = (1 - t) * (1 - t); angle += Math.sin(t * 38) * 2.6 * k - 2 * k; dx -= 3 * k; }
    }
    if (st === 'block' && fr < 8) { angle -= 3 * (1 - fr / 8); dy += 1.5 * (1 - fr / 8); }
    // knocked flying: the whole painted body tips back on the way up, over on the way down
    if (st === 'knockdown' && f.lyingSince === null && f.hitstop === 0) angle = Math.max(-14, Math.min(8, -f.vh / 30));
    // struck dead on his feet: rocked back by the blow, then tipping over as he goes down
    if (st === 'dead' && f.wallPin) {
      // on the spike: a last twitch or two, then hanging still, slumped forward off the stone
      const t = (f.world?.frame ?? 0) - f.wallPin.at;
      angle = 7 + (t < 50 ? Math.sin(t * 1.3) * 4 * (1 - t / 50) : 0);
    } else if (st === 'dead') {
      const age = f.diedLying ? DIE.fall : f.deadFor ?? fr;
      // no two men go down quite alike: how far each is rocked back and thrown, and the
      // tilt he ends at, are his own (from his id: the same on every machine and replay)
      const v = deathVariety(f.id);
      if (age < DIE.hit) { angle = -4 * v.rock * (age / DIE.hit); dx = -age * 0.8 * v.throw; }
      else if (age < DIE.fall) {
        const t = (age - DIE.hit) / (DIE.fall - DIE.hit);
        angle = (-6 - 10 * t) * v.rock; dx = (-DIE.hit * 0.8 - t * 6) * v.throw; dy = -Math.sin(t * Math.PI) * 5 * v.throw;
      } else if (!f.diedLying) {
        // he hits the floor: a heavy rock and a small bounce, dying away, then still
        const t = age - DIE.fall;
        const left = Math.max(0, 1 - t / 22);
        angle = v.rest + Math.sin(t * 0.75) * 3.2 * v.rock * left * left;
        dy = -Math.abs(Math.sin(t * 0.55)) * 2.4 * left * left * left;
        dx = (-DIE.hit * 0.8 - 6) * v.throw * Math.max(0, 1 - t / 10) * 0.35; // (the last of the slide)
      } else angle = v.rest;
    }
    if (st === 'burning') {
      // alight: jerks back from the heat, then thrashes — arms and head going, no control
      angle = (fr < 10 ? -8 : Math.sin(fr * 0.8) * 9 + Math.sin(fr * 2.3) * 3);
      dx = (Math.random() - 0.5) * 3;
      dy = Math.abs(Math.sin(fr * 0.6)) * -3;
    }
    // (every body stays solid to the end, burnt ones too: when the game clears him away
    // his body is left lying where he fell, still charred: lingerCorpse)
    let alpha = 1;
    if (st === 'getup') alpha = fr % 4 < 2 ? 0.7 : 1;

    let face = P.visFacing; // flips back and forth during spins
    // a mine is stuck on him and he's just understood (combat/Mine.js): frozen, each man
    // taking it his own way — in his painted doom pose when he has one (data/enemyStrips.js),
    // which already carries most of the body language, so the motion on top is gentler
    let tall = 1;
    const doom = f.doom && f.awe > 0 && f.alive ? f.doom : null;
    if (doom) {
      const t = (this.doomAge = (this.doomAge ?? 0) + dt);
      const posed = !!A.doom;
      this.setFrameRef(posed ? A.doom.frames[doom.kind] : (doom.kind === 1 ? A.idle : A.hit).frames[0]);
      if (doom.kind === 0) {        // stiff as a board, eyes on his chest, rattling
        tall = posed ? 1 : 1.07; dx = (Math.random() - 0.5) * (posed ? 2 : 3); angle = 0;
      } else if (doom.kind === 1) { // looks left, looks right: nobody's coming
        if (Math.floor(t / (posed ? 10 : 7)) % 2) face = -face;
        dy = 0; angle = 0;
      } else if (doom.kind === 2) { // hops on the spot trying to shake it off
        dy = -Math.abs(Math.sin(t * 0.45)) * 12; angle = Math.sin(t * 0.9) * (posed ? 4 : 10);
      } else if (posed) {           // the pose leans away already: he keeps edging back, shaking
        angle = -Math.min(6, t * 0.25); dx = (Math.random() - 0.5) * 1.5;
      } else {                      // leans further and further away from his own chest
        angle = -Math.min(22, t * 0.9); dx = (Math.random() - 0.5) * 1.5; tall = 0.96;
      }
    } else this.doomAge = 0;
    // a ledge move's squash and stretch (ledgePose)
    let wide = 1;
    const L = this.ledge;
    if (L) { dy += L.dy; angle += L.angle; tall *= L.sy; wide = L.sx; }
    // a swing: coil back, drive in, settle (his strike pose still lands on the hitbox frames)
    let push = 0;
    if (ATTACKS.includes(st) && m && SWING_K[st] && !doom && this.anim(st)) {
      const sw = swingBody(m, fr, SWING_K[st]);
      angle += sw.lean; push += sw.push; dy += sw.bob; tall *= sw.sy; wide *= sw.sx;
    }
    // eased across state changes; squashed on landings and hits, stretched on take-off
    if (!doom) {
      const o = this.feel.blend({ lean: angle, push, bob: dy }, st);
      angle = o.lean; push = o.push; dy = o.bob;
    }
    const shape = this.feel.step({ land: !L });
    tall *= shape.sy; wide *= shape.sx;
    dx += push;
    // on his knees (frameFor): sunk and cropped at the knee unless the kneel is painted;
    // the head bowed toward the man with the blade (lifted for his last words), shaking
    let kneel = null;
    if (st === 'kneel') {
      const t = Math.min(1, fr / SENTENCE.drop);
      const e = 1 - (1 - t) ** 3;
      const sink = A.kneel ? 0 : f.stats.body.h * KNEE * depthScale(f.z) * (f.stats.size ?? 1) * e;
      kneel = { sink, row: A.kneel ? this.sheet.fh : Math.round(this.sheet.ay - f.stats.body.h * KNEE * this.res * e) };
      dy = sink;
      angle = A.kneel ? 0 : (f.defiant ? -3 : 9) * e;
      dx = t >= 1 && f.hitstop === 0 ? (Math.random() - 0.5) * 0.9 : 0;
      tall = 1; wide = 1;
    }
    this.kneelCut = kneel; // (effects/SpriteCut.js cuts him where he kneels)
    if (kneel && kneel.row < this.sheet.fh) { s.setCrop(0, 0, this.sheet.fw, kneel.row); this.cropped = true; }
    else if (this.cropped) { s.setCrop(); this.cropped = false; }
    let k = depthScale(f.z) / this.res * (f.stats?.size ?? 1); // (a boss can be drawn bigger: makeBoss)
    // poses that read smaller than he stands get drawn a bit bigger, from his anchor (Nick
    // 2026-12-19, "increase the size a bit"): lying flat (dead, or knocked down), and his
    // fear poses (fleeing hurt, cowering: flee*/cower* strips). Eased, never a pop.
    const strip = this.lastRef?.split(':')[0] ?? '';
    const want = A?.lying && this.lastRef === A.lying.frames[0] ? LYING_GROW
      : /^(flee|cower)/.test(strip) ? FEAR_GROW : 1;
    this.growK = (this.growK ?? want) + (want - (this.growK ?? want)) * 0.2;
    if (Math.abs(this.growK - want) < 0.002) this.growK = want;
    k *= this.growK;
    s.setPosition(f.x + dx * f.facing, f.z - f.h + dy).setDepth(f.z);
    if(this.impaleRelease){
      const fade=Math.max(0,1-(tick-this.impaleRelease.tick)/10);
      s.x+=this.impaleRelease.x*fade;s.y+=this.impaleRelease.y*fade;
      if(!fade)this.impaleRelease=null;
    }
    s.setScale(k * face * (1 - breathe * 0.006) * wide, k * (1 + breathe * 0.014) * tall);
    s.angle = angle * face;
    this.grabSpin(s, f, tick);
    hangSprite(this, s, f); // (caught in a snare: upside down by the ankle, view/SnareHang.js)
    // held in the painted hold (Rurik's pair_<art> strip has him in it): his own sprite waits
    const holder = f.execBy;
    if (holder?.state === 'execute' && holder.exec?.kind === 'throat' && this.scene.views?.get(holder.id)?.pairActive) alpha = 0;
    s.setAlpha(alpha);
    // lightning through his plate (view/ShockArmour.js): a man in metal, just struck by a shock blow
    const shockAge = f.shockedAt != null ? tick - f.shockedAt : -1;
    if (shockAge >= 0 && shockAge < SHOCK.frames && METAL.has(this.sheet.key.replace(/^enemy-/, '')) && !scared) {
      (this.shock ??= new ShockArmour(this.scene)).draw(s, shockAge, tick);
    } else this.shock?.hide();

    this.drawHook();
    this.flail?.step(this);

    // swing smear (cold steel + blood) and sparks off the edge
    this.smear.clear().setDepth(f.z + 0.5);
    const sm = ATTACKS.includes(st) && m ? enemySmearMove(m, f.stats.body.h) : null;
    if (sm && st !== 'dead') {
      drawSmear(this.smear, f, sm, fr);
      if (fr !== this.sparkFrame || st !== this.sparkState) {
        this.sparkFrame = fr;
        this.sparkState = st;
        if (f.hitstop === 0) smearSparks(this.scene.gore, f, sm, fr);
      }
    }
  }

  // Grabbed and yoked (combat/Grab.js): turned over flat across the hero's shoulders,
  // kicking; thrown: he tumbles end over end until he lands. Both turn him about the middle
  // of his body (the sim's x / h are his middle while he's held), not about his feet.
  grabSpin(s, f, tick) {
    const held = f.state === 'grabbed' && f.grabbedBy && !f.byNeck;
    const flying = f.state === 'knockdown' && f.thrown && f.lyingSince === null;
    if (f.state === 'grabbed' && f.byNeck) { s.angle = (8 + Math.sin(tick * 0.5) * 4) * f.facing; return; } // (hauled forward, squirming)
    if (!held && !flying) { this.thrownAt = null; return; }
    const half = f.stats.body.h * 0.5 * depthScale(f.z) * (f.stats.size ?? 1);
    let deg;
    let cx; let cy;
    if (held) {
      const dir = f.grabbedBy.facing;
      const rot = f.grabRot ?? 0;
      if (this.A.struggle && rot >= GRAB_FLAT) {
        // his painted struggle is flat already (head to the right): head the way the hero
        // faces, tipped up as he's still being swung over, bucking as he fights
        s.scaleX = Math.abs(s.scaleX) * dir;
        s.angle = (rot - 1) * 90 * dir + Math.sin(tick * 0.45) * 3;
        s.setPosition(f.x, f.z - f.h + half * 0.55 + Math.abs(Math.sin(tick * 0.3)) * 2);
        this.spinDir = dir;
        return;
      }
      deg = 90 * (f.grabRot ?? 0) * dir + Math.sin(tick * 0.55) * 5 * (f.grabRot ?? 0);
      cx = f.x; cy = f.z - f.h;
      this.spinDir = dir;
    } else {
      if (this.thrownAt == null) this.thrownAt = tick;
      const dir = Math.sign(f.vx) || this.spinDir || 1;
      cx = f.x; cy = f.z - f.h - half * 0.6;
      if (f.thrown.missile && !f.thrown.landed) {
        // head first, rigid, pointing along his flight (screen: along the lane, down the
        // lane's depth, minus his rise); a painted flying pose is drawn flat already
        const sx = f.vx; const sy = f.vz * 0.7 - f.vh;
        const along = (Math.atan2(sx, -sy) * 180) / Math.PI;
        deg = this.A.missile ? along - 90 * Math.sign(sx || dir) : along;
        if (this.A.missile) { s.angle = deg; s.setPosition(cx, cy + half * 0.6); return; }
      } else deg = 90 * dir + (tick - this.thrownAt) * 15 * dir;
    }
    // turn him about the middle of his body: half a body up from his feet (the frame's origin)
    const r = (deg * Math.PI) / 180;
    s.setPosition(cx - Math.sin(r) * half, cy + Math.cos(r) * half);
    s.angle = deg;
  }

  // A killing blow cut him in two (effects/Gore.js cutSprite): what's left of him that has
  // joints goes down as a ragdoll too — the headless body crumples, the legs fold, the
  // top half flops as it flies — instead of a stiff cut-out toppling over. The cut pieces
  // (effects/SpriteCut.js) keep bleeding from where the ragdoll's cut end is.
  //   which joints each half keeps: 0 head, 1 neck, 2 hips, 3 knees, 4 feet
  ragdollCut(type, upper, lower) {
    if(upper?.flex||lower?.flex)return;
    // Dynamic torso cuts keep the exact frame and matching cut faces. Replacing
    // them with fixed bands from a different pose changes the anatomy at impact.
    if (type === 'halfH' || this.cutLying) return;
    const plan = { decap: [null, [1, 4]], headPop: [null, [1, 4]], halfH: [[0, 2], [2, 4]], limbs: [[0, 3], [3, 4]] }[type];
    const ref = this.A?.lying?.frames[0];
    if (!plan || !ref) return;
    const f = this.f;
    const face = this.puppet.visFacing;
    const k = depthScale(f.z) / this.res * (f.stats?.size ?? 1);
    const env = { z: f.z, floor: f.floor, stats: { gravity: f.stats.gravity } };
    const gearId = this.sheet.key.replace(/^enemy-/, '');
    const halves = [[upper, plan[0]], [lower, plan[1]]];
    const strayTo = plan[1] ? lower : upper; // (the gear of the half that isn't a ragdoll)
    const strays = { covered: (band) => plan.some((r) => r && band >= r[0] && band < r[1]) };
    for (const [piece, range] of halves) {
      if (!piece || !range) continue;
      const r = new Ragdoll(this.scene, this.sheet, gearId, f.dye);
      if (!r.setPose(ref)) { r.destroy(); continue; }
      const top = piece === upper;
      const vel = top ? { x: (piece.vx ?? 0) / 60, y: -(piece.vh ?? 0) / 60 } : { x: 0, y: 0 };
      const spin = top ? Math.max(-3, Math.min(3, (piece.spin ?? 0) / 60 * 18)) : 0;
      // (what's left on its feet stands a beat as the top goes, as the cut pieces' legs do:
      // that moment, the top half clear of legs still standing, is what reads as cut in two)
      const hold = top ? 0 : type === 'limbs' ? 2 : 22;
      // ...then they go over back the way the blade came, away from the top half (falling
      // after it, they'd land hips to hips with it: one whole body lying there again)
      const lean = !top && plan[0] ? -0.18 * (Math.sign(upper.vx ?? 0) || upper.dir || face) : undefined;
      r.start(f, face, k, top ? 'fly' : 'drop', { range, free: true, vel, spin, hold, lean, strays: piece === strayTo ? strays : null });
      const j = top ? range[1] : range[0];         // the cut end
      Object.assign(piece, { rag: r, mode: 'rag', env, ragJoint: j, ragOther: top ? j - 1 : j + 1, bandOff: { x: 0, y: 0 } });
      piece.img.setVisible(false);
      // (the lying pose the doll is drawn from has his hands: any loose bits the cut left
      // hanging off the standing picture would be a second pair)
      this.scene.cuts?.dropLoose(piece);
    }
  }

  // SKULL CRUSHED (effects/Gore.js crushKill): the blow drives him down onto his knees in
  // his painted kneel, the one with his head outlined (data/ragdollGear.js EXECUTION_HEAD),
  // so the head can be caved in exactly where it is. False if he has no such kneel, or
  // isn't on the ground, or is lying: then his head is burst off instead.
  crushKneel() {
    const f = this.f;
    const id = this.sheet?.key?.replace(/^enemy-/, '');
    const outlines = EXECUTION_HEAD[id];
    if (!outlines || !this.A?.kneel || this.cutLying || Math.abs(f.h - (f.floor ?? 0)) > 6) return null;
    const refs = ['kneel:1', 'kneel:2'].filter((r) => outlines[r]);
    if (!refs.length) return null;
    const ref = refs[Math.floor(Math.random() * refs.length)];
    this.setFrameRef(ref);
    const k = depthScale(f.z) / this.res * (f.stats?.size ?? 1);
    if (this.cropped) { this.sprite.setCrop(); this.cropped = false; }
    this.sprite.setVisible(true).setPosition(f.x, f.z - f.h).setScale(k * this.puppet.visFacing, k).setAngle(0).setAlpha(1);
    this.kneelCut = { sink: 0, row: this.sheet.fh };
    return outlines[ref];
  }

  // The outline of his head in the kneel he's in now, if it was measured (sentences).
  crushOutline() {
    return this.kneelCut ? EXECUTION_HEAD[this.sheet?.key?.replace(/^enemy-/, '')]?.[this.lastRef] ?? null : null;
  }

  // A blow is about to cut him up (effects/Gore.js cutSprite): lying in his painted
  // lying pose, he's cut as a body on the ground, laid flat.
  prepareCut() {
    const ref = this.A.lying?.frames[0];
    this.cutLying = !!ref && this.lastRef === ref;
    if (!this.cutLying) {
      // his hit and knocked-flying poses fling an arm up: cut from those, the half that
      // lands on its back lies there with the arm sticking straight up (Nick 2026-12-19:
      // "don't like the arm sticking up when they die"). Cut from his stance instead:
      // arms down at his sides, so what's left of him lies flat.
      const A = this.A;
      const flung = [A?.hit?.frames[0], A?.air?.frames[0]].filter(Boolean);
      if (A?.idle && flung.includes(this.lastRef)) this.setFrameRef(A.idle.frames[0]);
      return;
    }
    const f = this.f;
    const k = depthScale(f.z) / this.res * (f.stats?.size ?? 1);
    this.sprite.setVisible(true).setPosition(f.x, f.z - f.h).setScale(k * this.puppet.visFacing, k).setAngle(0).setAlpha(1);
  }

  // Chain throws (meat hook, sickle): the thrown item flies out on a chain from the
  // throwing hand to the end of the hitbox, then reels back in (doll's timing).
  drawHook() {
    const f = this.f;
    const P = this.puppet;
    const out = P.hookOut ?? 0;
    if (!this.hook || out <= 0.02 || !f.move) return;
    const hb = f.move.hitbox;
    const hand = { x: f.x + f.facing * 26, y: f.z - f.h - f.stats.body.h * 0.62 };
    const tip = { x: f.x + f.facing * (hb.x + hb.w), y: f.z - f.h - (hb.y + hb.h / 2) };
    const p = { x: lerp(hand.x, tip.x, out), y: lerp(hand.y, tip.y, out) };
    const g = this.chain.setDepth(f.z + 0.4);
    // one connected chain from the hook back to his fist (laid from the hook end, so the links
    // ride out with it and are reeled into his hand on the way back, never sliding about)
    const k = depthScale(f.z) * (f.stats?.size ?? 1);
    drawChain(g, chainPath(p, hand, (1 - out) * 14), { link: 10 * k, thick: Math.max(4, 7 * k) });
    const P2 = ART_PX;
    this.hook.setVisible(true).setPosition(p.x, p.y).setDepth(f.z + 0.5)
      .setScale(P2 * (this.hookDef.scale ?? 1) * f.facing, P2 * (this.hookDef.scale ?? 1));
    this.hook.rotation = (((this.hookDef.hookRot ?? -90) + Math.sin(P.age * 0.9) * 25) * Math.PI / 180) * f.facing;
  }

  // ---- gore hand-off: the doll is what comes apart
  snapshot() { return this.puppet.snapshot(); }
  sever(limb) { return this.puppet.sever(limb); }
  hideAll() {
    this.puppet.hideAll();
    this.sprite.setVisible(false);
    this.chain.clear();
    this.hook?.setVisible(false);
    this.flail?.hide();
  }

  // The game has cleared a dead man away (fighterStates 'dead'): his body is left lying
  // in the scene a while longer as a picture only (effects/SpriteCut.js 'corpse').
  lingerCorpse() {
    const f = this.f, s = this.sprite;
    if (!f || f.state !== 'dead' || f.wallPin || !s?.visible || s.alpha < 0.95) return;
    this.scene.cuts?.addCorpse?.(s, f);
  }

  destroy() {
    this.flail?.destroy();
    this.puppet.destroy();
    this.sprite.destroy();
    this.chain.destroy();
    this.smear.destroy();
    this.hook?.destroy();
    this.rig?.destroy();
    this.shock?.destroy();
  }
}
