// guard.js — Synthesises the defence sounds (blocks, parries, ripostes, guard breaks, the
// NOTE 2026-12-19: guard-thud, parry-ring, guard-clank, guard-shatter and riposte-crunch are now REAL
// recordings made by tools/sfx-gen/guard-recorded.py (run it after this one, or keep only its output).
// unblockable warning) into assets/audio/sfx/*.wav (Nick, 2026-12-18 block/parry overhaul).
// Pure code, no samples: ours outright (free for commercial use, no credit). Seeded, so
// running it again gives the same files. They are LAYERED in game with the recorded ones
// (view/GuardFX.js, config/guardFeel.js audio), each play pitched and levelled at random.
//
//   node tools/sfx-gen/guard.js

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../assets/audio/sfx');

// mulberry32: small seeded random
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const buf = (sec) => new Float32Array(Math.round(sec * RATE));
const env = (t, attack, decay) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

function highpass(x, cutoff) {
  const rc = 1 / (2 * Math.PI * cutoff), dt = 1 / RATE, a = rc / (rc + dt);
  let py = 0, px = 0;
  for (let i = 0; i < x.length; i++) { const y = a * (py + x[i] - px); px = x[i]; py = y; x[i] = y; }
  return x;
}

function lowpass(x, cutoff) {
  const dt = 1 / RATE, a = dt / (1 / (2 * Math.PI * cutoff) + dt);
  let y = 0;
  for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); x[i] = y; }
  return x;
}

// A clipped saw hum. pitch(t) in Hz; amp(t) the envelope.
function buzz(out, { pitch, amp, drive = 3, wobble = 6, r }) {
  let ph = 0, ph2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const f = pitch(t) * (1 + 0.04 * Math.sin(2 * Math.PI * wobble * t) + 0.02 * (r() - 0.5));
    ph = (ph + f / RATE) % 1;
    ph2 = (ph2 + (f * 1.503) / RATE) % 1; // a detuned fifth-ish partner: rougher
    const saw = (2 * ph - 1) * 0.7 + (2 * ph2 - 1) * 0.3;
    out[i] += Math.tanh(saw * drive) * amp(t);
  }
  return out;
}

// Sparse clicks in bursts; density(t) = clicks per second.
function crackle(out, { density, amp, r, decayMs = [0.4, 3] }) {
  const tmp = new Float32Array(out.length);
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    if (r() < density(t) / RATE) {
      const len = Math.round(RATE * (decayMs[0] + r() * (decayMs[1] - decayMs[0])) / 1000);
      const a = (0.4 + r() * 0.6) * (r() < 0.5 ? -1 : 1);
      for (let k = 0; k < len * 4 && i + k < out.length; k++) tmp[i + k] += a * (r() * 2 - 1) * Math.exp(-k / len);
    }
  }
  highpass(tmp, 1800);
  for (let i = 0; i < out.length; i++) out[i] += tmp[i] * amp(i / RATE);
  return out;
}

// The strike itself: a downward chirp and a white-noise burst.
function snap(out, { at = 0, from = 4200, to = 180, len = 0.09, gain = 1, r }) {
  const start = Math.round(at * RATE), n = Math.round(len * 3 * RATE);
  let ph = 0;
  for (let k = 0; k < n && start + k < out.length; k++) {
    const t = k / RATE;
    const f = to + (from - to) * Math.exp(-t / (len * 0.35));
    ph += (2 * Math.PI * f) / RATE;
    const e = Math.exp(-t / len);
    out[start + k] += gain * e * (Math.sign(Math.sin(ph)) * 0.45 + (r() * 2 - 1) * 0.75 * Math.exp(-t / (len * 0.4)));
  }
  return out;
}

// Low rumble for the big one: filtered noise.
function rumble(out, { at = 0, len = 1, gain = 1, cutoff = 140, r }) {
  const tmp = new Float32Array(out.length);
  const start = Math.round(at * RATE);
  for (let i = start; i < out.length; i++) tmp[i] = r() * 2 - 1;
  lowpass(lowpass(tmp, cutoff), cutoff);
  for (let i = start; i < out.length; i++) {
    const t = (i - start) / RATE;
    out[i] += tmp[i] * gain * 6 * env(t, 0.02, len * 0.4) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 7 * t));
  }
  return out;
}

function finish(x, { peak = 0.9, fadeMs = 15 } = {}) {
  highpass(x, 35);
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  const g = m ? peak / m : 1, fade = Math.round((fadeMs / 1000) * RATE);
  for (let i = 0; i < x.length; i++) {
    x[i] = Math.tanh(x[i] * g * 1.2) / Math.tanh(1.2);
    if (i > x.length - fade) x[i] *= (x.length - i) / fade;
  }
  return x;
}

function wav(name, x) {
  const data = Buffer.alloc(44 + x.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + x.length * 2, 4); data.write('WAVE', 8);
  data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
  data.write('data', 36); data.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, name), data);
  console.log(`${name}  ${(x.length / RATE).toFixed(2)}s`);
}


// a decaying sum of partials (a struck bar / bell / blade): [ratio, gain, decay s]
function partials(out, { f0, parts, at = 0, gain = 1, wobble = 0, r }) {
  const s0 = Math.round(at * RATE);
  for (const [ratio, g, dec] of parts) {
    const ph0 = r() * Math.PI * 2;
    const f = f0 * ratio * (1 + (r() - 0.5) * 0.004);
    for (let i = s0; i < out.length; i++) {
      const t = (i - s0) / RATE;
      const e = Math.exp(-t / dec) * Math.min(1, t / 0.0015);
      if (t > 0.01 && e < 1e-4) break;
      const w = 1 + wobble * Math.sin(2 * Math.PI * 5.5 * t);
      out[i] += Math.sin(ph0 + 2 * Math.PI * f * t * w) * e * g * gain;
    }
  }
  return out;
}
// a noise burst, coloured by a lowpass/highpass pair
function noise(out, { at = 0, len = 0.05, gain = 1, lp = 8000, hp = 100, attack = 0.001, decay = 0.02, r }) {
  const n = buf(len), s0 = Math.round(at * RATE);
  for (let i = 0; i < n.length; i++) n[i] = (r() * 2 - 1) * env(i / RATE, attack, decay);
  lowpass(n, lp); highpass(n, hp);
  for (let i = 0; i < n.length && s0 + i < out.length; i++) out[s0 + i] += n[i] * gain;
  return out;
}
// a pitched-down sine thump (a body / a kick drum): from -> to Hz
function thump(out, { at = 0, from = 120, to = 45, len = 0.3, gain = 1, decay = 0.09, drive = 1.5 }) {
  const s0 = Math.round(at * RATE); let ph = 0;
  for (let i = 0; i < Math.round(len * RATE) && s0 + i < out.length; i++) {
    const t = i / RATE;
    const f = to + (from - to) * Math.exp(-t / 0.035);
    ph += 2 * Math.PI * f / RATE;
    out[s0 + i] += Math.tanh(Math.sin(ph) * drive) * env(t, 0.002, decay) * gain;
  }
  return out;
}

const SOUNDS = {
  // a plain block: a heavy, wooden-iron thud up the arms, a short dull ring under it
  'guard-thud.wav': () => {
    const r = rng(21), x = buf(0.32);
    thump(x, { from: 150, to: 58, len: 0.3, gain: 1, decay: 0.07, drive: 2.2 });
    noise(x, { len: 0.06, gain: 0.55, lp: 2400, hp: 120, decay: 0.012, r });
    partials(x, { f0: 310, parts: [[1, 0.25, 0.05], [2.41, 0.14, 0.035], [3.9, 0.08, 0.02]], gain: 0.8, r });
    return finish(x, { peak: 0.92 });
  },
  // the parry: a bright ringing blade-bell, inharmonic, with a hard click on the front
  'parry-ring.wav': () => {
    const r = rng(33), x = buf(1.2);
    noise(x, { len: 0.02, gain: 0.12, lp: 12000, hp: 2500, decay: 0.004, r });
    partials(x, { f0: 1180, parts: [[1, 0.55, 0.42], [1.006, 0.35, 0.5], [2.76, 0.32, 0.26], [5.4, 0.2, 0.12], [8.93, 0.1, 0.06], [0.5, 0.18, 0.3]], wobble: 0.0015, r });
    return finish(x, { peak: 0.85, fadeMs: 60 });
  },
  // the riposte: a crunching, heavy finisher blow (sub punch + bone crack + grit)
  'riposte-crunch.wav': () => {
    const r = rng(45), x = buf(0.5);
    thump(x, { from: 180, to: 42, len: 0.45, gain: 1.2, decay: 0.12, drive: 3.5 });
    for (let k = 0; k < 7; k++) noise(x, { at: 0.004 + k * 0.009 + r() * 0.006, len: 0.02, gain: 0.7 - k * 0.07, lp: 6500, hp: 900, decay: 0.004, r });
    noise(x, { at: 0.0, len: 0.14, gain: 0.45, lp: 1800, hp: 200, decay: 0.04, r });
    return finish(x, { peak: 0.95 });
  },
  // a hero's blow on an enemy's raised guard: dull, clanky, damped, going nowhere
  'guard-clank.wav': () => {
    const r = rng(57), x = buf(0.3);
    noise(x, { len: 0.03, gain: 0.7, lp: 3500, hp: 300, decay: 0.006, r });
    partials(x, { f0: 420, parts: [[1, 0.5, 0.06], [2.32, 0.4, 0.045], [4.25, 0.25, 0.03], [6.1, 0.12, 0.018]], r });
    thump(x, { from: 140, to: 90, len: 0.12, gain: 0.35, decay: 0.03, drive: 1.2 });
    return finish(x, { peak: 0.85 });
  },
  // a guard caving: a sharp splintering crack, glassy shards ringing off, a low stagger thump
  'guard-shatter.wav': () => {
    const r = rng(69), x = buf(0.9);
    for (let k = 0; k < 14; k++) noise(x, { at: k * 0.006 + r() * 0.012, len: 0.03, gain: 0.9 * Math.exp(-k / 6), lp: 11000, hp: 1600, decay: 0.005, r });
    for (let k = 0; k < 6; k++) partials(x, { f0: 2200 + r() * 2600, at: 0.01 + r() * 0.08, parts: [[1, 0.18, 0.09], [2.7, 0.08, 0.05]], r });
    thump(x, { at: 0.03, from: 110, to: 38, len: 0.6, gain: 1.1, decay: 0.16, drive: 2.5 });
    return finish(x, { peak: 0.95, fadeMs: 40 });
  },
  // the Mage's ward taking a blow: a resonant arcane pulse, a swell and a shimmer
  'arcane-pulse.wav': () => {
    const r = rng(81), x = buf(0.7);
    let ph = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / RATE;
      const f = 180 + 90 * Math.exp(-t / 0.05);
      ph += 2 * Math.PI * f / RATE;
      const am = 1 + 0.35 * Math.sin(2 * Math.PI * 23 * t);
      x[i] += (Math.sin(ph) + 0.5 * Math.sin(ph * 2.01) + 0.25 * Math.sin(ph * 3.02)) * env(t, 0.006, 0.17) * am * 0.6;
    }
    partials(x, { f0: 880, parts: [[1, 0.2, 0.3], [1.5, 0.15, 0.25], [2.25, 0.1, 0.2]], wobble: 0.004, at: 0.01, r });
    noise(x, { len: 0.03, gain: 0.25, lp: 5000, hp: 1500, decay: 0.008, r });
    return finish(x, { peak: 0.85, fadeMs: 50 });
  },
  // an unblockable wind-up: two clashing bell tones falling, a warning you can't miss
  'warn-chime.wav': () => {
    const r = rng(93), x = buf(1.0);
    partials(x, { f0: 1480, parts: [[1, 0.5, 0.35], [1.059, 0.45, 0.35], [2.9, 0.12, 0.15]], wobble: 0.003, r });
    partials(x, { f0: 990, at: 0.13, parts: [[1, 0.55, 0.45], [1.059, 0.45, 0.45], [2.9, 0.1, 0.2]], wobble: 0.003, r });
    thump(x, { at: 0.13, from: 90, to: 55, len: 0.4, gain: 0.35, decay: 0.15 });
    return finish(x, { peak: 0.8, fadeMs: 80 });
  },
};

for (const [name, make] of Object.entries(SOUNDS)) wav(name, make());
