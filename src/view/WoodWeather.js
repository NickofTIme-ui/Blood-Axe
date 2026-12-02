// WoodWeather.js — Gallows Wood's weather and light, view only (Nick's level 2 review,
// 2026-11-05: "rain, fog and lantern glow").
//
//   - a cold drizzle slanting across the whole screen, with rings where it hits the mud
//   - a second, nearer sheet of rain in front of everything: heavier, faster streaks, so the
//     rain reads (Nick, 2026-12-02: "rain and mist are barely visible")
//   - low ground fog drifting along the front of the road, in front of the fighters
//   - mist lying at boot height across the whole lane: rows of drifting wisps, each row just
//     in front of the men standing behind it, so their feet wade in it
//   - pools of warm light on the mud under the lanterns (FireLight lights the men in them)
//   - black ferns and grass right at the front edge, sliding past faster than the road
//
// Nothing here touches the sim. Painted replacements for the ferns are on the ChatGPT list.

import { SETTINGS } from '../config/settings.js';
import { DEPTH } from './depths.js';

import { artKey } from './levelArt.js';
const PAINTED_FERNS = ['fern_1', 'fern_2', 'fern_3'].map((n) => artKey('wood', n));

export const WEATHER = {
  drops: 170,       // far rain streaks on screen at once
  slant: 0.22,      // sideways per unit fallen (the wind off the hills)
  fall: [13, 19],   // px a frame
  alpha: [0.16, 0.34],
  nearDrops: 60,    // the near sheet, in front of everything
  nearFall: [24, 32],
  nearAlpha: [0.3, 0.5],
  rings: 4,         // splash rings started a frame
  fogBanks: 7,
  fogAlpha: [0.3, 0.42],
  mistRows: 7,      // rows of boot-height mist across the lane
  mistPerRow: 4,    // wisps in a row across the screen
  mistAlpha: [0.15, 0.25], // (each row overlaps the next, so they add up)
  fernEvery: 210,   // px between foreground clumps (with jitter)
};

function rng(seed) {
  let k = seed;
  return () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
}

export class WoodWeather {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    this.data = stage.data;
    this.makeTextures();
    const W = SETTINGS.width; const H = SETTINGS.height;
    const r = rng(77);
    // the rain: screen-space streaks
    this.rain = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.popups - 40);
    this.drops = Array.from({ length: WEATHER.drops }, () => ({
      x: r() * (W + 200) - 100, y: r() * H, v: WEATHER.fall[0] + r() * (WEATHER.fall[1] - WEATHER.fall[0]), l: 10 + r() * 16,
      a: WEATHER.alpha[0] + r() * (WEATHER.alpha[1] - WEATHER.alpha[0]),
    }));
    // the near sheet: long bright streaks right in front of the camera
    this.nearRain = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.popups - 35);
    this.nearDrops = Array.from({ length: WEATHER.nearDrops }, () => ({
      x: r() * (W + 300) - 150, y: r() * H, v: WEATHER.nearFall[0] + r() * (WEATHER.nearFall[1] - WEATHER.nearFall[0]), l: 30 + r() * 26,
      a: WEATHER.nearAlpha[0] + r() * (WEATHER.nearAlpha[1] - WEATHER.nearAlpha[0]),
    }));
    this.rings = [];
    this.ringG = scene.add.graphics().setDepth(DEPTH.decals + 2);
    // the fog: soft banks low along the front of the road
    this.fog = [];
    for (let i = 0; i < WEATHER.fogBanks; i++) {
      const img = scene.add.image(0, 0, 'wood-fog').setOrigin(0.5).setScrollFactor(1.08, 1)
        .setDepth(SETTINGS.world.floorBottom + 30).setAlpha(WEATHER.fogAlpha[0] + r() * (WEATHER.fogAlpha[1] - WEATHER.fogAlpha[0])).setScale(2.6 + r() * 1.6, 0.34 + r() * 0.16).setTint(0xa4b4c0);
      this.fog.push({ img, x: r() * this.data.width, y: H - 40 - r() * 70, rate: 0.12 + r() * 0.2 });
    }
    // the boot-height mist: rows across the lane from the back to the front, each drawn just
    // above its own z so it covers the feet of anyone standing behind it
    this.mist = [];
    const WW = SETTINGS.world;
    for (let row = 0; row < WEATHER.mistRows; row++) {
      const z = WW.floorTop + 6 + (row / (WEATHER.mistRows - 1)) * (WW.floorBottom - WW.floorTop - 6);
      for (let i = 0; i < WEATHER.mistPerRow; i++) {
        const img = scene.add.image(0, 0, 'wood-mist').setOrigin(0.5, 0.78).setDepth(z + 2)
          .setAlpha(WEATHER.mistAlpha[0] + r() * (WEATHER.mistAlpha[1] - WEATHER.mistAlpha[0]))
          .setScale(0.9 + r() * 0.6, 0.4 + r() * 0.2).setFlipX(r() < 0.5).setTint(0xb0bec8);
        this.mist.push({ img, x: (i + r() * 0.8) * ((W + 700) / WEATHER.mistPerRow), z, rate: 0.18 + r() * 0.22, ph: r() * 6.28 });
      }
    }
    // the lanterns' light on the mud
    for (const l of this.data.lanterns ?? []) {
      const pool = scene.add.image(l.x, l.z + 70, 'glow').setScale(4.2, 1.3).setTint(0xffa850).setAlpha(0.22)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decals + 1);
      scene.tweens.add({ targets: pool, alpha: { from: 0.16, to: 0.26 }, duration: 300 + (l.x % 170), yoyo: true, repeat: -1 });
    }
    // moonlight down through a gap in the pines, at the hanging tree and over the kennels
    // (cold, slanting, a slow drift in it): a stage's `moonlight` [{ x, z, w }]
    for (const m of this.data.moonlight ?? []) {
      const g = scene.add.graphics().setDepth(DEPTH.popups - 60).setBlendMode(Phaser.BlendModes.ADD);
      const top = m.z - 720; const w = m.w ?? 220;
      for (let i = 0; i < 6; i++) {
        const k = i / 5; const ww = w * (0.35 + k * 0.65);
        g.fillStyle(0x9ab4d8, 0.022).fillTriangle(m.x - ww * 0.3 + 120, top, m.x + ww * 0.3 + 120, top, m.x + ww / 2, m.z + 40).fillTriangle(m.x - ww * 0.3 + 120, top, m.x - ww / 2, m.z + 40, m.x + ww / 2, m.z + 40);
      }
      const pool = scene.add.image(m.x, m.z + 60, 'glow').setScale(w / 60, 1.2).setTint(0x9ab4d8).setAlpha(0.18)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.decals + 1);
      scene.tweens.add({ targets: [g, pool], alpha: { from: 0.75, to: 1 }, duration: 2600 + (m.x % 900), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    // the ferns along the front edge
    const f = rng(31);
    for (let x = 60; x < this.data.width * 1.35; x += WEATHER.fernEvery * (0.6 + f() * 0.9)) {
      const kind = f() < 0.6 ? 'wood-fern' : 'wood-grass';
      const pick = f(); const size = 0.8 + f() * 0.7; const flip = f() < 0.5;
      // painted clumps (assets/env/wood/fern_1..3.png) when they're in: kept dark, they're
      // right in front of the camera, but not flat black, so the fronds still read
      const painted = PAINTED_FERNS.filter((k) => scene.textures.exists(k));
      if (painted.length) {
        const key = painted[Math.floor(pick * painted.length)];
        scene.add.image(x, H + 26, key).setOrigin(0.5, 1).setScrollFactor(1.35, 1).setDepth(DEPTH.popups - 50)
          .setScale((100 / scene.textures.get(key).getSourceImage().height) * size).setFlipX(flip).setTint(0x30383e);
        continue;
      }
      scene.add.image(x, H + 18, kind).setOrigin(0.5, 1).setScrollFactor(1.35, 1).setDepth(DEPTH.popups - 50)
        .setScale(size).setFlipX(flip).setTint(0x050708);
    }
  }

  makeTextures() {
    const s = this.scene;
    if (!s.textures.exists('wood-fog')) {
      const c = s.textures.createCanvas('wood-fog', 256, 256); const x = c.context;
      const g = x.createRadialGradient(128, 128, 4, 128, 128, 127);
      g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      c.refresh();
    }
    if (!s.textures.exists('wood-mist')) {
      // a long low wisp: overlapping soft blobs, flat along the ground, ragged on top
      const c = s.textures.createCanvas('wood-mist', 512, 112); const x = c.context; const r = rng(13);
      for (let i = 0; i < 26; i++) {
        const cx = 50 + r() * 412; const cy = 66 + r() * 22; const rad = 22 + r() * 34;
        const g = x.createRadialGradient(cx, cy, 1, cx, cy, rad);
        g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(0.5, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.save(); x.translate(cx, cy); x.scale(2.2, 0.75); x.translate(-cx, -cy);
        x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); x.restore();
      }
      // fade the ends so the wisps melt into each other
      x.globalCompositeOperation = 'destination-in';
      const e = x.createLinearGradient(0, 0, 512, 0);
      e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.2, 'rgba(0,0,0,1)'); e.addColorStop(0.8, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = e; x.fillRect(0, 0, 512, 112);
      x.globalCompositeOperation = 'source-over';
      c.refresh();
    }
    if (!s.textures.exists('wood-fern')) {
      // a fern: arching fronds of little leaflets
      const g = s.make.graphics({ add: false }); const r = rng(5);
      g.fillStyle(0xffffff, 1);
      for (let k = 0; k < 7; k++) {
        const ang = -Math.PI / 2 + (k - 3) * 0.32; const len = 70 + r() * 50;
        for (let i = 0; i < 16; i++) {
          const t = i / 16; const bend = t * t * (k - 3) * 0.25;
          const px = 90 + Math.cos(ang + bend) * len * t; const py = 150 + Math.sin(ang + bend) * len * t;
          const w = 9 * (1 - t) + 2;
          g.fillTriangle(px, py, px - w, py - 3 - w * 0.4, px - 1, py - 5);
          g.fillTriangle(px, py, px + w, py - 3 - w * 0.4, px + 1, py - 5);
        }
        g.lineStyle(2, 0xffffff, 1).lineBetween(90, 150, 90 + Math.cos(ang) * len * 0.9, 150 + Math.sin(ang) * len * 0.9);
      }
      g.generateTexture('wood-fern', 180, 152); g.destroy();
    }
    if (!s.textures.exists('wood-grass')) {
      const g = s.make.graphics({ add: false }); const r = rng(9);
      g.fillStyle(0xffffff, 1);
      for (let i = 0; i < 22; i++) {
        const x = 20 + r() * 100; const h = 40 + r() * 80; const lean = (r() - 0.5) * 40;
        g.fillTriangle(x - 3, 130, x + 3, 130, x + lean, 130 - h);
      }
      g.generateTexture('wood-grass', 140, 132); g.destroy();
    }
  }

  update() {
    const s = this.scene; const W = SETTINGS.width; const H = SETTINGS.height;
    const cam = s.cameras.main;
    // rain
    const g = this.rain.clear();
    for (const d of this.drops) {
      d.y += d.v; d.x -= d.v * WEATHER.slant;
      if (d.y > H + 20) { d.y = -20 - (d.x * 7 % 40); d.x = (d.x * 13 + 331) % (W + 200) - 100 + 200 * WEATHER.slant; }
      if (d.x < -100) d.x += W + 200;
      g.lineStyle(1, 0xc8d6e0, d.a).lineBetween(d.x, d.y, d.x + d.l * WEATHER.slant, d.y - d.l);
    }
    // the near sheet: a soft wide streak with a bright core
    const n = this.nearRain.clear();
    for (const d of this.nearDrops) {
      d.y += d.v; d.x -= d.v * WEATHER.slant;
      if (d.y > H + 60) { d.y = -60 - (d.x * 7 % 60); d.x = (d.x * 17 + 457) % (W + 300) - 150 + 300 * WEATHER.slant; }
      if (d.x < -150) d.x += W + 300;
      const tx = d.x + d.l * WEATHER.slant; const ty = d.y - d.l;
      n.lineStyle(3, 0xc8d6e0, d.a * 0.35).lineBetween(d.x, d.y, tx, ty);
      n.lineStyle(1.4, 0xe6eef4, d.a).lineBetween(d.x, d.y, tx, ty);
    }
    // splash rings on the road
    const B = this.stage.world.bounds;
    for (let i = 0; i < WEATHER.rings; i++) {
      const k = (s.time.now * 0.37 + i * 911 + this.rings.length * 53) % 1;
      this.rings.push({ x: cam.scrollX + ((s.time.now * 1.7 + i * 337) % W), z: B.minZ + k * (B.maxZ - B.minZ + 20), t: 0 });
    }
    const rg = this.ringG.clear();
    for (const r of this.rings) {
      r.t++;
      const k = r.t / 18;
      rg.lineStyle(1, 0xd0dce6, 0.42 * (1 - k)).strokeEllipse(r.x, r.z, 4 + k * 14, 1.5 + k * 4);
    }
    this.rings = this.rings.filter((r) => r.t < 18);
    // fog drifts with the wind
    const sx = cam.scrollX * 1.08;
    for (const f of this.fog) {
      f.x += f.rate;
      let x = f.x - sx;
      const span = W + 900;
      x = ((x % span) + span) % span - 450;
      f.img.setPosition(x + sx, f.y + Math.sin(s.time.now / 2400 + f.x) * 6);
    }
    // the boot-height mist drifts the same way, wrapping round the camera
    const mspan = W + 700;
    for (const m of this.mist) {
      m.x += m.rate;
      const x = (((m.x - cam.scrollX) % mspan) + mspan) % mspan - 350;
      m.img.setPosition(x + cam.scrollX, m.z + Math.sin(s.time.now / 3100 + m.ph) * 2);
    }
  }
}
