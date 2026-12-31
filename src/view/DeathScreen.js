// DeathScreen.js — OATH BROKEN. When the last hero falls, the Oathkeepers' own sigil (the
// sword through the ring, painted by ChatGPT: assets/ui/death-sigil.png) slams down and
// snaps in two.
//
//   0.00s  the killing blow: the world all but stops (hit-stop), a red flash, a deep thud
//   0.10s  the world drains to grey and slows; letterbox bars snap in
//   0.32s  the sigil slams down, whole, its runes still forge-hot; an iron clang
//   0.80s  it SNAPS along a jagged crack: the two halves split apart and sag, sparks burst from
//          the break, the glow dies out of the metal; one low bell toll
//   0.88s  OATH BROKEN lands under it, the whole word at once
//   1.20s  the prompt (rise again at once: R / Start works from the first beat)
//
// Short on purpose: heroes die after three hits, so this comes up often. Lives in the HUD
// scene (so the arena camera never moves it). Painted art is drawn as is; only the crack is cut
// in code, so the halves are exactly as sharp as the painting.

import { SETTINGS } from '../config/settings.js';
import { FONT } from './fonts.js';
import { playSfx } from '../core/Sfx.js';
import { says, usingPad } from '../core/device.js';

const TITLE = 'OATH BROKEN';
export const SIGIL_KEY = 'hud-death-sigil';
const rand = (a, b) => a + Math.random() * (b - a);

// timings (ms) — all in one place to tune
export const DEATH_BEATS = { hitStop: 110, drain: 520, slam: 320, snap: 800, words: 880, prompt: 1200 };

export class DeathScreen {
  constructor(hud, arena) {
    this.hud = hud;
    this.arena = arena;
    this.born = hud.time.now;
    const B = DEATH_BEATS;
    const RS = this.RS = SETTINGS.renderScale ?? 1;
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    const D = 900; // depth: above the rest of the HUD
    this.D = D;
    this.cy = H * 0.4; // the sigil's centre

    // the killing blow: near freeze, then slow motion while it all lands
    arena.slowmo?.(0.04, B.hitStop);
    hud.time.delayedCall(B.hitStop, () => arena.slowmo?.(0.3, 1700));
    arena.cameras.main.zoomTo(arena.baseZoom * 1.08, 2200, 'Sine.easeInOut', true);
    arena.cameras.main.shake?.(180, 0.006);
    arena.deathDrain = true; // (view/VitalityFX.js: the colour goes out of the world)
    playSfx(arena, 'kick', { volume: 1, pitch: -1500, minGapMs: 0 });
    playSfx(arena, 'dkBone', { volume: 0.55, pitch: -500, minGapMs: 0 });

    // the flash of the blow
    this.flash = hud.add.rectangle(0, 0, W, H, 0xff2a14).setOrigin(0).setAlpha(0.55).setDepth(D + 6)
      .setBlendMode(Phaser.BlendModes.ADD);
    hud.tweens.add({ targets: this.flash, alpha: 0, duration: 260, ease: 'Quad.easeOut' });

    // darken + vignette + letterbox
    this.dim = hud.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0).setAlpha(0).setDepth(D);
    hud.tweens.add({ targets: this.dim, alpha: 0.5, delay: 80, duration: B.drain, ease: 'Sine.easeOut' });
    this.vig = hud.add.image(W / 2, H / 2, this.vignetteTex(W, H)).setDisplaySize(W, H).setAlpha(0).setDepth(D + 1);
    hud.tweens.add({ targets: this.vig, alpha: 1, delay: 80, duration: 900, ease: 'Sine.easeOut' });
    const barH = Math.round(H * 0.11);
    this.barTop = hud.add.rectangle(0, 0, W, barH, 0x000000).setOrigin(0, 1).setDepth(D + 5);
    this.barBot = hud.add.rectangle(0, H, W, barH, 0x000000).setOrigin(0, 0).setDepth(D + 5);
    hud.tweens.add({ targets: this.barTop, y: barH, delay: 60, duration: 320, ease: 'Cubic.easeOut' });
    hud.tweens.add({ targets: this.barBot, y: H - barH, delay: 60, duration: 320, ease: 'Cubic.easeOut' });

    // the sigil
    this.sigilH = Math.round(H * 0.4);
    if (hud.textures.exists(SIGIL_KEY)) this.buildSigil(W);
    hud.time.delayedCall(B.slam, () => this.slam());
    hud.time.delayedCall(B.snap, () => this.snap());

    // the words
    this.buildTitle(W);
    this.titleY = this.cy + this.sigilH * 0.5 + 34;
    this.title = hud.add.image(W / 2, this.titleY, this.titleKey).setOrigin(0.5, this.textMid / this.canvas.height)
      .setScale(1.18 / RS).setAlpha(0).setDepth(D + 3);
    hud.time.delayedCall(B.words, () => {
      hud.tweens.add({ targets: this.title, alpha: 1, scale: 1 / RS, duration: 140, ease: 'Quad.easeIn',
        onComplete: () => hud.tweens.add({ targets: this.title, scale: 1.03 / RS, duration: 5000, ease: 'Sine.easeOut' }) });
    });

    // prompt: one quiet line on the bottom bar
    this.prompt = hud.add.text(W / 2, H - barH / 2, '', {
      fontFamily: FONT.carved, fontSize: '15px', color: '#bfa98a', align: 'center',
    }).setOrigin(0.5).setAlpha(0).setDepth(D + 7);
    this.prompt.setLetterSpacing?.(3);
    this.sayPrompt();
    hud.tweens.add({ targets: this.prompt, alpha: 0.85, delay: B.prompt, duration: 500 });

    // sparks from the break, ash drifting up after
    this.sparks = [];
    this.ash = [];
    this.fxG = hud.add.graphics().setDepth(D + 4).setBlendMode(Phaser.BlendModes.ADD);
    this.ashG = hud.add.graphics().setDepth(D + 2);
  }

  // (the button of whatever is in the player's hands: config/controls.js restart, menu)
  sayPrompt() {
    this.padShown = usingPad();
    this.prompt.setText(`${says('R', 'Y')}  RISE AGAIN          ${says('ESC', 'VIEW')}  CHOOSE ANOTHER`);
  }

  // ------------------------------------------------------------ the sigil

  // Two halves cut from the painting along one jagged crack (upper right to lower left,
  // through the blade), each its own texture so it can fly apart.
  buildSigil(W) {
    const hud = this.hud;
    const src = hud.textures.get(SIGIL_KEY).getSourceImage();
    const sw = src.width, sh = src.height;
    // the crack: a jagged line across, falling left to right, snapping the blade mid-way
    const pts = [];
    const n = 15;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = sw * (-0.02 + 1.04 * t);
      const y = sh * (0.36 + 0.26 * t) + (i > 0 && i < n ? rand(-1, 1) * sh * (i % 2 ? 0.032 : 0.014) : 0);
      pts.push([x, y]);
    }
    const half = (upper) => {
      const c = document.createElement('canvas'); c.width = sw; c.height = sh;
      const x = c.getContext('2d');
      x.beginPath();
      x.moveTo(-2, upper ? -2 : sh + 2);
      for (const [px, py] of pts) x.lineTo(px, py);
      x.lineTo(sw + 2, upper ? -2 : sh + 2);
      x.closePath();
      x.clip();
      x.drawImage(src, 0, 0);
      const key = `deathSigil-${upper ? 'a' : 'b'}-${Date.now()}`;
      hud.textures.addCanvas(key, c);
      return key;
    };
    this.halfKeys = [half(true), half(false)];
    const scale = this.sigilH / sh;
    this.sigilScale = scale;
    this.crack = pts.map(([x, y]) => [(x - sw / 2) * scale, (y - sh / 2) * scale]); // (screen px from the centre)
    // a soft forge glow behind it
    this.glow = hud.add.image(W / 2, this.cy, this.glowTex()).setDisplaySize(this.sigilH * 1.7, this.sigilH * 1.7)
      .setAlpha(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(this.D + 2);
    this.whole = hud.add.image(W / 2, this.cy, SIGIL_KEY).setScale(scale * 1.6).setAlpha(0).setDepth(this.D + 3);
    // each half turns about its own middle (upper about a third down, lower about three quarters)
    this.halfOy = [0.3, 0.74];
    this.halves = this.halfKeys.map((k, i) => hud.add.image(W / 2, this.cy + (this.halfOy[i] - 0.5) * sh * scale, k)
      .setOrigin(0.5, this.halfOy[i]).setScale(scale).setVisible(false).setDepth(this.D + 3));
    this.dispH = sh * scale;
  }

  slam() {
    const hud = this.hud;
    playSfx(this.arena, 'crusherClank', { volume: 0.9, pitch: -400, minGapMs: 0 });
    if (!this.whole) return;
    hud.tweens.add({ targets: this.whole, alpha: 1, scale: this.sigilScale, duration: 130, ease: 'Quad.easeIn',
      onComplete: () => { hud.cameras.main.shake(140, 0.008); this.burst(0, 0, 14, 0.7); } });
    hud.tweens.add({ targets: this.glow, alpha: 0.9, delay: 100, duration: 160 });
  }

  snap() {
    const hud = this.hud;
    playSfx(this.arena, 'guardShatter', { volume: 1, pitch: -300, minGapMs: 0 });
    hud.time.delayedCall(60, () => playSfx(this.arena, 'bellToll', { volume: 0.8, pitch: -500, minGapMs: 0 }));
    if (!this.whole) return;
    hud.cameras.main.shake(220, 0.012);
    this.whole.setVisible(false);
    // the halves part across the crack and sag, the glow going out of them
    const [a, b] = this.halves;
    const s = this.sigilH;
    a.setVisible(true); b.setVisible(true);
    // (apart across the crack, which falls left to right: up and right / down and left)
    hud.tweens.add({ targets: a, x: a.x + s * 0.02, y: a.y - s * 0.05, angle: -3, duration: 170, ease: 'Quad.easeOut',
      onComplete: () => hud.tweens.add({ targets: a, y: a.y + s * 0.012, angle: -4, duration: 2600, ease: 'Sine.easeInOut' }) });
    hud.tweens.add({ targets: b, x: b.x - s * 0.025, y: b.y + s * 0.07, angle: 3.5, duration: 200, ease: 'Quad.easeOut',
      onComplete: () => hud.tweens.add({ targets: b, y: b.y + s * 0.03, angle: 5.5, duration: 2600, ease: 'Sine.easeInOut' }) });
    this.cool = { t: 0 };
    hud.tweens.add({ targets: this.cool, t: 1, delay: 120, duration: 1300, ease: 'Sine.easeOut' });
    hud.tweens.add({ targets: this.glow, alpha: 0.18, duration: 1400, ease: 'Sine.easeOut' });
    // sparks all along the break
    for (const [cx, cy] of this.crack) this.burst(cx, cy, 5, 1);
    this.crackHot = 1;
  }

  burst(x, y, n, power) {
    const W = SETTINGS.width;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(1.5, 6) * power;
      this.sparks.push({ x: W / 2 + x, y: this.cy + y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, life: rand(18, 42), age: 0, s: rand(1, 2.4) });
    }
  }

  // ------------------------------------------------------------ title

  buildTitle(W) {
    const RS = this.RS;
    const size = Math.round(64 * RS);
    const cw = Math.round(W * RS);
    const ch = Math.round(size * 1.7);
    this.textMid = Math.round(size * 0.78);
    const base = Math.round(size * 1.12);
    const layer = () => {
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const x = c.getContext('2d');
      x.font = `700 ${size}px ${FONT.carved}`;
      if ('letterSpacing' in x) x.letterSpacing = `${Math.round(size * 0.16)}px`;
      x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
      return [c, x];
    };
    const mid = cw / 2 + size * 0.08; // (the last letter's spacing hangs off the end)
    // the face: dark iron gone red, lit from above
    const [face, f] = layer();
    const fill = f.createLinearGradient(0, base - size * 0.74, 0, base);
    fill.addColorStop(0, '#d0412f'); fill.addColorStop(0.42, '#8f141a'); fill.addColorStop(0.5, '#6a0a12'); fill.addColorStop(1, '#2c0408');
    f.fillStyle = fill; f.fillText(TITLE, mid, base);
    // the cut: a lit edge along the top left of every stroke, a dark one along the foot
    const edge = (dx, dy, color) => {
      const [c, x] = layer();
      x.fillStyle = color; x.fillText(TITLE, mid, base);
      x.globalCompositeOperation = 'destination-out'; x.fillText(TITLE, mid + dx, base + dy);
      f.globalCompositeOperation = 'source-atop'; f.drawImage(c, 0, 0); f.globalCompositeOperation = 'source-over';
    };
    const px = Math.max(1, RS * 1.1);
    edge(px, px * 1.2, 'rgba(255,186,150,0.85)');
    edge(-px, -px * 1.2, 'rgba(12,0,2,0.8)');

    const [out, c] = layer();
    c.shadowColor = 'rgba(170,16,12,0.5)'; c.shadowBlur = 22 * RS; c.drawImage(face, 0, 0); // a low red glow
    c.shadowColor = 'rgba(0,0,0,0.95)'; c.shadowBlur = 7 * RS; c.shadowOffsetY = 4 * RS; c.drawImage(face, 0, 0);
    this.canvas = out;
    this.titleKey = `oathBroken-${Date.now()}`;
    this.hud.textures.addCanvas(this.titleKey, out);
  }

  // ------------------------------------------------------------ textures

  vignetteTex(W, H) {
    const key = 'deathVignette2';
    if (this.hud.textures.exists(key)) return key;
    const cv = document.createElement('canvas');
    cv.width = Math.round(W / 2); cv.height = Math.round(H / 2);
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(cv.width / 2, cv.height * 0.42, cv.height * 0.2, cv.width / 2, cv.height / 2, cv.width * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.55, 'rgba(20,0,0,0.4)');
    g.addColorStop(1, 'rgba(8,0,0,0.94)');
    c.fillStyle = g;
    c.fillRect(0, 0, cv.width, cv.height);
    this.hud.textures.addCanvas(key, cv);
    return key;
  }

  glowTex() {
    const key = 'deathGlow';
    if (this.hud.textures.exists(key)) return key;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(200,50,20,0.55)');
    g.addColorStop(0.45, 'rgba(120,20,8,0.22)');
    g.addColorStop(1, 'rgba(60,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    this.hud.textures.addCanvas(key, cv);
    return key;
  }

  // ------------------------------------------------------------ per frame

  update() {
    if (this.padShown !== usingPad()) this.sayPrompt();
    const W = SETTINGS.width;
    const H = SETTINGS.height;

    // the metal cooling: forge-hot to dead grey iron
    if (this.cool && this.halves) {
      const t = this.cool.t;
      const lerp = (a, b) => Math.round(a + (b - a) * t);
      const tint = (lerp(255, 150) << 16) | (lerp(255, 140) << 8) | lerp(255, 132);
      for (const h of this.halves) h.setTint(tint);
    }

    const g = this.fxG.clear();
    // the break, white-hot for a moment
    if (this.crackHot > 0 && this.halves) {
      const [a, b] = this.halves;
      g.lineStyle(2, 0xffb060, this.crackHot);
      for (const [hi, half] of [a, b].entries()) {
        const oy = (this.halfOy[hi] - 0.5) * this.dispH;
        const r = Phaser.Math.DegToRad(half.angle);
        const cos = Math.cos(r), sin = Math.sin(r);
        g.beginPath();
        this.crack.forEach(([cx, cy], i) => {
          const ly = cy - oy, x = half.x + cx * cos - ly * sin, y = half.y + cx * sin + ly * cos;
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
        });
        g.strokePath();
      }
      this.crackHot = Math.max(0, this.crackHot - 0.05);
    }
    for (const p of this.sparks) {
      p.age++;
      p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.vx *= 0.97;
      const f = 1 - p.age / p.life;
      g.fillStyle(f > 0.5 ? 0xffd890 : 0xff6a28, Math.max(0, f));
      g.fillRect(p.x, p.y, p.s, p.s);
    }
    this.sparks = this.sparks.filter((p) => p.age < p.life);

    // ash rising slowly through the dark, once it's broken
    if (this.cool && this.ash.length < 50 && Math.random() < 0.4) {
      this.ash.push({ x: rand(0, W), y: H + 5, vy: rand(0.25, 0.7), vx: rand(-0.2, 0.2), s: rand(0.8, 1.8), ph: rand(0, 6.28), life: 0 });
    }
    const ag = this.ashG.clear();
    for (const a of this.ash) {
      a.life++;
      a.y -= a.vy;
      a.x += a.vx + Math.sin(a.ph + a.life * 0.03) * 0.25;
      const fade = Math.min(1, a.life / 40) * Math.min(1, a.y / (H * 0.3));
      ag.fillStyle(0x9a8a80, 0.4 * fade);
      ag.fillRect(a.x, a.y, a.s, a.s);
    }
    this.ash = this.ash.filter((a) => a.y > -10);
  }

  destroy() {
    this.arena.deathDrain = false;
    for (const o of [this.flash, this.dim, this.vig, this.barTop, this.barBot, this.glow, this.whole, ...(this.halves ?? []),
      this.title, this.prompt, this.fxG, this.ashG]) o?.destroy();
    for (const k of [this.titleKey, ...(this.halfKeys ?? [])]) if (k && this.hud.textures.exists(k)) this.hud.textures.remove(k);
  }
}
