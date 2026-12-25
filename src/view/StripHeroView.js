import {ORYN_HAMMER_TIPS} from '../data/orynHammerTips.js';
import { walkStride, posesFor } from './FootContact.js';
import {HERO_VISUAL_SCALE} from './depths.js';
// StripHeroView.js — Draws a hero from painted strips alone (the Mage and the Rogue:
// data/heroStrips.js). Same two methods as every other view: update() and destroy().
//
// Attacks are tied to the move's frame data (what you see is what hits); everything
// else is picked from the fighter's state and how far through it he is. The spells,
// sparks and afterimages are not drawn here (effects/MageFX.js, effects/RogueFX.js).

import { guardPose, rimGlow } from './GuardPose.js';
import { DEPTH, depthScale } from './depths.js';
import { tetherPose } from '../data/vexaArt.js';
import { hangSprite } from './SnareHang.js';
import { movePhase } from '../combat/MoveRunner.js';
import { MAGE_FINISHERS } from '../combat/Mage.js';
import { ROGUE_FINISHERS } from '../combat/Rogue.js';
import { Heading, headingAnim } from './Heading.js';
import { MageHover } from '../effects/MageHover.js';
import { HERO_STRIPS } from '../data/heroStrips.js';
import { BodyFeel, easedSpread, swingBody } from './animFeel.js';
import { softShadow } from './atmosphere.js';
import { drawSmear, smearSparks, smearState } from './Smear.js';
import { PaintedSmear, SMEAR_TEX, arcPath } from './PaintedSmear.js';

const spread = (list, t) => list[Math.min(list.length - 1, Math.max(0, Math.floor(t * list.length)))];
const FLIP_FRAMES = 40; // ticks the double-jump flip takes (about the time she's rising and turning over)
const clamp01 =(t) => Math.max(0, Math.min(1, t));
// How hard each strip-drawn swing reads in the body (view only: anticipation coil, strike
// drive, damped settle; see swingBody in view/animFeel.js)
const SWING_K = { light1: 0.5, light2: 0.55, light3: 0.85, heavy: 1.15, airAttack: 0.5, kick: 0.7, roundhouse: 0.9, jab: 0.6, twirlEnd: 0.8, thunder: 1.2, shoulder: 0.7, rush: 0.9 };
// swings that draw their move's `smear` (the Mage's staff arcs: data/characters.js)
const SMEARED = ['light1', 'light2', 'light3', 'airAttack', 'twirlEnd', 'thunder'];

export class StripHeroView {
  constructor(scene, fighter, sheet) {
    this.scene = scene;
    this.f = fighter;
    this.sheet = sheet;
    this.A = sheet.anims;
    this.heading = new Heading(); // which way he's seen from on the move (back / front views)
    const first = this.A.idle.frames[0].split(':');
    this.shadow = softShadow(scene, fighter.x, fighter.z, fighter.stats.body.w * 1.4, 13, 0.35).setDepth(DEPTH.shadows);
    this.sprite = scene.add.image(fighter.x, fighter.z, `${sheet.key}-${first[0]}`, `f${first[1]}`)
      .setOrigin(sheet.ax / sheet.fw, sheet.ay / sheet.fh);
    this.last = null;
    this.feel = new BodyFeel(fighter); // squash, stretch, state blends (view/animFeel.js)
    // the Mage's hover: cloth ripple, the float, the floor circle and motes (effects/MageHover.js)
    this.hover = fighter.stats.hover ? new MageHover(scene, this) : null;
    // the swoosh along a swing (only heroes whose moves have a `smear`)
    this.smear = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.band = fighter.stats.archetype === 'mage' ? new PaintedSmear(scene) : null; // (the painted one, over the drawn)
  }

  // The staff's arc through a swing, and while he twirls it a spinning disc of it.
  drawSwing() {
    const f = this.f;
    const st = f.state;
    const fr = f.fsm.frame;
    const g = this.smear.clear().setDepth(f.z + 0.4);
    this.band?.hide();
    let sm = null; let t = fr;
    if (SMEARED.includes(st) && f.move?.smear) sm = f.move;
    else if (st === 'twirl') {
      // the staff spinning: a long arc that wheels round in front of him
      const a = ((f.world?.frame ?? 0) * 38) % 360;
      sm = { startup: 1, active: 3, smear: { arc: [a, a + 230], r: 64, cx: 26, cy: 70, w: 20, palette: 'arcane' } };
      t = 4;
    }
    if (!sm) return;
    if (!this.paintSwing(f, sm, t)) drawSmear(g, f, sm, t);
    const tick = f.world?.frame ?? 0;
    if (tick !== this.sparkTick && f.hitstop === 0) { this.sparkTick = tick; smearSparks(this.scene.gore, f, sm, t); }
  }

  // The painted steel band (view/PaintedSmear.js) in the storm's violet, behind the men and
  // fainter while a blow holds them frozen: the drawn crescent stood solid white across the
  // man being hit (Nick, round 2). False without the art or WebGL.
  paintSwing(f, sm, t) {
    if (!this.band?.ok) return false;
    const s = smearState(f, sm, t);
    if (!s || Math.abs(s.head - s.tail) < 2) return true;
    const path = arcPath({ px: s.px, py: s.py, r: s.sm.r, tail: s.tail, head: s.head, facing: f.facing, T: s.sm.w * 1.5 });
    return this.band.draw(SMEAR_TEX.steel, path, { alpha: (f.hitstop > 0 ? 0.35 : 0.75) * (1 - s.fade), depth: f.z - 0.4, shadeA: 0.25, tint: s.sm.palette === 'storm' ? 0xb8d4ff : 0xa898ff });
  }

  // Where the staff's tip is drawn right now (screen point), for poses whose strip marks
  // it (`tips` in data/heroStrips.js); null otherwise.
  staffTip() {
    const ref = this.frameFor();
    if (!ref) return null;
    const [strip, i] = ref.split(':');
    // (Oryn's storm hammer: the crystal in its head, found in every repainted pose)
    const t = (this.f.stats.id === 'mage' ? ORYN_HAMMER_TIPS[strip]?.[i] : null) ?? HERO_STRIPS[this.f.stats.id]?.strips[strip]?.tips?.[i];
    if (!t) return null;
    const s = this.sprite;
    const k = depthScale(this.f.z) * HERO_VISUAL_SCALE / this.sheet.res;
    return { x: s.x + (t[0] - this.sheet.ax) * k * this.f.facing, y: s.y + (t[1] - this.sheet.ay) * k };
  }

  // The pose for this tick: a 'strip:index' reference (null = not drawn at all).
  frameFor() {
    const f = this.f;
    const A = this.A;
    const st = f.state;
    const fr = f.fsm.frame;
    const K = f.stats.kit ?? {};
    const tick = f.world?.frame ?? 0;
    const loop = (a) => a.frames[Math.floor((tick * a.fps) / 60) % a.frames.length];
    const a = A[st] ?? (st === 'roundhouse' ? A.kick : undefined); // (Vexa's roundhouse: her kick poses until its strip is in)

    // gone (Vexa in the smoke of a backstab, or between the cuts of Night Falls)
    if (f.hidden) return null;

    // swings: wind-up / strike / follow-through from the move's own numbers
    if (a?.phases && f.move) {
      const m = f.move;
      const ph = movePhase(m, fr);
      // (wind-up and recovery eased so the key poses hold; the strike stays on its frames)
      if (ph === 'startup') return easedSpread(a.phases.startup, (fr - 1) / Math.max(1, m.startup));
      if (ph === 'active') return spread(a.phases.active, (fr - m.startup - 1) / Math.max(1, m.active));
      return easedSpread(a.phases.recovery, (fr - m.startup - m.active - 1) / Math.max(1, m.recovery));
    }

    switch (st) {
      case 'idle': return f.stats.hover ? A.idle.frames[0] : loop(A.idle);
      case 'walk': {
        if (tick !== this.headTick) { this.headTick = tick; this.heading.update(f.vx, f.vz); }
        // sprinting (side on): its own strip when drawn, else the run played faster
        if (f.sprinting && this.heading.dir === 'side' && A.sprint) return loop(A.sprint);
        const w = headingAnim(A, this.heading.dir);
        // the feet planted (Nick 2026-12-23): her steps played over the ground she covers, one
        // cycle per stride of her painted legs (view/FootContact.js); a run's strides are longer
        // than her boots measured apart (both are off the ground between them)
        if (!f.stats.hover) {
          const run = /^run/.test(String(A.walk?.frames?.[0] ?? ''));
          const stride = (walkStride(this.scene, A.walk, (strip) => `${this.sheet.key}-${strip}`) ?? 0) * (run ? 1.4 : 1);
          const last = this.walkFrom; this.walkFrom = { x: f.x, z: f.z, tick };
          if (stride && last && last.tick !== tick) {
            const n = w.frames.length;
            const dist = Math.hypot(f.x - last.x, (f.z - last.z) * (f.stats.walkSpeed / (f.stats.depthSpeed || f.stats.walkSpeed)));
            const k = depthScale(f.z) * HERO_VISUAL_SCALE / this.sheet.res;
            const back = f.vx * f.facing < -5 ? -1 : 1;
            if (dist < 40) this.walkT = (this.walkT ?? 0) + posesFor(dist, n, stride, k) * back;
          }
          if (stride) { const n = w.frames.length; return w.frames[((Math.floor(this.walkT ?? 0) % n) + n) % n]; }
        }
        return loop(f.sprinting ? { ...w, fps: w.fps * 1.5 } : w);
      }
      case 'block':
      case 'parry': return f.blockstun > 0 && A.block.frames[1] ? A.block.frames[1] : A.block.frames[0]; // (a blow landing on the guard)
      case 'jump': {
        if (A.launched && f.vaultApexAt && tick < f.vaultApexAt) return A.launched.frames[0];
        // the second jump: a flip with a twist, played once through as she soars
        if (A.flip && f.flipFrom != null && tick - f.flipFrom < FLIP_FRAMES) return spread(A.flip.frames, (tick - f.flipFrom) / FLIP_FRAMES);
        // (a three-pose jump strip: rising, the top, descending)
        if (A.jumpStrip) return A.jumpStrip.frames[f.vh > 150 ? 0 : f.vh < -150 ? 2 : 1];
        return A.jump.frames[f.vh > 0 ? 0 : A.jump.frames.length - 1];
      }
      case 'dodge': {
        const d = f.stats.dodge;
        // rolling up or down the lane: her rolls seen from behind / the front, when drawn
        const lane = (f.dodgeDir === 'up' && A.dodgeUp) || (f.dodgeDir === 'down' && A.dodgeDown);
        if (lane) return easedSpread(lane.frames, fr / (d.duration + d.recovery));
        const back = A.dodgeBack && Math.sign(f.vx || f.facing) !== f.facing;
        return easedSpread((back ? A.dodgeBack : A.dodge ?? A.idle).frames, fr / (d.duration + d.recovery));
      }
      case 'hitstun': return A.hitstun.frames[0];
      case 'stagger':
      case 'guardBreak': return A.stagger.frames[0];
      case 'knockdown': return (f.lyingSince === null ? A.flying : A.lying).frames[0];
      // dying: falling, then dead on the ground (her own two poses when drawn)
      case 'dead': return A.death ? A.death.frames[fr < 14 ? 0 : 1] : A.lying.frames[0];
      case 'burning': return A.lying.frames[0];
      case 'getup': return easedSpread(A.getup.frames, fr / Math.max(1, f.stats.getupFrames));
      // GRAB AND THROW (combat/Grab.js): her / his own painted strip when it's in (anims.grab
      // poses, as Rurik's), else the guard raised for the hold and a spell's release for the throw
      case 'grab': {
        const g = f.grab ?? {};
        const own = A.grab?.poses;
        const up = A.block.frames[0];
        const out = (A.force ?? A.knife ?? A.bolt ?? A.block).frames;
        const P = own ?? [A.idle.frames[0], A.hitstun.frames[0], up, up, up, up, out[0], out[out.length - 1]];
        if (g.released != null) return P[7];
        if (g.throwAt != null) return P[6];
        if (g.caughtAt == null) return P[1];
        // (the bouncer's grip: arm out on his neck; her own strip frog-marches him: poses 2-5)
        if (g.mode === 'neck') return own ? (f.carrying ? P[2 + (Math.floor(tick / 9) % 4)] : P[1]) : out[out.length - 1];
        return fr - g.caughtAt < 10 ? P[2] : f.carrying && own ? (Math.floor(tick / 14) % 2 ? P[5] : P[4]) : P[4];
      }
      case 'execute': {
        // his own finisher strip when it's drawn, else the borrowed poses
        const fin = A[`fin_${f.exec?.kind}`]?.frames ?? A.finisher?.[f.exec?.kind];
        return fin ? spread(fin, fr / ({ ...MAGE_FINISHERS, ...ROGUE_FINISHERS }[f.exec.kind]?.total ?? 100)) : A.idle.frames[0];
      }

      // ---- the Mage's kit (combat/Mage.js)
      case 'bolt': {
        const F = A.bolt.frames; const m = f.move;
        if (!f.boltFired) return fr < m.startup ? spread(F.slice(0, 2), fr / m.startup) : F[2]; // raised, charging
        const since = fr - f.boltFired;
        return since < 8 ? F[3] : since < 14 ? F[4] : F[5];
      }
      case 'force': {
        const F = A.force.frames; const m = f.move;
        if (!f.forceAt) return fr < m.startup ? spread(F.slice(0, 2), fr / m.startup) : F[1]; // coiled (held = charging)
        const since = fr - f.forceAt;
        return since <= 4 ? F[2] : since <= 11 ? F[3] : F[4];
      }
      case 'ward': {
        const F = A.ward.frames; const B = K.barrier;
        if (!f.wardKind) return spread(F.slice(0, 2), fr / 10);
        const t = fr - f.wardAt;
        if (t < B.castAt - 2) return F[2];
        const after = t - B.castAt;
        return after < 1 ? F[3] : after < 8 ? F[4] : F[5];
      }
      case 'blink': {
        const F = A.blink.frames; const B = K.blink;
        if (fr < B.vanishAt) return spread(F.slice(1, 3), fr / B.vanishAt);
        if (fr < B.arriveAt) return null; // gone: only the sparks (MageFX)
        const d = f.stats.dodge;
        return spread(F.slice(3), (fr - B.arriveAt) / Math.max(1, d.duration + d.recovery - B.arriveAt));
      }

      // ---- his second set (2026-11-15)
      case 'skyfall': {
        const S = A.skyfall; const m = f.move;
        if (!S || !m) return A.idle.frames[0];
        if (!f.skyStruck) return spread(S.call, fr / Math.max(1, m.startup));
        return spread(S.after, (fr - f.skyStruck) / Math.max(1, m.recovery));
      }
      case 'plunge': {
        const P = A.plunge;
        if (!P) return (A.jump ?? A.idle).frames[0];
        if (f.landedAt) return spread(P.land, (fr - f.landedAt) / 22);
        return fr <= (K.plunge?.hang ?? 0) ? P.hang[0] : P.fall[0];
      }
      case 'spikes': {
        const F = (A.spikes ?? A.idle).frames; const S = K.spikes;
        if (!f.spikesAt) return spread(F.slice(0, 3), fr / Math.max(1, S.startup));
        const t = fr - f.spikesAt;
        return t < 2 ? F[3] : t < 10 ? F[4] : F[5];
      }
      case 'tempest': {
        const T = A.tempest; const S = K.tempest;
        if (!T) return A.idle.frames[0];
        const end = S.startup + (S.waves - 1) * S.waveGap + S.recovery;
        if (fr > end - 14) return spread(T.end, (fr - end + 14) / 14);
        return T.hold[Math.floor(tick / 6) % T.hold.length];
      }

      // ---- the air and the run (2026-11-26)
      case 'downburst': {
        const F = (A.downburst ?? A.force).frames; const D = K.downburst;
        if (!f.burstAt) return spread(F.slice(0, 2), fr / Math.max(1, D.startup));
        const t = fr - f.burstAt;
        return t < 5 ? F[2] : F[Math.min(F.length - 1, 3)];
      }
      case 'wardDrop': {
        const F = (A.wardDrop ?? A.ward).frames; const D = K.wardDrop;
        const n = F.length;
        if (!f.wardPlaced) return spread(F.slice(0, Math.max(1, n - 3)), fr / Math.max(1, D.castAt));
        const t = fr - f.wardPlaced;
        return t < 6 ? F[n - 3] : t < 10 ? F[n - 2] : F[n - 1];
      }
      case 'comet': {
        const C = A.comet; const m = f.move;
        if (!C || !m) return A.idle.frames[0];
        if (fr < m.startup) return spread(C.gather, fr / Math.max(1, m.startup));
        if (f.cometGone) return null; // he is the lightning: only the streak (MageFX)
        return spread(C.arrive, (fr - m.startup - K.comet.frames) / Math.max(1, m.recovery));
      }

      // ---- the Rogue's kit (combat/Rogue.js)
      case 'knife': return spread(A.knife.frames, fr / (K.knife.startup + K.knife.recovery));
      case 'mine': return A.mine.frames[0];
      case 'tether': { // the Bloodtether (combat/Bloodtether.js)
        const C = A.tether;
        if (!C || !f.tether) return (A.knife ?? A.idle).frames[0];
        const i = tetherPose(f);
        return i == null ? spread(C.flip, f.flipping ?? 0) : C.poses[i];
      }
      case 'vault': return A.vault.frames[0];
      case 'fan': return A.fan.frames[0];
      case 'dive': {
        const F = A.dive.frames;
        if (!f.diveLanded) return F[0];
        return fr - f.diveLanded < 5 ? F[1] : F[2];
      }
      // ---- her second set (combat/RogueMoves.js)
      case 'backstab': {
        const F = A.backstab?.frames ?? A.idle.frames;
        if (!f.stabAt) return null;
        const m = f.move; const t = fr - f.stabAt;
        return spread(F, t / Math.max(1, m.startup + m.active + m.recovery));
      }
      case 'cuts': {
        const C = A.cuts;
        if (!C) return A.idle.frames[0];
        if (f.cutsLand) return C.land[0];
        if (f.cutsDrop) return fr - f.cutsDrop < 6 && f.cutsN > K.cuts.hits ? C.spike[0] : C.drop[0];
        if (fr < K.cuts.rise || !f.cutsN) return C.rise[0];
        return C.slash[(f.cutsN - 1) % C.slash.length];
      }
      case 'fade': return spread((A.fade ?? A.dodge).frames, fr / 22);
      case 'smoke': return spread((A.smoke ?? A.idle).frames, fr / 12);
      case 'nightfall': {
        const N = A.nightfall;
        if (!N) return A.idle.frames[0];
        if (fr < 18) return N.gather[0];
        if (f.nightTargets?.length && fr < 18 + f.nightTargets.length * K.nightfall.every + 6) {
          const i = Math.floor((fr - 18) / K.nightfall.every);
          return N.cut[i % N.cut.length];
        }
        return N.sheathe[0];
      }
      default: {
        // she drops a mine without breaking stride: a beat of the set-down pose over it
        if (A.mine && f.mineDropAt != null && tick - f.mineDropAt < 8) return A.mine.frames[0];
        return A[st]?.frames ? loop({ fps: 8, ...A[st] }) : loop(A.idle);
      }
    }
  }

  update() {
    const f = this.f;
    const st = f.state;
    const fr = f.fsm.frame;
    const s = this.sprite;
    const tick = f.world?.frame ?? 0;

    if (st !== 'walk' && this.heading.dir !== 'side') this.heading.reset();
    const ref = this.frameFor();
    s.setVisible(ref !== null);
    if (ref !== null && ref !== this.last) {
      const [strip, i] = ref.split(':');
      s.setTexture(`${this.sheet.key}-${strip}`, `f${i}`);
    }
    this.last = ref;

    const k = depthScale(f.z) * HERO_VISUAL_SCALE / this.sheet.res;
    let sx = k; let sy = k; let bob = 0; let lean = 0; let push = 0;

    // the Mage floats: off the floor unless he's been knocked out of the air
    const hover = f.stats.hover;
    const downed = st === 'knockdown' || st === 'dead' || st === 'burning' || (st === 'getup' && fr < f.stats.getupFrames * 0.4);
    // (his strips keep their drawn baseline, a hand below his boots: the lying poses sit on it)
    const float = this.hover?.motion(downed);
    if (hover) bob -= hover.height + (float?.lift ?? 0);
    if (float) lean += float.sway;
    if (st === 'walk' && hover) lean += clamp01(Math.hypot(f.vx, f.vz) / f.stats.walkSpeed) * 4;
    if (st === 'walk' && f.sprinting && !this.A.sprint) lean += 5; // (no sprint art yet: lean into it)

    if (st === 'idle' && this.A.idle.breathe && !hover) {
      const b = Math.sin(tick * 0.06);
      sy *= 1 + b * 0.012; sx *= 1 - b * 0.005;
    }
    if (st === 'hitstun') lean -= 6 * Math.max(0, 1 - fr / 8);
    // charging the force push: a tremble that builds as it fills
    if (st === 'force' && !f.forceAt && f.forceCharge > 0) lean += (Math.random() - 0.5) * Math.min(1, f.forceCharge / 30) * 2.5;

    // a swing drawn from strips: coil back, drive in, settle (heavier blows read heavier)
    if (this.A[st]?.phases && f.move && SWING_K[st]) {
      const sw = swingBody(f.move, fr, SWING_K[st]);
      lean += sw.lean; push += sw.push; bob += sw.bob; sx *= sw.sx; sy *= sw.sy;
    }
    // eased across state changes; squashed on landings and hits, stretched on take-off
    ({ lean, push, bob } = this.feel.blend({ lean, push, bob }, st));
    const shape = this.feel.step();
    sx *= shape.sx; sy *= shape.sy;
    // the guard's body language: brace, strain, parry rim, broken reel, riposte aura
    // (view/GuardPose.js; laid on after the easing so a blow on the guard lands crisp)
    const gp = guardPose(this.scene.guardFX, f, this.scene.time.now);
    lean += gp.lean; push += gp.push; bob += gp.bob; sx *= gp.sx; sy *= gp.sy;

    s.setPosition(f.x + push * f.facing, f.z - f.h + bob).setDepth(f.z).setScale(sx * f.facing, sy);
    s.angle = lean * f.facing;
    hangSprite(this, s, f); // (snared: upside down by the ankle)

    s.clearTint();
    if (gp.tint) s.setTint(gp.tint);
    else if (f.parryActive && !s.preFX) s.setTint(0xcfe6ff); // (no rim light on the canvas renderer)
    else if ((st === 'stagger' || st === 'guardBreak') && Math.floor(fr / 4) % 2 === 0) s.setTint(0xffe080);
    else if (f.tint) s.setTint(f.tint); // co-op: the second player's copy of the same hero

    let alpha = 1;
    if (st === 'dodge' && f.invincible) alpha = 0.8;
    if (f.veil > 0) alpha = 0.35 + 0.1 * Math.sin(tick * 0.5); // (a shadow in her smoke)
    if (st === 'fade' && f.invincible) alpha = 0.75;
    if (st === 'getup') alpha = fr % 4 < 2 ? 0.6 : 1;
    if (st === 'dead') alpha = Math.max(0, 1 - Math.max(0, fr - 90) / 60);
    alpha *= this.fade ?? 1; // (a companion fading into the dark: view/NpcView.js)
    alpha *= f.goneOut ?? 1; // (walked out through the level's gate: stage/Stage.js updateWalkOut)
    s.setAlpha(alpha);
    rimGlow(s, st === 'dead' ? null : gp.glow);

    const lift = f.h + (hover && !downed ? hover.height + (float?.lift ?? 0) : 0);
    this.shadow.setPosition(f.x, f.z).setScale(1 - Math.min(lift / 300, 0.5)).setAlpha(0.35 * alpha);
    this.hover?.update(s, ref, downed);
    this.drawSwing();
  }

  // Off screen without updating (a companion gone ahead): the sprite, its shadow and, for
  // the Mage, the floor circle and motes with him.
  hide() {
    this.smear.clear();
    this.band?.hide();
    this.sprite.setVisible(false);
    this.shadow.setVisible(false);
    this.hover?.hide();
  }

  destroy() {
    this.hover?.destroy();
    this.smear.destroy();
    this.band?.destroy();
    this.sprite.destroy();
    this.shadow.destroy();
  }
}
