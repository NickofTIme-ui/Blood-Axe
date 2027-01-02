// postGrade.js — One full-screen pass over the fight (Nick, 2026-12-11, fidelity option 3):
//   * glow: only what's really bright (fire, lanterns, magic, sparks) bleeds a soft halo
//     into the air round it; everything darker is left exactly as painted. Made on two small
//     copies of the picture (2027-01-02): a close halo and a wide one, both truly smooth, where
//     two rings of 12 dots each used to be read for every pixel on the screen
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

// the bright parts only, a quarter the size (each pixel the mean of the 4 x 4 it stands for)
const BRIGHT = `
#define SHADER_NAME OATH_BRIGHT_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uTexel;    // one pixel of the full picture
uniform float uCut;     // brightness where glow starts
varying vec2 outTexCoord;
vec3 bright(vec2 uv) {
  vec3 c = texture2D(uMainSampler, uv).rgb;
  float l = max(c.r, max(c.g, c.b));
  return c * smoothstep(uCut, 1.0, l);
}
void main() {
  vec2 d = uTexel;
  gl_FragColor = vec4((bright(outTexCoord + d) + bright(outTexCoord - d) + bright(outTexCoord + vec2(d.x, -d.y)) + bright(outTexCoord + vec2(-d.x, d.y))) * 0.25, 1.0);
}
`;
// a smooth blur one way (9 pixels' worth in 5 reads)
const BLUR = `
#define SHADER_NAME OATH_BLUR_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uDir;
varying vec2 outTexCoord;
void main() {
  vec3 c = texture2D(uMainSampler, outTexCoord).rgb * 0.227027;
  c += (texture2D(uMainSampler, outTexCoord + uDir * 1.384615).rgb + texture2D(uMainSampler, outTexCoord - uDir * 1.384615).rgb) * 0.316216;
  c += (texture2D(uMainSampler, outTexCoord + uDir * 3.230769).rgb + texture2D(uMainSampler, outTexCoord - uDir * 3.230769).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}
`;

const FRAG = `
#define SHADER_NAME OATH_GRADE_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform sampler2D uGlowNear; // the bright parts, blurred: the close halo
uniform sampler2D uGlowWide; // ...and the wide one
uniform vec2 uPx;        // one step of the sharpening, in texture coordinates
uniform float uBloom;    // glow strength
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

void main() {
  vec2 uv = bend(outTexCoord);
  vec4 src = texture2D(uMainSampler, uv);
  vec3 c = src.rgb;
  // sharpen: each pixel pushed away from its four neighbours, most where the detail is soft
  // and hardly at all at a hard edge, so outlines never grow a halo (contrast-adaptive)
  if (uSharp > 0.0) {
  vec2 px = uPx;
  vec3 n = texture2D(uMainSampler, uv + vec2(0.0, px.y)).rgb;
  vec3 s = texture2D(uMainSampler, uv - vec2(0.0, px.y)).rgb;
  vec3 e = texture2D(uMainSampler, uv + vec2(px.x, 0.0)).rgb;
  vec3 w = texture2D(uMainSampler, uv - vec2(px.x, 0.0)).rgb;
  vec3 mn = min(c, min(min(n, s), min(e, w)));
  vec3 mx = max(c, max(max(n, s), max(e, w)));
  vec3 k = -0.2 * uSharp * sqrt(clamp(min(mn, 1.0 - mx) / max(mx, vec3(0.001)), 0.0, 1.0));
  c = clamp((c + (n + s + e + w) * k) / (1.0 + 4.0 * k), 0.0, 1.0);
  }
  // glow: the close halo, and the wide one over it
  if (uBloom > 0.0) c += uBloom * (texture2D(uGlowNear, uv).rgb * 0.62 + texture2D(uGlowWide, uv).rgb * 0.55);
  // spell light: what's painted round a fireball or a bolt shows lit in its colour (the
  // picture brightened by it, so wall and floor keep their own detail), a breath of it added
  // so even black stone takes a little
  vec3 lit = vec3(0.0);
  vec2 lp = vec2(outTexCoord.x, 1.0 - outTexCoord.y);
  for (int i = 0; i < 4; i++) {
    vec4 L = uLit[i];
    if (L.w <= 0.0) continue;
    vec2 d = (lp - L.xy) * vec2(uAspect.x, 1.25);
    float f = 1.0 - smoothstep(0.0, L.z, length(d));
    lit += uLitC[i] * L.w * f * f;
  }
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
    constructor(game) {
      super({
        game, name: PIPE, fragShader: FRAG,
        shaders: [{ name: 'grade', fragShader: FRAG }, { name: 'bright', fragShader: BRIGHT }, { name: 'blur', fragShader: BLUR }],
        // the picture, then two small ones each at a quarter and at an eighth of its size
        renderTarget: [{ scale: 1 }, ...[0.25, 0.25, 0.125, 0.125].map((scale) => ({ scale, minFilter: 0 }))],
      });
      this.grade = GRADES.default; this.sharp = SHARPEN; this.glow = true; this.fine = true; /* (off: view/steady.js) */ this.heat = []; this.shock = null; this.lights = [];
      this.litAt = new Float32Array(16); this.litC = new Float32Array(12); this.drain = 0; this.heatAt = new Float32Array(16);
    }
    // (every number of the last shader's: set as it's about to be drawn with, in onDraw)
    setLook(S) {
      const G = this.grade; const rs = SETTINGS.renderScale ?? 2;
      this.set2f('uPx', rs / 2 / this.renderer.width, rs / 2 / this.renderer.height, S);
      this.set1i('uGlowNear', 1, S); this.set1i('uGlowWide', 2, S);
      this.set1f('uBloom', this.glow ? G.bloom : 0, S);
      // (drain: colour leaving the world as a hero nears death, view/VitalityFX.js)
      this.set1f('uSat', G.sat * (1 - this.drain), S); this.set1f('uContrast', G.contrast, S);
      this.set3f('uGain', ...G.gain, S); this.set3f('uLift', ...G.lift, S); this.set1f('uVig', G.vig, S); this.set1f('uSharp', this.fine ? this.sharp : 0, S);
      const k = [0, 0, 0, 0]; const at = this.heatAt.fill(0);
      if (this.fine) this.heat.forEach((h, i) => { if (i < 4) { at.set(h.slice(0, 4), i * 4); k[i] = h[4]; } });
      this.set4fv('uHeat', at, S); this.set4f('uHeatK', ...k, S); this.set4f('uShock', ...(this.shock ?? [0, 0, 0, 0]), S);
      const la = this.litAt.fill(0); const lc = this.litC.fill(0);
      this.lights.forEach((l, i) => { if (i < 4) { la.set(l.slice(0, 4), i * 4); lc.set(l.slice(4, 7), i * 3); } });
      this.set4fv('uLit', la, S); this.set3fv('uLitC', lc, S);
      this.set2f('uAspect', this.renderer.width / this.renderer.height, ((this.game.loop?.time ?? 0) / 1000) % 600, S);
    }
    onDraw(pic) {
      const [grade, bright, blur] = this.shaders;
      const [, q0, q1, e0, e1] = this.renderTargets;
      const gl = this.gl;
      if (this.glow) {
        this.set2f('uTexel', 1 / pic.width, 1 / pic.height, bright); this.set1f('uCut', this.grade.thresh, bright);
        this.bindAndDraw(pic, q0, true, false, bright);
        const smooth = (from, to, x, y) => { this.set2f('uDir', x, y, blur); this.bindAndDraw(from, to, true, false, blur); };
        smooth(q0, q1, 1 / q0.width, 0); smooth(q1, q0, 0, 1 / q0.height);        // the close halo, in q0
        smooth(q0, e0, 1.5 / e0.width, 0); smooth(e0, e1, 0, 1.5 / e0.height);    // the wide one, off it...
        smooth(e1, e0, 2.6 / e0.width, 0); smooth(e0, e1, 0, 2.6 / e0.height);    // ...in e1
      }
      this.setLook(grade);
      this.bind(grade); // (the two halos go on after it: binding forgets which pictures are on)
      this.bindTexture(q0.texture, 1); this.bindTexture(e1.texture, 2);
      this.bindAndDraw(pic, null, true, true, grade);
      for (const u of [gl.TEXTURE2, gl.TEXTURE1]) { gl.activeTexture(u); gl.bindTexture(gl.TEXTURE_2D, null); }
      gl.activeTexture(gl.TEXTURE0);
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
