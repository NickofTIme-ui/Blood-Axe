// DeathScreen.js — "YOU DIED", shot like the end of a film.
//
//   0.0s  the world drops into slow motion; letterbox bars slide in, the picture darkens
//         and a blood-red vignette closes in; a deep boom
//   0.5s  the title fades up: roman capitals cut in dark iron, their edges still hot red,
//         and slowly pushes in
//   1.0s  a streak of light crosses it
//   2.6s  the prompt fades in; ash keeps drifting up through it all
//
// Lives in the HUD scene (so the arena camera never moves it). The title is painted once, on
// a canvas at full render resolution.

import { SETTINGS } from '../config/settings.js';
import { FONT } from './fonts.js';
import { playSfx } from '../core/Sfx.js';
import { says, usingPad } from '../core/device.js';

const TITLE = 'YOU DIED';
const rand = (a, b) => a + Math.random() * (b - a);

export class DeathScreen {
  constructor(hud, arena) {
    this.hud = hud;
    this.arena = arena;
    const RS = this.RS = SETTINGS.renderScale ?? 1;
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    const D = 900; // depth: above the rest of the HUD

    // the world goes slow and the camera leans in on the body
    arena.slowmo?.(0.3, 1900);
    arena.cameras.main.zoomTo(arena.baseZoom * 1.08, 2600, 'Sine.easeInOut', true);
    playSfx(arena, 'kick', { volume: 1, pitch: -1500, minGapMs: 0 });
    hud.time.delayedCall(520, () => playSfx(arena, 'finisher', { volume: 0.7, pitch: -1100, minGapMs: 0 }));

    // darken + blood vignette + letterbox
    this.dim = hud.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0).setAlpha(0).setDepth(D);
    hud.tweens.add({ targets: this.dim, alpha: 0.55, duration: 1600, ease: 'Sine.easeOut' });
    this.vig = hud.add.image(W / 2, H / 2, this.vignetteTex(W, H)).setDisplaySize(W, H).setAlpha(0).setDepth(D + 1);
    hud.tweens.add({ targets: this.vig, alpha: 1, duration: 2200, ease: 'Sine.easeOut' });
    const barH = Math.round(H * 0.12);
    this.barTop = hud.add.rectangle(0, 0, W, barH, 0x000000).setOrigin(0, 1).setDepth(D + 5);
    this.barBot = hud.add.rectangle(0, H, W, barH, 0x000000).setOrigin(0, 0).setDepth(D + 5);
    hud.tweens.add({ targets: this.barTop, y: barH, duration: 900, ease: 'Cubic.easeOut' });
    hud.tweens.add({ targets: this.barBot, y: H - barH, duration: 900, ease: 'Cubic.easeOut' });

    // the title
    this.buildTitle(W);
    this.title = hud.add.image(W / 2, H * 0.43, this.titleKey).setOrigin(0.5, this.textMid / this.canvas.height)
      .setScale(0.95 / RS).setAlpha(0).setDepth(D + 3);
    hud.tweens.add({ targets: this.title, alpha: 1, delay: 450, duration: 1500, ease: 'Sine.easeIn' });
    hud.tweens.add({ targets: this.title, scale: 1.05 / RS, delay: 300, duration: 7000, ease: 'Sine.easeOut' });

    // anamorphic streak across the letters
    this.flare = hud.add.image(W / 2, H * 0.43, this.flareTex()).setDisplaySize(W * 0.2, 6).setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(D + 4);
    hud.tweens.add({ targets: this.flare, alpha: { from: 0, to: 0.85 }, displayWidth: W * 1.3, delay: 1050, duration: 700, ease: 'Sine.easeOut', yoyo: true, hold: 150 });

    // prompt
    this.prompt = hud.add.text(W / 2, H * 0.72, '', {
      fontFamily: FONT.ui, fontSize: '15px', color: '#cdb391', fontStyle: 'normal', align: 'center', lineSpacing: 8,
    }).setOrigin(0.5).setAlpha(0).setDepth(D + 3);
    this.prompt.setLetterSpacing?.(3);
    this.sayPrompt();
    this.prompt.setShadow(0, 2, '#000000', 6, true, true);
    hud.tweens.add({ targets: this.prompt, alpha: 0.9, delay: 2600, duration: 1400 });

    // ash and embers drifting up
    this.ash = [];
    this.ashG = hud.add.graphics().setDepth(D + 2);
  }

  // (the button of whatever is in the player's hands: config/controls.js restart, menu)
  sayPrompt() {
    this.padShown = usingPad();
    this.prompt.setText(`${says('R', 'Y')}   —   RISE AGAIN\n${says('ESC', 'VIEW')}   —   CHOOSE ANOTHER`);
  }

  // ------------------------------------------------------------ title

  buildTitle(W) {
    const RS = this.RS;
    const size = Math.round(96 * RS);
    const cw = Math.round(W * RS);
    const ch = Math.round(size * 1.7);
    this.textMid = Math.round(size * 0.78);
    const base = Math.round(size * 1.12);
    const layer = () => {
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const x = c.getContext('2d');
      x.font = `700 ${size}px ${FONT.carved}`;
      if ('letterSpacing' in x) x.letterSpacing = `${Math.round(size * 0.13)}px`;
      x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
      return [c, x];
    };
    const mid = cw / 2 + size * 0.065; // (the last letter's spacing hangs off the end)
    // the face: dark iron gone red, lit from above
    const [face, f] = layer();
    const fill = f.createLinearGradient(0, base - size * 0.74, 0, base);
    fill.addColorStop(0, '#c8372c'); fill.addColorStop(0.42, '#8a1218'); fill.addColorStop(0.5, '#6a0a12'); fill.addColorStop(1, '#2c0408');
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
    c.shadowColor = 'rgba(170,16,12,0.55)'; c.shadowBlur = 26 * RS; c.drawImage(face, 0, 0); // a low red glow
    c.shadowColor = 'rgba(0,0,0,0.95)'; c.shadowBlur = 7 * RS; c.shadowOffsetY = 4 * RS; c.drawImage(face, 0, 0);
    this.canvas = out;
    this.titleKey = `youDied-${Date.now()}`;
    this.hud.textures.addCanvas(this.titleKey, out);
  }

  // ------------------------------------------------------------ textures

  vignetteTex(W, H) {
    const key = 'deathVignette';
    if (this.hud.textures.exists(key)) return key;
    const cv = document.createElement('canvas');
    cv.width = Math.round(W / 2); cv.height = Math.round(H / 2);
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(cv.width / 2, cv.height * 0.45, cv.height * 0.18, cv.width / 2, cv.height / 2, cv.width * 0.62);
    g.addColorStop(0, 'rgba(40,0,0,0)');
    g.addColorStop(0.55, 'rgba(60,0,0,0.35)');
    g.addColorStop(1, 'rgba(25,0,0,0.92)');
    c.fillStyle = g;
    c.fillRect(0, 0, cv.width, cv.height);
    this.hud.textures.addCanvas(key, cv);
    return key;
  }

  flareTex() {
    const key = 'deathFlare';
    if (this.hud.textures.exists(key)) return key;
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 16;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, 'rgba(255,60,30,0)');
    g.addColorStop(0.45, 'rgba(255,170,120,0.8)');
    g.addColorStop(0.5, 'rgba(255,245,230,1)');
    g.addColorStop(0.55, 'rgba(255,170,120,0.8)');
    g.addColorStop(1, 'rgba(255,60,30,0)');
    c.fillStyle = g;
    c.fillRect(0, 6, 512, 4);
    c.fillStyle = 'rgba(255,120,80,0.25)';
    c.fillRect(0, 3, 512, 10);
    this.hud.textures.addCanvas(key, cv);
    return key;
  }

  // ------------------------------------------------------------ per frame

  update() {
    if (this.padShown !== usingPad()) this.sayPrompt();

    // ash (grey) and embers (glowing), rising slowly through the dark
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    if (this.ash.length < 70 && Math.random() < 0.5) {
      const ember = Math.random() < 0.35;
      this.ash.push({ x: rand(0, W), y: H + 5, vy: rand(0.25, 0.8), vx: rand(-0.2, 0.2), s: rand(0.8, ember ? 2.2 : 1.8), ember, ph: rand(0, 6.28), life: 0 });
    }
    const g = this.ashG.clear();
    for (const a of this.ash) {
      a.life++;
      a.y -= a.vy;
      a.x += a.vx + Math.sin(a.ph + a.life * 0.03) * 0.25;
      const fade = Math.min(1, a.life / 40) * Math.min(1, a.y / (H * 0.3));
      if (a.ember) g.fillStyle(0xff7a30, 0.8 * fade * (0.6 + 0.4 * Math.sin(a.life * 0.2 + a.ph)));
      else g.fillStyle(0x9a8a80, 0.45 * fade);
      g.fillRect(a.x, a.y, a.s, a.s);
    }
    this.ash = this.ash.filter((a) => a.y > -10);
  }

  destroy() {
    for (const o of [this.dim, this.vig, this.barTop, this.barBot, this.title, this.flare, this.prompt, this.ashG]) o?.destroy();
    if (this.hud.textures.exists(this.titleKey)) this.hud.textures.remove(this.titleKey);
  }
}
