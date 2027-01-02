// GroundCopies.js — Shadows and reflections made from the painted fighters themselves, view
// only (Nick, 2026-12-22, ways to improve the graphics without new art: ideas 2 and 3).
//
//   cast shadow   his own frame filled black, laid flat on the floor from his feet and leaning
//                 away from the nearest fire or lamp (the light FireLight finds), fading out
//                 toward the head. With no fire near, a fainter one from the level's sky.
//                 The soft contact pool under his feet (atmosphere.js) stays.
//   reflection    his own frame upside down under his feet: clear in the streams, the ford and
//                 the puddles (cut to the water's shape), and a faint sheen on ground that's
//                 wet all over (WET). A small shader sways it row by row, like water.
//
// Both follow whatever pose is drawn this frame. WebGL only. ?noground in the address turns
// them off (to compare).

import { paintedShare } from './packedFrames.js';
import { DEPTH } from './depths.js';
import { artKey } from './levelArt.js';

// The sky's own shadow per theme: how dark, and which way it leans (radians, + to the right).
export const SKY_SHADOW = {
  default: { a: 0.6, lean: 0.35 },
  village: { a: 0.68, lean: 0.3 },   // (the whole street burns behind them)
  wood: { a: 0.6, lean: -0.45 },
  mine: { a: 0.55, lean: 0.2 },
  ascent: { a: 0.55, lean: -0.5 },
  gates: { a: 0.6, lean: 0.35 },
  keep: { a: 0.6, lean: 0.3 },
};
// Ground that's wet all over: how much of a man shows in it.
export const WET = { wood: 0.24, keep: 0.16 };
const WATER = 0.8;        // in a stream, the ford or a puddle
const FLAT = 0.5;         // how squashed a shadow lies
const LEAN_MAX = 1.1;     // radians: never quite along the floor

// Where a man's shadow falls: { a: darkness, lean, k: how it lies (+ toward the camera, - away) }.
// `light` is FireLight.lightAt's answer (v strength, dx / dz from the light to the man).
export function castFrom(light, sky) {
  if (!light || light.v < 0.04) return { a: sky.a, lean: sky.lean, k: FLAT };
  const s = Math.min(1, light.v * 2.2); // (how far the fire wins over the sky)
  const front = light.dz < -20;         // (the fire is nearer the camera: the shadow goes up the street)
  const lean = Math.max(-LEAN_MAX, Math.min(LEAN_MAX, Math.atan2(light.dx, Math.max(50, Math.abs(light.dz)))));
  return { a: sky.a + (0.85 - sky.a) * s, lean: sky.lean + (lean - sky.lean) * s, k: front && s > 0.5 ? -FLAT : FLAT };
}

// A standing picture laid flat from its feet: the ground line stays put (both feet stay joined
// to the shadow) and everything above it slides sideways by `slide` and down by `k` per pixel
// of height. A picture can only turn and stretch, so that slant is split into turn (theta),
// stretch (sx, sy), turn (phi): the picture gets the first, its container the other two.
export function layFlat(slide, k) {
  const a = 1, b = -slide, d = -k; // [a b; 0 d]
  const E = (a + d) / 2, F = (a - d) / 2, G = b / 2, H = -b / 2;
  const q = Math.hypot(E, H), r = Math.hypot(F, G);
  const a1 = Math.atan2(G, F), a2 = Math.atan2(H, E);
  return { phi: (a2 + a1) / 2, sx: q + r, sy: q - r, theta: (a2 - a1) / 2 };
}

// Fainter from his feet up: `top` at the top of his pose's whole frame, `foot` at the bottom.
function fadeUp(img, top, foot) {
  const [, y0, , y1] = paintedShare(img.frame);
  const t = top + (foot - top) * y0; const b = top + (foot - top) * y1;
  img.setAlpha(t, t, b, b);
}

const PIPE = 'WaterSway';
const FRAG = `
#define SHADER_NAME WATER_SWAY_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec2 uTexel;
uniform float uTime;
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;
void main ()
{
  float y = outTexCoord.y / uTexel.y;
  float off = sin(y * 0.13 + uTime * 2.3) * 2.2 + sin(y * 0.041 - uTime * 1.4) * 2.6;
  vec4 c = texture2D(uMainSampler, outTexCoord + vec2(off * uTexel.x, 0.0));
  // (broken into bands of light and dark, as moving water breaks a picture)
  c *= 0.8 + 0.2 * sin(y * 0.21 - uTime * 2.9);
  gl_FragColor = c * vec4(outTint.bgr * outTint.a, outTint.a);
}
`;

function swayPipeline(game) {
  class WaterSway extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
    constructor() { super({ game, name: PIPE, fragShader: FRAG }); this.texW = 0; this.texH = 0; }
    onPreRender() { this.dirty = true; }
    batchSprite(go, camera, parent) {
      // (made current first: a uniform set while another shader is bound is lost, and with no
      // picture size the shader draws nothing at all)
      this.manager.set(this, go);
      const src = go.frame.source;
      if (this.dirty || src.width !== this.texW || src.height !== this.texH) {
        this.flush();
        this.dirty = false; this.texW = src.width; this.texH = src.height;
        this.set2f('uTexel', 1 / src.width, 1 / src.height);
        this.set1f('uTime', ((this.game.loop?.time ?? 0) / 1000) % 1000);
      }
      super.batchSprite(go, camera, parent);
    }
  }
  return new WaterSway();
}

export class GroundCopies {
  // `waters`: the painted waters' outlines, [{ pts, depth }] (TerrainView.waterShapes)
  constructor(scene, stage, waters = []) {
    this.scene = scene;
    this.stage = stage;
    const theme = stage.data?.theme;
    this.sky = SKY_SHADOW[theme] ?? SKY_SHADOW.default;
    const r = scene.sys.renderer;
    this.enabled = r.type === Phaser.WEBGL && !new URLSearchParams(location.search).has('noground');
    this.casts = new Map(); // sprite -> { root, img, lean, k, a }
    this.surfaces = [];
    this.inWater = new Set(); // (the fighters standing in water this frame)
    if (!this.enabled) return;
    try { if (!r.pipelines.has(PIPE)) r.pipelines.add(PIPE, swayPipeline(scene.sys.game)); this.sway = true; } catch (err) { console.warn('[GroundCopies] sway unavailable', err); }
    if (WET[theme]) this.addSurface(null, WET[theme], DEPTH.shadows - 2);
    for (const w of waters) this.addSurface(w.pts, WATER, w.depth + 0.1);
    for (const b of stage.data?.floorBits ?? []) {
      const key = artKey('wood', b.art);
      if (!/^floor_puddle/.test(b.art) || !scene.textures.exists(key)) continue;
      const src = scene.textures.get(key).getSourceImage();
      const h = b.w * src.height / src.width;
      const cy = b.z + h * (0.5 - (b.foot ?? 0.62));
      const pts = Array.from({ length: 28 }, (_, i) => { const t = (i / 28) * Math.PI * 2; const j = 1 + 0.06 * Math.sin(t * 5 + b.x); return { x: b.x + Math.cos(t) * b.w * 0.4 * j, y: cy + Math.sin(t) * h * 0.38 * j }; });
      this.addSurface(pts, WATER, DEPTH.floor + 2.1);
    }
  }

  addSurface(pts, alpha, depth) {
    const s = this.scene;
    const root = s.add.container(0, 0).setDepth(depth);
    const S = { root, alpha, pool: [], used: 0, x0: -Infinity, x1: Infinity, y0: -Infinity, y1: Infinity };
    if (pts) {
      S.x0 = Math.min(...pts.map((p) => p.x)); S.x1 = Math.max(...pts.map((p) => p.x));
      S.y0 = Math.min(...pts.map((p) => p.y)); S.y1 = Math.max(...pts.map((p) => p.y));
      S.shape = s.make.graphics({ add: false }).fillStyle(0xffffff, 1).fillPoints(pts, true);
      root.setMask(S.shape.createGeometryMask());
    }
    this.surfaces.push(S);
  }

  // Everyone drawn on the ground this frame: { s: his picture, x, z, h: height off the floor, floor }
  *men() {
    const a = this.scene;
    for (const v of a.views?.values() ?? []) {
      const s = v.sprite ?? v.img; const f = v.fighter ?? v.f;
      if (s?.frame && f && f.state !== 'dead') yield { s, f, x: f.x, z: f.z, h: f.h ?? 0, floor: f.floor ?? 0 };
    }
    for (const c of a.npcView?.companions ?? []) {
      if (c.mode === 'ally') continue; // (already one of the fighters)
      if (c.view?.sprite?.frame) yield { s: c.view.sprite, x: c.f.x, z: c.f.z, h: c.f.h ?? 0, floor: c.f.floor ?? 0 };
    }
    for (const n of a.npcView?.story?.npcs ?? []) {
      const h = n.h ?? 0;
      // (only pictures standing on the ground: not a man on a rope, in a cage or up a tree)
      for (const s of a.npcView.views.get(n.id)?.imgs ?? []) if (Math.abs(s.y - (n.z - h)) < 14) yield { s, x: s.x, z: n.z, h, floor: 0 };
    }
  }

  update() {
    if (!this.enabled) return;
    const cam = this.scene.cameras.main.worldView;
    const seen = new Set();
    this.inWater.clear();
    for (const S of this.surfaces) S.used = 0;
    for (const m of this.men()) {
      const { s } = m;
      const half = Math.abs(s.displayWidth);
      if (!s.active || !s.visible || s.alpha < 0.05 || m.h < -1 || m.floor < -1) continue;
      if (s.x + half + 120 < cam.left || s.x - half - 120 > cam.right) continue;
      seen.add(s);
      const wet = this.reflect(m, half);
      if (wet && m.f) this.inWater.add(m.f);
      this.cast(m, wet);
    }
    for (const S of this.surfaces) for (let i = S.used; i < S.pool.length; i++) S.pool[i].setVisible(false);
    for (const [s, c] of this.casts) {
      if (seen.has(s)) continue;
      if (s.active) c.root.setVisible(false); else { c.root.destroy(); this.casts.delete(s); }
    }
  }

  cast({ s, x, z, h, floor }, inWater) {
    let c = this.casts.get(s);
    // (in water he's mirrored instead. Up on a ledge the shadow lies on its top, and is cut
    // shorter near the front edge so it never hangs out over the drop)
    let room = 1;
    if (floor > 0) {
      const b = this.stage.terrain?.blockAt?.(x, z);
      room = b ? (b.z1 - z) / (Math.abs(s.displayHeight) * 0.8) : 0;
    }
    if (inWater || room < 0.12) { c?.root.setVisible(false); return; }
    const want = castFrom(this.scene.fireLight?.lightAt(x, z, 0), this.sky);
    if (!c) {
      const img = this.scene.add.image(0, 0, s.texture.key, s.frame.name).setTint(0x000000);
      c = { root: this.scene.add.container(x, z, [img]).setDepth(DEPTH.shadows - 1), img, ...want };
      this.casts.set(s, c);
    }
    // (eased: passing from one lamp's light to the next, it swings round, never jumps)
    c.lean += (want.lean - c.lean) * 0.12; c.k += (want.k - c.k) * 0.12; c.a += (want.a - c.a) * 0.12;
    const air = Math.max(0, h - Math.max(0, floor));
    const a = c.a * s.alpha * Math.max(0.25, 1 - air / 260);
    const k = c.k > 0 ? Math.min(c.k, room) : c.k;
    const L = layFlat(Math.sin(c.lean) * 0.9 * Math.min(1, room), k);
    c.root.setVisible(true).setPosition(x, z - Math.max(0, floor)).setScale(L.sx, L.sy).setRotation(L.phi).setDepth(floor > 0 ? z - 0.5 : DEPTH.shadows - 1);
    c.img.setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setFlip(s.flipX, s.flipY)
      .setScale(s.scaleX, s.scaleY);
    fadeUp(c.img, a * 0.4, a);
    // (in the air his picture is above the ground line, so the shadow slides off with it)
    const px = s.x - x; const py = s.y - z + Math.max(0, floor);
    const cos = Math.cos(L.theta); const sin = Math.sin(L.theta);
    c.img.setPosition(px * cos - py * sin, px * sin + py * cos).setRotation(s.rotation + L.theta);
  }

  // (view/steady.js: in water he then casts no shadow either, as ever)
  showReflections(on) { this.dull = !on; for (const S of this.surfaces) S.root.setVisible(on); }

  // His picture upside down in every wet surface it reaches. True if he stands in water.
  reflect({ s, x, z, floor }, half) {
    let inWater = false;
    const tall = Math.abs(s.displayHeight);
    for (const S of this.surfaces) {
      if (s.x + half < S.x0 || s.x - half > S.x1 || z + tall < S.y0 || z > S.y1) continue;
      if (S.shape && x > S.x0 && x < S.x1 && z > S.y0 && floor <= 0 && S.alpha === WATER) inWater = inWater || S.x1 - S.x0 > 260;
      let img = S.pool[S.used++];
      if (!img) {
        img = this.scene.add.image(0, 0, s.texture.key, s.frame.name).setTint(0x9fb0ba);
        if (this.sway) img.setPipeline(PIPE);
        S.pool.push(img); S.root.add(img);
      }
      const a = S.alpha * s.alpha;
      img.setVisible(true).setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setFlip(s.flipX, s.flipY)
        .setScale(s.scaleX, -s.scaleY).setRotation(-s.rotation).setPosition(s.x, 2 * z - s.y);
      fadeUp(img, a * 0.1, a);
    }
    return inWater;
  }
}
