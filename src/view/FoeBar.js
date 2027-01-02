// FoeBar.js — The health of the man you're hitting, on a slim iron bar just over his head
// (it used to sit in the bottom-left corner, a screen away from the fight).
//
// Only the last man MY hero hit: one bar on each player's screen, however big the crowd. It
// follows him smoothly, holds HOLD ms after the last blow, then fades. A named man (a
// section's champion) has his name over it, small. Whoever's on the big bar gets none.
//
// It's drawn on the HUD, over everyone, so no one in the crowd hides it; and it rises clear
// of any face it would cross (the men behind him stand higher up the screen).
//
// View only: it reads the fighters and their pictures, never changes them.

import { SETTINGS } from '../config/settings.js';
import { FONT } from './fonts.js';
import { measure } from './frameMeasure.js';
import { IRON, ironBar } from './ironBars.js';

export const FOE_BAR = {
  hold: 1500, fade: 350,  // ms: how long after the last blow, and how long it takes to go
  deadHold: 380,          // he's dead: long enough to see it run out
  gap: 7,                 // px over the top of his head
  easeX: 45, easeY: 90,   // ms: how closely it follows him
  step: 7, steps: 6,      // it rises this much at a time to clear a face, at most so often
};

const LOW = new Set(['knockdown', 'getup', 'dead']); // he's down, or on his way

// How much of the bar shows, `since` ms after the last blow.
export function foeBarAlpha(since, alive) {
  const hold = alive ? FOE_BAR.hold : FOE_BAR.deadHold;
  return since <= hold ? 1 : Math.max(0, 1 - (since - hold) / FOE_BAR.fade);
}

// How far up from `y` (its bottom edge) a bar w x h over x must go to cross none of the
// faces { x, y0, y1, r }. It keeps the lift it has while that's clear and not needlessly high.
export function clearLift(x, y, w, h, faces, now = 0) {
  const free = (lift) => !faces.some((f) => Math.abs(f.x - x) < w / 2 + f.r && y - lift > f.y0 && y - lift - h < f.y1);
  const S = FOE_BAR.step;
  for (let i = 0; i <= FOE_BAR.steps; i++) {
    const lift = i * S;
    if (free(lift)) return now > lift && now <= lift + S && free(now) ? now : lift; // (a step of slack: no flutter)
  }
  return 0; // (faces all the way up: over his own is best)
}

export class FoeBar {
  constructor(scene) {
    this.scene = scene;
    this.root = scene.add.container(0, 0).setDepth(-0.5).setVisible(false); // (under the hero bars and the story's box)
    this.name = scene.add.text(0, -3, '', { fontFamily: FONT.ui, fontSize: '12px', fontStyle: '600', color: '#ece4d7' }).setOrigin(0.5, 1).setStroke('#0a0504', 3);
    this.root.add(this.name);
    this.f = null;
    this.tops = new Map(); // a picture's figure top, in its own px
  }

  // he was just hit by my hero
  hit(f, now) {
    if (this.f !== f) {
      const was = this.f;
      this.f = f;
      this.at = null;
      this.lift = 0;
      this.shown = this.ratio(f, was ? 0 : 0.12);
      this.dress(f);
    }
    this.last = now;
    this.died = null;
  }

  ratio(f, plus = 0) { return Math.max(0, Math.min(1, f.health / f.stats.maxHealth + plus)); }

  dress(f) {
    const named = !!(f.stats.named || f.stats.boss);
    this.name.setText(named ? f.stats.name.toUpperCase() : '');
    const kind = named ? 'champion' : 'foe';
    if (this.kind === kind) return;
    this.kind = kind;
    for (const p of this.bar?.parts ?? []) p.destroy();
    if (IRON[kind]) {
      this.bar = ironBar(this.scene, kind);
      // (a dark edge all round, so it reads over fire and blood)
      this.bar.parts.unshift(this.scene.add.rectangle(3, -1, this.bar.w - 6, this.bar.h + 2, 0x000000, 0.65).setOrigin(0));
      for (const p of this.bar.parts) p.x -= Math.round(this.bar.w / IRON.ts / 2) * IRON.ts;
    } else { // (the paintings didn't load)
      const w = named ? 90 : 64, s = this.scene;
      const back = s.add.rectangle(-w / 2, 0, w, 7, 0x1a1210).setOrigin(0).setStrokeStyle(1, 0xb08a4a);
      const trail = s.add.rectangle(-w / 2 + 1, 1, w - 2, 5, 0xffe8d0, 0.6).setOrigin(0);
      const fill = s.add.rectangle(-w / 2 + 1, 1, w - 2, 5, 0xc0282d).setOrigin(0);
      this.bar = { w, h: 7, parts: [back, trail, fill], set: (r, shown) => { fill.scaleX = r; trail.scaleX = shown; } };
    }
    this.root.add(this.bar.parts);
  }

  // Where a man's head is in the world: { x, top, tall }. His standing height, not the pose's
  // (a raised axe would bounce the bar); lying down, much lower.
  head(arena, f) {
    const v = arena.views?.get(f.id), img = v?.sprite ?? v?.img;
    let tall = 0;
    if (img?.active && v.sheet?.ay) tall = this.top(arena, v.sheet) * Math.abs(img.scaleY);
    if (!tall) tall = (f.stats.body?.h ?? 105) * (f.stats.size ?? 1) * 1.12;
    // (knocked down: the top of him as he's drawn now, all the way to the floor)
    let up = tall;
    if (LOW.has(f.state)) up = Math.min(tall, this.topNow(arena, img) || tall * 0.5);
    return { x: img?.active && img.visible ? img.x : f.x, top: f.z - (f.h ?? 0) - up, tall };
  }

  // the top of the pose he's in, over his feet, world px (0: no telling)
  topNow(arena, img) {
    if (!img?.active || !img.frame || !img.texture) return 0;
    try { const m = measure(arena, img.texture.key, img.frame.name); return m.rows ? Math.max(12, (img.originY * m.h - m.top) * Math.abs(img.scaleY)) : 0; } catch { return 0; }
  }

  top(arena, sheet) {
    const key = `${sheet.key}-walk`;
    if (!this.tops.has(key)) {
      let up = 0;
      try { const m = measure(arena, key, 'f0'); if (m.rows) up = Math.max(0, sheet.ay - m.top); } catch { /* (no such picture: his body's height will do) */ }
      this.tops.set(key, up);
    }
    return this.tops.get(key);
  }

  // onBig: is this man on the boss bar. covered(rect): is the story's box over it.
  update(arena, now, ms, { onBig, covered, quiet }) {
    const f = this.f;
    if (!f) return;
    if (!f.alive && this.died == null) this.died = now;
    const a = quiet || f.cinematic || onBig(f) ? 0 : foeBarAlpha(now - (this.died ?? this.last), this.died == null);
    if (a <= 0) {
      this.root.setVisible(false);
      this.at = null;
      if (now - this.last > FOE_BAR.hold + FOE_BAR.fade) this.f = null;
      return;
    }
    // his head, eased after in the world, then put on the screen by the camera as it stands
    const h = this.died == null || !this.at ? this.head(arena, f) : null; // (dead: it stays where he fell)
    const e = (t) => 1 - Math.exp(-ms / t);
    if (!this.at) this.at = { x: h.x, y: h.top - FOE_BAR.gap };
    else if (h) { this.at.x += (h.x - this.at.x) * e(FOE_BAR.easeX); this.at.y += (h.top - FOE_BAR.gap - this.at.y) * e(FOE_BAR.easeY); }
    const high = this.bar.h + (this.name.text ? 13 : 0);
    const faces = [];
    for (const q of [...arena.world.fighters]) {
      if (q === f || !(q.alive || q.team === 'player') || Math.abs(q.x - this.at.x) > 110) continue;
      const k = this.head(arena, q);
      faces.push({ x: k.x, y0: k.top - 1, y1: k.top + k.tall * 0.2, r: k.tall * 0.09 });
    }
    this.want = clearLift(this.at.x, this.at.y, this.bar.w, high, faces, this.want);
    this.lift += (this.want - this.lift) * e(110);

    const cam = arena.cameras.main, z = cam.zoom, k = SETTINGS.renderScale ?? 1;
    const sx = (this.at.x - cam.scrollX - cam.width / 2) * z / k + SETTINGS.width / 2;
    const sy = (this.at.y - this.lift - cam.scrollY - cam.height / 2) * z / k + SETTINGS.height / 2;
    const px = (v) => Math.round(v * k) / k; // (on whole screen pixels: the paint stays sharp)
    const x = px(Math.max(this.bar.w / 2 + 4, Math.min(SETTINGS.width - this.bar.w / 2 - 4, sx))), y = px(Math.max(high, sy) - this.bar.h);
    const under = covered({ x: x - this.bar.w / 2, y, width: this.bar.w, height: this.bar.h });
    this.root.setPosition(x, y).setVisible(sx > -30 && sx < SETTINGS.width + 30).setAlpha(under ? a * 0.18 : a);

    const r = this.ratio(f);
    this.shown = r > this.shown ? r : this.shown + (r - this.shown) * e(200);
    this.bar.set(r, this.shown);
  }
}
