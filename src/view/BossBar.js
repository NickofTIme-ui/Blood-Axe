// BossBar.js — A boss's health, top centre: the hero bars' own iron (view/ironBars.js) at a
// boss's size, the sword crest off the pause frame at its head, his name once, underneath.
//
//   phases      a gold star on the lower rail at each (section.boss.phases), dark once passed
//   the pale chunk behind the fill is what he just lost
//   warded      the fill goes cold and violet (his guard up, or the Keep feeding him)
//   composure   King Vaurath's duel: gold stars under his name, one goes dark at each parry,
//               all of them while he staggers open
//   twins       both up: the second has a slimmer bar of his own underneath. When one falls
//               the HUD shows the bar again with the brother left standing.
//
// View only: it reads the fighters, never changes them.

import { SETTINGS } from '../config/settings.js';
import { epicFill } from './fonts.js';
import { METAL, CARVED } from './CalloutBanner.js';
import { IRON, ironBar } from './ironBars.js';

const TOP = 13; // the frame's top edge (the crest stands a little above it)

export class BossBar {
  // def: section.boss (phases, duel). twin: the other of a pair, both alive.
  constructor(scene, boss, def, twin = null) {
    this.scene = scene;
    this.boss = boss;
    const cx = SETTINGS.width / 2;
    this.root = scene.add.container(cx, 0).setAlpha(0);
    this.rows = [];
    this.notches = [];
    this.pips = [];
    let y = TOP;
    if (IRON.boss) {
      const row = this.row(boss, 'boss', y);
      const b = row.bar;
      for (const ph of def?.phases ?? []) this.notch(row, ph.at, y);
      if (IRON.crest) this.add(scene.add.image(0, y - 9, IRON.crest).setOrigin(0.5, 0).setScale(IRON.ts));
      y += b.h + 9;
      this.name(boss, y, 16);
    } else {
      this.plain(boss, y + 14);
      y += 48;
      this.name(boss, y, 16);
    }
    y += 12;
    if (twin && IRON.twin) {
      this.row(twin, 'twin', y + 2);
      y += 2 + IRON.twin.h + 9;
      this.name(twin, y, 13);
      y += 10;
    }
    if (def?.duel) {
      const n = def.duel.composure ?? 3;
      y += 9;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 24;
        this.pips.push(this.add(IRON.star ? scene.add.image(x, y, IRON.star).setScale(IRON.ts) : scene.add.rectangle(x, y, 16, 8, 0xffe0a0)));
      }
      y += 9;
    }
    this.bottom = y; // (call-outs go under this: scenes/HUDScene.js)
    this.root.y = -6;
    scene.tweens.add({ targets: this.root, alpha: 1, y: 0, duration: 420, ease: 'Sine.easeOut' });
  }

  add(o) { this.root.add(o); return o; }

  row(f, name, y) {
    const bar = ironBar(this.scene, name);
    // (the frame's edge on a whole screen pixel, so the paint stays sharp)
    const k = 1 / IRON.ts, left = Math.round(-bar.w / 2 * k) / k;
    for (const p of bar.parts) { p.x = Math.round((p.x + left) * k) / k; p.y = Math.round((p.y + y) * k) / k; this.add(p); }
    const row = { f, bar, shown: Math.max(0, Math.min(1, f.health / f.stats.maxHealth)), left };
    this.rows.push(row);
    return row;
  }

  // a phase begins here: a fine line across the channel and a gold star on the rail under it
  notch(row, at, y) {
    const b = row.bar, x = row.left + b.chX + b.chW * at, s = this.scene;
    const line = this.add(s.add.rectangle(x, y + b.chY + b.chH / 2, 1.5, b.chH, 0xffe0a0, 0.85));
    const star = IRON.notch && this.add(s.add.image(x, y + b.chY + b.chH + 3, IRON.notch).setScale(IRON.ts));
    this.notches.push({ row, at, line, star });
  }

  // (the paintings didn't load: a plain bar)
  plain(f, y) {
    const s = this.scene, w = 380;
    this.add(s.add.rectangle(0, y, w + 8, 18, 0x000000, 0.75).setStrokeStyle(2, 0x8a6430));
    const trail = this.add(s.add.rectangle(-w / 2, y, w, 10, 0xfff0d0, 0.7).setOrigin(0, 0.5));
    const fill = this.add(s.add.rectangle(-w / 2, y, w, 10, 0xc0161c).setOrigin(0, 0.5));
    this.rows.push({ f, shown: 1, bar: { set: (r, shown) => { fill.scaleX = r; trail.scaleX = shown; }, paint: (look) => { fill.fillColor = look === 'cold' ? 0x8a6ab0 : 0xc0161c; } } });
  }

  name(f, y, size) {
    const t = this.add(this.scene.add.text(0, y, f.stats.name.toUpperCase(), { fontFamily: CARVED, fontSize: `${size}px`, fontStyle: '700' }).setOrigin(0.5).setStroke('#140806', 4));
    t.setLetterSpacing?.(1.5);
    for (let px = size; t.width > 380 && px > 10;) t.setFontSize(--px);
    epicFill(t, METAL.gold); // (blood red was lost against the Keep)
    return t;
  }

  // Is this man on it? (He gets no small bar over his head as well: view/FoeBar.js.)
  has(f) { return this.rows.some((r) => r.f === f && f.alive); }

  setVisible(v) { this.root.setVisible(v); }

  // false once he's dead and the bar has run out
  update() {
    for (const row of this.rows) {
      const r = Math.max(0, Math.min(1, row.f.health / row.f.stats.maxHealth));
      row.shown = r > row.shown ? r : row.shown + (r - row.shown) * 0.05;
      row.bar.set(r, row.shown);
      row.bar.paint((row.f.ward ?? 1) < 1 ? 'cold' : 'blood');
      row.r = r;
    }
    for (const n of this.notches) {
      const ahead = n.row.r > n.at;
      n.line.setAlpha(ahead ? 0.85 : 0.3);
      if (n.star) ahead ? n.star.clearTint() : n.star.setTint(0x6a5a50);
    }
    const b = this.boss, duel = b.phase === 0;
    this.pips.forEach((pip, i) => {
      const lit = !((b.openFor ?? 0) > 0) && i < this.pips.length - (b.composure ?? 0); // (b.composure counts the cracks)
      pip.setVisible(duel);
      if (pip.setTint) lit ? pip.clearTint() : pip.setTint(0x40363c);
      else pip.fillColor = lit ? 0xffe0a0 : 0x3a2a40;
    });
    return this.rows.some((row) => row.f.alive || row.shown > 0.01);
  }

  destroy() { this.scene.tweens.killTweensOf(this.root); this.root.destroy(); }
}
