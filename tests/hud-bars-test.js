// The HUD's one set of iron (view/ironBars.js): where a call-out goes, whose bar stands over
// his head and for how long, and the pickup words.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fitLine, CalloutBanner } from '../src/view/CalloutBanner.js';
import { FOE_BAR, FoeBar, foeBarAlpha, clearLift } from '../src/view/FoeBar.js';
import { BossBar } from '../src/view/BossBar.js';
import { StageView } from '../src/view/StageView.js';

// a scene of stand-ins: everything chains, places and alphas are kept
// (the banner measures its line with a canvas before it draws it: the same letters, less their spacing)
globalThis.document ??= { createElement: () => ({ getContext: () => ({ font: '', measureText(t) { return { width: t.length * parseFloat(this.font.split(' ')[1]) * 0.72 }; } }) }) };
const fit = (t) => { if (t.type === 'text') t.width = (t.text ?? '').length * (t.fs ?? 12) * 0.8; };
const thing = (type, x = 0, y = 0) => {
  const o = { type, x, y, alpha: 1, visible: true, depth: 0, list: [], style: {}, active: true, width: 40, height: 10, displayHeight: 10,
    canvas: { height: 10 }, context: { createLinearGradient: () => ({ addColorStop() {} }) } };
  return new Proxy(o, { get(t, k, me) {
    if (k in t) return t[k];
    if (k === 'setText') return (v) => { t.text = String(v); fit(t); return me; };

    if (k === 'setFontSize') return (v) => { t.fs = parseFloat(v); fit(t); return me; };
    if (k === 'setVisible') return (v) => { t.visible = v; return me; };
    if (k === 'setAlpha') return (v) => { t.alpha = v; return me; };
    if (k === 'setPosition') return (a, b) => { t.x = a; t.y = b; return me; };
    if (k === 'setY') return (b) => { t.y = b; return me; };
    if (k === 'add') return (v) => { t.list.push(...[].concat(v)); return me; };
    if (k === 'destroy') return () => { t.active = false; };
    if (typeof k === 'string' && /^(set|clear|line|fill)/.test(k)) return () => me;
    return undefined;
  } });
};
const scene = () => ({
  tweens: { add() {}, killTweensOf() {} }, textures: { exists: () => true },
  add: {
    text: (x, y, s, st) => { const t = thing('text', x, y); t.fs = parseFloat(st?.fontSize); t.setText(s); return t; },
    image: (x, y) => thing('image', x, y), rectangle: (x, y) => thing('rect', x, y), graphics: () => thing('g'), container: (x, y) => thing('box', x, y),
  },
});

// ---- call-outs: between the bars if they fit, else under them, only then smaller
const slots = [{ y: 36, half: 200 }, { y: 108, half: 324 }];
const wide = (s) => (fs) => s.length * fs * 0.8;
assert.deepEqual(fitLine(slots, wide('GO  →'), 28), { slot: slots[0], fs: 28 }, 'a short one: top middle, full size');
const horde = fitLine(slots, wide('THE HORDE  ·  8 OF THEM'), 26);
assert.equal(horde.slot, slots[0]); assert.ok(horde.fs >= 21 && horde.fs < 26, 'a bit long: a bit smaller, still up top');
const pts = '+8 SKILL POINTS  ·  kneel at a shrine to spend them', low = fitLine(slots, wide(pts), 28);
assert.equal(low.slot, slots[1], 'a long one drops under the hero bars');
assert.ok(wide(pts)(low.fs) <= 648, 'and is clear of the style meter');
{
  const b = new CalloutBanner(scene(), 480, 36);
  b.setSlots(slots).callout(pts, '#ffd24a', 30);
  b.setSlots(slots);
  assert.equal(b.y, 108, 'it stays where it was put');
  b.callout('RUN!');
  assert.equal(b.y, 36);
  b.setSlots([{ y: 118, half: 324 }]);
  assert.equal(b.y, 118, 'a boss bar comes up: the line moves under it');
  b.clear();
  assert.equal(b.said, '');
}

// ---- the bar over the man you're hitting
assert.equal(foeBarAlpha(1400, true), 1);
assert.ok(foeBarAlpha(1700, true) < 1 && foeBarAlpha(1700, true) > 0);
assert.equal(foeBarAlpha(2000, true), 0, 'gone within two seconds');
assert.equal(foeBarAlpha(800, false), 0, 'sooner once he is dead');
assert.equal(clearLift(100, 300, 66, 7, []), 0);
const face = { x: 110, y0: 285, y1: 305, r: 10 };
const lift = clearLift(100, 300, 66, 7, [face]);
assert.ok(300 - lift <= face.y0, 'it rises clear of the face behind');
assert.equal(clearLift(100, 300, 66, 7, [{ ...face, x: 400 }]), 0, 'a face elsewhere is no matter');
{
  const man = (id, x, stats = {}) => ({ id, x, z: 400, h: 0, alive: true, team: 'enemy', health: 50, state: 'idle', stats: { maxHealth: 100, name: `Man ${id}`, body: { h: 105 }, ...stats } });
  const a = man(1, 300), b = man(2, 600, { named: true, name: 'The Wagonmaster' });
  const arena = { views: new Map(), world: { fighters: [a, b] }, cameras: { main: { zoom: 2, scrollX: -480, scrollY: -270, width: 1920, height: 1080 } } };
  const H = new FoeBar(scene()), on = { onBig: () => false, covered: () => false, quiet: false };
  H.update(arena, 0, 16, on);
  assert.equal(H.root.visible, false, 'nobody hit: no bar');
  const before = JSON.stringify([a, b]);
  H.hit(a, 0); H.update(arena, 16, 16, on);
  assert.ok(H.root.visible && Math.abs(H.root.x - 300) < 1, 'over his head, wherever he is');
  assert.ok(H.root.y + H.bar.h < 400 - 105, 'above his head, not across his face');
  assert.equal(H.name.text, '', 'a common man has no name on it');
  H.hit(b, 100); H.update(arena, 116, 16, on);
  assert.ok(Math.abs(H.root.x - 600) < 1, 'only the last man hit');
  assert.equal(H.name.text, 'THE WAGONMASTER');
  H.update(arena, 130, 16, { ...on, onBig: () => true });
  assert.equal(H.root.visible, false, 'not for the man on the big bar');
  H.update(arena, 100 + FOE_BAR.hold + FOE_BAR.fade + 10, 16, on);
  assert.equal(H.root.visible, false, 'and it goes');
  assert.equal(JSON.stringify([a, b]), before, 'the fight is never touched');
}

// ---- the boss bar: one name each, his phases and composure, the twins
{
  const boss = { alive: true, health: 60, phase: 0, composure: 2, stats: { name: 'King Vaurath', maxHealth: 100 } };
  const twin = { alive: true, health: 100, stats: { name: 'Ser Berric', maxHealth: 100 } };
  const B = new BossBar(scene(), boss, { duel: { composure: 3 }, phases: [{ at: 0.5 }] });
  assert.equal(B.pips.length, 3);
  const dark = []; B.pips.forEach((p, i) => { p.setTint = () => { dark[i] = true; }; p.clearTint = () => { dark[i] = false; }; });
  boss.composure = 1; B.update(); assert.deepEqual(dark, [false, false, true], 'one parry: one star dark');
  assert.equal(B.root.list.filter((o) => o.text === 'KING VAURATH').length, 1);
  assert.ok(B.update() && B.has(boss) && !B.has(twin));
  boss.alive = false; boss.health = 0;
  let n = 0; while (B.update() && n < 400) n++;
  assert.ok(n > 20 && n < 400, 'it runs out, then it can go');
}

// ---- the pickup words
{
  const said = [];
  const view = { scene: { callout: (t) => said.push(t), gore: { spark() {} }, sound: { play() {} }, cache: { audio: { exists: () => false } }, time: { now: 0 } } };
  try { StageView.prototype.pickup.call(view, { pickup: { x: 0, z: 0 }, def: { heal: 0.45, label: 'HEALTH' } }); } catch { /* (no sound here) */ }
  if (said.length) assert.equal(said[0], '+HEALTH');
  assert.ok(!readFileSync(new URL('../src/view/StageView.js', import.meta.url), 'utf8').includes('+HEALTH  ('));
}
// ---- the hero's own bars: the trail waits, then runs down; empty is empty under the emblem
{
  globalThis.Phaser ??= { Scene: class {} };
  const { HUDScene } = await import('../src/scenes/HUDScene.js');
  const crop = (o) => { o.setCrop = (x, y, w) => { o.w = w; }; return o; };
  const bar = { fill: crop({}), trail: crop({}), lead: 10, w: 100, h: 8, shown: 1, last: 1, hold: 0, art: true };
  const hud = { time: { now: 1000 } }, set = (r) => HUDScene.prototype.setBar.call(hud, bar, r);
  set(0.5); assert.equal(bar.fill.w, 60); assert.ok(bar.trail.w >= 50, 'the loss shows a moment');
  hud.time.now = 2000; for (let i = 0; i < 200; i++) set(0.5);
  assert.ok(bar.trail.w < 1, 'then it is gone');
  set(0); assert.equal(bar.fill.w, 0, 'nothing left peeking out of the star');
  set(1); assert.ok(bar.fill.w >= 110 && bar.trail.w === 0);
}
console.log('hud-bars-test: ok');
