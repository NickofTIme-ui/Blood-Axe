// ShoutPlate.js — A shout in the street (a villager's cry for help, the stable master's
// alarm, the butcher's and hangman's threats) as bare inked words over the speaker's head:
// no box, the letters come in one at a time and act out how it's said.
//
// Nick (2026-12-20, the well's "MAMA!" and "LAST CHANCE!" plates): "the text boxes ... really
// block the action ... emote what's happening ... like ........ HHEEEELP!!! being animated and
// starting with the H". First try was a big comic font; Nick 2026-12-21: "the comic book font
// is Fugly ... its big and covers the action". So: the game's own MedievalSharp, small, with a
// thin ink edge and only a light touch of motion. Each shout is read for its mood (shoutMood):
//   panic   a victim's cry: "..." first, the cry word drawn out a little (HHEEELP!!!) and a
//           touch bigger, pale gold letters with a slight tremble
//   threat  a brute's (red ink callers): ember-to-blood letters that drop in and lean
//   alarm   a warning ("THE STABLES ON FIRE!"): warm yellow, a gentle bob
//   talk    a calm line (no '!'): small cream words easing in word by word
// Letters are drawn at twice the render resolution, so the pop-in stays sharp.
//
// Placement is as before (Nick's second level 1 review, 2026-11-03): the words are slid
// inside the camera's view, pushed below the HUD's corner and the objective banner, and two
// shouts on one frame step apart.
//
// The callers keep their own Phaser Text (they set its words each frame): it stays hidden
// and only lends its words and depth.

import { SETTINGS } from '../config/settings.js';
import { FONT } from './fonts.js';

// the HUD's corners, as fractions of the view (health bars and the tally top left, the
// objective banner top middle)
const HUD_LEFT = { w: 0.215, h: 0.25 };
const BANNER = { x0: 0.3, x1: 0.7, h: 0.17 };
const EDGE = 0.012; // (a little air between the words and the screen's edge)

export const INK = { dark: '#2a160a', red: '#7a1408' };



// how each mood looks and moves
const MOODS = {
  panic:  { size: 16, fill: ['#fff6dc', '#f3d98e', '#d9a548'], stroke: '#120806', every: 2.2, dot: 7, pop: 1.5, lean: 0,     tremble: 0.6, bob: 0,   tilt: 2.5, wrap: 220 },
  threat: { size: 17, fill: ['#ffd2a0', '#e8622a', '#9e1a12'], stroke: '#0c0404', every: 1.8, dot: 6, pop: 1.6, lean: -0.06, tremble: 0.4, bob: 0,   tilt: 2,   wrap: 230 },
  alarm:  { size: 15, fill: ['#fff2cc', '#f2c35a', '#d07a22'], stroke: '#140a04', every: 1.8, dot: 6, pop: 1.4, lean: 0,     tremble: 0.2, bob: 1,   tilt: 2,   wrap: 230 },
  talk:   { size: 13, fill: ['#fff6e4', '#eedcb8', '#cfb68a'], stroke: '#120a06', every: 5,   dot: 6, pop: 1.2, lean: 0,     tremble: 0,   bob: 0,   tilt: 0,   wrap: 230, byWord: true },
};

// a victim's cry words, which get stretched (HELP -> HHEEEELP!!!)
// (marks the cry word in a performed shout: it's set bigger)
export const BIG = '\u0001';
const CRIES = new Set(['HELP', 'MAMA', 'MAMMA', 'NO', 'PLEASE', 'HURRY', 'RURIK', 'PAPA', 'MOTHER', 'FATHER', 'SAVE']);
const PANIC_WORDS = /\b(HELP|MAMA|PAPA|PLEASE|HURRY|SAVE|TRAPPED|GET (ME|US|THEM|OFF)|CUT (ME|THE)|MY BOY|LET (HIM|HER|ME) GO)\b/i;

// The mood a shout is played in. red: the caller inks it red (a brute's taunt)
export function shoutMood(text, red = false) {
  const s = String(text ?? '');
  if (!s.includes('!')) return 'talk';
  if (red) return PANIC_WORDS.test(s) ? 'panic' : 'threat';
  return PANIC_WORDS.test(s) ? 'panic' : 'alarm';
}

// The words as they're performed: a panic cry trails in with dots and its cry word is
// drawn out, vowels held and the bang tripled (Nick's "........ HHEEEELP!!!")
export function performShout(text, mood) {
  let s = String(text ?? '').trim();
  if (mood !== 'panic') return s;
  const m = s.match(/^([A-Za-z]+)(!*)/);
  if (m && CRIES.has(m[1].toUpperCase())) {
    const w = m[1];
    let out = w[0] + w[0];
    let held = false;
    for (const ch of w.slice(1)) {
      if (!held && /[AEIOU]/i.test(ch)) { out += ch.repeat(3); held = true; } else out += ch;
    }
    s = BIG + out + '!!!' + BIG + s.slice(m[0].length);
  }
  return '...' + s;
}

export class ShoutPlate {
  // text: the caller's Phaser Text (hidden; its words and depth are read each frame)
  constructor(scene, text, ink = INK.dark) {
    this.scene = scene;
    this.text = text.setVisible(false);
    this.red = ink === INK.red;
    this.root = scene.add.container(0, 0).setVisible(false);
    this.letters = [];
    this.words = null; this.mood = null; this.age = 0;
    this.on = false;
    // (kept for callers that clear it)
    this.plate = { clear: () => this.plate, setVisible: () => this.plate, destroy() {} };
  }

  setVisible(on) {
    this.on = !!on;
    this.text.setVisible(false);
    this.root.setVisible(this.on);
    if (!this.on) this.words = null; // the next shout plays in from its first letter again
    return this;
  }

  // lay out the letters of a new shout (each its own little Text, so each can pop)
  build(words) {
    for (const l of this.letters) l.obj.destroy();
    this.letters = [];
    this.root.removeAll(false);
    this.words = words;
    this.mood = shoutMood(words, this.red);
    const M = MOODS[this.mood];
    const said = performShout(words, this.mood);
    const RS = SETTINGS.renderScale ?? 1;
    const style = {
      fontFamily: FONT.display, fontSize: `${M.size}px`, color: '#ffffff',
      stroke: M.stroke, strokeThickness: Math.max(3, Math.round(M.size * 0.2)), resolution: RS * 2,
      padding: { x: 4, y: 4 },
    };
    // measure with scratch texts: the cry word (marked by performShout) is set bigger
    const bigStyle = { ...style, fontSize: `${Math.round(M.size * 1.25)}px`, strokeThickness: Math.max(3, Math.round(M.size * 1.25 * 0.2)) };
    const probe = this.scene.add.text(0, 0, 'M', style).setVisible(false);
    const probeBig = this.scene.add.text(0, 0, 'M', bigStyle).setVisible(false);
    const cache = new Map();
    const wOf = (u, big) => { // a letter's (or a whole word's) advance
      const key = (big ? '1' : '0') + u;
      if (!cache.has(key)) {
        const st = big ? bigStyle : style, pr = big ? probeBig : probe;
        if (/^\s+$/.test(u)) cache.set(key, u.length * M.size * 0.3);
        else { pr.setText(u); cache.set(key, pr.width - st.padding.x * 2 - st.strokeThickness * (M.byWord ? 0.4 : 0.55)); }
      }
      return cache.get(key);
    };
    // units: letters (or words, for calm talk), each { u, big }
    const unitsOf = (line) => M.byWord ? line.split(/(\s+)/).filter(Boolean).map((u) => ({ u })) : [...line].map((u) => ({ u }));
    const marked = said.split(BIG);
    const lineWidth = (units) => units.reduce((a, x) => a + wOf(x.u, x.big), 0);
    // wrap into lines (the cry word is never split)
    const all = [];
    marked.forEach((part, i) => { for (const x of unitsOf(part)) all.push({ ...x, big: i === 1 }); });
    const lines = [[]];
    let lastSpace = -1;
    for (const x of all) {
      const line = lines[lines.length - 1];
      if (x.u.includes('\n')) { lines.push([]); lastSpace = -1; continue; }
      line.push(x);
      if (/^\s+$/.test(x.u)) lastSpace = line.length - 1;
      else if (lastSpace > 0 && lineWidth(line) > M.wrap) {
        const carry = line.splice(lastSpace); carry.shift(); lines.push(carry); lastSpace = -1;
      }
    }
    const heightOf = (line) => (line.some((x) => x.big) ? 1.25 : 1) * M.size * 1.1;
    this.w = Math.max(...lines.map(lineWidth)) + style.strokeThickness;
    this.h = lines.reduce((a, l) => a + heightOf(l), 0) + style.strokeThickness;
    probe.destroy(); probeBig.destroy();

    let t = 0, k = 0, top = -this.h + style.strokeThickness / 2;
    for (const line of lines) {
      const lh = heightOf(line);
      let x = -lineWidth(line) / 2;
      const y = top + lh / 2;
      for (const { u, big } of line) {
        const uw = wOf(u, big);
        if (/^\s+$/.test(u)) { x += uw; continue; }
        const dot = u === '.';
        const obj = this.scene.add.text(0, 0, u, big ? bigStyle : style).setOrigin(0.5, 0.5).setAlpha(0);
        const g = obj.context.createLinearGradient(0, 0, 0, obj.canvas.height / (style.resolution || 1));
        M.fill.forEach((c, i) => g.addColorStop(i / (M.fill.length - 1), c));
        obj.setFill(g);
        obj.setShadow(1, 2, 'rgba(0,0,0,0.7)', 2, true, true);
        this.root.add(obj);
        // a held letter (the run of E's) comes quicker than a fresh one; the lead-in dots slow
        const prev = this.letters[this.letters.length - 1];
        t += dot ? M.dot : (prev && prev.u === u ? M.every * 0.6 : M.every);
        // the small words line up on the cry word's baseline
        const base = big ? 0 : (lh - M.size * 1.1) * 0.32;
        this.letters.push({
          obj, u, at: t, x: x + uw / 2, y: y + base, k: k++, big,
          tilt: M.tilt ? ((k * 37) % 11 - 5) / 5 * M.tilt : 0,  // each letter cocked its own way
          rise: M.tilt ? ((k * 53) % 7 - 3) * 0.6 : 0,             // ...and its own height
        });
        x += uw;
      }
      top += lh;
      t += M.every * 2; // (a breath before the next line)
    }
    this.age = 0;
  }

  // the words' wanted spot (bottom middle, world px); returns where they went
  place(x, y, { alpha = 1, depth = null } = {}) {
    if (!this.on) return null;
    const words = String(this.text.text ?? '');
    if (!words.trim()) { this.root.setVisible(false); return null; }
    this.root.setVisible(true);
    if (words !== this.words) this.build(words);
    this.root.setDepth(depth ?? this.text.depth);
    const view = this.scene.cameras.main.worldView;
    const w = this.w, h = this.h;
    const pad = 6;
    const half = w / 2 + pad, edge = view.width * EDGE;
    // inside the view sideways
    x = Math.max(view.x + edge + half, Math.min(view.right - edge - half, x));
    // and below the HUD: the corner where the bars and the tally are, the banner in the middle
    const left = x - half, right = x + half;
    let minTop = view.y + edge;
    if (left < view.x + view.width * HUD_LEFT.w) minTop = Math.max(minTop, view.y + view.height * HUD_LEFT.h);
    if (right > view.x + view.width * BANNER.x0 && left < view.x + view.width * BANNER.x1) minTop = Math.max(minTop, view.y + view.height * BANNER.h);
    // ...and below the section's title card while it's up (Nick's level 1 polish, 2026-11-27)
    const hud = this.scene.scene?.get?.('HUD'), card = hud?.card, sub = hud?.cardSub;
    if (card?.visible && sub && card.alpha > 0.05) {
      const k = view.width / hud.scale.width; // (the HUD's screen px to the world's)
      const cx = view.x + card.x * k, span = Math.max(card.displayWidth, sub.displayWidth) / 2 * k;
      if (right > cx - span && left < cx + span) minTop = Math.max(minTop, view.y + (sub.y + sub.displayHeight / 2) * k);
    }
    y = Math.max(y, minTop + h + pad);
    // two shouts at once (the miller and his hangman) don't land on each other: a later one
    // this frame steps below any it would overlap
    const frame = this.scene.game.loop.frame;
    const placed = this.scene.shoutPlates?.frame === frame ? this.scene.shoutPlates.list : [];
    this.scene.shoutPlates = { frame, list: placed };
    for (let tries = 0; tries < 4; tries++) {
      const hit = placed.find((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 2 * pad && Math.abs((b.y - b.h / 2) - (y - h / 2)) < (b.h + h) / 2 + pad);
      if (!hit) break;
      y = hit.y + h + 2 * pad;
    }
    placed.push({ x, y, w, h });
    this.root.setPosition(Math.round(x), Math.round(y)).setAlpha(alpha);
    this.animate();
    return { x, y };
  }

  // one frame of the performance
  animate() {
    const M = MOODS[this.mood], a = ++this.age;
    for (const l of this.letters) {
      const since = a - l.at;
      if (since < 0) { l.obj.setAlpha(0); continue; }
      // the pop: in big, overshoot a touch small, settle (a slam for threats)
      const p = Math.min(1, since / 7);
      const s = p < 1 ? M.pop + (1 - M.pop) * easeOutBack(p) : 1;
      let dx = 0, dy = 0;
      const tr = M.tremble * (l.big ? 1.5 : 1); // (the cry word shakes hardest)
      if (tr) { // a fresh offset every other frame, steady between (jitter, not blur)
        const n = Math.floor(a / 2) * 7 + l.k * 13;
        dx = (hash(n) - 0.5) * 2 * tr; dy = (hash(n + 3) - 0.5) * 2 * tr;
      }
      if (M.bob) dy += Math.sin(a * 0.18 + l.k * 0.55) * M.bob;
      const leanX = M.lean ? (l.y + this.h / 2) * M.lean : 0; // (threats lean in at the top)
      l.obj.setPosition(l.x + dx + leanX, l.y + dy + l.rise)
        .setScale(s).setAngle(l.tilt * (p < 1 ? 1 + (1 - p) * 1.5 : 1))
        .setAlpha(Math.min(1, since / 3));
    }
  }

  destroy() { for (const l of this.letters) l.obj.destroy(); this.root.destroy(); this.text.destroy(); }
}

function easeOutBack(t) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
function hash(n) { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }
