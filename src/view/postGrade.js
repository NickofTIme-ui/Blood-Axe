// postGrade.js — One full-screen pass over the fight (Nick, 2026-12-11, fidelity option 3):
//   * glow: only what's really bright (fire, lanterns, magic, sparks) bleeds a soft halo
//     into the air round it; everything darker is left exactly as painted
//   * a gentle colour grade per level (data below) so each level has its own air: warm
//     smoke in the village, damp green-grey in the wood, cold blue up the ascent...
//     Kept SUBTLE on purpose: a strong red filter was tried before and Nick rejected it.
//   * a contrast-adaptive sharpen and a hair of grain (Nick, 2026-12-22): softer art reads
//     crisper, and smoke and fog don't band
//   * the air wavering over fires, and a small ripple out from a heavy blow (Nick, 2026-12-22;
//     view/LevelAir.js says where: `heat` and `shock` on the pass)
//   * light thrown by spells (view/SpellLight.js: `lights` on the pass) on everything round them
//   * a soft vignette that settles the eye on the middle of the lane
// Arena camera only (the HUD, title and cutaway scenes are untouched). WebGL only; on the
// canvas renderer nothing changes. ?nofx in the address turns it off (to compare).

import { SETTINGS } from '../config/settings.js';

const PIPE = 'OathGrade';

const FRAG = `
#define SHADER_NAME OATH_GRADE_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uPx;        // one glow step, in texture coordinates
uniform float uBloom;    // glow strength
uniform float uThresh;   // brightness where glow starts
uniform float uSat;
uniform float uContrast;
uniform vec3 uGain;
uniform vec3 uLift;
uniform float uVig;
uniform float uSharp;    // sharpening, 0 = none
uniform vec4 uHeat[4];   // fires: middle x, foot y, half width, height, in shares of the screen (y down)
uniform vec4 uHeatK;     // how hard each one wavers
uniform vec4 uShock;     // a blow's ripple: x, y, radius, strength (0 = none)
uniform vec2 uAspect;    // screen width over height, and time
uniform vec4 uLit[4];    // spell lights (view/SpellLight.js): x, y (shares, y down), reach (share of height), strength
uniform vec3 uLitC[4];   // and their colours
varying vec2 outTexCoord;

// where the picture is really read from at this pixel, once the hot air has bent it
vec2 bend(vec2 uv) {
  vec2 p = vec2(uv.x, 1.0 - uv.y);
  float hot = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 h = uHeat[i];
    float up = (h.y - p.y) / max(h.w, 0.001);
    float side = 1.0 - smoothstep(0.25, 1.0, abs(p.x - h.x) / max(h.z, 0.001));
    hot = max(hot, uHeatK[i] * side * smoothstep(0.0, 0.12, up) * (1.0 - smoothstep(0.35, 1.0, up)));
  }
  vec2 off = vec2(0.0);
  if (hot > 0.0) {
    off.x = (sin(p.y * 95.0 + uAspect.y * 5.1) + 0.6 * sin(p.y * 173.0 + uAspect.y * 7.7 + p.x * 40.0)) * 0.00075 * hot;
    off.y = sin(p.x * 120.0 + p.y * 60.0 + uAspect.y * 6.3) * 0.0008 * hot;
  }
  if (uShock.w > 0.0) {
    vec2 d = (p - uShock.xy) * vec2(uAspect.x, 1.0);
    float r = length(d);
    float ring = (r - uShock.z) / 0.028;
    d = d / max(r, 0.0001) * exp(-ring * ring) * uShock.w * 0.0075;
    off -= vec2(d.x / uAspect.x, -d.y);
  }
  return clamp(uv + off, 0.0, 1.0);
}

vec3 bright(vec2 uv) {
  vec3 c = texture2D(uMainSampler, uv).rgb;
  float l = max(c.r, max(c.g, c.b));
  return c * smoothstep(uThresh, 1.0, l);
}

void main() {
  vec2 uv = bend(outTexCoord);
  vec4 src = texture2D(uMainSampler, uv);
  vec3 c = src.rgb;
  // sharpen: each pixel pushed away from its four neighbours, most where the detail is soft
  // and hardly at all at a hard edge, so outlines never grow a halo (contrast-adaptive)
  vec2 px = uPx;
  vec3 n = texture2D(uMainSampler, uv + vec2(0.0, px.y)).rgb;
  vec3 s = texture2D(uMainSampler, uv - vec2(0.0, px.y)).rgb;
  vec3 e = texture2D(uMainSampler, uv + vec2(px.x, 0.0)).rgb;
  vec3 w = texture2D(uMainSampler, uv - vec2(px.x, 0.0)).rgb;
  vec3 mn = min(c, min(min(n, s), min(e, w)));
  vec3 mx = max(c, max(max(n, s), max(e, w)));
  vec3 k = -0.2 * uSharp * sqrt(clamp(min(mn, 1.0 - mx) / max(mx, vec3(0.001)), 0.0, 1.0));
  c = clamp((c + (n + s + e + w) * k) / (1.0 + 4.0 * k), 0.0, 1.0);
  // glow: two rings of taps round the pixel (12 + 12), the far ring weaker
  vec3 g = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5235988;
    vec2 d = vec2(cos(a), sin(a));
    g += bright(uv + d * uPx * 5.0) * 0.6;
    g += bright(uv + d.yx * vec2(1.0, -1.0) * uPx * 14.0) * 0.4;
  }
  // spell light: what's painted round a fireball or a bolt shows lit in its colour (the
  // picture brightened by it, so wall and floor keep their own detail), a breath of it added
  // so even black stone takes a little
  vec3 lit = vec3(0.0);
  float fire = 0.0; // how near a warm spell light this is
  vec2 lp = vec2(outTexCoord.x, 1.0 - outTexCoord.y);
  for (int i = 0; i < 4; i++) {
    vec4 L = uLit[i];
    if (L.w <= 0.0) continue;
    vec2 d = (lp - L.xy) * vec2(uAspect.x, 1.25);
    float f = 1.0 - smoothstep(0.0, L.z, length(d));
    lit += uLitC[i] * L.w * f * f;
    if (uLitC[i].r > uLitC[i].b) fire = max(fire, smoothstep(0.35, 0.8, f) * min(1.0, L.w * 2.0));
  }
  // (the glow is held back there: laid over painted fire it filled the darks in and left flat
  // red and yellow where the painting has a hundred tongues of flame, Nick 2027-01-02)
  c += uBloom * (1.0 - 0.85 * fire) * g / 12.0;
  // (not on the fire itself: lit by its own light the painted flame blew out to flat
  // neon yellow and lost its detail, Nick 2026-12-27 "it looks cartoonish")
  lit *= 1.0 - 0.85 * smoothstep(0.42, 0.85, max(c.r, max(c.g, c.b)));
  c = c * (1.0 + lit) + lit * 0.05;
  // grade
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  c = c * uGain + uLift * (1.0 - c);
  // vignette (wider than tall, like the screen)
  vec2 q = (outTexCoord - 0.5) * vec2(1.0, 0.8);
  c *= 1.0 - uVig * smoothstep(0.32, 0.72, length(q));
  // a grain finer than one step of colour, so smoke and fog fade without bands
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  c += grain / 255.0;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), src.a);
}
`;

// Per level. sat / contrast around 1; gain multiplies, lift raises the shadows (r, g, b).
export const GRADES = {
  default: { bloom: 0.88, thresh: 0.64, sat: 1.03, contrast: 1.04, gain: [1, 1, 1], lift: [0, 0, 0], vig: 0.2 },
  village: { bloom: 0.96, thresh: 0.64, sat: 1.05, contrast: 1.06, gain: [1.02, 1.0, 0.97], lift: [0.004, 0.002, 0.0], vig: 0.21 },   // burning: warm smoke
  wood: { bloom: 0.8, thresh: 0.66, sat: 0.95, contrast: 1.05, gain: [0.97, 1.0, 1.0], lift: [0.0, 0.008, 0.012], vig: 0.22 },     // rain, damp green-grey
  gallows: { bloom: 0.8, thresh: 0.66, sat: 0.95, contrast: 1.05, gain: [0.97, 1.0, 1.0], lift: [0.0, 0.008, 0.012], vig: 0.22 },
  mine: { bloom: 1.04, thresh: 0.62, sat: 1.0, contrast: 1.08, gain: [1.03, 1.0, 0.95], lift: [0.0, 0.0, 0.0], vig: 0.24 },         // torchlit dark, furnace glow
  ascent: { bloom: 0.8, thresh: 0.66, sat: 0.92, contrast: 1.05, gain: [0.97, 1.0, 1.04], lift: [0.0, 0.004, 0.016], vig: 0.2 },  // cold mountain air
  gates: { bloom: 0.88, thresh: 0.64, sat: 0.96, contrast: 1.07, gain: [1.0, 0.99, 0.99], lift: [0.004, 0.004, 0.008], vig: 0.21 },  // iron and stone
  practice: { bloom: 0.6, thresh: 0.72, sat: 0.92, contrast: 1.0, gain: [0.98, 1.0, 1.02], lift: [0.004, 0.006, 0.01], vig: 0.14 }, // the training yard: quiet, easy on the eyes
  keep: { bloom: 1.04, thresh: 0.62, sat: 0.9, contrast: 1.08, gain: [0.99, 0.98, 1.02], lift: [0.006, 0.0, 0.012], vig: 0.24 },    // the black keep: drained, cold
};

// How hard the finished picture is sharpened (0..1), all levels.
const SHARPEN = 0.5;

let PipeClass = null;
function pipelineClass() {
  if (PipeClass) return PipeClass;
  PipeClass = class OathGrade extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
    constructor(game) { super({ game, name: PIPE, fragShader: FRAG }); this.grade = GRADES.default; this.sharp = SHARPEN; this.heat = []; this.shock = null; this.lights = []; this.litAt = new Float32Array(16); this.litC = new Float32Array(12); this.drain = 0; this.heatAt = new Float32Array(16); }
    onPreRender() {
      const G = this.grade; const rs = SETTINGS.renderScale ?? 2;
      this.set2f('uPx', rs / 2 / this.renderer.width, rs / 2 / this.renderer.height);
      this.set1f('uBloom', G.bloom); this.set1f('uThresh', G.thresh);
      // (drain: colour leaving the world as a hero nears death, view/VitalityFX.js)
      this.set1f('uSat', G.sat * (1 - this.drain)); this.set1f('uContrast', G.contrast);
      this.set3f('uGain', ...G.gain); this.set3f('uLift', ...G.lift); this.set1f('uVig', G.vig); this.set1f('uSharp', this.sharp);
      const k = [0, 0, 0, 0]; const at = this.heatAt.fill(0);
      this.heat.forEach((h, i) => { if (i < 4) { at.set(h.slice(0, 4), i * 4); k[i] = h[4]; } });
      this.set4fv('uHeat', at); this.set4f('uHeatK', ...k); this.set4f('uShock', ...(this.shock ?? [0, 0, 0, 0]));
      const la = this.litAt.fill(0); const lc = this.litC.fill(0);
      this.lights.forEach((l, i) => { if (i < 4) { la.set(l.slice(0, 4), i * 4); lc.set(l.slice(4, 7), i * 3); } });
      this.set4fv('uLit', la); this.set3fv('uLitC', lc);
      this.set2f('uAspect', this.renderer.width / this.renderer.height, ((this.game.loop?.time ?? 0) / 1000) % 600);
    }
  };
  return PipeClass;
}

// Put the pass on a scene's main camera with the look of a level (an id from GRADES).
export function applyGrade(scene, level) {
  const r = scene.sys.game.renderer;
  if (r.type !== Phaser.WEBGL || !Phaser.Renderer?.WebGL?.Pipelines?.PostFXPipeline) return null;
  if (new URLSearchParams(location.search).has('nofx')) return null;
  if (!r.pipelines.postPipelineClasses?.has?.(PIPE)) r.pipelines.addPostPipeline(PIPE, pipelineClass());
  const cam = scene.cameras.main;
  cam.setPostPipeline(PIPE);
  const p = cam.getPostPipeline(PIPE);
  const inst = Array.isArray(p) ? p[0] : p;
  const ALIAS = { shatteredAscent: 'ascent', ironGates: 'gates', gallowsWood: 'wood', hollowMountain: 'mine', blackKeep: 'keep' };
  if (inst) inst.grade = GRADES[ALIAS[level] ?? level] ?? GRADES.default;
  return inst;
}
