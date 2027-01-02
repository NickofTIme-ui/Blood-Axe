// VitalityFX.js — What the screen does about a hero's health (Nick, 2026-12-24; the rules are
// combat/Vitality.js, the numbers config/damageFeel.js). Nothing is written on screen:
//
//   LOW HEALTH    the screen's edges pulse red and a heartbeat thuds under the fight, quicker
//                 the closer he is to death. (The heartbeat is made live in Web Audio: two low
//                 thumps, no sound file, so the itch build's file count doesn't grow.)
//   A BIG BLOW    a quick red flash at the edges.
//   BREAK FREE    the painted hit-spark bursting out both ways, dust, a blast and a shove of
//                 the camera.
//   LAST STAND    a deep thud, a red wash and the heartbeat at once.

import { DAMAGE_FEEL } from '../config/damageFeel.js';
import { DEPTH } from './depths.js';
import { playSfx, DK, REC } from '../core/Sfx.js';
import { SETTINGS } from '../config/settings.js';

const L = DAMAGE_FEEL.low;
const HU = DAMAGE_FEEL.hurt;
const HURT_STATES = new Set(['idle', 'walk']);

export class VitalityFX {
  constructor(scene, guardFX) {
    this.scene = scene;
    this.guardFX = guardFX;
    this.flash = 0;       // a big blow's red edge flash (fades out)
    this.nextBeat = 0;    // ms of the next heartbeat
    // (the guard's own red vignette texture: view/GuardFX.js makes it)
    this.vignette = scene.add.image(0, 0, 'gfx-vignette').setScrollFactor(0).setOrigin(0).setDepth(DEPTH.popups + 3).setAlpha(0);
    this.hurtT = new Map(); // hero id -> { nextWince, winceAt, nextDrip }
    this.muffle = this.makeMuffle();
    const ev = scene.world.events;
    this.offs = [
      ev.on('heroHurt', (e) => this.hurt(e)),
      ev.on('breakaway', (e) => this.breakaway(e)),
      ev.on('lastStand', (e) => this.lastStand(e)),
    ];
  }

  destroy() {
    for (const off of this.offs) off?.();
    this.vignette.destroy();
    const m = this.muffle;
    if (m) { try { m.master.disconnect(m.filter); m.filter.disconnect(); m.master.connect(m.ctx.destination); } catch (e) { /* (already torn down) */ } }
  }

  // A low-pass between the game's sound and the speakers: wide open, until a hero nears death.
  makeMuffle() {
    const snd = this.scene.sound, ctx = snd?.context, master = snd?.masterVolumeNode;
    if (!ctx?.createBiquadFilter || !master) return null;
    try {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 22000; filter.Q.value = 0.7;
      master.disconnect();
      master.connect(filter).connect(ctx.destination);
      return { ctx, master, filter, hz: 22000 };
    } catch (e) { return null; }
  }

  // HURT IN THE LEVEL (after the views have drawn him this frame): a hero low on health
  // breathes hard, hunches and winces where he stands, and blood drops fall at his feet.
  afterViews(views, paused) {
    const now = this.scene.time.now;
    for (const f of this.heroes(true)) {
      const v = views.get(f.id), s = v?.sprite;
      if (!s || !f.alive) continue;
      const r = f.health / f.stats.maxHealth;
      if (r >= HU.below) continue;
      const k = 1 - r / HU.below; // 0 at the threshold, 1 at death's door
      let t = this.hurtT.get(f.id);
      if (!t) { t = { nextWince: now + 800, winceAt: -1e9, nextDrip: now }; this.hurtT.set(f.id, t); }
      if (HURT_STATES.has(f.state) && f.grounded) {
        const rate = 520 - 220 * k; // (quicker breaths the closer he is)
        const breath = Math.sin(now / rate * Math.PI);
        s.scaleY *= 1 - HU.breath * k * (0.5 + 0.5 * breath);
        const wince = Math.max(0, 1 - (now - t.winceAt) / 260);
        s.setAngle(s.angle + f.facing * (HU.hunchDeg * k + 4 * wince * Math.sin((now - t.winceAt) / 30)));
        if (!paused && now >= t.nextWince) {
          t.winceAt = now;
          t.nextWince = now + HU.winceMs[0] + (HU.winceMs[1] - HU.winceMs[0]) * k + Math.random() * 600;
        }
      }
      if (!paused && r < HU.dripBelow && now >= t.nextDrip && f.grounded) {
        t.nextDrip = now + HU.dripMs * (0.7 + Math.random() * 0.6);
        this.scene.gore?.splat?.(f.x + (Math.random() - 0.5) * 22, f.z + Math.random() * 4, 0.35 + Math.random() * 0.25, 0.75);
      }
    }
  }

  // The heroes being played. The screen's edges, the heartbeat, the colour drain and the muffle
  // are about the PLAYED heroes only: not the level 6 allies (entities/Ally.js), who are on the
  // heroes' team but beaten down to their last as a matter of course (Nick, 2027-01-01: "my
  // characters heart starts beating as if im about to die meanwhile i have full health").
  // `withAllies`: the allies too, for the hurt look on the hero himself (afterViews).
  heroes(withAllies = false) {
    return this.scene.world.fighters.filter((f) => f.team === 'player' && !f.dummy && (withAllies || !f.ally));
  }

  hurt({ fighter: f, share }) {
    if (f?.ally) return;
    if (share >= L.bigHitFlash) this.flash = Math.max(this.flash, Math.min(1, 0.5 + share * 2));
  }

  breakaway({ fighter: f, men }) {
    const s = this.scene, g = this.guardFX;
    const y = f.z - f.h - (f.stats.body?.h ?? 90) * 0.5;
    for (const dir of [1, -1]) {
      if (!g?.impact('parry', f.x + dir * 6, y, dir, { width: 150, tint: 0xffe0b0 })) break;
    }
    g?.dust(f.x, f.z, 10, 1, 1.3);
    g?.dust(f.x, f.z, 10, -1, 1.3);
    s.fx?.shake(10, 12);
    s.rumble?.(1, 1, 260);
    playSfx(s, 'dkBlast', { x: f, volume: 0.8, pitch: -300, spread: 60, minGapMs: 0 });
    playSfx(s, DK.bodyBig, { x: f, volume: 0.55, pitch: -500, spread: 60, minGapMs: 0 });
    if (men.length) playSfx(s, REC.mageSpell, { x: f, volume: 0.25, pitch: -700, spread: 60, minGapMs: 0 });
  }

  lastStand({ fighter: f }) {
    const s = this.scene;
    this.flash = 1;
    const wash = this.guardFX?.redWash;
    if (wash) { s.tweens.killTweensOf(wash); wash.setAlpha(0.35); s.tweens.add({ targets: wash, alpha: 0, duration: 700, ease: 'Quad.easeOut' }); }
    s.fx?.shake(8, 14);
    s.rumble?.(1, 1, 420);
    playSfx(s, DK.bodyBig, { x: f, volume: 0.9, pitch: -900, spread: 40, minGapMs: 0 });
    this.nextBeat = 0;
  }

  fit() {
    const cam = this.scene.cameras.main;
    const z = cam.zoom || 1, w = cam.width / z, h = cam.height / z;
    this.vignette.setPosition(cam.width / 2 - w / 2, cam.height / 2 - h / 2).setDisplaySize(w, h);
  }

  update(delta, paused) {
    const now = this.scene.time.now;
    // the lowest hero on the field (the one in trouble)
    let low = 0;
    for (const f of this.heroes()) {
      if (!f.alive) continue;
      const r = f.health / f.stats.maxHealth;
      if (r < L.below) low = Math.max(low, 1 - r / L.below);
    }
    this.flash = Math.max(0, this.flash - delta / 380);
    // the world drains of colour and the sound closes in as he nears death
    let worst = 1;
    for (const f of this.heroes()) if (f.alive) worst = Math.min(worst, f.health / f.stats.maxHealth);
    const grade = this.scene.gradePass;
    if (grade) {
      // (everyone down: view/DeathScreen.js drains the world to grey, fast)
      const dead = this.scene.deathDrain;
      const want = dead ? 0.85 : worst < HU.drainBelow ? HU.drain * (1 - worst / HU.drainBelow) : 0;
      grade.drain = (grade.drain ?? 0) + (want - (grade.drain ?? 0)) * (dead ? 0.15 : 0.08);
    }
    const m = this.muffle;
    if (m) {
      const want = worst < HU.muffleBelow ? HU.muffleHz + (6000 - HU.muffleHz) * (worst / HU.muffleBelow) : 22000;
      m.hz += (want - m.hz) * 0.08;
      if (Math.abs(m.filter.frequency.value - m.hz) > 20) m.filter.frequency.setTargetAtTime(m.hz, m.ctx.currentTime, 0.05);
    }
    const pulse = 0.6 + 0.4 * Math.sin(now / (low > 0 ? this.beatGap(low) : 800) * Math.PI * 2);
    const target = Math.max(low > 0 ? L.vignette * (0.45 + 0.55 * low) * pulse : 0, this.flash * 0.8);
    const a = this.vignette.alpha;
    this.vignette.setAlpha(a + (target - a) * (target > a ? 0.5 : 0.12));
    if (this.vignette.alpha > 0.005) this.fit();
    // the heartbeat
    if (low > 0 && !paused && now >= this.nextBeat) {
      this.heartbeat(0.6 + 0.4 * low);
      this.nextBeat = now + this.beatGap(low);
    }
  }

  beatGap(low) { return L.beatMs[0] + (L.beatMs[1] - L.beatMs[0]) * low; }

  // "lub-dub": two short, low thumps, the second softer
  heartbeat(loud) {
    const snd = this.scene.sound;
    const ctx = snd?.context;
    if (!ctx || snd.locked || snd.mute || !ctx.createOscillator) return;
    const out = snd.destination ?? ctx.destination;
    const vol = (SETTINGS.audio?.sfx ?? 0.8) * L.volume * loud;
    const t0 = ctx.currentTime + 0.01;
    for (const [at, f0, v] of [[0, 62, 1], [0.17, 52, 0.7]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0 * 1.6, t0 + at);
      o.frequency.exponentialRampToValueAtTime(f0, t0 + at + 0.05);
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(vol * v, t0 + at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.16);
      o.connect(g).connect(out);
      o.start(t0 + at);
      o.stop(t0 + at + 0.2);
    }
  }
}
