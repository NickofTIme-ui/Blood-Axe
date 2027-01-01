// ShopView.js — WHAT THE TRAVELLING SHOP LOOKS LIKE ON THE ROAD (data/shop.js):
//
//   the trader     the iron-masked walker with the raven on his pack, standing at the start of
//                  levels 2 to 6 (stage/Stage.js trader), breathing, the raven fidgeting; his
//                  TRADE prompt when a hero is by him
//   the coins      spilling from breakables, chests, treasure and the fallen (stage/Coins.js),
//                  spinning, bouncing, sliding to the hero who comes near; a glint and a chink
//                  as each is taken
//   the gear       each piece showing on the hero who wears it (combat/ShopGear.js): the
//                  Saint's Ward floating behind him, the Pauldron's ember glow, the Tempest
//                  Crown's orbiting storm crystals and storm ring, the bell and the iron crown
//                  over the shoulder, the raven circling, the Ironhide sheen; and what happens
//                  when each one is spent
//
// Painted art (ChatGPT, 2026-12-27; loaded in BootScene, group 'shared' in data/levelPacks.js):
//   shop-trader    his idle strip (TRADER.frames across), facing right
//   shop-coin      the coins spinning (SHOP_ART.coinFrames across; rows: crown, gold piece, silver penny)
//   shop-icons     the ten wares' icons (5 x 2), also the gear shown on the heroes
//   shop-raven     a raven flapping (6 frames across)
// Until a picture is in, that piece falls back to the trader's painting / a plain shape.

import { says } from '../core/device.js';
import { FONT } from './fonts.js';
import { playSfx, REC } from '../core/Sfx.js';
import { SHOP_ITEM, SHOP_ART } from '../data/shop.js';

export const TRADER = { frames: 6, fps: 6, height: 163, flip: true }; // (163 = 172 less 5%, Nick 2027-01-01; painted facing right: flipped to face the heroes coming in from the left)
// each kind of coin (data/shop.js COINS.kinds): its row in the sheet, how big, how it shines
const COIN = {
  frames: SHOP_ART.coinFrames,
  crown: { row: 0, size: 34, shine: 0.55, sound: 'coinCrown', vol: 0.5 },
  gold: { row: 1, size: 25, shine: 0.32, sound: 'coinGold', vol: 0.36 },
  silver: { row: 2, size: 20, shine: 0, sound: 'coinSilver', vol: 0.28 },
};
// coins taken one after another climb this scale (cents), and hold at the top
const CLIMB = [0, 200, 400, 700, 900, 1200, 1400, 1600, 1900];
const RAVEN = { frames: 6, size: 34 };
const HERO_H = 120; // about where a hero's shoulders are (world px above his feet)

export class ShopView {
  constructor(scene, stage, views) {
    this.scene = scene;
    this.stage = stage;
    this.views = views;
    this.coinSprites = new Map();
    this.gear = new Map(); // fighter -> his pieces' sprites
    this.trader = null;
    this.prompt = null;
    this.tally = null;
    const ev = stage.world.events;
    this.handlers = [
      ['coins', (e) => this.taken(e)],
      ['coinSpill', (e) => this.spilled(e)],
      ['coinBounce', (e) => this.bounced(e)],
      ['gearSoak', (e) => this.soaked(e)],
      ['gearSave', (e) => this.saved(e)],
      ['gearDrink', (e) => this.drank(e)],
      ['gearRecharge', (e) => this.recharged(e)],
      ['gearPulse', (e) => this.pulsed(e)],
      ['gearCrown', (e) => this.crowned(e)],
      ['ravenDive', (e) => this.dived(e)],
      ['hellfire', (e) => this.flask(e)],
      ['beltPick', () => playSfx(this.scene, 'uiMove', { volume: 0.5, minGapMs: 0 })],
      ['beltNo', () => playSfx(this.scene, 'uiError', { volume: 0.5, minGapMs: 0 })],
    ];
    for (const [k, h] of this.handlers) ev.on(k, h);
    scene.events.once('shutdown', () => { for (const [k, h] of this.handlers) ev.off(k, h); });
  }

  has(key) { return this.scene.textures.exists(key); }

  update() {
    this.drawTrader();
    this.drawCoins();
    this.drawTally();
    this.drawGear();
  }

  // ------------------------------------------------------------ the trader

  drawTrader() {
    const T = this.stage.trader;
    if (!T) return;
    const S = this.scene;
    if (!this.trader) {
      const key = this.has('shop-trader') ? 'shop-trader' : this.has('shop-trader-portrait') ? 'shop-trader-portrait' : null;
      if (!key) return;
      const img = S.add.image(T.x, T.z, key, 0).setOrigin(0.5, 1);
      const src = key === 'shop-trader' ? S.textures.getFrame('shop-trader', 0) : S.textures.get(key).getSourceImage();
      img.setScale(TRADER.height / (src.height || src.realHeight)).setFlipX(TRADER.flip);
      const shadow = S.add.ellipse(T.x, T.z, 90, 18, 0x000000, 0.4);
      this.trader = { img, shadow, strip: key === 'shop-trader' };
      this.prompt = S.add.text(0, 0, '', { fontFamily: FONT.ui, fontSize: '15px', color: '#ffe0a0', stroke: '#17100a', strokeThickness: 4 }).setOrigin(0.5, 1);
    }
    const V = this.trader;
    const y = T.z - (T.y ?? 0);
    V.img.setPosition(T.x, y).setDepth(T.z);
    V.shadow.setPosition(T.x, y).setDepth(T.z - 1);
    if (V.strip) V.img.setFrame(Math.floor(S.time.now / (1000 / TRADER.fps)) % TRADER.frames);
    // he turns to whoever is nearest
    const near = (this.stage.players ?? []).filter((p) => p.alive).sort((a, b) => Math.abs(a.x - T.x) - Math.abs(b.x - T.x))[0];
    if (near && Math.abs(near.x - T.x) > 20) V.img.setFlipX(TRADER.flip ? near.x < T.x : near.x > T.x);
    const P = this.stage.traderPrompt;
    this.prompt.setVisible(!!P).setPosition(T.x, y - TRADER.height - 8).setDepth(T.z + 100);
    if (P) this.prompt.setText(P.open ? `${says('E', 'D-PAD UP')} · TRADE` : 'NOT WITH STEEL OUT').setColor(P.open ? '#ffe0a0' : '#c09070');
  }

  // ------------------------------------------------------------ the coins

  coinTexture() {
    if (this.has('shop-coin')) return 'shop-coin';
    if (!this.has('shop-coin-plain')) {
      const g = this.scene.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x6a4a10, 1).fillCircle(16, 16, 15);
      g.fillStyle(0xe8b840, 1).fillCircle(16, 16, 12);
      g.fillStyle(0xffe890, 1).fillCircle(13, 13, 4);
      g.generateTexture('shop-coin-plain', 32, 32);
      g.destroy();
    }
    return 'shop-coin-plain';
  }

  drawCoins() {
    const S = this.scene;
    const list = this.stage.coins?.list ?? [];
    const live = new Set(list);
    const key = this.coinTexture();
    const strip = key === 'shop-coin';
    for (const c of list) {
      if (c.wait > 0) continue; // (still in the chest)
      let v = this.coinSprites.get(c);
      if (!v) {
        const K = COIN[c.kind];
        const img = S.add.image(c.x, c.z, key, 0).setOrigin(0.5, 0.94);
        const src = strip ? S.textures.getFrame(key, 0) : S.textures.get(key).getSourceImage();
        img.setScale(K.size / (src.height || src.realHeight));
        const shadow = S.add.ellipse(c.x, c.z, K.size * 0.55, K.size * 0.16, 0x000000, 0.4);
        // the gold throws a little warm light round itself
        const shine = K.shine && this.has('glow') ? S.add.image(c.x, c.z, 'glow').setTint(0xffb040).setBlendMode(Phaser.BlendModes.ADD).setScale(K.size / 26) : null;
        v = { img, shadow, shine, K };
        this.coinSprites.set(c, v);
      }
      // spinning in the air, a slow glinting turn once it lies there
      const t = c.still ? S.time.now / 110 + c.spin * 12 : S.time.now / 28 + c.spin * 12;
      if (strip) v.img.setFrame(v.K.row * COIN.frames + Math.floor(t) % COIN.frames);
      const fade = c.age > 0 && c.age > (60 * 40 - 120) ? 0.5 + 0.5 * Math.sin(c.age * 0.4) : 1;
      v.img.setPosition(c.x, c.z - c.h).setDepth(c.z + 0.5).setAlpha(fade);
      // (a glint runs over each in turn as it lies there)
      const wink = Math.max(0, Math.sin(S.time.now / 420 + c.spin * 40)) ** 8;
      v.shine?.setPosition(c.x, c.z - c.h - v.K.size * 0.45).setDepth(c.z + 0.4).setAlpha(fade * v.K.shine * (0.55 + 0.45 * wink));
      v.shadow.setPosition(c.x, c.z - (c.floor ?? 0)).setDepth(c.z - 0.5).setScale(Math.max(0.3, 1 - (c.h - (c.floor ?? 0)) / 120));
    }
    for (const [c, v] of this.coinSprites) {
      if (live.has(c)) continue;
      v.img.destroy(); v.shadow.destroy(); v.shine?.destroy();
      this.coinSprites.delete(c);
    }
  }

  spilled({ why, x, z }) {
    // a chest, a treasure, a boss: a gold flash as it bursts
    if (why !== 'chest' && why !== 'treasure' && why !== 'boss') return;
    const S = this.scene;
    S.gore?.spark(x, z, 30, 0xffd060, 18);
    if (this.has('glow')) {
      const g = S.add.image(x, z - 34, 'glow').setTint(0xffc050).setBlendMode(Phaser.BlendModes.ADD).setDepth(z + 2).setScale(0.6).setAlpha(0.9);
      S.tweens.add({ targets: g, scale: 4, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
    }
  }

  // one hits the ground: a small clink, quieter each bounce
  bounced({ coin: c }) {
    playSfx(this.scene, REC.coinDrop, { x: c, volume: Math.min(0.3, 0.06 + c.vh / 900), pitch: c.kind === 'silver' ? 200 : c.kind === 'gold' ? -100 : -700, spread: 180, minGapMs: 35 });
  }

  taken({ x, z, h, value, kind, fighter }) {
    const S = this.scene;
    const K = COIN[kind] ?? COIN.silver;
    // each coin in a row rings a step higher than the last
    const at = S.time.now;
    this.climb = at - (this.climbAt ?? -1e9) < 700 ? Math.min(this.climb + 1, CLIMB.length - 1) : 0;
    this.climbAt = at;
    playSfx(S, K.sound, { x: { x }, volume: K.vol, pitch: CLIMB[this.climb], spread: 8, minGapMs: 28 });
    if (kind === 'crown') S.gore?.spark(x, z, h + 20, 0xffd060, 5);
    // ...and flies up to the purse, which counts it as it lands (scenes/HUDScene.js flyCoin)
    const cam = S.cameras.main, hud = S.scene.get('HUD');
    if (hud?.arena === S) hud.flyCoin?.((x - cam.worldView.x) * cam.zoom, (z - h - K.size / 2 - cam.worldView.y) * cam.zoom, { value, size: K.size, row: K.row });
    // one gold number over the hero who takes them, adding up while they keep coming
    let b = this.tally;
    if (!b) {
      const t = S.add.text(x, z, '', { fontFamily: FONT.display, fontSize: '20px', color: '#ffd76a' }).setOrigin(0.5).setStroke('#1a0e04', 4);
      b = this.tally = { n: 0, t };
    }
    b.n += value; b.at = at; b.who = fighter;
    b.t.setText(`+${b.n}`);
  }

  // the number rides with him, swells with each coin, and drifts off once they stop
  drawTally() {
    const b = this.tally;
    if (!b) return;
    const since = this.scene.time.now - b.at, gone = Math.max(0, (since - 650) / 450);
    if (gone >= 1) { b.t.destroy(); this.tally = null; return; }
    b.t.setPosition(b.who.x, b.who.z - b.who.h - HERO_H - 34 - gone * 26).setDepth(b.who.z + 200).setAlpha(1 - gone).setScale(1 + 0.25 * Math.max(0, 1 - since / 140));
  }

  // ------------------------------------------------------------ the gear on the heroes

  icon(id, size, depth) {
    const S = this.scene;
    const it = SHOP_ITEM[id];
    if (this.has('shop-icons') && S.textures.get('shop-icons').has(it.icon)) {
      const img = S.add.image(0, 0, 'shop-icons', it.icon).setDepth(depth);
      img.setScale(size / S.textures.getFrame('shop-icons', it.icon).height);
      return img;
    }
    return S.add.image(0, 0, 'glow').setDepth(depth).setScale(size / 64).setTint(0xffd060);
  }

  piecesFor(f) {
    let v = this.gear.get(f);
    const g = f.stats.gear ?? {};
    const sig = Object.keys(g).sort().join(',');
    if (v && v.sig === sig) return v;
    if (v) for (const o of Object.values(v.o)) o?.destroy?.();
    const S = this.scene;
    const o = {};
    const add = Phaser.BlendModes.ADD;
    if (g.ward) o.ward = this.icon('ward', 74, 0).setAlpha(0.4).setBlendMode(add);
    if (g.pauldron) o.pauldron = S.add.image(0, 0, 'glow').setTint(0xff6a20).setBlendMode(add).setScale(0.7);
    if (g.tempest) { o.storm = [0, 1, 2].map(() => S.add.image(0, 0, 'glow').setTint(0x7ad8ff).setBlendMode(add).setScale(0.32)); o.ring = S.add.graphics(); }
    if (g.bell) o.bell = this.icon('bell', 26, 0);
    if (g.crown) { o.crown = this.icon('crown', 30, 0); o.crownGlow = S.add.image(0, 0, 'glow').setTint(0xc01810).setBlendMode(add).setScale(0.6); }
    if (g.raven) o.raven = this.has('shop-raven') ? S.add.image(0, 0, 'shop-raven', 0).setScale(RAVEN.size / S.textures.getFrame('shop-raven', 0).height) : this.icon('raven', 30, 0);
    o.iron = S.add.image(0, 0, 'glow').setTint(0xb8c8d8).setBlendMode(add).setScale(2.2).setVisible(false);
    v = { sig, o, ring: 0, dive: null };
    this.gear.set(f, v);
    return v;
  }

  drawGear() {
    const S = this.scene;
    const now = S.time.now;
    const frame = this.stage.world.frame;
    for (const f of this.stage.players ?? []) {
      if (!f.stats?.gear && !f.gear?.ironhide) { const v = this.gear.get(f); if (v) { for (const o of Object.values(v.o)) [].concat(o).forEach((x) => x?.destroy?.()); this.gear.delete(f); } continue; }
      const v = this.piecesFor(f);
      const o = v.o;
      const g = f.gear ?? {};
      const show = f.alive && !f.removeMe && this.views.get(f.id)?.sprite?.visible !== false;
      const x = f.x, base = f.z - (f.h ?? 0), d = f.z;
      const face = f.facing || 1;
      if (o.ward) o.ward.setVisible(show && g.ward !== false).setPosition(x - face * 14, base - HERO_H * 0.62 + Math.sin(now / 500) * 3).setDepth(d - 0.6).setAlpha(0.3 + 0.12 * Math.sin(now / 300));
      if (o.pauldron) o.pauldron.setVisible(show && g.pauldron !== false).setPosition(x + face * 10, base - HERO_H * 0.86).setDepth(d + 0.6).setAlpha(0.45 + 0.25 * Math.sin(now / 90) * Math.sin(now / 37));
      if (o.storm) {
        o.storm.forEach((s, i) => {
          const a = now / 420 + (i * Math.PI * 2) / 3;
          s.setVisible(show).setPosition(x + Math.cos(a) * 22, base - HERO_H - 8 + Math.sin(a) * 6).setDepth(d + (Math.sin(a) > 0 ? 0.7 : -0.7)).setAlpha(g.tempest !== false ? 0.9 : 0.35);
        });
        // the storm ring after a pulse: a crackling circle spreading on the ground
        o.ring.clear();
        if (v.ring > 0) {
          const k = 1 - v.ring / 24;
          o.ring.lineStyle(4 * (1 - k) + 1, 0x9ae8ff, 0.9 * (1 - k)).strokeEllipse(x, f.z, 40 + k * 220, 14 + k * 90);
          o.ring.setDepth(d - 1);
          v.ring--;
        }
      }
      if (o.bell) o.bell.setVisible(show && g.bell !== false).setPosition(x - face * 26, base - HERO_H - 4 + Math.sin(now / 380) * 4).setDepth(d + 0.4).setRotation(Math.sin(now / 520) * 0.15);
      if (o.crown) {
        const cy = base - HERO_H - 22 + Math.sin(now / 600) * 2;
        o.crown.setVisible(show).setPosition(x, cy).setDepth(d + 0.5);
        o.crownGlow.setVisible(show).setPosition(x, cy).setDepth(d + 0.45).setAlpha(0.35 + 0.15 * Math.sin(now / 200));
      }
      if (o.raven) {
        let rx, ry;
        if (v.dive && now < v.dive.until) {
          // the dive: out to the archer and back
          const k = 1 - (v.dive.until - now) / 900, t = k < 0.5 ? k * 2 : 2 - k * 2;
          rx = x + (v.dive.x - x) * t; ry = base - HERO_H - 30 + (v.dive.y - (base - HERO_H - 30)) * t;
          o.raven.setFlipX(v.dive.x < x === k < 0.5);
        } else {
          // circling over him, or over a hidden treasure he's near (the raven knows)
          const secret = this.secretNear(f);
          const cx = secret ? secret.x : x, cy = secret ? secret.z - (secret.y ?? 0) - 90 : base - HERO_H - 34;
          const a = now / (secret ? 380 : 700);
          rx = cx + Math.cos(a) * (secret ? 34 : 46); ry = cy + Math.sin(a * 2) * 8;
          o.raven.setFlipX(Math.sin(a) > 0);
        }
        o.raven.setVisible(show).setPosition(rx, ry).setDepth(d + 1);
        if (this.has('shop-raven')) o.raven.setFrame(Math.floor(now / 90) % RAVEN.frames);
      }
      // the Ironhide: a cold steel sheen round him while it lasts
      const iron = (g.ironhide ?? 0) > frame;
      o.iron.setVisible(show && iron).setPosition(x, base - HERO_H * 0.5).setDepth(d - 0.7).setAlpha(0.25 + 0.1 * Math.sin(now / 80));
    }
  }

  secretNear(f) {
    const R = 520;
    return this.stage.props.find((pr) => pr.secret && !pr.broken && Math.abs(pr.x - f.x) < R) ?? null;
  }

  // ------------------------------------------------------------ when a piece is spent

  burst(f, color, n = 22, h = HERO_H * 0.7) { this.scene.gore?.spark(f.x, f.z, (f.h ?? 0) + h, color, n); }

  soaked({ fighter: f, by }) {
    const S = this.scene;
    const C = { ward: 0xffe08a, pauldron: 0xff7a2a, tempest: 0x8ae0ff, ironhide: 0xd8e4f0, widow: 0x9a5ad8 }[by] ?? 0xffffff;
    this.burst(f, C, by === 'widow' ? 10 : 26);
    playSfx(S, 'block', { x: f, volume: 0.6, pitch: by === 'ward' ? 900 : by === 'ironhide' ? 300 : 500, minGapMs: 0 });
    if (by === 'tempest') { const v = this.gear.get(f); if (v) v.ring = 24; }
    if (by === 'widow') this.smokeDouble(f);
    S.cameras.main.shake?.(90, 0.004);
  }

  // Vexa's smoke double: her own pose left behind, inked violet, fading as it drifts
  smokeDouble(f) {
    const view = this.views.get(f.id)?.sprite;
    if (!view) return;
    const S = this.scene;
    const ghost = S.add.image(view.x, view.y, view.texture.key, view.frame.name).setOrigin(view.originX, view.originY)
      .setScale(view.scaleX, view.scaleY).setFlipX(view.flipX).setTintFill(0x3a1458).setAlpha(0.7).setDepth(view.depth - 1);
    S.tweens.add({ targets: ghost, alpha: 0, x: ghost.x - (f.facing || 1) * 30, scaleX: ghost.scaleX * 1.08, duration: 900, ease: 'Sine.easeOut', onComplete: () => ghost.destroy() });
  }

  saved({ fighter: f, by }) {
    const S = this.scene;
    if (by === 'bell') {
      this.burst(f, 0xffd060, 40);
      const g = S.add.graphics().setDepth(f.z + 300);
      const o = { k: 0 };
      S.tweens.add({ targets: o, k: 1, duration: 900, ease: 'Cubic.easeOut', onUpdate: () => g.clear().lineStyle(6 * (1 - o.k) + 1, 0xffd060, 1 - o.k).strokeEllipse(f.x, f.z - 50, 60 + o.k * 900, 30 + o.k * 300), onComplete: () => g.destroy() });
      playSfx(S, 'block', { x: f, volume: 0.9, pitch: 200, minGapMs: 0 });
      S.cameras.main.flash?.(200, 255, 220, 140);
    } else if (by === 'phoenix') {
      for (let i = 0; i < 3; i++) S.time.delayedCall(i * 90, () => this.burst(f, 0xff8a20, 40, 40 + i * 40));
      S.cameras.main.flash?.(260, 255, 150, 60);
      S.cameras.main.shake?.(300, 0.01);
      playSfx(S, 'block', { x: f, volume: 0.9, pitch: 150, minGapMs: 0 });
    }
  }

  // a belt potion used (combat/ShopGear.js useItem)
  drank({ fighter: f, by }) {
    const S = this.scene;
    if (by === 'blackpowder') {
      // a blinding white blast at his feet, black smoke rolling out
      S.cameras.main.flash?.(220, 255, 250, 235);
      S.cameras.main.shake?.(260, 0.012);
      this.burst(f, 0xffffff, 40, 20);
      for (let i = 0; i < 18; i++) S.gore?.spawn?.({ x: f.x + (Math.random() - 0.5) * 120, z: f.z, h: 10 + Math.random() * 60, vx: (Math.random() - 0.5) * 220, vz: 0, vh: 40 + Math.random() * 120, tint: 0x1a1a1a, scale: 0.8 + Math.random() * 0.8, decal: false, life: 50 + Math.random() * 40 });
      playSfx(S, 'block', { x: f, volume: 1, pitch: 80, minGapMs: 0 });
      return;
    }
    if (by === 'hellfire') return; // (the flask's burst: flask())
    this.burst(f, by === 'tonic' ? 0xd02a2a : 0xd8e4f0, 18);
    playSfx(S, REC.jar ?? 'block', { x: f, volume: 0.6, minGapMs: 0 });
  }

  flask({ fighter: f, x, z }) {
    const S = this.scene;
    // the flask flies in an arc from his hand and bursts where it lands
    const painted = this.has('shop-icons') && S.textures.get('shop-icons').has(SHOP_ITEM.hellfire.icon);
    const fl = painted ? S.add.image(f.x, f.z - (f.h ?? 0) - 90, 'shop-icons', SHOP_ITEM.hellfire.icon).setDepth(z + 2) : S.add.image(f.x, f.z - (f.h ?? 0) - 90, 'glow').setTint(0xff7a20).setDepth(z + 2);
    fl.setScale(22 / (fl.height || 64));
    const o = { k: 0 };
    const x0 = fl.x, y0 = fl.y;
    S.tweens.add({ targets: o, k: 1, duration: 260, onUpdate: () => { fl.setPosition(x0 + (x - x0) * o.k, y0 + (z - y0) * o.k - Math.sin(o.k * Math.PI) * 60).setRotation(o.k * 8); },
      onComplete: () => { fl.destroy(); S.gore?.spark(x, z, 10, 0xff7a20, 30); playSfx(S, 'block', { x: { x }, volume: 0.7, pitch: 200, minGapMs: 0 }); } });
  }
  recharged({ fighter: f, by }) { this.burst(f, by === 'pauldron' ? 0xff7a2a : by === 'tempest' ? 0x8ae0ff : 0xffe08a, 12); }
  pulsed({ fighter: f }) { const v = this.gear.get(f); if (v) v.ring = 24; playSfx(this.scene, 'block', { x: f, volume: 0.35, pitch: 1200, minGapMs: 0 }); }
  crowned({ fighter: f }) { this.burst(f, 0xc01810, 20, HERO_H + 20); }
  dived({ fighter: f, target }) {
    const v = this.gear.get(f);
    if (v) v.dive = { x: target.x, y: target.z - (target.h ?? 0) - 100, until: this.scene.time.now + 900 };
  }
}
