// LonghallFire.js — THE LONGHALL burning (level 1, section VI; Nick, 2026-12-02: "the story
// calls it the burning longhall, but the facade is clean"). Over the painted hall
// (assets/env/village/longhall.png, repainted by ChatGPT with the whole roof and both eaves
// alight, its flames set flickering by view/PaintedFire.js), columns of smoke off the roof
// (view/SmokeColumn.js) that thicken and climb through the Ash Captain's fight: a little
// smoke while the hall waits, more once Varek is in, and the more he's hurt the worse it
// burns, full by the time he falls (and it stays that way).
// (Strips of the roof-fire sprite laid along the eaves were tried and looked pasted on, straight
// lines that never blended into the thatch: Nick, 2026-12-04. The fire lives in the painting.)
//
// All of it in the painting's own pixels (1774 x 887), placed onto the hall wherever it's
// drawn, so it stays on the thatch if the hall is ever moved or resized.

import { smokeColumn } from './SmokeColumn.js';
import { torchFlame } from './TorchFlame.js';

const PW = 1774; const PH = 887;

// smoke off the roof: [x, y, height at full, lean] in painting px. Rooted low on the thatch,
// just over the eaves: in the fight the camera frames the hall from its eaves down, so it's
// the columns' glowing feet rolling up out of the top of the screen that are seen
const SMOKE = [
  [330, 560, 760, 1], [1290, 555, 820, 1], [700, 470, 700, -1], [1560, 565, 640, -1], [130, 590, 520, 1],
];

// How hard the hall burns (0..1) for a stage: before the fight, a fire that's just caught;
// with Varek in, it climbs with time and with every wound he takes.
export function hallBlaze(stage, foughtFor = 0) {
  const b = stage?.section?.id === 'hall' ? stage.boss : null;
  if (!b) return stage?.hallFallen ? 1 : 0.3;
  if (!b.alive || b.health <= 0) return 1;
  const max = b.stats?.maxHealth || 1;
  const hurt = 1 - Math.max(0, Math.min(1, b.health / max));
  return Math.min(1, 0.5 + hurt * 0.5 + Math.min(1, foughtFor / 90) * 0.15);
}

export class LonghallFire {
  // `img`: the hall's painted image (origin 0.5, 1); `depth` its depth
  constructor(scene, stage, img) {
    this.scene = scene; this.stage = stage;
    this.level = 0.3; this.foughtFor = 0; this.last = scene.time?.now ?? 0;
    const k = img.displayWidth / PW;
    const left = img.x - img.displayWidth / 2; const bottom = img.y;
    const at = (px, py) => [left + px * k, bottom - (PH - py) * k];
    // (the wall torches already painted burn for real too: small live flames over them)
    for (const [px, py] of [[178, 712], [610, 712], [1160, 712], [1595, 712]]) {
      const [wx, wy] = at(px, py);
      torchFlame(scene, wx, wy, { height: 26, depth: img.depth + 0.003, alpha: 0.75 });
    }
    this.smoke = SMOKE.map(([px, py, h, lean], i) => {
      const [wx, wy] = at(px, py);
      return smokeColumn(scene, wx, wy, { height: h * k, depth: img.depth + 0.002, seed: 7 + i * 31, lean, level: this.level, alpha: 0.8 });
    }).filter(Boolean);
    this.apply();
  }

  apply() {
    const v = this.level;
    // (the columns come in one after another as it takes hold: the last only when it's at its worst)
    this.smoke.forEach((c, i) => c.setLevel((v - i * 0.12) / (1 - i * 0.12)));
  }

  update(now = this.scene.time.now) {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)); this.last = now;
    const b = this.stage?.boss;
    if (b && this.stage.section?.id === 'hall') { this.foughtFor += dt; if (!b.alive || b.health <= 0) this.stage.hallFallen = true; }
    const target = hallBlaze(this.stage, this.foughtFor);
    // (eases toward it: a fire builds, it doesn't jump)
    const next = this.level + (target - this.level) * Math.min(1, dt * 0.6);
    if (Math.abs(next - this.level) > 0.001) { this.level = next; this.apply(); }
  }
}
