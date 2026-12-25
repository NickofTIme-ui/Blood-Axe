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
import { sift, unsift, packFor, missing, freeUnused } from '../view/packs.js';

const PATIENCE = 20000; // ms alone at the finished bar before going on without the partner is offered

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
    // a file the network dropped (not one that isn't there) is asked for once more
    const dropped = new Set();
    this.queue();
    this.load.on('loaderror', (f) => { if (f.xhrLoader?.status !== 404) dropped.add(`${f.type}|${f.key}`); });
    this.load.once('complete', () => {
      if (!dropped.size) { this.build(); return; }
      this.queue((f) => dropped.has(`${f.type}|${f.key}`));
      this.load.once('complete', () => this.build());
      this.load.start();
    });
    this.load.start();
  }

  queue(want = null) {
    this.load.off('loaderror'); // (queueArt listens anew each time)
    sift(this, this.groups, want);
    this.queueArt();
    unsift(this);
  }

  showLoaded(v) {
    const [from, share] = this.shares?.[this.lot] ?? [0, 1];
    super.showLoaded(from + v * share);
  }

  // (BootScene.create: slice, cut and build whatever came in, then `done`)
  build() { super.create(); }

  // (BootScene.finish, after each lot)
  done() {
    if (this.lots && this.lot < this.lots.length - 1) { this.nextLot(); return; }
    this.lots = null;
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
    this.controls.read();
    if (t >= PATIENCE && this.controls.consume('restart')) {
      this.session.alone = true;
      try { this.session.link.close?.(); } catch { /* already gone */ }
    }
  }
}
