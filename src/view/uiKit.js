// uiKit.js — The pause menu's look, for every other screen (Nick, 2027-01-02: "UI that needs
// updating like the pause menu was"): its painted iron frame, its flat dark buttons with the
// gold edge and diamond, its colours, and button prompts as key caps instead of "[ ESC / B ]".
// Type: view/fonts.js. Used by TitleScene, ShopScene, SkillScene, TutorialCard, AbilityNotice...

import { FONT } from './fonts.js';

export const UI = {
  title: '#f1dfb8', cream: '#ece4d7', value: '#e6d8bd', gold: '#c9a86b', dim: '#baaa8b', warn: '#d8735a', good: '#a9c98a',
  btn: { fill: 0x191410, edge: 0x584631, text: '#e6d8bd' },
  on: { fill: 0x4c3020, edge: 0xcba86a, text: '#ffe7b7' },
  mark: '#e2b969', rule: 0x584631, ruleGold: 0x8a6a3a,
};

const SHADOW = { offsetX: 0, offsetY: 1, color: '#000000', blur: 3, fill: true };

// plain text with the pause menu's soft shadow (no heavy outline)
export function uiText(scene, x, y, value, size, color = UI.cream, more = {}) {
  return scene.add.text(x, y, value, { fontFamily: FONT.ui, fontSize: `${size}px`, color, shadow: SHADOW, ...more });
}
export function uiTitle(scene, x, y, value, size, color = UI.title, more = {}) {
  return uiText(scene, x, y, value, size, color, { fontFamily: FONT.display, ...more });
}

// set smaller until it fits (never under `least`)
export function fitWidth(text, max, least = 9) {
  let px = parseFloat(text.style.fontSize);
  while (text.width > max && px > least) text.setFontSize(--px);
  return text;
}

// The pause menu's painted frame. Its clear inside, as shares of its size: FRAME_IN.
export const FRAME_IN = { l: 0.082, r: 0.082, t: 0.2, b: 0.145 };
export function paintedFrame(scene, cx, cy, w, h) {
  if (scene.textures.exists('pause-frame')) return scene.add.image(cx, cy, 'pause-frame').setDisplaySize(w, h);
  return scene.add.rectangle(cx, cy, w * 0.94, h * 0.84, 0x14100c, 0.96).setStrokeStyle(3, 0x8a6a3a);
}

// The carved panel of the skill tree, nine-sliced, for anything small that needs a plate.
export function carvedPanel(scene, x, y, w, h) {
  if (scene.textures.exists('st-desk')) return scene.add.nineslice(x, y, 'st-desk', null, w * 2, h * 2, 100, 100, 56, 56).setScale(0.5).setOrigin(0, 0);
  return scene.add.rectangle(x, y, w, h, 0x14100c, 0.94).setStrokeStyle(2, 0x8a6a3a).setOrigin(0, 0);
}

// One menu button, in a container: { c, bg, label, sub, mark, set(on) }.
export function menuButton(scene, x, y, text, w, { h = 44, size = 20, sub = null } = {}) {
  const c = scene.add.container(x, y).setSize(w, h);
  const bg = scene.add.rectangle(0, 0, w, h, UI.btn.fill, 0.9).setStrokeStyle(1, UI.btn.edge);
  const label = uiTitle(scene, 0, sub ? -h * 0.15 : 0, text, size, UI.btn.text).setOrigin(0.5);
  const mark = uiText(scene, -w / 2 + 12, 0, '◆', 11, UI.mark).setOrigin(0.5);
  c.add([bg, label, mark]);
  const room = w - 48;
  const b = {
    c, bg, label, mark, w,
    setText(t) { label.setText(t).setFontSize(size); fitWidth(label, room, 11); return b; },
    set(on) {
      const L = on ? UI.on : UI.btn;
      bg.setFillStyle(L.fill, on ? 0.96 : 0.9).setStrokeStyle(on ? 2 : 1, L.edge);
      label.setColor(L.text);
      mark.setVisible(on);
      return b;
    },
  };
  fitWidth(label, room, 11);
  if (sub) { b.sub = fitWidth(uiText(scene, 0, h * 0.25, sub, 12, UI.dim).setOrigin(0.5), room + 20, 9); c.add(b.sub); }
  return b.set(false);
}

// A key cap / pad button, drawn flat in the menu's colours. { parts, capW, setPosition, press }
export function keyCap(scene, label, { pad = false, size = 14 } = {}) {
  const t = scene.add.text(0, 0, label, { fontFamily: FONT.ui, fontSize: `${size}px`, fontStyle: '700', color: UI.on.text }).setOrigin(0.5);
  const capH = Math.round(size * 1.6), capW = Math.max(capH, Math.ceil(t.width + size));
  const r = pad ? capH / 2 : 3;
  const plate = scene.add.graphics();
  let at = [0, 0], down = false;
  const draw = () => {
    const [x, y] = at, l = x - capW / 2, top = y - capH / 2 + (down ? 1 : 0);
    plate.clear();
    if (!down) plate.fillStyle(0x000000, 0.7).fillRoundedRect(l, top + 2, capW, capH, r);
    plate.fillStyle(down ? 0x8a5a24 : 0x2a2019, 1).fillRoundedRect(l, top, capW, capH, r);
    plate.lineStyle(1.25, down ? 0xffe7b7 : 0xcba86a, 1).strokeRoundedRect(l, top, capW, capH, r);
    t.setPosition(x, y + (down ? 1 : 0)).setColor(down ? '#ffffff' : UI.on.text);
  };
  draw();
  return {
    capW, capH, parts: [plate, t],
    setPosition(x, y) { at = [x, y]; draw(); return this; },
    press(on) { if (on !== down) { down = on; draw(); } },
  };
}

// A row of prompts, [key, what it does, click?] each: one container, its x the left end, or the
// right end with { right: true }.
export function promptRow(scene, x, y, items, { right = false, size = 13, pad = false } = {}) {
  const c = scene.add.container(x, y);
  let at = 0;
  for (const [key, does, click] of items) {
    const from = at;
    const cap = keyCap(scene, key, { pad, size });
    cap.setPosition(at + cap.capW / 2, 0);
    at += cap.capW + 6;
    const t = uiText(scene, at, 0, does, size + 1, UI.value).setOrigin(0, 0.5);
    at += t.width;
    c.add([...cap.parts, t]);
    if (click) {
      const z = scene.add.zone((from + at) / 2, 0, at - from + 12, cap.capH + 10).setInteractive({ useHandCursor: true });
      z.on('pointerdown', click);
      c.add(z);
    }
    at += 20;
  }
  c.rowW = Math.max(0, at - 20);
  if (right) c.x = x - c.rowW;
  return c;
}
