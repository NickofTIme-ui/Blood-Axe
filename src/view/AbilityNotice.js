// AbilityNotice.js — "NEW ABILITY" on the HUD: a dark plaque edged in gold, the ability's
// name in fire, and the button that does it (key cap and pad button, read from the
// player's own bindings: config/controls.js actionButtons). First used when Rurik raises
// Oathkeeper at his father's deathbed (ArenaScene.oathkeeperRaised: KING'S FIRE).
//
// It sits in the dark to the right of the painted cinematic (BirthrightScene keeps the
// picture narrow and centred above the dialogue), so it never covers the art or the box.

import { SETTINGS } from '../config/settings.js';
import { FONT, epicFill } from './fonts.js';
import { UI, uiText, carvedPanel, keyCap } from './uiKit.js';

const GOLD = 0xb08a4a;
const EMBER = ['#fff2b0', '#ffb040', '#c03a08'];

export class AbilityNotice {
  constructor(scene, depth = 62) {
    this.scene = scene;
    this.depth = depth;
    this.box = null;
  }

  // name: 'KING\'S FIRE'; buttons: { key, pad } labels; verb / after: the words round them
  show({ name, buttons, verb = 'Press', after = '', hold = 5600 }) {
    this.clear();
    const s = this.scene;
    const cx = SETTINGS.width - 175, cy = SETTINGS.height * 0.4;
    const box = this.box = s.add.container(cx, cy).setDepth(this.depth).setAlpha(0).setScale(0.86);

    const head = s.add.text(0, 0, 'NEW ABILITY', { fontFamily: FONT.display, fontSize: '15px', color: UI.gold }).setOrigin(0.5);
    head.setLetterSpacing?.(2);
    const title = s.add.text(0, 0, name, { fontFamily: FONT.display, fontSize: '36px', align: 'center' })
      .setOrigin(0.5).setStroke('#0a0705', 4);
    title.setLetterSpacing?.(2);
    epicFill(title, EMBER);
    const flare = s.add.text(0, 0, name, { fontFamily: FONT.display, fontSize: '36px', color: '#ffe0a0' })
      .setOrigin(0.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    flare.setLetterSpacing?.(2);

    // the button row: Press [U] or [LB]
    const row = [];
    const word = (t) => uiText(s, 0, 0, t, 18, UI.cream).setOrigin(0, 0.5);
    row.push(word(verb));
    if (buttons.key) row.push(keyCap(s, buttons.key, { size: 18 }));
    if (buttons.key && buttons.pad) row.push(word('or'));
    if (buttons.pad) row.push(keyCap(s, buttons.pad, { size: 18, pad: true }));
    const gap = 9;
    const rowW = row.reduce((w, o) => w + (o.capW ?? o.width), 0) + gap * (row.length - 1);
    const sub = after ? uiText(s, 0, 0, after, 16, UI.dim, { align: 'center' }).setOrigin(0.5) : null;

    // layout, top to bottom
    const w = Math.max(280, title.width + 64, rowW + 48, (sub?.width ?? 0) + 48);
    let y = -64;
    head.setY(y); y += 40;
    title.setY(y); flare.setY(y); y += 34;
    const ruleY = y; y += 28;
    let x = -rowW / 2;
    for (const o of row) { o.setPosition(o.capW ? x + o.capW / 2 : x, y); x += (o.capW ?? o.width) + gap; }
    y += 28;
    if (sub) { sub.setY(y); y += 22; }
    const top = -97, h = y - top + 18;

    const g = s.add.graphics();
    // the ember glow behind it
    const glow = s.add.ellipse(0, -18, w * 1.15, h * 0.9, 0xff5a10, 0.16).setBlendMode(Phaser.BlendModes.ADD);
    const plate = carvedPanel(s, -w / 2, top, w, h);
    // little rules either side of NEW ABILITY, and one under the name
    const hw = head.width / 2 + 12;
    g.lineStyle(1, GOLD, 0.9).lineBetween(-w / 2 + 32, head.y, -hw, head.y).lineBetween(hw, head.y, w / 2 - 32, head.y);
    g.lineStyle(1, GOLD, 0.6).lineBetween(-w / 2 + 40, ruleY, w / 2 - 40, ruleY);
    g.fillStyle(GOLD, 1).fillPoints([{ x: 0, y: ruleY - 4 }, { x: 4, y: ruleY }, { x: 0, y: ruleY + 4 }, { x: -4, y: ruleY }], true);

    box.add([glow, plate, g, head, title, flare, ...row.flatMap((o) => o.parts ?? [o]), ...(sub ? [sub] : [])]);

    // in: it swells up out of the dark; the name flares white-gold; embers rise off it
    s.tweens.add({ targets: box, alpha: 1, scale: 1, duration: 420, ease: 'Back.easeOut' });
    s.tweens.add({ targets: flare, alpha: { from: 0.9, to: 0 }, duration: 900, delay: 120, ease: 'Quad.easeOut' });
    s.tweens.add({ targets: glow, alpha: { from: 0.1, to: 0.24 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.embers = s.time.addEvent({ delay: 110, loop: true, callback: () => this.ember(w, top + h) });
    this.out = s.time.delayedCall(hold, () => {
      this.embers?.remove();
      s.tweens.add({ targets: box, alpha: 0, y: cy - 10, duration: 700, ease: 'Quad.easeIn', onComplete: () => this.clear() });
    });
  }

  ember(w, bottom) {
    const s = this.scene;
    if (!this.box?.active) return;
    const e = s.add.circle(Phaser.Math.Between(-w / 2 + 10, w / 2 - 10), bottom - 4, Phaser.Math.FloatBetween(1, 2.2),
      Phaser.Utils.Array.GetRandom([0xffb040, 0xff7a1a, 0xffe0a0]), 1).setBlendMode(Phaser.BlendModes.ADD);
    this.box.add(e);
    s.tweens.add({
      targets: e, y: e.y - Phaser.Math.Between(70, 150), x: e.x + Phaser.Math.Between(-16, 16), alpha: 0,
      duration: Phaser.Math.Between(900, 1500), ease: 'Sine.easeOut', onComplete: () => e.destroy(),
    });
  }

  clear() {
    this.out?.remove(); this.embers?.remove();
    this.out = this.embers = null;
    if (this.box) { this.scene.tweens.killTweensOf([this.box, ...this.box.list]); this.box.destroy(); }
    this.box = null;
  }
}
