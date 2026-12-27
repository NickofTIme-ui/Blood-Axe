// CastFire.js — The Firebolt gathering in Rurik's free hand before he throws it (Nick,
// 2026-12-27: "the LB fireball needs art ... make it amazing and cast light from it"). View only.
//
// Through the cast's wind-up (fighterStates.js 'cast': the bolt leaves at frame `startup`) a
// painted ball of fire (FX.firecharge, ChatGPT) swells in his open hand as he draws it back,
// lighting him, the floor and the wall round him (view/SpellLight.js). On the throw it's gone:
// the flying bolt (view/ProjectileView.js) takes over from the same spot, and a puff of flame
// and light is left where it left his hand.

import { FX } from './stripImporter.js';
import { lightFlash } from '../effects/lightFlash.js';
import { FIRE_LIGHT, HEARTH_LIGHT } from './SpellLight.js';
import { DEPTH } from './depths.js';

// Where his open hand is in the two wind-up poses (data/spriteStrips.js ulricOath cast: the
// first two frames), and where the bolt sets off: forward of his middle (+ = the way he faces)
// and up off the floor, in world px.
export const CAST_HAND = [
  { x: -14, h: 74 },  // drawn back by his chest, the fire gathering
  { x: -30, h: 70 },  // coiled, the fire full
];

export class CastFire {
  constructor(scene) {
    this.scene = scene;
    this.on = new Map(); // fighter -> { img, glow, light }
  }

  update() {
    const s = this.scene;
    const seen = new Set();
    for (const v of s.views?.values() ?? []) {
      const f = v.f ?? v.fighter;
      const sp = f?.stats?.spell;
      if (!f || f.state !== 'cast' || sp?.projectile?.cut !== 'fire' || !v.sprite?.visible) continue;
      const fr = f.fsm.frame;
      if (fr >= sp.startup) continue;
      seen.add(f);
      const hearth = sp.projectile.look === 'hearthfire';
      let c = this.on.get(f);
      if (!c) {
        const P = FX.firecharge;
        c = {
          img: P ? s.add.image(0, 0, P.key, 'f0').setOrigin(0.5, 0.7) : null, // (the ball's white heart sits low in its cell: the flames lick up off it)
          glow: s.add.image(0, 0, 'soft').setTint(hearth ? 0xffc040 : 0xff7a20).setBlendMode(Phaser.BlendModes.ADD),
          light: s.spellLight?.hold({ x: f.x, z: f.z, h: 70, r: 260, k: 0.2, color: hearth ? HEARTH_LIGHT : FIRE_LIGHT, flicker: 0.22, rise: 30 }),
          hearth, t: 0,
        };
        if (hearth) c.img?.setTint(0xfff0c0);
        this.on.set(f, c);
      }
      c.t++;
      c.f = f; c.sp = sp;
      const u = Math.min(1, (fr + 1) / sp.startup);             // how far through the wind-up
      const H = CAST_HAND[u < 0.5 ? 0 : 1];
      const x = f.x + f.facing * H.x;
      const y = f.z - f.h - H.h;
      const grow = (hearth ? 1.35 : 1) * (0.45 + 0.55 * u);
      if (c.img) {
        const P = FX.firecharge;
        c.img.setFrame(`f${Math.floor((c.t * P.fps) / 60) % P.count}`).setPosition(x, y).setDepth(f.z + 0.6)
          .setScale(grow * f.facing, grow).setAlpha(Math.min(1, 0.5 + u));
      }
      c.glow.setPosition(x, y).setDepth(f.z + 0.5).setDisplaySize(70 * grow, 70 * grow).setAlpha((0.35 + 0.25 * u) * (0.85 + Math.random() * 0.15));
      c.light?.move(x, f.z, f.h + H.h).set({ k: 0.18 + 0.32 * u, r: 220 + 120 * u });
      c.at = { x, y, z: f.z };
    }
    for (const [f, c] of this.on) {
      if (seen.has(f)) continue;
      // thrown (or cut short): a puff of flame and light where it left his hand
      if (f.state === 'cast' && c.at) {
        const dir = f.facing;
        lightFlash(s, c.at.x + dir * 14, c.at.y, 16, c.hearth ? 0xffd070 : 0xff8a30, { alpha: 0.8, grow: 2.6, ms: 180, depth: DEPTH.popups - 3 });
        s.gore?.spark(c.at.x + dir * 10, c.at.z, f.h + CAST_HAND[1].h, c.hearth ? 0xffe090 : 0xffa030, 8);
        s.spellLight?.flash(c.at.x, c.at.z, f.h + CAST_HAND[1].h, { r: 340, k: 0.75, color: c.hearth ? HEARTH_LIGHT : FIRE_LIGHT, ms: 220, channel: 'castfire' });
      }
      c.img?.destroy(); c.glow.destroy(); c.light?.release(80);
      this.on.delete(f);
    }
  }

  destroy() {
    for (const c of this.on.values()) { c.img?.destroy(); c.glow.destroy(); c.light?.release(0); }
    this.on.clear();
  }
}
