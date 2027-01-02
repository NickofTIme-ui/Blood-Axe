// HUDScene.js — Everything drawn on top of the arena, kept OFF the action:
//
//   top-left       the hero's HUD, one piece of iron: face, health, magic, coins, belt (view/hudArt.js)
//   top-centre     the call-out banner (WAVE 2, GO, SAVED, boss names: view/CalloutBanner.js)
//   top-centre     a boss's bar (view/BossBar.js); call-outs then go under it
//   top-right      the combo counter and style rank (view/StyleMeter.js)
//   over his head  a slim bar on the man my hero last hit (view/FoeBar.js)
//
// The plain readouts (where you are, the objective, kills, secrets, level, gore) are not on
// screen in play: they're on the pause screen (pauseInfo, view/PauseMenu.js; Nick, 2026-10-25:
// "everything except the health, stamina and magic bars goes, show it when you pause"; and no
// stamina bar since 2027-01-02, his call: a guard about to break heats the iron instead).
//
// All the bars are cut from one set of painted iron (view/ironBars.js). ArenaScene sends call-outs with
// `arena.callout(text, colour)`.
//
// Runs as its own scene so camera shake and zoom never move the HUD.

import { GUARD, guardLeft } from '../config/guardFeel.js';
import { SETTINGS } from '../config/settings.js';
import { HUD_ART } from '../view/hudArt.js';
import { says } from '../core/device.js';
import { BELT, SHOP_ART, SHOP_ITEM } from '../data/shop.js';
import { FONT, epicFill } from '../view/fonts.js';
import { DeathScreen } from '../view/DeathScreen.js';
import { StyleMeter, STYLE_WIDTH } from '../view/StyleMeter.js';
import { BossBar } from '../view/BossBar.js';
import { FoeBar } from '../view/FoeBar.js';
import { buildIronBars } from '../view/ironBars.js';
import { DialogueBox } from '../view/DialogueBox.js';
import { PauseMenu } from '../view/PauseMenu.js';
import { AbilityNotice } from '../view/AbilityNotice.js';
import { CalloutBanner } from '../view/CalloutBanner.js';
import { TutorialCard } from '../view/TutorialCard.js';
import { VictoryBoard } from '../view/VictoryBoard.js';
import { DAMAGE_FEEL } from '../config/damageFeel.js';
import { breakawayCost } from '../combat/Vitality.js';

// each hero's row of five faces in assets/ui/hud-hurt.webp
const HURT_ROW = { warrior: 0, rogue: 1, mage: 2 };



const HUD_X = 6, HUD_Y = 2; // my HUD's top left corner
const GOLD = ['#fff0b8', '#e2b04a', '#8a5a1c']; // the coin count, antique gold

export class HUDScene extends Phaser.Scene {
  constructor() {
    super('HUD');
  }

  init(data) {
    this.arena = data.arena;
  }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(SETTINGS.renderScale ?? 1); // draw at full resolution
    buildIronBars(this, SETTINGS.renderScale ?? 1); // the boss, foe and style bars' paint (view/ironBars.js)
    // my hero's bars top-left; in co-op my partner's top-right
    const p = this.arena.player;
    const first = this.children.list.length;
    this.barSets = [{ p, bars: this.makePlayerBars(p, HUD_X, this.hasPurse()) }];
    const mate = this.arena.players.find((q) => q !== p);
    const setW = HUD_ART.width ?? 290;
    const mateX = SETTINGS.width - setW - 10;
    if (mate) this.barSets.push({ p: mate, bars: this.makePlayerBars(mate, mateX) });
    // the clear width either side of the middle: along the top, between the hero bars and the
    // style meter (or my partner's bars); and lower, under the bars, beside the meter only
    const mid = SETTINGS.width / 2, meterX = SETTINGS.width - 14 - STYLE_WIDTH;
    this.clear = { top: Math.min(mid - 6 - setW, (mate ? mateX : meterX) - mid) - 10, low: Math.min(meterX - mid, mid - HUD_X - (HUD_ART.tray?.right ?? 0)) - 10 };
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
    this.styleMeter = new StyleMeter(this, SETTINGS.width - 14, mate ? 96 : 12);
    this.debugText = this.add.text(12, 160, '', { ...style, fontFamily: 'monospace', fontStyle: '', fontSize: '11px', color: '#7fffa0' });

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

    this.makeStageHud();
    chrome.push(...this.makePurse());
    this.chrome = this.add.container(0, 0, chrome);
    this.chromeHidden = !!this.arena.stage?.opening?.active;
    this.chrome.setAlpha(this.chromeHidden ? 0 : 1);
    const ev = this.arena.world.events;
    this.onWave = (n) => this.callout(`WAVE ${n}`, '#e0c080', 30);
    // (the hangman's about to drop Irvolino, stage/MillRescue.js: his clock jolts)
    this.onMillWarning = () => { if (this.rescueAlert) this.rescueAlert.jolt = this.time.now; };
    ev.on('millWarning', this.onMillWarning);
    this.onHit = (e) => { if (e.defender.team === 'enemy') this.foeBars.find((b) => b.p === e.attacker)?.bar.hit(e.defender, this.time.now); };
    ev.on('wave', this.onWave);
    ev.on('hit', this.onHit);
    this.events.once('shutdown', () => { ev.off('wave', this.onWave); ev.off('hit', this.onHit); ev.off('millWarning', this.onMillWarning); });
  }

  // ------------------------------------------------------------ the purse
  // THE PURSE (data/shop.js): the party's coins on the plaque under my face, and THE BELT in
  // the tray beside it: a socket for each slot, chained shut until its pouch is bought.
  // Only where there's a shop to spend them (a campaign level with a Progress, not online).
  hasPurse() {
    return !!this.arena.progress && !this.arena.stageData?.practice && !!HUD_ART.bars;
  }

  makePurse() {
    if (!this.hasPurse()) return [];
    const P = this.arena.progress, ts = HUD_ART.texScale;
    const X = (v) => HUD_X + v, Y = (v) => HUD_Y + v;
    const icon = this.add.image(X(HUD_ART.coin.x), Y(HUD_ART.coin.y), HUD_ART.coin.key).setScale(ts);
    this.purseText = this.add.text(X(HUD_ART.coins.x), Y(HUD_ART.coins.y), `${P.coins}`, { fontFamily: FONT.carved, fontSize: '15px', fontStyle: '700' }).setOrigin(0.5).setStroke('#0a0603', 3);
    epicFill(this.purseText, GOLD);
    this.beltSlots = Array.from({ length: BELT.max }, (_, i) => {
      const { x, y } = HUD_ART.slot(i), n = HUD_ART.slotSize;
      const open = this.add.image(X(x), Y(y), HUD_ART.open).setScale(ts).setVisible(false);
      const img = this.add.image(X(x), Y(y), this.textures.exists('shop-icons') ? 'shop-icons' : 'glow', 0).setDisplaySize(n * 0.84, n * 0.84).setVisible(false);
      // (not painted yet: its first letter in the slot)
      const letter = this.add.text(X(x), Y(y), '', { fontFamily: FONT.carved, fontSize: '13px', color: '#e8d0a0' }).setOrigin(0.5).setStroke('#000000', 3);
      const ring = this.add.rectangle(X(x), Y(y), n * 0.8, n * 0.8, 0xffc040, 0.1).setStrokeStyle(1.5, 0xffd24a).setVisible(false);
      const lock = this.add.image(X(x), Y(y), HUD_ART.lock).setScale(ts).setVisible(false); // (only while it's breaking open)
      const flash = this.add.rectangle(X(x), Y(y), n, n, 0xffe6a8, 0).setBlendMode(Phaser.BlendModes.ADD);
      return { open, img, letter, ring, lock, flash, x: X(x), y: Y(y), since: null };
    });
    this.slotsShown = P.slots;
    this.beltKey = this.add.text(X(HUD_ART.slot(0).x - HUD_ART.slotSize / 2), Y(HUD_ART.height + 8), '', { fontFamily: FONT.ui, fontSize: '11px', color: '#c8a870' }).setOrigin(0, 0.5).setStroke('#000000', 3);
    this.potionText = this.beltKey;
    this.purseShown = P.coins;
    this.purseSaid = `${P.coins}`;
    this.purseIcon = icon;
    this.purseIconScale = ts;
    this.purseWas = P.coins;
    this.flying = []; // (coins on their way up to it)
    this.events.once('shutdown', () => { this.flying = []; });
    const all = [icon, this.purseText, ...this.beltSlots.flatMap((b) => [b.open, b.img, b.letter, b.ring, b.lock, b.flash])];
    this.bars.purse = { all }; // (they jolt with the iron they're set in: barsJolt)
    return [this.beltKey, ...all];
  }

  // A coin taken flies from where it lay (px on the real screen) up to the purse; the purse
  // swallows it with a bump and only then counts it
  flyCoin(px, py, { value, size, row }) {
    if (!this.purseText) return;
    if (this.flying.length >= 30 || !this.textures.exists('shop-coin')) { this.purseBump = this.time.now; return; }
    const k = SETTINGS.renderScale ?? 1;
    const from = { x: px / k, y: py / k }, to = this.purseIcon;
    const img = this.add.image(from.x, from.y, 'shop-coin', row * SHOP_ART.coinFrames).setDisplaySize(size, size).setDepth(50);
    const c = { value, img }; this.flying.push(c);
    const s0 = img.scaleX, s1 = 22 / img.frame.width;
    // (thrown up and over, then sucked in: a curve, faster and faster)
    const mid = { x: from.x + (Math.random() - 0.5) * 90, y: Math.min(from.y, 260) - 60 - Math.random() * 60 };
    this.tweens.addCounter({
      from: 0, to: 1, duration: 420 + Math.random() * 140, ease: 'Quad.easeIn',
      onUpdate: (tw) => {
        if (!img.active) return;
        const t = tw.getValue(), u = 1 - t;
        img.setPosition(u * u * from.x + 2 * u * t * mid.x + t * t * to.x, u * u * from.y + 2 * u * t * mid.y + t * t * to.y);
        img.setScale(s0 + (s1 - s0) * t).setFrame(row * SHOP_ART.coinFrames + Math.floor(t * 26) % SHOP_ART.coinFrames);
      },
      onComplete: () => { img.destroy(); this.flying = this.flying.filter((q) => q !== c); this.purseBump = this.time.now; },
    });
  }

  updatePurse() {
    const P = this.arena.progress, now = this.time.now;
    if (!this.purseText || !P) return;
    // (the count runs up to the purse rather than jumping; spending bumps it too)
    if (P.coins < this.purseWas) this.purseBump = now;
    this.purseWas = P.coins;
    const to = Math.max(0, P.coins - this.flying.reduce((a, c) => a + c.value, 0)); // (what's still in the air isn't in it yet)
    if (this.purseShown !== to) this.purseShown += Math.sign(to - this.purseShown) * Math.max(1, Math.ceil(Math.abs(to - this.purseShown) / 8));
    if (this.purseSaid !== `${this.purseShown}`) {
      this.purseSaid = `${this.purseShown}`;
      epicFill(this.purseText.setText(this.purseSaid), GOLD);
    }
    const k = Math.max(0, 1 - (now - (this.purseBump ?? -1e9)) / 260);
    // (a fortune of four figures and more still fits the plaque)
    this.purseText.setScale(Math.min(1, HUD_ART.coins.w / this.purseText.width) * (1 + 0.25 * k));
    this.purseIcon.setScale(this.purseIconScale * (1 + 0.2 * k));
    const sel = this.arena.player.beltSel ?? 0;
    const sheet = this.textures.exists('shop-icons');
    this.beltSlots.forEach((b, i) => {
      if (i >= this.slotsShown && i < P.slots) b.since = now; // a pouch bought: its chains break
      const t = b.since == null ? 1e9 : now - b.since, breaking = t < 260;
      const has = i < P.slots && !breaking, id = P.belt[i];
      b.open.setVisible(has);
      b.lock.setVisible(breaking).setX(b.x + (breaking ? Math.sin(now / 14) * 1.5 : 0));
      b.flash.setAlpha(t < 760 ? 0.7 * (breaking ? t / 260 : 1 - (t - 260) / 500) : 0);
      b.flash.setFillStyle(0xffe6a8, 1);
      b.ring.setVisible(has && !!id && i === sel && P.belt.length > 1);
      const painted = sheet && !!id && this.textures.get('shop-icons').has(SHOP_ITEM[id].icon);
      b.img.setVisible(has && painted);
      if (painted) b.img.setFrame(SHOP_ITEM[id].icon);
      const say = has && !!id && !painted ? SHOP_ITEM[id].name[0] : '';
      if (b.letter.text !== say) b.letter.setText(say);
    });
    this.slotsShown = P.slots;
    const key = P.belt.length ? `${says('Q', 'LT')} use${P.belt.length > 1 ? `  ·  ${says('TAB', 'R-STICK')} next` : ''}` : '';
    if (this.beltKey.text !== key) this.beltKey.setText(key);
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
    // boss bar (top centre; call-outs go under it), and the bar over the man I'm hitting (two of us on
    // this machine: one each; online my partner's is on his own screen)
    this.bossUi = null;
    const here = this.arena.session?.net ? [this.arena.player] : this.arena.players;
    this.foeBars = here.map((p) => ({ p, bar: new FoeBar(this) }));
    this.makeRescueAlert();
    this.makeTally();
    this.makeDialogue();
    // the stage may already be under way (the HUD starts a frame after the arena)
    const st = this.arena.stage;
    if (st?.section) this.sectionCard(st.index, st.section);
    if (st?.boss?.alive) this.showBoss(st.boss);
    this.placeBanner();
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
    this.placeBanner(on ? A.below : 0); // (call-outs drop below it while it's up)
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

  // Where call-outs may go now (view/CalloutBanner.js setSlots): the top middle, or under the
  // hero bars for a long line; under the boss bar or the hangman's plaque while one's up.
  placeBanner(below = 0) {
    const under = Math.max(below, this.bossUi ? this.bossUi.bottom + 23 : 0);
    const low = { y: Math.max(112, under), half: this.clear.low };
    this.banner.setSlots(under ? [low] : [{ y: 36, half: this.clear.top }, low]);
  }

  // A section's head count (section.tally, the barn): "VILLAGERS SAVED 3 / 9" and a figure
  // for each of them, lit as they get out, under the hero's bars. Once all are out it says so
  // and goes.
  makeTally() {
    const x = 14, y = 126; // (clear of the belt's own line)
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
    if(cinema){this.go?.setVisible(false);}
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
    // what lives along the bottom edge (the partner wait) steps up over the box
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
    this.bossUi?.destroy();
    const st = this.arena?.stage;
    const twin = st?.twins?.find((f) => f !== boss && f.alive) ?? null;
    this.bossUi = new BossBar(this, boss, st?.section?.boss, twin);
    // (his name comes in with his bar: the call-out of it, sent in the same breath, would
    // show it twice)
    if (this.bossNamed(this.banner?.said)) this.banner.clear();
  }

  bossNamed(text) {
    return !!text && !!this.bossUi?.rows.some((r) => r.f.stats.name.toUpperCase() === text);
  }

  updateBoss() {
    if (this.bossUi && !this.bossUi.update()) { this.bossUi.destroy(); this.bossUi = null; }
  }

  // The stage is won: the painted results board (view/VictoryBoard.js) with the grade.
  showVictory(stats) {
    this.victory?.destroy();
    this.victory = new VictoryBoard(this, stats, 900);
    this.rankStamp = this.victory.stamp;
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

  // full: with the coin plaque and the belt under it (makePurse fills them)
  makePlayerBars(p, x0, full = false) {
    const bars = {};
    const y0 = HUD_Y;
    if (!HUD_ART.bars) {
      // fallback if the artwork is missing: plain bars
      const plain = (y, w, color) => {
        this.add.rectangle(x0 + 8, y - 2, w + 4, 14, 0x000000).setOrigin(0);
        const trail = this.add.rectangle(x0 + 10, y, w, 10, 0xffffff, 0.8).setOrigin(0);
        const fill = this.add.rectangle(x0 + 10, y, w, 10, color).setOrigin(0);
        return { fill, trail, w, shown: 1, art: false };
      };
      return Object.assign(bars, { health: plain(26, 256, 0xc01a1a), magic: plain(44, 200, 0x3a6fd9) });
    }
    // THE HURT PORTRAIT (Nick, 2026-12-25 "like the old school doom games"): his face in the
    // frame, more battered as his health runs down (ChatGPT, five faces a hero: hud-hurt)
    const row = HURT_ROW[p.stats.id], F = HUD_ART.face;
    const cx = x0 + F.x, cy = y0 + F.y;
    const back = this.add.rectangle(cx, cy, F.size, F.size, 0x060404);
    if (row != null && this.textures.exists('hud-hurt')) {
      const img = this.add.image(cx, cy, 'hud-hurt', row * 5).setDisplaySize(F.size, F.size);
      const wash = this.add.rectangle(cx, cy, F.size, F.size, 0xb01010, 0);
      bars.portrait = { back, img, wash, row, stage: 0, flinchUntil: 0 };
    }
    const ts = HUD_ART.texScale; // textures are hi-res; shown at 1:1 screen pixels
    for (const name of ['health', 'magic']) {
      const b = HUD_ART.bars[name];
      // the empty glass, the trail (recent damage), then the fill
      const layer = () => this.add.image(x0 + b.x, y0 + b.y, b.fill).setOrigin(0).setScale(ts);
      const track = this.add.image(x0 + b.x, y0 + b.y, b.track).setOrigin(0).setScale(ts);
      const trail = layer().setTintFill(0xfff0d0).setAlpha(0.65);
      // WIN IT BACK: the dark red chunk of health still to be won back (combat/Vitality.js)
      const rally = name === 'health' ? layer().setTint(DAMAGE_FEEL.bars.rallyColor).setCrop(0, 0, 0, b.h) : null;
      const fill = layer();
      // the magic bar's notches: what his spell and BREAK FREE cost
      const notches = name === 'magic' ? this.magicNotches(p, x0 + b.x + b.lead * ts, y0 + b.y, b.w * ts, b.h * ts) : [];
      bars[name] = { fill, track, trail, rally, notches, lead: b.lead, w: b.w, h: b.h, shown: 1, last: 1, hold: 0, art: true };
    }
    // the iron over it all
    bars.chassis = { frame: this.add.image(x0, y0, full ? HUD_ART.frame : HUD_ART.short).setOrigin(0).setScale(ts) };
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
  // worse, a red wash); near death it throbs red; dead, the last face, greyed.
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
    const parts = set.parts ?? (set.parts = Object.values(set.bars).flatMap((b) => [b.track, b.fill, b.trail, b.rally, b.frame, b.back, b.img, b.wash, ...(b.notches ?? []), ...(b.all ?? [])])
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

  // The pale trail holds a moment after a loss, then runs down after the fill.
  setBar(bar, ratio) {
    ratio = Math.max(0, Math.min(1, ratio));
    const now = this.time.now;
    if (ratio < bar.last - 0.004) bar.hold = now + DAMAGE_FEEL.bars.trailHoldMs;
    bar.last = ratio;
    if (ratio > bar.shown) bar.shown = ratio;
    else if (!(now < bar.hold)) bar.shown += (ratio - bar.shown) * 0.08;
    if (bar.art) {
      const to = (r) => (r > 0.001 ? bar.lead + bar.w * r + (r >= 1 ? 99 : 0) : 0); // (full: right up under the iron)
      bar.fill.setCrop(0, 0, to(ratio), bar.h);
      const from = to(ratio); // (only past the fill: it throbs half clear, and cream would show through)
      bar.trail.setCrop(from, 0, Math.max(0, to(bar.shown) - from), bar.h);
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
    if (this.bossNamed(text)) return; // (it's on his bar)
    this.banner.callout(text, color, size);
  }

  // the chrome comes up as the opening scene hands the heroes the fight
  updateChrome() {
    const hidden = !!this.arena.stage?.opening?.active;
    this.chromeHidden = hidden;
    this.chrome.setAlpha(Phaser.Math.Linear(this.chrome.alpha, hidden ? 0 : 1, hidden ? 0.3 : 0.08));
  }

  // ------------------------------------------------------------ per frame

  update(_time, delta) {
    const p = this.arena.player;
    this.updatePurse();
    for (const set of this.barSets) {
      const q = set.p;
      const s = q.stats;
      this.setBar(set.bars.health, q.health / s.maxHealth);
      this.setBar(set.bars.magic, s.maxMana ? q.mana / s.maxMana : 0);
      // the red chunk still to be won back, just past the end of the health
      const rb = set.bars.health;
      if (rb.rally) {
        const r0 = Math.max(0, Math.min(1, q.health / s.maxHealth)), r1 = Math.max(0, Math.min(1 - r0, (q.rally ?? 0) / s.maxHealth));
        // (it throbs brighter in its last second before it drains)
        rb.rally.setCrop(rb.lead + rb.w * r0, 0, rb.w * r1, rb.h).setAlpha(q.rallyHold > 0 && q.rallyHold < 60 ? 0.65 + 0.35 * Math.sin(this.time.now / 60) : 1);
      }
      // the magic bar: notches lit once he has that much, the fill glowing once he can cast
      const mb = set.bars.magic;
      for (const n of mb.notches ?? []) n.setFillStyle(q.mana >= n.cost ? DAMAGE_FEEL.bars.notchColor : 0x404040, q.mana >= n.cost ? 0.95 : 0.6);
      const spellCost = s.spell?.cost ?? Infinity;
      if (mb.art) {
        const can = q.mana >= spellCost;
        if (can && mb.can === false) mb.flashUntil = this.time.now + DAMAGE_FEEL.bars.readyFlashMs; // (enough for a spell again)
        mb.can = can;
        if ((mb.flashUntil ?? 0) > this.time.now) mb.fill.setTintFill(0xc8ecff); else if (mb.fill.isTinted) mb.fill.clearTint();
        mb.fill.setAlpha(can ? 0.88 + 0.12 * Math.sin(this.time.now / 160) : 1);
      }
      this.updatePortrait(set.bars.portrait, q);
      this.barsJolt(set);
      // low health: the health bar throbs
      const hb = set.bars.health;
      const low = q.alive && q.health / s.maxHealth < DAMAGE_FEEL.bars.pulseBelow;
      const pulse = low ? 0.75 + 0.25 * Math.sin(this.time.now / 110) : 1;
      hb.fill.setAlpha(pulse);
      // a guard held under strain (config/guardFeel.js strainBelow): the iron throbs hot, so a
      // guard break never comes out of nowhere; near death it throbs red
      const strain = q.alive && (q.state === 'block' || q.state === 'parry' || q.state === 'guardBreak') && guardLeft(q) < GUARD.strainBelow;
      const sp = strain ? 0.55 + 0.45 * Math.sin(this.time.now / 70) : 1;
      const rgb = Phaser.Display.Color.GetColor;
      set.bars.chassis?.frame.setTint(strain ? rgb(255, Math.round(150 + 80 * sp), Math.round(90 + 80 * sp))
        : low ? rgb(255, Math.round(200 * pulse), Math.round(200 * pulse)) : 0xffffff);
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
    this.updateBoss();
    this.updateRescueAlert();
    this.updateTally();
    const quiet=this.arena.stage?.sentence?.running||this.arena.ascentFarewell?.active;
    this.banner.setVisible(!quiet);this.styleMeter.parts.forEach(p=>p.setVisible(!quiet));
    this.bossUi?.setVisible(!quiet);
    const hush = quiet || this.chromeHidden || this.arena.allDead, up = new Set(); // (both on one man: one bar)
    for (const { bar } of this.foeBars) {
      bar.update(this.arena, this.time.now, Math.min(delta || 16, 100), {
        onBig: (f) => up.has(f) || !!this.bossUi?.has(f), covered: (r) => this.dialogue.covers(r), quiet: hush,
      });
      if (bar.root.visible) up.add(bar.f);
    }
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

