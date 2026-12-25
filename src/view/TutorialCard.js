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
import { FONT, epicFill } from './fonts.js';
import { CHAPTERS } from '../data/tutorial.js';

const GOLD = 0xb08a4a;
const NAME_FILL = ['#fff2c8', '#e0b060', '#7a4a10'];
const DONE_FILL = ['#fff6c0', '#ffd24a', '#8a5a08'];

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
    const kicker = s.add.text(0, -40, first && hero ? `${hero.toUpperCase()}'S TRAINING` : `CHAPTER ${n}`, { fontFamily: FONT.ui, fontSize: '13px', color: '#d8b878' })
      .setOrigin(0.5).setStroke('#140a02', 3);
    kicker.setLetterSpacing?.(5);
    const name = s.add.text(0, -6, C.name, { fontFamily: FONT.display, fontSize: '50px' }).setOrigin(0.5).setStroke('#0a0000', 7);
    name.setLetterSpacing?.(4);
    epicFill(name, chapter === 'ADVANCED' ? ['#ffd8a0', '#ff7a1a', '#7a1a04'] : NAME_FILL);
    const rule = s.add.rectangle(0, 26, Math.max(260, name.width + 40), 2, 0xc0161c, 0.95);
    const sub = s.add.text(0, 44, C.sub, { fontFamily: FONT.body, fontSize: '17px', color: '#e0d2b4', fontStyle: '600' })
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
    const head = s.add.text(0, 0, headText, { fontFamily: FONT.ui, fontSize: '12px', color: '#d8b878' })
      .setOrigin(0.5).setStroke('#140a02', 3);
    head.setLetterSpacing?.(3);
    const name = s.add.text(0, 0, T.finished ? 'WELL DONE' : L.name, { fontFamily: FONT.display, fontSize: '28px' })
      .setOrigin(0.5).setStroke('#1a0600', 5);
    name.setLetterSpacing?.(2);
    epicFill(name, NAME_FILL);
    this.name = name;

    // the buttons: [J] [J] [J] / HOLD [J] / [SPACE] › [J]
    const row = [];
    const word = (t, size = 15, color = '#e8dcc4') => s.add.text(0, 0, t, { fontFamily: FONT.ui, fontSize: `${size}px`, color }).setOrigin(0, 0.5).setStroke('#000000', 3);
    if (T.finished) {
      row.push(word('Every move is yours  ·  Esc leaves the yard', 15, '#e0d2b4'));
    } else {
      for (const k of L.keys) {
        if (k === '+') row.push(word('+', 18));
        else if (k === '>') row.push(word('›', 22, '#e0a530'));
        else if (k.startsWith('hold:')) { row.push(word('HOLD', 14, '#e0a530')); row.push(this.cap(capLabel(k.slice(5), pad), pad, true)); }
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
    const hint = !T.finished && L.hint ? s.add.text(0, 0, L.hint, { fontFamily: FONT.body, fontSize: '16px', color: '#d8c8a6', fontStyle: '600' })
      .setOrigin(0.5).setStroke('#000000', 3) : null;
    const skip = !T.finished ? s.add.text(0, 0, `skip ${capLabel('padLeft', pad)}  ·  hold: chapter`, { fontFamily: FONT.ui, fontSize: '10px', color: '#8a7a5e' })
      .setOrigin(1, 0.5).setStroke('#000000', 2) : null;
    // ADVANCED: where the move is earned in the game (a red-gold tag)
    const unlock = !T.finished && L.unlock ? s.add.text(0, 0, `◆ ${L.unlock.toUpperCase()}`, { fontFamily: FONT.ui, fontSize: '11px', color: '#ff9a40' })
      .setOrigin(0.5).setStroke('#140200', 3) : null;
    unlock?.setLetterSpacing?.(2);

    // layout, top to bottom
    const w = Math.max(300, name.width + 60, rowW + 44, (hint?.width ?? 0) + 40, (unlock?.width ?? 0) + 40, head.width + (skip?.width ?? 0) + 40);
    let y = 0;
    head.setX(skip ? -w / 2 + 12 + head.width / 2 : 0);
    head.setY(y); y += 26;
    name.setY(y); y += 30;
    let x = -rowW / 2;
    for (const o of row) { o.setPosition(o.capW ? x + o.capW / 2 : x, y); x += (o.capW ?? o.width) + gap; }
    y += 24;
    if (hint) { hint.setY(y); y += 20; }
    if (unlock) { unlock.setY(y + 2); y += 18; }
    const pipY = y + 4; y += 12;
    const top = -14, h = y - top + 6;
    skip?.setPosition(w / 2 - 8, head.y);

    const g = s.add.graphics();
    g.fillStyle(0x0b0705, 0.86).fillRect(-w / 2, top, w, h);
    g.fillStyle(0x3a1004, 0.3).fillRect(-w / 2, top, w, 24);
    g.lineStyle(2, GOLD, 1).strokeRect(-w / 2, top, w, h);
    g.lineStyle(1, 0x5a3a18, 1).strokeRect(-w / 2 + 4, top + 4, w - 8, h - 8);
    for (const [px, py] of [[-w / 2, top], [w / 2, top], [-w / 2, top + h], [w / 2, top + h]]) {
      g.fillStyle(GOLD, 1).fillPoints([{ x: px, y: py - 5 }, { x: px + 5, y: py }, { x: px, y: py + 5 }, { x: px - 5, y: py }], true);
    }
    if (unlock) g.fillStyle(0x5a1004, 0.45).fillRect(-w / 2 + 6, unlock.y - 8, w - 12, 16);
    // the pips: one a lesson (done gold, skipped dim, this one bright), a gap between chapters
    const n = T.total;
    const breaks = T.lessons.map((l, i) => (i > 0 && l.chapter !== T.lessons[i - 1].chapter ? 1 : 0));
    const slots = n - 1 + breaks.reduce((a, b) => a + b, 0) * 0.8;
    const step = Math.min(14, (w - 40) / Math.max(1, slots));
    let at = -slots * step / 2;
    for (let i = 0; i < n; i++) {
      if (breaks[i]) at += step * 0.8;
      const px = at; at += step;
      const lesson = T.lessons[i];
      const past = T.finished || i < T.index;
      const color = past ? (T.skipped.has(lesson.id) ? 0x5a4a34 : 0xe0a530) : i === T.index ? 0xfff2c8 : 0x3a2a1a;
      g.fillStyle(color, 1).fillCircle(px, pipY, i === T.index && !T.finished ? 3.5 : 2.6);
    }
    this.plate = { w, top, h };
    parts.push(g, head, name, ...row.flatMap((o) => o.parts ?? [o]));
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
    if (!skipped) epicFill(this.name, DONE_FILL);
    const mark = s.add.text(this.name.width / 2 + 22, this.name.y, skipped ? '–' : '✓', { fontFamily: FONT.ui, fontSize: '30px', color: skipped ? '#8a7a5e' : '#ffd24a' })
      .setOrigin(0.5).setStroke('#1a0600', 5).setScale(2).setAlpha(0);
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

  // a key cap / pad button (the same plate as the NEW ABILITY plaque's). press(true) pushes
  // it down and lights it, for the buttons' demo.
  cap(label, pad = false, hold = false) {
    const s = this.scene;
    const t = s.add.text(0, 0, label, { fontFamily: FONT.ui, fontSize: '16px', color: '#fff2c8' }).setOrigin(0.5).setStroke('#000000', 2);
    const capW = Math.max(30, t.width + 16), capH = 26, r = pad ? 12 : 5;
    const plate = s.add.graphics();
    let at = [0, 0], down = false;
    const draw = () => {
      const [x, y0] = at;
      const y = y0 + (down ? 2 : 0);
      plate.clear();
      if (!down) plate.fillStyle(0x000000, 0.6).fillRoundedRect(x - capW / 2 + 2, y - capH / 2 + 3, capW, capH, r);
      plate.fillStyle(down ? 0x6a3a10 : 0x2a1a0e, 1).fillRoundedRect(x - capW / 2, y - capH / 2, capW, capH, r);
      plate.fillStyle(down ? 0xb06a18 : 0x4a3018, 1).fillRoundedRect(x - capW / 2 + 2, y - capH / 2 + 2, capW - 4, capH / 2 - 2, r - 1);
      plate.lineStyle(2, down ? 0xffe08a : 0xe0a530, 1).strokeRoundedRect(x - capW / 2, y - capH / 2, capW, capH, r);
      t.setPosition(x, y).setColor(down ? '#ffffff' : '#fff2c8');
    };
    return {
      capW, hold, parts: [plate, t],
      setPosition(x, y) { at = [x, y]; draw(); return this; },
      press(on) { if (on !== down) { down = on; draw(); } },
    };
  }

  destroy() { this.box?.destroy(); this.box = null; this.bannerBox?.destroy(); this.bannerBox = null; }
}
