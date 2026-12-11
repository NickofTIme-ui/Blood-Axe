// postGrade.js — One full-screen pass over the fight (Nick, 2026-12-11, fidelity option 3):
//   * glow: only what's really bright (fire, lanterns, magic, sparks) bleeds a soft halo
//     into the air round it; everything darker is left exactly as painted
//   * a gentle colour grade per level (data below) so each level has its own air: warm
//     smoke in the village, damp green-grey in the wood, cold blue up the ascent...
//     Kept SUBTLE on purpose: a strong red filter was tried before and Nick rejected it.
//   * a soft vignette that settles the eye on the middle of the lane
// Arena camera only (the HUD, title and cutaway scenes are untouched). WebGL only; on the
// canvas renderer nothing changes. ?nofx in the address turns it off (to compare).

import { SETTINGS } from '../config/settings.js';

const PIPE = 'OathGrade';

const FRAG = `
#define SHADER_NAME OATH_GRADE_FS
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uPx;        // one glow step, in texture coordinates
uniform float uBloom;    // glow strength
uniform float uThresh;   // brightness where glow starts
uniform float uSat;
uniform float uContrast;
uniform vec3 uGain;
uniform vec3 uLift;
uniform float uVig;
varying vec2 outTexCoord;

vec3 bright(vec2 uv) {
  vec3 c = texture2D(uMainSampler, uv).rgb;
  float l = max(c.r, max(c.g, c.b));
  return c * smoothstep(uThresh, 1.0, l);
}

void main() {
  vec2 uv = outTexCoord;
  vec4 src = texture2D(uMainSampler, uv);
  vec3 c = src.rgb;
  // glow: two rings of taps round the pixel (12 + 12), the far ring weaker
  vec3 g = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5235988;
    vec2 d = vec2(cos(a), sin(a));
    g += bright(uv + d * uPx * 5.0) * 0.6;
    g += bright(uv + d.yx * vec2(1.0, -1.0) * uPx * 14.0) * 0.4;
  }
  c += uBloom * g / 12.0;
  // grade
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uSat);
  c = (c - 0.5) * uContrast + 0.5;
  c = c * uGain + uLift * (1.0 - c);
  // vignette (wider than tall, like the screen)
  vec2 q = (uv - 0.5) * vec2(1.0, 0.8);
  c *= 1.0 - uVig * smoothstep(0.32, 0.72, length(q));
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
  keep: { bloom: 1.04, thresh: 0.62, sat: 0.9, contrast: 1.08, gain: [0.99, 0.98, 1.02], lift: [0.006, 0.0, 0.012], vig: 0.24 },    // the black keep: drained, cold
};

let PipeClass = null;
function pipelineClass() {
  if (PipeClass) return PipeClass;
  PipeClass = class OathGrade extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
    constructor(game) { super({ game, name: PIPE, fragShader: FRAG }); this.grade = GRADES.default; }
    onPreRender() {
      const G = this.grade; const rs = SETTINGS.renderScale ?? 2;
      this.set2f('uPx', rs / 2 / this.renderer.width, rs / 2 / this.renderer.height);
      this.set1f('uBloom', G.bloom); this.set1f('uThresh', G.thresh);
      this.set1f('uSat', G.sat); this.set1f('uContrast', G.contrast);
      this.set3f('uGain', ...G.gain); this.set3f('uLift', ...G.lift); this.set1f('uVig', G.vig);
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
