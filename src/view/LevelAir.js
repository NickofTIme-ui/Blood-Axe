// LevelAir.js — The air and ground round the fight, view only, all from code (Nick, 2026-12-22,
// ways to improve the graphics without new art: ideas 5 to 10).
//
//   light pools    soft flickering light on the floor under the braziers, torches and fires
//                  (the wood's lanterns and the lantern posts already have their own)
//   heat shimmer   the picture wavers over fires, burning roofs, the furnace and the grates
//   shockwave      a small ripple out from a heavy blow, and a brief light on it. No pause.
//   light shafts   pale beams with dust hanging in them, in the mine and the Black Keep
//   ground dust    boots and landings throw up what the floor is: mud, dirt, ash, stone dust
//   soft distance  the far backdrop and the strip nearest the camera are a touch out of focus,
//                  so the lane is the sharpest thing on the screen
//
// The shimmer and the ripple are drawn by the camera pass (view/postGrade.js). ?noair in the
// address turns all of it off (to compare).

import { SETTINGS } from '../config/settings.js';
import { DEPTH } from './depths.js';
import { softTex } from '../effects/Gore.js';

const rand = (a, b) => a + Math.random() * (b - a);

// What the floor throws up, per theme: colour, how thick, how big, how high; `drops`: wet mud
// flicks up in beads instead of hanging as a cloud.
export const GROUND = {
  default: { tint: 0x8a7a60, a: 0.34, size: 1, rise: 14 },
  village: { tint: 0x8c8178, a: 0.36, size: 1.05, rise: 18 },             // ash
  wood: { tint: 0x4a4034, a: 0.3, size: 0.6, rise: 6, drops: 0x3a3026 },  // mud
  gallows: { tint: 0x4a4034, a: 0.3, size: 0.6, rise: 6, drops: 0x3a3026 },
  mine: { tint: 0x8a745c, a: 0.36, size: 1, rise: 14 },                   // rock dust
  ascent: { tint: 0xb4aca2, a: 0.36, size: 0.95, rise: 11 },             // frozen dirt (the snow lies only in patches)
  gates: { tint: 0x8e8a86, a: 0.32, size: 0.95, rise: 13 },
  keep: { tint: 0x6e6874, a: 0.34, size: 1, rise: 14 },                   // ash and old stone
};
// Where beams come down, [from, to] along the level (indoors, clear of the fire rooms).
export const SHAFTS = {
  mine: { spans: [[200, 5700], [11050, 11700]], tint: 0xd8ccb0, a: 0.6 },
  keep: { spans: [[1950, 3650], [10050, 11650], [15950, 17350]], tint: 0xa8b6de, a: 0.85 },
};
const SHAFT_EVERY = 620;
const STRIDE = 46;        // px of ground between puffs at a run
const BIG = 8;            // a blow that shakes the screen this hard sends a ripple out
const FAR_BLUR = 1.1;     // px out of focus: the farthest layers (nearer ones less)...
const NEAR_BLUR = 1.3;    // ...and the dark strip in front of the lane

// Which blows ripple the air: how strongly, 0 = not at all.
export function rippleOf(e) {
  if (e.superCrit) return 1;
  const m = e.move ?? {};
  if ((m.shake ?? 0) >= BIG) return Math.min(1, 0.5 + (m.shake - BIG) * 0.08);
  return e.crit ? 0.45 : 0;
}

// How far out of focus a layer is, by how fast it passes (its scroll factor), in game pixels.
export function blurFor(scroll) {
  if (scroll > 1.05) return NEAR_BLUR;
  return scroll < 0.6 ? FAR_BLUR * (1 - scroll / 0.6 * 0.6) : 0;
}

// A copy of a picture out of focus, still joining up where it repeats sideways.
function softCopy(scene, key, texels) {
  const r = Math.round(texels * 10) / 10;
  const id = `${key}~soft${r}`;
  if (scene.textures.exists(id)) return id;
  const img = scene.textures.get(key).getSourceImage();
  if (!img?.width || !img.height) return null;
  const { width: w, height: h } = img;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (!('filter' in x)) return null; // (an old Safari: it stays sharp)
  // The picture with its neighbours round it first, sharp, and only then ONE blur over the lot.
  // (Three blurred copies side by side each thinned out at their own edge, so where they met the
  // sky was a quarter see-through: a dark line down the sky at every repeat, 2026-12-24.)
  const m = Math.ceil(r * 3) + 1;
  const wide = document.createElement('canvas'); wide.width = w + m * 2; wide.height = h + m * 2;
  const wx = wide.getContext('2d');
  for (const dx of [-w, 0, w]) {
    wx.drawImage(img, m + dx, m);
    wx.drawImage(img, 0, 0, w, 1, m + dx, 0, w, m); // (its top and bottom rows run on)
    wx.drawImage(img, 0, h - 1, w, 1, m + dx, m + h, w, m);
  }
  x.filter = `blur(${r}px)`;
  x.drawImage(wide, -m, -m);
  scene.textures.addCanvas(id, c);
  return id;
}

export class LevelAir {
  constructor(scene, stage, post) {
    this.scene = scene;
    this.stage = stage;
    this.post = post;
    this.theme = stage.data?.theme;
    this.ground = GROUND[this.theme] ?? GROUND.default;
    this.enabled = !new URLSearchParams(location.search).has('noair');
    this.steps = new Map();
    this.pools = [];
    this.shafts = [];
    this.motes = [];
    this.t = 0;
    if (!this.enabled) return;
    softTex(scene);
    this.makePools();
    this.makeShafts();
    this.softenDistance();
    const ev = scene.world?.events ?? stage.world?.events;
    this.listen(ev);
  }

  listen(ev) {
    // (a real footfall, where one is called, is better than counting the ground covered)
    const step = ({ x, z, heavy, surface, floor = 0 }) => {
      this.feet = true;
      if (surface !== 'water') this.puff({ x, z, floor }, heavy ? 3 : 1, heavy ? 1.1 : 0.7);
    };
    this.scene.events.on('footfall', step);
    this.scene.events.once('shutdown', () => this.scene.events.off('footfall', step));
    if (!ev?.on) return;
    ev.on('hit', (e) => { const k = rippleOf(e); if (k > 0) this.blow(e.x, e.z - (e.h ?? 0), k); });
    ev.on('leapSmash', ({ x, z }) => this.blow(x, z, 1));
    ev.on('bossStomp', ({ x, z }) => this.blow(x, z, 0.7));
    ev.on('jumpLand', ({ fighter: f }) => this.puff(f, 4, 1));
    ev.on('landHard', ({ fighter: f }) => this.puff(f, 6, 1.25));
    ev.on('roll', ({ fighter: f }) => this.puff(f, 3, 0.8));
  }

  // ------------------------------------------------------------ light on the floor

  makePools() {
    const d = this.stage.data ?? {};
    const color = this.theme === 'keep' ? 0xa088ff : 0xffa050;
    const add = (x, z, w, a, tint = color) => {
      const up = Math.max(0, this.stage.terrain?.groundAt?.(x, z) ?? 0);
      const img = this.scene.add.image(x, z - up + 4, 'soft').setTint(tint).setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(w, w * 0.3).setAlpha(a).setDepth(up > 0 ? z - 0.3 : DEPTH.decals + 1);
      const p = { img, a, seed: x * 0.013 + z };
      this.pools.push(p);
      return p;
    };
    if (this.theme !== 'wood' && this.theme !== 'gallows') for (const l of d.lanterns ?? []) add(l.x, l.z, 300, 0.2);
    for (const l of d.firelight ?? []) add(l.x, l.z + 40, l.r * 1.5, 0.16 * (l.k ?? 0.7), 0xff8a3a);
    for (const hz of this.stage.hazards ?? []) {
      if (hz.type !== 'fire' || hz.look === 'steam' || hz.look === 'breath') continue; // (breath: the King's, not a standing fire)
      add(hz.x, hz.z + 6, 280, 0.2, 0xff8a3a).hz = hz;
    }
  }

  // ------------------------------------------------------------ beams and dust

  makeShafts() {
    const S = SHAFTS[this.theme];
    if (!S) return;
    const s = this.scene;
    if (!s.textures.exists('air-shaft')) {
      // a beam: soft at both sides, widening as it falls, gone before it reaches the floor
      const W = 256, H = 256;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d');
      const img = x.createImageData(W, H);
      for (let j = 0; j < H; j++) {
        const t = j / (H - 1);
        const half = 22 + 46 * t; const mid = 92 + 58 * t;
        const down = Math.min(1, t / 0.12) * (1 - t) ** 0.7;
        for (let i = 0; i < W; i++) {
          const u = (i - mid) / half;
          const strands = 0.7 + 0.3 * Math.sin(u * 7 + 1) * Math.sin(u * 15);
          const o = (j * W + i) * 4;
          img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
          img.data[o + 3] = Math.round(255 * down * strands * Math.max(0, 1 - u * u) ** 1.2);
        }
      }
      x.putImageData(img, 0, 0);
      s.textures.addCanvas('air-shaft', c);
    }
    const foot = SETTINGS.world.floorTop + 90;
    for (const [x0, x1] of S.spans) {
      for (let x = x0 + 160, i = 0; x < x1 - 100; x += SHAFT_EVERY * (0.75 + 0.5 * ((i * 0.618) % 1)), i++) {
        const w = 250 + 110 * ((i * 0.37) % 1);
        const beam = s.add.image(x, foot, 'air-shaft').setOrigin(0.58, 1).setDisplaySize(w, foot + 60)
          .setTint(S.tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 5).setAlpha(0);
        const pool = s.add.image(x + 6, foot - 14, 'soft').setTint(S.tint).setBlendMode(Phaser.BlendModes.ADD)
          .setDisplaySize(w * 0.8, 56).setDepth(DEPTH.decals + 1).setAlpha(0);
        this.shafts.push({ beam, pool, x, w, a: S.a, seed: i * 2.4 + x0 });
      }
    }
    for (let i = 0; i < 34; i++) {
      const img = s.add.image(0, 0, 'soft').setTint(S.tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + 5.1).setVisible(false);
      this.motes.push({ img, u: rand(-0.4, 0.4), y: rand(20, foot - 20), v: rand(-0.12, 0.05), ph: rand(0, 6.28), size: rand(0.03, 0.075), n: i });
    }
  }

  drawShafts(cam) {
    if (!this.shafts.length) return;
    const near = [];
    for (const S of this.shafts) {
      const on = S.x + S.w > cam.left && S.x - S.w < cam.right;
      S.beam.setVisible(on); S.pool.setVisible(on);
      if (!on) continue;
      near.push(S);
      const k = 0.86 + 0.14 * Math.sin(this.t * 0.011 + S.seed);
      S.beam.setAlpha(S.a * k); S.pool.setAlpha(S.a * 0.2 * k);
    }
    const foot = SETTINGS.world.floorTop + 90;
    for (const m of this.motes) {
      if (!near.length) { m.img.setVisible(false); continue; }
      const S = near[m.n % near.length];
      // (straight up and down with a little sway: there's no wind in here)
      m.y += m.v; if (m.y < 10) m.y = foot - 20; if (m.y > foot - 15) m.y = 15;
      const t = m.y / foot;
      const x = S.x + (t - 1) * S.w * 0.24 + m.u * S.w * (0.3 + 0.5 * t) + Math.sin(this.t * 0.008 + m.ph) * 5;
      m.img.setVisible(true).setPosition(x, m.y).setScale(m.size).setAlpha(0.55 * (0.5 + 0.5 * Math.sin(this.t * 0.02 + m.ph)) * Math.min(1, (1 - t) * 4));
    }
  }

  // ------------------------------------------------------------ what boots throw up

  puff(f, n, size = 1) {
    if (!this.enabled || !f || f.stats?.hover || (f.floor ?? 0) < -1) return;
    if (this.scene.groundCopies?.inWater?.has(f)) return; // (water has its own splashes)
    const s = this.scene; const G = this.ground;
    const y = f.z - Math.max(0, f.floor ?? 0);
    const cam = s.cameras.main.worldView;
    if (f.x < cam.left - 60 || f.x > cam.right + 60) return;
    for (let i = 0; i < n; i++) {
      const spread = n > 1 ? rand(-16, 16) * size : rand(-5, 5);
      const img = s.add.image(f.x + spread, y - rand(0, 4), 'soft').setTint(G.tint).setAlpha(Math.min(0.75, G.a * rand(1.1, 1.6)))
        .setScale(rand(0.3, 0.46) * size * G.size, rand(0.17, 0.27) * size * G.size).setDepth(f.z + 0.6);
      s.tweens.add({
        targets: img, x: img.x + spread * 0.9, y: img.y - rand(0.4, 1) * G.rise * size, scaleX: img.scaleX * 2.3, scaleY: img.scaleY * 2.3, alpha: 0,
        duration: rand(320, 560), ease: 'Quad.easeOut', onComplete: () => img.destroy(),
      });
      if (G.drops == null) continue;
      const bead = s.add.image(f.x + spread, y - 2, 'soft').setTint(G.drops).setAlpha(0.9).setScale(rand(0.035, 0.07)).setDepth(f.z + 0.7);
      const vx = spread * 1.2 + rand(-8, 8); const up = rand(6, 16) * size; const x0 = bead.x; const y0 = bead.y;
      s.tweens.addCounter({
        from: 0, to: 1, duration: rand(240, 380),
        onUpdate: (tw) => { const k = tw.getValue(); bead.setPosition(x0 + vx * k, y0 - up * 4 * k * (1 - k)); },
        onComplete: () => bead.destroy(),
      });
    }
  }

  walkDust() {
    const seen = new Set();
    for (const v of this.scene.views?.values() ?? []) {
      const f = v.fighter ?? v.f;
      if (!f || f.state === 'dead') continue;
      seen.add(f);
      let p = this.steps.get(f);
      if (!p) { this.steps.set(f, { x: f.x, z: f.z, d: 0 }); continue; }
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      p.x = f.x; p.z = f.z;
      const up = (f.h ?? 0) - Math.max(0, f.floor ?? 0) > 1;
      if (up || d > 40 || d < 0.4) continue; // (in the air, moved by the level, or standing)
      p.d += d;
      const fast = d > 3.2;
      if (p.d < STRIDE * (fast ? 1 : 1.5)) continue;
      p.d = 0;
      this.puff(f, fast ? 2 : 1, fast ? 0.85 : 0.6);
    }
    for (const f of this.steps.keys()) if (!seen.has(f)) this.steps.delete(f);
  }

  // ------------------------------------------------------------ a heavy blow

  blow(x, y, k) {
    if (!this.enabled) return;
    const cam = this.scene.cameras.main.worldView;
    if (x < cam.left - 40 || x > cam.right + 40) return;
    this.shock = { x, y, k, t: 0 };
    const img = this.scene.add.image(x, y, 'soft').setTint(0xffc890).setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.2 + k).setAlpha(0.34 * k).setDepth(DEPTH.popups - 3);
    this.scene.tweens.add({ targets: img, scale: 2.4 + 1.6 * k, alpha: 0, duration: 150, ease: 'Quad.easeOut', onComplete: () => img.destroy() });
  }

  // ------------------------------------------------------------ out of focus, far and near

  softenDistance() {
    if (this.scene.sys.renderer.type !== Phaser.WEBGL) return;
    for (const o of this.scene.children.list) {
      if (o.type !== 'TileSprite' && o.type !== 'Image') continue;
      const px = blurFor(o.scrollFactorX);
      const near = o.scrollFactorX > 1.05;
      if (!px || o.scrollFactorX === 0 || o.blendMode === Phaser.BlendModes.ADD) continue;
      if (near ? o.depth < DEPTH.popups - 60 : o.depth > DEPTH.floor) continue;
      const src = o.type === 'TileSprite' ? o.displayTexture : o.texture;
      const fr = o.type === 'TileSprite' ? o.displayFrame : o.frame;
      const scale = Math.abs(o.type === 'TileSprite' ? o.tileScaleX : o.scaleX) || 1;
      // (whole pictures only, and none so small that they're soft already)
      if (!src || src.key.includes('~soft') || fr.name !== '__BASE' || src.source[0].width < 200) continue;
      const key = softCopy(this.scene, src.key, Math.min(6, px / scale));
      if (key) o.setTexture(key);
    }
  }

  // ------------------------------------------------------------ every frame

  update(paused = false) {
    if (!this.enabled) return;
    this.t += 1;
    const cam = this.scene.cameras.main.worldView;
    for (const p of this.pools) {
      const on = p.img.x + 300 > cam.left && p.img.x - 300 < cam.right && (!p.hz || this.stage.hazards.includes(p.hz));
      p.img.setVisible(on);
      if (!on) continue;
      const burst = p.hz && this.stage.firePhase?.(p.hz) === 'burst';
      const flick = 0.84 + 0.1 * Math.sin(this.t * 0.21 + p.seed) + 0.06 * Math.sin(this.t * 0.47 + p.seed * 3);
      p.img.setAlpha(p.a * (burst ? 1.8 : 1) * flick);
    }
    this.drawShafts(cam);
    if (!paused && !this.feet) this.walkDust();
    this.feedPass(cam, paused);
  }

  // the heat and the ripple, handed to the camera pass in shares of the screen
  feedPass(cam, paused) {
    const P = this.post;
    if (!P) return;
    const heat = [];
    const add = (x0, x1, y, h, k) => {
      const a = Math.max(x0, cam.left - 60); const b = Math.min(x1, cam.right + 60);
      if (b - a < 4 || heat.length >= 4) return;
      heat.push([(((a + b) / 2) - cam.x) / cam.width, (y - cam.y) / cam.height, (b - a) / 2 / cam.width, h / cam.height, k]);
    };
    for (const r of this.scene.roofFires ?? []) if (r.visible !== false) add(r.x0, r.x0 + r.w, r.y, 150, 0.8);
    // (the big fires painted on the backdrop: over their flames, behind the lane)
    for (const l of this.stage.data?.firelight ?? []) add(l.x - 90, l.x + 90, l.z - 40, 190, 0.7);
    for (const p of this.pools) {
      if (!p.hz || !p.img.visible) continue;
      const burst = this.stage.firePhase?.(p.hz) === 'burst';
      add(p.hz.x - 60, p.hz.x + 60, p.hz.z, burst ? 190 : 110, burst ? 1 : 0.6);
    }
    for (const l of this.stage.data?.lanterns ?? []) if (this.theme !== 'wood') add(l.x - 26, l.x + 26, l.z - Math.max(0, this.stage.terrain?.groundAt?.(l.x, l.z) ?? 0) - 60, 80, 0.5);
    P.heat = heat;
    const S = this.shock;
    if (S && !paused) S.t += Math.min(50, (this.scene.viewDelta ?? this.scene.game.loop.delta) || 16.7) / 260;
    if (S && S.t >= 1) this.shock = null;
    P.shock = this.shock ? [(S.x - cam.x) / cam.width, (S.y - cam.y) / cam.height, 0.02 + 0.15 * S.t, S.k * (1 - S.t) ** 1.5] : null;
  }
}
