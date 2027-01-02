// DialogueBox.js — The story's text box: a panel in a framed border, the speaker's portrait
// framed on the left, their name over the line, and a pulsing ▸ when there's more to read.
//
// WHOSE SIDE (Nick's playtest, 2026-10-24): the box is coloured by the speaker's side
// (data/speakers.js speakerSide): the king and his men speak in a bloody dark red box, the
// Oathkeepers and the people in dark iron with a pale blue gem (their painted blue frame
// drained to iron here, ironFrame: 2026-12-24, item 10 of the AAA list, the bright blue looked
// like another game's); narration in plain iron. The red and blue
// frames are ChatGPT's paintings (docs/art/dialogue-box/), cropped to assets/ui/dialogue/
// frame-<side>.png (BootScene loads them as `dialogue-frame-<side>`) and cut to each box's
// size here (frameTexture); without one the frame is drawn here in the side's colours.
//
// WHERE IT SITS: `place(at)` hangs the box ABOVE the speaker's head (at.head, the marker
// over him: view/SpeakerMarker.js screenAt), up in the scenery where nobody fights, with a
// notch in its foot pointing down at him. Nick, 2026-12-06: under the feet it sat right on
// top of the heroes ("Nicholas talking box is covering the whole damn screen"). Only when
// his head is too near the top for that (the HUD lives there) does it go just beneath his
// feet, the notch in its top edge pointing up at him. No anchor (a voice nobody on screen owns, a cutaway): the
// box sits centred along the bottom edge as before.
//
// Two sizes, so a fight is never covered:
//   'full'     held scenes, quiet ground, cutaways
//   'compact'  a slim box with a small portrait: lines said mid-fight
// Narration (data/speakers.js NARRATION: a horn, a cry off screen) has no portrait or
// name: the line alone, in italics.
//
// WORDS ALWAYS FIT (Nick, 2026-12-18: "all the words dont fit the boxes ... KEEP IT SHARP"):
// the box keeps one text size (BOX .text) and grows TALLER for a long line instead of
// shrinking the words to a smudge or letting them spill over the frame. The painted frame is
// cut for that exact height and the screen's render scale, here, at run time (frameTexture):
// the corners, the gem and the band keep their painted size and the plain stretches between
// them are tiled, so nothing is ever scaled up or smeared. The controls hint sits on the
// name's row when it fits beside the name; with a long name it drops to its own row along
// the box's foot, so it never runs over the name or the words.
//
// The portrait is the texture `portrait-<id>` (BootScene loads assets/ui/portraits/<id>.png);
// a speaker with none painted yet gets a stand-in drawn here once.

import { SETTINGS } from '../config/settings.js';
import { FONT, epicFill, atOnce } from './fonts.js';
import { speakerInfo, speakerSide } from '../data/speakers.js';
import { speakerColor } from './SpeakerMarker.js';

const M = 8; // the gap between the box and the screen's edge
const GAP = 10; // between the speaker's feet and the box under him
const OVER = 14; // between the marker over his head and the box above it
// the box only goes above a head when its top stays below this line: clear of the
// objective banner and title cards along the top, and further down in the left corner,
// where the health bars and the tally are (view/ShoutPlate.js keeps the same corner)
const TOP_CLEAR = 96;
const TOP_LEFT = { x: 210, y: 136 };
// (well short of the screen's width)
// h is the box's least height: a longer line makes it taller (up to `lines` rows of words;
// past that, a size smaller, never under `min`). pad: the clear space under the last row
// (inside the frame's band); foot: the hint's own row along the foot, when it has one.
export const BOX = {
  // (smaller since Nick's "Nicholas talking box is covering the whole damn screen", 2026-12-06:
  // was 420 x 96)
  full: { w: 360, h: 80, pic: 52, name: 14, text: 13, lines: 5, min: 12, pad: 11, foot: 13, spacing: 2 },
  compact: { w: 320, h: 52, pic: 34, name: 11, text: 11, lines: 4, min: 10, pad: 8, foot: 0, spacing: 0 },
};

// The painted frames (assets/ui/dialogue/frame-<side>.png: ChatGPT's paintings in
// docs/art/dialogue-box/, cropped to the band plus its corner spikes): where they're cut.
// Fractions of the image: MARGIN the spikes past the band's outer edge, CORNER / GEM the
// pieces kept whole along a row, BAND the side band's width (from the image's edge), and the
// rows of plain side band that are tiled to make the box taller (SLICE) at SPLIT.
const ART = { margin: 42, corner: 138, gem: 102, band: 72, slice: [0.335, 0.485], split: 0.42 };

// each side's colours: the panel (top, foot, glow), the frame band (band, lit edge,
// shadowed edge, fine inner line), the corner bosses' stone, and the name's fill
export const SIDES = {
  foe: {
    panel: [0x3a0709, 0x120203, 0xb01a1a], band: [0x7a1014, 0xd8484a, 0x2a0204, 0xc0383a], stone: 0x2a0204,
    gem: 0xff4a3a, name: ['#ffe0d0', '#ff5a48', '#7a0a0a'], text: '#f8e6e0', stroke: '#1a0204', hint: '#d8a0a0',
  },
  ally: {
    panel: [0x1e1b1a, 0x0b0a0a, 0x7a6a50], band: [0x4a4038, 0xb8a27a, 0x12100e, 0x8a7550], stone: 0x12100e,
    gem: 0x8ac8ff, name: ['#fff6dc', '#e6c88c', '#8a6428'], text: '#f1e9da', stroke: '#0a0806', hint: '#b8aa90',
  },
  none: {
    panel: [0x1a1a20, 0x08080c, 0x606070], band: [0x3a3a44, 0x8a8a98, 0x101014, 0x6a6a78], stone: 0x101014,
    gem: 0xb0b0c0, name: ['#ffffff', '#c8c8d0', '#606070'], text: '#e8e6e0', stroke: '#050508', hint: '#a0a0a8',
  },
};

export class DialogueBox {
  constructor(scene, depth = 61) {
    this.scene = scene;
    this.g = scene.add.graphics();
    this.notch = scene.add.graphics();
    this.painted = null; // the side's painted nine-slice frame, when loaded
    this.picFrame = scene.add.graphics();
    this.pic = scene.add.image(0, 0, '__WHITE').setOrigin(0).setVisible(false);
    this.name = scene.add.text(0, 0, '', { fontFamily: FONT.display, fontSize: '24px' }).setStroke('#140a02', 4);
    this.text = scene.add.text(0, 0, '', { fontFamily: FONT.body, fontSize: '18px', color: '#f4ecdc', fontStyle: '500', lineSpacing: 2 })
      .setStroke('#05081a', 2);
    this.arrow = scene.add.text(0, 0, '▸', { fontFamily: FONT.ui, fontSize: '22px' }).setOrigin(1, 1).setStroke('#140a02', 3);
    this.hint = scene.add.text(0, 0, '', { fontFamily: FONT.ui, fontSize: '11px', color: '#c9bea8' }).setOrigin(1, 1).setStroke('#000000', 3);
    this.root = scene.add.container(0, 0, [this.notch, this.g, this.picFrame, this.pic, this.name, this.text, this.arrow, this.hint])
      .setDepth(depth).setAlpha(0);
    this.mode = null;
    this.side = null;
    this.h = BOX.full.h; // the box's height for the line it holds (it grows to fit)
    this.drawn = null;
    this.key = null;
    this.who = null;
    this.anchored = false;
    this.place(null, true);
  }

  get height() { return this.h + M; }
  // does the box sit along the bottom edge (what lives there steps up over it)?
  get onBottom() { return this.root.y + this.h > SETTINGS.height - M - 30; }
  get alpha() { return this.root.alpha; }
  // does the box (showing) overlap this rectangle ({ x, y, width, height }, screen pixels)?
  covers(r) {
    if (this.root.alpha < 0.3) return false;
    const B = BOX[this.mode ?? 'compact'];
    const x = this.root.x;
    const y = this.root.y;
    return r.x < x + B.w && r.x + r.width > x && r.y - 14 < y + this.h && r.y + r.height > y;
  }
  setAlpha(a) { this.root.setAlpha(a); return this; }

  // Put a line in the box: { who, text }, the size, and the hint along its foot ('' none).
  // (cheap to call every frame: it only redraws when something changed)
  show(who, text, mode = 'full', hint = '') {
    const key = `${who}\u0000${text}\u0000${mode}\u0000${hint}`;
    if (key === this.key) return this;
    this.key = key;
    if (who !== this.who) { this.who = who; this.snap = true; } // (a new speaker: the box jumps to him, it doesn't slide)
    const side = speakerSide(who);
    this.mode = mode;
    this.side = side;
    const B = BOX[mode];
    const C = SIDES[side];
    const sp = speakerInfo(who);
    const full = mode === 'full';
    const pad = full ? 10 : 6;
    let tx = pad + 6;
    this.picFrame.clear();
    if (sp) {
      const s = B.pic;
      const px = pad;
      const py = (B.h - s) / 2; // (level with the name and the first words, however tall the box grows)
      this.portraitFrame(this.picFrame, px, py, s, C);
      this.pic.setTexture(this.portrait(sp.portrait, who, sp.name)).setPosition(px, py).setDisplaySize(s, s).setVisible(true);
      tx = px + s + (full ? 12 : 8);
    } else this.pic.setVisible(false);
    const tw = B.w - tx - (full ? 26 : 20);
    // (each text is painted once with everything set, not again for every setting: 2026-12-27)
    this.name.setVisible(!!sp);
    atOnce(this.name, () => this.name.setFontSize(B.name).setStroke(C.stroke, 4).setText(sp ? sp.name.toUpperCase() : ''));
    if (sp) atOnce(this.name, () => epicFill(this.name, C.name));
    this.name.setPosition(tx, full ? 9 : 5);
    // the hint: on the name's row when it fits beside the name, else on its own row at the foot
    if (this.hint.text !== hint || this.hint.style.color !== C.hint) atOnce(this.hint, () => this.hint.setText(hint).setColor(C.hint));
    this.hint.setVisible(full && !!hint);
    const hintRight = B.w - 14;
    const nameEnd = sp ? this.name.x + this.name.width : tx;
    this.hintLow = this.hint.visible && (sp ? nameEnd + 12 > hintRight - this.hint.width : false);
    const ty = sp ? (full ? 27 : 19) : (full ? 12 : 9);
    // (the hint on a nameless box shares no row: narration starts under it)
    const tyN = !sp && this.hint.visible && !this.hintLow ? ty + 14 : ty;
    this.text.setPosition(tx, tyN);
    // one size for every line: a long one makes the box taller, and only past B.lines rows
    // does it step down a size (never under B.min, so it stays crisp and readable)
    let f = B.text;
    atOnce(this.text, () => {
      this.text.setColor(C.text).setStroke(C.stroke, 3).setLineSpacing(B.spacing)
        .setFontStyle(sp ? '600' : 'italic 600').setWordWrapWidth(tw).setFontSize(f).setText(text);
      while (this.text.getWrappedText().length > B.lines && f > B.min) this.text.setFontSize(--f);
    });
    const h = Math.max(B.h, Math.ceil(this.text.y + this.text.height + B.pad + (this.hintLow ? B.foot : 0)));
    this.h = h;
    const look = `${side}|${mode}|${h}`;
    if (look !== this.drawn) { this.drawn = look; this.frame(); }
    this.arrowX = B.w - (full ? 12 : 9);
    this.arrow.setPosition(this.arrowX, h - (full ? 7 : 4)).setFontSize(full ? 15 : 12).setStroke(C.stroke, 3);
    epicFill(this.arrow, C.name);
    // (on the bottom edge, as the cutaways and the epilogue keep it: a taller box grows upward)
    if (!this.anchored) this.root.setPosition(Math.round((SETTINGS.width - B.w) / 2), SETTINGS.height - M - h);
    this.placeHint();
    return this;
  }

  // Anchor the box beneath the speaker: at = his feet in screen pixels ({ x, y }), or null for
  // the bottom edge. Call it every frame (it eases after him as he moves).
  place(at, snap = false) {
    const B = { w: BOX[this.mode ?? 'full'].w, h: this.h };
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    let x;
    let y;
    let above = false;
    if (at) {
      x = Phaser.Math.Clamp(at.x - B.w / 2, M, W - M - B.w);
      const up = (at.head ?? -1e9) - OVER - B.h;
      above = up >= (x < TOP_LEFT.x ? TOP_LEFT.y : TOP_CLEAR);
      y = above ? up : Phaser.Math.Clamp(at.y + GAP, 34, H - M - B.h);
    } else {
      x = (W - B.w) / 2;
      y = H - M - B.h;
    }
    const jump = snap || this.snap || this.root.alpha < 0.05 || !!at !== this.anchored || above !== this.above;
    this.snap = false;
    this.anchored = !!at;
    this.above = above;
    if (jump) this.root.setPosition(Math.round(x), Math.round(y));
    else this.root.setPosition(Math.round(this.root.x + (x - this.root.x) * 0.2), Math.round(this.root.y + (y - this.root.y) * 0.2));
    // the notch in the top edge, pointing up at the speaker (none on the bottom edge's own box)
    const nx = at ? Phaser.Math.Clamp(at.x - this.root.x, 22, B.w - 22) : null;
    // (the box clear of him: above his head, or under his feet, not squeezed up over them)
    const show = !!at && (above || at.y + GAP <= this.root.y + 2);
    if (nx !== this.notchX || show !== this.notchOn || above !== this.notchUp || this.h !== this.notchH) {
      this.notchH = this.h; this.notchX = nx; this.notchOn = show; this.notchUp = above; this.drawNotch(); }
    this.placeHint();
    return this;
  }

  // the hint sits small inside the box, top right on the name's row: it used to ride over
  // the box on the bottom edge, out among the fighters (Nick's level 1 review, 2026-11-03),
  // then along its foot, where it ran over a long line's last words. With a long name it
  // takes its own row along the foot (the box is that much taller), left of the ▸.
  placeHint() {
    const B = BOX[this.mode ?? 'full'];
    if (this.hintLow) this.hint.setOrigin(1, 1).setPosition(B.w - 26, this.h - 7);
    else this.hint.setOrigin(1, 0).setPosition(B.w - 14, 11);
  }

  update(time) {
    this.arrow.setAlpha(0.55 + 0.45 * Math.sin(time * 0.006)).setX((this.arrowX ?? 0) + Math.sin(time * 0.006) * 2);
  }

  // ------------------------------------------------------------ drawing

  drawNotch() {
    const g = this.notch.clear();
    if (!this.notchOn || this.notchX == null) return;
    const C = SIDES[this.side ?? 'ally'];
    const x = this.notchX;
    const d = this.mode === 'full' ? 9 : 7;
    if (this.notchUp) { // (the box above him: the notch hangs from its foot, pointing down)
      const b = this.h;
      g.fillStyle(0x000000, 0.9).fillTriangle(x - d - 3, b - 1, x + d + 3, b - 1, x, b + d + 4);
      g.fillStyle(C.band[0], 1).fillTriangle(x - d, b - 1, x + d, b - 1, x, b + d);
      g.fillStyle(C.band[2], 1).fillTriangle(x, b + d / 2 - 1, x, b + d, x + d / 2, b + d / 2 - 1);
      return;
    }
    g.fillStyle(0x000000, 0.9).fillTriangle(x - d - 3, 1, x + d + 3, 1, x, -d - 4);
    g.fillStyle(C.band[0], 1).fillTriangle(x - d, 1, x + d, 1, x, -d);
    g.fillStyle(C.band[1], 1).fillTriangle(x - d / 2, -d / 2 + 1, x, -d, x, -d / 2 + 1);
  }

  // the box: the side's panel and frame, corner bosses, a gem at the top centre
  frame() {
    const g = this.g.clear();
    const B = BOX[this.mode];
    const C = SIDES[this.side];
    const W = B.w;
    const h = this.h;
    const full = this.mode === 'full';
    const t = full ? 5 : 3; // the frame band
    const [pTop, pFoot, pGlow] = C.panel;
    const [band, lit, shade, fine] = C.band;
    g.fillGradientStyle(pTop, pTop, pFoot, pFoot, 0.95).fillRect(t, t, W - t * 2, h - t * 2);
    g.fillStyle(pGlow, 0.10).fillEllipse(W * 0.55, h * 0.45, W * 0.8, h * 0.9);
    // the painted frame, when there is one (its corner spikes reach past the box's edge)
    this.painted?.destroy();
    this.painted = null;
    const art = this.frameTexture(this.side, this.mode, h);
    if (art) {
      const { key, over, k } = art;
      const src = this.scene.textures.get(key).getSourceImage();
      this.painted = this.scene.add.image(-over, -over, key).setOrigin(0).setDisplaySize(src.width / k, src.height / k);
      g.clear(); // (the painting has its own panel)
      this.root.addAt(this.painted, 2);
      return;
    }
    // faint scrollwork in the panel's right end
    g.lineStyle(1, fine, 0.16);
    for (let i = 0; i < 3; i++) g.strokeCircle(W - 50 - i * 18, h / 2, h * 0.28 + i * 4);
    // the frame: a dark rim, the band (lit top, shadowed foot), a dark inner line, a fine line
    g.lineStyle(2, 0x000000, 1).strokeRect(-1, -1, W + 2, h + 2);
    g.fillStyle(band, 1);
    g.fillRect(0, 0, W, t); g.fillRect(0, h - t, W, t); g.fillRect(0, 0, t, h); g.fillRect(W - t, 0, t, h);
    g.fillStyle(lit, 0.9).fillRect(0, 0, W, Math.max(1, t / 3));
    g.fillStyle(shade, 0.9).fillRect(0, h - Math.max(1, t / 3), W, Math.max(1, t / 3));
    if (full) {
      g.fillStyle(shade, 0.7);
      for (let i = 10; i < W - 10; i += 7) { g.fillRect(i, 2, 2, 2); g.fillRect(i + 3, h - 4, 2, 2); }
      for (let i = 10; i < h - 10; i += 7) { g.fillRect(2, i, 2, 2); g.fillRect(W - 4, i + 3, 2, 2); }
    }
    g.lineStyle(2, 0x000000, 1).strokeRect(t, t, W - t * 2, h - t * 2);
    g.lineStyle(1, fine, 0.8).strokeRect(t + 3, t + 3, W - t * 2 - 6, h - t * 2 - 6);
    // corner bosses
    const c = full ? 10 : 7;
    for (const [cx, cy] of [[0, 0], [W, 0], [0, h], [W, h]]) {
      g.fillStyle(0x000000, 1).fillRect(cx - c / 2 - 1, cy - c / 2 - 1, c + 2, c + 2);
      g.fillStyle(band, 1).fillRect(cx - c / 2, cy - c / 2, c, c);
      g.fillStyle(lit, 1).fillRect(cx - c / 2, cy - c / 2, c, 2);
      g.fillStyle(C.gem, 0.9).fillTriangle(cx, cy - c / 3, cx + c / 3, cy, cx, cy + c / 3).fillTriangle(cx, cy - c / 3, cx - c / 3, cy, cx, cy + c / 3);
    }
    // the gem at the top centre
    const gx = W / 2;
    const gy = t / 2;
    const d = full ? 6 : 4;
    g.fillStyle(0x000000, 1).fillTriangle(gx - d - 2, gy, gx, gy - d - 2, gx + d + 2, gy).fillTriangle(gx - d - 2, gy, gx, gy + d + 2, gx + d + 2, gy);
    g.fillStyle(band, 1).fillTriangle(gx - d, gy, gx, gy - d, gx + d, gy).fillTriangle(gx - d, gy, gx, gy + d, gx + d, gy);
    g.fillStyle(C.gem, 1).fillTriangle(gx - d / 2, gy, gx, gy - d / 2, gx + d / 2, gy).fillTriangle(gx - d / 2, gy, gx, gy + d / 2, gx + d / 2, gy);
  }

  // The side's painted frame cut for a box of this mode and height, at the screen's render
  // scale (a canvas texture, made once per size): corners, gem and band at their painted
  // size, the plain runs between them tiled, then drawn down to screen pixels in halving
  // steps, so it's as crisp as the painting at any render scale and never stretched.
  // { key, over: how far the spikes reach past the box, k: texture px per screen unit }
  frameTexture(side, mode, h) {
    const tx = this.scene.textures;
    const srcKey = `dialogue-frame-${side}`;
    if (!tx.exists(srcKey)) return null;
    const k = SETTINGS.renderScale ?? 1;
    const B = BOX[mode];
    const key = `dialogue-${side}-${mode}-${h}-${k}`;
    const img = side === 'ally' ? this.ironFrame(srcKey) : tx.get(srcKey).getSourceImage();
    const m = ART.margin;
    const bandH = img.height - m * 2; // (the band's outer height in the painting)
    const s = (B.h * k) / bandH; // one scale for every height of this mode: the band never thickens
    const over = (m * s) / k;
    if (tx.exists(key)) return { key, over, k };
    const mk = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); return c; };
    // 1) taller: the top and bottom halves whole, the plain side band between them tiled,
    // the panel's own row run down between (it's an even gradient across)
    const extra = Math.max(0, Math.round(((h - B.h) * k) / s));
    const split = Math.round(img.height * ART.split);
    const [a, b] = ART.slice.map((f) => Math.round(img.height * f));
    const tall = mk(img.width, img.height + extra);
    const t = tall.getContext('2d');
    t.imageSmoothingEnabled = false;
    t.drawImage(img, 0, 0, img.width, split, 0, 0, img.width, split);
    t.drawImage(img, 0, split, img.width, img.height - split, 0, split + extra, img.width, img.height - split);
    if (extra > 0) {
      t.drawImage(img, 0, split, img.width, 1, 0, split, img.width, extra);
      for (const [x0, bw] of [[0, ART.band], [img.width - ART.band, ART.band]]) {
        for (let y = 0; y < extra; y += b - a) {
          const n = Math.min(b - a, extra - y);
          t.clearRect(x0, split + y, bw, n);
          t.drawImage(img, x0, a, bw, n, x0, split + y, bw, n);
        }
      }
    }
    // 2) wider: left corner, plain band tiled, the gem, plain band tiled, right corner
    const H = tall.height;
    const total = Math.round((B.w * k) / s + m * 2);
    const left = m + ART.corner;
    const cx = Math.round(img.width / 2);
    const room = Math.max(0, total - left * 2 - ART.gem * 2);
    const ra = Math.floor(room / 2);
    const wide = mk(total, H);
    const w2 = wide.getContext('2d');
    w2.imageSmoothingEnabled = false;
    const tileRun = (sx0, sx1, dx, run) => {
      for (let x = 0; x < run; x += sx1 - sx0) {
        const n = Math.min(sx1 - sx0, run - x);
        w2.drawImage(tall, sx0, 0, n, H, dx + x, 0, n, H);
      }
    };
    w2.drawImage(tall, 0, 0, left, H, 0, 0, left, H);
    tileRun(left, cx - ART.gem, left, ra);
    w2.drawImage(tall, cx - ART.gem, 0, ART.gem * 2, H, left + ra, 0, ART.gem * 2, H);
    tileRun(cx + ART.gem, img.width - left, left + ra + ART.gem * 2, room - ra);
    w2.drawImage(tall, img.width - left, 0, left, H, total - left, 0, left, H);
    // 3) down to screen pixels, halving at most each step (one big jump would alias the rivets)
    let cur = wide;
    let cw = total;
    let ch = H;
    const fw = Math.round(total * s);
    const fh = Math.round(H * s);
    while (cw / 2 > fw) {
      const nx = mk(cw / 2, ch / 2);
      const c = nx.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(cur, 0, 0, nx.width, nx.height);
      cur = nx; cw = nx.width; ch = nx.height;
    }
    const out = tx.createCanvas(key, fw, fh);
    const o = out.getContext();
    o.imageSmoothingQuality = 'high';
    o.drawImage(cur, 0, 0, fw, fh);
    out.refresh();
    return { key, over, k };
  }

  // Our side's frame: the blue painting turned to dark warm iron, every rivet and spike kept
  // (its brightness alone, tinted), but for the lit blue gems, which stay.
  ironFrame(srcKey) {
    const tx = this.scene.textures;
    const key = `${srcKey}-iron`;
    if (tx.exists(key)) return tx.get(key).getSourceImage();
    const src = tx.get(srcKey).getSourceImage();
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height); const d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
      const gem = Math.max(0, Math.min(1, (g - 95) / 60)) * Math.max(0, Math.min(1, (b - r - 50) / 50)); // (lit cyan, not the deep panel blue)
      const v = 0.42 * r + 0.42 * g + 0.2 * b;
      const iron = [v * 1.06 + 6, v * 0.97 + 5, v * 0.84 + 4];
      d[i] = iron[0] + (r - iron[0]) * gem; d[i + 1] = iron[1] + (g - iron[1]) * gem; d[i + 2] = iron[2] + (b - iron[2]) * gem;
    }
    x.putImageData(im, 0, 0);
    tx.addCanvas(key, c);
    return c;
  }

  // the portrait's own frame, in the side's colours
  portraitFrame(g, x, y, s, C) {
    const b = s > 50 ? 3 : 2;
    const [band, lit] = C.band;
    g.fillStyle(0x000000, 1).fillRect(x - b - 2, y - b - 2, s + b * 2 + 4, s + b * 2 + 4);
    g.fillStyle(band, 1).fillRect(x - b, y - b, s + b * 2, s + b * 2);
    g.fillStyle(lit, 0.9).fillRect(x - b, y - b, s + b * 2, Math.ceil(b / 2));
    g.fillStyle(0x000000, 1).fillRect(x - 1, y - 1, s + 2, s + 2);
    if (s > 50) {
      const c = 6;
      for (const [cx, cy] of [[x - b, y - b], [x + s + b, y - b], [x - b, y + s + b], [x + s + b, y + s + b]]) {
        g.fillStyle(C.gem, 1).fillTriangle(cx, cy - c / 2, cx + c / 2, cy, cx, cy + c / 2).fillTriangle(cx, cy - c / 2, cx - c / 2, cy, cx, cy + c / 2);
      }
    }
  }

  // The speaker's portrait texture: the painted one, or a stand-in drawn once.
  portrait(id, who, name) {
    const tx = this.scene.textures;
    const key = `portrait-${id}`;
    if (tx.exists(key)) return key;
    const ph = `portrait-stand-${id}`;
    if (tx.exists(ph)) return ph;
    const S = 128;
    const cv = tx.createCanvas(ph, S, S);
    const ctx = cv.getContext();
    const col = speakerColor(who);
    const bg = ctx.createRadialGradient(S / 2, S * 0.4, 4, S / 2, S / 2, S * 0.75);
    bg.addColorStop(0, '#2a3256'); bg.addColorStop(1, '#070a18');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, S, S);
    // a hooded bust in silhouette, rimmed in the speaker's colour
    ctx.beginPath();
    ctx.moveTo(S * 0.06, S); ctx.quadraticCurveTo(S * 0.12, S * 0.66, S * 0.36, S * 0.6);
    ctx.quadraticCurveTo(S * 0.24, S * 0.42, S * 0.3, S * 0.28); ctx.quadraticCurveTo(S * 0.5, S * 0.05, S * 0.7, S * 0.28);
    ctx.quadraticCurveTo(S * 0.76, S * 0.42, S * 0.64, S * 0.6); ctx.quadraticCurveTo(S * 0.88, S * 0.66, S * 0.94, S);
    ctx.closePath();
    ctx.fillStyle = '#0b0d16'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.globalAlpha = 0.7; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.font = `600 40px ${FONT.display}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = col; ctx.globalAlpha = 0.85; ctx.fillText((name ?? who).replace(/^(The|King) /, '').charAt(0), S / 2, S * 0.86); ctx.globalAlpha = 1;
    cv.refresh();
    return ph;
  }
}
