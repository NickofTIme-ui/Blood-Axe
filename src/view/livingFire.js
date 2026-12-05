// livingFire.js — Brings the fire painted into a picture to life on the graphics card
// (Nick, 2026-12-05: "an art trick to bring the FLAMES to life, not the cheesy thing").
//
// The painting is drawn through a shader that finds its own fire (the bright orange of the
// flames, the same test as view/PaintedFire.js firePixel) and, there only, pulls each pixel
// from a little below and to the side through two layers of noise scrolling upward. So the
// painted flames themselves rise, lick and sway: their tongues stretch up past their painted
// tips into the night and break off into wisps, gaps open and close in them, and hot bands
// travel up through them. Wood, stone, thatch and sky away from the fire are untouched.
// No new art and no copies of the picture: it's the painting, moving.
//
// WebGL only; on the canvas renderer the paintings stay still.

const PIPE = 'LivingFire';

const FRAG = `
#define SHADER_NAME LIVING_FIRE_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uTexel;   // one source pixel, in texture coordinates
uniform float uTime;
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// how much a colour is painted flame (0..1), soft-edged
float fireness(vec4 c) {
  if (c.a < 0.35) return 0.0;
  vec3 rgb = c.rgb / c.a;
  float r = smoothstep(0.55, 0.72, rgb.r);
  float g = smoothstep(0.08, 0.14, rgb.g) * (1.0 - smoothstep(0.84, 0.92, rgb.g / max(rgb.r, 0.01)));
  float b = 1.0 - smoothstep(0.36, 0.48, rgb.b / max(rgb.g, 0.01));
  return r * g * b;
}

void main ()
{
  vec2 uv = outTexCoord;
  vec4 orig = texture2D(uMainSampler, uv);
  // fire here, or just below (so the air over a flame's tip can take a tongue from it)
  float m = fireness(orig);
  for (int k = 1; k <= 7; k++) {
    float f = fireness(texture2D(uMainSampler, uv + vec2(0.0, float(k) * 3.0 * uTexel.y)));
    m = max(m, f * (1.0 - float(k) / 8.0));
  }
  vec4 color = orig;
  if (m > 0.01) {
    // in source pixels: two scales of noise flowing up, the fine one faster
    vec2 p = uv / uTexel;
    float t = uTime;
    float n1 = noise(vec2(p.x * 0.045, p.y * 0.03 + t * 1.6));
    float n2 = noise(vec2(p.x * 0.11 + 7.0, p.y * 0.08 + t * 3.4));
    float sway = noise(vec2(p.x * 0.012 + t * 0.25, p.y * 0.01)) - 0.5;
    vec2 off = vec2((n1 - 0.5) * 7.0 + sway * 6.0 + (n2 - 0.5) * 3.0, n1 * 11.0 + n2 * 5.0) * m;
    vec4 s = texture2D(uMainSampler, uv + off * uTexel);
    float fs = fireness(s);
    float fo = fireness(orig);
    if (fs > 0.02 || fo > 0.02) {
      // hot bands travelling up through it, flaring yellow at their peaks
      float heat = noise(vec2(p.x * 0.07, p.y * 0.05 + t * 2.6));
      vec3 rgb = s.rgb * (0.82 + 0.45 * heat);
      rgb += vec3(0.25, 0.16, 0.02) * smoothstep(0.7, 0.95, heat) * s.a * fs;
      vec4 lit = vec4(min(rgb, vec3(s.a)), s.a);
      if (fo < 0.02) {
        // a tongue reaching past where it was painted: thins out and breaks up toward its tip
        float wisp = smoothstep(0.35, 0.65, n2 + m * 0.45);
        lit *= fs * wisp * m;
        color = orig * (1.0 - lit.a) + lit;
      } else {
        // (inside the painted fire: only fire is pulled in, so a beam or a rafter it burns
        // round never bends: where the pull lands on wood the flame stays as painted)
        color = mix(orig, lit, fs);
      }
    }
  }
  vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);
  vec4 outc = color * texel;
  if (outTintEffect == 1.0) outc.rgb = mix(color.rgb, outTint.bgr * outTint.a, color.a);
  else if (outTintEffect == 2.0) outc = texel;
  gl_FragColor = outc;
}
`;

function makePipeline(game) {
  const Single = Phaser.Renderer.WebGL.Pipelines.SinglePipeline;
  class LivingFirePipeline extends Single {
    constructor() { super({ game, name: PIPE, fragShader: FRAG }); this.texW = 0; this.texH = 0; }
    onPreRender() { this.uniform(() => this.set1f('uTime', (this.game.loop?.time ?? 0) / 1000)); }
    // (a uniform set before the shader is current is dropped, never thrown: drawing goes on)
    uniform(set) { try { set(); } catch (err) { /* no shader bound yet */ } }
    size(w, h) {
      if (w === this.texW && h === this.texH) return;
      this.flush();
      this.texW = w; this.texH = h;
      this.uniform(() => this.set2f('uTexel', 1 / w, 1 / h));
    }
    batchSprite(go, camera, parent) {
      const src = go.frame?.source;
      if (src) this.size(src.width, src.height);
      super.batchSprite(go, camera, parent);
    }
    batchTexture(go, texture, ...rest) {
      if (texture?.width) this.size(texture.width, texture.height);
      super.batchTexture(go, texture, ...rest);
    }
  }
  return new LivingFirePipeline();
}

// Draws this painting (an image or a tile sprite) with its fire alive. Returns true if it
// took (WebGL), false on the canvas renderer (the caller can fall back).
export function livingFire(scene, display) {
  const r = scene?.sys?.renderer;
  if (!display || !r || typeof Phaser === 'undefined' || r.type !== Phaser.WEBGL || !Phaser.Renderer?.WebGL?.Pipelines?.SinglePipeline) return false;
  try {
    if (!r.pipelines.has(PIPE)) r.pipelines.add(PIPE, makePipeline(scene.sys.game));
    display.setPipeline(PIPE);
    return true;
  } catch (err) {
    console.warn('[livingFire] shader unavailable', err);
    return false;
  }
}
