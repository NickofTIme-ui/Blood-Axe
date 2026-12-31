// IronboundAudio.js — What an Ironbound sounds like: boots, a stir of broken chain, a slow breath
// behind the iron (Nick, 2026-12-31: "avoid repetitive noises that become irritating when
// multiple enemies are present"). So a crowd shares one pair of boots: only the nearest two to
// a hero are heard, no two steps land together, and one man breathes at a time, close by and
// standing still. His grunts are core/Voices.js, his plate ringing here on a hit.
// Cosmetic only: Math.random here never touches the simulation.

import { playSfx, REC } from './Sfx.js';

const STRIDE = 58;        // px he covers to a step
const HEARD = 2;          // the nearest few whose boots are heard
const STEP_GAP = 150;     // ms between any two steps
const NEAR = 420, BREATH_NEAR = 230;
const BREATH_EVERY = [5200, 9500]; // ms

export class IronboundAudio {
  constructor(scene) {
    this.scene = scene;
    this.gone = new WeakMap(); // man -> px since his last step
    this.last = new WeakMap();
    this.nextStep = 0;
    this.nextBreath = 3000;
    scene.world.events.on('hit', (e) => {
      const f = e.defender;
      if (f?.stats?.id !== 'ironbound' || !(e.damage > 0)) return;
      if (Math.random() < 0.6) playSfx(scene, REC.ironPlate, { x: f, volume: 0.32, spread: 180, minGapMs: 130 });
    });
  }

  update() {
    const s = this.scene;
    if (s.paused || s.leaving || s.sound.locked) return;
    const heroes = (s.players ?? []).filter((p) => p.alive);
    if (!heroes.length) return;
    const far = (f) => Math.min(...heroes.map((h) => Math.hypot(f.x - h.x, f.z - h.z)));
    const men = s.world.fighters.filter((f) => f.stats.id === 'ironbound' && f.alive)
      .map((f) => ({ f, d: far(f) })).sort((a, b) => a.d - b.d);
    const now = s.time.now;
    men.forEach(({ f, d }, rank) => {
      const was = this.last.get(f);
      this.last.set(f, { x: f.x, z: f.z });
      if (!was || f.state !== 'walk' || !f.grounded) return;
      const run = (this.gone.get(f) ?? 0) + Math.min(30, Math.hypot(f.x - was.x, f.z - was.z));
      if (run < STRIDE) { this.gone.set(f, run); return; }
      this.gone.set(f, run % STRIDE);
      if (rank >= HEARD || d > NEAR || now < this.nextStep) return;
      this.nextStep = now + STEP_GAP;
      playSfx(s, REC.ironStep, { x: f, volume: 0.24 * (1 - 0.5 * (d / NEAR)), spread: 120, minGapMs: 0 });
    });
    if (now < this.nextBreath) return;
    const still = men.find(({ f, d }) => d < BREATH_NEAR && f.state === 'idle');
    if (!still) return;
    this.nextBreath = now + BREATH_EVERY[0] + Math.random() * (BREATH_EVERY[1] - BREATH_EVERY[0]);
    playSfx(s, REC.ironBreath, { x: still.f, volume: 0.3, spread: 90, minGapMs: 0 });
  }
}
