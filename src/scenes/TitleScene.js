// TitleScene.js — First thing on launch: THE OATHKEEPERS title screen with the title music.
//
// Nick's painting fills the screen and moves (view/TitleBackdrop.js); the gold sword logo
// stands top left, the same one the loading screen and the hero select wear, and the menu
// stacks down the dark left side under it.
// Up / down or left / right (keys, stick or D-pad) move between the buttons; Enter / J /
// Space / (A) or a click chooses. M toggles the music.
// Players see only the game. The developer modes (test mode, the Director's Cut builds)
// appear in SETTINGS once the gamepad code A B A X A B B is put in on the main menu
// (config/testMode.js DEV_CODE; the same code hides them again).

import { SETTINGS } from '../config/settings.js';
import { InputManager, realPads } from '../core/InputManager.js';
import { CheatCode } from '../core/CheatCode.js';
import { playMusic, toggleMute } from '../core/Music.js';
import { playSfx } from '../core/Sfx.js';
import { FONT, epicFill } from '../view/fonts.js';
import { TitleBackdrop, titleLogo, LOGO_X } from '../view/TitleBackdrop.js';
import { hostRoom, joinRoom, newCode } from '../net/Link.js';
import { simVersion } from '../net/Version.js';
import { STAGES } from '../data/stages.js';
import { TEST, DEV, DEV_CODE, setDevModes, toggleTestMode, showTestTag } from '../config/testMode.js';
import { sharedProgress } from '../progression/Progress.js';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(SETTINGS.renderScale ?? 1); // full resolution
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    this.controls = new InputManager(this, undefined, { menu: true }); // (the D-pad moves the cursor here)
    this.leaving = false;
    this.code = new CheatCode(DEV_CODE);
    this.codePrev = {};
    this.padPick = null; // a gamepad A / X waiting a moment, in case it is the code's start
    this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0);

    if (this.textures.exists('cover')) {
      this.cover = new TitleBackdrop(this).setAlpha(0);
      this.tweens.add({ targets: this.cover.img, alpha: 1, duration: 1200, ease: 'Sine.easeIn' });
      const logo = titleLogo(this, LOGO_X, 118, 282);
      if (logo) this.tweens.add({ targets: logo.setAlpha(0), alpha: 1, delay: 500, duration: 1100, ease: 'Sine.easeOut' });
    } else {
      // no cover art (it failed to load): the name on black, so the game still starts
      const t = this.add.text(136, 110, 'THE\nOATHKEEPERS', { fontFamily: FONT.display, fontSize: '40px', align: 'center' })
        .setOrigin(0.5).setStroke('#0a0000', 7);
      epicFill(t, ['#ff7a5a', '#d0101a', '#6a0008', '#200002']);
    }

    this.lobby = null;
    this.makeButtons(H - 44);
    this.events.once('shutdown', () => { if (this.lobby) { this.lobby.job?.cancel(); this.input.keyboard.off('keydown', this.lobby.onKey); this.lobby = null; } });

    // browsers keep sound off until the first key or click: say so until it's on
    this.soundHint = this.add.text(LOGO_X, H - 14, 'press any key or click for sound', {
      fontFamily: FONT.ui, fontSize: '11px', color: '#b8a890',
    }).setOrigin(0.5).setAlpha(0).setStroke('#000000', 3);
    if (this.sound.locked) this.tweens.add({ targets: this.soundHint, alpha: 0.75, delay: 2200, duration: 800 });

    playMusic(this, 'title');
  }

  // One menu button. Returns { c, glow, plate, label, sub }. `sub` is an optional small
  // second line under the label (CONTINUE shows where the save is), shrunk to fit.
  makeButton(x, y, text, w, onClick, delay = 1500, { h = 46, size = 22, sub = null } = {}) {
    const c = this.add.container(x, y).setAlpha(0).setSize(w, h);
    // (the red glow shows only behind the chosen button: pick() turns it on)
    const glow = this.add.rectangle(0, 0, w + 10, h + 10, 0xc0161c, 0.35).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    const plate = this.add.rectangle(0, 0, w, h, 0x120404, 0.9).setStrokeStyle(2, 0xb08a4a);
    const inner = this.add.rectangle(0, 0, w - 8, h - 8).setStrokeStyle(1, 0x5a3a20);
    const label = this.add.text(0, sub ? -7 : 1, text, {
      fontFamily: FONT.display, fontSize: `${size}px`, align: 'center',
    }).setOrigin(0.5).setStroke('#0a0000', 5);
    label.setLetterSpacing?.(2);
    for (let fs = size; fs > 12 && label.width > w - 22; fs--) label.setFontSize(fs); // (long labels fit their plate)
    epicFill(label, ['#fff2c8', '#e0b060', '#7a4a10']);
    c.add([glow, plate, inner, label]);
    const btn = { c, glow, plate, inner, label, w };
    if (sub) {
      btn.sub = this.add.text(0, h / 2 - 11, sub, {
        fontFamily: FONT.ui, fontSize: '11px', color: '#d8c8a8', align: 'center',
      }).setOrigin(0.5).setStroke('#000000', 3);
      for (let fs = 11; fs > 8 && btn.sub.width > w - 18; fs--) btn.sub.setFontSize(fs);
      c.add(btn.sub);
    }
    this.tweens.add({ targets: c, alpha: 1, delay, duration: 700, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: glow, alpha: { from: 0.15, to: 0.5 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // (a sized container's hit area is measured from its top-left corner)
    c.setInteractive({ hitArea: new Phaser.Geom.Rectangle(0, 0, w, h), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true });
    c.on('pointerdown', () => { if (c.alpha > 0.5 && !this.lobby) onClick(); });
    return btn;
  }

  // The menu. MAIN: the campaign, big and first (CONTINUE from its last checkpoint once
  // it has been started), then a new campaign, two players, online co-op and SETTINGS.
  // SETTINGS ('cut'): the practice yard, test mode, the director's cut builds — the Oath
  // Road (the first stage, one or two players or online) and THE GALLOWS ASCENT (the
  // platforming slice, data/stageGallows.js) — and RESET HERO LEVEL (Progress.resetLevel).
  makeButtons(y, page = 'main', delay = 1500) {
    const W = SETTINGS.width;
    for (const b of this.buttons ?? []) b.c.destroy();
    this.cutTitle?.destroy(); this.cutTitle = null;
    this.cutDim?.destroy(); this.cutDim = null;
    this.page = page;
    const P = sharedProgress(this.registry);
    const at = P.campaign.at;
    const resume = at && STAGES[at.level] ? at : null;
    const entries = []; // [x, y, label, width, act, options]
    if (page === 'main') {
      // the left column under the logo. CONTINUE is the tall one and says where the save is on its second
      // line, so nothing sits on top of it; the rest are evenly spaced with room between.
      const x = LOGO_X;
      const bw = 226;
      const opts = { h: 32, size: 16 };
      const gap = 38;
      let y0 = 286;
      if (resume) {
        const D = STAGES[resume.level];
        const part = resume.section > 0 ? D.sections[resume.section]?.name : '';
        const sub = `${D.chapter}.  ${D.name}${part ? `  ·  ${part}` : ''}`;
        entries.push([x, y0, 'CONTINUE', bw, () => this.go('solo', null, resume.level, resume.section), { h: 48, size: 21, sub }]);
        y0 += 48 / 2 + 12 + 32 / 2;
        entries.push([x, y0, 'NEW CAMPAIGN', bw, () => this.go('solo', null, 'village'), opts]);
      } else {
        entries.push([x, y0, 'BEGIN CAMPAIGN', bw, () => this.go('solo', null, 'village'), { h: 48, size: 20 }]);
        y0 += 48 / 2 + 12 + 32 / 2 - gap;
      }
      const at0 = y0 + gap;
      const rest = [
        // (two players carry on from the same checkpoint)
        ['2 PLAYERS', () => this.go('local', null, resume?.level ?? 'village', resume?.section)],
        // (online plays the campaign too, from the host's checkpoint: SelectScene.tryStartNet)
        ['ONLINE CO-OP', () => this.openLobby()],
        // TRAINING: every move of the hero you pick, in three quick chapters (data/tutorial.js)
        ['TRAINING', () => this.go('solo', null, 'practice')],
        // SETTINGS: the practice yard, test mode, the director's cut builds, reset level
        ['SETTINGS', () => this.openCut()],
      ];
      rest.forEach(([label, act], i) => entries.push([x, at0 + i * gap, label, bw, act, opts]));
    } else {
      // one dark board over the whole screen (the painting shows faintly through), a gold
      // frame, and the buttons. Players: PRACTICE and RESET HERO LEVEL. With the developer
      // code in (DEV.on): test mode and the Director's Cut builds too, on a two-column grid.
      const H = SETTINGS.height;
      const cx = W / 2;
      const o = { h: 38, size: 17 };
      const dev = DEV.on;
      const boardH = dev ? 470 : 300;
      const top = H / 2 - boardH / 2;
      const parts = [
        this.add.rectangle(0, 0, W, H, 0x050000, 0.86).setOrigin(0),
        this.add.rectangle(cx, H / 2, 700, boardH, 0x0c0303, 0.9).setStrokeStyle(2, 0xb08a4a),
        this.add.rectangle(cx, H / 2, 690, boardH - 10).setStrokeStyle(1, 0x5a3a20),
        this.add.rectangle(cx, top + 70, 260, 2, 0xc0161c, 0.9),
      ];
      if (dev) parts.push(this.add.text(cx, 220, "DIRECTOR'S CUT  ·  THE EARLIER BUILDS", { fontFamily: FONT.ui, fontSize: '13px', color: '#c8a878' })
        .setOrigin(0.5).setStroke('#000000', 3));
      this.cutDim = this.add.container(0, 0, parts);
      this.cutTitle = this.add.text(cx, top + 42, 'SETTINGS', { fontFamily: FONT.display, fontSize: '30px' })
        .setOrigin(0.5).setStroke('#0a0000', 6);
      this.cutTitle.setLetterSpacing?.(3);
      epicFill(this.cutTitle, ['#fff2c8', '#e0b060', '#7a4a10']);
      // THE PRACTICE YARD: every move, one at a time (data/stagePractice.js)
      const practice = () => this.go('solo', null, 'practice');
      if (dev) {
        const L = cx - 160;
        const R = cx + 160;
        const bw2 = 300;
        entries.push([L, 160, 'TRAINING', bw2, practice, o]);
        entries.push([R, 160, this.testText(), bw2, () => this.toggleTest(), o, 'test']);
        // the DIRECTOR'S CUT: the earlier builds
        entries.push([L, 258, 'THE OATH ROAD', bw2, () => this.go('solo'), o]);
        entries.push([R, 258, 'OATH ROAD: 2 PLAYERS', bw2, () => this.go('local'), o]);
        entries.push([L, 308, 'OATH ROAD: ONLINE', bw2, () => this.openLobby('oath'), o]);
        entries.push([R, 308, 'THE GALLOWS ASCENT', bw2, () => this.go('solo', null, 'gallows'), o]);
        entries.push([cx, 376, this.resetText(), 380, () => this.resetLevel(), o, 'reset']);
        entries.push([cx, 446, 'BACK', 200, () => this.closeCut(), o]);
      } else {
        entries.push([cx, top + 115, 'TRAINING', 380, practice, o]);
        entries.push([cx, top + 165, this.resetText(), 380, () => this.resetLevel(), o, 'reset']);
        entries.push([cx, top + 245, 'BACK', 200, () => this.closeCut(), o]);
      }
    }
    this.resetBtn = null;
    this.testBtn = null;
    this.buttons = entries.map(([x, by, label, w, act, opts, role], i) => {
      const b = this.makeButton(x, by, label, w, act, delay + i * 80, opts);
      b.act = act;
      b.c.on('pointerover', () => this.pick(i));
      if (role === 'reset') this.resetBtn = b;
      if (role === 'test') this.testBtn = b;
      return b;
    });
    this.button = this.buttons[0];
    showTestTag();
    this.armedReset = false;
    this.pick(0);
  }

  // TEST MODE (config/testMode.js): can't die, full mana, keys to skip levels. Remembered.
  testText() { return `TEST MODE:  ${TEST.on ? 'ON' : 'OFF'}`; }

  toggleTest() {
    const b = this.testBtn;
    if (this.buttons[this.picked] !== b) this.pick(this.buttons.indexOf(b)); // (clicked)
    toggleTestMode();
    playSfx(this, TEST.on ? 'finisher' : 'block', { volume: 0.5, pitch: TEST.on ? 200 : -400 });
    b.label.setText(this.testText());
  }

  resetText() { return `RESET HERO LEVEL  (LV ${sharedProgress(this.registry).level})`; }

  openCut() {
    if (this.leaving) return;
    playSfx(this, 'swingAlt', { volume: 0.4, pitch: 200 });
    this.makeButtons(SETTINGS.height - 44, 'cut', 0);
  }

  closeCut() {
    playSfx(this, 'swingAlt', { volume: 0.4, pitch: -200 });
    this.makeButtons(SETTINGS.height - 44, 'main', 0);
    this.pick(this.buttons.length - 1); // (back on the SETTINGS button)
  }

  // RESET HERO LEVEL: press once to arm it, again to do it. Blood, skill picks and the
  // one-off point milestones go back to the start (Progress.resetLevel); the campaign's
  // place, the villagers and the trophies stay.
  resetLevel() {
    const b = this.resetBtn;
    if (this.buttons[this.picked] !== b) this.pick(this.buttons.indexOf(b)); // (clicked)
    const P = sharedProgress(this.registry);
    if (!this.armedReset) {
      this.armedReset = true;
      b.label.setText(`SURE? LV ${P.level} → LV 1`);
      playSfx(this, 'block', { volume: 0.5, pitch: -400 });
      return;
    }
    P.resetLevel();
    this.armedReset = false;
    playSfx(this, 'finisher', { volume: 0.5, pitch: -300 });
    b.label.setText(`DONE: LV ${P.level}, ${P.earned} SKILL POINT${P.earned === 1 ? '' : 'S'}`);
  }

  // The button the keys and the gamepad are on (left / right to move, confirm to choose).
  pick(i) {
    const n = this.buttons.length;
    this.picked = ((i % n) + n) % n;
    // (moving off an armed RESET HERO LEVEL disarms it)
    if (this.armedReset && this.buttons[this.picked] !== this.resetBtn) {
      this.armedReset = false;
      this.resetBtn.label.setText(this.resetText());
    }
    this.buttons.forEach((b, k) => {
      const on = k === this.picked;
      b.plate.setStrokeStyle(on ? 3 : 2, on ? 0xffd070 : 0x8a6a3a);
      b.plate.setFillStyle(on ? 0x2a0808 : 0x120404, on ? 0.95 : 0.82);
      b.inner.setStrokeStyle(1, on ? 0xb08a4a : 0x4a2e18);
      b.label.setAlpha(on ? 1 : 0.82);
      b.glow.setVisible(on);
      b.c.setScale(on ? 1.04 : 1);
    });
  }

  // The gamepad's A, B and X as they go down this frame, fed to the developer code.
  // Returns true when the code is complete.
  readCode() {
    const pads = realPads();
    const now = this.time.now;
    let done = false;
    for (const [btn, i] of [['A', 0], ['B', 1], ['X', 2]]) {
      const down = pads.some((p) => p.buttons[i]?.pressed);
      if (down && !this.codePrev[btn] && this.code.push(btn, now)) done = true;
      this.codePrev[btn] = down;
    }
    return done;
  }

  // The developer code: show (or hide) test mode and the Director's Cut in SETTINGS.
  toggleDevModes() {
    const on = setDevModes(!DEV.on);
    showTestTag();
    playSfx(this, on ? 'finisher' : 'block', { volume: 0.6, pitch: on ? 200 : -400 });
    const W = SETTINGS.width;
    const t = this.add.text(W / 2, SETTINGS.height / 2, on ? 'DEVELOPER MODES UNLOCKED' : 'DEVELOPER MODES HIDDEN', {
      fontFamily: FONT.display, fontSize: '28px',
    }).setOrigin(0.5).setStroke('#0a0000', 6).setDepth(200);
    epicFill(t, ['#fff2c8', '#e0b060', '#7a4a10']);
    this.tweens.add({ targets: t, alpha: { from: 1, to: 0 }, delay: 1300, duration: 600, onComplete: () => t.destroy() });
  }

  // The same for the two choices of the online menu.
  lobbyPick(i) {
    const L = this.lobby;
    L.picked = ((i % 2) + 2) % 2;
    L.host.setAlpha(L.picked === 0 ? 1 : 0.6);
    L.join.setAlpha(L.picked === 1 ? 1 : 0.6);
  }

  go(mode = 'solo', net = null, stage = undefined, section = undefined) {
    // (not before the buttons are shown — except when a friend has just connected)
    if (this.leaving || (mode !== 'net' && this.button.c.alpha < 0.5)) return;
    this.leaving = true;
    playSfx(this, 'swingAlt', { volume: 0.5, pitch: -300 });
    this.cameras.main.fadeOut(450, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Select', { mode, net, stage, section }));
  }

  // ------------------------------------------------------------ online lobby
  // HOST shows a 4-letter room code to read out to your friend; JOIN is where they type
  // it. Once the two browsers are connected (net/Link.js) both go on to pick a hero.

  // stage: 'oath' for the Director's Cut's Oath Road; unset = the campaign (the host's
  // checkpoint decides where: SelectScene.tryStartNet). Only the host's choice counts.
  openLobby(stage = undefined) {
    if (this.leaving || this.lobby) return;
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    const L = this.lobby = { state: 'menu', code: '', job: null, stage };
    L.dim = this.add.rectangle(0, 0, W, H, 0x050000, 0.82).setOrigin(0).setDepth(100).setInteractive();
    L.title = this.add.text(W / 2, H * 0.2, 'ONLINE CO-OP', { fontFamily: FONT.display, fontSize: '44px' }).setOrigin(0.5).setStroke('#0a0000', 7).setDepth(101);
    epicFill(L.title, ['#ff7a5a', '#d0101a', '#5a0006']);
    L.body = this.add.text(W / 2, H * 0.47, '', { fontFamily: FONT.ui, fontSize: '20px', color: '#f0e0c0', align: 'center', lineSpacing: 12 }).setOrigin(0.5).setStroke('#000000', 4).setDepth(101);
    L.big = this.add.text(W / 2, H * 0.47, '', { fontFamily: FONT.display, fontSize: '72px' }).setOrigin(0.5).setStroke('#0a0000', 8).setDepth(101);
    L.note = this.add.text(W / 2, H * 0.78, '', { fontFamily: FONT.body, fontSize: '16px', color: '#cdb391', align: 'center', lineSpacing: 6 }).setOrigin(0.5).setStroke('#000000', 3).setDepth(101);
    L.host = this.lobbyButton(W / 2 - 150, H * 0.47, 'HOST A GAME', () => this.lobbyHost());
    L.join = this.lobbyButton(W / 2 + 150, H * 0.47, 'JOIN A GAME', () => this.lobbyJoin());
    L.onKey = (e) => this.lobbyKey(e);
    this.input.keyboard.on('keydown', L.onKey);
    this.lobbyShow('menu');
    this.lobbyPick(0);
  }

  lobbyButton(x, y, text, onClick) {
    const t = this.add.text(x, y, text, { fontFamily: FONT.display, fontSize: '24px', backgroundColor: '#1a0808', padding: { x: 16, y: 10 } })
      .setOrigin(0.5).setStroke('#0a0000', 4).setDepth(102).setInteractive({ useHandCursor: true });
    epicFill(t, ['#fff2c8', '#e0b060', '#7a4a10']);
    t.on('pointerdown', onClick);
    return t;
  }

  lobbyShow(state, text = '') {
    const L = this.lobby;
    L.state = state;
    const menu = state === 'menu';
    L.host.setVisible(menu); L.join.setVisible(menu);
    L.big.setText(''); L.body.setText('');
    if (menu) L.note.setText(`One of you hosts and reads out the room code; the other joins with it.\nTyping a room code needs the keyboard.\n\nversion ${simVersion()}`);
    else if (state === 'opening') { L.body.setText('Opening a room…'); L.note.setText('Esc  cancel'); }
    else if (state === 'hosting') {
      L.big.setText(L.code); epicFill(L.big, ['#fff6c8', '#f0c050', '#a06010']);
      L.note.setText(L.trouble
        ? `${L.trouble}\nThe room is still open, so they can try again.      Esc  cancel`
        : `ROOM CODE — tell your friend, then wait here.\nThey choose ONLINE CO-OP → JOIN A GAME and type it in.\nversion ${simVersion()}      Esc  cancel`);
      L.note.setColor(L.trouble ? '#ff9a7a' : '#cdb391');
    } else if (state === 'typing') {
      L.big.setText((L.code + '____').slice(0, 4).split('').join(' ')); epicFill(L.big, ['#fff6c8', '#f0c050', '#a06010']);
      L.note.setText('Type the 4-letter room code your friend gave you.\nBackspace  correct      Esc  back');
    } else if (state === 'joining') { L.body.setText(`Joining ${L.code}…`); L.note.setText('Esc  cancel'); }
    else if (state === 'error') { L.body.setText(text); L.note.setText('Enter / Esc  back'); }
    if (state !== 'hosting') L.note.setColor('#cdb391');
  }

  lobbyHost() {
    const L = this.lobby;
    L.code = newCode();
    this.lobbyShow('opening');
    L.trouble = '';
    L.job = hostRoom(
      L.code,
      () => { if (this.lobby === L && L.state === 'opening') this.lobbyShow('hosting'); },
      // (a friend found the room but couldn't connect: say so, and keep the room open)
      (msg) => { if (this.lobby === L && L.state === 'hosting') { L.trouble = msg; this.lobbyShow('hosting'); } },
    );
    L.job.link.then((link) => this.lobbyConnected(L, link, 0), (err) => this.lobbyFailed(L, err));
  }

  lobbyJoin() {
    this.lobby.code = '';
    this.lobbyShow('typing');
  }

  lobbyConnected(L, link, index) {
    if (this.lobby !== L) { link.close(); return; } // (cancelled meanwhile)
    L.job = null;
    playSfx(this, 'finisher', { volume: 0.6, pitch: -200 });
    this.closeLobby();
    this.go('net', { link, index }, L.stage);
  }

  lobbyFailed(L, err) {
    if (this.lobby !== L || err.message === 'cancelled') return;
    L.job = null;
    this.lobbyShow('error', err.message);
  }

  lobbyKey(e) {
    const L = this.lobby;
    if (!L) return;
    const k = e.key;
    if (k === 'Escape') {
      L.job?.cancel(); L.job = null;
      if (L.state === 'menu') this.closeLobby(); else this.lobbyShow('menu');
      return;
    }
    if (L.state === 'menu') {
      if (k === 'h' || k === 'H') this.lobbyHost();
      else if (k === 'j' || k === 'J') this.lobbyJoin();
    } else if (L.state === 'typing') {
      if (k === 'Backspace') L.code = L.code.slice(0, -1);
      else if (/^[a-zA-Z]$/.test(k) && L.code.length < 4) L.code += k.toUpperCase();
      this.lobbyShow('typing');
      if (L.code.length === 4) {
        this.lobbyShow('joining');
        L.job = joinRoom(L.code);
        L.job.link.then((link) => this.lobbyConnected(L, link, 1), (err) => this.lobbyFailed(L, err));
      }
    } else if (L.state === 'error' && k === 'Enter') this.lobbyShow('menu');
  }

  closeLobby() {
    const L = this.lobby;
    if (!L) return;
    this.input.keyboard.off('keydown', L.onKey);
    for (const o of [L.dim, L.title, L.body, L.big, L.note, L.host, L.join]) o.destroy();
    this.lobby = null;
    this.lobbyClosedAt = this.time.now;
  }

  update() {
    const c = this.controls;
    c.tick(false);
    if (c.consume('mute')) toggleMute();
    // (while the online menu is up the keys belong to it — J is "join" there)
    const step = (c.consume('right') ? 1 : 0) - (c.consume('left') ? 1 : 0);
    const L = this.lobby;
    if (L) {
      // the gamepad in the online menu: left / right, A to choose, B to go back (the
      // keyboard has its own letters there, lobbyKey — J is "join", so no confirm keys)
      const pad = (a) => !!c.padPrev[a]; // (held on a gamepad this frame)
      if (L.state === 'menu' && step) this.lobbyPick((L.picked ?? 0) + step);
      const ok = (c.consume('confirm') || c.consume('attack')) && (pad('confirm') || pad('attack'));
      if (c.consume('dodge') && pad('dodge')) this.lobbyKey({ key: 'Escape' });
      else if (ok) {
        if (L.state === 'menu') { if (L.picked === 1) this.lobbyJoin(); else this.lobbyHost(); }
        else if (L.state === 'error') this.lobbyShow('menu');
      }
    } else if (this.time.now - (this.lobbyClosedAt ?? -999) < 300) { c.consume('confirm'); c.consume('attack'); }
    else {
      // (up / down step through the buttons too: the menu is in rows)
      const row = (c.consume('down') ? 1 : 0) - (c.consume('up') ? 1 : 0);
      if (step || row) { this.pick(this.picked + step + row); this.padPick = null; }
      const codeDone = this.page === 'main' && !this.leaving && this.readCode();
      const ok = c.consume('confirm') || c.consume('attack');
      if (codeDone) { this.padPick = null; this.toggleDevModes(); }
      else if (ok) {
        // (a gamepad A / X on the main menu waits a moment: if B or X follows quickly it
        // is the developer code being put in, not a choice. Keys and clicks don't wait.)
        const pad = c.padPrev.confirm || c.padPrev.attack;
        if (pad && this.page === 'main') this.padPick = { i: this.picked, at: this.time.now + 260, presses: this.code.presses };
        else this.buttons[this.picked].act();
      } else if (this.padPick && this.time.now >= this.padPick.at) {
        const P = this.padPick;
        this.padPick = null;
        if (this.code.presses === P.presses && P.i === this.picked) this.buttons[this.picked].act();
      } else if (this.page === 'cut' && (c.consume('back') || c.consume('dodge'))) this.closeCut();
    }
    if (!this.sound.locked && this.soundHint.alpha > 0) this.soundHint.setAlpha(Math.max(0, this.soundHint.alpha - 0.05));
  }
}
