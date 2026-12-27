// LoadingScene.js — The way into a level: lets go of the pictures the last one used and this one
// doesn't, loads and cuts the ones it does (data/levelPacks.js), then starts the arena.
//
// ArenaScene asks for it itself (view/packs.js goLoad) whenever something it needs isn't in: from
// the select, CONTINUE, on to the next level, a test jump, a restart. So nothing that starts the
// arena has to know about it. It is BootScene with another list: the same files, the same
// cutting, the same painting, logo and bar.
//
// ONLINE both machines come through here at every start and neither goes on before both are done
// (net/Session.js sayLoaded): the first tick finds the same level on both sides.

import { BootScene } from './BootScene.js';
import { SETTINGS } from '../config/settings.js';
import { FONT } from '../view/fonts.js';
import { InputManager } from '../core/InputManager.js';
import { NetSession } from '../net/Session.js';
import { groupOf, loadOrder } from '../data/levelPacks.js';
import { sift, unsift, packFor, missing, freeUnused, forget } from '../view/packs.js';

const PATIENCE = 20000; // ms alone at the finished bar before going on without the partner is offered

const fileId = (f) => `${f.type}|${f.key}`;

export class LoadingScene extends BootScene {
  constructor() { super('Loading'); }

  init(data) { this.run = data; }

  preload() {} // (create does it, once the last level has let go: see begin)

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(SETTINGS.renderScale ?? 1);
    this.load.removeAllListeners(); // (from the last time through)
    this.loadText = null; this.session = null; this.waiting = false; this.lots = null; this.shares = null;
    this.pack = packFor(this, this.run);
    this.groups = new Set(missing(this.pack));
    if (this.run.mode === 'net') this.setupNet();
    if (this.groups.size) this.loadingScreen();
    // (the arena just closed takes its HUD down a frame or two after it: nothing may be let go
    // while that still draws)
    this.time.delayedCall(80, () => this.begin());
  }

  begin() {
    if (!this.groups.size) { this.done(); return; }
    this.startedAt = performance.now();
    const freed = freeUnused(this, this.pack);
    console.info(`[packs] ${this.run.stage ?? 'oath'}: ${this.groups.size} groups to load, ${freed.length} textures let go`);
    // (a few foes at a time: data/levelPacks.js loadOrder. The bar runs through all of it, each
    // lot taking the share of it that its files are of them all)
    this.lots = loadOrder(this.groups);
    const files = this.lots.map(() => 0);
    this.queue((f) => { const g = groupOf(f.key, f.type); const i = this.lots.findIndex((l) => l.has(g)); if (i >= 0) files[i]++; return false; });
    const all = files.reduce((a, n) => a + n, 0) || 1;
    this.shares = files.map((n, i) => [files.slice(0, i).reduce((a, m) => a + m, 0) / all, n / all]);
    this.lot = -1;
    this.nextLot();
  }

  nextLot() {
    this.groups = this.lots[++this.lot];
    this.asked = new Map(); // every file of the lot
    this.absent = new Set(); // ...and the ones that aren't there at all (not painted yet)
    this.queue();
    this.load.on('loaderror', (f) => { const no = f.xhrLoader?.status; if (no >= 400 && no < 500) this.absent.add(fileId(f)); });
    this.load.once('complete', () => this.rescue());
    this.load.start();
  }

  // What the network dropped, or the browser couldn't open (a private window runs short of room
  // for downloads after a few levels), is asked for once more: a picture plainly, as a web page
  // would, the rest as before. What still won't come leaves its group unloaded (done), so the
  // next way in tries again.
  async rescue() {
    const lost = this.lost();
    if (lost.length) console.warn(`[packs] asking again for ${lost.length} files`);
    await Promise.all(lost.filter((f) => f.type === 'image').map((f) => new Promise((ok) => {
      const img = new Image();
      img.onload = () => { if (!this.textures.exists(f.key)) this.textures.addImage(f.key, img); ok(); };
      img.onerror = ok;
      img.src = window.assetPackUrl?.(f.url) ?? f.url; // (the itch build's packs: tools/asset-packs.js)
    })));
    const rest = new Set(this.lost().filter((f) => f.type !== 'image').map(fileId));
    if (!rest.size) { this.build(); return; }
    this.queue((f) => rest.has(fileId(f)));
    this.load.once('complete', () => this.build());
    this.load.start();
  }

  lost() {
    return [...this.asked.values()].filter((f) => !this.absent.has(fileId(f)) && !this.has(f));
  }

  has(f) {
    if (f.type === 'audio') return this.cache.audio.exists(f.key);
    if (f.type === 'json') return this.cache.json.exists(f.key);
    return this.textures.exists(f.key);
  }

  queue(want = null) {
    this.load.off('loaderror'); // (queueArt listens anew each time)
    sift(this, this.groups, want ?? ((f) => {
      if (!this.groups.has(groupOf(f.key, f.type)) || this.has(f)) return false;
      this.asked.set(fileId(f), { type: f.type, key: f.key, url: f.url }); // (not the file itself: it would hold its picture)
      return true;
    }));
    this.queueArt();
    unsift(this);
  }

  showLoaded(v) {
    const [from, share] = this.shares?.[this.lot] ?? [0, 1];
    super.showLoaded(from + v * share);
  }

  // (BootScene.create: slice, cut and build whatever came in, then `done`)
  build() {
    // (noted now: the paintings go once they're cut. Not what every level shares: a sound the
    // browser can't play would have all of it built again each time)
    this.short = this.lost().map((f) => groupOf(f.key, f.type)).filter((g) => g !== 'shared');
    super.create();
  }

  // (BootScene.finish, after each lot)
  done() {
    if (this.short?.length) { console.warn(`[packs] not all in: ${[...new Set(this.short)].join(', ')}`); forget(this.short); this.short = null; }
    if (this.lots && this.lot < this.lots.length - 1) { this.nextLot(); return; }
    this.lots = null;
    if (this.startedAt) super.showLoaded(1);
    if (this.startedAt) console.info(`[packs] ${this.run.stage ?? 'oath'} ready in ${Math.round(performance.now() - this.startedAt)} ms`);
    this.startedAt = 0;
    if (!this.session) { this.go(); return; }
    this.session.sayLoaded();
    this.waiting = true;
    this.waitedFrom = performance.now();
    this.controls = new InputManager(this);
    this.update();
  }

  go() {
    this.waiting = false;
    // (keepSession: online, the session made here is the one the arena plays on)
    this.scene.start('Arena', { ...this.run, loaded: true, keepSession: this.session ? true : this.run.keepSession });
  }

  // ------------------------------------------------------------ online: wait for each other

  setupNet() {
    const N = this.run.net;
    const old = this.run.keepSession ? this.registry.get('session') : null;
    this.session = old?.net ? old : new NetSession(N.link, N.index, null, N.game ?? 0, N.delay);
    this.session.onGone = null; // (gone while we load: bothLoaded says so, and the arena goes on alone)
    this.registry.set('session', this.session);
  }

  update() {
    if (!this.waiting) return;
    if (this.session.bothLoaded) { this.go(); return; }
    const t = performance.now() - this.waitedFrom;
    if (t < 400) return; // (hardly behind: no notice for the blink of an eye)
    if (!this.loadText) this.loadText = this.add.text(480, 498, '', { fontFamily: FONT.ui, fontSize: '13px', color: '#c8b490' }).setOrigin(0.5, 0).setStroke('#000000', 3);
    this.loadText.setText(t < PATIENCE ? 'Waiting for your partner' : 'Your partner is still loading  —  press R to carry on alone');
    if (this.loadText.x - this.loadText.displayWidth * this.loadText.originX < 12) this.loadText.setOrigin(0, 0).setX(12); // (a long line stays on screen under the left-hand bar)
    this.controls.read();
    if (t >= PATIENCE && this.controls.consume('restart')) {
      this.session.alone = true;
      try { this.session.link.close?.(); } catch { /* already gone */ }
    }
  }
}
