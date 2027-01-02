// LevelAmbience.js — A level's own sound bed, looped under everything for the whole level:
// the night rain in the Gallows Wood, the cave air of the Hollow Mountain (Nick's own
// recordings, 2026-11-30). A level names its loop in its data:
//
//   ambience: { key: 'forestRain', volume: 0.6 }   (key: an SFX entry, core/Sfx.js)
//
// The loops are cut to join seamlessly (the last 3 s crossfaded into the first), so they
// just loop. The level follows the effects volume (SETTINGS.audio.sfx), fades in at the
// start and out when the level is left, and drops under the birthright moment.
//
// RUNNING WATER: a section marked `water: 1` (the Old Ford, the Underground River) has
// Nick's river loop, full while you're in it and fading out over a screen and a half
// beyond its ends.
//
// TUNING SLIDER (Nick, 2026-11-30: "give me a slider test mode to adjust"): while
// SLIDER is true, a small slider sits at the top right of a level with an ambience, so the
// level can be set by ear while playing. What it is set to is remembered in this browser
// and shown as a number; once Nick picks one it goes into the level's `volume` above and
// SLIDER goes back to false. View only: nothing here touches the simulation.

import { SETTINGS } from '../config/settings.js';
import { TEST } from '../config/testMode.js';

// (only with TEST MODE on since 2027-01-02: it sat over the level for everyone)
export const SLIDER = true;
const EASE = 1.2; // seconds to settle on a new level
const store = (id) => `oathkeepers.ambience.${id}`;
const WATER_KEY = 'riverLoop';
const WATER_VOLUME = 0.6;

export function savedVolume(id, fallback) {
  try {
    const v = parseFloat(localStorage.getItem(store(id)));
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
  } catch { return fallback; }
}

export class LevelAmbience {
  constructor(scene) {
    this.scene = scene;
    this.snd = null;
    this.level = 0;
    this.waterLevel = 0;
    this.water = null;
    const data = scene.stageData ?? {};
    this.id = data.id;
    const amb = data.ambience;
    if (amb && scene.cache.audio.exists(amb.key)) {
      this.volume = SLIDER ? savedVolume(this.id, amb.volume ?? 0.6) : (amb.volume ?? 0.6);
      this.snd = scene.sound.add(amb.key, { loop: true, volume: 0 });
    }
    this.rivers = (data.sections ?? []).filter((sec) => sec.water);
    if (this.rivers.length && scene.cache.audio.exists(WATER_KEY)) {
      this.waterVolume = SLIDER ? savedVolume('water', WATER_VOLUME) : WATER_VOLUME;
      this.water = scene.sound.add(WATER_KEY, { loop: true, volume: 0 });
    }
    if (!this.snd && !this.water) return;
    this.start = () => {
      if (this.snd && !this.snd.isPlaying) this.snd.play();
      if (this.water && !this.water.isPlaying) this.water.play();
    };
    if (scene.sound.locked) scene.sound.once('unlocked', this.start);
    else this.start();
    if (SLIDER && TEST.on && typeof document !== 'undefined') this.makeSliders(amb?.label ?? 'AMBIENCE');
    scene.events.once('shutdown', () => this.destroy());
  }

  makeSliders(label) {
    const host = document.getElementById('game') ?? document.body;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;top:8px;right:8px;z-index:50;padding:6px 10px;'
      + 'background:rgba(10,6,4,0.78);border:1px solid #7a5a2a;border-radius:6px;color:#f0d8a8;'
      + 'font:600 13px \'Source Sans 3\',Arial,sans-serif;display:flex;flex-direction:column;gap:4px;user-select:none';
    if (this.snd) box.append(this.slider(label, 'volume', this.id));
    if (this.water) box.append(this.slider('RIVER', 'waterVolume', 'water'));
    host.appendChild(box);
    this.box = box;
  }

  // one labelled slider for this[prop], remembered under store(id)
  slider(label, prop, id) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:8px';
    const name = document.createElement('span');
    name.textContent = label;
    const range = document.createElement('input');
    range.type = 'range'; range.min = '0'; range.max = '1'; range.step = '0.01';
    range.value = String(this[prop]);
    range.style.cssText = 'width:140px;cursor:pointer;accent-color:#c8902a';
    const num = document.createElement('span');
    num.style.cssText = 'min-width:34px;text-align:right';
    name.style.cssText = 'min-width:44px';
    const show = () => { num.textContent = this[prop].toFixed(2); };
    show();
    range.addEventListener('input', () => {
      this[prop] = parseFloat(range.value);
      show();
      try { localStorage.setItem(store(id), String(this[prop])); } catch { /* this session only */ }
    });
    // keep the game's keys and clicks away from the slider (and the slider from the game)
    for (const ev of ['keydown', 'keyup']) range.addEventListener(ev, (e) => { e.stopPropagation(); range.blur(); });
    range.addEventListener('change', () => range.blur());
    row.append(name, range, num);
    return row;
  }

  // 0..1: how near the middle of the screen is to running water
  waterPresence() {
    const view = this.scene.cameras.main.worldView;
    const mid = view.centerX; const reach = view.width * 1.5;
    let best = 0;
    for (const r of this.rivers) {
      const d = Math.max(0, r.x0 - mid, mid - r.x1);
      best = Math.max(best, 1 - d / reach);
    }
    return best * best;
  }

  update(delta) {
    if (!this.snd && !this.water) return;
    const s = this.scene;
    const duck = s.leaving || s.cutawayOn ? 0 : s.birthrightActive ? 0.3 : 1;
    const k = Math.min(1, Math.min(delta, 100) / 1000 / EASE);
    const gain = (SETTINGS.audio.sfx ?? 0.8) * (SETTINGS.audio.ambience ?? 1);
    try {
      if (this.snd) {
        this.level += (this.volume * duck - this.level) * k;
        this.snd.setVolume(gain * this.level);
      }
      if (this.water) {
        this.waterLevel += (this.waterVolume * duck * this.waterPresence() - this.waterLevel) * k;
        this.water.setVolume(gain * this.waterLevel);
      }
    } catch { this.destroy(); }
  }

  destroy() {
    this.box?.remove();
    this.box = null;
    if (this.start) this.scene.sound.off('unlocked', this.start);
    for (const snd of [this.snd, this.water]) { snd?.stop(); snd?.destroy(); }
    this.snd = null;
    this.water = null;
  }
}
