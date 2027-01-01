import { RECKON } from '../stage/Sentence.js';
import {HERO_VISUAL_SCALE} from './depths.js';
// SpriteFighterView.js — Draws a fighter with a real sprite sheet.
//
// Same job as FighterView (update() + destroy()), but picks animation frames from
// the sheet's JSON. Attack animations are synced to FRAME DATA, not a timer:
// the "active" pose is always on screen exactly while the hitbox is out, so what
// you see is what hits — even if you retune startup/active/recovery numbers.
//
// Frames are either numbers (the main sheet) or 'strip:index' strings — extra strips
// cut at boot by view/stripImporter.js (see data/spriteStrips.js).
//
// On top of the frames: sword smears (view/Smear.js), a slick guard swap when he
// turns while blocking, and a heavy, planted bob to the walk.

import { guardPose, rimGlow } from './GuardPose.js';
import { DEPTH, depthScale } from './depths.js';
import { hangSprite } from './SnareHang.js';
import { movePhase } from '../combat/MoveRunner.js';
import { drawSmear, smearSparks, smearState } from './Smear.js';
import { FLAT_CUTS } from '../data/rurikCombo.js';
import { PaintedSmear, SMEAR_TEX, arcPath, bladePath } from './PaintedSmear.js';
import { IMPALE, CHAIN, THROAT } from '../combat/Finisher.js';
import { Heading, headingAnim } from './Heading.js';
import { BodyFeel, easedSpread } from './animFeel.js';
import { PLUNGE_LAND, kingsfireOf } from '../combat/Skills.js';
import { softShadow } from './atmosphere.js';
import { BladeFire } from './BladeFire.js';
import { BladeTrail } from './BladeTrail.js';
import { MarchCycle } from './MarchCycle.js';
import { SUNDER } from '../combat/Juggle.js';
import { GRAB } from '../combat/Grab.js';
import { dyeImage } from './dye.js';
import { DYED, pairArtOf } from '../data/throatArt.js';
import { RURIK_SHEET_GROW, RURIK_SIZE, RURIK_SIZE_SKIP } from '../data/spriteStrips.js';
import { PROP_LIGHT, propLight } from './propGround.js';

const ATTACKS = ['light1', 'light2', 'light3', 'launcher', 'heavy', 'airAttack', 'kick', 'thrust', 'spin', 'shoulder'];

// How hard each swing reads in the body (view only — gameplay timing is untouched):
//   k      overall amplitude of the anticipation / drive / settle
//   arc    smear arc length multiplier (weak swings sweep a shorter arc)
//   w      smear thickness multiplier
const SWING_FEEL = {
  light1: { k: 0.55, arc: 0.86, w: 0.85 },
  light2: { k: 0.62, arc: 0.88, w: 0.88 },
  light3: { k: 1.0, arc: 1, w: 1 },
  heavy: { k: 1.35, arc: 1, w: 1 },
  launcher: { k: 1.1, arc: 1, w: 1.05 }, // (the Rising Cleave: light2's upward return, harder)
  spin: { k: 1.1, arc: 1, w: 1.1 }, // (the Whirlwind Cleave: its arc is the full circle)
  airAttack: { k: 0.6, arc: 1, w: 1 },
};
const COMBO = ['light1', 'light2', 'light3', 'launcher', 'heavy'];
const easeInOut = (t) => t * t * (3 - 2 * t);

// Pick an item from a list by how far we are through a stretch of frames.
function spread(list, t) {
  return list[Math.min(list.length - 1, Math.max(0, Math.floor(t * list.length)))];
}
const easeOut = (t) => 1 - (1 - t) ** 3;
// px covered by one full charge-stalk cycle (two short, planted steps)
const CHARGE_STRIDE = 70;

// Finisher poses: [frame, pose] keys along each timeline (combat/Finisher.js). These
// borrow his existing strips; a finisher's own strip (anims.fin_<kind>, when drawn)
// takes over automatically.
const FIN_KEYS = {
  throat: [[0, 'combo1:0'], [5, 'combo1:1'], [20, 'combo1:2'], [28, 'combo1:3'], [54, 'combo1:4'], [70, 'combo1:0']],
  impale: [[0, 'charge:1'], [8, 'charge:3'], [19, 'thrust:2'], [21, 'thrust:3'], [94, 'kick:1'], [104, 'kick:2'], [109, 'kick:3'], [118, 'kick:4'], [128, 'kick:5']],
  // one flat cut through the waist, a beat to admire it, then the boot
  halve: [[0, 'combo2:0'], [5, 'combo2:1'], [14, 'combo2:2'], [17, 'combo2:3'], [26, 'combo2:4'], [36, 'combo1:0'], [44, 'kick:1'], [56, 'kick:2'], [61, 'kick:3'], [72, 'kick:4'], [84, 'kick:5']],
};
const keyAt = (keys, fr) => { let r = keys[0][1]; for (const [t, ref] of keys) if (fr >= t) r = ref; return r; };
// chain strokes: [blade back, the stroke, follow-through]
const CHAIN_POSES = {
  down: ['combo1:1', 'combo1:2', 'combo1:3'],
  up: ['combo2:1', 'combo2:2', 'combo2:3'],
  finish: ['combo3:2', 'combo3:3', 'combo3:4'],
};

export class SpriteFighterView {
  constructor(scene, fighter, spriteKey) {
    this.scene = scene;
    this.f = fighter;
    this.key = spriteKey;
    this.meta = scene.cache.json.get(`${spriteKey}-data`);
    const m = this.meta;
    const w = fighter.stats.body.w;

    this.shadow = softShadow(scene, fighter.x, fighter.z, w * 1.4, 14, 0.35).setDepth(DEPTH.shadows);
    this.sprite = scene.add.image(fighter.x, fighter.z, spriteKey, 'f0')
      .setOrigin(m.anchorX / m.frameWidth, m.anchorY / m.frameHeight);
    this.smear = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.ghost = scene.add.image(fighter.x, fighter.z, spriteKey, 'f0')
      .setOrigin(m.anchorX / m.frameWidth, m.anchorY / m.frameHeight).setVisible(false);
    // the man's rags over the painted throat hold, in his dye (data/throatArt.js DYED)
    this.dyeOver = scene.add.image(fighter.x, fighter.z, spriteKey, 'f0').setVisible(false);
    this.lastFrameRef = null;
    this.bladeTrail=new BladeTrail();
    // Oathkeeper burns: the molten knotwork, flames, embers (view/BladeFire.js)
    this.bladeFire = spriteKey === 'ulricOath' ? new BladeFire(scene) : null;
    // Rurik's swings: the painted smear (view/PaintedSmear.js); other heroes keep the drawn one
    this.painted = String(spriteKey).startsWith('ulric') ? new PaintedSmear(scene) : null;
    this.heading = new Heading();
    this.march = new MarchCycle();
    this.feel = new BodyFeel(fighter, { mass: fighter.stats.body.h / 108 }); // squash, stretch, state blends (view/animFeel.js)

    if (fighter.team === 'enemy') {
      this.hpBg = scene.add.rectangle(0, 0, 44, 5, 0x000000, 0.7).setOrigin(0, 0.5);
      this.hpFill = scene.add.rectangle(0, 0, 44, 5, 0xc0282d).setOrigin(0, 0.5);
    }
  }

  attackAnim(st) {
    const a = this.meta.anims;
    if (a[st]) return a[st];
    if (st === 'kick') return a.light1; // no kick strip yet
    if (st === 'launcher') return a.light2; // the Rising Cleave: the upward return stroke (until ulric_launcher.png)
    if (st === 'spin') return a.heavy;  // the Whirlwind Cleave: the cleave's poses, turned round (no strip yet)
    if (st === 'shoulder') return a.kick ?? a.light1; // (a hero with no shoulder poses)
    return null;
  }

  // THE RECKONING (stage/Sentence.js RECKON): Rurik hauling the beaten king out in front of the
  // people, painted as one picture with the king in it (data/reckonArt.js `reckon`: 0 the
  // grab, 1 the haul, 2-4 the drag's steps, 5 the fling), and his overhead judgment (`judge`:
  // 0 the lift, 1 held high, 2 coming down, 3 the blow landed, 4 leaning on the sword).
  // null: not his, or not painted (he plays his own moves).
  reckonFrame() {
    const f = this.f;
    const r = f.reckon;
    this.reckonPair = 0;
    if (!r?.pair) return null;
    const has = (n) => this.scene.textures.exists(`${this.key}-${n}`);
    const t = r.t ?? 0;
    if (has('reckon')) {
      let i = null;
      if (r.step === 'seize') i = t < RECKON.seize ? 0 : 1;
      else if (r.step === 'drag') {
        // the steps go with the ground he covers: A, passing, B, passing
        this.rkWalk = (this.rkWalk ?? 0) + Math.abs(f.vx) / 60;
        i = [2, 3, 4, 3][Math.floor(this.rkWalk / (RECKON.stride / 4)) % 4];
      } else if (r.step === 'fling' && t < Math.round(RECKON.fling * 0.45)) i = 5;
      if (i != null) { this.reckonPair = r.d || f.facing; return `reckon:${i}`; }
    }
    if (has('judge')) {
      if (r.step === 'raise') return `judge:${t < 24 ? 0 : 1}`;
      if (r.step === 'swing') return `judge:${(f.move && f.fsm.frame < f.move.startup * 0.6) ? 1 : 2}`;
      if (r.step === 'after') return `judge:${t < 36 ? 3 : 4}`;
    }
    return null;
  }

  frameFor() {
    const f = this.f;
    const a = this.meta.anims;
    const st = f.state;
    const fr = f.fsm.frame;
    const rk = this.reckonFrame();
    if (rk) return rk;
    const loop = (anim) => anim.frames[Math.floor((fr * anim.fps) / 60) % anim.frames.length];

    // Coming out of a back / front / three-quarter walk into a stance or a swing: turn
    // through the views in between over a few ticks (back → three-quarter → side) instead
    // of popping straight to the side view. Getting hit or thrown just snaps.
    if (st !== 'walk' && this.heading.dir !== 'side') {
      const tick = f.world?.frame ?? 0;
      if (this.turnFrom == null) this.turnFrom = tick;
      const dt = tick - this.turnFrom;
      const dir = this.heading.dir;
      const vert = dir === 'up' || dir === 'down';
      const soft = st === 'idle' || st === 'block' || st === 'parry' || st === 'charge' || ATTACKS.includes(st);
      if (soft && !['light1','light2','light3'].includes(st) && dt < (vert ? 6 : 3)) {
        const via = vert && dt < 3 ? dir : dir.startsWith('up') ? 'upDiag' : 'downDiag';
        const turn = headingAnim(a, via);
        if (turn !== a.walk) return turn.frames[3]; // (a planted, legs-passing pose)
      }
      this.heading.reset();
      this.turnFrom = null;
    } else if (st === 'walk') this.turnFrom = null;

    const atk = ATTACKS.includes(st) && f.move ? this.attackAnim(st) : null;
    if (atk) {
      const m = f.move;
      const ph = atk.phases;
      const phase = movePhase(m, fr);
      // chained out of another swing: the last follow-through IS the wind-up, so skip
      // the strip's ready stance instead of snapping back to it between hits
      const startup = !atk.directStartup && this.chained() && ph.startup.length > 1 ? ph.startup.slice(1) : ph.startup;
      // (wind-up and recovery eased: the coil and the follow-through hold, the in-betweens
      // fly; the strike itself is never moved off its active frames)
      if (phase === 'startup') return easedSpread(startup, (fr - 1) / m.startup);
      if (phase === 'active' || !ph.recovery) return spread(ph.active, (fr - m.startup - 1) / Math.max(1, m.active));
      return easedSpread(ph.recovery, (fr - m.startup - m.active - 1) / Math.max(1, m.recovery));
    }

    switch (st) {
      case 'execute': return this.finisherFrame(fr);
      case 'grab': return this.grabFrame(fr);
      case 'charge': {
        // both hands onto the hilt, draw back, then fully coiled and held
        const fs = a.charge?.frames;
        if (!fs) return a.idle.frames[0];
        // coiled and stalking forward/back: steps follow the distance actually covered,
        // so backing off plays the same planted steps in reverse
        const cw = a.chargeWalk?.frames;
        if (cw && (f.chargeT ?? 0) >= 14 && this.chargeMoving) {
          const n = cw.length;
          return cw[((Math.floor(this.chargeStep * n) % n) + n) % n];
        }
        return fs[Math.min(fs.length - 1, 1 + Math.floor((f.chargeT ?? 0) / 7))];
      }
      case 'walk': {
        // seen from the side, the back, the front or three-quarters, by where he's going
        // (view/Heading.js) — the step count carries over when the view changes
        const tick = f.world?.frame ?? 0;
        if (tick !== this.headTick) { this.headTick = tick; this.heading.update(f.vx, f.vz); }
        // sprinting (side on): the charge strip when drawn, else the walk played faster
        if (f.sprinting && this.heading.dir === 'side' && a.sprint) return loop(a.sprint);
        const w = headingAnim(a, this.heading.dir);
        if (!f.sprinting && w.march) return this.march.frame(w);
        return loop(f.sprinting ? { ...w, fps: w.fps * 1.5 } : w);
      }
      // (jump.land: his knees give for a moment as he springs, and again as he lands)
      case 'jump': return a.jump.land && fr < 3 ? a.jump.land[0] : f.vh > 0 ? a.jump.rise[0] : a.jump.fall[0];
      // LEAP SMASH (combat/Skills.js), on the cleave's poses: the blade comes up overhead in
      // the hang and is held there through the drop, chops down just before the floor,
      // stays buried in the crater, then is wrenched out
      case 'plunge': {
        const P = a.plunge; // (his own Leap Smash strip: up, the chop, buried / wrenched out / standing)
        if (P) {
          if (f.landedAt) {
            const t = fr - f.landedAt;
            return P.buried[t < PLUNGE_LAND - 9 ? 0 : t < PLUNGE_LAND - 4 ? 1 : 2];
          }
          const hang = f.stats.kit?.plunge?.hang ?? 0;
          if (fr <= hang) return P.up[fr < hang * 0.35 ? 0 : 1];
          return f.air < 46 ? P.down[0] : P.up[1];
        }
        const ph = a.heavy?.phases;
        if (!ph) return a.jump.fall[0];
        const up = ph.startup;
        const down = ph.active.at(-1);
        if (f.landedAt) return fr - f.landedAt < PLUNGE_LAND - 7 ? down : ph.recovery.at(-1);
        const hang = f.stats.kit?.plunge?.hang ?? 0;
        if (fr <= hang) return up[Math.min(up.length - 1, 1 + Math.floor((fr / Math.max(1, hang)) * (up.length - 1)))];
        return f.air < 46 ? down : up.at(-1);
      }
      // the SUNDER (X, X, Y, Y: combat/Juggle.js), on the cleave's poses, feet planted:
      // the blade hauled up overhead, brought over, down through him into the floor
      case 'sunder': {
        const ph = a.heavy?.phases;
        if (!ph) return a.jump.fall[0];
        const up = ph.startup;
        if (f.landedAt) return fr - f.landedAt < SUNDER.land - 6 ? ph.active.at(-1) : ph.recovery.at(-1);
        if (f.sunderCut) return fr - f.sunderCut < 1 ? up.at(-1) : ph.active.at(-1);
        return up[Math.min(up.length - 2, Math.floor((fr / SUNDER.windup) * (up.length - 1)))];
      }
      case 'block':
      case 'parry': return a.block.frames[0];
      case 'dodge': {
        const d = f.stats.dodge;
        const anim = (f.dodgeDir === 'up' && a.dodgeUp) || (f.dodgeDir === 'down' && a.dodgeDown) || a.dodge;
        return easedSpread(anim.frames, fr / (d.duration + d.recovery));
      }
      // KINGSFIRE / THE KING'S WRATH (combat/Skills.js), on his wrath strip (else the cleave's poses): Oathkeeper
      // lifted overhead while the fire gathers (the wrath holds it there through his roar),
      // driven point-first into the floor on the release and held there while the road
      // of fire runs, then wrenched free
      case 'kingsfire': {
        const ph = a.kingsfire?.phases ?? a.heavy?.phases; // (his own strip when it's in)
        const K = kingsfireOf(f);
        if (!ph || !K) return a.cast.frames[0];
        if (fr < K.startup - 3) return ph.startup[Math.min(ph.startup.length - 1, Math.floor((fr / Math.max(1, K.startup - 3)) * ph.startup.length))];
        if (fr < K.startup) return ph.active.at(a.kingsfire ? 0 : -1);
        if (fr < K.startup + K.recovery - 6) return ph.active.at(-1);
        return ph.recovery.at(-1);
      }
      case 'kingcast':
      case 'cast': {
        const sp = f.stats.spell;
        const fs = a.cast.frames; // 2 wind-up frames, then 2 impact frames
        if (fr < sp.startup) return spread(fs.slice(0, 2), fr / sp.startup);
        return spread(fs.slice(2), (fr - sp.startup) / Math.max(1, sp.recovery));
      }
      case 'hitstun':
      case 'stagger':
      case 'guardBreak': return a.hitstun.frames[fr < 6 ? 0 : 1];
      case 'knockdown': return f.lyingSince === null ? a.knockdown.air[0] : a.knockdown.lying[0];
      case 'getup': return easedSpread(a.getup.frames, fr / f.stats.getupFrames);
      case 'dead': return a.knockdown.lying[0];
      default:
        if (a.jump?.land && fr < 7 && ['jump', 'airAttack'].includes(f.fsm.prevName)) return a.jump.land[0];
        return loop(a.idle);
    }
  }

  // This swing was chained straight out of another (combo / light into heavy).
  chained() {
    const f = this.f;
    return COMBO.includes(f.state) && COMBO.includes(f.fsm.prevName) && f.fsm.prevName !== f.state;
  }

  // Body mechanics laid over a swing's frames: anticipation (coil back) through the
  // wind-up, a forward drive and stretch on the strike, then a damped settle through the
  // recovery instead of a dead stop. Scaled by how hard the swing is (SWING_FEEL), with a
  // little variation per swing so repeats don't look identical. Returns offsets.
  swingMotion(st, fr) {
    const feel = SWING_FEEL[st];
    const m = this.f.move;
    if (!feel || !m) return null;
    const seed = this.f.fsm.enterCount;
    const vary = 0.86 + ((seed * 37) % 11) / 11 * 0.28;
    const k = feel.k * vary * (['light1','light2','light3'].includes(st)?1.45:1);
    // momentum carries a chained swing: less wind-up (but a heavy always coils in full —
    // its big wind-up is the telegraph)
    const coil = this.chained() && st !== 'heavy' ? 0.45 : 1;
    const out = { lean: 0, push: 0, sx: 1, sy: 1, bob: 0 };
    if (fr <= m.startup) {
      const a = easeInOut(fr / m.startup) * coil;
      out.lean = -4.5 * k * a;
      out.push = -3 * k * a;
      out.sx = 1 - 0.025 * k * a;
      out.sy = 1 + 0.02 * k * a;
      out.bob = 1.2 * k * a;            // sinks into the legs
    } else if (fr <= m.startup + m.active) {
      const t = (fr - m.startup) / Math.max(1, m.active);
      out.lean = 5.5 * k * (1 - 0.25 * t);
      out.push = 5 * k;
      out.sx = 1 + 0.06 * k * (1 - t * 0.5);
      out.sy = 1 - 0.035 * k * (1 - t * 0.5);
    } else {
      const t = Math.min(1, (fr - m.startup - m.active) / Math.max(1, m.recovery));
      const damp = Math.exp(-3.6 * t);
      out.lean = 5.5 * k * 0.75 * damp * Math.cos(t * 7);    // settles with a small rebound
      out.push = 5 * k * (1 - easeOut(t));
      out.sx = 1 + 0.03 * k * damp;
      out.sy = 1 - 0.02 * k * damp;
      out.bob = -0.8 * k * Math.sin(t * Math.PI) * damp;   // weight comes back up
    }
    // The artwork supplies torso rotation. Large whole-body tilts make a vertical
    // blade diagonal and forward offsets make a broad cross look like a poke.
    if(['light1','light2','light3'].includes(st)) {
      out.lean*=st==='light3'?.18:.5;
      out.push*=.65;
    }
    // Rurik's painted poses carry the swing's weight themselves: squashing and stretching
    // them read as him ballooning in and out of every swing (Nick 2026-12-20), so his body
    // keeps one size; only the lean, push and sink remain.
    if (this.key === 'ulric' || this.key === 'ulricOath') { out.sx = 1; out.sy = 1; }
    return out;
  }

  // The smear for this swing: weak swings sweep a shorter, thinner arc, and every swing
  // is angled a touch differently so a string of taps doesn't look copy-pasted.
  swingSmear(st) {
    const m = this.f.move;
    const feel = SWING_FEEL[st];
    if (!m?.smear || !feel) return m;
    const seed = this.f.fsm.enterCount;
    if (this.smearSeed === seed && this.smearMove?.base === m) return this.smearMove;
    const [a0, a1] = m.smear.arc;
    const tilt = (((seed * 53) % 13) / 13 - 0.5) * 12;       // ±6°
    const len = (a1 - a0) * feel.arc * (0.94 + ((seed * 29) % 7) / 7 * 0.1);
    const mid = (a0 + a1) / 2 + tilt;
    this.smearSeed = seed;
    this.smearMove = { ...m, base: m, smear: { ...m.smear, arc: [mid - len / 2, mid + len / 2], w: m.smear.w * feel.w, r: m.smear.r * (0.97 + ((seed * 17) % 5) / 5 * 0.06) } };
    return this.smearMove;
  }

  // ---- the painted smear (view/PaintedSmear.js) ----
  smearTex(f) {
    return f.stats?.blade || this.key === 'ulricOath' ? SMEAR_TEX.gold : SMEAR_TEX.steel;
  }

  // a swing about a pivot (the move's smear block): the painted band along the arc. The
  // band is about twice the old drawn smear's depth: it is a broadsword's whole cut.
  paintArc(f, move, frame) {
    if (!this.painted?.ok) return false;
    const st = smearState(f, move, frame);
    if (!st) return true;
    const { sm } = st;
    if (Math.abs(st.head - st.tail) < 2) return true;
    const T = sm.w * 2.1 * (sm.heavy ? 1.15 : 1);
    this.painted.draw(this.smearTex(f), arcPath({ px: st.px, py: st.py, r: sm.r, tail: st.tail, head: st.head, facing: f.facing, T }),
      { alpha: (1 - st.fade) ** 0.8, depth: f.z + 0.5, shadeA: sm.heavy ? 0.5 : 0.4 });
    return true;
  }

  // the painted combo poses: the band follows the blade itself, pose to pose, and hangs on a
  // beat after the cut (the tail chasing the head) so the weight of it stays on screen
  paintBlade(sprite, blade, f, fr, m = f.move, token) {
    if (!this.painted?.ok) return false;
    const bt = this.bladeTrail;
    if (!bt.record(sprite, blade, f, fr, m, token)) return true;
    const path = bt.path;
    const end = m.startup + m.active, FADE = 9;
    if (fr <= m.startup || fr > end + FADE || path.length < 2) return true;
    let fade = fr <= end ? 0 : (fr - end) / FADE;
    // the sword has moved on into its recovery pose: the band goes with it at once (a band
    // left hanging where the blade was reads as a second, loose sword: Nick, 8 Dec)
    if (bt.leftAt != null) return true;
    const from = Math.min(0.92, fade ** 0.7);
    this.painted.draw(this.smearTex(f), bladePath(path, { from, thick: 0.95, flat: FLAT_CUTS[this.key]?.[f.state] ?? 0 }),
      { alpha: 1 - fade ** 1.6, depth: f.z + 0.5, shadeA: 0.45 });
    return true;
  }

  // how much bigger the pose on screen is drawn (Rurik only: data/spriteStrips.js)
  sheetGrow() {
    if (this.key !== 'ulric' && this.key !== 'ulricOath') return 1;
    const ref = this.lastFrameRef;
    const strip = typeof ref === 'string' ? ref.split(':')[0] : 'base';
    return (RURIK_SHEET_GROW[strip] ?? 1) * (RURIK_SIZE_SKIP(strip) ? 1 : RURIK_SIZE);
  }

  // the blade landmarks of the pose on screen (data/heroHdAssets.js swords)
  bladeNow() {
    const [strip, index] = String(this.lastFrameRef).split(':');
    return this.meta.stripSwords?.[strip]?.[Number(index)] ?? null;
  }

  finisherFrame(fr) {
    const a = this.meta.anims;
    const ex = this.f.exec;
    if (!ex) return a.idle.frames[0];
    if (ex.kind === 'chain') {
      // each cut: blade drawn back on the way in → the stroke, on screen from just before
      // contact right through the hit-stop → its follow-through, which he carries into
      // the next man. A different stroke each time (CHAIN.styles).
      const { starts, cuts, styles, total } = ex.times;
      const i = ex.chainIndex ?? 0;
      const last = i === cuts.length - 1;
      const [wind, swing, follow] = CHAIN_POSES[styles[i]];
      const c = cuts[i];
      if (fr < c - 1) {
        const leg = c - starts[i];
        if (i > 0 && fr < starts[i] + leg * 0.4) return CHAIN_POSES[styles[i - 1]][2]; // still in the last follow-through
        return wind;
      }
      if (fr < c + CHAIN.split) return swing;
      if (!last) return follow;
      return fr > total - 15 ? 'combo1:0' : follow; // settles into a low ready guard
    }
    const kind = ex.kind === 'pending' ? 'throat' : ex.kind;
    this.pairActive = false;
    if (ex.kind === 'throat') {
      // the hold painted as one picture with the man in it (data/throatArt.js PAIR_DRAWN)
      const art = pairArtOf(this.scene, ex.targets[0]);
      if (art && fr >= THROAT.pairFrom && fr < THROAT.pairUntil && this.scene.textures.exists(`${this.key}-pair_${art}`)) {
        this.pairActive = true;
        return `pair_${art}:${fr < THROAT.set ? 0 : fr < THROAT.slit ? 1 : fr < THROAT.shove ? 2 : 3}`;
      }
    }
    const own = a[`fin_${kind}Cut`] ?? a[`fin_${kind}`]; // (a newer painted one first: the throat's finCut)
    return keyAt(own?.keys ?? FIN_KEYS[kind], fr);
  }

  // GRAB AND THROW (combat/Grab.js): his own painted strip (anims.grab: 0 ready, 1 the
  // lunge, 2 hauling him in, 3 the heave, 4 the yoke, 5 the yoke mid-stride, 6 leaning back,
  // 7 the throw) when it's in; until then the nearest poses he has.
  grabFrame(fr) {
    const f = this.f;
    const g = f.grab ?? {};
    const own = this.meta.anims.grab;
    const has = (ref) => this.scene.textures.exists(`${this.key}-${ref.split(':')[0]}`);
    const pick = (...refs) => refs.find(has) ?? 'combo1:0';
    const P = own ? own.poses : [
      pick('combo1:0'), pick('shoulder:4', 'kick:1'), pick('charge:1'), pick('finImpale:8', 'charge:3'),
      pick('finImpale:3', 'charge:3'), pick('finImpale:3', 'charge:3'), pick('cast:1', 'finImpale:3'), pick('cast:3', 'combo3:3'),
    ];
    const Q = g.mode === 'neck' ? this.meta.anims.neck?.poses ?? P : P;
    if (g.released != null) return fr - g.released < GRAB.recover * 0.7 ? Q[7] : Q[0];
    if (g.throwAt != null) return Q[6];
    if (g.caughtAt == null) return fr < GRAB.catch - 2 ? Q[0] : Q[1];
    const since = fr - g.caughtAt;
    // the bouncer's grip: the clamp, then the frog-march (own strip anims.neck: 0 ready,
    // 1 the clamp, 2-5 the steps, 6 wound up, 7 the shove)
    if (g.mode === 'neck') {
      const N = this.meta.anims.neck?.poses;
      if (!N) return since < GRAB.neck.clamp || !f.carrying ? P[1] : Math.floor((f.world?.frame ?? 0) / 12) % 2 ? P[5] : P[1];
      if (since < GRAB.neck.clamp || !f.carrying) return N[1];
      return N[2 + Math.floor((f.world?.frame ?? 0) / 9) % 4];
    }
    if (since < GRAB.lift * 0.3) return P[2];
    if (since < GRAB.lift * 0.75) return P[3];
    // yoked: a heavy step when he walks with him
    if (f.carrying) return Math.floor((f.world?.frame ?? 0) / 14) % 2 ? P[5] : P[4];
    return P[4];
  }

  setFrameRef(ref) {
    if (ref === this.lastFrameRef) return;
    this.lastFrameRef = ref;
    if (typeof ref === 'string') {
      const [strip, i] = ref.split(':');
      this.sprite.setTexture(`${this.key}-${strip}`, `f${i}`);
      this.sprite.setOrigin(this.meta.stripOrigin?.[strip] ?? .5,this.meta.stripOriginY?.[strip] ?? this.meta.anchorY/this.meta.frameHeight);
    } else {
      this.sprite.setTexture(this.key, `f${ref}`);
      this.sprite.setOrigin(this.meta.anchorX / this.meta.frameWidth,this.meta.anchorY/this.meta.frameHeight);
    }
  }

  // A dyed man held in the painted throat hold: his rags (the strip's second row) drawn
  // over the picture through the dye shader, so his colour holds from walk to hold to knees.
  syncDyeOver(alpha) {
    const o = this.dyeOver;
    const ex = this.f.exec;
    const man = ex?.kind === 'throat' ? ex.targets[0] : null;
    const [strip, i] = String(this.lastFrameRef).split(':');
    const art = strip.startsWith('pair_') ? strip.slice(5) : null;
    const key = `${this.key}-${strip}`;
    if (!this.pairActive || !man?.dye || !DYED.includes(art) || !this.scene.textures.get(key).has(`f${+i + 4}`)) { o.setVisible(false); return; }
    const s = this.sprite;
    if (o.dye !== man.dye) dyeImage(this.scene, o, man.dye);
    o.setTexture(key, `f${+i + 4}`).setOrigin(s.originX, s.originY).setPosition(s.x, s.y)
      .setScale(s.scaleX, s.scaleY).setAngle(s.angle).setFlipX(s.flipX).setDepth(s.depth + 0.001).setAlpha(alpha).setVisible(true);
  }

  update() {
    const f = this.f;
    const st = f.state;
    const fr = f.fsm.frame;
    const scale = this.meta.scale * depthScale(f.z) * HERO_VISUAL_SCALE;
    const s = this.sprite;

    // charge stalk: distance moved along his facing (backwards is negative), in strides
    if (st === 'charge') {
      const speed = Math.hypot(f.vx, f.vz);
      const dir = Math.abs(f.vx) > 4 ? Math.sign(f.vx * f.facing) : 1; // pure depth moves step forward
      this.chargeMoving = speed > 8;
      if (this.chargeMoving) this.chargeStep = (this.chargeStep ?? 0) + (dir * speed) / 60 / CHARGE_STRIDE;
    } else {
      this.chargeStep = 0;
      this.chargeMoving = false;
    }

    this.march.update(f);
    const ref = this.frameFor();
    this.poseChanged = ref !== this.lastFrameRef;
    this.setFrameRef(ref);

    // Heavy, planted walk: dips on each footfall, slight shoulder roll.
    let bob = 0;
    let lean = 0;
    if (st === 'walk' && f.sprinting) lean = this.meta.anims.sprint ? 0 : 6; // (no charge art yet: lean into it)
    else if (st === 'walk' && this.meta.anims.walk?.heavyBob && !this.meta.anims.walk?.march) {
      const n = this.meta.anims.walk.frames.length;
      const fps = this.meta.anims.walk.fps;
      const cyc = ((fr * fps) / 60) % n / n; // 0..1 through the cycle, two steps per cycle
      bob = Math.abs(Math.sin(cyc * Math.PI * 2)) * -2.5 + 1.5;
      lean = Math.sin(cyc * Math.PI * 2) * 1.2;
    } else if (st === 'walk' && this.meta.anims.walk?.march && this.meta.anims.walk?.sink && this.heading.dir === 'side') {
      // the painted strut: his weight sinks a touch as each foot lands and comes back up as
      // the other leg passes, eased every frame so the steps flow between the painted poses
      const p = this.march.phase;
      bob = this.meta.anims.walk.sink * (0.5 + 0.5 * Math.cos((p - 0.07) * Math.PI * 4));
    }

    // Guard swap: whip round to the other side — squash through edge-on, small hop, glint.
    let sx = scale * f.facing;
    let sy = scale;
    if (this.reckonPair) sx = Math.abs(sx) * this.reckonPair; // (the painted pair keeps its own sides)
    if ((st === 'block' || st === 'parry') && f.guardSwap > 0) {
      const t = easeOut(1 - f.guardSwap / 9);
      sx = scale * f.facing * (-1 + 2 * t);
      if (Math.abs(sx) < 0.18 * scale) sx = 0.18 * scale * Math.sign(sx || f.facing);
      sy = scale * (1 + 0.06 * Math.sin(t * Math.PI));
      bob -= Math.sin(t * Math.PI) * 5;
    }

    // WHIRLWIND CLEAVE (combat/Skills.js): wound up like the cleave, then one full turn of
    // the body through the active frames (edge-on, like the guard swap), sinking into it
    if (st === 'spin' && f.move) {
      const m = f.move;
      const t = Math.max(0, Math.min(1, (fr - m.startup) / m.active));
      if (t > 0 && t < 1) {
        const e = t * t * (3 - 2 * t);
        const c = Math.cos(e * Math.PI * 2);
        sx = scale * f.facing * (Math.abs(c) < 0.15 ? 0.15 * Math.sign(c || 1) : c);
        bob += Math.sin(t * Math.PI) * 3;
      }
    }

    // Chain execution: a full 360 spin out of each cut into the next man (edge-on flip,
    // like the guard swap), rising a touch through it
    const ex = st === 'execute' ? f.exec : null;
    if (ex?.kind === 'chain') {
      // ONE spin, between the first man and the second: the first stroke's rotation
      // carried all the way round (fast through the middle, planted at both ends) while
      // he covers the ground between them — he comes out of it already on the next man
      const w = ex.times.spin;
      if (w && fr >= w[0] && fr <= w[1]) {
        const t = (fr - w[0]) / (w[1] - w[0]);
        const e = t * t * (3 - 2 * t);
        const c = Math.cos(e * Math.PI * 2);
        sx = scale * f.facing * (Math.abs(c) < 0.15 ? 0.15 * Math.sign(c || 1) : c);
        bob += Math.sin(t * Math.PI) * 2.5; // sinks into the pivot: no hop
        lean += Math.sin(t * Math.PI) * 3;
      }
    }

    // Kick oomph: coil back (squash, lean away) on the chamber, then snap into a
    // stretched, forward-driving thrust on the active frames.
    let push = 0;
    if (st === 'kick' && f.move) {
      const m = f.move;
      if (fr <= m.startup) {
        const t = fr / m.startup;
        lean = -7 * Math.sin(t * Math.PI * 0.5);
        sx *= 1 - 0.05 * t; sy *= 1 + 0.03 * t;
        push = -5 * t;
      } else if (fr <= m.startup + m.active + 3) {
        const t = (fr - m.startup) / (m.active + 3);
        lean = 5 * (1 - t);
        sx *= 1 + 0.1 * (1 - t); sy *= 1 - 0.04 * (1 - t);
        push = 8 * (1 - t);
        if (fr === m.startup + 1 && fr !== this.kickDust) {
          this.kickDust = fr;
          this.scene.gore?.spark(f.x - f.facing * 26, f.z, 2, 0x9a8a70, 12); // heel drives off the floor
        }
      }
    }

    // SHOULDER SMASH (sprint + J): the shoulder drops and he sinks into it on the plant,
    // runs bent double behind it, jars on every man he hits, then skids up out of it
    if (st === 'shoulder' && f.move) {
      const m = f.move;
      const lean0 = lean; // (his own painted strip already leans into it: a little less on top)
      const end = m.startup + m.active;
      if (fr <= m.startup) {
        const t = easeInOut(fr / m.startup);
        lean += 5 * t; bob += 4 * t; push += 4 * t;
        sx *= 1 + 0.05 * t; sy *= 1 - 0.04 * t;
      } else if (fr <= end) {
        const stride = Math.abs(Math.sin(((fr - m.startup) / 4) * Math.PI));
        lean += 5; bob += 4 - stride * 2.5; push += 4;
        sx *= 1.05; sy *= 0.96;
        if (f.hitstop > 0) { sx *= 0.9; sy *= 1.07; push -= 4; lean -= 2; } // jarred on the impact
        if (fr % 3 === 0 && fr !== this.runDust) { // his boots tearing up the floor
          this.runDust = fr;
          this.scene.gore?.spark(f.x - f.facing * 20, f.z, 2, 0x8a7a60, 5);
        }
      } else {
        const t = Math.min(1, (fr - end) / m.recovery);
        lean += 5 * (1 - easeOut(t)) - 7 * Math.sin(t * Math.PI); // dug in heels, rocks back, rights himself
        bob += 4 * (1 - t);
        if (fr - end < 9 && fr % 2 === 0 && fr !== this.runDust) { // the skid
          this.runDust = fr;
          this.scene.gore?.spark(f.x + f.facing * 14, f.z, 2, 0x9a8a70, 7);
        }
      }
      if (this.meta.anims.shoulder) lean = lean0 + (lean - lean0) * 0.4;
    }

    // Kingsfire: he sinks behind the blade as it goes into the floor; the wrath shakes
    // him through the roar
    if (st === 'kingsfire') {
      const K = kingsfireOf(f);
      if (K) {
        if (fr < K.startup) {
          const t = fr / K.startup;
          lean -= 7 * t;
          if (f.wrathOn) { push += (Math.random() - 0.5) * 2.4 * t; sy *= 1 + 0.04 * t; }
        } else {
          const t = Math.max(0, 1 - (fr - K.startup) / 8);
          sx *= 1 + 0.14 * t; sy *= 1 - 0.14 * t;
          bob += 4 * Math.min(1, (fr - K.startup) / 3);
        }
      }
    }

    // Leap Smash: coils back and up in the hang, stretches long down the drop, then the
    // whole body slams down behind the blade, sinks into the crater and heaves it free
    const plunging = st === 'plunge';
    if (plunging) {
      const hang = f.stats.kit?.plunge?.hang ?? 0;
      if (f.landedAt) {
        const t = fr - f.landedAt;
        const hit = Math.max(0, 1 - t / 8);
        sx *= 1 + 0.16 * hit; sy *= 1 - 0.16 * hit;
        bob += 5 * Math.min(1, t / 3) * (t < PLUNGE_LAND - 7 ? 1 : Math.max(0, 1 - (t - PLUNGE_LAND + 7) / 7));
        push += 3 * hit;
        if (t >= PLUNGE_LAND - 9 && t < PLUNGE_LAND - 7) { lean -= 6; push += (Math.random() - 0.5) * 2; } // the heave
        else if (t >= PLUNGE_LAND - 7) lean -= 6 * Math.max(0, 1 - (t - PLUNGE_LAND + 7) / 7);
        else push += (t > 6 ? (Math.random() - 0.5) * 0.8 : 0); // braced on the buried blade
      } else if (fr <= hang) {
        const t = fr / Math.max(1, hang);
        lean -= 8 * Math.sin(t * Math.PI * 0.5);
        sx *= 1 - 0.05 * t; sy *= 1 + 0.05 * t;
      } else {
        lean += 4;
        sx *= 0.9; sy *= 1.14;
      }
    }

    // the Sunder: coiled back under the raised blade, driven forward down the cut, the
    // weight dropping in behind it as it bites into the floor (feet never leave it)
    const sundering = st === 'sunder';
    if (sundering) {
      if (f.landedAt) {
        const hit = Math.max(0, 1 - (fr - f.landedAt) / 8);
        sx *= 1 + 0.1 * hit; sy *= 1 - 0.1 * hit;
        bob += 3 * hit;
        push += 3 * hit;
      } else if (f.sunderCut) {
        lean += 5;
        push += 2;
      } else lean -= 6 * Math.min(1, fr / SUNDER.windup);
    }

    // swings: anticipation -> drive -> settle (see swingMotion)
    const sw = ATTACKS.includes(st) ? this.swingMotion(st, fr) : null;
    if (sw) { lean += sw.lean; push += sw.push; sx *= sw.sx; sy *= sw.sy; bob += sw.bob; }

    // idle breathing: slow eased rise and fall from the feet up, weight shifting a touch
    // Rurik's older sheets are drawn a touch small next to his painted swings: grown from
    // the feet, by sheet (RURIK_SHEET_GROW; eased over a few frames, so changing sheet
    // doesn't pop)
    const growTo = this.sheetGrow();
    this.grow = (this.grow ?? growTo) + (growTo - (this.grow ?? growTo)) * 0.3;
    sx *= this.grow; sy *= this.grow;
    if (st === 'idle' && this.meta.anims.idle?.breathe) {
      const t = f.world?.frame ?? 0;
      const b = Math.sin(t * 0.05);
      const eased = b * Math.abs(b) ** 0.3;
      sy *= 1 + eased * 0.014;
      sx *= 1 - eased * 0.006;
      bob += -eased * 0.6;
      lean += Math.sin(t * 0.025) * 0.35;
    }

    // fully charged: a barely-held tremble of stored force
    if (st === 'charge' && f.chargeFull) { push += (Math.random() - 0.5) * 1.2; bob += (Math.random() - 0.5) * 0.6; }
    // stalking while coiled: a low dip on each planted foot, blade kept level
    if (st === 'charge' && this.chargeMoving) {
      const ph = this.chargeStep * Math.PI * 2;
      bob += Math.abs(Math.sin(ph)) * -1.8 + 1;
      lean += Math.sin(ph) * 0.6;
    }

    // impale: his whole body drives in behind the thrust; then the dead weight comes onto
    // the blade — knees bend, he leans into the load — and he strains it upward
    if (ex?.kind === 'impale') {
      if (fr >= IMPALE.stab - 2 && fr <= IMPALE.stab + 2) push += 5;
      if (fr > IMPALE.stab + 2 && fr < IMPALE.raised) {
        const s = Math.sin(Math.min(1, (fr - IMPALE.stab) / (IMPALE.raised - IMPALE.stab)) * Math.PI);
        bob += s * 3.5;
        lean += s * 2.5;
        if (fr >= IMPALE.liftFrom) push += (Math.random() - 0.5) * 0.9; // the strain
      }
    }

    // the throat (THROAT): rocked back hauling him in, the whole body thrown into the
    // cut, a step into the shove
    if (ex?.kind === 'throat' && !this.pairActive) {
      const ease = (a, b) => Math.max(0, Math.min(1, (fr - a) / (b - a)));
      const pulse = (a, b) => Math.sin(ease(a, b) * Math.PI);
      lean -= pulse(THROAT.seize, THROAT.seize + 10) * 3;
      push += pulse(THROAT.slit - 2, THROAT.slit + 8) * 5;
      lean += pulse(THROAT.slit - 2, THROAT.slit + 8) * 3;
      push += pulse(THROAT.shove, THROAT.shove + 12) * 7;
      lean += pulse(THROAT.shove, THROAT.shove + 12) * 2;
    }

    // holding a man from behind (throat): Ulric is drawn over him — his fist in the man's
    // hair and his blade arm come round in front of the man's neck (drawn the other way
    // round they were two cut-outs, the man pasted over Ulric's chest)
    const behind = ex && (ex.kind === 'throat' || ex.kind === 'pending') ? 0.3 : 0;
    // eased across state changes; squashed on landings and hits, stretched on take-off
    ({ lean, push, bob } = this.feel.blend({ lean, push, bob }, st));
    const shape = this.feel.step();
    sx *= shape.sx; sy *= shape.sy;
    // the guard's body language: brace, strain, parry rim, broken reel, riposte aura
    // (view/GuardPose.js; laid on after the easing so a blow on the guard lands crisp)
    const gp = guardPose(this.scene.guardFX, f, this.scene.time.now);
    lean += gp.lean; push += gp.push; bob += gp.bob; sx *= gp.sx; sy *= gp.sy;
    s.setPosition(f.x + push * f.facing, f.z - f.h + bob).setDepth(f.z + behind);
    const visualRes=this.meta.visualRes??1;
    s.setScale(sx/visualRes,sy/visualRes);
    s.angle = lean * f.facing;
    hangSprite(this, s, f); // (snared: upside down by the ankle)

    // afterimage: when a swing changes pose through the strike, the last pose lingers a
    // few frames behind him (fills the gap between hand-drawn poses, sells the speed). Not on
    // Rurik's painted swings: the smear on the blade fills that gap, and a second faded sword
    // beside it read as a smear cut loose from his blade (Nick, 7 Dec).
    const g = this.ghost;
    const dropping = (plunging && !f.landedAt && fr > (f.stats.kit?.plunge?.hang ?? 0));
    if (dropping && this.prevPose) {
      // Leap Smash: a trail of himself left up the drop
      const p = this.prevPose;
      if (!g.visible || g.alpha < 0.2) {
        g.setTexture(p.key, p.frame).setOrigin(p.ox,p.oy).setPosition(p.x, p.y - 26).setScale(p.sx, p.sy * 1.1).setAngle(p.angle)
          .setDepth(f.z - 0.05).setAlpha(0.45).setVisible(true).setTint(0xb8d0ff);
      } else g.setAlpha(g.alpha - 0.05);
    } else if (this.poseChanged && sw && f.move && !this.painted?.ok && fr >= f.move.startup - 1 && fr <= f.move.startup + f.move.active + 2 && this.prevPose) {
      const p = this.prevPose;
      g.setTexture(p.key, p.frame).setOrigin(p.ox,p.oy).setPosition(p.x, p.y).setScale(p.sx, p.sy).setAngle(p.angle)
        .setDepth(f.z - 0.05).setAlpha(0.38).setVisible(true).setTint(0xffc8a0);
    } else if (g.visible) {
      g.setAlpha(g.alpha - 0.07);
      if (g.alpha <= 0.02) g.setVisible(false);
    }
    this.prevPose = { key: s.texture.key, frame: s.frame.name, x: s.x, y: s.y, sx:s.scaleX, sy:s.scaleY, ox:s.originX,oy:s.originY,angle: s.angle };

    // Tints (the light of a hit: view/HitFlash.js): heavy wind-up telegraph, stagger wobble, parry glint.
    s.clearTint();
    if (gp.tint) s.setTint(gp.tint);
    else if (f.parryActive && !s.preFX) s.setTint(0xcfe6ff); // (no rim light on the canvas renderer)
    else if (st === 'heavy' && f.move && fr <= f.move.startup && Math.floor(fr / 3) % 2 === 0) s.setTint(0xffb070);
    else if ((st === 'stagger' || st === 'guardBreak') && Math.floor(fr / 4) % 2 === 0) s.setTint(0xffe080);
    else if (f.guardSwap > 0) s.setTint(0xe8f0ff);
    else if (f.tint) s.setTint(f.tint); // co-op: the second player's copy of the same hero
    else if (f.team === 'player') { const L = this.heroLight(f); if (L != null) s.setTint(L); }

    let alpha = 1;
    if (st === 'dodge' && f.invincible) alpha = 0.75;
    if (st === 'getup') alpha = fr % 4 < 2 ? 0.6 : 1;
    if (st === 'dead') alpha = Math.max(0, 1 - Math.max(0, fr - 90) / 60);
    s.setAlpha(alpha);
    rimGlow(s, st === 'dead' ? null : gp.glow);
    this.syncDyeOver(alpha);
    this.bladeFire?.update(this, s, f, alpha);

    // Sword smear
    this.smear.clear().setDepth(f.z + 0.5);
    if (dropping) {
      // Leap Smash: wind streaks off him as he drops
      const top = f.z - f.h - f.stats.body.h;
      for (let i = 0; i < 6; i++) {
        const x = f.x + (i - 2.5) * 11 + Math.sin(fr * 1.7 + i * 2.1) * 3;
        const len = 40 + ((i * 37 + fr * 13) % 50);
        this.smear.lineStyle(i % 2 ? 2 : 3, 0xe8f0ff, 0.35 + (i % 3) * 0.12).lineBetween(x, top - 6 - len, x, top + 20);
      }
    }
    this.painted?.hide();
    if (sundering && f.sunderCut && f.move?.smear) {
      // the cut: one huge downward arc of Oathkeeper, from the cut to a beat after the floor
      const sm = { ...f.move, startup: 1, active: 5, recovery: 12 };
      const t = fr - f.sunderCut + 1;
      const blade = this.bladeNow();
      // the painted band rides the blade itself, from the overhead pose down into the floor
      const onBlade = blade && this.painted?.ok && this.paintBlade(s, blade, f, t + 1, { startup: 1, active: 2 }, `sunder:${f.fsm.enterCount}:${f.sunderCut}:${f.facing}`);
      if (!onBlade && !this.paintArc(f, sm, t)) drawSmear(this.smear, f, sm, t);
      if (fr !== this.sparkFrame || st !== this.sparkState) {
        this.sparkFrame = fr;
        this.sparkState = st;
        if (f.hitstop === 0) smearSparks(this.scene.gore, f, sm, t);
      }
    }
    if (ATTACKS.includes(st) && f.move) {
      const sm = this.swingSmear(st);
      // every sword swing whose pose has blade landmarks: the smear rides the blade itself
      const blade=this.bladeNow();
      const tracked=!!blade&&(['light1','light2','light3'].includes(st)||(!!this.painted?.ok&&['heavy','launcher','airAttack'].includes(st)));
      if(tracked){if(!this.paintBlade(s,blade,f,fr))this.bladeTrail.draw(this.smear,s,blade,f,fr);}
      else if(!this.paintArc(f, sm, fr))drawSmear(this.smear, f, sm, fr);
      // sparks once per game frame (the view can redraw several times per frame)
      if (fr !== this.sparkFrame || st !== this.sparkState) {
        this.sparkFrame = fr;
        this.sparkState = st;
        if (f.hitstop === 0&&!tracked) smearSparks(this.scene.gore, f, sm, fr);
      }
    }

    const shadowScale = 1 - Math.min(f.h / 300, 0.5);
    this.shadow.setPosition(f.x, f.z).setScale(shadowScale).setAlpha(0.35 * alpha);

    if (this.hpFill) {
      const show = f.health < f.stats.maxHealth && f.alive;
      const x = f.x - 22;
      const y = f.z - f.h - f.stats.body.h - 14;
      this.hpBg.setVisible(show).setPosition(x, y).setDepth(f.z + 0.1);
      this.hpFill.setVisible(show).setPosition(x, y).setDepth(f.z + 0.2);
      this.hpFill.scaleX = Math.max(0, f.health / f.stats.maxHealth);
    }
  }

  destroy() {
    this.sprite.destroy();
    this.dyeOver.destroy();
    this.ghost.destroy();
    this.smear.destroy();
    this.painted?.destroy();
    this.bladeFire?.destroy();
    this.shadow.destroy();
    this.hpBg?.destroy();
    this.hpFill?.destroy();
  }
}

// The level's light on a hero (Nick's inconsistency sweep, 2026-12-18: the props took each
// room's light but Rurik, Vexa and Oryn stayed warm daylight-bright in the blue wood and the
// violet Keep, "pasted on"). The props' light for his section, more than half way back to
// plain so he still reads clearly; a fire-lit room of a cold level warms him with it.
const HERO_LIGHT_PLAIN = 0.5;
const mixHex = (a, b, t) => [16, 8, 0].reduce((c, sh) => c | (Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t) << sh), 0);
SpriteFighterView.prototype.heroLight = function heroLight(f) {
  const d = this.scene.stage?.data;
  if (!d?.id) return null;
  const sec = d.sections?.find((q) => f.x >= q.x0 && f.x < q.x1) ?? null;
  if (this.lightSec === sec && this.lightTint !== undefined) return this.lightTint;
  this.lightSec = sec;
  if (!PROP_LIGHT[d.id] && !sec?.propLight && sec?.light == null) return (this.lightTint = null); // (the arena: plain)
  return (this.lightTint = mixHex(propLight(d.id, sec?.light, sec?.propLight).top, 0xffffff, HERO_LIGHT_PLAIN));
};
