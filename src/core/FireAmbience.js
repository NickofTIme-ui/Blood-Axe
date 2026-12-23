// FireAmbience.js — The crackle of burning, under everything else. One looped sound per
// arena (assets/audio/sfx/fire-ambience.mp3), never stacked: its level follows how much
// is burning around the camera.
//
//   the bed      a level (or one section of it) that is on fire throughout sets `fireBed`
//                (0..1) in its data: the Burning Village everywhere, the Lower Town of
//                the Iron Gates. It plays low the whole time you are there.
//   near fire    fire grates and burning carts (hazard 'fire'), a burning beam pinning a
//                door (prop 'wreckage'), a body or a part on fire (effects/Burn.js), a
//                wall of fire: each one near the middle of the screen lifts it a little.
//   the roofs    fire running along a roof's ridge (view/RoofFire.js, the Burning Roofs)
//                swells it louder than anything else as you come up to it and stays up
//                while you're on that roof (Nick, 2026-10-24: "feel closer to the fire").
//
// Kept well under the music and the fight (see BED / NEAR) and it follows the effects
// volume, SETTINGS.audio.sfx. View only: nothing here touches the simulation.

import { SETTINGS } from '../config/settings.js';

const KEY = 'fireAmbience';
const BED = 0.4;   // audible burning village bed under the music
const NEAR = 0.65; // stronger crackle near visible flames
const ROOF = 1;    // right by the burning roofs: the crackle at full
const EASE = 0.6;  // seconds to settle on a new level

export class FireAmbience {
  constructor(scene) {
    this.scene = scene;
    this.level = 0;
    this.snd = null;
    if (!scene.cache.audio.exists(KEY)) return;
    this.snd = scene.sound.add(KEY, { loop: true, volume: 0 });
    this.start = () => { if (this.snd && !this.snd.isPlaying) this.snd.play(); };
    if (scene.sound.locked) scene.sound.once('unlocked', this.start);
    else this.start();
    scene.events.once('shutdown', () => this.destroy());
  }

  // 0..1: how much is burning near the middle of the screen
  presence() {
    const { scene } = this;
    const view = scene.cameras.main.worldView;
    const mid = view.centerX;
    const half = view.width / 2;
    // full strength on screen, fading out over most of a screen beyond its edge
    const near = (x) => Math.max(0, Math.min(1, 1 - (Math.abs(x - mid) - half) / (half * 1.5)));
    const stage = scene.stage;
    let sum = 0;
    for (const hz of stage?.hazards ?? []) {
      if (hz.type !== 'fire' || !stage.beamLive(hz)) continue;
      const phase = stage.firePhase(hz);
      // a cart burns all the time and flares; a grate only glows until it erupts
      const w = phase === 'burst' ? 0.7 : phase === 'warn' ? 0.45 : hz.look === 'cart' ? 0.35 : 0.1;
      sum += w * near(hz.x);
    }
    for (const pr of stage?.props ?? []) {
      if (pr.kind === 'wreckage' && !pr.broken) sum += 0.3 * near(pr.x);
    }
    for (const [thing, b] of scene.burning?.recs ?? []) {
      if (b.lit && !b.done) sum += 0.25 * near(thing.x);
    }
    return Math.min(1, sum);
  }

  // 0..1: how close the middle of the screen is to a burning roof: 1 over it, fading to
  // nothing a screen and a bit off its end
  roofPresence() {
    const view = this.scene.cameras.main.worldView;
    const mid = view.centerX; const reach = view.width * 0.6;
    let best = 0;
    for (const r of this.scene.roofFires ?? []) {
      if (r.visible === false) continue;
      const d = Math.max(0, r.x0 - mid, mid - (r.x0 + r.w));
      best = Math.max(best, 1 - d / reach);
    }
    return best;
  }

  // The bed for where you are: the section's own, else the level's.
  bed() {
    const data = this.scene.stageData ?? {};
    const sec = data.sections?.[this.scene.stage?.index ?? 0];
    return sec?.fireBed ?? data.fireBed ?? 0;
  }

  update(delta) {
    if (!this.snd) return;
    // silent under a story scene that covers the screen: the Black Keep cutaway, the
    // epilogue, and the painted father/son stills (scenes/BirthrightScene.js). The arena
    // keeps running behind them, but Nick (2026-12-22) wants no village crackle over them
    const s = this.scene;
    const quiet = s.leaving || s.cutawayOn || s.birthrightActive || !!s.scene?.isActive?.('Birthright');
    const target = quiet ? 0 : Math.max(BED * this.bed(), NEAR * this.presence(), ROOF * this.roofPresence());
    const k = Math.min(1, Math.min(delta, 100) / 1000 / EASE);
    this.level += (target - this.level) * k;
    try { this.snd.setVolume((SETTINGS.audio.sfx ?? 0.8) * (SETTINGS.audio.fireAmbience ?? 1) * this.level); } catch { this.destroy(); }
  }

  destroy() {
    this.scene.sound.off('unlocked', this.start);
    this.snd?.stop();
    this.snd?.destroy();
    this.snd = null;
  }
}
