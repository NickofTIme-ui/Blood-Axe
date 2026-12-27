// A man cut across: once each half is down it's drawn from the same half of his painted
// LYING pose, flat on the floor, not from his standing picture tipped over (Nick
// 2026-12-23: "still looks blocky and standing up"). His head stays with the top half
// whichever way round the pose is painted, the wound (where the guts hang) is down by the
// floor, the halves don't lie on top of each other, and no picture is left behind.
import assert from 'node:assert/strict';

globalThis.Phaser = { Textures: { FilterMode: { NEAREST: 0, LINEAR: 1 } }, BlendModes: { ADD: 1 } };
const canvas = () => {
  let px = null, w = 0, h = 0;
  const c = { get width() { return w; }, set width(v) { w = v; px = null; }, get height() { return h; }, set height(v) { h = v; px = null; } };
  const buf = () => (px ??= new Uint8ClampedArray(w * h * 4));
  c.at = (x, y) => buf().subarray((y * w + x) * 4, (y * w + x) * 4 + 4);
  c.getContext = () => ({
    drawImage(s, sx, sy, sw, sh) { for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) c.at(x, y).set(s.at(sx + x, sy + y)); },
    getImageData: () => ({ data: new Uint8ClampedArray(buf()), width: w, height: h }),
    createImageData: (a, b) => ({ data: new Uint8ClampedArray(a * b * 4), width: a, height: b }),
    putImageData(i) { buf().set(i.data); },
  });
  return c;
};
globalThis.document = { createElement: canvas };
const { SpriteCuts } = await import('../src/effects/SpriteCut.js');
const { LIES_HEAD_RIGHT } = await import('../src/data/ragdollGear.js');
const { ENEMY_STRIPS } = await import('../src/data/enemyStrips.js');

const W = 300, H = 260, FEET = 240, BLUE = [20, 40, 220, 255], GREEN = [20, 200, 40, 255];
// two frames: f0 him on his feet, f5 him lying (his head blue, the rest green)
function strip(headRight) {
  const c = canvas(); c.width = W * 6; c.height = H;
  const box = (f, x0, y0, x1, y1, col) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) c.at(f * W + x, y).set(col); };
  box(0, 120, 40, 180, 80, BLUE); box(0, 110, 80, 190, FEET, GREEN);
  if (headRight) { box(5, 210, 205, 250, FEET, BLUE); box(5, 50, 200, 210, FEET, GREEN); }
  else { box(5, 50, 205, 90, FEET, BLUE); box(5, 90, 200, 250, FEET, GREEN); }
  return c;
}

let seed = 7;
Math.random = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
let tried = 0;
for (const [id, headRight] of [['testleft', false], ['testright', true]]) {
  if (headRight) LIES_HEAD_RIGHT.add(`${id}|react`);
  for (const cut of ['waist', 'waistPerch', 'diagDown', 'diagUp', 'legs', 'neck', 'crush']) for (const face of [-1, 1]) {
    const src = strip(headRight), T = new Map(), key = `enemy-${id}`, live = new Set();
    const image = (x, y, k) => {
      const o = { x, y, key: k, scaleX: 1, scaleY: 1, rotation: 0, alpha: 1 };
      live.add(o);
      const S = (n, f) => { o[n] = (...a) => { f(...a); return o; }; };
      S('setOrigin', (a, b = a) => { o.originX = a; o.originY = b; }); S('setScale', (a, b = a) => { o.scaleX = a; o.scaleY = b; });
      S('setPosition', (a, b) => { o.x = a; o.y = b; }); S('setRotation', (a) => { o.rotation = a; }); S('setAlpha', (a) => { o.alpha = a; });
      for (const n of ['setCrop', 'setVisible', 'setDepth', 'setTint']) S(n, () => {});
      S('destroy', () => live.delete(o));
      return o;
    };
    const getFrame = (k, n) => (k.startsWith(key)
      ? { name: n, texture: { key: k }, cutWidth: W, cutHeight: H, cutX: W * +n.slice(1), cutY: 0, source: { image: src } }
      : { name: n, texture: { key: k }, cutWidth: T.get(k).width, cutHeight: T.get(k).height, cutX: 0, cutY: 0, source: { image: T.get(k) } });
    const graphics = () => { const g = {}; for (const n of ['clear', 'setDepth', 'setAlpha', 'lineStyle', 'fillStyle', 'lineBetween', 'fillCircle', 'destroy']) g[n] = () => g; return g; };
    const scene = {
      add: { image, graphics }, world: { bounds: { minX: 0, maxX: 900 }, fighters: [] }, cache: { audio: { exists: () => false } }, sound: {}, game: { renderer: {} },
      textures: { getFrame, get: (k) => ({ getSourceImage: () => T.get(k) }), exists: (k) => T.has(k), remove: (k) => T.delete(k), addCanvas: (k, c) => { T.set(k, c); return { setFilter() {} }; } },
    };
    const cuts = new SpriteCuts(scene), k = 0.6, Z = 400;
    const view = {
      A: { lying: { frames: ['react:5'] } }, sprite: { x: 400, y: Z, scaleX: k * face, scaleY: k, rotation: 0, texture: { key: `${key}-react` }, frame: getFrame(`${key}-react`, 'f0') },
      sheet: { fw: W, fh: H, ax: W / 2, ay: FEET, res: 2, key }, f: { x: 400, z: Z, h: 0, facing: face, stats: { body: { h: 108, w: 46 } } },
    };
    // beheaded (or skull crushed) on his knees in painted kneeling art (Nick 2026-12-27: "the
    // body is boxy and folds like an acordian"): the body goes down into its lying pose,
    // never into jointed bands of the kneeling picture
    const kneel = cut === 'neck' || cut === 'crush';
    if (kneel) view.kneelCut = { sink: 0, row: H };
    const { upper, lower } = cuts.split(view, kneel ? 'neck' : cut, 1, {});
    if (cut === 'crush') { assert.ok(lower.lie, 'a crushed kneeling body has no lying pose to go to'); lower.lie.crush = true; upper.img.setVisible(false); }
    if (cut !== 'legs') cuts.launch(upper, 60 * face, 200, 3 * face);
    for (let t = 0; t < 300; t++) cuts.update();
    const name = `${cut}, ${headRight ? 'head-right' : 'head-left'} pose, facing ${face}`;
    const span = {};
    if (kneel) assert.ok(!lower.limp && !lower.flex, `${name}: the kneeling body folds in bands`);
    for (const [half, p] of kneel ? [['body', lower]] : [['top', upper], ['legs', lower]]) {
      assert.equal(p.mode, 'lain', `${name}: the ${half} half isn't lying down`);
      assert.equal(p.img.alpha, 1); assert.equal(p.img.rotation, 0);
      const tex = T.get(p.tex);
      let y0 = H, y1 = -1, x0 = W, x1 = -1, blue = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = tex.at(x, y);
        if (c[3] < 40) continue;
        y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        if (c[2] > 200) blue++;
      }
      if (cut === 'neck') assert.ok(blue < 60, `${name}: the beheaded body lies with its head on (${blue})`);
      else if (cut === 'crush') assert.ok(blue < 1400, `${name}: the head on the lying body isn't crushed (${blue})`);
      else assert.ok(half === 'top' ? blue > 500 : blue === 0, `${name}: his head is on the wrong half`);
      const tall = (y1 - y0 + 1) * p.img.scaleY, foot = p.img.y + (y1 + 1 - p.img.originY * H) * p.img.scaleY;
      assert.ok(tall < 40, `${name}: the ${half} half stands ${Math.round(tall)}px tall`);
      assert.ok(Math.abs(foot - Z) < 3, `${name}: the ${half} half is ${Math.round(Z - foot)}px off the floor`);
      const wound = p.worldPoint(0, 0);
      assert.ok(Z - wound.y < 10, `${name}: the guts would hang from ${Math.round(Z - wound.y)}px up`);
      const xs = [x0, x1 + 1].map((x) => p.img.x + (x - p.img.originX * W) * p.img.scaleX);
      span[half] = [Math.min(...xs), Math.max(...xs)];
    }
    if (!kneel) assert.ok(span.top[1] <= span.legs[0] + 2 || span.legs[1] <= span.top[0] + 2, `${name}: the halves lie on top of each other`);
    cuts.clear();
    assert.deepEqual([...T.keys()].filter((q) => /^(cutpiece|lyinghalf)/.test(q)), [], `${name}: pictures left behind`);
    tried++;
  }
}

// The head side is told, not guessed: every entry names a strip that exists.
for (const e of LIES_HEAD_RIGHT) {
  const [id, s] = e.split('|');
  if (!id.startsWith('test')) assert.ok(ENEMY_STRIPS[id]?.[s], `LIES_HEAD_RIGHT names ${e}, which no enemy has`);
}
console.log(`Lying-half checks passed: ${tried} cuts end with both halves lying flat.`);
