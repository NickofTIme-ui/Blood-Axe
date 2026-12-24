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

export class VitalityFX {
  constructor(scene, guardFX) {
    this.scene = scene;
    this.guardFX = guardFX;
    this.flash = 0;       // a big blow's red edge flash (fades out)
    this.nextBeat = 0;    // ms of the next heartbeat
    // (the guard's own red vignette texture: view/GuardFX.js makes it)
    this.vignette = scene.add.image(0, 0, 'gfx-vignette').setScrollFactor(0).setOrigin(0).setDepth(DEPTH.popups + 3).setAlpha(0);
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
  }

  heroes() { return this.scene.world.fighters.filter((f) => f.team === 'player' && !f.dummy); }

  hurt({ fighter: f, share }) {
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
    playSfx(s, 'dkBlast', { volume: 0.8, pitch: -300, spread: 60, minGapMs: 0 });
    playSfx(s, DK.bodyBig, { volume: 0.55, pitch: -500, spread: 60, minGapMs: 0 });
    if (men.length) playSfx(s, REC.mageSpell, { volume: 0.25, pitch: -700, spread: 60, minGapMs: 0 });
  }

  lastStand({ fighter: f }) {
    const s = this.scene;
    this.flash = 1;
    const wash = this.guardFX?.redWash;
    if (wash) { s.tweens.killTweensOf(wash); wash.setAlpha(0.35); s.tweens.add({ targets: wash, alpha: 0, duration: 700, ease: 'Quad.easeOut' }); }
    s.fx?.shake(8, 14);
    s.rumble?.(1, 1, 420);
    playSfx(s, DK.bodyBig, { volume: 0.9, pitch: -900, spread: 40, minGapMs: 0 });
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
