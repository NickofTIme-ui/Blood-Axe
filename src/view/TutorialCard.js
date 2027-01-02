// TutorialCard.js — THE TRAINING YARD's card, top centre of the HUD: the move to try, its
// buttons as key caps (the keyboard's, or the pad's once a pad is in use) that press
// themselves in turn so the timing reads at a glance, at most one short line under them,
// for an ADVANCED move where it's earned, and a row of pips (one group a chapter). Done: a
// gold tick, then the next one slides in. A new chapter opens with a banner across the
// middle of the screen (THE BASICS / SPECIALS / ADVANCED) before its first card.
// (The lessons: data/tutorial.js; the logic: stage/Tutorial.js.)
// Drawn like the NEW ABILITY plaque (view/AbilityNotice.js) so the two read as one family.

import { SETTINGS } from '../config/settings.js';
import { CONTROLS, actionButtons } from '../config/controls.js';
import { FONT } from './fonts.js';
import { UI, uiText, uiTitle, carvedPanel, keyCap } from './uiKit.js';
import { CHAPTERS } from '../data/tutorial.js';


// what a cap says, where controls.js has no binding or a long one
const KEY_SAYS = { stick: 'WASD', down: 'S' };
const PAD_SAYS = { stick: 'L-STICK', down: 'STICK ↓', sprint: 'PRESS L-STICK', grab: 'D-PAD →', padLeft: 'D-PAD ←', padDown: 'D-PAD ↓' };
const BANNER_MS = 1500;  // a chapter banner, in and out
const PRESS_MS = 260;    // one cap pressed, in the buttons' little demo

export function capLabel(action, pad, bindings = CONTROLS) {
  const own = (pad ? PAD_SAYS : KEY_SAYS)[action];
  if (own) return own;
  const b = actionButtons(action, bindings);
  return (pad ? b.pad : b.key) ?? action.toUpperCase();
}

export class TutorialCard {
  constructor(scene, arena, y = 64) {
    this.scene = scene;
    this.arena = arena;
    this.y = y;
    this.box = null;
    this.key = null;
  }

  // Is the hero played with a pad? (his input: a pad slot and no keyboard, or a pad pressed)
  padInUse() {
    const inp = this.arena.session?.samplers?.[0];
    if (!inp) return false;
    if (!inp.useKeyboard) return true;
    return !!inp.lastPad || (typeof navigator !== 'undefined' && (navigator.getGamepads?.() ?? []).some((p) => p?.connected));
  }

  update() {
    const T = this.arena.stage?.tutorial;
    if (!T?.lessons) return;
    const pad = this.padInUse();
    const key = `${T.finished ? 'end' : T.index}:${pad}`;
    if (key !== this.key) {
      const chapter = !T.finished && this.key?.split(':')[0] !== String(T.index) ? T.chapterAt?.(T.index) : null;
      this.key = key;
      if (chapter && chapter !== this.chapter) { this.chapter = chapter; this.banner(chapter, T); }
      this.build(T, pad);
    }
    if (T.done && !this.ticked) this.tick(T);
    this.demo();
  }

  // The caps press themselves one after another (a held one stays down), then a rest.
  demo() {
    const caps = this.caps;
    if (!caps?.length || this.ticked) return;
    const now = this.scene.time.now;
    const steps = caps.map((c) => (c.hold ? 3 : 1));
    const total = steps.reduce((a, b) => a + b, 0) + 3; // (3 beats of rest)
    let beat = Math.floor((now - this.demoFrom) / PRESS_MS) % total;
    let on = -1;
    for (let i = 0; i < caps.length; i++) { if (beat < steps[i]) { on = i; break; } beat -= steps[i]; }
    if (on === this.demoOn) return;
    this.demoOn = on;
    caps.forEach((c, i) => c.press(i === on));
  }

  // A chapter opens: its name across the middle of the screen, a red rule, one small line.
  banner(chapter, T) {
    const s = this.scene;
    const C = CHAPTERS[chapter] ?? { name: chapter, sub: '' };
    this.bannerBox?.destroy();
    const cx = SETTINGS.width / 2, cy = SETTINGS.height * 0.4;
    const b = this.bannerBox = s.add.container(cx, cy).setDepth(31);
    const first = T.index === 0;
    const hero = T.hero?.stats?.name ?? '';
    const n = Object.keys(CHAPTERS).indexOf(chapter) + 1;
    const kicker = s.add.text(0, -40, first && hero ? `${hero.toUpperCase()}'S TRAINING` : `CHAPTER ${n}`, { fontFamily: FONT.display, fontSize: '14px', color: UI.gold })
      .setOrigin(0.5).setStroke('#0a0705', 3);
    kicker.setLetterSpacing?.(3);
    const name = s.add.text(0, -6, C.name, { fontFamily: FONT.display, fontSize: '48px', color: chapter === 'ADVANCED' ? '#ffb070' : UI.title }).setOrigin(0.5).setStroke('#0a0705', 5);
    name.setLetterSpacing?.(4);
    const rule = s.add.rectangle(0, 26, Math.max(260, name.width + 40), 1.5, 0xcba86a, 0.95);
    const sub = s.add.text(0, 44, C.sub, { fontFamily: FONT.body, fontSize: '18px', color: UI.cream, fontStyle: '500' })
      .setOrigin(0.5).setStroke('#000000', 3);
    const shade = s.add.rectangle(0, 2, SETTINGS.width, 128, 0x000000, 0.5);
    b.add([shade, rule, kicker, name, sub]);
    // in: the name slides in from the left as the rule draws out; out: it all lifts away
    b.setAlpha(0);
    name.x = -60; rule.scaleX = 0;
    s.tweens.add({ targets: b, alpha: 1, duration: 200, ease: 'Sine.easeOut' });
    s.tweens.add({ targets: name, x: 0, duration: 420, ease: 'Cubic.easeOut' });
    s.tweens.add({ targets: rule, scaleX: 1, duration: 380, delay: 80, ease: 'Cubic.easeOut' });
    s.tweens.add({ targets: name, scale: { from: 1.08, to: 1 }, duration: 420, ease: 'Back.easeOut' });
    s.tweens.add({
      targets: b, alpha: 0, y: cy - 18, delay: BANNER_MS - 300, duration: 300, ease: 'Sine.easeIn',
      onComplete: () => { b.destroy(); if (this.bannerBox === b) this.bannerBox = null; },
    });
  }

  build(T, pad) {
    const s = this.scene;
    const old = this.box;
    if (old) s.tweens.add({ targets: old, alpha: 0, y: old.y - 14, duration: 220, onComplete: () => old.destroy() });
    this.ticked = false;
    const cx = SETTINGS.width / 2;
    const box = this.box = s.add.container(cx, this.y + 12).setDepth(30).setAlpha(0);
    const parts = [];
    const L = T.lesson;
    // (the header counts within the chapter: three short runs feel quicker than one long one)
    let headText = 'TRAINING';
    if (!T.finished && L.chapter) {
      const inCh = T.lessons.filter((l) => l.chapter === L.chapter);
      headText = `${CHAPTERS[L.chapter]?.name ?? L.chapter}  ·  ${inCh.indexOf(L) + 1} / ${inCh.length}`;
    } else if (!T.finished) headText = `TRAINING  ·  ${T.index + 1} / ${T.total}`;
    const head = uiText(s, 0, 0, headText, 12, UI.gold, { fontStyle: '600' }).setOrigin(0.5);
    const name = uiTitle(s, 0, 0, T.finished ? 'WELL DONE' : L.name, 25).setOrigin(0.5);
    this.name = name;

    // the buttons: [J] [J] [J] / HOLD [J] / [SPACE] › [J]
    const row = [];
    const word = (t, size = 15, color = UI.cream) => uiText(s, 0, 0, t, size, color).setOrigin(0, 0.5);
    if (T.finished) {
      row.push(word('Every move is yours  ·  Esc leaves the yard', 15, '#e0d2b4'));
    } else {
      for (const k of L.keys) {
        if (k === '+') row.push(word('+', 18));
        else if (k === '>') row.push(word('›', 22, UI.mark));
        else if (k.startsWith('hold:')) { row.push(word('Hold', 15, UI.mark)); row.push(this.cap(capLabel(k.slice(5), pad), pad, true)); }
        else row.push(this.cap(capLabel(k, pad), pad));
      }
    }
    // (caps joined by '+' press together in the demo: one step)
    this.caps = [];
    for (let i = 0, keys = T.finished ? [] : L.keys, ci = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k === '+' || k === '>') continue;
      const cap = row.filter((o) => o.capW)[ci++];
      if (!cap) continue;
      if (keys[i - 1] === '+' && this.caps.length) { const prev = this.caps[this.caps.length - 1]; const both = [prev, cap]; this.caps[this.caps.length - 1] = { hold: prev.hold || cap.hold, press: (on) => both.forEach((c) => c.press(on)) }; } else this.caps.push(cap);
    }
    this.demoFrom = s.time.now + 500;
    this.demoOn = null;
    const gap = 7;
    const rowW = row.reduce((w, o) => w + (o.capW ?? o.width), 0) + gap * (row.length - 1);
    const hint = !T.finished && L.hint ? uiText(s, 0, 0, L.hint, 15, UI.cream).setOrigin(0.5) : null;
    const skip = !T.finished ? uiText(s, 0, 0, `Skip ${capLabel('padLeft', pad)}  ·  Hold: chapter`, 11, UI.dim).setOrigin(1, 0.5) : null;
    // ADVANCED: where the move is earned in the game (a red-gold tag)
    const unlock = !T.finished && L.unlock ? uiText(s, 0, 0, `◆ ${L.unlock}`, 13, '#f0a860', { fontStyle: '600' }).setOrigin(0.5) : null;

    // layout, top to bottom
    const w = Math.max(350, name.width + 70, rowW + 60, (hint?.width ?? 0) + 60, (unlock?.width ?? 0) + 60, head.width + (skip?.width ?? 0) + 110);
    let y = 0;
    head.setX(skip ? -w / 2 + 42 + head.width / 2 : 0);
    head.setY(y); y += 26;
    name.setY(y); y += 30;
    let x = -rowW / 2;
    for (const o of row) { o.setPosition(o.capW ? x + o.capW / 2 : x, y); x += (o.capW ?? o.width) + gap; }
    y += 24;
    if (hint) { hint.setY(y); y += 20; }
    if (unlock) { unlock.setY(y + 2); y += 18; }
    const pipY = y + 4; y += 12;
    const top = -25, h = y - top + 17;
    skip?.setPosition(w / 2 - 42, head.y);

    const g = s.add.graphics();
    const plate = carvedPanel(s, -w / 2, top, w, h); // (the skill tree's carved panel)
    if (unlock) g.fillStyle(0x4c3020, 0.6).fillRect(-w / 2 + 20, unlock.y - 9, w - 40, 18);
    // the pips: one a lesson (done gold, skipped dim, this one bright), a gap between chapters
    const n = T.total;
    const breaks = T.lessons.map((l, i) => (i > 0 && l.chapter !== T.lessons[i - 1].chapter ? 1 : 0));
    const slots = n - 1 + breaks.reduce((a, b) => a + b, 0) * 0.8;
    const step = Math.min(14, (w - 110) / Math.max(1, slots));
    let at = -slots * step / 2;
    for (let i = 0; i < n; i++) {
      if (breaks[i]) at += step * 0.8;
      const px = at; at += step;
      const lesson = T.lessons[i];
      const past = T.finished || i < T.index;
      const color = past ? (T.skipped.has(lesson.id) ? 0x584631 : 0xcba86a) : i === T.index ? 0xffe7b7 : 0x4a3a2a;
      const r = i === T.index && !T.finished ? 4.5 : 3;
      g.fillStyle(color, 1).fillPoints([{ x: px, y: pipY - r }, { x: px + r, y: pipY }, { x: px, y: pipY + r }, { x: px - r, y: pipY }], true);
    }
    this.plate = { w, top, h };
    parts.push(plate, g, head, name, ...row.flatMap((o) => o.parts ?? [o]));
    if (hint) parts.push(hint);
    if (unlock) parts.push(unlock);
    if (skip) parts.push(skip);
    box.add(parts);
    // (a chapter's first card waits for its banner)
    const wait = this.bannerBox ? BANNER_MS - 250 : old ? 120 : 0;
    s.tweens.add({ targets: box, alpha: 1, y: this.y, duration: 260, delay: wait, ease: 'Sine.easeOut' });
    this.demoFrom += wait;
  }

  // done: the name goes gold and a tick stamps down beside it
  tick(T) {
    this.ticked = true;
    const s = this.scene;
    if (!this.box) return;
    const skipped = T.skipped.has(T.lesson?.id);
    if (!skipped) this.name.setColor('#ffd98a');
    const mark = s.add.text(this.name.width / 2 + 22, this.name.y, skipped ? '–' : '✓', { fontFamily: FONT.ui, fontSize: '30px', fontStyle: '700', color: skipped ? UI.dim : UI.mark })
      .setOrigin(0.5).setStroke('#0a0705', 3).setScale(2).setAlpha(0);
    this.box.add(mark);
    s.tweens.add({ targets: mark, scale: 1, alpha: 1, duration: 180, ease: 'Back.easeOut' });
    if (!skipped) {
      const { w, top, h } = this.plate;
      const flash = s.add.rectangle(0, top + h / 2, w, h, 0xffd070, 0.35).setBlendMode(Phaser.BlendModes.ADD);
      this.box.addAt(flash, 1);
      s.tweens.add({ targets: flash, alpha: 0, duration: 420, onComplete: () => flash.destroy() });
      s.tweens.add({ targets: this.box, scale: { from: 1.06, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    }
  }

  // a key cap / pad button (view/uiKit.js). press(true) pushes it down and lights it.
  cap(label, pad = false, hold = false) {
    return Object.assign(keyCap(this.scene, label, { pad, size: 15 }), { hold });
  }

  destroy() { this.box?.destroy(); this.box = null; this.bannerBox?.destroy(); this.bannerBox = null; }
}
