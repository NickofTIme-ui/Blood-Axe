// OreCarts.js — Hollow Mountain's runaway ore carts (Stage 'stampede' with `look: 'cart'`):
// the overseers knock the chocks out and a loaded cart comes down the rails at you.
// The warning: the rails start to sing, a hot glint running along them from the end it comes
// from, grit shaking down. Then it comes: the painted cart (assets/env/mine/ore_cart.png),
// heaped with ore, its wheels ON the rails painted across the Workings' floor, rattling,
// throwing painted sparks off both wheels, the rail glowing hot behind it, dust boiling up in
// its wake and ore bouncing off the heap. Whoever it runs down takes a painted impact, a burst
// of dust and a hard shake (Nick, 2026-11-28: better effects, and on the tracks).
import { artKey } from './levelArt.js';
import { DEPTH } from './depths.js';

const rand = (a, b) => a + Math.random() * (b - a);

// The two rails painted on the mine's floors, as they sit in game (measured on screen
// 2026-12-27: the old [355, 403] worked out from the paintings' rows put the carts' wheels
// ~20 px below the near rail): the far rail and the near one. The cart runs between them
// (stageMine: its lane z 357), its wheels on the near rail.
export const RAIL_Z = [334, 380];
const CART_W = 160;          // the painted cart's width on screen
const WHEEL_U = [-0.24, 0.22]; // its two wheels, as a share of its width from its middle (ore_cart.png)

// the light and glow images a cart carries (kept, and hidden when it isn't running)
function lights(scene, hz, i) {
  hz.cartLights ??= [];
  return hz.cartLights[i] ??= {
    pool: scene.add.image(0, 0, 'glow').setTint(0xff9a40).setBlendMode(Phaser.BlendModes.ADD),
    wheels: [0, 1].map(() => scene.add.image(0, 0, 'glow').setTint(0xffc060).setBlendMode(Phaser.BlendModes.ADD)),
  };
}

export function hideOreCarts(hz) {
  for (const sp of hz.cartImgs ?? []) sp.setVisible(false);
  for (const L of hz.cartLights ?? []) { L.pool.setVisible(false); L.wheels.forEach((w) => w.setVisible(false)); }
}

export function drawOreCarts(view, hz, cam, S, g, hg) {
  const scene = view.scene;
  const gore = scene.gore;
  const t = scene.time.now / 16.7;
  const tick = hz.cartTick = (hz.cartTick ?? 0) + 1;
  const dir = S.dir;
  const P = S.path;
  const from = P.pts[0];
  const to = P.pts[P.pts.length - 1];
  hideOreCarts(hz);
  if (S.phase === 'warn') {
    // the rails singing: hot glints running down both rails from where the cart will come,
    // brighter and faster as it nears, each with a short fading tail
    const w = S.warnT;
    const len = Math.abs(to.x - from.x);
    for (let i = 0; i < 7; i++) {
      const u = ((t * (0.012 + 0.02 * w) + i / 7) % 1);
      const x = from.x + dir * u * len;
      if (x < cam.x - 60 || x > cam.right + 60) continue;
      const a = (0.25 + 0.6 * w) * (1 - u * 0.5);
      for (const rz of RAIL_Z) {
        for (let k = 0; k < 6; k++) g.fillStyle(0xffb050, a * (1 - k / 6) * 0.7).fillRect(x - dir * k * 9 - 5, rz - 1.5, 10, 3);
        g.fillStyle(0xfff0c0, a).fillRect(x - 3, rz - 2, 6, 4);
      }
      if (w > 0.5 && Math.random() < 0.08) gore.spark(x, RAIL_Z[1], 2, 0xffc060, 4);
    }
    // grit and little stones shaking down off the roof over the rails, and dust off the rails
    if (tick % 3 === 0) {
      gore.spawn({ x: cam.x + rand(0, cam.width), z: rand(RAIL_Z[0], RAIL_Z[1]), h: rand(260, 420), vx: 0, vz: 0, vh: -rand(40, 120), tint: 0x6a5e50, texture: 'px', scale: rand(0.6, 1.4), decal: false, life: 50 });
    }
    if (w > 0.4 && tick % 14 === 0) {
      gore.fx('fx-dust', cam.x + rand(0, cam.width), RAIL_Z[1] - 6, RAIL_Z[1] + 1, { size: rand(50, 80), tint: 0x6a5e50, dur: 700, grow: 1.6, alpha: 0.35, drift: 10 });
    }
    return;
  }
  hz.cartImgs ??= [];
  S.heads.forEach((hd, i) => {
    if (hd.x < cam.x - 260 || hd.x > cam.right + 260) return;
    drawCartAt(view, hz, i, hd.x, dir, RAIL_Z, g, hg, t, tick);
  });
  hg.setDepth(RAIL_Z[1] + 2);
}

// One loaded cart running on the rails `rails` ([far, near] z) at x, going dir: the painted
// cart, its shadow and firelight, the hot rail behind it, sparks off its wheels, dust in its
// wake and ore jolted off the heap (the Workings' runaways, and the mouth's kicked cart).
export function drawCartAt(view, hz, i, x, dir, rails, g, hg, t, tick) {
  const scene = view.scene;
  const gore = scene.gore;
  const CART = artKey('mine', 'ore_cart');
  const painted = scene.textures.exists(CART);
  hz.cartImgs ??= [];
  const yRail = rails[1] + 1; // (the near rail's top: where its wheels run)
  const D = rails[1] + 2;     // (it stands on the near rail: in front of whoever is behind it)
  // the rattle: a jolt at every rail joint, a sway of the heap
  const jolt = Math.max(0, Math.sin(t * 1.9 + i)) ** 6 * 2.2;
  const W = CART_W;
  if (painted) {
    const sp = hz.cartImgs[i] ??= scene.add.image(0, 0, CART).setOrigin(0.5, 0.985);
    sp.setPosition(x, yRail - jolt).setFlipX(dir < 0).setScale(W / sp.frame.width)
      .setAngle(Math.sin(t * 0.7 + i) * 0.8 - dir * jolt * 0.4).setDepth(D).setVisible(true);
  } else cart(hg, x, yRail, W / 150, dir, t * 0.6 + i);
  // its shadow on the sleepers, and the firelight it carries (lit from its sparks)
  g.fillStyle(0x000000, 0.5).fillEllipse(x, yRail - 2, W * 0.92, 16);
  g.fillStyle(0x000000, 0.3).fillEllipse(x, rails[0] + 8, W * 0.8, 14);
  const L = lights(scene, hz, i);
  const flick = 0.85 + Math.random() * 0.3;
  L.pool.setPosition(x - dir * 30, yRail - 10).setDisplaySize(W * 2.2, 70).setAlpha(0.22 * flick).setDepth(D - 0.5).setVisible(true);
  // the rail behind it, hot from the wheels: a glowing streak fading off back up the line
  for (let k = 0; k < 14; k++) {
    const rx = x - dir * (W * 0.3 + k * 16);
    const a = 0.55 * (1 - k / 14) ** 1.6;
    g.fillStyle(0xff7a20, a).fillRect(rx - 8, rails[1] - 1.5, 16, 3);
    g.fillStyle(0xff7a20, a * 0.6).fillRect(rx - 8, rails[0] - 1, 16, 2);
  }
  // the wheels on the rail: a hot glow where iron bites iron, and the sparks it throws
  WHEEL_U.forEach((u, j) => {
    const wx = x + dir * u * W; // (flipped going left: the wheels mirror with it)
    L.wheels[j].setPosition(wx, yRail - 2).setDisplaySize(46 * flick, 22 * flick).setAlpha(0.75).setDepth(D + 0.2).setVisible(true);
    // a shower of sparks thrown back and up off the rail (long-lived, they bounce along it)
    for (let n = 0; n < 3; n++) {
      gore.spawn({ x: wx - dir * rand(2, 10), z: yRail + rand(-1, 2), h: rand(0, 4), vx: -dir * rand(120, 360), vz: rand(-6, 10), vh: rand(60, 260), tint: n ? 0xffc060 : 0xfff0b0, texture: 'px', scale: rand(0.5, 1.1), decal: false, life: rand(10, 24) });
    }
    // and every few frames the painted spark itself, streaking off behind
    if ((tick + j * 2) % 4 === 0) {
      gore.fx('fx-streak', wx - dir * 14, yRail - 6, D + 0.3, { size: rand(46, 70), tint: 0xffb040, add: true, dur: 110, grow: 1.4, rot: dir > 0 ? Math.PI + rand(-0.35, 0.05) : rand(-0.05, 0.35), flip: dir > 0 });
    }
    if ((tick + j * 5) % 11 === 0) gore.fxAnim('impact', wx, yRail - 4, D + 0.3, { size: 44, tint: 0xffa040, add: true, ms: 30, flip: Math.random() < 0.5 });
  });
  // dust boiling up off the sleepers in its wake
  if (tick % 5 === 0) {
    gore.fx('fx-dust', x - dir * (W * 0.55 + rand(0, 30)), yRail - rand(8, 22), D - 0.4, { size: rand(80, 130), tint: 0x5e5448, dur: 650, grow: 1.9, alpha: 0.55, drift: rand(10, 30), flip: Math.random() < 0.5 });
  }
  if (tick % 13 === 0) gore.fxAnim('dust', x - dir * W * 0.5, yRail - 30, D - 0.4, { size: 120, tint: 0x6a5e50, ms: 60, alpha: 0.6, flip: dir > 0 });
  // ore jolted off the heap, bouncing down onto the rails
  if (jolt > 1.2 && Math.random() < 0.35) {
    gore.spawn({ x: x + rand(-W * 0.3, W * 0.3), z: yRail + rand(0, 4), h: W * 0.72, vx: -dir * rand(40, 160), vz: rand(-10, 20), vh: rand(80, 200), tint: Math.random() < 0.3 ? 0x6ab4ff : 0x1c1c22, texture: 'px', scale: rand(1.2, 2.2), decal: false, life: rand(30, 50) });
  }
}

// It runs someone down: a painted impact where it hits, a burst of dust and splinters of
// rail-dust, sparks, and a hard shake (StageView's hazardHit: the Workings' runaways, `look:
// 'cart'`, and the mouth's kicked cart, `look: 'kickcart'`, which blows him apart).
export function oreCartImpact(view, hz, f) {
  const scene = view.scene;
  const gore = scene.gore;
  const kicked = hz.look === 'kickcart';
  const dir = kicked ? hz.dir : view.stage.stampedeState(hz).dir;
  const near = kicked ? hz.z : RAIL_Z[1];
  const x = f.x + dir * 10; const y = f.z - 50;
  gore.fxAnim('impact', x, y, f.z + 3, { size: kicked ? 210 : 170, tint: 0xffd090, add: true, ms: 35, flip: dir < 0 });
  gore.fx('fx-flash', x, y, f.z + 3, { size: kicked ? 190 : 150, tint: 0xffc070, add: true, dur: 160, grow: 1.7 });
  gore.fxAnim('dust', f.x, near - 40, f.z + 2, { size: 200, tint: 0x6a5e50, ms: 70, alpha: 0.8, flip: dir < 0 });
  gore.fx('fx-dust', f.x - dir * 30, near - 20, f.z + 2, { size: 170, tint: 0x5e5448, dur: 800, grow: 1.8, alpha: 0.6, drift: 30 });
  gore.spark(x, f.z, 50, 0xffc060, kicked ? 22 : 14);
  if (kicked) {
    // ore and splinters thrown off the heap by the blow, on ahead of it
    for (let i = 0; i < 12; i++) {
      gore.spawn({ x: f.x + rand(-20, 20), z: f.z + rand(-6, 6), h: rand(60, 120), vx: dir * rand(80, 380), vz: rand(-30, 30), vh: rand(120, 320), tint: i % 3 ? 0x1c1c22 : i % 2 ? 0x6ab4ff : 0x5a3a20, texture: 'px', scale: rand(1.4, 2.6), decal: false, life: rand(30, 60) });
    }
  }
  scene.fx?.shake(kicked ? 10 : 8, 90);
}

// The mine mouth's loose cart (stage/KickCart.js) while it's rolling: drawn as a running cart,
// on its own rails (standing, it's the block's painting: view/TerrainView.js).
export function drawKickCarts(view, cam) {
  const carts = view.stage.kickCarts;
  if (!carts?.length) return;
  const scene = view.scene;
  const t = scene.time.now / 16.7;
  carts.forEach((c, n) => {
    const st = c.view ??= { g: scene.add.graphics().setDepth(DEPTH.decals + 2), hg: scene.add.graphics(), tick: 0 };
    st.g.clear(); st.hg.clear();
    hideOreCarts(st);
    if (!c.rolling || c.x < cam.x - 260 || c.x > cam.right + 260) return;
    st.tick++;
    drawCartAt(view, st, 0, c.x, c.dir, c.rails, st.g, st.hg, t * (0.6 + c.v / 20) + n, st.tick);
    st.hg.setDepth(c.rails[1] + 2);
  });
}

// a loaded ore cart side on (its wheels on the rail at x, z), wheel phase p
function cart(g, x, z, k, dir, p) {
  const X = (dx) => x + dx * dir * k;
  const Y = (dy) => z - dy * k;
  const wood = 0x3a2616; const dark = 0x1e140c; const iron = 0x4a4a50; const rim = 0xff9a4a;
  // the tub: wider at the top, planked, iron-banded
  g.fillStyle(wood, 1).fillPoints([
    { x: X(-62), y: Y(70) }, { x: X(62), y: Y(70) }, { x: X(52), y: Y(18) }, { x: X(-52), y: Y(18) },
  ], true);
  g.lineStyle(2 * k, dark, 1);
  for (const dy of [35, 52]) g.lineBetween(X(-58), Y(dy), X(58), Y(dy));
  g.fillStyle(iron, 1);
  for (const dx of [-44, 0, 44]) g.fillRect(Math.min(X(dx - 4), X(dx + 4)), Y(70), 8 * k, 52 * k);
  g.fillRect(Math.min(X(-64), X(64)), Y(74), 128 * k, 6 * k);
  // the heap of ore, black with blue glints
  g.fillStyle(0x15151a, 1).fillEllipse(x, Y(74), 116 * k, 34 * k);
  g.fillStyle(0x6ab4ff, 0.9);
  for (const [dx, dy] of [[-30, 80], [8, 86], [34, 78], [-6, 76]]) g.fillRect(X(dx), Y(dy), 4 * k, 3 * k);
  // the firelight along its top edge
  g.lineStyle(2 * k, rim, 0.6).lineBetween(X(-62), Y(72), X(62), Y(72));
  // the wheels, spinning: iron, spoked
  for (const dx of [-34, 34]) {
    const cx = X(dx); const cy = Y(12);
    g.fillStyle(0x222226, 1).fillCircle(cx, cy, 13 * k);
    g.lineStyle(2 * k, 0x6a6a72, 1);
    for (let s = 0; s < 3; s++) {
      const a = p * dir + (s * Math.PI) / 3;
      g.lineBetween(cx - Math.cos(a) * 11 * k, cy - Math.sin(a) * 11 * k, cx + Math.cos(a) * 11 * k, cy + Math.sin(a) * 11 * k);
    }
  }
}

// The Chain Warden's hook (stage/WardenHook.js): the chain whirling round over his head as he
// winds up, then a heavy iron hook flying out on it down the lane, and hauled back hand over
// hand (with a hero on it, when it caught one).
export function drawWardenHook(view, hz, line) {
  const scene = view.scene;
  const g = hz.g = hz.g ?? scene.add.graphics();
  g.clear();
  g.setVisible(!!line);
  if (!line) return;
  const t = scene.time.now / 16.7;
  const hx = line.fromX; const hy = line.fromZ - line.fromH;
  let tx; let ty;
  if (line.phase === 'wind') {
    // whirling: the hook going round on a yard of chain over his head
    const a = t * 0.45;
    tx = hx + Math.cos(a) * 46; ty = hy - 34 + Math.sin(a) * 14;
  } else {
    tx = line.tipX; ty = line.tipZ - (line.caught ? 46 : 40);
  }
  // the chain: links along the line, sagging a little when it's hauled
  const n = Math.max(4, Math.round(Math.hypot(tx - hx, ty - hy) / 9));
  const sag = line.phase === 'haul' ? 14 : 4;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = hx + (tx - hx) * u; const y = hy + (ty - hy) * u + Math.sin(u * Math.PI) * sag;
    g.fillStyle(i % 2 ? 0x55555c : 0x8a8a92, 1).fillEllipse(x, y, i % 2 ? 7 : 5, i % 2 ? 4 : 6);
  }
  // the hook: a heavy barbed iron crook
  const d = line.dir;
  g.lineStyle(5, 0x2a2a2e, 1).beginPath();
  g.arc(tx + d * 4, ty + 8, 10, -Math.PI / 2, Math.PI * 0.75, d < 0).strokePath();
  g.lineStyle(2, 0xc8c8d0, 0.8).beginPath();
  g.arc(tx + d * 4, ty + 8, 10, -Math.PI / 2, Math.PI * 0.2, d < 0).strokePath();
  g.fillStyle(0x2a2a2e, 1).fillTriangle(tx + d * 14, ty + 10, tx + d * 20, ty + 2, tx + d * 10, ty + 2);
  if (line.phase === 'wind' && line.t > line.warn - 14) g.fillStyle(0xffe0a0, 0.8).fillCircle(tx, ty, 3); // (the glint before it flies)
  g.setDepth(Math.max(line.fromZ, line.tipZ) + 2);
}
