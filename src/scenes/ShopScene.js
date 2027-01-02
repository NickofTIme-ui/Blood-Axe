// ShopScene.js — THE TRAVELLING TRADER'S WARES (data/shop.js), opened by walking up to him at
// the start of a level and pressing INTERACT (stage/Stage.js updateTrader). The fight holds
// still while it's up (ArenaScene.skillOpen, like the skill tree).
//
//   ← → ↑ ↓ / D-pad   move between the wares
//   J / ENTER / A     buy it; a relic you own: wear it, or take it off
//   ESC / B           back to the road
//
// The look: the trader himself looming out of the dark on the left (his painting, ChatGPT,
// 2026-12-27: iron war-mask, raven on his pack), his wares laid out on the right as painted
// icons on dark cloth, the purse at the top, the chosen piece read out underneath.

import { says, usingPad } from '../core/device.js';
import { SETTINGS } from '../config/settings.js';
import { InputManager } from '../core/InputManager.js';
import { SHOP_ART, SHOP_ITEMS } from '../data/shop.js';
import { FONT } from '../view/fonts.js';
import { UI, uiText, uiTitle, fitWidth, paintedFrame, promptRow } from '../view/uiKit.js';
import { playSfx, REC } from '../core/Sfx.js';

const HERO_NAME = { warrior: 'RURIK', mage: 'ORYN', rogue: 'VEXA' };
const KIND = { armour: 'ARMOUR', relic: 'RELIC', potion: 'POTION', pouch: 'THE BELT' };
// what he says (one at random as the shop opens; another as you buy)
const GREET = [
  'Coin for steel. Steel for breath.',
  'The dead pay me too. You are cheaper to bargain with.',
  'Every road ends somewhere. Mine ends wherever you are bleeding.',
  'Look all you like. The raven counts what you touch.',
  'I sold a blade to a king once. Ask him how it went. You cannot.',
];
const SOLD = ['A fair trade. Fairer than the road.', 'Wear it well. Wear it long.', 'The raven approves.', 'Spend it before the dead do.'];
const BROKE = ['Come back heavier.', 'Barrels. Urns. Graves. Go and look.', 'Not enough. Never quite enough.'];

const COLS = 5;
// the painted frame and what lies inside it: the purse, the wares, and the one you're looking at
const F = { x: 664, y: 250, w: 584, h: 524 };
const L = { gridX: 426, gridY: 114, cell: 95, rowH: 71, icon: 50, deskY: 332, deskH: 120 };

export class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }

  // data: { arena, heroId, progress }
  init(data) {
    this.closing = false;
    this.arena = data.arena;
    this.heroId = data.heroId;
    this.progress = data.progress;
    this.pick = 0;
  }

  create() {
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    this.cameras.main.setOrigin(0, 0).setZoom(SETTINGS.renderScale ?? 1);
    this.backdrop();
    this.controls = new InputManager(this, undefined, { menu: true });
    this.openedAt = this.time.now;
    // his name and what he says, under him
    uiTitle(this, 196, 424, 'THE IRON-MASKED TRADER', 20).setOrigin(0.5).setStroke('#0a0705', 4);
    this.says = uiText(this, 196, 442, '', 17, UI.cream, { fontStyle: 'italic 500', align: 'center', wordWrap: { width: 330 } }).setOrigin(0.5, 0).setStroke('#0a0705', 4);
    this.say(GREET[Math.floor(Math.random() * GREET.length)]);
    // the purse, over the wares
    const px = L.gridX + 34, py = 101;
    uiTitle(this, px, py, 'YOUR PURSE', 12, UI.gold).setOrigin(0, 0.5);
    this.purseIcon = this.coinIcon(px + 98, py, 9);
    this.purse = uiText(this, px + 112, py, '', 18, UI.on.text, { fontStyle: '700' }).setOrigin(0, 0.5);
    this.buildGrid();
    this.buildDesk();
    const pad = usingPad();
    promptRow(this, 18, H - 15, [[says('J', 'A'), 'Buy, wear or take off']], { pad });
    promptRow(this, W - 18, H - 15, [[says('ESC', 'B'), 'Back to the road', () => this.close()]], { right: true, pad });
    playSfx(this, REC.coins ?? 'block', { volume: 0.5, minGapMs: 0 });
    this.refresh();
  }

  // the dark road at night, the trader looming on the left, embers
  backdrop() {
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    if (this.textures.exists('shop-bg')) this.add.image(W / 2, H / 2, 'shop-bg').setDisplaySize(W, H).setAlpha(0.9);
    else this.add.rectangle(0, 0, W, H, 0x07050a, 1).setOrigin(0);
    let g = this.add.graphics();
    // a low firelight from the left, where he stands
    for (let i = 0; i < 14; i++) g.fillStyle(0xff7a2a, 0.018).fillCircle(170, H - 40, 60 + i * 26);
    if (this.textures.exists('shop-trader-portrait')) {
      const src = this.textures.get('shop-trader-portrait').getSourceImage();
      const k = (H * 0.98) / src.height;
      this.portrait = this.add.image(200, H + 4, 'shop-trader-portrait').setOrigin(0.5, 1).setScale(k);
      this.tweens.add({ targets: this.portrait, scaleY: k * 1.006, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // (he breathes)
    }
    g = this.add.graphics();
    // a dark foot to the screen, so his words read over his robes
    for (let i = 0; i < 16; i++) g.fillStyle(0x07050a, 0.11).fillRect(0, 396 + i * 9, W, H - 396 - i * 9);
    // the frame his wares hang in, the pause menu's
    paintedFrame(this, F.x, F.y, F.w, F.h);
    this.add.rectangle(L.gridX + (COLS * L.cell) / 2, L.deskY - 1, COLS * L.cell - 12, 1, UI.rule, 0.9);
    this.motes = Array.from({ length: 26 }, () => {
      const m = this.add.circle(Math.random() * W, Math.random() * H, 0.8 + Math.random() * 1.5, Math.random() < 0.5 ? 0xff9a3a : 0xffd080, 0.5).setBlendMode(Phaser.BlendModes.ADD);
      m.v = 0.15 + Math.random() * 0.4; m.sway = Math.random() * 6;
      return m;
    });
  }

  coinIcon(x, y, r) {
    if (this.textures.exists('shop-coin')) return this.add.image(x, y, 'shop-coin', SHOP_ART.coinFrames).setDisplaySize(r * 2, r * 2);
    const c = this.add.circle(x, y, r, 0xd8a830).setStrokeStyle(2, 0x6a4a10);
    return c;
  }

  // one ware's painted icon (the sheet, 5 across), or a plain medallion until it's painted
  icon(x, y, it, size) {
    if (this.textures.exists('shop-icons') && this.textures.get('shop-icons').has(it.icon)) return this.add.image(x, y, 'shop-icons', it.icon).setDisplaySize(size, size);
    const c = this.add.container(x, y);
    c.add(this.add.circle(0, 0, size / 2, 0x221816).setStrokeStyle(3, 0xb08a40));
    c.add(this.add.text(0, 0, it.name.split(' ').map((w) => w[0]).join('').slice(0, 3), { fontFamily: FONT.display, fontSize: `${Math.round(size / 3)}px`, color: '#e8d0a0' }).setOrigin(0.5));
    return c;
  }

  buildGrid() {
    this.cards = SHOP_ITEMS.map((it, i) => {
      const cx = L.gridX + (i % COLS) * L.cell + L.cell / 2;
      const cy = L.gridY + Math.floor(i / COLS) * L.rowH + L.rowH / 2;
      const glow = this.add.circle(cx, cy - 8, L.icon / 2 + 8, 0xffc860, 0).setBlendMode(Phaser.BlendModes.ADD);
      const ring = this.add.rectangle(cx, cy, L.cell - 6, L.rowH - 4, UI.on.fill, 0).setStrokeStyle(2, UI.on.edge, 0);
      const img = this.icon(cx, cy - 9, it, L.icon);
      const coin = this.coinIcon(cx - 14, cy + L.rowH / 2 - 11, 6);
      const tag = uiText(this, cx, cy + L.rowH / 2 - 11, '', 14, UI.value, { fontStyle: '600' }).setOrigin(0.5);
      const zone = this.add.zone(cx, cy, L.cell - 8, L.rowH).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => { if (this.pick === i) this.buy(); else { this.pick = i; this.refresh(); } });
      return { it, cx, cy, glow, ring, img, coin, tag };
    });
  }

  buildDesk() {
    const x = L.gridX + 90, w = COLS * L.cell - 98;
    this.deskIcon = null;
    this.deskName = uiTitle(this, x, L.deskY + 6, '', 18);
    this.deskState = uiText(this, x + w, L.deskY + 9, '', 14, UI.gold, { fontStyle: '600' }).setOrigin(1, 0);
    this.deskKind = uiText(this, x, L.deskY + 29, '', 12, UI.gold);
    this.deskText = uiText(this, x, L.deskY + 45, '', 14, UI.cream, { wordWrap: { width: w } });
    this.deskLook = uiText(this, x, L.deskY + L.deskH - 20, '', 12.5, UI.dim, { fontStyle: 'italic 400', wordWrap: { width: w } });
  }

  say(line) { this.says.setText(`“${line}”`); }

  // what this ware stands at for the hero shopping: [label, colour, buyable]
  state(it) {
    const P = this.progress;
    const price = P.priceOf(it.id);
    if (it.kind === 'relic' && P.ownsGear(it.id)) return P.gear.relic === it.id ? ['WORN', UI.good] : ['OWNED', UI.gold];
    if (it.kind === 'armour' && P.ownsGear(it.id)) return ['OWNED', UI.good];
    if (it.kind === 'pouch' && P.shopBlocker('pouch') === 'max') return ['BELT FULL SIZE', UI.good];
    if (it.kind === 'potion' && P.shopBlocker(it.id) === 'full') return [P.potions(it.id) ? `ON BELT ×${P.potions(it.id)}` : 'BELT FULL', UI.dim];
    return [`${price}`, P.coins >= price ? UI.on.text : UI.warn];
  }

  refresh() {
    const P = this.progress;
    this.purse.setText(`${P.coins}`);
    for (const [i, k] of this.cards.entries()) {
      const sel = i === this.pick;
      const [label, col] = this.state(k.it);
      const price = /^\d+$/.test(label);
      k.tag.setText(label).setFontSize(price ? 15 : 12).setColor(col);
      if (!price) fitWidth(k.tag, L.cell - 12);
      // (the coin and the number stand together in the middle of the cell)
      k.coin.setVisible(price).setX(k.cx - k.tag.width / 2 - 2);
      k.tag.setX(k.cx + (price ? 7 : 0));
      k.ring.setStrokeStyle(2, UI.on.edge, sel ? 1 : 0).setFillStyle(UI.on.fill, sel ? 0.6 : 0);
      k.glow.setFillStyle(0xffc860, sel ? 0.1 : 0);
      k.img.setAlpha(sel ? 1 : 0.82);
    }
    const it = SHOP_ITEMS[this.pick];
    this.deskIcon?.destroy();
    this.deskIcon = this.icon(L.gridX + 42, L.deskY + 54, it, 74);
    this.deskName.setText(it.name.toUpperCase());
    const whose = it.kind === 'armour' ? `${HERO_NAME[it.hero]} ONLY` : it.kind === 'relic' ? 'ANY HERO  ·  ONE WORN AT A TIME' : it.kind === 'pouch' ? `YOUR BELT HOLDS ${P.slots}` : 'TAKES A BELT SLOT  ·  USED UP';
    const own = it.kind === 'potion' ? `  ·  BELT ${P.belt.length}/${P.slots}` : '';
    this.deskKind.setText(`${KIND[it.kind]}  ·  ${whose}${own}`);
    this.deskText.setText(it.text);
    this.deskLook.setText(it.look ?? '').setY(this.deskText.y + this.deskText.height + 2); // (under the words, however many lines they run to)
    const [label, col] = this.state(it);
    const buy = /^\d+$/.test(label);
    this.deskState.setText(buy ? (P.coins >= Number(label) ? `${label} coins` : `${label} coins: not enough`) : it.kind === 'relic' && P.ownsGear(it.id) ? (label === 'WORN' ? 'Worn: take off' : 'Wear it') : label).setColor(col);
    // (armour for a hero who isn't here: still sold, the purse is everyone's)
    if (it.kind === 'armour' && it.hero !== this.heroId && !P.ownsGear(it.id)) this.deskKind.setText(`${KIND[it.kind]}  ·  FOR ${HERO_NAME[it.hero]}, NOT ${HERO_NAME[this.heroId] ?? 'YOU'}`);
  }

  buy() {
    const P = this.progress;
    const it = SHOP_ITEMS[this.pick];
    if (it.kind === 'relic' && P.ownsGear(it.id)) {
      P.wearRelic(P.gear.relic === it.id ? null : it.id);
      playSfx(this, 'uiConfirm', { volume: 0.6, minGapMs: 0 });
      return this.refresh();
    }
    const why = P.shopBlocker(it.id);
    if (why) {
      playSfx(this, 'uiError', { volume: 0.7, minGapMs: 0 });
      if (why === 'coins') this.say(BROKE[Math.floor(Math.random() * BROKE.length)]);
      else if (why === 'full') this.say('Your belt is full. A pouch, perhaps?');
      return this.refresh();
    }
    P.buyGear(it.id);
    playSfx(this, REC.coins ?? 'block', { volume: 0.9, minGapMs: 0 });
    playSfx(this, 'uiConfirm', { volume: 0.6, minGapMs: 0 });
    this.say(SOLD[Math.floor(Math.random() * SOLD.length)]);
    const k = this.cards[this.pick];
    this.tweens.add({ targets: k.glow, fillAlpha: { from: 0.7, to: 0.16 }, scale: { from: 1.6, to: 1 }, duration: 500, ease: 'Cubic.easeOut' });
    this.refresh();
  }

  close() {
    if (this.closing) return;
    this.closing = true;
    this.arena.closeShop();
    this.scene.stop();
  }

  update() {
    const H = SETTINGS.height;
    for (const m of this.motes ?? []) {
      m.y -= m.v; m.x += Math.sin((m.y + m.sway * 40) / 40) * 0.2;
      if (m.y < -4) { m.y = H + 4; m.x = Math.random() * SETTINGS.width; }
    }
    const c = this.controls;
    c.tick(false);
    if (this.time.now - this.openedAt < 250) { c.read?.(); return; }
    c.consume('pause');
    if (c.consume('back') || c.consume('menu') || c.consume('dodge')) return this.close();
    const n = SHOP_ITEMS.length;
    const dx = (c.consume('right') ? 1 : 0) - (c.consume('left') ? 1 : 0);
    const dy = (c.consume('down') ? 1 : 0) - (c.consume('up') ? 1 : 0);
    if (dx || dy) {
      this.pick = (this.pick + dx + dy * COLS + n * 4) % n;
      playSfx(this, 'uiMove', { volume: 0.7, minGapMs: 0 });
      this.refresh();
    }
    if (c.consume('confirm') || c.consume('attack')) this.buy();
  }
}

