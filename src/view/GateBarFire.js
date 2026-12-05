// GateBarFire.js — the burning bar across the stable gate (level 1, THE BURNING STABLES),
// brought to life and marked without a flat painted-on ring (Nick, 2026-12-04, on a shot of
// it: "please make this better").
//
//   its fire    the flames painted into prop_wreckage.png flicker (view/PaintedFire.js),
//               embers stream up off it and dark smoke rolls up from the beam
//   its light   a flickering pool of firelight on the mud round its foot, and a warm glow
//               thrown back on the stable gate behind it
//   the marker  in place of the big flat outlined oval out in front of it: a ring of glowing
//               coals creeping round its foot, breathing in and out, close enough to read as the
//               fire's own (the chevron and SMASH THE GATE BAR stay, view/VillageView.js)
//
// All of it goes when the bar breaks. View only: nothing here touches the fight.

import { DEPTH } from './depths.js';
import { smokeColumn } from './SmokeColumn.js';

const rand = (a, b) => a + Math.random() * (b - a);
const N_EMBERS = 26;
const N_SMOKE = 7;
const N_COALS = 34;

export class GateBarFire {
  constructor(scene, bar, paintedFire) {
    this.scene = scene;
    this.bar = bar;
    this.v = scene.stageView?.propSprites?.get(bar.id) ?? null;
    const img = this.v?.img;
    this.w = img ? img.displayWidth : 150;
    this.h = img ? img.displayHeight : 110;
    const x = bar.x; const z = bar.z;
    // its painted flames, flickering (an overlay on the prop's own picture)
    if (img && paintedFire) {
      paintedFire.add(img);
      const rec = paintedFire.sources.get(img.texture.key);
      this.fire = rec?.overlays.at(-1) ?? null;
    }
    // the light: a pool on the mud round its foot, and the glow thrown back on the gate
    this.pool = scene.add.image(x, z - 4, 'glow').setDisplaySize(this.w * 1.9, 70).setTint(0xff6a1c)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.shadows + 0.2).setAlpha(0.5);
    this.back = scene.add.image(x, z - this.h * 0.55, 'glow').setDisplaySize(this.w * 2.4, this.h * 1.9).setTint(0xff7a28)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 3.3).setAlpha(0.25);
    // the marker: a ring of embers round its foot
    this.ring = scene.add.graphics().setDepth(DEPTH.shadows + 0.3).setBlendMode(Phaser.BlendModes.ADD);
    this.coals = [];
    for (let i = 0; i < N_COALS; i++) {
      const img = scene.add.image(x, z, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.shadows + 0.35)
        .setTint(Math.random() < 0.35 ? 0xffc050 : 0xff7420).setVisible(false);
      this.coals.push({ img, a: (i + rand(-0.3, 0.3)) / N_COALS * Math.PI * 2, size: rand(10, 20), rate: rand(0.15, 0.4), ph: rand(0, 6.3) });
    }
    // embers and smoke off it
    this.embers = [];
    for (let i = 0; i < N_EMBERS; i++) {
      const e = scene.add.image(x, z, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(z + 0.6).setVisible(false);
      this.embers.push({ img: e, life: 0, max: 1 });
      this.spawnEmber(this.embers[i], rand(0, 1));
    }
    const puff = scene.textures.exists('seam-smoke-puff') ? 'seam-smoke-puff' : 'glow';
    this.smoke = [];
    for (let i = 0; i < N_SMOKE; i++) {
      const s = scene.add.image(x, z, puff).setDepth(z - 0.6).setTint(0x5a4e48).setVisible(false);
      this.smoke.push({ img: s, life: 0, max: 1 });
      this.spawnSmoke(this.smoke[i], i / N_SMOKE);
    }
    // and a column of thick smoke off its high end (view/SmokeColumn.js: Nick, 2026-12-05)
    const flip = img?.flipX ? -1 : 1;
    this.column = smokeColumn(scene, x + flip * 0.2 * this.w, z - this.h * 0.6, { height: 230, depth: z - 0.65, seed: Math.round(x), lean: flip, alpha: 0.75 });
    this.all = [...(this.column?.parts.map((p) => p.sp) ?? []), this.pool, this.back, this.ring, this.fire, ...this.coals.map((c) => c.img), ...this.embers.map((e) => e.img), ...this.smoke.map((s) => s.img)].filter(Boolean);
  }

  // where the flames are: along the beam, which climbs from low left to high right
  fireSpot() {
    const t = Math.random();
    const flip = this.v?.img?.flipX ? -1 : 1;
    return {
      x: this.bar.x + flip * (-0.35 + 0.7 * t) * this.w,
      y: this.bar.z - this.h * (0.25 + 0.5 * t) + rand(-8, 8),
    };
  }

  spawnEmber(e, age = 0) {
    const p = this.fireSpot();
    e.x = p.x; e.y = p.y; e.vx = rand(-10, 18); e.vy = rand(-70, -35);
    e.max = rand(1.2, 2.4); e.life = e.max * age; e.ph = rand(0, 6.3); e.size = rand(6, 11);
    e.img.setTint(Math.random() < 0.3 ? 0xffd070 : 0xff7a20);
  }

  spawnSmoke(s, age = 0) {
    const p = this.fireSpot();
    s.x = p.x; s.y = p.y - 10; s.vx = rand(6, 16); s.vy = rand(-30, -18);
    s.max = rand(3.2, 4.4); s.life = s.max * age; s.size = rand(0.8, 1.2);
    s.img.setFlipX(Math.random() < 0.5);
  }

  hide() {
    if (this.hidden) return;
    this.hidden = true;
    for (const o of this.all) o.setVisible(false);
  }

  update(t, dt) {
    const bar = this.bar;
    const img = this.v?.img;
    if (bar.broken || (img && !img.visible)) { this.hide(); return; }
    this.hidden = false;
    const s = Math.min(0.05, dt / 1000);
    // the painted fire follows the bar when a blow shakes it
    if (this.fire && img) this.fire.setVisible(true).setPosition(img.x, img.y).setFlipX(img.flipX);
    // flicker: two waves and a little noise, shared by both lights
    const fl = 0.75 + 0.15 * Math.sin(t * 0.31) + 0.1 * Math.sin(t * 0.83 + 1.3) + rand(-0.05, 0.05);
    this.pool.setVisible(true).setAlpha(0.7 * fl);
    this.back.setVisible(true).setAlpha(0.32 * fl);
    // the ember ring: glowing coals creeping round the foot, each flickering on its own,
    // brighter at the front (nearer the camera), the ring breathing in and out
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.12);
    const rx = this.w * (0.64 + 0.05 * pulse); const ry = 20 + 3 * pulse;
    const cy = bar.z - 2;
    const turn = t * 0.003;
    this.coals.forEach((c, i) => {
      const a = turn + c.a;
      const near = 0.45 + 0.55 * Math.max(0, Math.sin(a));
      const flick = 0.6 + 0.4 * Math.sin(t * c.rate + c.ph);
      const k = c.size * (0.85 + 0.3 * pulse);
      c.img.setVisible(true).setPosition(bar.x + Math.cos(a) * rx, cy + Math.sin(a) * ry).setDisplaySize(k * 2.2, k)
        .setAlpha((0.45 + 0.45 * pulse) * near * flick);
    });
    this.ring.clear().setVisible(true).fillStyle(0xff8a28, 0.07 + 0.07 * pulse).fillEllipse(bar.x, cy, rx * 2, ry * 2);
    // embers up off it
    for (const e of this.embers) {
      e.life += s;
      if (e.life >= e.max) this.spawnEmber(e);
      e.ph += s * 4; e.x += (e.vx + Math.sin(e.ph) * 14) * s; e.y += e.vy * s;
      const k = e.life / e.max;
      e.img.setVisible(true).setPosition(e.x, e.y).setDisplaySize(e.size * (1 - 0.5 * k), e.size * (1 - 0.5 * k))
        .setAlpha(Math.min(1, k * 6) * (1 - k) * (0.7 + 0.3 * Math.sin(e.ph * 3)));
    }
    // smoke rolling up and drifting off with the wind, swelling and thinning
    for (const p of this.smoke) {
      p.life += s;
      if (p.life >= p.max) this.spawnSmoke(p);
      p.x += p.vx * s; p.y += p.vy * s;
      const k = p.life / p.max;
      const w = (70 + 150 * k) * p.size;
      p.img.setVisible(true).setPosition(p.x, p.y).setDisplaySize(w, w * 0.6).setAlpha(Math.min(1, k * 4) * (1 - k) * 0.55);
    }
  }
}
