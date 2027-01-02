// LevelLight.js — The level's own light on everyone in it, view only (Nick, 2026-12-22, ways to
// improve the graphics without new art: ideas 1 and 11).
//
// Every fighter is painted in the same warm studio light, so in the rainy wood or up on the
// cold ascent he looks pasted on. A copy of his own frame is laid over him that
//   * cools and dims his armour, cape and shadows toward the level's air (AIR below);
//   * leaves SKIN alone: the first try greyed the faces ("his face?"), so warm, bright, skin
//     coloured pixels keep their paint and take no rim;
//   * puts a thin rim of the sky's light on the side of him that faces it;
//   * and in the rain, a wet sheen: the bright steel and leather glisten, with drops running.
// Close to a fire the cool air gives way to the fire's own glow (view/FireLight.js).
// (A copy, not a tint or a shader on the sprite itself: the views use tints for hits and
// wind-ups, and the dyes, burns and the Mage's cloth already have their own shaders.)
// WebGL only. ?nolight in the address turns it off (to compare).

import { wholeUV } from './packedFrames.js';

const PIPE = 'LevelLight';

// Per theme: air = what the light leaves of red, green, blue; rim = the sky's light, from
// `from` (x: + right, y: + down), at strength k.
export const AIR = {
  default: { air: [0.92, 0.92, 0.95], rim: [0.8, 0.85, 1.0], from: [-0.7, -1], k: 0.43 },
  village: { air: [0.97, 0.89, 0.85], rim: [1.0, 0.62, 0.34], from: [0.7, -1], k: 0.52 },  // (the street burns behind them)
  wood: { air: [0.74, 0.85, 0.92], rim: [0.65, 0.85, 0.95], from: [-0.8, -1], k: 0.61, wet: 0.5 },
  gallows: { air: [0.78, 0.87, 0.92], rim: [0.65, 0.85, 0.95], from: [-0.8, -1], k: 0.61 },
  mine: { air: [0.92, 0.86, 0.83], rim: [1.0, 0.74, 0.46], from: [-0.5, -1], k: 0.43 },
  ascent: { air: [0.84, 0.89, 0.98], rim: [0.8, 0.9, 1.0], from: [1, -0.7], k: 0.65 },
  gates: { air: [0.89, 0.9, 0.95], rim: [0.78, 0.82, 0.95], from: [-0.6, -1], k: 0.46 },
  keep: { air: [0.86, 0.85, 0.95], rim: [0.7, 0.68, 1.0], from: [0.5, -1], k: 0.52 },
};

const RIM_PX = 1.9; // how thick the rim is, in game pixels

const FRAG = `
#define SHADER_NAME LEVEL_LIGHT_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec4 uFrame;   // the frame's corner and far corner in the sheet
uniform vec2 uHome;    // the whole pose's corner, so the wet doesn't jump from pose to pose
uniform vec2 uStep;    // one rim width toward the light, in the sheet
uniform vec2 uSize;    // the sheet's texels per game pixel, over its size
uniform vec3 uAir;
uniform vec3 uRim;
uniform float uWet;
uniform float uTime;
varying vec2 outTexCoord;
varying vec4 outTint;

vec4 tap(vec2 uv) {
  vec2 in0 = step(uFrame.xy, uv) * step(uv, uFrame.zw);
  return texture2D(uMainSampler, uv) * in0.x * in0.y;
}
// 1 = skin: warm (15 to 45 degrees of hue), neither grey nor deep red, and lit
float skin(vec4 t) {
  vec3 c = t.rgb / max(t.a, 0.01);
  float d = c.r - c.b;
  float hue = (c.g - c.b) / max(d, 0.01);
  float sat = d / max(c.r, 0.01);
  return smoothstep(0.16, 0.3, hue) * (1.0 - smoothstep(0.72, 0.86, hue))
       * smoothstep(0.14, 0.24, sat) * (1.0 - smoothstep(0.62, 0.78, sat))
       * smoothstep(0.3, 0.46, c.r) * step(0.5, t.a);
}
float hash(float n) { return fract(sin(n) * 43758.5453); }

void main ()
{
  vec4 t = texture2D(uMainSampler, outTexCoord);
  // (a face's own dark lines and shades belong to it: skin is looked for all round the pixel)
  float w = skin(t);
  vec2 q = uSize * 2.2;
  w = max(w, 0.95 * max(max(skin(tap(outTexCoord + vec2(q.x, 0.0))), skin(tap(outTexCoord - vec2(q.x, 0.0)))),
                 max(skin(tap(outTexCoord + vec2(0.0, q.y))), skin(tap(outTexCoord - vec2(0.0, q.y))))));
  w = max(w, skin(tap(outTexCoord - uStep * 2.5)));
  vec3 m = mix(uAir, vec3(1.0), w);
  float low = min(m.r, min(m.g, m.b));
  // the rim: where the picture ends within a step toward the light
  float open = 1.0 - 0.5 * (tap(outTexCoord + uStep).a + tap(outTexCoord + uStep * 0.5).a);
  // (it lights the paint that's there: a glint on steel, a faint edge on dark hair and cloth,
  // never a pale line round him)
  float l = dot(t.rgb, vec3(0.3, 0.59, 0.11));
  vec3 add = uRim * (0.12 + 0.88 * smoothstep(0.08, 0.5, l)) * open * smoothstep(0.55, 0.95, t.a) * (1.0 - w);
  // wet: what's bright glistens, brighter where a run of water slides down it
  if (uWet > 0.0) {
    vec2 p = (outTexCoord - uHome) / uSize;
    float col = floor(p.x / 3.0);
    float run = fract(p.y / 46.0 - uTime * (0.35 + 0.4 * hash(col)) + hash(col + 7.0));
    float drop = smoothstep(0.82, 1.0, run) * step(0.55, hash(col + 3.0));
    add += vec3(0.75, 0.88, 1.0) * uWet * smoothstep(0.22, 0.5, l) * (1.0 - smoothstep(0.45, 0.72, l)) * (0.16 + 0.6 * drop) * (1.0 - 0.8 * w) * t.a;
  }
  // laid over him: dims what's there to the darkest channel, then gives the others back
  gl_FragColor = vec4(t.rgb * (m - low) + add, t.a * (1.0 - low)) * outTint.a;
}
`;

function lightPipeline(game) {
  class LevelLightPipe extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
    constructor() { super({ game, name: PIPE, fragShader: FRAG }); }
    batchSprite(go, camera, parent) {
      const L = go.light;
      if (!L) return;
      // (made current before any uniform is set, and one man to a batch: the uniforms are his)
      this.manager.set(this, go);
      this.flush();
      const f = go.frame; const src = f.source;
      const sx = Math.max(0.01, Math.abs(go.scaleX)) * src.width; const sy = Math.max(0.01, Math.abs(go.scaleY)) * src.height;
      const face = (go.flipX ? -1 : 1) * (go.scaleX < 0 ? -1 : 1);
      this.set4f('uFrame', f.u0, f.v0, f.u1, f.v1);
      const home = wholeUV(f); this.set2f('uHome', home[0], home[1]);
      this.set2f('uSize', 1 / sx, 1 / sy);
      this.set2f('uStep', (L.from[0] * face * RIM_PX) / sx, (L.from[1] * RIM_PX) / sy);
      this.set3f('uAir', ...L.air); this.set3f('uRim', ...L.rim);
      this.set1f('uWet', L.wet); this.set1f('uTime', ((this.game.loop?.time ?? 0) / 1000) % 1000);
      super.batchSprite(go, camera, parent);
      this.flush();
    }
  }
  return new LevelLightPipe();
}

// The light on one man: the level's air, given back toward plain paint by a fire near him
// (fire 0..1) and by whatever fades the whole effect (k 0..1).
export function lightOn(A, fire = 0, k = 1) {
  const air = Math.max(0, 1 - fire * 1.3) * k;
  return { air: A.air.map((v) => 1 - (1 - v) * air), rim: A.rim.map((v) => v * A.k * k), from: A.from, wet: (A.wet ?? 0) * k };
}

export class LevelLight {
  constructor(scene, stage) {
    this.scene = scene;
    this.A = AIR[stage.data?.theme] ?? AIR.default;
    const r = scene.sys.renderer;
    this.enabled = r.type === Phaser.WEBGL && !new URLSearchParams(location.search).has('nolight');
    this.over = new Map(); // sprite -> its lit copy
    if (!this.enabled) return;
    try { if (!r.pipelines.has(PIPE)) r.pipelines.add(PIPE, lightPipeline(scene.sys.game)); } catch (err) { this.enabled = false; console.warn('[LevelLight] unavailable', err); }
  }

  // (view/steady.js)
  show(on) { this.off = !on; if (!on) for (const o of this.over.values()) o.setVisible(false); }

  update() {
    if (!this.enabled || this.off) return;
    const a = this.scene;
    const cam = a.cameras.main.worldView;
    const seen = new Set();
    const put = (s, f, x, z, h, dead) => {
      if (!s?.active || !s.frame || seen.has(s)) return;
      seen.add(s);
      let o = this.over.get(s);
      const half = Math.abs(s.displayWidth);
      // (not over a burn's char, or a picture that's being cut away)
      const shows = s.visible && s.alpha > 0.05 && !f?.burn && !s.isCropped && s.tintFill !== true
        && s.x + half > cam.left && s.x - half < cam.right;
      if (!shows) { o?.setVisible(false); return; }
      if (!o) {
        o = a.add.image(0, 0, s.texture.key, s.frame.name).setPipeline(PIPE);
        o.k = 1;
        this.over.set(s, o);
      }
      // (the Mage's robe streams as he glides, off this copy's edges: it thins out then.
      // A dead man's eases off, so nothing jumps when his body is handed on)
      const want = dead ? 0 : s.cloth ? Math.max(0.35, 1 - s.cloth.wind * 0.12) : 1;
      o.k += (want - o.k) * 0.08;
      const fire = a.fireLight?.lightAt(x, z, h).v ?? 0;
      o.light = lightOn(this.A, fire, o.k);
      o.setVisible(o.k > 0.02).setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setFlip(s.flipX, s.flipY)
        .setScale(s.scaleX, s.scaleY).setRotation(s.rotation).setPosition(s.x, s.y).setDepth(s.depth + 0.0005).setAlpha(s.alpha)
        .setScrollFactor(s.scrollFactorX, s.scrollFactorY);
      o.mask = s.mask;
    };
    for (const v of a.views?.values() ?? []) {
      const f = v.fighter ?? v.f;
      if (f) put(v.sprite ?? v.img, f, f.x, f.z, f.h ?? 0, f.state === 'dead');
    }
    for (const c of a.npcView?.companions ?? []) if (c.mode !== 'ally' && c.f) put(c.view?.sprite, c.f, c.f.x, c.f.z, c.f.h ?? 0);
    for (const n of a.npcView?.story?.npcs ?? []) for (const s of a.npcView.views.get(n.id)?.imgs ?? []) put(s, null, s.x, n.z, n.h ?? 0);
    for (const [s, o] of this.over) {
      if (seen.has(s)) continue;
      if (s.active) o.setVisible(false); else { o.destroy(); this.over.delete(s); }
    }
  }
}
