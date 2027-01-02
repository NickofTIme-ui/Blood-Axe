// LivingFog.js — Fog and smoke that move like fog and smoke. View only, WebGL.
//
//   LivingFog   low fog over the whole lane, in three strips from back to front so it lies
//               round the boots of whoever stands in it. Two layers of cloud slide over each
//               other at different speeds and bend one another, so it churns and never repeats;
//               it opens round every pair of legs and closes slowly behind them.
//   risingWisp  a wisp off a grate or a fire: it climbs, curls to one side and the other,
//               spreads, and comes apart into threads.
//
// Both are one small cloud picture (made once here) read a few times by a shader, so a lane
// full of fog costs a handful of quads instead of dozens of see-through pictures.
// Level 6 has no wind (Nick, 2026-11-29): its fog churns where it lies and never drifts.
// ?nofog in the address turns the fog off (to compare).

import { SETTINGS } from '../config/settings.js';

const PIPE = 'LivingFog';
const NOISE = 'living-noise';
const HOLES = 8;

// Per theme: tint, how thick, how fast it drifts (world px a second, back layer and front).
// `clear`: how much of the ground shows bare between the banks (0.34: hardly any; the wood lay
// under one grey blanket that way, its road and the wagon's wheels washed out: 2026-12-24).
export const FOG = {
  wood: { tint: 0x9fb4c4, a: 0.42, clear: 0.5, drift: [-13, -24] },
  gallows: { tint: 0x9fb4c4, a: 0.42, clear: 0.5, drift: [-13, -24] },
  village: { tint: 0x8d6f60, a: 0.24, drift: [-9, -17] },   // smoke off the burning street
  mine: { tint: 0x8a7664, a: 0.17, drift: [4, 8] },
  ascent: { tint: 0xc3ccd6, a: 0.2, drift: [-26, -48] },    // blown up from the gorge
  gates: { tint: 0x8a807c, a: 0.2, drift: [-8, -15] },
  keep: { tint: 0x7d7792, a: 0.2, drift: [0, 0] },
};

const FRAG = `
#define SHADER_NAME LIVING_FOG_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec4 uArea;    // world x, y of the corner; width, height
uniform vec4 uMove;    // drift of the two layers (px), time (s), 0 = lane fog, 1 = wisp
uniform float uClear;
uniform vec3 uHole[${HOLES}]; // x, z, how open
varying vec2 outTexCoord;
varying vec4 outTint;
float n(vec2 p) { return texture2D(uMainSampler, fract(p)).r; }
void main ()
{
  vec2 uv = outTexCoord; // y: 0 at the top
  float a;
  if (uMove.w < 0.5) {
    vec2 w = uArea.xy + uv * uArea.zw;
    float t = uMove.z;
    vec2 bend = vec2(n(w / vec2(620.0, 260.0) + vec2(t * 0.011, t * 0.007)), n(w / vec2(540.0, 230.0) + vec2(0.4 - t * 0.009, t * 0.012))) - 0.5;
    float far = n((w - vec2(uMove.x, 0.0)) / vec2(760.0, 250.0) + bend * 0.22);
    float near = n((w - vec2(uMove.y, 0.0)) / vec2(390.0, 150.0) + bend * 0.34 + 0.37);
    float d = smoothstep(uClear, uClear + 0.46, far * 0.62 + near * 0.5);
    float open = 1.0;
    for (int i = 0; i < ${HOLES}; i++) {
      vec2 q = (w - uHole[i].xy) / vec2(62.0, 26.0) + bend * 0.7;
      open *= 1.0 - uHole[i].z * (1.0 - smoothstep(0.25, 1.35, length(q)));
    }
    float e = smoothstep(0.0, 0.42, uv.y) * smoothstep(1.0, 0.58, uv.y);
    a = d * open * e;
  } else {
    float up = 1.0 - uv.y;
    float t = uMove.z; float s = uArea.x * 0.013;
    float bow = (sin(up * 4.2 - t * 0.9 + s) * 0.11 + sin(up * 9.0 - t * 1.7 + s * 2.0) * 0.045) * up;
    float wide = 0.055 + 0.3 * up * up + 0.1 * up;
    float x = (uv.x - 0.5 - bow - 0.1 * up) / wide;
    vec2 p = vec2(uv.x * 0.8 + s, uv.y * 1.05 + t * 0.13);
    float b = n(p * 0.7 + 0.2) - 0.5;
    float c = n(p + vec2(b * 0.5 - bow, b * 0.3)) * 0.65 + n(p * 2.3 + vec2(-b, t * 0.1)) * 0.4;
    float thin = 0.24 + 0.42 * up;
    a = smoothstep(thin, thin + 0.34, c) * exp(-x * x * 1.6) * smoothstep(0.0, 0.09, up) * smoothstep(1.0, 0.45, up);
  }
  gl_FragColor = vec4(outTint.bgr, 1.0) * a * outTint.a;
}
`;

function pipeline(game) {
  return new (class LivingFogPipe extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
    constructor() { super({ game, name: PIPE, fragShader: FRAG }); this.flat = new Float32Array(HOLES * 3); }
    batchSprite(go, camera, parent) {
      const F = go.fog;
      if (!F) return;
      this.manager.set(this, go);
      this.flush();
      this.set4f('uArea', ...F.area); this.set4f('uMove', ...F.move); this.set1f('uClear', F.clear ?? 0.34);
      this.set3fv('uHole', F.holes ?? this.flat);
      super.batchSprite(go, camera, parent);
      this.flush();
    }
  })();
}

// The cloud: smooth random hills at five sizes, joining up at every edge.
function makeNoise(scene) {
  if (scene.textures.exists(NOISE)) return;
  const N = 256;
  const c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'); const img = x.createImageData(N, N);
  const v = new Float32Array(N * N);
  let k = 7919; const r = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  for (const [cells, amp] of [[4, 0.5], [8, 0.27], [16, 0.14], [32, 0.07], [64, 0.035]]) {
    const g = Array.from({ length: cells * cells }, r); const size = N / cells;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = i / size; const w = j / size; const i0 = Math.floor(u); const j0 = Math.floor(w);
      let fx = u - i0; let fy = w - j0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const at = (a, b) => g[(b % cells) * cells + (a % cells)];
      v[j * N + i] += amp * ((at(i0, j0) * (1 - fx) + at(i0 + 1, j0) * fx) * (1 - fy) + (at(i0, j0 + 1) * (1 - fx) + at(i0 + 1, j0 + 1) * fx) * fy);
    }
  }
  for (let i = 0; i < v.length; i++) { const b = Math.round(255 * Math.max(0, Math.min(1, v[i]))); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  scene.textures.addCanvas(NOISE, c);
}

export function fogReady(scene) {
  const r = scene.sys.renderer;
  if (r.type !== Phaser.WEBGL) return false;
  try {
    makeNoise(scene);
    if (!r.pipelines.has(PIPE)) r.pipelines.add(PIPE, pipeline(scene.sys.game));
    return true;
  } catch (err) { console.warn('[LivingFog] unavailable', err); return false; }
}

// A wisp with its foot at (x, y). Returns null where there's no shader (keep the old smoke).
export function risingWisp(scene, x, y, { width = 150, height = 230, depth = 0, tint = 0x8d857e, alpha = 0.5 } = {}) {
  if (!fogReady(scene)) return null;
  const img = scene.add.image(x, y, NOISE).setOrigin(0.5, 1).setDisplaySize(width, height).setDepth(depth).setTint(tint).setPipeline(PIPE);
  const area = [x, y, width, height]; const move = [0, 0, x * 0.37 % 50, 1];
  img.fog = { area, move };
  return {
    img,
    // level 0..1: how thickly it comes; ms since the last picture
    update(level, ms) { move[2] += ms / 1000; img.setAlpha(alpha * level).setVisible(level > 0.01); },
    destroy() { img.destroy(); },
  };
}

export class LivingFog {
  constructor(scene, theme) {
    this.scene = scene;
    this.F = FOG[theme];
    this.strips = [];
    this.holes = [];
    this.enabled = !!this.F && !new URLSearchParams(location.search).has('nofog') && fogReady(scene);
    if (!this.enabled) return;
    const W = SETTINGS.world;
    const top = W.floorTop - 34; const bottom = W.floorBottom + 46;
    const h = (bottom - top) / 2;
    // three strips, each half over the next: the back one behind most men, the front one over
    // everyone's boots
    for (let i = 0; i < 3; i++) {
      const y = top + (i * h) / 2;
      const img = scene.add.image(0, y, NOISE).setOrigin(0).setTint(this.F.tint).setAlpha(this.F.a * [0.85, 1, 1.1][i])
        .setDepth(y + h * 0.62).setPipeline(PIPE);
      img.fog = { area: [0, y, 1, h], move: [i * 311, i * 173, i * 40, 0], clear: this.F.clear, holes: new Float32Array(HOLES * 3) };
      this.strips.push(img);
    }
    this.width = SETTINGS.width + 160;
    for (const s of this.strips) s.setDisplaySize(this.width, h);
  }

  // (view/steady.js)
  show(on) { this.off = !on; for (const s of this.strips) s.setVisible(on); }

  update(ms) {
    if (!this.enabled || this.off) return;
    const s = this.scene; const dt = Math.min(100, ms) / 1000;
    const cam = s.cameras.main;
    const left = cam.scrollX + cam.width / 2 - this.width / 2;
    // everyone near, his gap trailing after him
    let n = 0;
    for (const v of s.views?.values() ?? []) {
      const f = v.fighter ?? v.f;
      if (!f || f.x < left - 60 || f.x > left + this.width + 60 || n >= HOLES) continue;
      const g = v.fogGap ??= { x: f.x, z: f.z, k: 0 };
      if (Math.abs(f.x - g.x) > 200) g.x = f.x;
      const e = 1 - Math.exp(-dt * 7);
      g.x += (f.x - g.x) * e; g.z += (f.z - g.z) * e;
      const air = (f.h ?? 0) - Math.max(0, f.floor ?? 0) > 30 || f.state === 'dead';
      g.k += ((air ? 0 : 0.86) - g.k) * (1 - Math.exp(-dt * 3));
      this.holes[n * 3] = g.x; this.holes[n * 3 + 1] = g.z - Math.max(0, f.floor ?? 0); this.holes[n * 3 + 2] = g.k; n++;
    }
    for (; n < HOLES; n++) this.holes[n * 3 + 2] = this.holes[n * 3] = this.holes[n * 3 + 1] = 0;
    for (const img of this.strips) {
      img.x = left;
      const F = img.fog;
      F.area[0] = left; F.area[2] = this.width;
      F.move[0] += this.F.drift[0] * dt; F.move[1] += this.F.drift[1] * dt; F.move[2] += dt;
      F.holes.set(this.holes);
    }
  }
}
