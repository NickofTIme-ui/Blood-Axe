// HitFlash.js — A blow lights a body up instead of painting it out. View only.
//
// Everyone struck used to turn solid white and blink. Now a copy of his own picture is laid
// over him as light: a thin hot edge all round him and a faint lift of his paint (it was three
// times this and washed his face and his wound pale: Nick, round 2), strongest for two ticks
// and gone in a handful more, cooling from pale gold to blood red. He keeps his
// face and his armour the whole time. On top of it he is knocked a hair the way the blow went.
//
// One place for every kind of body: the fighters' views (one sprite, or `flashParts`) and
// anything else that asks with `strike(picture)`, such as the prison wagon.

const PIPE = 'HitFlash';
const TICKS = 9;
const BODY = 0.1; // how far his paint is lifted at the blow
const EDGE_PX = 1.7; // how thick the hot edge is, in game pixels
export const SHOVE = 3; // px at the blow

// How a flash looks `t` ticks after the blow: body and edge light (0..1) and its colour.
export function flashAt(t) {
  if (t < 0 || t >= TICKS) return null;
  const k = t < 2 ? 1 : 1 - (t - 2) / (TICKS - 2);
  const hot = Math.max(0, 1 - t / 4);
  return { body: BODY * k * k, edge: 0.32 * k, color: [1, 0.3 + 0.62 * hot, 0.2 + 0.52 * hot], shove: t < 5 ? (1 - t / 5) ** 2 : 0 };
}

const FRAG = `
#define SHADER_NAME HIT_FLASH_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec4 uFrame;
uniform vec2 uStep;
uniform vec3 uCol;
uniform vec2 uK; // body, edge
uniform vec3 uDir; // toward a light: x, y in rim widths; 1 = only that side
varying vec2 outTexCoord;
varying vec4 outTint;
float a(vec2 uv) {
  vec2 i = step(uFrame.xy, uv) * step(uv, uFrame.zw);
  return texture2D(uMainSampler, uv).a * i.x * i.y;
}
void main ()
{
  vec4 t = texture2D(uMainSampler, outTexCoord);
  vec2 s = uStep; vec2 d = uStep * 0.7;
  float n = a(outTexCoord + vec2(s.x, 0.0)) + a(outTexCoord - vec2(s.x, 0.0)) + a(outTexCoord + vec2(0.0, s.y)) + a(outTexCoord - vec2(0.0, s.y))
          + a(outTexCoord + d) + a(outTexCoord - d) + a(outTexCoord + vec2(d.x, -d.y)) + a(outTexCoord + vec2(-d.x, d.y));
  float edge = (1.0 - n / 8.0) * smoothstep(0.3, 0.8, t.a);
  if (uDir.z > 0.5) {
    vec2 q = uStep * uDir.xy;
    edge = (1.0 - (a(outTexCoord + q) + a(outTexCoord + q * 0.5) + a(outTexCoord + q * 1.6)) / 3.0) * smoothstep(0.3, 0.8, t.a) * 0.5;
  }
  float l = dot(t.rgb, vec3(0.3, 0.59, 0.11));
  vec3 c = uCol * (t.a * uK.x * (0.35 + 0.9 * l) + uK.y * min(1.0, edge * 2.0));
  gl_FragColor = vec4(c, 0.0) * outTint.a;
}
`;

function pipeline(game) {
  return new (class HitFlashPipe extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
    constructor() { super({ game, name: PIPE, fragShader: FRAG }); }
    batchSprite(go, camera, parent) {
      const F = go.look;
      if (!F) return;
      this.manager.set(this, go);
      this.flush(); // (one body to a batch: the uniforms are his)
      const f = go.frame; const src = f.source;
      this.set4f('uFrame', f.u0, f.v0, f.u1, f.v1);
      this.set2f('uStep', EDGE_PX / Math.max(0.01, Math.abs(go.scaleX)) / src.width, EDGE_PX / Math.max(0.01, Math.abs(go.scaleY)) / src.height);
      this.set3f('uCol', ...F.color); this.set2f('uK', F.body, F.edge);
      const flip = (go.flipX ? -1 : 1) * (go.scaleX < 0 ? -1 : 1);
      this.set3f('uDir', F.dir ? F.dir[0] * flip : 0, F.dir ? F.dir[1] : 0, F.dir ? 1 : 0);
      super.batchSprite(go, camera, parent);
      this.flush();
    }
  })();
}

// The same light from one side only (view/FireLight.js): a picture drawn with it wears
// `look` = { body, edge, color, dir: [x, y] toward the light }. False: no shader here.
export function edgeLit(scene, img) {
  const r = scene.sys.renderer;
  if (r.type !== Phaser.WEBGL) return false;
  try { if (!r.pipelines.has(PIPE)) r.pipelines.add(PIPE, pipeline(scene.sys.game)); } catch { return false; }
  img.setPipeline(PIPE);
  return true;
}

export class HitFlash {
  constructor(scene) {
    this.scene = scene;
    this.blows = new Map(); // fighter -> { at: the tick, was, dir }
    this.from = new WeakMap();
    this.lit = [];          // { s, at, soft }: other pictures struck
    this.pool = [];
    this.used = 0;
    const r = scene.sys.renderer;
    this.shader = r.type === Phaser.WEBGL;
    if (!this.shader) return;
    try { if (!r.pipelines.has(PIPE)) r.pipelines.add(PIPE, pipeline(scene.sys.game)); } catch (err) { this.shader = false; console.warn('[HitFlash] plain', err); }
  }

  // (which way the blow went: the world's 'hit')
  blow(e) { if (e.defender && e.dir) this.from.set(e.defender, e.dir); }

  // a blow on something that isn't a fighter; soft: only its edge catches the light
  strike(s, { soft = false } = {}) {
    const old = this.lit.find((l) => l.s === s);
    if (old) old.at = this.scene.world.frame; else this.lit.push({ s, at: this.scene.world.frame, soft });
  }

  update() {
    const now = this.scene.world.frame;
    this.used = 0;
    for (const v of this.scene.views?.values() ?? []) {
      const f = v.fighter ?? v.f;
      if (!f) continue;
      let b = this.blows.get(f);
      if (f.flash > 0 && (!b || f.flash > b.was)) { b = { at: now, dir: this.from.get(f) ?? -(f.facing || 1) }; this.blows.set(f, b); }
      if (!b) continue;
      b.was = f.flash;
      const F = flashAt(now - b.at);
      if (!F) { if (!(f.flash > 0)) this.blows.delete(f); continue; }
      const parts = v.flashParts?.() ?? [v.sprite ?? v.img];
      for (const s of parts) {
        if (!s?.active || !s.visible || !s.frame) continue;
        if (F.shove && !(f.hitstop > 6) && f.state !== 'grabbed') s.x += b.dir * SHOVE * F.shove;
        this.draw(s, F);
      }
    }
    this.lit = this.lit.filter((l) => {
      const F = flashAt(now - l.at);
      if (!F || !l.s.active) return false;
      this.draw(l.s, l.soft ? { ...F, body: F.body * 0.3, edge: F.edge * 0.7 } : F);
      return true;
    });
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].setVisible(false);
  }

  draw(s, F) {
    if (s.isCropped || s.alpha < 0.05) return;
    let o = this.pool[this.used];
    if (!o) {
      o = this.scene.add.image(0, 0, s.texture.key, s.frame.name).setBlendMode(Phaser.BlendModes.ADD);
      if (this.shader) o.setPipeline(PIPE);
      this.pool.push(o);
    }
    this.used++;
    o.look = F;
    o.setVisible(true).setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setFlip(s.flipX, s.flipY)
      .setScale(s.scaleX, s.scaleY).setRotation(s.rotation).setPosition(s.x, s.y).setDepth(s.depth + 0.002).setAlpha(s.alpha)
      .setScrollFactor(s.scrollFactorX, s.scrollFactorY);
    if (!this.shader) o.setTintFill(0xffc890).setAlpha(s.alpha * F.body);
  }
}
