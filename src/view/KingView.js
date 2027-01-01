// KingView.js — King Hakon, the Oath King, in the market square (stage/KingHakon.js).
// View only: nothing here changes the game.
//
// He is not drawn like the villagers (Nick, 2026-11-04: "the king can't be treated with the
// same treatment as the other npcs"): his own high-end painted sheets (ChatGPT, prompts in
// docs/king-hakon/), a little bigger than his son, a slow gold glow behind him, Oathkeeper's
// fire on every cut (a burning arc where the blade went), embers over his roar.
// His size: only a little bigger than his son (Nick, 2026-11-05: "way too big"): Rurik stands
// ~112 px, the king crown to boots ~124 (his sheets are 310 crown to boots, drawn at SIZE).
import { DEPTH, depthScale } from './depths.js';
import { SPRITES } from './levelArt.js';

// each pose: [sheet, cell] (data/levelArt.js SPRITE_SHEETS king-*)
export const KING_POSES = {
  stand: ['king-stand', 0], breathe: ['king-stand', 1], point: ['king-stand', 2], look: ['king-stand', 3],
  run0: ['king-run', 0], run1: ['king-run', 1], run2: ['king-run', 2], run3: ['king-run', 3],
  chopUp: ['king-strike-a', 0], chop: ['king-strike-a', 1], sweepUp: ['king-strike-a', 2], sweep: ['king-strike-a', 3],
  thrust: ['king-strike-b', 0], kick: ['king-strike-b', 1], spin: ['king-strike-b', 2], roar: ['king-strike-b', 3],
};
// a sheet not painted yet: the nearest pose of one that is
const STAND_IN = {
  run0: 'breathe', run1: 'stand', run2: 'breathe', run3: 'stand',
  chopUp: 'stand', chop: 'point', sweepUp: 'look', sweep: 'point', thrust: 'point', kick: 'breathe', spin: 'look', roar: 'stand',
};
// (painted turned back over his shoulder, to the left: only flipped when he faces right)
const LOOKS_BACK = new Set(['look']);
const rand = (a, b) => a + Math.random() * (b - a);
const SIZE = 0.4; // (was 0.5: a head over Rurik)
const R = SIZE / 0.5; // everything drawn about him (glow, arcs, embers) shrinks with him

// the arc each cut burns through the air: [from, to] angles (deg, 0 = ahead, -90 = up),
// its radius and height above his feet
const ARCS = {
  chop: [[-120, 40], 92 * R, 70 * R], sweep: [[-150, 30], 96 * R, 62 * R], spin: [[-170, 50], 88 * R, 60 * R],
  thrust: [[-8, 8], 120 * R, 66 * R], kick: [[-20, 20], 50 * R, 30 * R],
};

// the painted fire (assets/fx/hakon-arc.png, tools/cut-hit-fx.py): where the middle of its sweep
// lies on the picture, how far out it reaches (px), and the angle its bright end stops at
const FIRE = { ox: 380 / 768, oy: 282 / 360, r: 375, end: 11 };

export class KingView {
  constructor(scene) {
    this.scene = scene;
    this.shadow = scene.add.ellipse(0, 0, 70 * R, 14, 0x000000, 0.38).setVisible(false);
    this.glow = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.img = scene.add.image(0, 0, '__WHITE').setOrigin(0.5, 1).setVisible(false);
    this.fx = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.popups - 2);
    this.arcs = []; // {x, z, dir, A, t, img?}
    this.embers = [];
    const ev = scene.world.events;
    const on = (k, fn) => { ev.on(k, fn); scene.events.once('shutdown', () => ev.off?.(k, fn)); };
    on('kingStrike', ({ king, move }) => this.arc(king, move));
    on('kingRoar', ({ king }) => this.roar(king));
    scene.events.once('shutdown', () => { for (const o of [this.shadow, this.glow, this.img, this.fx]) o.destroy(); this.arcs = []; });
  }

  frame(pose) {
    let p = pose;
    let [sheet, cell] = KING_POSES[p] ?? KING_POSES.stand;
    if (!SPRITES[sheet]) { p = STAND_IN[p] ?? 'stand'; [sheet, cell] = KING_POSES[p]; }
    const S = SPRITES[sheet];
    return S ? { S, cell, pose: p } : null;
  }

  arc(king, move) {
    const A = ARCS[move];
    if (A) this.arcs.push({ x: king.x, z: king.z, dir: king.facing, A, t: 0, img: this.fire(A) });
    for (let i = 0; i < 16; i++) this.ember(king.x + king.facing * rand(30, 110) * R, king.z - rand(40, 105) * R, king.facing * rand(0.6, 4.2), -rand(0.8, 3.6), rand(26, 54));
  }

  // one painted spark off his sword (assets/fx/blade-ember.png)
  ember(x, y, vx, vy, life, t = 0) {
    const img = this.scene.textures.exists('blade-ember')
      ? this.scene.add.image(x, y, 'blade-ember').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.popups - 2).setVisible(false) : null;
    this.embers.push({ img, x, y, vx, vy, t, life, size: rand(4, 9) });
  }

  // the painted fire of one blow: the sweep for a swing, the sword's gold streak for a straight
  // one (thrust, kick). Null without the art: draw() burns three lines instead.
  fire([[from, to]]) {
    const straight = to - from < 60, key = straight ? 'smear-gold' : 'fx-hakon-arc';
    if (!this.scene.textures.exists(key)) return null;
    const img = this.scene.add.image(0, 0, key).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.popups - 2).setVisible(false);
    if (!straight) img.setOrigin(FIRE.ox, FIRE.oy);
    return img;
  }

  drawFire(a) {
    const [[from, to], r, hy] = a.A, img = a.img, u = a.t / 16;
    const cx = a.x + a.dir * 16 * R, cy = a.z - hy;
    const fade = u < 0.4 ? 1 : 1 - (u - 0.4) / 0.6;
    img.setVisible(true).setAlpha(fade).setFlipX(a.dir < 0);
    if (to - from < 60) { // shot out ahead of him, its bright head at full reach
      const s = r * 1.05 / img.width, out = Math.min(1, a.t / 4);
      img.setOrigin(a.dir > 0 ? 1 : 0, 0.5).setPosition(cx + a.dir * r * (0.55 + 0.45 * out), cy).setScale(s, s * (0.4 + 0.6 * fade));
      return;
    }
    // it sweeps the last of the way round with the blade, then burns out where it stopped
    const late = (1 - Math.min(1, a.t / 5)) ** 2 * 55;
    img.setPosition(cx, cy).setScale(r / FIRE.r).setRotation(a.dir * Phaser.Math.DegToRad(to - FIRE.end - late));
  }

  roar(king) {
    for (let i = 0; i < 40; i++) this.ember(king.x + rand(-32, 32) * R, king.z - rand(108, 152) * R, rand(-1.5, 1.5), -rand(1, 3.2), rand(50, 88), -rand(0, 20));
  }

  draw(king) {
    const show = !!king && king.phase !== 'gone';
    this.img.setVisible(false); this.shadow.setVisible(show); this.glow.setVisible(show);
    const g = this.fx.clear();
    this.glow.clear();
    if (show) {
      const k = depthScale(king.z), t = this.scene.time.now;
      const F = this.frame(king.pose);
      if (F) {
        const flip = LOOKS_BACK.has(F.pose) ? king.facing > 0 : king.facing < 0;
        const breath = /^run/.test(F.pose) ? 0 : Math.sin(t * 0.003);
        const bob = /^run/.test(F.pose) || (/^run/.test(king.pose) && F.pose !== king.pose) ? Math.abs(Math.sin(king.stride / 34 * Math.PI)) * 4 : 0;
        this.img.setTexture(F.S.key, `f${Math.min(F.cell, F.S.count - 1)}`)
          .setPosition(king.x, king.z - king.h - bob).setScale(k * SIZE * (1 - 0.006 * breath), k * SIZE * (1 + 0.012 * breath))
          .setFlipX(flip).setDepth(king.z + 0.05).setAlpha(king.alpha).setVisible(true);
      }
      // the gold about him: a slow pulse, brighter while he fights
      const hot = king.cinema ? 1 : 0.6, p = 0.5 + 0.5 * Math.sin(t * 0.004);
      this.glow.setDepth(king.z - 0.2).setAlpha(king.alpha);
      // (soft: rings of falling brightness, no hard edge)
      for (let i = 0; i < 6; i++) {
        const r = 1 - i / 6;
        this.glow.fillStyle(i < 3 ? 0xffb040 : 0xffe0a0, (0.012 + 0.012 * p) * hot).fillEllipse(king.x, king.z - 76 * R * k, 170 * R * k * r, 200 * R * k * r);
      }
      this.shadow.setPosition(king.x, king.z).setDepth(DEPTH.shadows).setAlpha(king.alpha);
    }
    // Oathkeeper's fire where the blade went: a burning arc, white-hot to gold, fading
    this.arcs = this.arcs.filter((a) => { if (++a.t < 16) return true; a.img?.destroy(); return false; });
    for (const a of this.arcs) {
      if (a.img) { this.drawFire(a); continue; }
      const [[from, to], r, hy] = a.A, f = 1 - a.t / 16;
      const cx = a.x + a.dir * 16 * R, cy = a.z - hy;
      for (const [w, col, al] of [[16, 0xff7a1a, 0.35], [9, 0xffc040, 0.6], [4, 0xfff4d0, 0.9]]) {
        g.lineStyle(w * f, col, al * f).beginPath();
        for (let i = 0; i <= 14; i++) {
          const ang = Phaser.Math.DegToRad(from + (to - from) * i / 14);
          const x = cx + a.dir * Math.cos(ang) * r, y = cy + Math.sin(ang) * r * 0.75;
          if (i) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.strokePath();
      }
    }
    this.embers = this.embers.filter((e) => { if (++e.t < e.life) return true; e.img?.destroy(); return false; });
    for (const e of this.embers) {
      if (e.t < 0) continue;
      e.x += e.vx; e.y += e.vy; e.vy *= 0.985; e.vx *= 0.97;
      const f = 1 - e.t / e.life, size = e.size * (0.35 + 0.65 * f);
      e.img?.setVisible(true).setPosition(e.x, e.y).setDisplaySize(size, size).setAlpha(Math.min(1, f * 1.6));
    }
  }
}
