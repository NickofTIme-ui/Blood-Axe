// StyleMeter.js — The combo counter and style rank on the HUD (right side). It only reads the
// hero's f.style (combat/Style.js): the rank letter, its word, a gauge filling toward the
// next rank, and the running hit count. It fades out when there's nothing to show.
//
// The same iron and metal as the rest of the HUD: letters in the call-outs' carved face and
// metal gradients (view/CalloutBanner.js), the gauge cut from the hero bars' own paint
// (view/ironBars.js). A new rank just settles into place: no bounce (Nick: no comic look).

import { STYLE } from '../combat/Style.js';
import { epicFill } from './fonts.js';
import { METAL, CARVED } from './CalloutBanner.js';
import { IRON, ironBar } from './ironBars.js';

// the rank's metal, D (ash) up to SSS (white steel)
const RANK_METAL = [METAL.ash, METAL.ash, METAL.gold, METAL.ember, METAL.blood, METAL.blood, METAL.steel];
export const STYLE_WIDTH = 132; // what it takes of the right edge, at its widest word

export class StyleMeter {
  constructor(scene, x, y) {
    this.scene = scene;
    this.x = x; this.y = y;
    const text = (dy, size, stroke) => scene.add.text(x, y + dy, '', { fontFamily: CARVED, fontSize: `${size}px`, fontStyle: '700', align: 'right' })
      .setOrigin(1, 0).setStroke('#140806', stroke).setDepth(30);
    this.letter = text(-6, 44, 6);
    this.word = text(46, 14, 4);
    this.word.setLetterSpacing?.(1);
    this.hits = text(79, 13, 4);
    this.hits.setColor('#efd9b0');
    if (IRON.gauge) {
      this.gauge = ironBar(scene, 'gauge', 'gold');
      const k = 1 / IRON.ts, left = Math.round((x - this.gauge.w) * k) / k;
      for (const p of this.gauge.parts) p.setPosition(p.x + left, p.y + y + 68).setDepth(30);
    } else { // (the paintings didn't load)
      const back = scene.add.rectangle(x, y + 72, 110, 4, 0x000000, 0.6).setOrigin(1, 0.5).setDepth(30);
      const fill = scene.add.rectangle(x - 110, y + 72, 110, 4, 0xd8a848).setOrigin(0, 0.5).setDepth(31);
      this.gauge = { parts: [back, fill], set: (r) => { fill.scaleX = r; } };
    }
    this.parts = [this.letter, this.word, ...this.gauge.parts, this.hits];
    this.shownRank = -1;
    this.shown = 0;
    this.alpha = 0;
  }

  update(f) {
    const s = f?.style;
    const on = s && (s.score > 1 || s.hits > 1);
    this.alpha += ((on ? 1 : 0) - this.alpha) * 0.12;
    for (const p of this.parts) p.setAlpha(this.alpha);
    if (!s) return;
    const r = s.rank;
    const R = STYLE.ranks[r];
    if (r !== this.shownRank) {
      this.letter.setText(R.letter);
      this.word.setText(R.word.toUpperCase());
      epicFill(this.letter, RANK_METAL[r]);
      epicFill(this.word, RANK_METAL[r]);
      if (r > this.shownRank && this.shownRank >= 0) {
        this.scene.tweens.killTweensOf(this.letter);
        this.letter.setScale(1.1);
        this.scene.tweens.add({ targets: this.letter, scale: 1, duration: 320, ease: 'Sine.easeOut' });
      }
      this.shownRank = r;
      this.shown = 0;
    }
    const next = STYLE.ranks[r + 1];
    const k = Math.max(0, Math.min(1, next ? (s.score - R.at) / (next.at - R.at) : 1));
    this.shown += (k - this.shown) * 0.2;
    this.gauge.set(this.shown);
    const hits = s.hits > 1 ? `${s.hits} HITS` : '';
    if (this.hits.text !== hits) this.hits.setText(hits);
  }
}
