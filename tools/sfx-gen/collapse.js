// collapse.js — HOLLOW MOUNTAIN's collapse (level 3, the chase): the roar of the mountain
// coming down behind you, the crack as it starts, and the crush of a man it takes. Pure code,
// no samples: ours outright (free for commercial use, no credit). Seeded.
//
//   node tools/sfx-gen/collapse.js     -> assets/audio/sfx/collapse-*.wav

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../assets/audio/sfx');

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const buf = (sec) => new Float32Array(Math.round(sec * RATE));

// a resonant band-pass (state-variable filter) whose centre can move: wind whistling in rock
function bandSweep(x, centre, q, r) {
  let low = 0, band = 0; const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const f = 2 * Math.sin(Math.PI * Math.min(0.24, centre(i / RATE) / RATE));
    low += f * band; const high = x[i] - low - q * band; band += f * high;
    out[i] = band;
  }
  return out;
}
function lowpass(x, cutoff) {
  const dt = 1 / RATE; let y = 0;
  for (let i = 0; i < x.length; i++) { const c = typeof cutoff === 'function' ? cutoff(i / RATE) : cutoff; const a = dt / (1 / (2 * Math.PI * c) + dt); y += a * (x[i] - y); x[i] = y; }
  return x;
}
const noise = (n, r) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; };
// slow smooth random wobble (sum of a few sines), the same at both ends of a loop of `len`
const wobble = (len, r, k = 4) => { const p = Array.from({ length: k }, (_, i) => [Math.ceil(1 + r() * 3) * (i + 1), r() * 6.28, 0.5 / (i + 1)]); return (t) => p.reduce((s, [n, ph, a]) => s + a * Math.sin(2 * Math.PI * n * t / len + ph), 0); };
const norm = (x, peak) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= peak / (m || 1); return x; };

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

const SOUNDS = {
  // a 10 s bed of the mountain coming down: a deep grinding roar, the rock pouring, and
  // cracks of stone splitting in it (loops seamlessly)
  'collapse-rumble.wav': () => {
    const L = 10, r = rng(71), n = Math.round(L * RATE);
    const deep = lowpass(lowpass(noise(n, r), 90), 120);
    const pour = lowpass(noise(n, r), 700);
    const swell = wobble(L, r, 5), grind = wobble(L, r, 3);
    const x = buf(L);
    for (let i = 0; i < n; i++) {
      const t = i / RATE; const s = 0.75 + 0.25 * swell(t);
      x[i] = deep[i] * 9 * s + pour[i] * 0.55 * (0.6 + 0.4 * grind(t)) + Math.sin(2 * Math.PI * 38 * t) * 0.18 * s;
    }
    // stones cracking and thudding in the fall
    for (let k = 0; k < 34; k++) {
      const at = Math.round(r() * (n - RATE * 0.5)); const big = r() < 0.35;
      const len = Math.round((big ? 0.35 : 0.08) * RATE);
      const hit = lowpass(noise(len, r), big ? 300 : 1800);
      for (let j = 0; j < len; j++) x[at + j] += hit[j] * (big ? 3.2 : 1.1) * Math.exp(-j / (len * 0.22)) * (0.4 + r() * 0.2);
    }
    const F = RATE;
    for (let i = 0; i < F; i++) { const a = i / F; x[i] = x[i] * a + x[n - F + i] * (1 - a); }
    return norm(x.subarray(0, n - F), 0.7);
  },
  // the wall coming on: a crack like the mountain splitting, then the roar of it falling
  'collapse-start.wav': () => {
    const L = 2.6, r = rng(83), n = Math.round(L * RATE), x = buf(L);
    const crack = lowpass(noise(Math.round(0.25 * RATE), r), 3000);
    for (let j = 0; j < crack.length; j++) x[j] += crack[j] * 1.6 * Math.exp(-j / 1800);
    const roar = lowpass(noise(n, r), (t) => 160 + 600 * Math.exp(-t * 1.2));
    for (let i = 0; i < n; i++) { const t = i / RATE; const e = Math.min(1, t / 0.08) * Math.exp(-Math.max(0, t - 0.4) / 0.9); x[i] += roar[i] * 3 * e + Math.sin(2 * Math.PI * (44 - 8 * t) * t) * 0.6 * e; }
    return norm(x, 0.95);
  },
  // a man taken by the falling rock: a crushing slam of stone, bone giving, a wet burst
  'collapse-crush.wav': () => {
    const L = 1.4, r = rng(97), x = buf(L);
    const slam = lowpass(noise(Math.round(0.9 * RATE), r), 220);
    for (let j = 0; j < slam.length; j++) { const t = j / RATE; x[j] += slam[j] * 5 * Math.exp(-t / 0.16) + Math.sin(2 * Math.PI * (70 - 40 * t) * t) * 0.9 * Math.exp(-t / 0.2); }
    // bones: a run of sharp snaps
    for (let k = 0; k < 6; k++) { const at = Math.round((0.01 + k * 0.022 + r() * 0.01) * RATE); for (let j = 0; j < 500; j++) x[at + j] += (r() * 2 - 1) * Math.exp(-j / 70) * 0.9; }
    // the wet burst
    const wet = bandSweep(noise(Math.round(0.6 * RATE), r), (t) => 500 - 300 * t, 0.2, r);
    const at = Math.round(0.03 * RATE);
    for (let j = 0; j < wet.length; j++) { const t = j / RATE; x[at + j] += wet[j] * 1.4 * Math.exp(-t / 0.15); }
    return norm(x, 0.95);
  },
};

for (const [name, make] of Object.entries(SOUNDS)) wav(name, make());
