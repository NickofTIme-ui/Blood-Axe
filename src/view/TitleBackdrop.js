// TitleBackdrop.js — The title painting, alive: the fire on the sword climbs, the cloak
// stirs, the lantern breathes, lightning lights the storm now and then, and embers lift off
// the blade. The loading screen shows the same picture, dark and still, so the game comes up
// out of it instead of out of a black page.
//
// The picture is assets/ui/title-oathkeepers.jpg (tools/bake-title.py: Nick's painting with
// its storm carried on to the left, under the logo and the menu). Points below are shares of
// that picture. Without WebGL it's the still painting with its embers.

import { SETTINGS } from '../config/settings.js';

export const LOGO_X = 150; // the middle of the left column: logo and menu
const PIPE = 'LivingTitle';
const EMBERS = 34;
const BLADE = { x0: 0.765, y0: 0.4, x1: 0.855, y1: 0.12 }; // the burning sword, hilt to point

const FRAG = `
#define SHADER_NAME LIVING_TITLE_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform float uTime;
uniform float uBolt;
varying vec2 outTexCoord;
varying vec4 outTint;
float zone(vec2 p, vec2 c, vec2 r) { vec2 q = (p - c) / r; return 1.0 - smoothstep(0.35, 1.0, length(q)); }
void main ()
{
  vec2 uv = outTexCoord;
  vec3 still = texture2D(uMainSampler, uv).rgb;
  // the fire: licks running up the blade; only what's painted hot moves, the steel stays put
  float fire = zone(uv, vec2(0.815, 0.2), vec2(0.15, 0.3));
  float hot = smoothstep(0.25, 0.6, still.r - still.b);
  float t = uTime;
  vec2 lick = vec2(
    sin(uv.y * 74.0 + t * 7.3 + sin(uv.x * 41.0 + t * 2.1) * 1.6) + 0.6 * sin(uv.y * 131.0 + t * 11.7),
    1.4 * sin(uv.x * 63.0 + uv.y * 38.0 + t * 5.1)) * vec2(0.0021, 0.0026);
  // the cloak: slow folds, more toward its torn hem, nothing at the shoulder
  float cloak = zone(uv, vec2(0.45, 0.76), vec2(0.17, 0.27)) * smoothstep(0.6, 0.42, uv.x) * smoothstep(0.16, 0.42, still.r - still.g);
  vec2 fold = vec2(sin(uv.x * 34.0 + t * 1.7) * 0.0011, sin(uv.x * 26.0 - t * 1.9 + uv.y * 9.0) * 0.0034);
  vec3 c = texture2D(uMainSampler, uv + lick * fire * hot + fold * cloak).rgb;
  float flick = 0.5 + 0.5 * sin(t * 9.0 + sin(t * 3.7) * 2.0);
  c *= 1.0 + fire * hot * (0.05 + 0.13 * flick);
  c += c * zone(uv, vec2(0.424, 0.287), vec2(0.075, 0.13)) * (0.1 + 0.16 * sin(t * 1.6)); // the mage's lantern
  float sky = smoothstep(0.75, 0.1, uv.y) * smoothstep(0.22, 0.5, uv.x) * (1.0 - fire * hot);
  c += (c * vec3(1.0, 1.1, 1.5) + vec3(0.02, 0.03, 0.07)) * uBolt * sky;
  gl_FragColor = vec4(c * outTint.bgr, 1.0) * outTint.a;
}
`;

// How bright the storm is, ms after a strike: a hard flash, a gap, a second one dying away.
export function boltAt(ms) {
  if (ms < 0 || ms > 900) return 0;
  if (ms < 60) return 0.85;
  if (ms < 130) return 0.12;
  if (ms < 180) return 0.6;
  return 0.6 * Math.exp(-(ms - 180) / 190);
}

export class TitleBackdrop {
  constructor(scene, { still = false } = {}) {
    this.scene = scene;
    const src = scene.textures.get('cover').getSourceImage();
    this.img = scene.add.image(0, 0, 'cover').setOrigin(0).setDisplaySize(SETTINGS.width, SETTINGS.height * (src.height / src.width) * (16 / 9));
    this.still = still;
    if (still) { this.img.setTint(0x6a6470); return; }
    this.t = 0;
    this.next = 2600;
    this.struck = -9999;
    this.pipe = this.pipeline();
    if (this.pipe) this.img.setPipeline(this.pipe);
    this.g = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.embers = [];
    this.update = this.update.bind(this);
    scene.events.on('update', this.update);
    scene.events.once('shutdown', () => scene.events.off('update', this.update));
  }

  pipeline() {
    const r = this.scene.sys.renderer;
    if (r.type !== Phaser.WEBGL) return null;
    try {
      if (!r.pipelines.has(PIPE)) {
        const P = class extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
          onPreRender() { this.set1f('uTime', this.time ?? 0); this.set1f('uBolt', this.bolt ?? 0); }
        };
        r.pipelines.add(PIPE, new P({ game: this.scene.sys.game, name: PIPE, fragShader: FRAG }));
      }
      return r.pipelines.get(PIPE);
    } catch (err) { console.warn('[title] still picture', err); return null; }
  }

  update(_, dt) {
    const ms = Math.min(50, dt);
    this.t += ms;
    if (this.t > this.next) { this.struck = this.t; this.next = this.t + 5200 + Math.random() * 7000; }
    if (this.pipe) { this.pipe.time = this.t / 1000; this.pipe.bolt = boltAt(this.t - this.struck); }
    // embers off the blade, climbing with the fire and going out
    const W = SETTINGS.width; const H = SETTINGS.height;
    if (this.embers.length < EMBERS && Math.random() < ms / 70) {
      const k = Math.random();
      this.embers.push({ x: (BLADE.x0 + (BLADE.x1 - BLADE.x0) * k) * W + (Math.random() - 0.5) * 46, y: (BLADE.y0 + (BLADE.y1 - BLADE.y0) * k) * H, vx: -4 - Math.random() * 16, vy: -14 - Math.random() * 30, s: 0.6 + Math.random() * 1.1, life: 0, span: 1800 + Math.random() * 2600, ph: Math.random() * 6 });
    }
    const g = this.g.clear();
    for (const e of this.embers) {
      e.life += ms;
      e.x += (e.vx + Math.sin(e.ph + e.life * 0.003) * 12) * ms / 1000;
      e.y += e.vy * ms / 1000;
      const a = Math.min(1, e.life / 200) * (1 - e.life / e.span);
      g.fillStyle(0xff5a18, 0.22 * a).fillCircle(e.x, e.y, e.s * 2.6).fillStyle(0xffc070, 0.9 * a).fillCircle(e.x, e.y, e.s);
    }
    this.embers = this.embers.filter((e) => e.life < e.span);
  }

  setAlpha(a) { this.img.setAlpha(a); return this; }
}

// The painted THE OATHKEEPERS logo, centred on (x, y).
export function titleLogo(scene, x, y, width) {
  if (!scene.textures.exists('select-logo')) return null;
  const src = scene.textures.get('select-logo').getSourceImage();
  return scene.add.image(x, y, 'select-logo').setScale(width / src.width);
}
