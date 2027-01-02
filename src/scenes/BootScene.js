// BootScene.js — Runs first. Loads what the menus show, and knows how to load and cut
// everything else (LoadingScene.js, on the way into a level, does it with the same code).

import { SHOP_ART } from '../data/shop.js';
import { FONT } from '../view/fonts.js';
import { TitleBackdrop, titleLogo, LOGO_X } from '../view/TitleBackdrop.js';
import { PORTRAIT_IDS } from '../data/speakers.js';
import { SPRITES } from '../data/sprites.js';
import { CRACKS, CRACK_FILES } from '../effects/floorArt.js';
import { SETTINGS } from '../config/settings.js';
import { MUSIC } from '../core/Music.js';
import { SFX } from '../core/Sfx.js';
import { buildEnemyArt, preloadEnemyOverrides } from '../view/enemyArt.js';
import { CHARACTER_STRIPS, ANIM_OVERRIDES, FX_STRIPS } from '../data/spriteStrips.js';
import { importFxStrip, paletteFrom, FX, FRAME } from '../view/stripImporter.js';
import { addPacked, packTexture, wholeW, wholeH } from '../view/packedFrames.js';
import { cutStrip } from '../view/stripCache.js';
import { ENEMY_STRIPS, ENEMY_ANIMS, LOOKS, scaredAnims, drawnAnim } from '../data/enemyStrips.js';
import { HERO_STRIPS, HERO_ANIMS } from '../data/heroStrips.js';
import { ENEMIES } from '../data/enemies.js';
import { CHARACTERS } from '../data/characters.js';
import { HUD_SRC, buildHudArt } from '../view/hudArt.js';
import { preloadGrounds, buildGrounds, buildSky, buildPillars, buildParallax, makeSeamless } from '../view/envArt.js';
import { PARALLAX_LAYERS } from '../data/parallax.js';
import { preloadLevelArt, buildLevelArt, isLevelArtKey } from '../view/levelArt.js';
import { preloadPropArt, buildPropArt, isPropArtKey } from '../view/propArt.js';
import { warmGore } from '../effects/goreArt.js';
import { introFinished } from '../core/StartupIntro.js';
import {HERO_HD} from '../data/heroHdAssets.js';
import {preloadHeroHd,installHeroHd} from '../view/heroHd.js';
import {preloadBladeFire,installBladeFire} from '../view/BladeFire.js';
import {RURIK_COMBO_SHEETS} from '../data/rurikCombo.js';
import {RURIK_IDLE_SHEETS} from '../data/rurikIdle.js';
import { preloadSkillTreeArt } from '../data/skillTreeArt.js';
import { scaleGearCoords } from '../data/ragdollGear.js';
import { SelectScene } from './SelectScene.js';
import { leanTiles } from '../view/wideTiles.js';
import { leanCanvases } from '../view/leanCanvases.js';
import { sift, unsift, markLoaded, publish, dropTextures } from '../view/packs.js';
import { CASTLE_GUARD } from '../data/levelPacks.js';
import { FLAILS } from '../data/flails.js';
import { setFlailTemplate } from '../view/flailCut.js';

// Enemy strips get the same crispness pass the heroes' sheets had (view/stripImporter.js
// unsharp; Dec 2026 fidelity pass: the cut-down grunts measured ~25% less edge detail).
const ENEMY_SHARPEN = 0.7;
// Enemies drawn bigger than the rest (a kind's `tuned` size, a boss's size: the butcher
// family 1.29+, Vorn and his kin 1.3+, Varek 1.75...) are cut this many times finer, so on
// screen they get about one texture pixel per screen pixel instead of being blown up and
// going soft (Nick, 2026-12-11: "cut big enemies at higher detail"). Their gore / gear /
// head coordinates (data/ragdollGear.js) are scaled to match. Capped at 1.5: graphics memory.
const ENEMY_HD = {
  gladiator: 1.5, butcher: 1.25, wagonmaster: 1.25, overseer: 1.25, headsman: 1.5,
  berserker: 1.25, orsk: 1.5, forgemaster: 1.5, warden: 1.25, houndmaster: 1.25,
  stalker: 1.25, woodsman: 1.25, king: 1.25,
  ironbound: 1.25, bowman: 1.25, arbalest: 1.25, // (both archers repainted 25 Dec: their new detail kept)
};

// Textures read only by Boot itself, to cut the game's sheets from (released once it has).
// what view/flailCut.js noted of each flail foe's poses, strip by strip (data/flails.js)
const FLAIL_NOTES = {};
const BOOT_ONLY_SOURCE = /^(props2src-|estrip-|hstrip-|lvlsrc-|sprsrc-|plxsrc-|plxcut-|groundsrc-|fxsrc-|hero-src-)|^(skysrc|pillarsrc|yard-backdrop-src)$/;

const LOAD_SHARE = 0.75; // (how much of the loading bar is the download; the rest is cutting the sprites)

export class BootScene extends Phaser.Scene {
  constructor(key = 'Boot') {
    super(key);
  }

  // Only what the title, the select and the menus show is loaded here; the rest waits for the
  // level that needs it (data/levelPacks.js sorts the files, scenes/LoadingScene.js loads them).
  preload() {
    leanTiles(this.game); // (before anything draws a tiled strip)
    leanCanvases(this.textures);
    this.groups = new Set(['menu']);
    sift(this, this.groups);
    this.queueArt();
    unsift(this);
    this.loadingScreen();
  }

  // Every picture and sound in the game, listed once. (LoadingScene goes through this same list:
  // new art is added here as ever, and is picked up by the levels that use it.)
  queueArt() {
    this.load.image('cover', 'assets/ui/title-oathkeepers.jpg'); // the title painting (scenes/TitleScene.js), first: the loading screen shows it
    this.load.image('select-logo', 'assets/ui/select/logo.png');
    preloadHeroHd(this);
    preloadBladeFire(this); // Oathkeeper's fire (view/BladeFire.js)
    for(const name of ['gallows','mechanisms','irvolino-bound','executioner-actions','executioner-lever'])this.load.image(`mill-${name}`,`assets/npcs/mill-rescue/${name}.png`);
    this.load.image('pause-frame','assets/ui/pause-frame.png');
    for(const side of ['foe','ally'])this.load.image(`dialogue-frame-${side}`,`assets/ui/dialogue/frame-${side}.png`); // the story's red / blue box paintings, cut to each box's size in view/DialogueBox.js
    this.load.image('executioner-banner','assets/ui/executioner-banner.png'); // the hangman's clock plaque (scenes/HUDScene.js)
    this.load.image('blood-ink-sheet','assets/fx/blood-ink-sheet.png');
    // the Ore Crusher's parts (view/CrusherView.js; tools/cut-crusher-parts.py)
    for (const part of ['hull', 'wreck', 'wheel', 'drum', 'arm']) this.load.image(`crusher-${part}`, `assets/enemies/crusher/${part}.png`);
    this.load.image('guard-fx-atlas','assets/fx/guard-fx-atlas.png'); // ChatGPT-painted block/parry hit-sparks + bits (view/GuardFX.js GUARD_ATLAS)
    this.load.image('impale-puncture-rim', 'assets/fx/impale-puncture-rim.png');
    this.load.image('smear-gold', 'assets/fx/smear/smear-gold.png');   // Rurik's painted sword smears (view/PaintedSmear.js)
    this.load.image('smear-steel', 'assets/fx/smear/smear-steel.png');
    this.load.image('volley-mark', 'assets/fx/volley-mark.png'); // where an arrow volley will land (view/StageView.js drawBombard)
    this.load.image('catapult-mark', 'assets/fx/catapult-mark.png'); // where a catapult stone will land: cracked, scorched ground (view/StageView.js drawCatapultMark)
    // the painted hit effects (ChatGPT 2027-01-01, tools/cut-hit-fx.py): archers' aim line, the point out of a
    // man's back, King Hakon's burning arc, the shock crescent (view/GuardFX.js draws its own only without it)
    for (const [k, f] of [['fx-aim-line', 'aim-line'], ['fx-impale-tip', 'impale-tip'], ['fx-hakon-arc', 'hakon-arc'], ['gfx-ring', 'shock-crescent']]) this.load.image(k, `assets/fx/${f}.png`);
    CRACKS.forEach((k, i) => this.load.image(k, CRACK_FILES[i])); // the floor split under a heavy landing, on any level (effects/floorArt.js)
    this.load.image('kingswrath-mark', 'assets/fx/kingswrath-mark.png'); // the brand Oathkeeper burns into the floor (effects/WrathFX.js cracks): ChatGPT 2027-01-01, painted wide and low for the side view, dark char + glowing cracks, no pale slabs
    this.load.image('rurik-oathkeeper-raised','assets/cinematics/rurik-oathkeeper-raised.png');
    this.load.image('hakon-farewell','assets/cinematics/church-hakon-farewell-somber.png');
    this.load.image('hakon-last-breath','assets/cinematics/church-hakon-last-breath-somber.png');
    this.load.image('hakon-dying','assets/cinematics/hakon-dying.png');
    this.load.image('hakon-mourned','assets/cinematics/church-hakon-mourned-somber.png');
    this.load.image('hakon-dead','assets/cinematics/hakon-dead.png');
    this.load.image('king-crown','assets/cinematics/king-crown.png'); // (his crown fallen on the church steps: view/NpcView.js)
    this.load.image('king-parting','assets/cinematics/king-parting.png'); // (King Hakon and his son swear to meet at the church: stage/KingHakon.js)
    this.load.image('town-church','assets/env/village/town-church.png');
    this.load.image('church-bearers-src','assets/npcs/church-bearers.png');
    this.load.image('church-bearers-elsbeth-src','assets/npcs/mill-rescue/church-bearers-elsbeth.png');
    this.cameras.main.setOrigin(0, 0).setZoom(SETTINGS.renderScale ?? 1); // draw at full resolution
    for (const [key, s] of Object.entries(SPRITES)) {
      this.load.image(key, HERO_HD.base.file);
      this.load.json(`${key}-data`, s.data);
    }
    for (const [key, file] of Object.entries(MUSIC)) this.load.audio(key, file);
    for (const [key, file] of Object.entries(SFX)) this.load.audio(key, file);
    preloadEnemyOverrides(this);
    this.load.image('shrine-oath-src', 'assets/env/shrine_oath.png'); // the painted oath shrine (view/TerrainView.js drawRests)
    this.load.image('water-src', 'assets/env/water.png'); // the painted stream (view/TerrainView.js drawPits)
    this.load.image('cage-src', 'assets/env/cage.png'); // the painted cage (view/NpcView.js drawCaptive)
    // Vincent's own iron cage on the gatehouse landing, shut and broken open (ChatGPT, 2026-11-28;
    // cut out clean beforehand, view/NpcView.js drawGatewright)
    // the Gallows Wood cage carts' live prisoners and the bars drawn over them (view/CageCartView.js;
    // ChatGPT 2026-12-05, tools/bake-caged-row.py and tools/bake-empty-cage-cart.py)
    for (const who of ['man', 'woman', 'old', 'wenna']) this.load.spritesheet(`caged-${who}`, `assets/sprites/npc/caged_${who}.png`, { frameWidth: 220, frameHeight: 300 });
    this.load.image('cagecart-bars', 'assets/env/wood/cage_cart_bars.webp');
    this.load.image('vcage-shut', 'assets/env/gates/vincent_cage_shut.png');
    this.load.image('vcage-open', 'assets/env/gates/vincent_cage_open.png');
    this.load.image('bolt-src', 'assets/fx/crossbow-bolt.png'); // the Arbalester's heavy bolt, every level (view/ProjectileView.js)
    this.load.image('arrow-src', 'assets/fx/arrow.png'); // the painted Ashen war arrow, cut out (view/StageView.js 'arrow-fly')
    this.load.image('lantern-src', 'assets/env/lantern.png'); // the painted lantern post (view/TerrainView.js drawLanterns)
    // the Burning Village's torch posts and the mill's raised floor (view/TerrainView.js; until
    // they're painted, docs/level1-art-prompts.md, both are drawn in code)
    this.load.image('village-torch-src', 'assets/env/village/torch.png');
    this.load.image('village-mill-src', 'assets/env/village/mill_floor.png');
    this.load.image('gates-brazier-src', 'assets/env/gates/brazier.png');
    // the Burning Roofs' three chimney stacks up to the boy, painted and cut out (view/TerrainView.js drawChimney)
    for (const i of [1, 2, 3]) this.load.image(`village-chimney-${i}`, `assets/env/village/chimney_${i}.png`);
    // (and one painted dark capstone stack for all three: the old caps read pale, like snow; Nick's second level 1 review)
    this.load.image('village-chimney-cap', 'assets/env/village/chimney_cap.png');
    this.load.image('keep-hall', 'assets/env/keep_hall.png'); // the Black Keep's throne room (scenes/CutawayScene.js)
    this.load.image('malgor-helm', 'assets/cinematics/malgor-helm.png'); // Malgor's helm rolls across the hall in Black Keep scene V (ChatGPT, 23 Nov)
    // the war table, the same table knocked over, the thrown map and the burned captain's ash (Black Keep scenes I-V; ChatGPT, 27 Nov)
    for (const k of ['keep-war-table', 'keep-war-table-fallen', 'keep-floor-map', 'keep-captain-ash']) this.load.image(k, `assets/cinematics/${k}.png`);
    // the war map's pieces: the Oath Keepers' standard, the king's black marker, and his marker knocked over (ChatGPT, 27 Nov)
    for (const k of ['map-oath-token', 'map-king-flag', 'map-king-flag-fallen']) this.load.image(k, `assets/cinematics/${k}.png`);
    this.load.image('keep-war-map', 'assets/cinematics/keep-war-map.jpg'); // the king's war map after each Black Keep scene (ChatGPT, 23 Nov)
    this.load.image('bridge-log-src', 'assets/env/bridge_log.png'); // the painted log bridge (view/TerrainView.js drawBlock)
    this.load.image('wood-raft', 'assets/env/wood/bridge_raft.png'); // Gallows Wood's ford footbridge, four lashed logs (ChatGPT, 2026-11-27; view/TerrainView.js drawLogRaft)
    this.load.image('bodies-src', 'assets/env/bodies.png'); // the painted fallen villagers (view/NpcView.js drawBodies)
    this.load.image('bodies2-src', 'assets/env/bodies2.png'); // three more of them (Nick's level 1 review, 2026-11-03)
    this.load.spritesheet('stable-master', 'assets/npcs/stable-master-frames.png',{frameWidth:676,frameHeight:480}); // (AI-upscaled 2x, 4 x 2 frames, 2026-12-07: view/StableMasterView.js draws it at half)
    this.load.image('gore-painted-atlas','assets/fx/gore-painted-atlas.png');
    this.load.image('gore-organs-atlas','assets/fx/gore-organs-atlas.png'); // high-detail organs and gut (effects/goreArt.js ORGAN_CELLS)
    this.load.image('rubble-wall-src', 'assets/env/mine/rubble_wall.png'); // the cave's boulder wall (view/TerrainView.js drawRubble)
    this.load.image('collapse-wall-src', 'assets/env/mine/collapse_wall.png'); // the mine's spike chase: the wall's face (view/StageView.js paintedCollapse)
    this.load.image('collapse-spikes-src', 'assets/env/mine/collapse_spikes.png'); // ...and its six spikes
    this.load.image('rockfall-src', 'assets/env/mine/rockfall.png'); // the falling rock: the slab and its heap (view/StageView.js paintedRockfall)
    for (const [name, s] of Object.entries(FX_STRIPS)) this.load.image(`fxsrc-${name}`, s.file);
    for (const [id, strips] of Object.entries(ENEMY_STRIPS)) {
      for (const [name, s] of Object.entries(strips)) this.load.image(`estrip-${id}-${name}`, s.file);
    }
    for (const [id, F] of Object.entries(FLAILS)) this.load.image(`eflail-${id}`, F.ball.file); // (a real ball and chain: view/FlailSim.js)
    this.load.image('sprite-palette', 'tools/sprite-pipeline/palette.png');
    this.load.image('hud-src', HUD_SRC);
    // character select (scenes/SelectScene.js): the cathedral, and each hero's full-body art
    this.load.image('select-bg', 'assets/ui/select-bg.jpg');
    SelectScene.preloadArt(this.load); // (the info box, busts and logo)
    for (const id of Object.keys(CHARACTERS)) this.load.image(`hero-src-${id}`, `assets/ui/hero-${id}-hd.png`);
    this.load.image('oathkeeper-art', 'assets/ui/oathkeeper.png'); // Rurik's blade, painted (the skill screen's lore page)
    preloadSkillTreeArt(this); // (the skill tree, painted: data/skillTreeArt.js)
    this.load.image('yard-backdrop-src', 'assets/env/yard/backdrop.jpg'); // THE TRAINING YARD's own calm panorama (ChatGPT, 25 Dec)
    this.load.image('props-hd-src', 'assets/env/props-hd.png'); // the breakables, repainted
    this.load.image('props-src', 'assets/env/props.png'); // painted props & traps (view/propSheet.js)
    // THE TRAVELLING SHOP (ChatGPT, 27 Dec: data/shop.js, view/ShopView.js, scenes/ShopScene.js)
    this.load.spritesheet('shop-trader', 'assets/npcs/shop-trader.png', { frameWidth: SHOP_ART.trader.w, frameHeight: SHOP_ART.trader.h });
    this.load.image('shop-trader-portrait', 'assets/ui/shop-trader-portrait.png');
    this.load.spritesheet('shop-icons', 'assets/ui/shop-icons.png', { frameWidth: SHOP_ART.icon, frameHeight: SHOP_ART.icon });
    this.load.spritesheet('shop-coin', 'assets/ui/shop-coin.png', { frameWidth: SHOP_ART.coin, frameHeight: SHOP_ART.coin });
    this.load.spritesheet('shop-raven', 'assets/npcs/shop-raven.png', { frameWidth: SHOP_ART.raven.w, frameHeight: SHOP_ART.raven.h });
    this.load.image('pickups-hd-src', 'assets/env/pickups-hd.png'); // the pickups, repainted (until then: cut from props.png)
    preloadGrounds(this);
    // the layered backdrop (data/parallax.js): any layer not painted yet simply isn't there
    for (const L of PARALLAX_LAYERS) this.load.image(`plxsrc-${L.name}`, `assets/env/parallax/${L.file}`);
    preloadLevelArt(this); // (the campaign levels' painted art: data/levelArt.js)
    preloadPropArt(this); // (the props and debris repainted, 2026-11-02: view/propArt.js)
    for (const p of ['rage', 'hurl', 'cast', 'defy']) this.load.image(`king-${p}`, `assets/enemies/king_vaurath_${p}.png`); // his acts in the Black Keep scenes (ChatGPT, 23 Nov)
    for (const p of ['idle', 'listen', 'speak', 'point', 'loom', 'fury']) this.load.image(`king-${p}`, `assets/enemies/king_vaurath_${p}.png`); // his idle and talking poses (ChatGPT, 5 Dec)
    for (const p of ['ready', 'attention', 'salute', 'eager', 'grip', 'boast']) this.load.image(`malgor-${p}`, `assets/enemies/malgor_${p}.png`); // Malgor's, beside him (ChatGPT, 5 Dec)
    this.load.image('king-vaurath', 'assets/enemies/king_vaurath_stand.png'); // the king in his cutaways (scenes/CutawayScene.js)
    // the speakers' portraits for the dialogue box (data/speakers.js; one not painted yet gets a stand-in)
    for (const id of PORTRAIT_IDS) this.load.image(`portrait-${id}`, `assets/ui/portraits/${id}.png`);
    this.load.image('hud-death-sigil', 'assets/ui/death-sigil.png'); // the Oathkeepers' sigil that snaps in two when the last hero falls (ChatGPT, 27 Dec: view/DeathScreen.js)
    this.load.spritesheet('hud-hurt', 'assets/ui/hud-hurt.webp', { frameWidth: 128, frameHeight: 128 }); // the heroes' hurt faces by the bars, five each (ChatGPT, 25 Dec: scenes/HUDScene.js)
    this.load.on('loaderror', (file) => { if (!file.key?.startsWith('plxsrc-') && !file.key?.startsWith('portrait-') && !isLevelArtKey(file.key) && !isPropArtKey(file.key) && file.key !== 'boss' && file.key !== 'fxsrc-earthwall' && file.key !== 'fxsrc-torchflame' && !['fx-aim-line', 'fx-impale-tip', 'pickups-hd-src', 'village-torch-src', 'village-mill-src', 'gates-brazier-src'].includes(file.key) && !file.key?.startsWith('village-chimney-')) console.warn(`[boot] Could not load ${file.src}`); }); // (unpainted backdrop layers are expected)
  }

  // The loading screen: the title painting, dark and still, the gold logo and one bar that
  // fills once, through the download and the cutting after it. The two pictures are asked for
  // first (preload), and come up as soon as they're in. Logo and bar sit in the dark storm on
  // the left, where the title puts its logo (Nick 2026-12-27: not across the heroes).
  loadingScreen() {
    const RS = SETTINGS.renderScale ?? 1;
    this.cameras.main.setOrigin(0, 0).setZoom(RS); // (Boot draws this in preload, before create sets it)
    const cx = LOGO_X; const y = 486; const w = 236;
    const back = this.add.container(0, 0);
    const when = (key, fn) => (this.textures.exists(key) ? fn() : this.load.on(`filecomplete-image-${key}`, fn));
    when('cover', () => back.add(new TitleBackdrop(this, { still: true }).setAlpha(0).img));
    when('select-logo', () => { const l = titleLogo(this, cx, 118, 282); if (l) this.tweens.add({ targets: l.setAlpha(0), alpha: 1, duration: 500 }); });
    this.loadBack = back;
    // the bar: a sunken iron trough with a gold rim, and a molten-gold fill that glows at its
    // tip, both drawn at render resolution so they stay sharp
    loadBarArt(this, w, RS);
    this.add.image(cx, y, 'load-bar-trough').setScale(1 / RS);
    this.loadBarW = w;
    this.loadBar = this.add.image(cx - w / 2, y, 'load-bar-fill').setOrigin(0, 0.5).setScale(1 / RS).setCrop(0, 0, 0, 0);
    this.loadTip = this.add.image(cx - w / 2, y, 'load-bar-tip').setScale(1 / RS).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.loadText = this.add.text(cx, y + 11, 'LOADING', { fontFamily: FONT.carved, fontSize: '12px', fontStyle: '600', color: '#d8c29a', letterSpacing: 3 })
      .setOrigin(0.5, 0).setShadow(0, 1, '#000000', 3, false, true);
    this.load.on('progress', (v) => this.showLoaded(v * LOAD_SHARE));
  }

  showLoaded(v) {
    const RS = SETTINGS.renderScale ?? 1;
    const px = (this.loadBarW ?? 236) * Math.max(0, Math.min(1, v));
    const tex = this.loadBar.texture.getSourceImage();
    this.loadBar.setCrop(0, 0, Math.round(px * RS), tex.height);
    this.loadTip.setPosition(this.loadBar.x + px, this.loadBar.y).setAlpha(v > 0.005 && v < 0.999 ? 1 : 0);
    const pic = this.loadBack.list[0];
    if (pic && pic.alpha < 1) pic.setAlpha(Math.min(1, pic.alpha + 0.12)); // (fades up as the bar moves)
  }

  create() {
    // Hakon's dialogue portrait is the face from his new character painting.
    if(this.groups.has('shared')&&this.textures.exists('hakon-dying')) {
      const src=this.textures.get('hakon-dying').getSourceImage();
      const c=document.createElement('canvas');c.width=c.height=128;
      const ctx=c.getContext('2d');ctx.fillStyle='#151116';ctx.fillRect(0,0,128,128);
      const side=src.height*0.34;
      ctx.drawImage(src,src.width*0.34,src.height*0.02,side,side,0,0,128,128);
      if(this.textures.exists('portrait-hakon'))this.textures.remove('portrait-hakon');
      this.textures.addCanvas('portrait-hakon',c);
    }
    // Slice each sheet into frames named f0, f1, f2... and keep pixels crisp.
    for (const key of Object.keys(SPRITES)) {
      const meta = this.cache.json.get(`${key}-data`);
      if (!meta || !this.textures.exists(key)) continue;
      let tex = this.textures.get(key);
      meta.visualRes=HERO_HD.res;
      const fw=meta.frameWidth*HERO_HD.res,fh=meta.frameHeight*HERO_HD.res;
      const cols = Math.floor(tex.source[0].width / fw);
      if (!tex.has('f0')) tex = packTexture(this.textures, key, { frames: meta.frameCount, cols, fw, fh });
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }

    if (!this.textures.exists('dot')) this.makeDots();
    if (this.groups.has('shared')) { // (their painted sheets have just come in)
      buildEnemyArt(this); // paint every enemy's body parts (view/enemyArt.js)
      warmGore(this);      // pre-paint wounds, bones and organs (effects/goreArt.js)
    }
    this.finish();
  }

  makeDots() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
    g.generateTexture('dot', 8, 8); // round particle / blood drop
    g.clear();
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 4, 4);
    g.generateTexture('px', 4, 4);  // square chunk
    g.destroy();
  }

  // The slow part — cutting the sprite strips — runs a strip at a time with a progress
  // bar, so the screen never just freezes; cut sheets are kept between visits
  // (view/stripCache.js), so it's only slow the first time.
  async finish() {
    const t0 = performance.now();
    this.cutTotal = this.textures.getTextureKeys().filter((k) => /^(estrip|hstrip|strip)-/.test(k)).length;
    this.cutDone = 0;
    this.cutFresh = 0;
    this.loadText.setText('SHARPENING THE BLADES');
    try {
      await this.buildStrips();
    } catch (err) {
      console.warn('[boot] strips failed', err);
    }
    console.info(`[boot] sprite strips ready in ${Math.round(performance.now() - t0)} ms (${this.cutFresh} cut, ${this.cutDone - this.cutFresh} from cache)`);
    if (!this.sys.isActive()) return;
    if (this.groups.has('shared')) buildHudArt(this, 0.19, SETTINGS.renderScale ?? 1); // knight-armour bars (view/hudArt.js)
    publish(this, 'grounds', buildGrounds(this));    // high-res floor options (view/envArt.js)
    if (this.groups.has('road')) {
      this.registry.set('sky', buildSky(this));
      this.registry.set('pillars', buildPillars(this));
    }
    publish(this, 'parallax', buildParallax(this, PARALLAX_LAYERS));
    if (this.textures.exists('yard-backdrop-src')) makeSeamless(this, 'yard-backdrop-src', 'yard-backdrop', 0.06); // (it tiles: ArenaScene.drawOwnBackdrop)
    publish(this, 'levelArt', buildLevelArt(this));
    publish(this, 'propArt', buildPropArt(this));
    this.buildHeroArt();
    this.releaseSources();
    markLoaded(this.groups);
    await this.done();
  }

  async done() {
    await introFinished; // the opening cinematic crossfades into the title (core/StartupIntro.js)
    if (this.sys.isActive()) this.scene.start('Title');
  }

  // One strip: from the cache if it's there, else cut now. Lets the screen redraw between
  // fresh cuts so the bar moves.
  async cut(img, spec, palette, pack = false) {
    const out = await cutStrip(img, spec, palette, pack);
    this.cutDone++;
    this.showLoaded(LOAD_SHARE + (1 - LOAD_SHARE) * Math.min(1, this.cutDone / (this.cutTotal || 1)));
    if (!out.cached) {
      this.cutFresh++;
      await new Promise((r) => setTimeout(r, 0));
    }
    return out;
  }

  // The paintings everything above was cut from are done with: let them go. Each loaded
  // image sits on the graphics card as a texture of its own, beside the sheet cut from it
  // (about 1.9 GB of the 4.2 GB this game loads), and a card that runs short of memory
  // stutters. Only what Boot alone reads goes; pieces cut later in the game keep theirs.
  releaseSources() {
    const T = this.textures;
    dropTextures(T, T.getTextureKeys().filter((key) => BOOT_ONLY_SOURCE.test(key)));
  }

  // Character-select hero art: painted on black, cut out and trimmed to the figure here
  // (texture `hero-<id>`, drawn at half scale for crispness). Missing art = no texture.
  buildHeroArt() {
    for (const id of Object.keys(CHARACTERS)) {
      const key = `hero-src-${id}`;
      if (!this.textures.exists(key)) continue;
      try {
        const { canvas } = importFxStrip(this.textures.get(key).getSourceImage(), { frames: 1, height: 400 });
        if (this.textures.exists(`hero-${id}`)) this.textures.remove(`hero-${id}`);
        this.textures.addCanvas(`hero-${id}`, canvas);
      } catch (err) {
        console.warn(`[boot] hero art ${id} failed`, err);
      }
    }
  }

  // Named enemies' sprite strips (data/enemyStrips.js), cut at twice the detail. An
  // enemy gets a sheet once all its strips are in; until then it keeps the paper doll.
  // Returns { id: { key, anims, res, fw, fh, ax, ay } }.
  async buildEnemyStrips(src) {
    const RES = 2;
    const sheets = {};
    for (const [id, strips] of Object.entries(ENEMY_STRIPS)) {
      const E = ENEMIES[id] ?? ENEMIES[LOOKS[id]]; // (a boss's own look: his kind's size)
      const target = Math.round((E?.body.h ?? 110) * 1.07); // Ulric: 108 body -> 116 art
      const cell = E?.cell ?? 1;
      const hd = new URLSearchParams(location.search).has('nohd') ? 1 : (ENEMY_HD[id] ?? 1);
      scaleGearCoords(id, hd);
      const have = new Set();
      let fw = 0; let fh = 0;
      if (!Object.keys(strips).some((name) => src(`estrip-${id}-${name}`))) continue; // (nothing new of his)
      // his painted flail is looked for by its looks (view/flailCut.js), then swung for real
      const flail = FLAILS[id] && this.textures.exists(`eflail-${id}`) ? (FLAIL_NOTES[id] ??= {}) : null; // (kept between levels, like his cut sheets)
      if (flail) {
        const im = this.textures.get(`eflail-${id}`).getSourceImage();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
        const B = FLAILS[id].ball;
        setFlailTemplate(id, { data: cx.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, cx: B.cx, cy: B.cy, r: B.r });
      }
      for (const [name, s] of Object.entries(strips)) {
        const img = src(`estrip-${id}-${name}`);
        if (!img) { // (cut on the way into an earlier level: still here)
          const was = this.textures.exists(`enemy-${id}-${name}`) && this.textures.getFrame(`enemy-${id}-${name}`, 'f0');
          if (was) { fw = wholeW(was); fh = wholeH(was); have.add(name); }
          continue;
        }
        try {
          // (cell: an outsize enemy's frames are cut that many times the usual size, at
          //  the same detail per pixel, so he fits his frame and stays as sharp as the rest)
          const out = await this.cut(img, { target: target / cell, bgLevel: 'auto', sharpen: ENEMY_SHARPEN, ...s, res: RES * cell * hd }, null, true); // (bgLevel: stripImporter blackLevel)
          const tk = `enemy-${id}-${name}`;
          if (this.textures.exists(tk)) this.textures.remove(tk);
          const tex = this.textures.addCanvas(tk, out.canvas);
          if (out.cells) addPacked(tex, out.cells, out.fw, out.fh);
          else for (let i = 0; i < out.count; i++) tex.add(`f${i}`, 0, i * out.fw, 0, out.fw, out.fh);
          fw = out.fw; fh = out.fh;
          have.add(name);
          if (flail && out.flail) flail[name] = out.flail;
          dropTextures(this.textures, [`estrip-${id}-${name}`]); // (cut: his painting has done its work)
        } catch (err) {
          console.warn(`[boot] enemy strip ${id}/${name} failed`, err);
        }
      }
      // only switch an enemy over once its whole set is in (no half-animated enemies)
      const whole = !Object.entries(strips).some(([name, s]) => !s.optional && !have.has(name));
      if (!whole && !CASTLE_GUARD.includes(id)) continue;
      const anims = {};
      for (const [a, o] of Object.entries(ENEMY_ANIMS[id] ?? {})) {
        const drawn = drawnAnim(o, have); if (drawn) anims[a] = drawn;
      }
      // one-armed and terrified: a set per lost arm, only when both its strips are in
      const scared = {};
      for (const side of ['B', 'F', 'N']) {
        if (have.has(`flee${side}`) && have.has(`cower${side}`)) scared[side] = scaredAnims(side, id);
      }
      // (the ball's radius, frame px: the middle of what was measured in every pose)
      if (flail) {
        const rs = Object.entries(flail).filter(([k]) => k !== 'r').flatMap(([, v]) => v).filter(Boolean).filter(Boolean).map((n) => n.ball[2] / 1.12).sort((p, q) => p - q);
        if (rs.length) flail.r = rs[rs.length >> 1];
      }
      const sheet = { key: `enemy-${id}`, anims, scared, flail: flail?.r ? flail : null, res: RES * hd, hd, fw, fh, ax: (FRAME.AX + (strips.walk?.wide ?? 0)) * RES * cell * hd, ay: FRAME.AY * RES * cell * hd };
      if (whole) sheets[id] = sheet;
      // (standing guard in the castle scenes he needs only a pose or two: scenes/CutawayScene.js figure)
      if (CASTLE_GUARD.includes(id)) this.registry.set('castleFigures', { ...this.registry.get('castleFigures'), [id]: sheet });
    }
    return sheets;
  }

  // The strip-only heroes (data/heroStrips.js: the Mage, the Rogue), cut like the enemies.
  // A hero gets a sheet once every strip he needs is in. Returns { id: { key, anims, ... } }.
  async buildHeroStrips(src) {
    const RES = 2;
    const sheets = {};
    for (const [id, h] of Object.entries(HERO_STRIPS)) {
      const have = new Set();
      let fw = 0; let fh = 0;
      for (const [name, s] of Object.entries(h.strips)) {
        const img = src(`hstrip-${id}-${name}`);
        if (!img) continue;
        try {
          const out = await this.cut(img, { ref: 0, target: h.target, ...s, res: RES }, null, true);
          const tk = `hero-${id}-${name}`;
          if (this.textures.exists(tk)) this.textures.remove(tk);
          const tex = this.textures.addCanvas(tk, out.canvas);
          if (out.cells) addPacked(tex, out.cells, out.fw, out.fh);
          else for (let i = 0; i < out.count; i++) tex.add(`f${i}`, 0, i * out.fw, 0, out.fw, out.fh);
          fw = out.fw; fh = out.fh;
          have.add(name);
        } catch (err) {
          console.warn(`[boot] hero strip ${id}/${name} failed`, err);
        }
      }
      if (h.needs.some((n) => !have.has(n))) continue;
      // optional animations (back/front views, a real idle) only if their strips loaded
      const anims = {};
      for (const [k, a] of Object.entries(HERO_ANIMS[id])) if (!a.needs || a.needs.every((n) => have.has(n))) anims[k] = a;
      if (anims.idleStrip) { anims.idle = anims.idleStrip; delete anims.idleStrip; }
      for (const k of Object.keys(anims)) if (k.endsWith('Smash')) { anims[k.slice(0, -5)] = anims[k]; delete anims[k]; }
      sheets[id] = { key: `hero-${id}`, anims, res: RES, fw, fh, ax: FRAME.AX * RES, ay: FRAME.AY * RES };
    }
    return sheets;
  }

  // Cut the extra animation strips into frames (view/stripImporter.js) and switch the
  // animations that use them over (data/spriteStrips.js).
  async buildStrips() {
    const src = (k) => (this.textures.exists(k) ? this.textures.get(k).getSourceImage() : null);
    const palette = paletteFrom(src('sprite-palette'));
    for (const [key, strips] of Object.entries(CHARACTER_STRIPS)) {
      if(key==='ulric'||key==='ulricOath')continue; // HD strips are already compiled.
      const meta = this.cache.json.get(`${key}-data`);
      if (!meta) continue;
      const have = new Set();
      const scales = {};
      for (const [name, s] of Object.entries(strips)) {
        const img = src(`strip-${key}-${name}`);
        if (!img) continue;
        try {
          // ChatGPT fits the figures to the image height, so "same scale" means the same
          // share of the image height: rescale by the height ratio.
          const from = s.scaleFrom && scales[s.scaleFrom];
          const spec = from ? { ...s, scale: from.scale * (from.h / img.height) * (s.sizeFix ?? 1) } : s;
          const { canvas, count, scale, swords } = await this.cut(img, spec, palette);
          scales[name] = { scale, h: img.height };
          const tk = `${key}-${name}`;
          if (this.textures.exists(tk)) this.textures.remove(tk);
          const tex = this.textures.addCanvas(tk, canvas);
          const cw = canvas.width / count; // (wider than the standard cell for strips marked `wide`)
          for (let i = 0; i < count; i++) tex.add(`f${i}`, 0, i * cw, 0, cw, meta.frameHeight);
          meta.stripOrigin = meta.stripOrigin ?? {};
          meta.stripOrigin[name] = (meta.anchorX + (cw - meta.frameWidth) / 2) / cw;
            (meta.stripSwords??={})[name]=swords;
          tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
          have.add(name);
        } catch (err) {
          console.warn(`[boot] strip ${key}/${name} failed`, err);
        }
      }
      for (const [anim, o] of Object.entries(ANIM_OVERRIDES[key] ?? {})) {
        if ((o.needs ?? []).every((n) => have.has(n))) meta.anims[anim] = o;
      }
    }
    const foes = await this.buildEnemyStrips(src);
    this.registry.set('enemySprites', { ...this.registry.get('enemySprites'), ...foes });
    this.registry.set('heroSprites', installHeroHd(this));
    installBladeFire(this, [...HERO_HD.sheets, ...RURIK_COMBO_SHEETS, ...RURIK_IDLE_SHEETS].filter(s => s.key === 'ulricOath' && s.baseFirst == null));
    for (const [name, s] of Object.entries(FX_STRIPS)) {
      const img = src(`fxsrc-${name}`);
      if (!img) continue;
      const { canvas, count, fw, fh } = importFxStrip(img, s);
      const tk = `fx-${name}`;
      if (this.textures.exists(tk)) this.textures.remove(tk);
      const tex = this.textures.addCanvas(tk, canvas);
      for (let i = 0; i < count; i++) tex.add(`f${i}`, 0, i * fw, 0, fw, fh);
      FX[name] = { key: tk, count, fw, fh, fps: s.fps ?? 12 };
    }
  }
}



// The loading bar's three pictures (BootScene.loadingScreen), made once on canvases at the
// render scale: the trough (dark, sunken, gold-rimmed), the fill (molten gold, lit from above)
// and the glow at the fill's tip.
function loadBarArt(scene, w, RS) {
  if (scene.textures.exists('load-bar-trough')) return;
  const make = (key, cw, ch, draw) => {
    const c = document.createElement('canvas'); c.width = Math.ceil(cw * RS); c.height = Math.ceil(ch * RS);
    const g = c.getContext('2d'); g.scale(RS, RS); draw(g); scene.textures.addCanvas(key, c);
  };
  const H = 6; const pad = 3;
  const round = (g, x, y, rw, rh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + rw, y, x + rw, y + rh, r); g.arcTo(x + rw, y + rh, x, y + rh, r); g.arcTo(x, y + rh, x, y, r); g.arcTo(x, y, x + rw, y, r); g.closePath(); };
  make('load-bar-trough', w + pad * 2 + 2, H + pad * 2 + 2, (g) => {
    const tw = w + pad * 2; const th = H + pad * 2;
    round(g, 1, 1, tw, th, 3);
    const rim = g.createLinearGradient(0, 1, 0, 1 + th);
    rim.addColorStop(0, '#d9b36a'); rim.addColorStop(0.5, '#7a5526'); rim.addColorStop(1, '#3a2510');
    g.fillStyle = rim; g.fill();
    round(g, 2.2, 2.2, tw - 2.4, th - 2.4, 2.2);
    const well = g.createLinearGradient(0, 2, 0, th);
    well.addColorStop(0, '#050304'); well.addColorStop(1, '#1c1310');
    g.fillStyle = well; g.fill();
  });
  make('load-bar-fill', w, H, (g) => {
    const f = g.createLinearGradient(0, 0, 0, H);
    f.addColorStop(0, '#fff0b8'); f.addColorStop(0.35, '#f2b84a'); f.addColorStop(0.7, '#c2701c'); f.addColorStop(1, '#6e3008');
    round(g, 0, 0, w, H, 2); g.fillStyle = f; g.fill();
    const warm = g.createLinearGradient(0, 0, w, 0);
    warm.addColorStop(0, 'rgba(120,20,0,0.35)'); warm.addColorStop(1, 'rgba(255,200,90,0)');
    g.fillStyle = warm; g.fill();
  });
  make('load-bar-tip', 28, 28, (g) => {
    const r = g.createRadialGradient(14, 14, 0, 14, 14, 14);
    r.addColorStop(0, 'rgba(255,236,170,0.95)'); r.addColorStop(0.25, 'rgba(255,170,60,0.55)'); r.addColorStop(1, 'rgba(255,90,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 28, 28);
  });
}
