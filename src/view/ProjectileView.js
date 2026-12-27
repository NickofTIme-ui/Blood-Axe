// ProjectileView.js — Draws spell projectiles.
// Spells with a `look` that has an effects strip (data/spriteStrips.js FX_STRIPS) play
// that animation — e.g. Ulric's Firebolt — with a glow and a trail of embers.
// Everything else is a glowing placeholder box.
//
// 'hearthfire' (Rurik's Oathkeeper Wakes, data/skills.js) plays its own white-gold strip
// (FX.hearthfire; until it's in, the Firebolt's strip grown half again), with a white-gold
// heart and a thicker trail of gold embers.

import { DEPTH } from './depths.js';
import { FX } from './stripImporter.js';
import { playSfx, startLoop } from '../core/Sfx.js';
import { FIRE_LIGHT, HEARTH_LIGHT } from './SpellLight.js';

// the bolt's length on screen (world px; the old dark box was 64 long): a quarrel is short and thick
const BOLT_LEN = 74;

export class ProjectileView {
  constructor(scene, projectile) {
    this.scene = scene;
    this.p = projectile;
    const d = projectile.data;
    this.hearth = d.look === 'hearthfire';
    // (the Hearthfire Bolt's own painted strip when it's in, else the Firebolt's grown)
    this.painted = this.hearth && !!FX.hearthfire;
    // (thrown steel has painted art too, but it's drawn as steel below, small and spinning:
    // through the spell path the star came out fireball-sized with a glow and embers)
    const steel = d.look === 'knife' || d.look === 'shuriken';
    this.fx = d.look && !steel ? FX[this.hearth ? (this.painted ? 'hearthfire' : 'firebolt') : d.look] : null;
    this.age = 0;
    this.shadow = scene.add.ellipse(0, 0, d.w, 8, 0x000000, 0.3).setDepth(DEPTH.shadows);
    if (this.fx) {
      // (soft light round the fire: these were flat ovals with a hard edge)
      this.glow = scene.add.image(0, 0, 'soft').setTint(d.color).setBlendMode(Phaser.BlendModes.ADD);
      this.glowSize = { x: this.fx.fw * 1.5 / this.glow.width, y: this.fx.fh * 1.8 / this.glow.height };
      // the flame's hot core is at its right edge: anchor there so it leads the hitbox
      this.core = scene.add.image(0, 0, this.fx.key, 'f0').setOrigin(0.82, 0.5);
      this.core.setScale(projectile.dir, 1);
      if (this.hearth) {
        if (!this.painted) this.core.setScale(projectile.dir * 1.45, 1.45);
        this.glow.setTint(0xffb030);
        this.heart = scene.add.image(0, 0, 'soft').setTint(0xfff2c0).setDisplaySize(d.w * 1.1, d.h * 0.9).setBlendMode(Phaser.BlendModes.ADD);
      }
      if (d.cut === 'fire') {
        // cast whoosh + the lava roar riding along with the fireball, together
        const loud = projectile.team === 'player' ? 1 : 0.5;
        this.fire = { loud, hits: 0 };
        // (the Hearthfire Bolt has its own cast, Nick's recording, 2026-11-30)
        if (this.hearth && scene.cache.audio.exists('hearthfireCast')) playSfx(scene, 'hearthfireCast', { x: projectile, volume: 0.9 * loud, spread: 60, minGapMs: 30 });
        else playSfx(scene, 'fireWhoosh', { x: projectile, volume: 0.8 * loud, spread: 100, minGapMs: 30 });
        this.loop = startLoop(scene, 'fireLoop', { x: projectile, volume: 0.45 * loud });
        // its light on the walls, the floor and every man it passes (view/SpellLight.js)
        this.light = scene.spellLight?.hold({ x: projectile.x, z: projectile.z, h: projectile.h + d.y, r: this.hearth ? 380 : 320, k: this.hearth ? 0.95 : 0.8, color: this.hearth ? HEARTH_LIGHT : FIRE_LIGHT, flicker: 0.16, rise: 40 });
      }
    } else if (d.look === 'knife' || d.look === 'shuriken') {
      // thrown steel (the Rogue): a spinning blade or star, no glow — just a glint
      this.steel = d.look;
      this.glow = scene.add.graphics();
      const art = d.look === 'shuriken' ? FX.shuriken : FX.throwknife;
      if (art) {
        // painted (FX_STRIPS.shuriken / throwknife): sized like the drawn one
        this.core = scene.add.image(0, 0, art.key, 'f0');
        const w = d.look === 'shuriken' ? 17 : 20;
        this.core.setDisplaySize(w, w * art.fh / art.fw);
        this.baseScale = { x: this.core.scaleX, y: this.core.scaleY };
        return;
      }
      this.core = scene.add.graphics();
      const g = this.core;
      if (d.look === 'shuriken') {
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2;
          g.fillStyle(0x2a2a30, 1).fillTriangle(Math.cos(a) * 7.5, Math.sin(a) * 7.5, Math.cos(a + 1.3) * 2.6, Math.sin(a + 1.3) * 2.6, Math.cos(a - 1.3) * 2.6, Math.sin(a - 1.3) * 2.6);
          g.fillStyle(0xd8dde4, 1).fillTriangle(Math.cos(a) * 6.5, Math.sin(a) * 6.5, Math.cos(a + 1.1) * 2, Math.sin(a + 1.1) * 2, Math.cos(a) * 1.5, Math.sin(a) * 1.5);
        }
        g.fillStyle(0x1a1a1e, 1).fillCircle(0, 0, 1.6);
      } else {
        g.fillStyle(0x2a2a30, 1).fillRect(-9, -2, 18, 4);
        g.fillStyle(0xd8dde4, 1).fillTriangle(-2, -1.6, -2, 1.6, 9, 0);
        g.fillStyle(0x5c3519, 1).fillRect(-9, -1.4, 6, 2.8);
        g.fillStyle(0xc9a24a, 1).fillRect(-3, -2.4, 1.4, 4.8);
      }
    } else if (d.look === 'arrow') {
      // the Ashen Bowman's arrow (data/bowmanEnemy.js): the painted war arrow (StageView
      // 'arrow-fly', the archer posts' own), flat and fast down the lane
      this.bolt = true;
      this.glow = scene.add.graphics();
      this.core = scene.add.image(0, 0, 'arrow-fly').setOrigin(0.5, 0.5);
      this.baseScale = { x: 0.38, y: 0.38 };
      this.core.setScale(this.baseScale.x * projectile.dir, this.baseScale.y);
    } else if (d.look === 'bolt5') {
      // the Arbalester's heavy bolt (data/gatesEnemies.js): its own painting, loaded for every
      // level ('bolt-src', ChatGPT 2026-12-27). It used to be the Iron Gates' piece_bolt, which
      // only level 5 loads: everywhere else he shot a flat dark box the level light turned
      // into an orange dash (Nick: "his bolt art is garbage").
      this.bolt = true;
      this.glow = scene.add.graphics();
      const key = ['bolt-src', 'gates-bolt', 'arrow-fly'].find((k) => scene.textures.exists(k));
      this.core = scene.add.image(0, 0, key).setOrigin(0.5, 0.5);
      const src = this.core.frame;
      this.core.setScale(BOLT_LEN / src.width);
      this.baseScale = { x: this.core.scaleX, y: this.core.scaleY };
      this.core.setScale(this.baseScale.x * projectile.dir, this.baseScale.y);
    } else {
      this.glow = scene.add.rectangle(0, 0, d.w + 10, d.h + 10, d.color, 0.3).setOrigin(0.5, 1);
      this.core = scene.add.rectangle(0, 0, d.w, d.h, d.color).setOrigin(0.5, 1);
    }
  }

  update() {
    const p = this.p;
    const d = p.data;
    this.age++;
    this.shadow.setPosition(p.x, p.z);
    if (this.fx) {
      if (this.fire && p.hitList.size > this.fire.hits) this.burst(); // (the Hearthfire runs through: one per body)
      const y = p.z - p.h - d.h / 2;
      const frame = Math.floor((this.age * this.fx.fps) / 60) % this.fx.count;
      this.core.setFrame(`f${frame}`).setPosition(p.x + p.dir * d.w / 2, y).setDepth(p.z + 0.2);
      const big = this.hearth ? 1.5 : 1;
      this.light?.move(p.x + p.dir * d.w * 0.3, p.z, p.h + d.h / 2);
      this.glow.setPosition(p.x - p.dir * 10, y).setDepth(p.z + 0.1)
        .setAlpha(0.34 + Math.random() * 0.14)
        .setScale(this.glowSize.x * big * (1 + Math.sin(this.age * 0.5) * 0.06), this.glowSize.y * big * (1 + Math.sin(this.age * 0.5) * 0.06));
      this.heart?.setPosition(p.x + p.dir * d.w * 0.25, y).setDepth(p.z + 0.3).setAlpha(0.6 + Math.random() * 0.35);
      // embers shed off the tail
      const gore = this.scene.gore;
      for (let k = 0; gore && k < (this.hearth ? 2 : this.age % 2 === 0 ? 1 : 0); k++) {
        gore.spawn({
          x: p.x - p.dir * (d.w * 0.6 + Math.random() * 20), z: p.z, h: p.h + d.h / 2 + (Math.random() - 0.5) * 14,
          vx: -p.dir * (40 + Math.random() * 60), vz: 0, vh: 30 + Math.random() * 60,
          tint: this.hearth ? [0xfff0b0, 0xffc040, 0xff7a10][Math.floor(Math.random() * 3)] : Math.random() < 0.5 ? 0xffb030 : 0xff5a10,
          scale: (0.25 + Math.random() * 0.25) * big,
          decal: false, life: 12 + Math.floor(Math.random() * 10),
        });
      }
      return;
    }
    const y = p.z - p.h;
    if (this.bolt) {
      // a streak of air behind it so the eye can follow it down the lane
      const by = y - d.h / 2;
      this.core.setPosition(p.x, by).setDepth(p.z + 0.2);
      this.glow.clear().setDepth(p.z + 0.1).lineStyle(3, 0xd8c8a8, 0.22).lineBetween(p.x - p.dir * 34, by, p.x - p.dir * 120, by);
      this.shadow.setScale(0.7, 0.6);
      return;
    }
    if (this.steel) {
      // spinning end over end (knife) / flat spin (star), turned along its flight
      const spin = this.steel === 'shuriken' ? 0.9 : 0.55;
      this.core.setPosition(p.x, y - p.data.h / 2).setDepth(p.z + 0.2).setRotation(this.age * spin * p.dir);
      const b = this.baseScale ?? { x: 1, y: 1 };
      this.core.setScale(b.x * p.dir, b.y * (this.steel === 'shuriken' ? 0.6 + 0.4 * Math.abs(Math.cos(this.age * 0.4)) : 1));
      this.shadow.setScale(0.5);
      return;
    }
    const flicker = 0.25 + Math.random() * 0.2;
    this.glow.setPosition(p.x, y + 5).setDepth(p.z).setAlpha(flicker);
    this.core.setPosition(p.x, y).setDepth(p.z + 0.1);
  }

  // the fireball bursting on a body (or a guard)
  burst() {
    this.fire.hits = this.p.hitList.size;
    const p = this.p;
    this.scene.spellLight?.flash(p.x + p.dir * p.data.w * 0.5, p.z, p.h + p.data.h / 2, { r: this.hearth ? 520 : 440, k: 1.1, color: this.hearth ? HEARTH_LIGHT : FIRE_LIGHT, ms: 420, channel: 'fireburst', gap: 120 });
    this.paintBurst();
    playSfx(this.scene, 'fireImpact', { x: this.p, volume: 0.9 * this.fire.loud, spread: 120, minGapMs: 60 });
  }

  // ChatGPT's painted burst (FX.fireburst): a white-hot flash, the blast, torn flame, black
  // smoke rolling off. The paint drawn as it is (the smoke darkens what's behind it) with a
  // copy laid on as light, so the fire glows. White-gold for the Hearthfire.
  paintBurst() {
    const B = FX.fireburst;
    if (!B) return;
    const s = this.scene; const p = this.p; const d = p.data;
    const x = p.x + p.dir * d.w * 0.55; const y = p.z - p.h - d.h / 2;
    const h = (this.hearth ? 1.4 : 1) * B.fh * (0.92 + Math.random() * 0.16);
    const sc = h / B.fh;
    const flip = p.dir < 0;
    const imgs = [false, true].map((glow) => {
      const img = s.add.image(x, y, B.key, 'f0').setScale(sc).setFlipX(flip).setDepth(p.z + (glow ? 0.45 : 0.4))
        .setRotation((Math.random() - 0.5) * 0.3);
      if (glow) img.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55);
      if (this.hearth) img.setTint(0xfff0c8);
      return img;
    });
    const t = { f: 0 };
    s.tweens.add({
      targets: t, f: B.count - 0.001, duration: (B.count / B.fps) * 1000, ease: 'Linear',
      onUpdate: () => { for (const im of imgs) if (im.active) im.setFrame(`f${Math.floor(t.f)}`); },
      onComplete: () => imgs.forEach((im) => im.destroy()),
    });
  }

  destroy() {
    this.loop?.stop(300); // fire roar dies out as the bolt lands
    this.light?.release(160);
    // it burst on the last body it met, or on the ground or a wall (not just burnt out in the air)
    if (this.fire && (this.p.hitList.size > this.fire.hits || this.p.grounded)) this.burst();
    this.glow.destroy();
    this.heart?.destroy();
    this.core.destroy();
    this.shadow.destroy();
  }
}
