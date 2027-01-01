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

import { says } from '../core/device.js';
import { SETTINGS } from '../config/settings.js';
import { InputManager } from '../core/InputManager.js';
import { SHOP_ART, SHOP_ITEMS } from '../data/shop.js';
import { FONT, epicFill } from '../view/fonts.js';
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
const L = { gridX: 430, gridY: 110, cell: 98, rowH: 86, icon: 60, deskY: 370, deskH: 130 };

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
    const title = this.add.text(L.gridX + (COLS * L.cell) / 2 - 10, 26, 'THE IRON-MASKED TRADER', { fontFamily: FONT.display, fontSize: '28px' }).setOrigin(0.5).setStroke('#000000', 6);
    title.setLetterSpacing?.(4);
    epicFill(title, ['#fff2b0', '#e0a530', '#6a3c08']);
    this.says = this.add.text(L.gridX + (COLS * L.cell) / 2 - 10, 58, '', { fontFamily: FONT.body, fontSize: '17px', fontStyle: 'italic', color: '#d8c8a8', align: 'center', wordWrap: { width: 470 } })
      .setOrigin(0.5).setStroke('#000000', 4);
    this.say(GREET[Math.floor(Math.random() * GREET.length)]);
    // the purse
    // the purse, on the cloth's top edge
    const px = L.gridX - 4, py = 98;
    this.purseIcon = this.coinIcon(px + 9, py, 10);
    this.add.text(px + 24, py, 'YOUR PURSE', { fontFamily: FONT.ui, fontSize: '11px', color: '#a89878' }).setOrigin(0, 0.5).setStroke('#000000', 3);
    this.purse = this.add.text(px + 104, py, '', { fontFamily: FONT.display, fontSize: '18px', color: '#ffd76a' }).setOrigin(0, 0.5).setStroke('#000000', 4);
    this.buildGrid();
    this.buildDesk();
    this.footer = this.add.text(18, H - 14, `${says('J', 'A')}: buy  ·  a relic you own: wear or take off`, { fontFamily: FONT.ui, fontSize: '12px', color: '#a89878' }).setOrigin(0, 0.5).setStroke('#000000', 3);
    const back = this.add.text(W - 18, H - 14, '[ ESC / B ]  BACK TO THE ROAD', { fontFamily: FONT.ui, fontSize: '14px', color: '#ffd24a' })
      .setOrigin(1, 0.5).setStroke('#000000', 4).setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => this.close());
    this.tweens.add({ targets: back, alpha: { from: 0.7, to: 1 }, duration: 700, yoyo: true, repeat: -1 });
    playSfx(this, REC.coins ?? 'block', { volume: 0.5, minGapMs: 0 });
    this.refresh();
  }

  // the dark road at night, the trader looming on the left, embers
  backdrop() {
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    if (this.textures.exists('shop-bg')) this.add.image(W / 2, H / 2, 'shop-bg').setDisplaySize(W, H).setAlpha(0.9);
    else this.add.rectangle(0, 0, W, H, 0x07050a, 1).setOrigin(0);
    const g = this.add.graphics();
    // a low firelight from the left, where he stands
    for (let i = 0; i < 14; i++) g.fillStyle(0xff7a2a, 0.018).fillCircle(170, H - 40, 60 + i * 26);
    if (this.textures.exists('shop-trader-portrait')) {
      const src = this.textures.get('shop-trader-portrait').getSourceImage();
      const k = (H * 0.98) / src.height;
      this.portrait = this.add.image(200, H + 4, 'shop-trader-portrait').setOrigin(0.5, 1).setScale(k);
      this.tweens.add({ targets: this.portrait, scaleY: k * 1.006, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }); // (he breathes)
    }
    // the cloth his wares lie on
    const cx = L.gridX - 22, cw = COLS * L.cell + 30;
    g.fillStyle(0x120c0a, 0.82).fillRoundedRect(cx, 84, cw, H - 112, 10);
    g.lineStyle(2, 0x6a4a24, 0.8).strokeRoundedRect(cx, 84, cw, H - 112, 10);
    g.lineStyle(1, 0xc8a050, 0.35).strokeRoundedRect(cx + 5, 89, cw - 10, H - 122, 8);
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
      const cx = L.gridX + (i % COLS) * L.cell + L.cell / 2 - 10;
      const cy = L.gridY + Math.floor(i / COLS) * L.rowH + L.rowH / 2;
      const glow = this.add.circle(cx, cy - 8, L.icon / 2 + 8, 0xffc860, 0).setBlendMode(Phaser.BlendModes.ADD);
      const ring = this.add.rectangle(cx, cy, L.cell - 8, L.rowH - 4, 0x000000, 0).setStrokeStyle(2, 0xffd27a, 0);
      const img = this.icon(cx, cy - 8, it, L.icon);
      const tag = this.add.text(cx, cy + L.icon / 2 - 5, '', { fontFamily: FONT.ui, fontSize: '11px', color: '#e0c080' }).setOrigin(0.5, 0).setStroke('#000000', 3);
      const zone = this.add.zone(cx, cy, L.cell - 8, L.rowH).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => { if (this.pick === i) this.buy(); else { this.pick = i; this.refresh(); } });
      return { it, cx, cy, glow, ring, img, tag };
    });
  }

  buildDesk() {
    const x = L.gridX - 8, w = COLS * L.cell - 4;
    this.deskIcon = null;
    this.deskName = this.add.text(x + 96, L.deskY + 6, '', { fontFamily: FONT.display, fontSize: '22px', color: '#ffe0a0' }).setStroke('#000000', 5);
    this.deskKind = this.add.text(x + 96, L.deskY + 34, '', { fontFamily: FONT.ui, fontSize: '12px', color: '#c8a870' }).setStroke('#000000', 3);
    this.deskText = this.add.text(x + 96, L.deskY + 52, '', { fontFamily: FONT.body, fontSize: '15px', color: '#eadcc0', wordWrap: { width: w - 110 }, lineSpacing: 1 }).setStroke('#000000', 3);
    this.deskState = this.add.text(x + w - 6, L.deskY + 32, '', { fontFamily: FONT.display, fontSize: '15px', color: '#ffd24a' }).setOrigin(1, 0).setStroke('#000000', 4);
    this.deskLook = this.add.text(x + 96, L.deskY + L.deskH - 20, '', { fontFamily: FONT.body, fontSize: '13px', fontStyle: 'italic', color: '#9a8a70', wordWrap: { width: w - 110 } }).setStroke('#000000', 3);
  }

  say(line) { this.says.setText(`“${line}”`); }

  // what this ware stands at for the hero shopping: [label, colour, buyable]
  state(it) {
    const P = this.progress;
    const price = P.priceOf(it.id);
    if (it.kind === 'relic' && P.ownsGear(it.id)) return P.gear.relic === it.id ? ['WORN', '#9effa0'] : ['OWNED · WEAR', '#e0c080'];
    if (it.kind === 'armour' && P.ownsGear(it.id)) return ['OWNED', '#9effa0'];
    if (it.kind === 'pouch' && P.shopBlocker('pouch') === 'max') return ['BELT FULL SIZE', '#9effa0'];
    if (it.kind === 'potion' && P.shopBlocker(it.id) === 'full') return [P.potions(it.id) ? `ON BELT ×${P.potions(it.id)}` : 'BELT FULL', '#c0a070'];
    return [`${price}`, P.coins >= price ? '#ffd24a' : '#a0584a'];
  }

  refresh() {
    const P = this.progress;
    this.purse.setText(`${P.coins}`);
    for (const [i, k] of this.cards.entries()) {
      const sel = i === this.pick;
      const [label, col] = this.state(k.it);
      k.tag.setText(/^\d+$/.test(label) ? `${label} coins` : label).setColor(col);
      k.ring.setStrokeStyle(2, 0xffd27a, sel ? 0.9 : 0);
      k.glow.setFillStyle(0xffc860, sel ? 0.16 : 0);
      k.img.setAlpha(sel ? 1 : 0.82);
    }
    const it = SHOP_ITEMS[this.pick];
    this.deskIcon?.destroy();
    this.deskIcon = this.icon(L.gridX + 36, L.deskY + 46, it, 80);
    this.deskName.setText(it.name.toUpperCase());
    const whose = it.kind === 'armour' ? `${HERO_NAME[it.hero]} ONLY` : it.kind === 'relic' ? 'ANY HERO  ·  ONE WORN AT A TIME' : it.kind === 'pouch' ? `YOUR BELT HOLDS ${P.slots}` : 'TAKES A BELT SLOT  ·  USED UP';
    const own = it.kind === 'potion' ? `  ·  BELT ${P.belt.length}/${P.slots}` : '';
    this.deskKind.setText(`${KIND[it.kind]}  ·  ${whose}${own}`);
    this.deskText.setText(it.text);
    this.deskLook.setText(it.look ?? '').setY(this.deskText.y + this.deskText.height + 4); // (under the words, however many lines they run to)
    const [label, col] = this.state(it);
    const buy = /^\d+$/.test(label);
    this.deskState.setText(buy ? `${label} COINS  ·  ${says('J', 'A')} BUY` : it.kind === 'relic' && P.ownsGear(it.id) ? `${label === 'WORN' ? 'WORN  ·  TAKE OFF' : 'WEAR IT'}` : label).setColor(col);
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

