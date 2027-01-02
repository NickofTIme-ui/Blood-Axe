// BladeFire.js — Oathkeeper burns (Nick, 15 Dec 2026: "the sword needs to be enchanted in
// fire", "dont just cheaply add fire", "well implemented"; then, on the preview: peak power
// "after use of magic it can flame like that for a second, but normally less flame but
// still a enchanted shimmer").
//
// Four layers, all additive, all riding the blade of the pose on screen:
//  - the molten knotwork: the hot blade baked per pose (tools/greatsword/fire/
//    bake-blade-fire.py -> <sheet>-fire.png), pulsing, with a glint that runs guard to tip
//  - flame tongues (assets/fx/blade-flame-strip.png, a painted looping tongue) along the
//    up-wind edge, leaning away from how he and the blade move
//  - embers that drift off the blade
//  - the warm light the blade throws on him and the ground
// Power 0 = the everyday shimmer (small wisps near the tip, a few embers); power 1 = the
// blaze, for about a second after he casts (Firebolt, the King's Wrath, Kingsfire).
import { BLADE_FIRE } from '../data/bladeFire.js';
import { bladeWorldPoint } from './BladeTrail.js';

const FLAME_FRAMES = 24, FLAME_FPS = 26, FLAMES = 14, EMBERS = 36;
const MAGIC = ['cast', 'wrath', 'kingsfire'];
// the blaze after magic: up in 0.15 s, held 1 s, gone over 0.8 s
const RISE = 150, HOLD = 1000, FALL = 800;

const glowKey = (name) => `ulricOath-${name}-fire`;

export function preloadBladeFire(scene) {
  for (const [name, d] of Object.entries(BLADE_FIRE)) scene.load.image(glowKey(name), d.glow);
  scene.load.image('blade-flame', 'assets/fx/blade-flame-strip.png'); // 24 frames of 96x192, cut in installBladeFire
  scene.load.image('blade-ember', 'assets/fx/blade-ember.png');
  scene.load.image('blade-light', 'assets/fx/blade-light.png');
}

// cut each glow sheet into the same f0..fn frames as its pose sheet
export function installBladeFire(scene, sheets) {
  if (scene.textures.exists('blade-flame')) {
    const ft = scene.textures.get('blade-flame');
    for (let i = 0; i < FLAME_FRAMES; i++) if (!ft.has(i)) ft.add(i, 0, i * 96, 0, 96, 192);
  }
  for (const s of sheets) {
    const key = glowKey(s.name);
    if (!BLADE_FIRE[s.name] || !scene.textures.exists(key)) continue;
    const tex = scene.textures.get(key);
    for (let i = 0; i < s.frames; i++) tex.add(`f${i}`, 0, (i % s.cols) * s.fw, Math.floor(i / s.cols) * s.fh, s.fw, s.fh);
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
}

// blaze envelope, 0..1, for ms since the cast
export function blazePower(ms) {
  if (ms == null || ms < 0) return 0;
  if (ms < RISE) return ms / RISE;
  if (ms < RISE + HOLD) return 1;
  if (ms < RISE + HOLD + FALL) { const t = (ms - RISE - HOLD) / FALL; return 1 - t * t * (3 - 2 * t); }
  return 0;
}

// a small, cheap, repeatable random per index
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class BladeFire {
  constructor(scene) {
    this.scene = scene;
    this.ok = scene.textures.exists('blade-flame');
    if (!this.ok) return;
    const add = Phaser.BlendModes.ADD;
    this.light = scene.add.image(0, 0, 'blade-light').setBlendMode(add).setVisible(false);
    this.glow = scene.add.image(0, 0, '__WHITE').setVisible(false); // (normal blend: the hot blade over the steel)
    this.flames = Array.from({ length: FLAMES }, () =>
      scene.add.image(0, 0, 'blade-flame', 0).setOrigin(0.5, 0.93).setBlendMode(add).setVisible(false));
    this.embers = Array.from({ length: EMBERS }, () =>
      ({ img: scene.add.image(0, 0, 'blade-ember').setBlendMode(add).setVisible(false), life: 0 }));
    this.castAt = null;
    this.castToken = null;
    this.prevTip = null;
    this.emberDebt = 0;
    this.shown = 0; // eases in/out when the blade comes and goes
  }

  hide() {
    if (!this.ok) return;
    this.light.setVisible(false);
    this.glow.setVisible(false);
    for (const fl of this.flames) fl.setVisible(false);
    this.prevTip = null;
  }

  // view: the SpriteFighterView (its lastFrameRef), s: his sprite, f: the fighter
  // His picture was touched up after update() (the boot settle: view/FootContact.js): the
  // knotwork's light stays exactly on the blade.
  follow(s) {
    if (this.glow?.visible) this.glow.setPosition(s.x, s.y).setScale(s.scaleX, s.scaleY).setAngle(s.angle);
  }

  update(view, s, f, alpha) {
    if (!this.ok) return;
    const now = this.scene.time.now;
    const dt = Math.min(0.05, (now - (this.lastNow ?? now)) / 1000);
    this.lastNow = now;

    // the blaze: once per cast
    if (MAGIC.includes(f.state)) {
      const token = `${f.state}:${f.fsm.enterCount}`;
      if (token !== this.castToken) { this.castToken = token; this.castAt = now; }
    }
    const p = blazePower(this.castAt == null ? null : now - this.castAt);

    const [strip, idx] = String(view.lastFrameRef).split(':');
    const b = BLADE_FIRE[strip]?.blades?.[Number(idx)];
    const on = !!b && s.visible && alpha > 0.05 && f.state !== 'dead';
    this.shown = Math.max(0, Math.min(1, this.shown + (on ? 1 : -1) * dt * 8));
    this.updateEmbers(dt, alpha);
    if (!on && this.shown <= 0) { this.hide(); return; }
    if (!b) { this.hide(); return; }

    const vis = alpha * this.shown;
    const depth = s.depth;
    const pulse = 0.82 + 0.12 * Math.sin(now * 0.0051) + 0.06 * Math.sin(now * 0.0137);
    const sc = Math.abs(s.scaleX);

    // 1. the molten knotwork (not on a pose whose blade wasn't found: b[5] = held)
    const gk = glowKey(strip);
    if (!b[5] && this.scene.textures.exists(gk)) {
      this.glow.setTexture(gk, `f${idx}`).setOrigin(s.originX, s.originY).setPosition(s.x, s.y)
        .setScale(s.scaleX, s.scaleY).setAngle(s.angle).setDepth(depth + 0.001)
        .setAlpha(vis * (0.8 + 0.2 * pulse) * (0.85 + 0.15 * p)).setVisible(true);
    } else this.glow.setVisible(false);

    // blade line in the world
    const G = bladeWorldPoint(s, { x: b[0], y: b[1] });
    const T = bladeWorldPoint(s, { x: b[2], y: b[3] });
    const bx = T.x - G.x, by = T.y - G.y, len = Math.hypot(bx, by) || 1;
    const hw = b[4] * sc;

    // wind: up, leaning away from his run and from the blade's own swing
    const tipV = this.prevTip ? { x: (T.x - this.prevTip.x) / Math.max(dt, 1 / 120), y: (T.y - this.prevTip.y) / Math.max(dt, 1 / 120) } : { x: 0, y: 0 };
    this.prevTip = T;
    let wx = -(f.vx ?? 0) / 330 - tipV.x / 2400;
    let wy = -1 - Math.min(0, tipV.y) / 2400 * 0 - Math.max(0, -tipV.y) / 4000;
    wx = Math.max(-1.6, Math.min(1.6, wx));
    const wl = Math.hypot(wx, wy); wx /= wl; wy /= wl;
    this.wind = { x: wx, y: wy };
    // the blade's edge facing the wind's way: the flames rise off it
    let nx = -by / len, ny = bx / len;
    if (nx * wx + ny * wy < 0) { nx = -nx; ny = -ny; }

    // 2. flame tongues: a few wisps near the tip normally, the whole blade at the blaze
    const n = Math.round(6 + (FLAMES - 6) * p);
    const rot = Math.atan2(wx, -wy);
    for (let k = 0; k < FLAMES; k++) {
      const fl = this.flames[k];
      if (k >= n) { fl.setVisible(false); continue; }
      const h1 = hash(k + 1), h2 = hash(k + 17), h3 = hash(k + 33);
      // shimmer: crowd toward the tip; blaze: spread guard to tip
      const spread = 0.62 + 0.3 * p;
      const t = 1 - spread * ((k + 0.5 + (h1 - 0.5) * 0.6) / n) + 0.03 * Math.sin(now * 0.002 + k);
      const px = G.x + bx * t + nx * hw * 0.55, py = G.y + by * t + ny * hw * 0.55;
      // height in sheet px, as in the approved preview (12 shimmer .. 58 blaze), scaled to him
      const tipW = 0.65 + 0.35 * t;
      const breathe = 0.85 + 0.3 * (0.5 + 0.5 * Math.sin(now * (0.004 + h2 * 0.004) + k * 2.1));
      const hSheet = (30 + 56 * p) * tipW * (0.75 + 0.5 * h3) * breathe;
      const scale = (hSheet / 110) * sc;
      const frame = Math.floor(now / 1000 * FLAME_FPS * (0.85 + 0.3 * h2) + h1 * FLAME_FRAMES) % FLAME_FRAMES;
      fl.setFrame(frame).setPosition(px, py).setRotation(rot + (h2 - 0.5) * 0.25)
        .setScale(scale * (0.75 + 0.35 * p) * (h1 < 0.5 ? 1 : -1), scale)
        .setDepth(depth + 0.002).setAlpha(vis * (0.7 + 0.3 * p) * (0.8 + 0.2 * pulse)).setVisible(true);
    }

    // 3. embers off the blade
    this.emberDebt += dt * (3 + 22 * p) * this.shown;
    while (this.emberDebt >= 1) {
      this.emberDebt -= 1;
      const e = this.embers.find(q => q.life <= 0);
      if (!e) break;
      const t = 0.15 + 0.85 * Math.random();
      const sp = (40 + 60 * Math.random()) * (0.6 + 0.6 * p) * sc * 2;
      e.x = G.x + bx * t + nx * hw * 0.4; e.y = G.y + by * t + ny * hw * 0.4;
      e.vx = wx * sp + (Math.random() - 0.5) * 30 * sc * 2; e.vy = wy * sp;
      e.max = e.life = 0.5 + 0.6 * Math.random();
      e.size = (0.22 + 0.25 * Math.random()) * sc * 2;
      e.seed = Math.random() * 10;
      e.img.setDepth(depth + 0.003);
    }

    // 4. the warm light
    const mx = G.x + bx * 0.6, my = G.y + by * 0.6;
    this.light.setPosition(mx, my).setScale((len * (1.5 + 0.6 * p)) / 128).setDepth(depth + 0.0005)
      .setAlpha(vis * (0.1 + 0.22 * p) * pulse).setVisible(true);
  }

  updateEmbers(dt, alpha) {
    for (const e of this.embers) {
      if (e.life <= 0) { e.img.setVisible(false); continue; }
      e.life -= dt;
      e.x += (e.vx + Math.sin((e.max - e.life) * 7 + e.seed) * 22) * dt;
      e.y += e.vy * dt;
      e.vy *= 0.985;
      const k = Math.max(0, e.life / e.max);
      e.img.setPosition(e.x, e.y).setScale(e.size * (0.6 + 0.4 * k)).setAlpha(alpha * k ** 1.2).setVisible(e.life > 0);
    }
  }

  destroy() {
    if (!this.ok) return;
    this.light.destroy();
    this.glow.destroy();
    for (const fl of this.flames) fl.destroy();
    for (const e of this.embers) e.img.destroy();
  }
}
