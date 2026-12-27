// VictoryBoard.js — The level-complete screen (scenes/HUDScene.js showVictory).
//
// Nick, 2026-12-27: the old tally "feels much lower quality than the rest of the game ...
// too much info for the saved section ... badly displayed". It was loose centred text over
// the live level, every saved villager named in a wrapping list, the next level named twice
// and the grade in a flat see-through red disc. Now it is one painted board, the same
// ChatGPT frame as the pause menu (assets/ui/pause-frame.png), laid out like the select
// screen's plaque:
//
//   the level's title, set in Cinzel gold, under the sword crest
//   ─────────────◆─────────────
//   a grid of big numbers with small gold labels       │  the grade stamp
//     (TIME · KILLS · EXECUTIONS / SECRETS · SAVED      │  (view/RankStamp.js)
//      as a count · DEATHS only if you died)            │
//   one line of buttons along the foot of the board: what ENTER does, what VIEW does.
//
// Nothing else: no name lists, no "NEXT" line (the button says where it goes).

import { SETTINGS } from '../config/settings.js';
import { FONT, epicFill } from './fonts.js';
import { says } from '../core/device.js';
import { RankStamp } from './RankStamp.js';
import { levelRank } from '../progression/LevelRank.js';

export const BOARD = {
  w: 690, h: 470,          // the frame on screen (the pause menu's, a touch wider)
  inset: { l: 50, r: 50, t: 82, b: 62 }, // its painted border, on screen
  titleSize: 36, titleMax: 520,
  split: 0.66,              // share of the inside for the numbers; the rest is the stamp's
  stampScale: 0.78,
  gold: '#c9a86b', cream: '#f1e6cf', red: '#d8574a',
};

const fmtTime = (frames) => {
  const secs = Math.round(frames / 60);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
};

// The cells the grid shows, in reading order: [label, value, colour?]. Pure, for the tests.
export function boardCells(stats) {
  const C = stats.campaign;
  const cells = [
    ['TIME', fmtTime(stats.frames ?? 0)],
    ['KILLS', `${stats.kills ?? 0}`],
    ['EXECUTIONS', `${stats.finishers ?? 0}`],
  ];
  if ((stats.secretsTotal ?? 0) > 0) cells.push(['SECRETS', `${stats.secrets ?? 0} / ${stats.secretsTotal}`]);
  const saved = C?.saved?.length ?? 0, lost = C?.lost?.length ?? 0;
  const of = Math.max(C?.savedOf ?? 0, saved + lost);
  if (of > 0) cells.push(['SAVED', `${saved} / ${of}`, lost ? BOARD.red : null]);
  if ((stats.deaths ?? 0) > 0) cells.push(['DEATHS', `${stats.deaths}`, BOARD.red]);
  return cells;
}

// The buttons along the foot: [key, what it does].
export function boardPrompts(stats) {
  const C = stats.campaign, out = [];
  if (C?.onward) out.push([says('ENTER', 'MENU'), C.onward]);
  out.push([says('ESC', 'VIEW'), 'Choose another']);
  return out;
}

export class VictoryBoard {
  constructor(scene, stats, depth = 900) {
    this.scene = scene;
    this.parts = [];
    const s = scene, W = SETTINGS.width, H = SETTINGS.height, D = depth, B = BOARD;
    const C = stats.campaign;
    const keep = (o) => { this.parts.push(o); return o; };
    const fade = (o, delay, to = 1, dur = 600) => { o.setAlpha(0); s.tweens.add({ targets: o, alpha: to, delay, duration: dur }); return o; };

    // the level behind sinks well back (it showed straight through before)
    const dim = keep(s.add.rectangle(0, 0, W, H, 0x050303).setOrigin(0).setDepth(D));
    fade(dim, 0, 0.78, 1000);

    const cx = W / 2, cy = H / 2;
    const L = cx - B.w / 2 + B.inset.l, R = cx + B.w / 2 - B.inset.r;
    const T = cy - B.h / 2 + B.inset.t, Bt = cy + B.h / 2 - B.inset.b;
    const board = keep(s.add.container(0, 0).setDepth(D + 3));
    const add = (o) => { board.add(o); return o; };
    if (s.textures.exists('pause-frame')) add(s.add.image(cx, cy, 'pause-frame').setDisplaySize(B.w, B.h));
    else add(s.add.rectangle(cx, cy, B.w, B.h, 0x14100c).setStrokeStyle(3, 0x8a6a3a));
    board.setAlpha(0).setScale(1.04);
    board.setPosition(cx * -0.04, cy * -0.04); // (scale about the screen centre)
    s.tweens.add({ targets: board, alpha: 1, scale: 1, x: 0, y: 0, duration: 700, ease: 'Cubic.easeOut' });

    // the title under the crest, shrunk to fit the board
    const title = add(s.add.text(cx, T + 12, C?.title ?? 'OATH  FULFILLED', { fontFamily: FONT.carved, fontSize: `${B.titleSize}px`, fontStyle: '700', padding: { x: 6, y: 4 } })
      .setOrigin(0.5).setStroke('#0a0500', 5).setShadow(0, 3, '#000', 6, true, true));
    title.setLetterSpacing?.(3);
    for (let size = B.titleSize; title.width > B.titleMax && size > 22; size -= 2) title.setFontSize(size - 2);
    epicFill(title, ['#fff6c8', '#f0c050', '#a06010', '#3a1a00']);
    fade(title, 350, 1, 700);

    // a thin gold rule with a diamond in the middle
    const ruleY = T + 44;
    const rule = add(s.add.graphics());
    rule.lineStyle(1, 0x8a6a3a, 0.9).lineBetween(L + 30, ruleY, R - 30, ruleY);
    rule.fillStyle(0xc9a86b, 1).fillPoints([{ x: cx, y: ruleY - 5 }, { x: cx + 5, y: ruleY }, { x: cx, y: ruleY + 5 }, { x: cx - 5, y: ruleY }], true);
    fade(rule, 500);

    // the numbers, three to a row, left of the stamp
    const splitX = L + (R - L) * B.split;
    const cells = boardCells(stats);
    const rows = Math.ceil(cells.length / 3);
    const gridTop = ruleY + 18, gridBot = Bt - 40;
    const rowH = Math.min(78, (gridBot - gridTop) / Math.max(1, rows));
    const gy0 = gridTop + ((gridBot - gridTop) - rowH * rows) / 2;
    cells.forEach(([label, value, col], i) => {
      const r = Math.floor(i / 3), inRow = Math.min(3, cells.length - r * 3), c = i % 3;
      const colW = (splitX - L) / 3;
      const x = L + colW * (c + 0.5 + (3 - inRow) / 2);
      const y = gy0 + rowH * r + rowH * 0.42;
      const v = add(s.add.text(x, y, value, { fontFamily: FONT.carved, fontSize: '30px', fontStyle: '700', color: col ?? B.cream, padding: { x: 4, y: 2 } })
        .setOrigin(0.5).setStroke('#000000', 4).setShadow(0, 2, '#000', 4, true, true));
      const l = add(s.add.text(x, y + 25, label, { fontFamily: FONT.carved, fontSize: '11px', fontStyle: '700', color: B.gold })
        .setOrigin(0.5).setStroke('#000000', 3));
      l.setLetterSpacing?.(3);
      fade(v, 900 + i * 120, 1, 450);
      fade(l, 900 + i * 120, 0.95, 450);
    });

    // a rule between the numbers and the stamp
    const div = add(s.add.graphics());
    div.lineStyle(1, 0x8a6a3a, 0.7).lineBetween(splitX, gridTop + 6, splitX, gridBot - 4);
    fade(div, 800);

    // the buttons along the foot, gold key then what it does
    const prompts = boardPrompts(stats);
    const py = Bt - 14;
    const bits = [];
    prompts.forEach(([key, does], i) => {
      if (i) bits.push(s.add.text(0, py, '   ·   ', { fontFamily: FONT.carved, fontSize: '14px', color: '#6a5638' }).setOrigin(0, 0.5));
      bits.push(s.add.text(0, py, key, { fontFamily: FONT.carved, fontSize: '14px', fontStyle: '700', color: B.gold }).setOrigin(0, 0.5).setStroke('#000000', 3));
      bits.push(s.add.text(0, py, `  ${does}`, { fontFamily: FONT.body, fontSize: '17px', fontStyle: '600', color: B.cream }).setOrigin(0, 0.5).setStroke('#000000', 3));
    });
    let px = cx - bits.reduce((w, b) => w + b.width, 0) / 2;
    for (const b of bits) { b.setX(px); px += b.width; add(b); }

    // the grade, stamped into the right of the board
    const rank = levelRank({ ...stats, saved: C?.saved, lost: C?.lost });
    const stampAt = 1900;
    const foot = bits;
    for (const b of foot) b.setAlpha(0);
    s.tweens.add({ targets: foot, alpha: 1, delay: stampAt + (rank.tier === 0 ? 2800 : 1400), duration: 700 });
    this.stamp = new RankStamp(s, rank, {
      x: (splitX + R) / 2, y: (gridTop + gridBot) / 2 - 22, depth: D + 6, delay: stampAt,
      arena: s.arena, under: [board], scale: B.stampScale,
    });
  }

  destroy() {
    this.stamp?.destroy();
    for (const p of this.parts) p.destroy();
    this.parts = [];
  }
}
