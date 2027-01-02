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
import { FireBolt } from './FireBolt.js';
import { FIRE_LIGHT, HEARTH_LIGHT } from './SpellLight.js';

// the bolt's length on screen (world px; the old dark box was 64 long): a quarrel is short and thick
const BOLT_LEN = 74;

// the comet painting: where its burning head sits across the cell (0 left, 1 right) and how tall it's drawn
const COMET_HEAD = 0.82;
const COMET_H = 100;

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
      // THE COMET (Nick 2026-12-27 "still dont like the look of the tail and fireball it looks
      // cartoonish"): the ball and its tail painted as one burning mass (FX.firecomet, ChatGPT),
      // drawn as paint with only a faint light copy, so the turbulent flame and the dark smoke
      // keep their detail instead of washing out into a neon blob
      this.living = d.cut === 'fire' && !this.hearth && FireBolt.ready() ? new FireBolt(scene, projectile) : null;
      if (this.living) { this.core.setVisible(false); this.glow.setVisible(false); }
      this.comet = !this.living && d.cut === 'fire' && !this.hearth && FX.firecomet ? FX.firecomet : null;
      if (this.comet) {
        this.core.setVisible(false);
        this.glow.setVisible(false);
        this.cometImgs = [false, true].map((glow) => {
          const im = scene.add.image(0, 0, this.comet.key, 'f0').setOrigin(COMET_HEAD, 0.5);
          if (glow) im.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.16);
          return im;
        });
      }
      if (d.cut === 'fire' && FX.firetrail && !this.comet && !this.living) {
        // the painted comet tail (FX.firetrail): drawn as it is (the smoke darkens what's behind
        // it) with a copy laid on as light, so the flame glows. It grows out of the ball as it
        // leaves the sword. (Replaces the old round ember dots.)
        const T = FX.firetrail;
        this.trail = [false, true].map((glow) => {
          const im = scene.add.image(0, 0, T.key, 'f0').setOrigin(0.985, 0.5);
          if (glow) im.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.2);
          if (this.hearth) im.setTint(0xfff0c8);
          return im;
        });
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
      this.living?.update();
      if (this.cometImgs) {
        const C = this.comet;
        const grow = Math.min(1, this.age / 8);                 // the tail unrolls off the blade
        const cf = `f${Math.floor((this.age * C.fps) / 60) % C.count}`;
        const sc = COMET_H / C.fh;
        for (const im of this.cometImgs) {
          im.setFrame(cf).setPosition(p.x + p.dir * d.w * 0.6, y).setDepth(p.z + (im.blendMode === Phaser.BlendModes.ADD ? 0.21 : 0.2))
            .setScale(p.dir * sc * (0.45 + 0.55 * grow), sc * (0.96 + Math.random() * 0.08));
        }
      }
      if (this.trail) {
        const T = FX.firetrail;
        const big = this.hearth ? 1.35 : 1;
        const grow = Math.min(1, this.age / 9);                 // out of the ball as it leaves the blade
        const tf = `f${Math.floor((this.age * T.fps) / 60) % T.count}`;
        const tx = p.x + p.dir * d.w * 0.2;                     // its point tucked into the ball's heart
        for (const im of this.trail) {
          im.setFrame(tf).setPosition(tx, y + Math.sin(this.age * 0.7) * 1.2).setDepth(p.z + (im.blendMode === Phaser.BlendModes.ADD ? 0.16 : 0.15))
            .setScale(p.dir * big * (0.35 + 0.65 * grow) * (0.95 + Math.random() * 0.1), big * (0.9 + Math.random() * 0.12));
        }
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

  // The hit (Nick 2026-12-27: "a large generic fire flashes on screen it needs way better art and
  // execution"). Not a round blast pasted over him any more: the fire SPLASHES on through him the
  // way the bolt was going (FX.firehit, ChatGPT: contact flash, liquid fire fanning forward and up,
  // dripping, dying into black smoke), and the man it hit CATCHES: flames cling to him and ride
  // with him as he's thrown, lighting him, then gutter out in smoke. On a wall or the floor there's
  // no one to catch, so only the splash. (The old round strip stays as the fallback.)
  paintBurst() {
    const s = this.scene; const p = this.p; const d = p.data;
    const H = FX.firehit;
    const x = p.x + p.dir * d.w * 0.45; const y = p.z - p.h - d.h / 2;
    if (!H) return this.paintBurstOld();
    const sc = (this.hearth ? 1.25 : 0.95) * (0.92 + Math.random() * 0.16);
    const imgs = [false, true].map((glow) => {
      const img = s.add.image(x, y, H.key, 'f0').setOrigin(0.3, 0.74).setScale(sc * p.dir, sc).setDepth(p.z + (glow ? 0.45 : 0.4))
        .setRotation((Math.random() - 0.5) * 0.2 * p.dir);
      if (glow) img.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45);
      if (this.hearth) img.setTint(0xfff0c8);
      return img;
    });
    const t = { f: 0 };
    s.tweens.add({
      targets: t, f: H.count - 0.001, duration: (H.count / H.fps) * 1000, ease: 'Linear',
      onUpdate: () => { for (const im of imgs) if (im.active) im.setFrame(`f${Math.floor(t.f)}`); },
      onComplete: () => imgs.forEach((im) => im.destroy()),
    });
    // a few torn burning gobbets thrown on past him
    s.gore?.spark(x, p.z, p.h + d.h / 2, this.hearth ? 0xffe090 : 0xffa030, 6);
    // the man it hit catches fire
    const ids = [...p.hitList];
    const victim = ids.length ? s.world?.fighters?.find((f) => f.id === ids[ids.length - 1]) : null;
    if (victim && FX.firecling) this.cling(victim);
  }

  // flames clinging to the man it hit for a moment, riding with him as he's thrown
  cling(v) {
    const s = this.scene; const C = FX.firecling; const hearth = this.hearth;
    const bh = v.stats?.body?.h ?? 90;
    const n = 3; const life = 760;
    const spots = Array.from({ length: n }, (_, i) => ({ u: (i - 1) * 0.3 + (Math.random() - 0.5) * 0.1, k: 0.15 + i * 0.2 + Math.random() * 0.1 }));
    const flames = spots.map((sp) => {
      const im = s.add.image(0, 0, C.key, `f${Math.floor(Math.random() * C.count)}`).setOrigin(0.5, 0.95);
      if (hearth) im.setTint(0xfff0c0);
      return { im, sp, ph: Math.random() * 10, flip: Math.random() < 0.5 ? 1 : -1 };
    });
    const light = s.spellLight?.hold({ x: v.x, z: v.z, h: v.h + bh * 0.5, r: 260, k: 0.55, color: hearth ? HEARTH_LIGHT : FIRE_LIGHT, flicker: 0.25, rise: 30 });
    const t0 = s.time.now;
    const tick = () => {
      const u = (s.time.now - t0) / life;
      if (u >= 1 || !v || v.dead && u > 0.8) {
        s.events.off('update', tick);
        flames.forEach((f) => s.tweens.add({ targets: f.im, alpha: 0, scaleY: f.im.scaleY * 1.3, duration: 180, onComplete: () => f.im.destroy() }));
        light?.release(200);
        return;
      }
      const w = v.stats?.body?.w ?? 40;
      const fade = u < 0.15 ? u / 0.15 : 1 - Math.max(0, (u - 0.55) / 0.45);
      for (const f of flames) {
        const fr = Math.floor(((s.time.now - t0) / 1000) * C.fps + f.ph) % C.count;
        const sz = (0.55 + 0.3 * f.sp.k) * (1 - 0.4 * u);
        f.im.setFrame(`f${fr}`).setPosition(v.x + f.sp.u * w, v.z - v.h - bh * f.sp.k).setDepth(v.z + 0.55)
          .setScale(sz * f.flip, sz * (1 + Math.random() * 0.15)).setAlpha(Math.max(0, fade));
      }
      light?.move(v.x, v.z, v.h + bh * 0.5).set({ k: 0.55 * Math.max(0, fade) });
      if (Math.random() < 0.25) s.gore?.spark(v.x + (Math.random() - 0.5) * w, v.z, v.h + bh * (0.3 + Math.random() * 0.6), hearth ? 0xffe090 : 0xff8a20, 1);
    };
    s.events.on('update', tick);
  }

  // the first painted burst (round): only if the hit strip failed to load
  paintBurstOld() {
    const B = FX.boltburst;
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
    // the tail doesn't vanish with the ball: it trails off as smoke
    for (const im of [...(this.trail ?? []), ...(this.cometImgs ?? [])]) this.scene.tweens.add({ targets: im, alpha: 0, scaleY: im.scaleY * 1.4, duration: 260, ease: 'Quad.easeOut', onComplete: () => im.destroy() });
    this.trail = null; this.cometImgs = null;
    this.living?.destroy(); // (the flames it shed burn out on their own)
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
