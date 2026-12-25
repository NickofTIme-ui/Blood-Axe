// HUDScene.js — Everything drawn on top of the arena, kept OFF the action:
//
//   top-left       the hero's knight-armour health / stamina / magic bars (view/hudArt.js)
//   top-centre     the call-out banner (WAVE 2, GO, SAVED, boss names: view/CalloutBanner.js)
//   top-right      the combo counter and style rank
//   bottom strip   name + health of every enemy currently on screen
//
// The plain readouts (where you are, the objective, kills, secrets, level, gore) are not on
// screen in play: they're on the pause screen (pauseInfo, view/PauseMenu.js; Nick, 2026-10-25:
// "everything except the health, stamina and magic bars goes, show it when you pause").
//
// Nothing is written over the fighters themselves. ArenaScene sends call-outs with
// `arena.callout(text, colour)`.
//
// Runs as its own scene so camera shake and zoom never move the HUD.

import { GUARD, guardLeft } from '../config/guardFeel.js';
import { SETTINGS } from '../config/settings.js';
import { HUD_ART } from '../view/hudArt.js';
import { says } from '../core/device.js';
import { FONT, epicFill } from '../view/fonts.js';
import { DeathScreen } from '../view/DeathScreen.js';
import { StyleMeter } from '../view/StyleMeter.js';
import { DialogueBox } from '../view/DialogueBox.js';
import { PauseMenu } from '../view/PauseMenu.js';
import { AbilityNotice } from '../view/AbilityNotice.js';
import { CalloutBanner } from '../view/CalloutBanner.js';
import { TutorialCard } from '../view/TutorialCard.js';
import { RankStamp } from '../view/RankStamp.js';
import { levelRank } from '../progression/LevelRank.js';
import { DAMAGE_FEEL } from '../config/damageFeel.js';
import { breakawayCost } from '../combat/Vitality.js';

// each hero's row of five faces in assets/ui/hud-hurt.webp
const HURT_ROW = { warrior: 0, rogue: 1, mage: 2 };

const SERIF = FONT.ui;

const MAX_ENEMY_BARS = 4;


export class HUDScene extends Phaser.Scene {
  constructor() {
    super('HUD');
  }

  init(data) {
    this.arena = data.arena;
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(SETTINGS.renderScale ?? 1); // draw at full resolution
    // my hero's bars top-left; in co-op my partner's top-right
    const p = this.arena.player;
    const first = this.children.list.length;
    this.barSets = [{ p, bars: this.makePlayerBars(p, 6) }];
    const mate = this.arena.players.find((q) => q !== p);
    if (mate) this.barSets.push({ p: mate, bars: this.makePlayerBars(mate, SETTINGS.width - (HUD_ART.width ?? 290) - 10 - (this.textures.exists('hud-hurt') ? DAMAGE_FEEL.portrait.size + 8 : 0)) });
    this.bars = this.barSets[0].bars;
    // a hero hit: his bars jolt (combat/Vitality.js heroHurt)
    this.onHeroHurt = (e) => { const set = this.barSets.find((b) => b.p === e.fighter); if (set) this.barsHurt(set, e.share); };
    this.arena.world.events.on('heroHurt', this.onHeroHurt);
    this.events.once('shutdown', () => this.arena.world?.events?.off?.('heroHurt', this.onHeroHurt));
    this.downText = this.add.text(SETTINGS.width / 2, SETTINGS.height * 0.3, '', { fontFamily: FONT.display, fontSize: '26px', align: 'center' })
      .setOrigin(0.5).setStroke('#0a0000', 6).setDepth(40);
    this.waitText = this.add.text(SETTINGS.width / 2, SETTINGS.height - 40, '', { fontFamily: FONT.ui, fontSize: '14px', color: '#e0c080' })
      .setOrigin(0.5).setStroke('#000000', 4).setDepth(40);

    const style = { fontFamily: FONT.ui, fontSize: '13px', color: '#d9c7a3', fontStyle: 'normal' };
    // the combo counter and style rank (combat/Style.js), right side (under my partner's bars)
    this.styleMeter = new StyleMeter(this, SETTINGS.width - 14, mate ? 92 : 12);
    this.debugText = this.add.text(12, 112, '', { ...style, fontFamily: 'monospace', fontStyle: '', fontSize: '11px', color: '#7fffa0' });

    // THE CHROME: the bars and the style meter.
    // It stays down through the level's opening scene (stage/VillageOpening.js) and comes up
    // as the fight starts (Nick, 2026-10-23).
    const chrome = this.children.list.slice(first).filter((o) => o !== this.downText && o !== this.waitText);

    // call-out banner (top centre)
    this.banner = new CalloutBanner(this, SETTINGS.width / 2, 36); // (view/CalloutBanner.js)
    this.abilityNotice = new AbilityNotice(this); // NEW ABILITY plaque (arena.newAbility)
    // THE PRACTICE YARD: the move to try and its buttons (view/TutorialCard.js)
    this.tutorialCard = this.arena.stageData?.practice ? new TutorialCard(this, this.arena) : null;
    this.death = null; // the YOU DIED sequence (view/DeathScreen.js)
    this.pauseUi = null;

    this.enemyBars = [];
    this.focusId = null;
    this.makeStageHud();
    this.chrome = this.add.container(0, 0, chrome);
    this.chromeHidden = !!this.arena.stage?.opening?.active;
    this.chrome.setAlpha(this.chromeHidden ? 0 : 1);
    const ev = this.arena.world.events;
    this.onWave = (n) => this.callout(`WAVE ${n}`, '#e0c080', 30);
    // (the hangman's about to drop Irvolino, stage/MillRescue.js: his clock jolts)
    this.onMillWarning = () => { if (this.rescueAlert) this.rescueAlert.jolt = this.time.now; };
    ev.on('millWarning', this.onMillWarning);
    this.onHit = (e) => { if (e.attacker === this.arena.player && e.defender.team === 'enemy') this.focusId = e.defender.id; };
    ev.on('wave', this.onWave);
    ev.on('hit', this.onHit);
    this.events.once('shutdown', () => { ev.off('wave', this.onWave); ev.off('hit', this.onHit); ev.off('millWarning', this.onMillWarning); });
  }

  // ------------------------------------------------------------ the stage

  makeStageHud() {
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    // the objective (and how, if the section teaches something): shown on the pause screen
    this.objective = '';
    // GO → at the right edge, pulsing, while the way on is open
    this.go = this.add.text(W - 24, H / 2 - 20, 'GO\n→', { fontFamily: FONT.display, fontSize: '40px', align: 'center' })
      .setOrigin(1, 0.5).setStroke('#000000', 6).setVisible(false);
    epicFill(this.go, ['#fff2b0', '#e0a530', '#6a3c08']);
    // section title card (big, centre, fades)
    this.card = this.add.text(W / 2, H * 0.36, '', { fontFamily: FONT.display, fontSize: '46px', align: 'center' })
      .setOrigin(0.5).setStroke('#0a0000', 7).setAlpha(0).setDepth(50);
    this.card.setLetterSpacing?.(4);
    this.cardSub = this.add.text(W / 2, H * 0.36 + 42, '', { fontFamily: FONT.ui, fontSize: '16px', color: '#d8c8a8', align: 'center' })
      .setOrigin(0.5).setStroke('#000000', 4).setAlpha(0).setDepth(50);
    this.cardSub.setLetterSpacing?.(3);
    // over a campaign level's first card: which chapter of the story this is (CHAPTER II  ·  GALLOWS WOOD)
    this.cardTop = this.add.text(W / 2, H * 0.36 - 46, '', { fontFamily: FONT.display, fontSize: '18px', color: '#e8d8b8', align: 'center' })
      .setOrigin(0.5).setStroke('#000000', 5).setAlpha(0).setDepth(50);
    this.cardTop.setLetterSpacing?.(6);
    // boss bar (top centre, under the call-out banner)
    this.bossUi = null;
    this.makeRescueAlert();
    this.makeTally();
    this.makeDialogue();
    // the stage may already be under way (the HUD starts a frame after the arena)
    const st = this.arena.stage;
    if (st?.section) this.sectionCard(st.index, st.section);
    if (st?.boss?.alive) this.showBoss(st.boss);
    if (this.arena.paused) this.showPause(true);
  }

  // ------------------------------------------------------------ the execution and the barn

  // THE HANGMAN'S CLOCK (stage/MillRescue.js): top centre, under the call-out banner, while
  // Irvolino's life is on the rope: what to do and how long the rope has left. It runs down
  // only while the hangman's at the lever (Nick, 2026-10-23: warn the player he's about to
  // kill the hostage unless he's stopped).
  makeRescueAlert() {
    const W = SETTINGS.width;
    if (this.textures.exists('executioner-banner')) {
      // the painted plaque (assets/ui/executioner-banner.png, ChatGPT 2026-10-24, in the pause
      // frame's iron and bronze, noose and axe crest): the title sits on its plate, the rope's
      // time runs in its bottom groove. Measured off the 1200 x 288 picture, shown at 0.3.
      const k = 0.3, top = 2, left = W / 2 - 600 * k;
      const panel = this.add.image(W / 2, top, 'executioner-banner').setOrigin(0.5, 0).setScale(k);
      const gx = left + 146 * k, gw = (1056 - 146) * k, gy = top + 224 * k;
      const title = this.add.text(W / 2, top + 158 * k, '', { fontFamily: FONT.display, fontSize: '17px', align: 'center' }).setOrigin(0.5).setStroke('#0a0000', 5);
      title.setLetterSpacing?.(2);
      const track = this.add.rectangle(gx, gy, gw, 6, 0x1a0404, 0.9).setOrigin(0, 0.5);
      const fill = this.add.rectangle(gx, gy, gw, 6, 0xd03a1c).setOrigin(0, 0.5);
      const secs = this.add.text(gx + gw - 3, gy, '', { fontFamily: FONT.ui, fontSize: '10px', color: '#ffe0c0' }).setOrigin(1, 0.5).setStroke('#000000', 3);
      this.rescueAlert = { parts: [panel, title, track, fill, secs], panel, title, track, fill, secs, w: gw, mode: null, painted: true, below: top + 288 * k + 14 };
    } else {
      // (the code-drawn stand-in, if the painting didn't load)
      const y = 34, w = 260;
      const panel = this.add.rectangle(W / 2, y, w + 70, 48, 0x0a0303, 0.78).setStrokeStyle(2, 0x8a2a1a);
      const title = this.add.text(W / 2, y - 9, '', { fontFamily: FONT.display, fontSize: '18px', align: 'center' }).setOrigin(0.5).setStroke('#0a0000', 5);
      title.setLetterSpacing?.(2);
      const track = this.add.rectangle(W / 2 - w / 2, y + 12, w, 7, 0x2a0606).setOrigin(0, 0.5);
      const fill = this.add.rectangle(W / 2 - w / 2, y + 12, w, 7, 0xd03a1c).setOrigin(0, 0.5);
      const secs = this.add.text(W / 2 + w / 2 + 6, y + 12, '', { fontFamily: FONT.ui, fontSize: '12px', color: '#ffd0b0' }).setOrigin(0, 0.5).setStroke('#000000', 3);
      this.rescueAlert = { parts: [panel, title, track, fill, secs], panel, title, track, fill, secs, w, mode: null, below: 84 };
    }
    for (const o of this.rescueAlert.parts) o.setVisible(false);
  }

  updateRescueAlert() {
    const A = this.rescueAlert, st = this.arena.stage, r = st?.millRescue;
    const f = r?.executioner;
    const on = !!r && r.started && !r.resolved && st.section?.id === 'mill' && !st.story?.holding;
    for (const o of A.parts) o.setVisible(on);
    this.banner.setY(on ? A.below : 36); // (call-outs drop below it while it's up)
    if (!on) { A.mode = null; return; }
    const alive = !!f?.alive;
    const mode = !alive ? 'cut' : r.operating ? 'lever' : 'held';
    const left = r.timeLeft;
    const urgent = mode === 'lever' && left <= 4;
    const look = urgent ? 'final' : mode;
    if (look !== A.mode) {
      A.mode = look;
      A.title.setText({ cut: 'CUT IRVOLINO’S BONDS!', lever: 'STOP THE EXECUTIONER!', final: 'HE’S PULLING THE LEVER!', held: 'KEEP HIM OFF THE LEVER!' }[look]);
      epicFill(A.title, mode === 'cut' ? ['#fff2b0', '#e0a530', '#6a3c08'] : mode === 'lever' ? ['#ff7a5a', '#d0101a', '#3d0004'] : ['#ffd9a0', '#f07a18', '#6a2004']);
      if (A.painted) A.panel.setTint(mode === 'lever' ? 0xffd0c8 : 0xffffff);
      else A.panel.setStrokeStyle(2, mode === 'cut' ? 0xc89a40 : mode === 'lever' ? 0xc02a1a : 0x9a5a20);
    }
    // the rope's time: drains while he works the lever, holds while he's kept off it
    A.track.setVisible(alive); A.fill.setVisible(alive); A.secs.setVisible(alive);
    A.fill.scaleX = Math.max(0, left / 25);
    A.fill.fillColor = urgent ? 0xff2a10 : mode === 'lever' ? 0xd03a1c : 0x9a6a3a;
    A.secs.setText(`${Math.ceil(left)}s`);
    // (pulsing while the rope runs, faster at the end)
    const beat = mode === 'lever' ? 0.75 + 0.25 * Math.sin(this.time.now / (urgent ? 70 : 160)) : 1;
    // (and jolts when he first takes his place, and again when he's about to pull)
    const jolt = Math.max(0, 1 - (this.time.now - (A.jolt ?? -1e9)) / 400);
    A.title.setAlpha(beat).setScale((urgent ? 1 + 0.06 * Math.sin(this.time.now / 70) : 1) + 0.35 * jolt * jolt);
    A.panel.setAlpha(mode === 'lever' && !A.painted ? 0.85 + 0.15 * beat : 1);
  }

  // A section's head count (section.tally, the barn): "VILLAGERS SAVED 3 / 9" and a figure
  // for each of them, lit as they get out, under the hero's bars. Once all are out it says so
  // and goes.
  makeTally() {
    const x = 14, y = 92;
    const text = this.add.text(x, y, '', { fontFamily: FONT.ui, fontSize: '14px', color: '#f0e0c0' }).setStroke('#000000', 4);
    this.tallyUi = { x, y, text, pips: [], key: null, done: 0 };
  }

  updateTally() {
    const T = this.tallyUi, st = this.arena.stage, def = st?.section?.tally;
    const story = st?.story;
    const show = !!def && !!story && !story.holding;
    if (!show) { T.text.setVisible(false); T.pips.forEach((p) => p.setVisible(false)); return; }
    const { saved, total } = story.tally(def);
    if (T.pips.length !== total) {
      T.pips.forEach((p) => p.destroy());
      // a little standing figure for each person: dark until they're out
      T.pips = Array.from({ length: total }, (_, i) => this.add.rectangle(T.x + 4 + i * 11, T.y + 30, 6, 13, 0x3a2c22).setOrigin(0, 1).setStrokeStyle(1, 0x000000));
    }
    const key = `${saved}/${total}`;
    if (key !== T.key) {
      if (T.key && saved > Number(T.key.split('/')[0])) {
        // one more group out: the count jumps
        T.text.setScale(1.25);
        this.tweens.add({ targets: T.text, scale: 1, duration: 260, ease: 'Back.easeOut' });
      }
      T.key = key;
      T.text.setText(saved >= total ? `ALL ${total} VILLAGERS SAVED` : `VILLAGERS SAVED  ${saved} / ${total}`);
      T.text.setColor(saved >= total ? '#ffe08a' : '#f0e0c0');
      if (saved >= total) T.done = this.time.now;
    }
    // (all out: it stays a few seconds, then fades away)
    const fade = saved >= total ? Math.max(0, 1 - (this.time.now - T.done - 3500) / 800) : 1;
    T.text.setVisible(fade > 0).setAlpha(fade);
    T.pips.forEach((p, i) => p.setVisible(fade > 0).setAlpha(fade).setFillStyle(i < saved ? 0xffd890 : 0x3a2c22));
  }

  // ------------------------------------------------------------ story lines (stage/Story.js)

  makeDialogue() {
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    // letterbox bars for a held scene
    this.bars2 = [
      // (under the bars and the text: they stay readable)
      this.add.rectangle(0, 0, W, 30, 0x000000).setOrigin(0).setAlpha(0).setDepth(-1),
      this.add.rectangle(0, H, W, 30, 0x000000).setOrigin(0, 1).setAlpha(0).setDepth(-1),
    ];
    // the story's text box (view/DialogueBox.js): the full framed box with the speaker's
    // portrait on quiet ground, a slim one mid-fight so the fight stays in view; red for the
    // king's men, blue for everyone else, hung under whoever is speaking
    this.dialogue = new DialogueBox(this, 61);
  }

  updateDialogue() {
    const cinema=this.arena.stage?.sentence?.running||this.arena.ascentFarewell?.active;
    this.card?.setVisible(!cinema);this.cardSub?.setVisible(!cinema);
    if(cinema){this.go?.setVisible(false);this.bossUi?.parts.forEach(p=>p.setVisible(false));}
    const D = this.dialogue;
    const story = this.arena.stage?.story;
    const line = story?.line;
    const hold = !!story?.holding || !!this.arena.stage?.king?.cinema; // (King Hakon's fight: the letterbox too)
    if (this.arena.stage?.king?.cinema) this.go?.setVisible(false); // (and no GO over it)
    for (const b of this.bars2) b.setAlpha(Phaser.Math.Linear(b.alpha, hold ? 1 : 0, 0.12));
    if (!line || !line.text.trim()) D.setAlpha(Math.max(0, D.alpha - 0.08));
    else {
      // (a fight on: the slim strip; held scenes and quiet ground: the full box)
      const fight = !hold && (this.arena.stage.livingFoes?.().length ?? 0) > 0;
      D.show(line.who, line.text, fight ? 'compact' : 'full',
        line.hold ? '◀ / X / SPACE  next     hold ◀ / X  skip' : '◀ / X  next     hold ◀ / X  skip');
      // (hung under the speaker's feet when he's on screen: view/SpeakerMarker.js screenAt)
      // (a painted still over the screen, e.g. Hakon handing Rurik the sword: the box keeps to
      // the bottom edge, under the picture, so it never covers the moment. Nick, 2026-11-28)
      const still = this.scene.isActive('Birthright');
      D.place(still ? null : this.arena.speakerMarker?.screenAt() ?? null);
      D.setAlpha(Math.min(1, D.alpha + 0.15));
    }
    D.update(this.time.now);
    // what lives along the bottom edge (the enemy strip, the partner wait) steps up over the box
    this.lift = D.onBottom ? D.alpha * D.height : 0;
  }

  // A new section no longer flashes its name over the middle of the screen (THE MARKET SQUARE,
  // the objective, the chapter line): Nick, 2026-12-20, "its fucking annoying and covers whats
  // happening at the well". The objective is still kept for the pause screen; the card texts
  // stay built but hidden (other code checks hud.card).
  sectionCard(index, section) {
    this.objective = `${section.objective}${section.hint ? `\n${section.hint}` : ''}`;
    this.showGo(false);
    this.tweens.killTweensOf([this.card, this.cardSub, this.cardTop]);
    for (const t of [this.card, this.cardSub, this.cardTop]) t.setAlpha(0);
  }

  // King Hakon's name over the screen as he fights (stage/KingHakon.js): gold, not the
  // red of a section or a boss
  kingCard() {
    const W = SETTINGS.width, H = SETTINGS.height;
    this.kingTitle ??= this.add.text(W / 2, H * 0.2, 'HAKON', { fontFamily: FONT.display, fontSize: '56px', align: 'center' }).setOrigin(0.5).setDepth(60);
    this.kingSub ??= this.add.text(W / 2, H * 0.2 + 46, 'THE OATH KING  ·  RURIK\'S FATHER', { fontFamily: FONT.display, fontSize: '18px', color: '#f4dca0', align: 'center' }).setOrigin(0.5).setDepth(60);
    this.kingTitle.setLetterSpacing?.(8); this.kingSub.setLetterSpacing?.(3);
    epicFill(this.kingTitle, ['#fff4c8', '#ffc040', '#8a5208']);
    for (const t of [this.kingTitle, this.kingSub]) {
      t.setStroke('#1a0c00', 6).setShadow(0, 3, '#000', 8, true, true);
      this.tweens.killTweensOf(t);
      t.setAlpha(0).setScale(1.12);
      this.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 700, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: t, alpha: 0, delay: 3400, duration: 900 });
    }
  }

  showGo(on) {
    this.go.setVisible(on);
    if (on) this.objective = 'Press on →';
  }

  showBoss(boss) {
    const W = SETTINGS.width;
    const w = 420;
    const x = W / 2 - w / 2;
    const y = 66;
    this.bossUi?.parts.forEach((p) => p.destroy());
    const parts = [
      this.add.rectangle(x - 4, y - 4, w + 8, 18, 0x000000, 0.75).setOrigin(0).setStrokeStyle(2, 0x8a6430),
      this.add.rectangle(x, y, w, 10, 0x2a0606).setOrigin(0),
    ];
    const trail = this.add.rectangle(x, y, w, 10, 0xfff0d0, 0.7).setOrigin(0);
    const fill = this.add.rectangle(x, y, w, 10, 0xc0161c).setOrigin(0);
    const name = this.add.text(W / 2, y + 22, boss.stats.name.toUpperCase(), { fontFamily: FONT.display, fontSize: '16px' })
      .setOrigin(0.5, 0).setStroke('#000000', 4);
    epicFill(name, ['#ff9a7a', '#d0101a', '#5a0006']);
    parts.push(trail, fill, name);
    // (a boss of phases: a notch on the bar at each; King Vaurath's composure: three pips under
    // it while his duel is on, cracking as he's parried)
    const st = this.arena?.stage;
    const def = st?.section?.boss;
    for (const ph of def?.phases ?? []) parts.push(this.add.rectangle(x + w * ph.at, y - 2, 2, 14, 0xffe0a0, 0.9).setOrigin(0.5, 0));
    const pips = [];
    if (def?.duel) {
      const n = def.duel.composure ?? 3;
      for (let i = 0; i < n; i++) {
        const pip = this.add.rectangle(W / 2 + (i - (n - 1) / 2) * 22, y + 46, 16, 8, 0x3a2a40).setStrokeStyle(1, 0xa88aff);
        pips.push(pip); parts.push(pip);
      }
    }
    this.bossUi = { boss, fill, trail, w, shown: 1, parts, pips };
  }

  updateBoss() {
    const ui = this.bossUi;
    if (!ui) return;
    const r = Math.max(0, ui.boss.health / ui.boss.stats.maxHealth);
    ui.shown = r > ui.shown ? r : ui.shown + (r - ui.shown) * 0.05;
    ui.fill.scaleX = r;
    ui.trail.scaleX = ui.shown;
    // (warded: his guard up, or the Keep feeding him: the bar goes cold; his composure pips)
    ui.fill.fillColor = (ui.boss.ward ?? 1) < 1 ? 0x8a6ab0 : 0xc0161c;
    const duel = ui.pips?.length && ui.boss.phase === 0;
    ui.pips?.forEach((pip, i) => { pip.setVisible(!!duel); pip.fillColor = (ui.boss.openFor ?? 0) > 0 || i < (ui.boss.composure ?? 0) ? 0xffe0a0 : 0x3a2a40; });
    if (!ui.boss.alive && ui.shown < 0.01) { ui.parts.forEach((p) => p.destroy()); this.bossUi = null; }
  }

  // The stage is won: the same cinematic treatment as YOU DIED, in gold, with the tally.
  showVictory(stats) {
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    const D = 900;
    const dim = this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0).setAlpha(0).setDepth(D);
    this.tweens.add({ targets: dim, alpha: 0.6, duration: 1200 });
    const barH = Math.round(H * 0.12);
    const top = this.add.rectangle(0, 0, W, barH, 0x000000).setOrigin(0, 1).setDepth(D + 5);
    const bot = this.add.rectangle(0, H, W, barH, 0x000000).setOrigin(0, 0).setDepth(D + 5);
    this.tweens.add({ targets: top, y: barH, duration: 900, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: bot, y: H - barH, duration: 900, ease: 'Cubic.easeOut' });
    const C = stats.campaign; // (a campaign level: its own title, who was saved, the road on)
    const title = this.add.text(W / 2, H * 0.34, C?.title ?? 'OATH  FULFILLED', { fontFamily: FONT.carved, fontSize: '58px', fontStyle: '700' })
      .setOrigin(0.5).setStroke('#0a0500', 6).setAlpha(0).setScale(1.1).setDepth(D + 3);
    title.setLetterSpacing?.(5);
    epicFill(title, ['#fff6c8', '#f0c050', '#a06010', '#3a1a00']);
    this.tweens.add({ targets: title, alpha: 1, scale: 1, duration: 1400, ease: 'Sine.easeOut' });
    const secs = Math.round(stats.frames / 60);
    const lines = [
      `TIME  ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
      `KILLS  ${stats.kills}      EXECUTIONS  ${stats.finishers}`,
      `SECRETS  ${stats.secrets} / ${stats.secretsTotal}      DEATHS  ${stats.deaths}`,
    ];
    if (C) {
      if (C.saved?.length) lines.push(`SAVED:  ${C.saved.join(',  ')}`);
      if (C.lost?.length) lines.push(`LOST:  ${C.lost.join(',  ')}`);
      if (C.next) lines.push('', C.next);
    }
    // the level's grade (progression/LevelRank.js), stamped on the right of the tally
    const rank = levelRank({ ...stats, saved: C?.saved, lost: C?.lost });
    const tally = this.add.text(W * 0.4, H * 0.44, lines.join('\n'), { fontFamily: FONT.ui, fontSize: C ? '16px' : '18px', color: '#f0e0c0', align: 'center', lineSpacing: C ? 6 : 10, wordWrap: { width: W * 0.6 } })
      .setOrigin(0.5, 0).setStroke('#000000', 4).setAlpha(0).setDepth(D + 3);
    this.tweens.add({ targets: tally, alpha: 1, delay: 1200, duration: 900 });
    const stampAt = 2500;
    this.rankStamp?.destroy();
    this.rankStamp = new RankStamp(this, rank, { x: W * 0.82, y: H * 0.57, depth: D + 6, delay: stampAt, arena: this.arena, under: [tally, title] });
    const prompt = this.add.text(W / 2, H * (C ? 0.8 : 0.74), `${C?.onward ? `${C.onward}      ` : ''}${says('ESC', 'VIEW')}  —  CHOOSE ANOTHER`, { fontFamily: FONT.ui, fontSize: '15px', color: '#cdb391' })
      .setOrigin(0.5).setStroke('#000000', 3).setAlpha(0).setDepth(D + 7);
    this.tweens.add({ targets: prompt, alpha: 0.9, delay: stampAt + (rank.tier === 0 ? 2800 : 1400), duration: 900 });
    this.objective = '';
  }

  // What the pause screen tells you about the run (view/PauseMenu.js): [label, value] rows.
  pauseInfo() {
    const arena = this.arena, st = arena.stage, P = arena.progress;
    const rows = [];
    if (st) {
      rows.push(['LOCATION', st.section?.name ?? '']);
      if (this.objective) rows.push(['OBJECTIVE', this.objective]);
    }
    if (P) {
      // blood, level and unspent skill points (progression/Progress.js)
      const id = arena.heroIds?.[arena.player.seat] ?? arena.characterId;
      const pts = P.available(id);
      rows.push(['LEVEL', `LV ${P.level}  ·  ${P.toNext} blood to next${pts > 0 ? `\n${pts} SKILL POINT${pts > 1 ? 'S' : ''}: kneel at a shrine` : ''}`]);
    }
    if (st) rows.push(['KILLS', `${st.stats.kills}`], ['SECRETS', `${st.stats.secrets} / ${st.secretsTotal}`]);
    else rows.push(['WAVE', `${arena.wave}`], ['KILLS', `${arena.kills}`]);
    rows.push(['GORE', SETTINGS.gore.names[SETTINGS.gore.level]]);
    return rows;
  }

  // The pause menu. Built once, then just shown and hidden.
  showPause(on) {
    if (!this.banner?.active) return;
    if (!this.pauseMenu && on) this.pauseMenu = new PauseMenu(this, this.arena);
    this.pauseMenu?.show(on);
  }

  clearDeath() {
    this.death?.destroy();
    this.death = null;
  }

  // ------------------------------------------------------------ hero bars

  makePlayerBars(p, x0) {
    const bars = {};
    const y0 = 20;
    // THE HURT PORTRAIT (Nick, 2026-12-25 "like the old school doom games"): his face by the
    // bars, more battered as his health runs down (ChatGPT, five faces a hero: hud-hurt)
    const row = HURT_ROW[p.stats.id];
    if (row != null && this.textures.exists('hud-hurt')) {
      const P = DAMAGE_FEEL.portrait;
      const cx = x0 + P.size / 2, cy = y0 + P.size / 2 - 4;
      const back = this.add.rectangle(cx, cy, P.size + 4, P.size + 4, 0x0a0604).setStrokeStyle(2, 0x8a6a3a);
      const img = this.add.image(cx, cy, 'hud-hurt', row * 5).setDisplaySize(P.size, P.size);
      const wash = this.add.rectangle(cx, cy, P.size, P.size, 0xb01010, 0);
      bars.portrait = { back, img, wash, row, stage: 0, flinchUntil: 0 };
      x0 += P.size + 8;
    }
    this.add.text(x0 + 30, 5, p.stats.name.toUpperCase(), {
      fontFamily: SERIF, fontSize: '14px', color: '#f0e0c0', fontStyle: 'normal',
    }).setStroke('#000000', 4);

    if (HUD_ART.bars) {
      for (const name of ['health', 'stamina', 'magic']) {
        const b = HUD_ART.bars[name];
        const x = x0 + b.x;
        const y = y0 + b.y;
        // empty track, trail (recent damage), the fill, then the ornate frame on top
        const ts = HUD_ART.texScale ?? 1; // textures are hi-res; shown at 1:1 screen pixels
        this.add.image(x + b.fillX, y + b.fillY, b.track).setOrigin(0).setScale(ts);
        const trail = this.add.image(x + b.fillX, y + b.fillY, b.fill).setOrigin(0).setScale(ts).setTintFill(0xfff4e0).setAlpha(0.55);
        // WIN IT BACK: the dark red chunk of health still to be won back (combat/Vitality.js)
        const rally = name === 'health' ? this.add.image(x + b.fillX, y + b.fillY, b.fill).setOrigin(0).setScale(ts)
          .setTint(DAMAGE_FEEL.bars.rallyColor).setCrop(0, 0, 0, b.fillH) : null;
        const fill = this.add.image(x + b.fillX, y + b.fillY, b.fill).setOrigin(0).setScale(ts);
        // the health turning gold, then blood red, as it runs low (the stamina bar's gold fill)
        const sf = HUD_ART.bars.stamina;
        const warn = name === 'health' && sf ? this.add.image(x + b.fillX, y + b.fillY, sf.fill).setOrigin(0)
          .setDisplaySize(b.fillW * ts, b.fillH * ts).setAlpha(0) : null;
        // thin dark marks at each quarter of the health, so how much is left reads at a glance
        const marks = name === 'health' && DAMAGE_FEEL.bars.quarterMarks
          ? [0.25, 0.5, 0.75].map((q) => this.add.rectangle(x + b.fillX + b.fillW * ts * q, y + b.fillY + b.fillH * ts / 2, 1.5, b.fillH * ts * 0.8, 0x140804, 0.7).setOrigin(0.5))
          : [];
        const frame = this.add.image(x, y, b.frame).setOrigin(0).setScale(ts);
        // the magic bar's notches: what his spell and BREAK FREE cost
        const notches = name === 'magic' ? this.magicNotches(p, x + b.fillX, y + b.fillY, b.fillW * ts, b.fillH * ts) : [];
        bars[name] = { fill, trail, rally, warn, marks, frame, notches, w: b.fillW, h: b.fillH, shown: 1, art: true };
      }
    } else {
      // fallback if the artwork is missing: plain bars
      const plain = (y, w, color) => {
        this.add.rectangle(x0 + 8, y - 2, w + 4, 14, 0x000000).setOrigin(0);
        const trail = this.add.rectangle(x0 + 10, y, w, 10, 0xffffff, 0.8).setOrigin(0);
        const fill = this.add.rectangle(x0 + 10, y, w, 10, color).setOrigin(0);
        return { fill, trail, w, shown: 1, art: false };
      };
      Object.assign(bars, { health: plain(26, 256, 0x3ac040), stamina: plain(44, 200, 0xd9b43a), magic: plain(62, 200, 0x3a6fd9) });
    }
    return bars;
  }

  // Small bright ticks along the magic bar at what his spell and BREAK FREE cost, so he can
  // see at a glance what he can afford (config/damageFeel.js bars).
  magicNotches(p, x, y, w, h) {
    const max = p.stats.maxMana;
    if (!(max > 0)) return [];
    const costs = [];
    if (p.stats.spell?.cost > 0 && p.stats.spell.cost < max) costs.push(p.stats.spell.cost);
    if (DAMAGE_FEEL.breakaway.on) costs.push(breakawayCost(p));
    return [...new Set(costs.map((c) => Math.round(c)))].map((c) => {
      const img = this.add.rectangle(x + w * (c / max), y + h / 2, 2, Math.max(4, h * 0.9), DAMAGE_FEEL.bars.notchColor, 0.85).setOrigin(0.5);
      img.cost = c;
      return img;
    });
  }

  // His face: how battered by how much health is left; a blow makes him wince (one face
  // worse, a red wash); near death the frame throbs red; dead, the last face, greyed.
  updatePortrait(pt, q) {
    if (!pt) return;
    const P = DAMAGE_FEEL.portrait, now = this.time.now;
    const r = Math.max(0, q.health / q.stats.maxHealth);
    let st = P.stages.findIndex((t) => r > t);
    if (st < 0) st = 4;
    if (!q.alive) st = 4;
    else if (now < pt.flinchUntil) st = Math.min(4, st + 1);
    if (st !== pt.stage) { pt.stage = st; pt.img.setFrame(pt.row * 5 + st); }
    if (!q.alive) pt.img.setTint(0x707070); else pt.img.clearTint();
    const wince = Math.max(0, (pt.flinchUntil - now) / P.flinchMs);
    const low = q.alive && r < DAMAGE_FEEL.low.below ? 0.5 + 0.5 * Math.sin(now / 120) : 0;
    pt.wash.setFillStyle(0xb01010, Math.max(wince * 0.45, low * 0.18));
    pt.back.setStrokeStyle(2, low ? Phaser.Display.Color.GetColor(200 + 55 * low, 40, 30) : 0x8a6a3a);
  }

  // A hero took a blow: his bars jolt and the health flashes white.
  barsHurt(set, share) {
    const B = DAMAGE_FEEL.bars;
    const now = this.time.now;
    const pt = set.bars.portrait;
    if (pt) pt.flinchUntil = now + DAMAGE_FEEL.portrait.flinchMs; // (he winces: a face worse for a moment)
    set.shakeUntil = now + B.shakeMs;
    set.shakeAmp = B.shakePx * Math.min(2, 0.6 + share * 6);
    set.flashUntil = now + B.flashMs;
  }

  // the jolt and the flash, each frame
  barsJolt(set) {
    const now = this.time.now;
    const parts = set.parts ?? (set.parts = Object.values(set.bars).flatMap((b) => [b.fill, b.trail, b.rally, b.warn, b.frame, b.back, b.img, b.wash, ...(b.marks ?? []), ...(b.notches ?? [])])
      .filter(Boolean).map((o) => ({ o, x: o.x, y: o.y })));
    const left = (set.shakeUntil ?? 0) - now;
    const amp = left > 0 ? set.shakeAmp * (left / DAMAGE_FEEL.bars.shakeMs) : 0;
    const dx = amp ? Math.sin(now / 18) * amp : 0, dy = amp ? Math.cos(now / 23) * amp * 0.5 : 0;
    for (const q of parts) q.o.setPosition(q.x + dx, q.y + dy);
    const hb = set.bars.health;
    if (hb.art) {
      if ((set.flashUntil ?? 0) > now) hb.fill.setTintFill(0xffffff);
      else if (hb.fill.isTinted) hb.fill.clearTint();
    }
  }

  setBar(bar, ratio) {
    ratio = Math.max(0, Math.min(1, ratio));
    bar.shown = ratio > bar.shown ? ratio : bar.shown + (ratio - bar.shown) * 0.06;
    if (bar.art) {
      bar.fill.setCrop(0, 0, bar.w * ratio, bar.h);
      bar.trail.setCrop(0, 0, bar.w * bar.shown, bar.h);
    } else {
      bar.fill.scaleX = ratio;
      bar.trail.scaleX = bar.shown;
    }
  }

  // ------------------------------------------------------------ call-outs

  // NEW ABILITY: its name and the button for it (view/AbilityNotice.js)
  newAbility(opts) {
    if (this.banner?.active) this.abilityNotice.show(opts);
  }

  callout(text, color = '#ff2a1a', size = 24) {
    if (!this.banner?.active) return; // (the HUD is between runs: a restart is in progress)
    this.banner.callout(text, color, size);
  }

  // ------------------------------------------------------------ enemy strip (bottom)

  enemyBar(i) {
    if (this.enemyBars[i]) return this.enemyBars[i];
    const w = 190;
    const x = 14 + i * (w + 36);
    const y = SETTINGS.height - 22;
    const art = HUD_ART.bars?.stamina; // the bright yellow fill tints to a clean blood red
    const bar = {
      name: this.add.text(x, y - 16, '', { fontFamily: SERIF, fontSize: '12px', color: '#e8d0b0', fontStyle: 'normal' })
        .setStroke('#000000', 3),
      rim: this.add.rectangle(x - 2, y - 2, w + 4, 11, 0x1a1210).setOrigin(0).setStrokeStyle(1, 0xb08a4a),
      trail: this.add.rectangle(x, y, w, 7, 0xffe8d0, 0.6).setOrigin(0),
      fill: art
        ? this.add.image(x, y, art.fill).setOrigin(0).setDisplaySize(w, 7).setTint(0xff4a3a)
        : this.add.rectangle(x, y, w, 7, 0xc0282d).setOrigin(0),
      w, shown: 1, id: null,
    };
    bar.baseY = Object.fromEntries(['name', 'rim', 'trail', 'fill'].map((k) => [k, bar[k].y]));
    this.enemyBars[i] = bar;
    return bar;
  }

  updateEnemyStrip() {
    const arena = this.arena;
    const view = arena.cameras.main.worldView;
    const p = arena.player;
    const onScreen = arena.world.fighters
      .filter((f) => f.team === 'enemy' && f.alive && !f.cinematic && f.x > view.x - 20 && f.x < view.right + 20)
      // only the man you're hitting, and the named ones (bosses, a section's champion):
      // a bar for every grunt on screen was a row of clutter (Nick's level 1 review, 2026-11-03)
      .filter((f) => f.id === this.focusId || f.stats.boss || f.stats.named)
      // (a boss already on the big bar up top isn't shown a second time down here: Varek had two)
      .filter((f) => f !== this.bossUi?.boss)
      .sort((a, b) => (a.id === this.focusId ? -1 : b.id === this.focusId ? 1 : Math.abs(a.x - p.x) - Math.abs(b.x - p.x)))
      .slice(0, MAX_ENEMY_BARS);
    for (let i = 0; i < Math.max(onScreen.length, this.enemyBars.length); i++) {
      const f = onScreen[i];
      const bar = f || i < this.enemyBars.length ? this.enemyBar(i) : null;
      if (!bar) continue;
      const vis = !!f;
      // (a bar the story's box hangs over, under a speaker, fades back so the line reads)
      const under = vis && this.dialogue.covers(bar.rim.getBounds());
      for (const k of ['name', 'rim', 'trail', 'fill']) bar[k].setVisible(vis).setY(bar.baseY[k] - (this.lift ?? 0)).setAlpha(under ? 0.18 : 1);
      if (!f) continue;
      if (bar.id !== f.id) { bar.id = f.id; bar.shown = f.health / f.stats.maxHealth; }
      const ratio = Math.max(0, f.health / f.stats.maxHealth);
      bar.shown = ratio > bar.shown ? ratio : bar.shown + (ratio - bar.shown) * 0.08;
      bar.name.setText(f.stats.name.toUpperCase());
      bar.rim.setStrokeStyle(1, f.id === this.focusId ? 0xffd070 : 0x8a6a3a);
      if (bar.fill.setCrop && bar.fill.type === 'Image') {
        const tw = bar.fill.frame.width;
        bar.fill.setCrop(0, 0, tw * ratio, bar.fill.frame.height);
      } else {
        bar.fill.scaleX = ratio;
      }
      bar.trail.scaleX = bar.shown;
    }
  }

  // the chrome comes up as the opening scene hands the heroes the fight
  updateChrome() {
    const hidden = !!this.arena.stage?.opening?.active;
    this.chromeHidden = hidden;
    this.chrome.setAlpha(Phaser.Math.Linear(this.chrome.alpha, hidden ? 0 : 1, hidden ? 0.3 : 0.08));
  }

  // ------------------------------------------------------------ per frame

  update() {
    const p = this.arena.player;
    for (const set of this.barSets) {
      const q = set.p;
      const s = q.stats;
      this.setBar(set.bars.health, q.health / s.maxHealth);
      this.setBar(set.bars.stamina, q.stamina / s.maxStamina);
      this.setBar(set.bars.magic, s.maxMana ? q.mana / s.maxMana : 0);
      // the red chunk still to be won back, just past the end of the health
      const rb = set.bars.health;
      if (rb.rally) {
        const r0 = Math.max(0, Math.min(1, q.health / s.maxHealth)), r1 = Math.max(0, Math.min(1 - r0, (q.rally ?? 0) / s.maxHealth));
        // (it throbs brighter in its last second before it drains)
        rb.rally.setCrop(rb.w * r0, 0, rb.w * r1, rb.h).setAlpha(q.rallyHold > 0 && q.rallyHold < 60 ? 0.65 + 0.35 * Math.sin(this.time.now / 60) : 1);
      }
      // the health turning gold under half, blood red under a quarter (over the green fill)
      if (rb.warn) {
        const B = DAMAGE_FEEL.bars, r = Math.max(0, Math.min(1, q.health / s.maxHealth));
        const k = !q.alive ? 0 : r >= B.warnBelow ? 0 : Math.min(1, (B.warnBelow - r) / (B.warnBelow - B.dangerBelow) + 0.35);
        rb.warn.setCrop(0, 0, rb.warn.width * r, rb.warn.height).setAlpha(k * rb.fill.alpha)
          .setTint(r < B.dangerBelow ? B.dangerColor : 0xffffff);
      }
      // the magic bar: notches lit once he has that much, the fill glowing once he can cast
      const mb = set.bars.magic;
      for (const n of mb.notches ?? []) n.setFillStyle(q.mana >= n.cost ? DAMAGE_FEEL.bars.notchColor : 0x404040, q.mana >= n.cost ? 0.95 : 0.6);
      const spellCost = s.spell?.cost ?? Infinity;
      if (mb.art) mb.fill.setAlpha(q.mana >= spellCost ? 0.85 + 0.15 * Math.sin(this.time.now / 160) : 1);
      this.updatePortrait(set.bars.portrait, q);
      this.barsJolt(set);
      // low health: the health bar throbs
      const hb = set.bars.health;
      const low = q.alive && q.health / s.maxHealth < 0.3;
      const pulse = low ? 0.75 + 0.25 * Math.sin(this.time.now / 110) : 1;
      hb.fill.setAlpha(pulse);
      if (hb.frame) hb.frame.setTint(low ? Phaser.Display.Color.GetColor(255, Math.round(200 * pulse), Math.round(200 * pulse)) : 0xffffff);
      // a guard held under strain (config/guardFeel.js strainBelow): the stamina bar throbs
      // hot, so a guard break never comes out of nowhere
      const sb = set.bars.stamina;
      const strain = q.alive && (q.state === 'block' || q.state === 'parry' || q.state === 'guardBreak') && guardLeft(q) < GUARD.strainBelow;
      const sp = strain ? 0.55 + 0.45 * Math.sin(this.time.now / 70) : 1;
      sb.fill.setAlpha(sp);
      if (sb.frame) sb.frame.setTint(strain ? Phaser.Display.Color.GetColor(255, Math.round(150 + 80 * sp), Math.round(90 + 80 * sp)) : 0xffffff);
    }
    // co-op: down but not out (my partner still stands), and waiting on the wire
    const arena = this.arena;
    const down = arena.players.length > 1 && !arena.allDead ? arena.players.find((q) => !q.alive && q.state === 'dead') : null;
    if (down) {
      const secs = Math.max(0, Math.ceil((360 - (down.downFor ?? 0)) / 60));
      this.downText.setText(down === p ? `DOWN  —  RISING IN ${secs}` : `PARTNER DOWN  —  ${secs}`);
      epicFill(this.downText, ['#ff7a5a', '#d0101a', '#5a0006']);
    } else if (this.downText.text) this.downText.setText('');
    const sess = arena.session;
    this.waitText.setText(!sess?.waiting ? '' : sess.stall > 240 ? 'Your partner is not responding  —  press R to carry on alone' : 'waiting for your partner…');

    this.styleMeter.update(p);
    this.tutorialCard?.update();
    this.updateChrome();
    this.updateDialogue();
    this.updateEnemyStrip();
    this.updateBoss();
    this.updateRescueAlert();
    this.updateTally();
    const quiet=this.arena.stage?.sentence?.running||this.arena.ascentFarewell?.active;
    this.banner.setVisible(!quiet);this.styleMeter.parts.forEach(p=>p.setVisible(!quiet));
    if(quiet)this.bossUi?.parts.forEach(p=>p.setVisible(false));
    this.waitText.setY(SETTINGS.height - 40 - this.lift);
    if (this.go.visible) this.go.setAlpha(0.55 + 0.45 * Math.sin(this.time.now * 0.008)).setX(SETTINGS.width - 24 + Math.sin(this.time.now * 0.008) * 6);

    if (SETTINGS.debug) {
      this.debugText.setText([
        `state ${p.state} f${p.fsm.frame}  hitstop ${p.hitstop}`,
        `buffer: ${p.controller.bufferedList().join(' ') || '-'}`,
        `pos x${p.x.toFixed(0)} z${p.z.toFixed(0)} h${p.h.toFixed(0)}  fps ${this.game.loop.actualFps.toFixed(0)}`,
      ].join('\n'));
    } else {
      this.debugText.setText('');
    }

    if (this.arena.allDead && p.dead && !this.death) {
      this.death = new DeathScreen(this, this.arena);
      this.events.once('shutdown', () => { this.death?.destroy(); this.death = null; });
    }
    this.death?.update();
  }
}

