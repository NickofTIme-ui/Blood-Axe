// CalloutBanner.js — The top-centre call-out (GO →, MIRA · SAVED, boss names, WAVE 2,
// skill names, hints). Nick 2026-12-21: hit/kill words are gone (combat/killWords.js);
// "just improve the look and quality of the remaining words".
//
// The look: crisp Cinzel capitals (the pause menu's face) painted in a metal gradient,
// a dark hand-inked stroke, laid on a soft smoked band that fades out at both ends, with
// a thin gold rule and diamond either side. It rises in with the letters drawing together,
// holds long enough to read (longer for longer lines), then lifts away.
// API kept from the old bare Text: .active, .y/.setY(), .callout(text, colour, size).
import { epicFill } from './fonts.js';

const FACE = "'Cinzel', Georgia, serif";

// call-out colour -> the gradient it's painted with (top to bottom) and its rule colour
function look(color) {
  const c = String(color).toLowerCase();
  if (c === '#ffffff' || c === '#e8f0ff' || c === '#bfe8ff' || c === '#9fd0ff' || c === '#9ac0ff')
    return { stops: ['#ffffff', '#dfe6f2', '#9aa4b8', '#4a5262'], rule: 0xc8d4e8 };            // steel
  if (c === '#ffd24a' || c === '#e0c080' || c === '#ffd27a' || c === '#ffe0a0' || c === '#ffd070' || c === '#e7d8ad' || c === '#ffd890' || c === '#d8c8a0' || c === '#ffd090')
    return { stops: ['#fff6d0', '#f2cf72', '#c48a26', '#5a3206'], rule: 0xd8a848 };            // gold
  if (c === '#ff9a30' || c === '#ff9a40' || c === '#ff9a50' || c === '#ffb040' || c === '#ffb050' || c === '#ff7a30' || c === '#ffb070' || c === '#ff7a1a')
    return { stops: ['#ffe2b0', '#f59a3a', '#c4540e', '#4a1402'], rule: 0xe08a3a };            // ember
  if (c === '#c070ff' || c === '#b8a8ff')
    return { stops: ['#f0e0ff', '#c69af0', '#7a48b0', '#2a1040'], rule: 0xb088e0 };            // shadow (Vexa)
  if (c === '#a09080' || c === '#c0a080' || c === '#d8c8b0' || c === '#ff9a7a')
    return { stops: ['#f2e6d6', '#c8b49a', '#8a735a', '#3a2a1c'], rule: 0xa89070 };            // ash
  return { stops: ['#ffb4a0', '#e8402e', '#a00c10', '#3a0004'], rule: 0xc8483a };              // blood
}

// A smoked band: dark in the middle, fading out to nothing at the ends and soft at top and
// bottom. Painted once on a canvas (smooth gradients, no strips).
function bandTexture(scene) {
  const key = 'callout-band';
  if (scene.textures.exists(key)) return key;
  const W = 512, H = 64;
  const tex = scene.textures.createCanvas(key, W, H);
  const g = tex.getContext();
  const across = g.createLinearGradient(0, 0, W, 0);
  across.addColorStop(0, 'rgba(10,6,4,0)');
  across.addColorStop(0.22, 'rgba(10,6,4,0.62)');
  across.addColorStop(0.5, 'rgba(14,8,6,0.72)');
  across.addColorStop(0.78, 'rgba(10,6,4,0.62)');
  across.addColorStop(1, 'rgba(10,6,4,0)');
  g.fillStyle = across;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in';
  const down = g.createLinearGradient(0, 0, 0, H);
  down.addColorStop(0, 'rgba(0,0,0,0)');
  down.addColorStop(0.25, 'rgba(0,0,0,1)');
  down.addColorStop(0.75, 'rgba(0,0,0,1)');
  down.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = down;
  g.fillRect(0, 0, W, H);
  tex.refresh();
  return key;
}

export class CalloutBanner {
  constructor(scene, x, y) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.band = scene.add.image(x, y, bandTexture(scene)).setAlpha(0);
    this.rules = scene.add.graphics().setAlpha(0);
    this.text = scene.add.text(x, y, '', {
      fontFamily: FACE, fontSize: '26px', fontStyle: '700', color: '#ffffff', align: 'center',
    }).setOrigin(0.5).setStroke('#140806', 5).setAlpha(0);
    this.parts = [this.band, this.rules, this.text];
  }

  get active() { return this.text.active; }

  setVisible(v) { for (const o of this.parts) o.setVisible(v); return this; }

  setY(y) {
    if (y === this.y) return this;
    const dy = y - this.y;
    this.y = y;
    for (const o of this.parts) o.y += dy;
    return this;
  }

  // size: the old call sites' sizes (18..46). Cinzel reads bigger than MedievalSharp did,
  // so it's set a touch smaller, never below a readable floor.
  callout(text, color = '#ff2a1a', size = 24) {
    const s = this.scene;
    const t = this.text;
    const L = look(color);
    let fs = Math.round(Math.max(17, Math.min(40, size * 0.92)));
    for (const o of this.parts) s.tweens.killTweensOf(o);
    t.setText(String(text)).setFontSize(fs).setLetterSpacing?.(Math.round(fs * 0.08));
    // a long line (a hint, a skill-point note) is set smaller so it, its rules and band fit
    const room = this.x * 2 * 0.72;
    while (t.width > room && fs > 14) { fs -= 1; t.setFontSize(fs).setLetterSpacing?.(Math.round(fs * 0.08)); }
    t.setStroke('#140806', Math.max(4, Math.round(fs * 0.2)));
    epicFill(t, L.stops);
    t.setShadow(0, Math.round(fs * 0.1), 'rgba(0,0,0,0.9)', Math.round(fs * 0.35), true, true);

    // the smoked band (one soft painted texture, stretched) and the rules either side
    const w = t.width, h = t.height;
    this.band.setPosition(this.x, this.y).setDisplaySize(w + fs * 6.5, h * 1.5);
    const R = this.rules.clear().setPosition(0, 0);
    const gap = fs * 0.7, len = fs * 2.2, ry = this.y + 1;
    for (const side of [-1, 1]) {
      const x0 = this.x + side * (w / 2 + gap);
      const x1 = x0 + side * len;
      R.lineStyle(2, 0x000000, 0.7).lineBetween(x0, ry + 1, x1, ry + 1);
      R.lineStyle(1.5, L.rule, 1).lineBetween(x0, ry, x1, ry);
      const d = fs * 0.16, dx = x1 + side * d * 1.4;
      R.fillStyle(0x000000, 0.7).fillPoints([{ x: dx, y: ry - d + 1 }, { x: dx + d, y: ry + 1 }, { x: dx, y: ry + d + 1 }, { x: dx - d, y: ry + 1 }], true);
      R.fillStyle(L.rule, 1).fillPoints([{ x: dx, y: ry - d }, { x: dx + d, y: ry }, { x: dx, y: ry + d }, { x: dx - d, y: ry }], true);
    }

    // in: rise and settle, letters drawing together; hold to read; out: lift and fade
    const hold = 900 + Math.min(1600, String(text).length * 45);
    const rise = 10;
    t.setAlpha(0).setY(this.y + rise).setScale(1.12, 1);
    this.band.setAlpha(0);
    this.rules.setAlpha(0);
    s.tweens.add({ targets: t, alpha: 1, y: this.y, scaleX: 1, duration: 220, ease: 'Cubic.easeOut' });
    s.tweens.add({ targets: this.band, alpha: 1, duration: 200, ease: 'Quad.easeOut' });
    s.tweens.add({ targets: this.rules, alpha: 1, duration: 260, delay: 80 });
    s.tweens.add({ targets: t, alpha: 0, y: this.y - 8, delay: hold, duration: 420, ease: 'Quad.easeIn' });
    s.tweens.add({ targets: [this.band, this.rules], alpha: 0, delay: hold + 60, duration: 420 });
    return this;
  }
}
