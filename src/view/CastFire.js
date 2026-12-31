// CastFire.js — The Firebolt gathering on Rurik's sword before he drives it out (Nick,
// 2026-12-27: "the LB fireball needs art ... make it amazing and cast light from it"). View only.
//
// Through the cast's wind-up (fighterStates.js 'cast': the bolt leaves at frame `startup`) a
// painted ball of fire (FX.firecharge, ChatGPT) swells on the blade near its point as he draws it back (Nick: "the fireball comes from the sword"),
// lighting him, the floor and the wall round him (view/SpellLight.js). On the throw it's gone:
// the flying bolt (view/ProjectileView.js) takes over from the same spot, and a puff of flame
// and light is left at the sword's point.

import { FX } from './stripImporter.js';
import { lightFlash } from '../effects/lightFlash.js';
import { FIRE_LIGHT, HEARTH_LIGHT } from './SpellLight.js';
import { DEPTH } from './depths.js';

// Where the sword is in his cast poses (data/spriteStrips.js cast, the old painted sheet that Nick
// likes: "the animation was already good"), as shares of the cell (0..1 across, 0..1 down): the
// fire gathers along the blade near its point while he winds up, and leaves from the point on
// the drive. Keyed by the sheet's pose number.
export const CAST_BLADE = {
  0: { hilt: [0.48, 0.56], tip: [0.60, 0.40] },
  1: { hilt: [0.442, 0.552], tip: [0.728, 0.417] }, // drawn back, blade up behind his shoulder
  2: { hilt: [0.51, 0.56], tip: [0.288, 0.4625] }, // coiled overhead, point back
  3: { hilt: [0.575, 0.681], tip: [0.875, 0.681] },   // driven out point-first: the bolt leaves here
  4: { hilt: [0.688, 0.638], tip: [0.964, 0.656] },
};
const ALONG = 0.8; // how far up the blade the fire sits (0 hilt, 1 point)

// a point on the blade in world px (x, screen y), from the sprite as it's drawn this frame
export function castBladePoint(sprite, pose, along = ALONG) {
  const B = CAST_BLADE[pose] ?? CAST_BLADE[1];
  const u = B.hilt[0] + (B.tip[0] - B.hilt[0]) * along;
  const v = B.hilt[1] + (B.tip[1] - B.hilt[1]) * along;
  const flip = (sprite.flipX ? -1 : 1) * Math.sign(sprite.scaleX || 1);
  return {
    x: sprite.x + (u - sprite.originX) * Math.abs(sprite.displayWidth) * flip,
    y: sprite.y + (v - sprite.originY) * Math.abs(sprite.displayHeight),
  };
}
const poseOf = (sprite, u) => {
  const m = /^f(\d+)$/.exec(sprite.frame?.name ?? '');
  const i = m ? +m[1] : NaN;
  return CAST_BLADE[i] ? i : (u < 0.5 ? 1 : 2);
};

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
      const P0 = castBladePoint(v.sprite, poseOf(v.sprite, u));
      const x = P0.x, y = P0.y;
      const lift = f.z - y;                                     // its height off his floor line
      const grow = (hearth ? 1.35 : 1) * (0.45 + 0.55 * u);
      if (c.img) {
        const P = FX.firecharge;
        c.img.setFrame(`f${Math.floor((c.t * P.fps) / 60) % P.count}`).setPosition(x, y).setDepth(f.z + 0.6)
          .setScale(grow * f.facing, grow).setAlpha(Math.min(1, 0.5 + u));
      }
      c.glow.setPosition(x, y).setDepth(f.z + 0.5).setDisplaySize(70 * grow, 70 * grow).setAlpha((0.35 + 0.25 * u) * (0.85 + Math.random() * 0.15));
      c.light?.move(x, f.z, lift).set({ k: 0.18 + 0.32 * u, r: 220 + 120 * u });
      c.at = { x, y, z: f.z, h: lift, v };
    }
    for (const [f, c] of this.on) {
      if (seen.has(f)) continue;
      // thrown (or cut short): a puff of flame and light at the sword's point
      if (f.state === 'cast' && c.at) {
        const dir = f.facing;
        const T = c.at.v?.sprite ? castBladePoint(c.at.v.sprite, 3, 1) : c.at; // the point, driven out
        c.at = { ...c.at, x: T.x, y: T.y, h: f.z - T.y };
        lightFlash(s, c.at.x + dir * 6, c.at.y, 16, c.hearth ? 0xffd070 : 0xff8a30, { alpha: 0.8, grow: 2.6, ms: 180, depth: DEPTH.popups - 3 });
        s.gore?.spark(c.at.x + dir * 6, c.at.z, c.at.h, c.hearth ? 0xffe090 : 0xffa030, 8);
        s.spellLight?.flash(c.at.x, c.at.z, c.at.h, { r: 340, k: 0.75, color: c.hearth ? HEARTH_LIGHT : FIRE_LIGHT, ms: 220, channel: 'castfire' });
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
