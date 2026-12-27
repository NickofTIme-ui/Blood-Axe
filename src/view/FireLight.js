// FireLight.js — Local fire and lantern light on painted fighters, view only.
//
// Nick's second level 1 review (2026-11-03): the fighters had the same flat light all down
// the burning street, so they looked pasted on. Each fighter near a fire gets a warm glow:
// a copy of his own frame, filled with fire colour and added on top, a touch offset toward
// the flame so the side facing it catches more. It fades with distance and flickers.
// (A copy, not a tint: the views already use tints for hits, wind-ups and co-op colours.)
//
// Light sources: the stage's fire hazards (brighter while they burst), its lanterns, and
// the big fires painted on its backdrop (`firelight` in the stage data).

import { edgeLit } from './HitFlash.js';
import { LANTERN_LOOKS } from '../data/lanternPosts.js';

const WARM = 0xff8a3a;
const lanternPostLights = (list, stage) => (list ?? []).filter((l) => LANTERN_LOOKS[l.look]).map((l) => ({ x: l.x, z: l.z, r: 200, k: 0.4, height: Math.max(0, stage.terrain?.groundAt?.(l.x, l.z) ?? 0) }));

export class FireLight {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    const d = stage.data ?? {};
    const lamp = d.lanternLight;
    this.color = lamp?.color ?? WARM;
    this.rgb = [16, 8, 0].map((q) => ((this.color >> q) & 255) / 255);
    this.lightHazards = !!d.firelight;
    this.lights = [
      ...(d.firelight ?? []).map((l) => ({ ...l })),
      ...(d.lanterns ?? []).map(({ x, z }) => ({
        x, z, r: lamp?.r ?? 160, k: lamp?.k ?? 0.45,
        // Match the ground sampled when TerrainView places the painted brazier.
        height: lamp ? Math.max(0, stage.terrain?.groundAt(x, z) ?? 0) : undefined,
      })),
      // the painted lantern posts (data/lanternPosts.js): a man walking by one is lit by it
      ...lanternPostLights(d.lanternPosts, stage),
    ];
    this.glows = new Map(); // view -> its glow copy
    this.t = 0;
  }

  // how much fire falls on a spot, and which way it comes from
  lightAt(x, z, height = 0) {
    let best = 0, dir = 0, bx = 0, bz = 0;
    const take = (lx, lz, r, k, sourceHeight) => {
      const dx = x - lx;
      if (Math.abs(dx) >= r) return;
      const dz = (z - lz) * 1.6;
      const dh = sourceHeight == null ? 0 : (height - sourceHeight) * 2;
      const dist = Math.hypot(dx, dz, dh);
      if (dist >= r) return;
      const v = k * (1 - dist / r) ** 1.5;
      if (v > best) { best = v; dir = Math.sign(dx) || 1; bx = dx; bz = z - lz; }
    };
    for (const l of this.lights) take(l.x, l.z, l.r, l.k, l.height);
    const hazards = this.lightHazards ? this.stage.hazards : null;
    for (const hz of hazards ?? []) {
      if (hz.type !== 'fire' || hz.look === 'steam') continue; // (steam gives no warm light)
      const burst = this.stage.firePhase?.(hz) === 'burst';
      take(hz.x, hz.z, burst ? 300 : 220, burst ? 1 : 0.55);
    }
    // a spell's light (view/SpellLight.js: the Firebolt, Oryn's lightning), when it's the stronger
    const sp = this.scene.spellLight?.lightAt(x, z, height);
    if (sp && sp.v > best) return sp;
    return { v: best, dir, dx: bx, dz: bz }; // (dx, dz: from the light to the spot, for view/GroundCopies.js)
  }

  update() {
    this.t += 1;
    const seen = new Set();
    const viewport = this.scene.cameras.main.worldView;
    for (const v of this.scene.views?.values() ?? []) {
      const s = v.sprite, f = v.fighter ?? v.f;
      if (!s || !f || !s.frame || !s.active) continue;
      seen.add(v);
      let g = this.glows.get(v);
      const margin = Math.abs(s.displayWidth) + 2;
      if (!s.visible || f.state === 'dead' || s.x + margin < viewport.left || s.x - margin > viewport.right) {
        g?.setVisible(false);
        continue;
      }
      const { v: light, dir, color } = this.lightAt(f.x, f.z, f.h);
      if (light < 0.02) { g?.setVisible(false); continue; }
      if (!g) {
        g = this.scene.add.image(0, 0, s.texture.key, s.frame.name).setBlendMode(Phaser.BlendModes.ADD);
        // (a rim along the side of him that faces the fire, and only a breath of it over the
        // rest: the whole man used to be washed one flat red, and Rurik's armour went with it)
        g.lit = edgeLit(this.scene, g);
        if (g.lit) g.look = { body: 0.16, edge: 1, color: [16, 8, 0].map((q) => ((this.color >> q) & 255) / 255), dir: [0, 0] };
        this.glows.set(v, g);
      }
      // (the fire's own colour, or the spell's that lights him: orange, or lightning blue-white)
      const rgb = color ?? this.rgb;
      if (g.lit) g.look.color = rgb;
      else if (g.fill !== rgb) { g.fill = rgb; g.setTintFill(Phaser.Display.Color.GetColor(rgb[0] * 255, rgb[1] * 255, rgb[2] * 255)); }
      const flicker = 0.85 + 0.15 * Math.sin(this.t * 0.23 + f.x * 0.01) * Math.sin(this.t * 0.11);
      g.setTexture(s.texture.key, s.frame.name).setVisible(true)
        .setOrigin(s.originX, s.originY).setFlip(s.flipX, s.flipY)
        .setScale(s.scaleX, s.scaleY).setRotation(s.rotation)
        .setPosition(s.x - (g.lit ? 0 : dir * 2), s.y).setDepth(s.depth + 0.001)
        .setAlpha((g.lit ? Math.min(0.95, light * 1.1) : Math.min(0.3, light * 0.3)) * flicker * s.alpha);
      if (g.lit) { g.look.dir[0] = -dir * 1.1; g.look.dir[1] = -0.45; }
    }
    for (const [v, g] of this.glows) if (!seen.has(v)) { g.destroy(); this.glows.delete(v); }
  }

  destroy() {
    for (const g of this.glows.values()) g.destroy();
    this.glows.clear();
  }
}
