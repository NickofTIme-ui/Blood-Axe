// FurnaceFire.js — The Crusher Hall's furnace on fire (level 3, HOLLOW MOUNTAIN; Nick,
// 2026-11-28: "make it look hot and dangerous and on FIRE"). Laid over the painted furnace
// (assets/env/mine/furnace.png, MineView.drawSetPieces), all of it view only:
//
//   flames     the painted fire strip (FX.firepit, ChatGPT) roaring in the mouth and licking
//              up out of it over the iron, a white-hot core and an added-light copy on each
//   light      the mouth's glow breathing, a wide red-orange wash up the rock round it and
//              a pool of firelight spilling across the floor in front
//   embers     a steady drift of sparks rising off the coals and out of the chimney
//   spits      every second or so the fire cracks and spits a shower of sparks onto the floor
//   flare      every few seconds it ROARS: the flames double, the light flashes, a spray of
//              sparks out across the lane, a whoosh you hear
//   heat haze  the air above the mouth and up the chimney ripples (a moving displacement
//              on the painted furnace; WebGL only, nothing in canvas mode)
//   smoke      dark smoke rolling up off the chimney
//
// The crackle under it is the level's fire ambience (core/FireAmbience.js), which swells as
// you come up to it (the furnace counts as a roof fire run: scene.roofFires).

import { DEPTH } from './depths.js';
import { SETTINGS } from '../config/settings.js';
import { FX } from './stripImporter.js';
import { playSfx } from '../core/Sfx.js';
import { smokeColumn } from './SmokeColumn.js';

const ANIM = 'furnace-fire-loop';
const HAZE = 'furnace-haze';
const HW = 96; const HH = 64; // (the haze map: small, stretched over the furnace)

// where things are on the painting, as shares of its width / height
const MOUTH = { x: 0.5, y: 0.715, w: 0.2, h: 0.12 }; // (the coal bed's front edge; the arch above)
const CHIMNEY = { x: 0.5, y: 0.18 };

export class FurnaceFire {
  // img: the painted furnace (origin 0.5, 1)
  constructor(scene, img) {
    this.scene = scene;
    this.img = img;
    const W = img.displayWidth; const H = img.displayHeight;
    const left = img.x - W / 2; const top = img.y - H;
    this.mx = left + MOUTH.x * W; this.my = top + MOUTH.y * H;
    this.mw = MOUTH.w * W; this.mh = MOUTH.h * H;
    this.cx = left + CHIMNEY.x * W; this.cy = top + CHIMNEY.y * H;
    this.floorY = img.y;
    this.d = img.depth;
    this.flare = 0;           // 0..1, how hard it's roaring right now
    this.nextFlare = scene.time.now + 2500;
    this.nextSpit = scene.time.now + 600;
    this.nextSmoke = 0;
    this.smoke = [];
    this.lights();
    this.flames();
    this.particles();
    this.haze();
    // a column of thick smoke rolling up out of the chimney, over its puffs (view/SmokeColumn.js,
    // the Longhall's: Nick, 2026-12-05, "more of it through the areas with fire")
    this.column = smokeColumn(scene, this.cx, this.cy + 6, { height: 240, depth: this.d + 0.005, seed: 17, lean: 1, alpha: 0.7 });
    // heard: the fire ambience swells as you come up to it
    if (!scene.roofFires) { scene.roofFires = []; scene.events?.once('shutdown', () => { scene.roofFires = null; }); }
    scene.roofFires.push({ x0: this.mx - 220, w: 440, y: this.my, visible: true });
  }

  glow(x, y, sx, sy, tint, alpha, depth) {
    return this.scene.add.image(x, y, 'glow').setScale(sx, sy).setTint(tint).setAlpha(alpha)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(depth);
  }

  lights() {
    const { mx, my, d } = this;
    // up the rock round it (behind the furnace) and on its own iron (over it)
    this.wash = this.glow(mx, my - 90, 9, 6, 0xff4a14, 0.45, d - 0.01);
    this.face = this.glow(mx, my - 40, 4.2, 2.6, 0xff7a20, 0.45, d + 0.004);
    this.core = this.glow(mx, my - 14, 1.9, 0.9, 0xffe0a0, 0.6, d + 0.008);
    // the firelight on the floor in front of it (over the ground, under the fighters)
    this.spill = this.glow(mx, this.floorY + 30, 8, 2, 0xff6a20, 0.45, DEPTH.floor + 0.5);
  }

  flames() {
    const F = FX.firepit;
    this.tongues = [];
    if (!F) return;
    const s = this.scene;
    if (!s.anims.exists(ANIM)) {
      s.anims.create({ key: ANIM, frames: Array.from({ length: F.count }, (_, i) => ({ key: F.key, frame: `f${i}` })), frameRate: F.fps, repeat: -1 });
    }
    // five tongues across the mouth: the middle ones tallest, licking up over the arch
    const spots = [-0.36, -0.18, 0, 0.18, 0.36];
    spots.forEach((u, i) => {
      const h = this.mh * (1.5 + (1 - Math.abs(u) * 2) * 0.9);
      const x = this.mx + u * this.mw;
      const mk = (blend, alpha, dd) => {
        const f = s.add.sprite(x, this.my, F.key, 'f0').setOrigin(0.5, 0.97).setDepth(this.d + dd).setAlpha(alpha);
        if (blend) f.setBlendMode(Phaser.BlendModes.ADD);
        f.setScale((this.mw * 0.42) / F.fw, h / F.fh).setFlipX(i % 2 === 1);
        f.play({ key: ANIM, startFrame: (i * 3) % F.count, frameRate: F.fps * (0.85 + i * 0.07) });
        return f;
      };
      this.tongues.push({ body: mk(false, 0.95, 0.005), lit: mk(true, 0.55, 0.006), h, u, phase: i * 1.7 });
    });
  }

  particles() {
    const s = this.scene;
    if (!s.add.particles) return;
    const { mx, my, mw } = this;
    // embers off the coals, drifting up and out
    this.embers = s.add.particles(0, 0, 'dot', {
      x: { min: mx - mw * 0.45, max: mx + mw * 0.45 }, y: { min: my - 30, max: my - 4 },
      speedX: { min: -30, max: 30 }, speedY: { min: -150, max: -50 }, gravityY: -15,
      lifespan: { min: 1200, max: 2800 }, scale: { start: 0.6, end: 0.1 }, alpha: { start: 1, end: 0 },
      tint: [0xffe080, 0xffa030, 0xff6010, 0xff3000], blendMode: 'ADD', frequency: 35, quantity: 1,
    }).setDepth(this.d + 0.01);
    // out of the chimney with the smoke
    this.chimEmbers = s.add.particles(0, 0, 'dot', {
      x: { min: this.cx - 18, max: this.cx + 18 }, y: this.cy,
      speedX: { min: -25, max: 40 }, speedY: { min: -110, max: -40 },
      lifespan: { min: 1400, max: 2600 }, scale: { start: 0.5, end: 0.1 }, alpha: { start: 0.9, end: 0 },
      tint: [0xffc060, 0xff7020, 0xff4010], blendMode: 'ADD', frequency: 160, quantity: 1,
    }).setDepth(this.d + 0.01);
    // spits and the flare's spray: thrown out of the mouth, falling, bouncing off the floor
    this.sparks = s.add.particles(0, 0, 'dot', {
      speed: { min: 140, max: 380 }, angle: { min: 205, max: 335 }, gravityY: 720,
      lifespan: { min: 500, max: 1100 }, scale: { start: 0.55, end: 0.15 }, alpha: { start: 1, end: 0 },
      tint: [0xffffff, 0xfff0a0, 0xffc040, 0xff8020], blendMode: 'ADD', emitting: false,
      bounds: { x: mx - 600, y: -800, width: 1200, height: this.floorY + 60 + 800 }, bounce: 0.35,
    }).setDepth(DEPTH.floor + 0.6);
  }

  // the heat haze: a little noise map, scrolled upward every few frames, displacing the
  // painted furnace where the hot air rises (over the mouth and up the chimney)
  haze() {
    const img = this.img;
    if (!img.preFX || this.scene.game.renderer.type !== Phaser.WEBGL) return;
    const T = this.scene.textures;
    if (T.exists(HAZE)) T.remove(HAZE);
    this.hazeTex = T.createCanvas(HAZE, HW, HH);
    if (!this.hazeTex) return;
    this.fx = img.preFX.addDisplacement(HAZE, 0.006, 0.01);
    this.hazeT = 0;
    this.drawHaze();
  }

  drawHaze() {
    const ctx = this.hazeTex.getContext();
    const im = ctx.createImageData(HW, HH);
    const t = this.hazeT;
    // where it shimmers (shares of the painting): a column over the mouth, up the chimney
    const mask = (u, v) => {
      const mouth = Math.max(0, 1 - Math.abs(u - 0.5) / 0.16) * Math.max(0, Math.min(1, (0.74 - v) / 0.08)) * Math.max(0, Math.min(1, (v - 0.32) / 0.2));
      const chim = Math.max(0, 1 - Math.abs(u - 0.5) / 0.1) * Math.max(0, Math.min(1, (0.3 - v) / 0.1));
      return Math.min(1, mouth + chim * 0.8);
    };
    for (let y = 0; y < HH; y++) {
      for (let x = 0; x < HW; x++) {
        const u = x / HW; const v = y / HH;
        const m = mask(u, v);
        const w1 = Math.sin(y * 0.55 + t * 0.9 + Math.sin(x * 0.3 + t * 0.4) * 1.5);
        const w2 = Math.sin(x * 0.7 - t * 0.6 + y * 0.2);
        const i = (y * HW + x) * 4;
        im.data[i] = 128 + w1 * 127 * m;
        im.data[i + 1] = 128 + w2 * 127 * m;
        im.data[i + 2] = 128; im.data[i + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0);
    this.hazeTex.refresh();
  }

  update(delta = 16.7) {
    const s = this.scene; const now = s.time.now;
    const view = s.cameras.main.worldView;
    const onScreen = this.mx > view.x - 500 && this.mx < view.right + 500;
    const t = now / 1000;
    for (const e of [this.embers, this.chimEmbers]) if (e && e.emitting !== onScreen) { if (onScreen) e.start(); else e.stop(); }
    if (!onScreen) return;
    // the roar: every 4 to 8 seconds
    if (now > this.nextFlare) {
      this.nextFlare = now + 4000 + Math.random() * 4000;
      this.flare = 1;
      this.sparks?.explode(60, this.mx, this.my - 14);
      this.embers?.explode(24, this.mx, this.my - 10);
      const near = Math.abs((s.player?.x ?? this.mx) - this.mx) < SETTINGS.width * 0.7;
      if (near) {
        playSfx(s, 'fireWhoosh', { x: this.mx, volume: 0.55, pitch: -700, spread: 200, minGapMs: 300 });
        s.cameras.main.shake(180, 0.0025);
      }
    }
    // a spit: a few sparks cracking off the coals
    if (now > this.nextSpit) {
      this.nextSpit = now + 500 + Math.random() * 1300;
      this.sparks?.explode(6 + Math.floor(Math.random() * 8), this.mx + (Math.random() - 0.5) * this.mw * 0.7, this.my - 10);
    }
    this.flare = Math.max(0, this.flare - delta / 900);
    const fl = this.flare * this.flare * (3 - 2 * this.flare); // (eased)
    const breathe = Math.sin(t * 2.1) * 0.5 + Math.sin(t * 5.3) * 0.3 + Math.sin(t * 13.7) * 0.2; // -1..1
    const jit = Math.random() - 0.5;
    this.wash.setAlpha(0.42 + breathe * 0.05 + jit * 0.04 + fl * 0.25);
    this.face.setAlpha(0.42 + breathe * 0.07 + jit * 0.06 + fl * 0.3);
    this.core.setAlpha(0.55 + breathe * 0.12 + jit * 0.12 + fl * 0.35).setScale(1.9 + fl * 0.8, 0.9 + fl * 0.5);
    this.spill.setAlpha(0.42 + breathe * 0.06 + jit * 0.05 + fl * 0.3).setScale(8 + fl * 2.5, 2 + fl * 0.5);
    for (const g of this.tongues) {
      const lick = 1 + Math.sin(t * 3.1 + g.phase) * 0.12 + jit * 0.06 + fl * 1.1;
      const sy = (g.h * lick) / FX.firepit.fh;
      g.body.scaleY = sy; g.lit.scaleY = sy;
      g.lit.setAlpha(0.45 + breathe * 0.1 + fl * 0.4);
    }
    // the haze, redrawn every third frame (and stronger as it roars)
    if (this.fx) {
      this.hazeT += delta / 1000 * 6;
      if ((this.frame = (this.frame ?? 0) + 1) % 3 === 0) this.drawHaze();
      this.fx.x = 0.005 + fl * 0.006; this.fx.y = 0.009 + fl * 0.01;
    }
    this.updateSmoke(now, delta);
  }

  // smoke off the chimney: soft dark puffs rolling up, spreading and thinning
  updateSmoke(now, delta) {
    const s = this.scene;
    if (now > this.nextSmoke) {
      this.nextSmoke = now + 260 + Math.random() * 200;
      const img = s.add.image(this.cx + (Math.random() - 0.5) * 20, this.cy, 'glow').setTint(0x1a1512)
        .setAlpha(0).setScale(0.9).setDepth(this.d + 0.002);
      this.smoke.push({ img, age: 0, life: 3200 + Math.random() * 1500, vx: 8 + Math.random() * 18, vy: -(30 + Math.random() * 20) });
    }
    const dt = delta / 1000;
    this.smoke = this.smoke.filter((p) => {
      p.age += delta;
      const k = p.age / p.life;
      if (k >= 1) { p.img.destroy(); return false; }
      p.img.x += p.vx * dt; p.img.y += p.vy * dt;
      p.img.setScale(0.9 + k * 3.2).setAlpha(Math.min(1, k * 5) * (1 - k) * 0.55);
      return true;
    });
  }
}
