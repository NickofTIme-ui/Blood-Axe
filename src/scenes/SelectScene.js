// SelectScene.js — Character select, in a ruined cathedral. The heroes stand on stone
// pedestals as black silhouettes; the one you highlight is lit by a shaft of light from
// above, fills with colour and steps forward, and the panel below shows his portrait,
// name and stats. Built from data/characters.js, so a new character shows up here.
//
// Art (loaded in BootScene): assets/ui/select-bg.jpg (the cathedral) and
// assets/ui/hero-<id>.png (each hero, painted on black, cut out at boot). Without them it
// falls back to a plain dark hall and the in-game sprite / a placeholder figure.
//
// ←/→ (or the mouse) choose, J / Enter / (A) / click confirm, M music, Esc title.

import { sharedProgress } from '../progression/Progress.js';
import { SETTINGS } from '../config/settings.js';
import { CHARACTERS } from '../data/characters.js';
import { STAGES } from '../data/stages.js';
import { delayFor } from '../net/Session.js';
import { InputManager } from '../core/InputManager.js';
import { playMusic, toggleMute } from '../core/Music.js';
import { playSfx } from '../core/Sfx.js';
import { FONT, epicFill } from '../view/fonts.js';

// Where the pedestal tops are in the background painting (share of the screen).
const PEDESTALS = [
  { x: 0.238, y: 0.572 },
  { x: 0.507, y: 0.572 },
  { x: 0.764, y: 0.572 },
];
// The pedestal's round top as painted (an ellipse, seen from a little above), relative
// to the point the hero's feet stand on: the pool of light is drawn exactly over it.
const DISC = { dx: 2, dy: 3, w: 190, h: 22 };
// How far below the middle of the disc each hero picture's lowest point sits (px): his
// nearer foot (or a sword tip) is the lowest thing in the art, his other foot is higher.
const STAND = { warrior: 8, mage: 6, rogue: 7 };
const HERO_H = 204;        // hero height on screen (logical px)
const BAR = { w: 118, h: 8 };   // a stat bar's groove
const STATS = [              // label, how full the bar is, colour
  ['POWER', (c) => c.meleeMult / 1.4, 0xd02020],
  ['SPEED', (c) => c.walkSpeed / 230, 0xe0a020],
  ['DEFENSE', (c) => c.maxHealth / 180, 0x3a7ae0],
  ['MAGIC', (c) => c.magicMult / 1.7, 0x9a4ae0],
];

export class SelectScene extends Phaser.Scene {
  constructor() {
    super('Select');
  }

  // the painted box, busts and logo (ChatGPT, 2026-12-06; tools/cut-select-art.py). Each is
  // optional: without it the screen falls back to the drawn box / type.
  static preloadArt(load) {
    load.image('select-panel', 'assets/ui/select/panel.png');
    load.image('select-logo', 'assets/ui/select/logo.png');
    for (const id of Object.keys(CHARACTERS)) load.image(`select-portrait-${id}`, `assets/ui/select/portrait-${id}.jpg`);
  }

  // data.mode: 'solo' | 'local' (two players here: they pick one after the other) |
  // 'net' (online: each picks on his own screen; data.net = { link, index })
  init(data) {
    this.mode = data?.mode ?? 'solo';
    this.stageId = data?.stage; // (THE GALLOWS ASCENT, or the Oath Road when unset)
    this.section = data?.section; // (CONTINUE: the campaign checkpoint to start at)
    this.net = this.mode === 'net' ? data.net : null;
  }

  create() {
    this.picks = [];       // hero ids chosen so far, in player order
    this.locked = false;   // online: I've chosen, waiting for my partner
    this.partnerText = null;
    this.cameras.main.setOrigin(0, 0).setZoom(SETTINGS.renderScale ?? 1); // full resolution
    this.cameras.main.fadeIn(400, 0, 0, 0);
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    this.controls = new InputManager(this, undefined, { menu: true }); // (the D-pad moves the cursor here)
    this.ids = Object.keys(CHARACTERS);
    this.index = -1;
    this.leaving = false;

    // the hall
    if (this.textures.exists('select-bg')) {
      const src = this.textures.get('select-bg').getSourceImage();
      this.add.image(W / 2, H / 2, 'select-bg').setScale(Math.max(W / src.width, H / src.height));
      this.add.rectangle(0, 0, W, H, 0x000000, 0.25).setOrigin(0);
    } else {
      this.add.rectangle(0, 0, W, H, 0x120808).setOrigin(0);
    }

    // title: the painted THE OATHKEEPERS logo (assets/ui/select/logo.png), or set in type without it
    if (this.textures.exists('select-logo')) {
      const lg = this.textures.get('select-logo').getSourceImage();
      this.add.image(W / 2, 46, 'select-logo').setScale(Math.min(470 / lg.width, 84 / lg.height)).setOrigin(0.5);
    } else {
      const title = this.add.text(W / 2, 38, 'THE OATHKEEPERS', { fontFamily: FONT.display, fontSize: '50px' })
        .setOrigin(0.5).setStroke('#0a0000', 8);
      title.setLetterSpacing?.(4);
      epicFill(title, ['#ff7a5a', '#d0101a', '#6a0008', '#200002']);
    }
    this.sub = this.add.text(W / 2, 95, '', { fontFamily: FONT.display, fontSize: '16px' })
      .setOrigin(0.5).setStroke('#0a0705', 3);
    this.sub.setLetterSpacing?.(4);
    this.setSub(this.mode === 'local' ? 'PLAYER 1  —  CHOOSE YOUR CHAMPION' : 'CHOOSE YOUR CHAMPION');
    if (this.net) this.setupNet();

    // the shaft of light (moves to whoever's chosen)
    this.beam = this.add.image(0, 0, this.beamTex()).setOrigin(0.5, 0).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.pool = this.add.image(0, 0, this.softTex()).setTint(0xffd890).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.motes = [];
    this.moteG = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);

    this.heroes = this.ids.map((id, i) => this.makeHero(CHARACTERS[id], id, i));
    this.makePanel(W / 2, H - 70);

    this.select(this.registry.get('lastCharacterIndex') ?? 0, true);
    playMusic(this, 'title');
  }

  // ------------------------------------------------------------ heroes

  heroTexture(c, id) {
    if (this.textures.exists(`hero-${id}`)) return { key: `hero-${id}`, frame: undefined, scale: HERO_H / this.textures.get(`hero-${id}`).getSourceImage().height };
    const meta = c.sprite && this.cache.json.get(`${c.sprite}-data`);
    if (meta && this.textures.exists(c.sprite)) return { key: c.sprite, frame: 'f0', scale: (meta.portraitScale ?? 1.9) * 0.9, origin: [meta.anchorX / meta.frameWidth, meta.anchorY / meta.frameHeight] };
    // no art at all: a plain figure block in his colours
    const key = `hero-block-${id}`;
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({ add: false });
      g.fillStyle(c.look.color, 1).fillRoundedRect(10, 40, 60, 110, 10);
      g.fillStyle(c.look.skin, 1).fillCircle(40, 24, 20);
      g.generateTexture(key, 80, 150);
      g.destroy();
    }
    return { key, frame: undefined, scale: HERO_H / 150 };
  }

  makeHero(c, id, i) {
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    const ped = PEDESTALS[i] ?? { x: (i + 1) / (this.ids.length + 1), y: 0.62 };
    const x = ped.x * W;
    const y = ped.y * H;
    const t = this.heroTexture(c, id);
    const [ox, oy] = t.origin ?? [0.5, 1];
    // faint warm rim so the silhouette reads against the dark hall
    const rim = this.add.image(x, y, t.key, t.frame).setOrigin(ox, oy).setScale(t.scale * 1.025)
      .setTintFill(0x5a1810).setAlpha(0.55);
    const shadow = this.add.image(x, y, t.key, t.frame).setOrigin(ox, oy).setScale(t.scale).setTintFill(0x070304);
    const color = this.add.image(x, y, t.key, t.frame).setOrigin(ox, oy).setScale(t.scale).setAlpha(0);
    const parts = [rim, shadow, color];
    // what plants him on the stone: a soft, dark contact shadow under his feet (deepest
    // right at the boots), sitting on the pedestal top — without it a lit figure on a
    // lit disc reads as hovering
    // (soft-edged, lying flat on the disc, and never wider than the disc itself)
    const w = Math.min(rim.displayWidth * 0.8, DISC.w * 0.86);
    const ground = [this.add.image(x + DISC.dx, y + DISC.dy, this.softTex()).setDisplaySize(w, DISC.h * 0.95).setTint(0x000000).setAlpha(0.45).setDepth(1.4)];
    // the heroes are painted in perspective — one foot nearer us and lower than the
    // other — so the picture sits with its feet either side of the middle of the disc
    const stand = STAND[id] ?? 4;
    for (const p of parts) p.y += stand;
    // hover / click
    shadow.setInteractive({ useHandCursor: true, pixelPerfect: false });
    shadow.on('pointerover', () => this.select(i));
    shadow.on('pointerdown', () => { if (this.index === i) this.confirm(); else this.select(i); });
    return { id, c, x, y, footY: y + stand, scale: t.scale, parts, color, shadow, rim, ground, lit: 0 };
  }

  select(i, instant = false) {
    i = (i + this.ids.length) % this.ids.length;
    if (i === this.index) return;
    this.index = i;
    if (!instant) playSfx(this, 'swingAlt', { volume: 0.3, pitch: -700 });
    this.heroes.forEach((h, k) => {
      const on = k === i;
      this.tweens.killTweensOf(h.parts);
      this.tweens.killTweensOf(h.color);
      // chosen: steps up to the front of his pedestal — a touch bigger, growing from the
      // feet, which stay planted on the stone (only a few px forward, never off the top
      // of the disc) — and fills with colour
      this.tweens.add({
        targets: h.parts, y: h.footY, scale: (p) => (p === h.rim ? 1.025 : 1) * h.scale * (on ? 1.04 : 1),
        duration: instant ? 0 : on ? 320 : 260, ease: on ? 'Cubic.easeOut' : 'Sine.easeOut',
      });
      // his shadow goes with him, and is hard and dark under the spotlight
      this.tweens.killTweensOf(h.ground);
      for (const gnd of h.ground) {
        gnd.setDepth(on ? 4.5 : 1.4);
        this.tweens.add({ targets: gnd, alpha: on ? 0.7 : 0.45, duration: instant ? 0 : 300 });
      }
      this.tweens.add({ targets: h.color, alpha: on ? 1 : 0, duration: instant ? 0 : on ? 420 : 220 });
      this.tweens.add({ targets: h.rim, alpha: on ? 0 : 0.55, duration: instant ? 0 : 300 });
      for (const p of h.parts) p.setDepth(on ? 5 : 2);
    });
    // the light swings over
    const h = this.heroes[i];
    this.beam.setPosition(h.x, -20).setDepth(4);
    this.beam.setDisplaySize(200, h.y + 32); // (the cone lands on the pedestal top)
    this.tweens.killTweensOf([this.beam, this.pool]);
    this.beam.setAlpha(0);
    this.tweens.add({ targets: this.beam, alpha: 1, duration: instant ? 0 : 320, ease: 'Sine.easeOut' });
    // the pool of light lies ON the pedestal top (centred on it, no wider than the
    // disc), dim enough that his shadow still shows on the stone
    this.pool.setPosition(h.x + DISC.dx, h.y + DISC.dy).setDisplaySize(DISC.w, DISC.h).setDepth(3).setAlpha(0);
    this.tweens.add({ targets: this.pool, alpha: 0.5, duration: instant ? 0 : 400 });
    this.fillPanel(h);
  }

  setSub(text) {
    this.sub.setText(text);
    epicFill(this.sub, ['#fff2c8', '#d9b060', '#7a4a10']);
  }

  confirm() {
    if (this.leaving || this.locked) return;
    const h = this.heroes[this.index];
    playSfx(this, 'finisher', { volume: 0.7, pitch: -300 });
    this.cameras.main.flash(180, 255, 230, 200);
    this.tweens.add({ targets: h.parts, scale: (p) => (p === h.rim ? 1.025 : 1) * h.scale * 1.16, duration: 260, ease: 'Back.easeOut', yoyo: this.mode !== 'solo' });
    if (this.mode === 'local') {
      // two players here: one picks, then the other
      this.picks.push(h.id);
      if (this.picks.length < 2) { this.setSub('PLAYER 2  —  CHOOSE YOUR CHAMPION'); return; }
      return this.begin({ players: this.picks, mode: 'local' });
    }
    if (this.net) {
      // online: tell my partner; the host starts the game once both have chosen
      this.locked = true;
      this.picks[this.net.index] = h.id;
      this.net.link.send({ k: 'pick', id: h.id });
      this.setSub('WAITING FOR YOUR PARTNER…');
      this.tryStartNet();
      return;
    }
    this.registry.set('lastCharacterIndex', this.index);
    this.begin({ characterId: h.id });
  }

  begin(data) {
    if (this.leaving) return;
    this.leaving = true;
    let started = false;
    const go = () => {
      if (started || !this.sys.isActive()) return;
      started = true;
      this.scene.start('Arena', { ...data, stage: this.stageId, section: this.section });
    };
    this.time.delayedCall(320, () => this.cameras.main.fadeOut(420, 0, 0, 0));
    this.cameras.main.once('camerafadeoutcomplete', go);
    // (and if the fade's end never comes, the screen must not sit black: go anyway)
    setTimeout(go, 2500);
  }

  // ---- online: the two select screens talk over the link (net/Link.js)
  setupNet() {
    const { link, index } = this.net;
    // measure the round trip while they choose (the host sets the input delay from it)
    this.rtts = [];
    this.pinger = this.time.addEvent({ delay: 300, loop: true, callback: () => link.send({ k: 'ping', t: performance.now() }) });
    this.setSub(index === 0 ? 'CONNECTED  —  CHOOSE YOUR CHAMPION' : 'JOINED  —  CHOOSE YOUR CHAMPION');
    link.onData((m) => {
      if (!this.sys.isActive()) return;
      if (m.k === 'ping') { link.send({ k: 'pong', t: m.t }); return; }
      if (m.k === 'pong') { this.rtts.push(performance.now() - m.t); if (this.rtts.length > 12) this.rtts.shift(); return; }
      if (m.k === 'pick') {
        this.picks[1 - index] = m.id;
        this.callPartner(m.id);
        this.tryStartNet();
      } else if (m.k === 'start') this.startNet(m);
    });
    link.onClose(() => {
      if (!this.sys.isActive() || this.leaving) return;
      this.leaving = true;
      this.setSub('YOUR PARTNER LEFT');
      this.time.delayedCall(1400, () => this.scene.start('Title'));
    });
  }

  callPartner(id) {
    const name = CHARACTERS[id]?.name ?? id;
    this.partnerText = this.partnerText ?? this.add.text(SETTINGS.width / 2, 98, '', { fontFamily: FONT.ui, fontSize: '13px', color: '#9fd0ff' }).setOrigin(0.5).setStroke('#000000', 3);
    this.partnerText.setText(`YOUR PARTNER FIGHTS AS ${name.toUpperCase()}`);
  }

  // Host: both have picked — choose the dice and say go.
  tryStartNet() {
    if (this.net.index !== 0 || !this.picks[0] || !this.picks[1] || this.leaving) return;
    // the slowest recent round trip sets the delay (a press must arrive before it's due)
    const rtt = this.rtts.length ? Math.max(...this.rtts.slice(-8)) : null;
    const msg = { k: 'start', seed: Math.floor(Math.random() * 0xffffffff), players: [this.picks[0], this.picks[1]], game: Math.floor(Math.random() * 1e9), delay: delayFor(rtt), ...this.netStart() };
    this.net.link.send(msg);
    this.startNet(msg);
  }

  // Host: where the online game starts. The campaign, from the host's own checkpoint
  // (CONTINUE), with who he has saved so far; or the Oath Road from the Director's Cut.
  // Both machines build the level from this same message, so they start the same game.
  netStart() {
    if (this.stageId === 'oath') return { stage: 'oath', section: 0, campaign: null };
    const P = sharedProgress(this.registry);
    const at = P.campaign.at && STAGES[P.campaign.at.level] ? P.campaign.at : { level: 'village', section: 0 };
    const back = at.section > 0;
    return {
      stage: at.level, section: at.section,
      campaign: { saved: P.rescuedIds(), rescued: back ? P.rescuedIds() : undefined, lost: back ? P.lostIds() : undefined },
    };
  }

  startNet(m) {
    if (this.leaving) return;
    this.stageId = m.stage ?? 'oath'; // (the host's choice: netStart)
    this.section = m.section ?? 0;
    // (from here until the arena is up nobody is listening: the link keeps what arrives)
    this.net.link.onData(null);
    this.pinger?.remove();
    this.setSub('TO BATTLE');
    this.begin({ players: m.players, mode: 'net', seed: m.seed, net: { ...this.net, game: m.game, delay: m.delay }, netCampaign: m.campaign ?? null });
  }

  // ------------------------------------------------------------ the info panel

  makePanel(cx, cy) {
    if (this.textures.exists('select-panel')) { this.makePaintedPanel(cx); return; }
    const w = 560;
    const h = 120;
    const x0 = cx - w / 2;
    const y0 = cy - h / 2;
    const g = this.add.graphics().setDepth(8);
    g.fillStyle(0x000000, 0.55).fillRect(x0 + 4, y0 + 6, w, h);          // drop shadow
    g.fillStyle(0x120808, 0.94).fillRect(x0, y0, w, h);
    g.fillStyle(0x2a1210, 0.6).fillRect(x0 + 4, y0 + 4, w - 8, h * 0.45);
    g.lineStyle(3, 0x8a6430, 1).strokeRect(x0, y0, w, h);
    g.lineStyle(1, 0xd8b060, 0.8).strokeRect(x0 + 5, y0 + 5, w - 10, h - 10);
    for (const [px, py] of [[x0, y0], [x0 + w, y0], [x0, y0 + h], [x0 + w, y0 + h]]) {
      g.fillStyle(0x8a6430, 1).fillCircle(px, py, 7);
      g.fillStyle(0xc0161c, 1).fillCircle(px, py, 3.5);
    }
    // portrait window (left)
    const pw = 110;
    const pX = x0 + 10;
    const pY = y0 + 10;
    g.fillStyle(0x050202, 1).fillRect(pX, pY, pw, h - 20);
    g.lineStyle(2, 0x8a6430, 1).strokeRect(pX, pY, pw, h - 20);
    const maskG = this.make.graphics({ add: false }).fillRect(pX + 1, pY + 1, pw - 2, h - 22);
    this.portrait = this.add.image(pX + pw / 2, pY + h - 20, '__WHITE').setOrigin(0.5, 0.92).setDepth(9)
      .setMask(maskG.createGeometryMask());
    this.portraitGlow = this.add.ellipse(pX + pw / 2, pY + 30, 120, 90, 0xffc070, 0.18).setDepth(8.5).setBlendMode(Phaser.BlendModes.ADD);
    this.makePanelText(pX + pw + 18, y0 + 8, y0 + 42, y0 + h - 24, 200, x0 + w - 218, y0 + 16);
  }

  // The painted box (ChatGPT, 2026-12-06: assets/ui/select/, cut by tools/cut-select-art.py):
  // an iron-and-gold plaque with a square recess on the left for the hero's painted bust.
  // Numbers are in the plaque's own on-screen pixels (690 wide, crest on top).
  makePaintedPanel(cx) {
    const H = SETTINGS.height;
    const src = this.textures.get('select-panel').getSourceImage();
    const s = 690 / src.width;            // (the file is twice its on-screen size)
    const pw = 690;
    const ph = src.height * s;
    const x0 = cx - pw / 2;
    const y0 = H - 14 - ph;
    this.add.image(x0 + 5, y0 + 8, 'select-panel').setOrigin(0).setScale(s).setTintFill(0x000000).setAlpha(0.5).setDepth(7.9); // shadow
    this.add.image(x0, y0, 'select-panel').setOrigin(0).setScale(s).setDepth(8);
    // the recess (inner edge of its gold line)
    const R = { x: x0 + 19.5, y: y0 + 41, w: 111, h: 115.5 };
    this.recess = R;
    this.portrait = this.add.image(R.x + R.w / 2, R.y + R.h / 2, '__WHITE').setDepth(8.5);
    const maskG = this.make.graphics({ add: false }).fillRect(R.x, R.y, R.w, R.h);
    this.portrait.setMask(maskG.createGeometryMask());
    // a soft inner shade round the recess edge so the bust sits inside the frame
    const shade = this.add.graphics().setDepth(8.6);
    for (let i = 0; i < 6; i++) shade.lineStyle(1, 0x000000, 0.42 - i * 0.07).strokeRect(R.x + i + 0.5, R.y + i + 0.5, R.w - 2 * i - 1, R.h - 2 * i - 1);
    this.makePanelText(x0 + 150, y0 + 42, y0 + 76, y0 + 140, 262, x0 + 432, y0 + 52, true);
  }

  makePanelText(tx, nameY, descY, spellY, descW, bx, barY, painted = false) {
    this.pName = this.add.text(tx, nameY, '', { fontFamily: FONT.display, fontSize: '28px' }).setDepth(9).setStroke('#000000', 5);
    this.pDesc = this.add.text(tx, descY, '', {
      fontFamily: FONT.body, fontSize: painted ? '13px' : '14px', color: '#ece4d7', fontStyle: '500', wordWrap: { width: descW },
      lineSpacing: painted ? -2 : 0,
    }).setDepth(9).setShadow(1, 1, '#000000', 2, false, true);
    this.pSpell = this.add.text(tx, spellY, '', { fontFamily: FONT.ui, fontSize: '12px', color: '#9cc0f0' }).setDepth(9).setStroke('#000000', 3);

    // stat bars: a dark groove in a worn bronze frame, the metal in it lit along its top edge
    this.bars = STATS.map(([label, , color], k) => {
      const by = barY + k * 25;
      this.add.text(bx, by, label, { fontFamily: FONT.ui, fontSize: '13px', color: '#ecd8b0' }).setDepth(9).setStroke('#000000', 3);
      const x = bx + 84; const y = by + 4; const g = this.add.graphics().setDepth(9);
      g.fillStyle(0x000000, 0.55).fillRect(x - 3, y - 2, BAR.w + 6, BAR.h + 6);            // its shadow in the panel
      g.fillStyle(0x4a3820, 1).fillRect(x - 2, y - 2, BAR.w + 4, BAR.h + 4);               // the frame, lit above, dark below
      g.fillStyle(0x9a7a44, 1).fillRect(x - 2, y - 2, BAR.w + 4, 1).fillRect(x - 2, y - 2, 1, BAR.h + 4);
      g.fillStyle(0x0a0706, 1).fillRect(x, y, BAR.w, BAR.h);
      for (const ex of [x - 5, x + BAR.w + 1]) g.fillStyle(0x4a3820, 1).fillRect(ex, y - 3, 4, BAR.h + 6).fillStyle(0xb08c50, 1).fillRect(ex, y - 3, 4, 1); // end caps
      const fill = this.add.image(x, y, this.barTex(color)).setOrigin(0).setDepth(9.5).setDisplaySize(BAR.w, BAR.h);
      return { fill, color };
    });
  }

  // one stat bar's metal: bright along the top, deep at the foot, a tick at every tenth
  barTex(color) {
    const key = `select-bar-${color}`;
    if (this.textures.exists(key)) return key;
    const c = document.createElement('canvas'); c.width = BAR.w * 2; c.height = BAR.h * 2;
    const x = c.getContext('2d'); const C = Phaser.Display.Color.IntegerToColor(color);
    const shade = (k) => `rgb(${[C.red, C.green, C.blue].map((v) => Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)).join()})`;
    const g = x.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, shade(1.45)); g.addColorStop(0.22, shade(1.08)); g.addColorStop(0.55, shade(0.78)); g.addColorStop(1, shade(0.34));
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(0,0,0,0.35)';
    for (let i = 1; i < 10; i++) x.fillRect(Math.round(c.width * i / 10) - 1, 0, 1, c.height);
    this.textures.addCanvas(key, c);
    return key;
  }

  fillPanel(h) {
    const c = h.c;
    this.pName.setText(c.name.toUpperCase());
    epicFill(this.pName, ['#fff2c8', '#e0b060', '#7a4a10']);
    this.pDesc.setText(c.description);
    // (as he'll start this level: Rurik in level 1 has his old sword, no fire, until Brann gives him Oathkeeper)
    if (this.mode !== 'net' && this.stageId !== 'practice') { const P = sharedProgress(this.registry); P.play(this.stageId); this.shown = P.statsFor(h.id, c); } else this.shown = c; // (the practice yard: the base kit)
    const k = this.mode !== 'net' ? this.shown : c;
// (only what he really has: Rurik starts level 1 with no spell and his old sword, and the art
    // and the words beside this already show the blade he is about to be given)
    this.pSpell.setText([k.spell?.name && `SPELL: ${k.spell.name}`, k.blade && `BLADE: ${k.blade}`].filter(Boolean).join('   ·   ').toUpperCase());
    if (this.recess && this.textures.exists(`select-portrait-${h.id}`)) {
      // the painted bust fills the recess, face in the upper middle
      const R = this.recess;
      const key = `select-portrait-${h.id}`;
      const img = this.textures.get(key).getSourceImage();
      this.portrait.setTexture(key).setOrigin(0.5).setScale(Math.max(R.w / img.width, R.h / img.height) * 1.04).setAlpha(0);
      this.portrait.setPosition(R.x + R.w / 2 + 3, R.y + R.h / 2);
      this.tweens.killTweensOf(this.portrait);
      this.tweens.add({ targets: this.portrait, x: R.x + R.w / 2, duration: 320, ease: 'Cubic.easeOut' });
    } else {
      const t = this.heroTexture(c, h.id);
      const src = this.textures.get(t.key).getSourceImage();
      this.portrait.setTexture(t.key, t.frame);
      // head and shoulders: scale so the figure is ~2.2x the window's height
      const ps = (100 * 2.2) / (t.frame ? this.textures.getFrame(t.key, t.frame).height : src.height);
      this.portrait.setScale(ps).setOrigin(0.5, t.frame ? 0.55 : 0.36).setAlpha(0);
    }
    this.tweens.add({ targets: this.portrait, alpha: 1, duration: 250 });
    // the bars run up to their mark
    STATS.forEach(([, fn], k) => {
      const f = this.bars[k].fill; const n = Math.max(0.1, Math.min(1, fn(c)));
      const w = f.texture.getSourceImage().width;
      this.tweens.killTweensOf(f);
      f.shown = 0; f.setCrop(0, 0, 0, BAR.h * 2);
      this.tweens.add({ targets: f, shown: n, delay: 60 + k * 40, duration: 420, ease: 'Cubic.easeOut', onUpdate: () => f.setCrop(0, 0, w * f.shown, BAR.h * 2) });
    });
  }

  // ------------------------------------------------------------ textures

  // a soft round blob (white, fading to nothing at the rim): squashed flat it's a pool
  // of light or a contact shadow lying on the pedestal top
  softTex() {
    const key = 'selectSoft';
    if (this.textures.exists(key)) return key;
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.85, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    this.textures.addCanvas(key, cv);
    return key;
  }

  beamTex() {
    const key = 'selectBeam';
    if (this.textures.exists(key)) return key;
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 256;
    const c = cv.getContext('2d');
    // a cone: narrow at the top, wide at the floor, warm and dusty, soft edges
    for (let y = 0; y < 256; y++) {
      const t = y / 255;
      const half = 12 + t * 52;
      const g = c.createLinearGradient(64 - half, 0, 64 + half, 0);
      const a = 0.3 + 0.45 * t;
      g.addColorStop(0, 'rgba(255,220,150,0)');
      g.addColorStop(0.3, `rgba(255,226,170,${a * 0.7})`);
      g.addColorStop(0.5, `rgba(255,240,200,${a})`);
      g.addColorStop(0.7, `rgba(255,226,170,${a * 0.7})`);
      g.addColorStop(1, 'rgba(255,220,150,0)');
      c.fillStyle = g;
      c.fillRect(64 - half, y, half * 2, 1);
    }
    this.textures.addCanvas(key, cv);
    return key;
  }

  // ------------------------------------------------------------ per frame

  update() {
    const c = this.controls;
    c.tick(false);
    if (c.consume('mute')) toggleMute();
    if (this.leaving) return;
    if (c.consume('left')) this.select(this.index - 1);
    if (c.consume('right')) this.select(this.index + 1);
    if (c.consume('confirm') || c.consume('attack')) this.confirm();
    if (c.consume('menu')) {
      this.leaving = true;
      this.net?.link.close(); // (leaving an online lobby hangs up)
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Title'));
    }

    // dust drifting in the light
    const h = this.heroes[this.index];
    if (h && this.motes.length < 40 && Math.random() < 0.5) {
      this.motes.push({ x: h.x + (Math.random() - 0.5) * 120, y: Math.random() * h.y, vy: 0.08 + Math.random() * 0.2, ph: Math.random() * 6.28, t: 0, s: 0.6 + Math.random() * 1.2, hx: h.x });
    }
    const g = this.moteG.clear().setDepth(6);
    for (const m of this.motes) {
      m.t++;
      m.y += m.vy;
      m.x += Math.sin(m.ph + m.t * 0.03) * 0.15;
      const inBeam = h && Math.abs(m.hx - h.x) < 1;
      const a = Math.min(1, m.t / 40) * (inBeam ? 1 : Math.max(0, 1 - (m.fade = (m.fade ?? 0) + 0.05)));
      g.fillStyle(0xffe8c0, 0.7 * a).fillRect(m.x, m.y, m.s, m.s);
    }
    this.motes = this.motes.filter((m) => m.t < 400 && (m.fade ?? 0) < 1 && m.y < (h?.y ?? 400) + 10);
  }
}
