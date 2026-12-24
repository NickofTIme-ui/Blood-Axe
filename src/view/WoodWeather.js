// WoodWeather.js — Gallows Wood's weather and light, view only (Nick's level 2 review,
// 2026-11-05: "rain, fog and lantern glow").
//
//   - rain in three depths (Nick, 2026-12-05: "the rain falls in straight lines, RANDOM
//     PATTERN"): a far sheet of small faint streaks behind the fighters, a middle sheet, and a
//     few big soft streaks right in front of the camera. Every streak gets its own length,
//     speed, thickness, brightness and lean, respawns at a random spot (no columns, no
//     repeating rhythm), and the wind gusts and eases so the whole sheet sways. The sheets
//     slide against the camera at different rates, so the rain sits in the world.
//   - splashes where it hits the mud: a flat ring and a few droplets thrown up, at random
//     spots across the lane, sized for how near they are
//   - low ground fog drifting along the front of the road, in front of the fighters
//   - mist lying at boot height across the lane: loose, ragged patches of it (Nick,
//     2026-12-05: "mist is coming across like lines"), each at its own spot in the lane and
//     its own size, thickness and drift, thickening and thinning slowly, feathered on every
//     side, so no rows or stripes show. Each patch draws just in front of the men standing
//     behind it, so their feet wade in it
//   - pools of warm light on the mud under the lanterns (FireLight lights the men in them)
//   - black ferns and grass right at the front edge, sliding past faster than the road
//
// Nothing here touches the sim. Painted replacements for the ferns are on the ChatGPT list.

import { SETTINGS } from '../config/settings.js';
import { DEPTH } from './depths.js';

import { artKey } from './levelArt.js';
const PAINTED_FERNS = ['fern_1', 'fern_2', 'fern_3'].map((n) => artKey('wood', n));

export const WEATHER = {
  // the rain's three sheets: count on screen, fall speed (px a frame), streak length and
  // thickness (px), alpha, how far it slides against the camera, and its draw depth
  rain: [
    { n: 200, fall: [8, 13], len: [7, 16], thick: [0.8, 1.3], alpha: [0.10, 0.24], par: 0.55, depth: DEPTH.decals + 3, tex: 'rain-streak' },
    { n: 150, fall: [14, 21], len: [14, 30], thick: [1, 1.8], alpha: [0.16, 0.34], par: 1, depth: DEPTH.popups - 40, tex: 'rain-streak' },
    { n: 26, fall: [26, 36], len: [40, 80], thick: [4, 7], alpha: [0.10, 0.22], par: 1.5, depth: DEPTH.popups - 35, tex: 'rain-streak-soft' },
  ],
  slant: 0.17,      // sideways per unit fallen (the wind off the hills), before gusts
  gust: 0.09,       // how far the gusts swing the slant either way
  lean: 0.05,       // each streak's own lean either side of the wind
  splashes: 3.2,    // splashes started a frame, on average
  fogBanks: 7,
  fogAlpha: [0.3, 0.42],
  mistPatches: 26,  // patches of boot-height mist around the camera (they wrap round it)
  mistAlpha: [0.24, 0.42], // (patches overlap and add up: above ~0.3 the floor goes white)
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
    // the rain: three sheets of streaks, screen-space, each streak its own
    this.sheets = WEATHER.rain.map((L) => ({
      L,
      drops: Array.from({ length: L.n }, () => {
        const d = { img: scene.add.image(0, 0, L.tex).setOrigin(0.5, 1).setScrollFactor(0).setDepth(L.depth).setTint(0xc8d6e0) };
        this.respawn(d, L, true);
        return d;
      }),
    }));
    this.lastScroll = null;
    this.splashes = [];
    this.splashG = scene.add.graphics().setDepth(DEPTH.decals + 2);
    // (both kinds of ground fog below are the stand-in for view/LivingFog.js, where there's no shader)
    const living = scene.livingFog?.enabled;
    // the fog: soft banks low along the front of the road
    this.fog = [];
    for (let i = 0; i < (living ? 0 : WEATHER.fogBanks); i++) {
      const img = scene.add.image(0, 0, 'wood-fog').setOrigin(0.5).setScrollFactor(1.08, 1)
        .setDepth(SETTINGS.world.floorBottom + 30).setAlpha(WEATHER.fogAlpha[0] + r() * (WEATHER.fogAlpha[1] - WEATHER.fogAlpha[0])).setScale(2.6 + r() * 1.6, 0.34 + r() * 0.16).setTint(0xa4b4c0);
      this.fog.push({ img, x: r() * this.data.width, y: H - 40 - r() * 70, rate: 0.12 + r() * 0.2 });
    }
    // the boot-height mist: ragged patches scattered through the lane, each drawn just above
    // its own z so it covers the feet of anyone standing behind it
    this.mist = [];
    const WW = SETTINGS.world; const R = Math.random;
    const span = W + 900;
    for (let i = 0; i < (living ? 0 : WEATHER.mistPatches); i++) {
      // spread across the screen evenly-ish (so no bare gaps), then jittered
      const z = WW.floorTop + 4 + Math.pow(R(), 0.85) * (WW.floorBottom - WW.floorTop + 10);
      const a = WEATHER.mistAlpha[0] + R() * (WEATHER.mistAlpha[1] - WEATHER.mistAlpha[0]);
      const img = scene.add.image(0, 0, `wood-mist-${i % 3}`).setOrigin(0.5, 0.62).setDepth(z + 2)
        .setScale(0.8 + R() * 0.9, 0.45 + R() * 0.45).setFlipX(R() < 0.5).setFlipY(R() < 0.3).setTint(0xb0bec8).setAlpha(a);
      this.mist.push({ img, a, x: ((i + R() * 0.9) / WEATHER.mistPatches) * span, z, rate: 0.08 + R() * 0.3, ph: R() * 6.28, breathe: 2600 + R() * 4200 });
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

  // a streak starts somewhere random above (or, at the start, anywhere on) the screen, with
  // its own speed, length, thickness, brightness and lean
  respawn(d, L, anywhere = false) {
    const W = SETTINGS.width; const H = SETTINGS.height; const R = Math.random;
    const pick = (a) => a[0] + R() * (a[1] - a[0]);
    d.k = R(); // 0 = the slow, short, faint end of the sheet, 1 = the fast, long end
    d.v = L.fall[0] + (L.fall[1] - L.fall[0]) * (0.6 * d.k + 0.4 * R());
    d.l = L.len[0] + (L.len[1] - L.len[0]) * (0.6 * d.k + 0.4 * R());
    d.w = pick(L.thick);
    d.a = pick(L.alpha);
    d.lean = (R() * 2 - 1) * WEATHER.lean;
    d.x = R() * (W + 360) - 120;
    d.y = anywhere ? R() * (H + 80) - 40 : -d.l - R() * H * 0.35;
    d.img.setAlpha(d.a).setScale(d.w / d.img.width, d.l / d.img.height);
  }

  makeTextures() {
    const s = this.scene;
    // a rain streak: bright at the falling head, fading up the tail, soft at the sides
    const streak = (key, w, soft) => {
      if (s.textures.exists(key)) return;
      const c = s.textures.createCanvas(key, w, 64); const x = c.context;
      for (let i = 0; i < w; i++) {
        const e = Math.abs((i + 0.5) / w - 0.5) * 2; // 0 at the middle, 1 at the edge
        const side = soft ? Math.exp(-e * e * 3) : Math.max(0, 1 - e * e);
        const g = x.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.55, `rgba(255,255,255,${0.35 * side})`);
        g.addColorStop(0.92, `rgba(255,255,255,${side})`);
        g.addColorStop(1, `rgba(255,255,255,${0.5 * side})`);
        x.fillStyle = g; x.fillRect(i, 0, 1, 64);
      }
      c.refresh();
    };
    streak('rain-streak', 3, false);
    streak('rain-streak-soft', 12, true);
    if (!s.textures.exists('wood-fog')) {
      const c = s.textures.createCanvas('wood-fog', 256, 256); const x = c.context;
      const g = x.createRadialGradient(128, 128, 4, 128, 128, 127);
      g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(0.45, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      c.refresh();
    }
    // mist patches: a loose cloud of soft blobs, thicker in the middle, feathered away on
    // every side (no flat bottom edge, so overlapping patches never line up into bands)
    for (let v = 0; v < 3; v++) {
      const key = `wood-mist-${v}`;
      if (s.textures.exists(key)) continue;
      const Wd = 512; const Hd = 192;
      const c = s.textures.createCanvas(key, Wd, Hd); const x = c.context; const r = rng(13 + v * 101);
      for (let i = 0; i < 70; i++) {
        const u = (r() + r() + r()) / 3; const w = (r() + r()) / 2; // bunched toward the middle
        const cx = 40 + u * (Wd - 80); const cy = 30 + w * (Hd - 60); const rad = 14 + r() * 40;
        const g = x.createRadialGradient(cx, cy, 1, cx, cy, rad);
        const k = 0.08 + r() * 0.2;
        g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(0.55, `rgba(255,255,255,${k * 0.45})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.save(); x.translate(cx, cy); x.rotate((r() - 0.5) * 0.5); x.scale(1.4 + r() * 1.4, 0.6 + r() * 0.5); x.translate(-cx, -cy);
        x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); x.restore();
      }
      // feather the whole patch away toward its edges (an oval fade)
      x.globalCompositeOperation = 'destination-in';
      x.save(); x.translate(Wd / 2, Hd / 2); x.scale(1, Hd / Wd);
      const e = x.createRadialGradient(0, 0, 0, 0, 0, Wd / 2);
      e.addColorStop(0, 'rgba(0,0,0,1)'); e.addColorStop(0.45, 'rgba(0,0,0,0.85)'); e.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = e; x.fillRect(-Wd / 2, -Wd / 2, Wd, Wd); x.restore();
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
    const dt = Math.min(3, (s.game.loop.delta || 16.7) / 16.7);
    const t = s.time.now;
    // the wind gusts and eases: two slow swells that never quite line up
    const wind = WEATHER.slant + WEATHER.gust * (0.65 * Math.sin(t / 2300) + 0.35 * Math.sin(t / 830 + 1.7));
    const dScroll = this.lastScroll == null ? 0 : cam.scrollX - this.lastScroll;
    this.lastScroll = cam.scrollX;
    for (const { L, drops } of this.sheets) {
      for (const d of drops) {
        const sl = wind + d.lean;
        d.y += d.v * dt; d.x -= d.v * sl * dt + dScroll * L.par;
        if (d.y - d.l > H + 10) this.respawn(d, L);
        if (d.x < -140) d.x += W + 360; else if (d.x > W + 240) d.x -= W + 360;
        d.img.setPosition(d.x, d.y).setRotation(Math.atan(sl));
      }
    }
    // splashes on the road, at random spots: bigger and brighter nearer the camera
    const B = this.stage.world.bounds;
    let n = Math.floor(WEATHER.splashes * dt + Math.random());
    while (n-- > 0) {
      const k = Math.random();
      const near = Math.pow(Math.random(), 0.7); // 0 = back of the lane, 1 = the front
      this.splashes.push({
        x: cam.scrollX + Math.random() * W, z: B.minZ + near * (B.maxZ - B.minZ + 20), t: 0,
        life: 12 + k * 10, size: (0.6 + near * 0.8) * (0.7 + Math.random() * 0.6),
        drops: Array.from({ length: Math.floor(Math.random() * 4) }, () => ({ vx: (Math.random() * 2 - 1) * 1.3, vy: -1 - Math.random() * 1.6 })),
      });
    }
    const sg = this.splashG.clear();
    const painted = s.textures.exists('fx-splash');
    this.splashPool ??= [];
    for (const p of this.splashes) {
      p.t += dt;
      const k = p.t / p.life; const sz = p.size;
      // (the painted splash, small and soft, not a thin white code ring: Nick's old-art sweep, 2026-12-13)
      if (painted) {
        p.img ??= (this.splashPool.pop() ?? s.add.image(0, 0, 'fx-splash').setTint(0xc8d6e0)).setVisible(true);
        p.img.setPosition(p.x, p.z + 1).setDisplaySize((6 + k * 16) * sz, (3 + k * 6) * sz).setAlpha(0.32 * (1 - k) * Math.min(1, sz)).setDepth(p.z + 0.2);
      } else sg.lineStyle(1, 0xd0dce6, 0.3 * (1 - k) * Math.min(1, sz)).strokeEllipse(p.x, p.z, (3 + k * 13) * sz, (1.2 + k * 3.6) * sz);
      for (const q of p.drops) {
        const tt = p.t; const px = p.x + q.vx * tt * sz; const py = p.z + (q.vy * tt + 0.16 * tt * tt) * sz;
        if (py <= p.z) sg.fillStyle(0xdbe5ee, 0.55 * (1 - k)).fillRect(px, py, sz > 1 ? 1.6 : 1, sz > 1 ? 1.6 : 1);
      }
    }
    for (const p of this.splashes) if (p.t >= p.life && p.img) { p.img.setVisible(false); this.splashPool.push(p.img); p.img = null; }
    this.splashes = this.splashes.filter((p) => p.t < p.life);
    // fog drifts with the wind
    const sx = cam.scrollX * 1.08;
    for (const f of this.fog) {
      f.x += f.rate * dt;
      let x = f.x - sx;
      const span = W + 900;
      x = ((x % span) + span) % span - 450;
      f.img.setPosition(x + sx, f.y + Math.sin(s.time.now / 2400 + f.x) * 6);
    }
    // the boot-height mist drifts the same way, each patch at its own pace, thickening and
    // thinning, wrapping round the camera
    const mspan = W + 900;
    for (const m of this.mist) {
      m.x += m.rate * dt;
      const x = (((m.x - cam.scrollX) % mspan) + mspan) % mspan - 450;
      m.img.setPosition(x + cam.scrollX, m.z + Math.sin(t / 3100 + m.ph) * 3)
        .setAlpha(m.a * (0.7 + 0.3 * Math.sin(t / m.breathe + m.ph)));
    }
  }
}
