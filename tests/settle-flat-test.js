// Bodies and severed pieces always end up lying flat: nothing settles stood on its end
// or propped up on a corner, and a man killed by fire goes down and burns lying down.
import assert from 'node:assert/strict';
import { stepRigid, boxHull, longAxis, tiltOf, FLAT_TILT } from '../src/effects/Physics.js';
import { FleshChain } from '../src/effects/FleshChain.js';
import { SplitSeam } from '../src/effects/SplitSeam.js';
import { World } from '../src/core/World.js';
import { Fighter } from '../src/entities/Fighter.js';
import { Controller } from '../src/core/Controller.js';
import { ENEMIES } from '../src/data/enemies.js';
import { SpriteEnemyView } from '../src/view/SpriteEnemyView.js';

const flat = (tilt) => Math.abs(tilt) <= FLAT_TILT;

// Rigid pieces (heads, gibs, long halves, doll limbs): long ones dropped every which way,
// including straight down onto an end with no spin at all, come to rest lying along
// their length, and still within a few seconds.
let rigid = 0;
for (const [w, h] of [[8, 30], [10, 50], [6, 60], [14, 28], [40, 14]]) {
  for (const rot of [0, 0.02, -0.3, 0.8, Math.PI / 2, 2.9]) {
    for (const [vx, vh, spin] of [[0, 0, 0], [0, -300, 0], [120, 200, 3], [-200, 420, -6]]) {
      const hull = boxHull(-w / 2, -h / 2, w / 2, h / 2);
      const b = { x: 0, h: 40, vx, vh, rot, spin };
      let t = 0, landedAt = null;
      for (; t < 600 && !b.asleep; t++) {
        stepRigid(b, hull, 0, { bounce: 0.3, friction: 0.6 });
        // once it's down and nearly still it may tip over, but never walk off along the floor
        if (landedAt === null && b.touching && Math.abs(b.vx) < 20 && Math.abs(b.vh) < 60) landedAt = b.x;
      }
      if (landedAt !== null) assert.ok(Math.abs(b.x - landedAt) < Math.max(w, h) * 0.75, `piece ${w}x${h} walked ${Math.round(b.x - landedAt)}px after landing`);
      assert.ok(b.asleep && t <= 301, `piece ${w}x${h} never came to rest`);
      const tilt = tiltOf(longAxis(hull).ang + b.rot);
      assert.ok(flat(tilt), `piece ${w}x${h} dropped at ${rot} rests ${(tilt * 180 / Math.PI).toFixed(0)}° off flat`);
      rigid++;
    }
  }
}

// A squat top half (a torso with its arms out, near as wide as it is tall) still lies down
// along its spine instead of sitting up on its cut (its body axis is given: SpriteCut,
// Dismember halfH).
for (const rot of [0, 0.15, -0.2]) {
  const hull = boxHull(-17, -15, 17, 15);
  const b = { x: 0, h: 30, vx: 60, vh: 0, rot, spin: 0, long: { ang: Math.PI / 2, ratio: 2 } };
  for (let t = 0; t < 600 && !b.asleep; t++) stepRigid(b, hull, 0, { bounce: 0.36, friction: 0.6 });
  assert.ok(b.asleep && flat(tiltOf(Math.PI / 2 + b.rot)), `a squat half sat up at ${(b.rot * 180 / Math.PI).toFixed(0)}°`);
  rigid++;
}

// Jointed halves (FlexibleCut's chain): a pair of legs left standing on its feet, a half
// dropped onto its cut end, nudged or not, goes over and lies along the floor.
let chains = 0;
for (const n of [3, 4, 5]) {
  for (const [vx, vy, spin] of [[0, 0, 0], [45, -30, 0.7], [-45, -30, -0.7], [0, -200, 0], [260, -420, 2]]) {
    const pts = Array.from({ length: n }, (_, i) => ({ x: 0, y: 394 - (n - 1 - i) * 24 }));
    const c = new FleshChain(pts);
    c.skid = true; c.bounce = 0.28; c.launch(vx, vy, spin);
    let t = 0;
    for (; t < 1200 && !c.asleep; t++) c.step(() => 400, { minX: -1000, maxX: 1000 }, 6);
    assert.ok(c.asleep, 'standing half never settled');
    const mid = c.points.reduce((s, p) => s + p.x, 0) / n;
    if (!vx) assert.ok(Math.abs(mid) < n * 24, `standing half walked ${Math.round(mid)}px while going over`);
    const tilt = tiltOf(longAxis(c.points).ang);
    assert.ok(flat(tilt), `standing half (${n} joints) rests ${(tilt * 180 / Math.PI).toFixed(0)}° off flat`);
    chains++;
  }
}

// A split man's two halves are held by a strip of flesh while they fall; once both are
// on the floor it tears, so they lie flat side by side instead of tented up together.
{
  const half = (x0) => { const c = new FleshChain([0, 1, 2, 3].map(i => ({ x: x0, y: 394 - (3 - i) * 24 }))); c.skid = true; c.bounce = 0.28; return c; };
  const a = half(-2), b = half(2);
  a.launch(-40, -30, -0.7); b.launch(40, -30, 0.7);
  const seam = new SplitSeam(a, b);
  let held = true;
  for (let t = 0; t < 1200 && !(a.asleep && b.asleep); t++) {
    for (const c of [a, b]) c.step(() => 400, { minX: -1000, maxX: 1000 }, 6);
    if (held) held = seam.step();
  }
  assert.ok(!held && a.asleep && b.asleep, 'split halves never came apart and settled');
  for (const c of [a, b]) assert.ok(flat(tiltOf(longAxis(c.points).ang)), 'a split half was left propped up');
}

// Killed by fire: he goes down, and while his body burns (which can take seconds) the
// picture drawn for him is his lying pose, not the standing hit pose.
{
  const world = new World();
  const f = world.addFighter(new Fighter({ stats: ENEMIES.grunt, team: 'enemy', x: 400, z: 420, controller: new Controller() }));
  f.burn = { heat: 0.6, lit: true, cool: 0 };
  f.health = 0;
  f.fsm.change('knockdown', { vx: 40, vh: 110 });
  for (let t = 0; t < 120 && f.state !== 'dead'; t++) world.tick();
  assert.equal(f.state, 'dead');
  const A = { hit: { frames: ['hit'] }, air: { frames: ['air'] }, lying: { frames: ['lying'] } };
  const view = Object.assign(Object.create(SpriteEnemyView.prototype), { f, A, ledgePose: () => null });
  for (let t = 0; t < 400; t++) {
    world.tick();
    assert.equal(view.frameFor(), 'lying', `burning corpse drawn ${view.frameFor()} at ${t}`);
  }
  // struck dead on his feet (no knockdown first) he still goes over, burning or not
  const g = world.addFighter(new Fighter({ stats: ENEMIES.grunt, team: 'enemy', x: 600, z: 420, controller: new Controller() }));
  g.burn = { heat: 0.6, lit: true, cool: 0 };
  g.health = 0; g.fsm.change('dead');
  const gv = Object.assign(Object.create(SpriteEnemyView.prototype), { f: g, A, ledgePose: () => null });
  for (let t = 0; t < 60; t++) world.tick();
  assert.equal(gv.frameFor(), 'lying', 'a man struck dead while burning never went down');
}

console.log(`Settle-flat checks passed: ${rigid} rigid pieces and ${chains} jointed halves lie flat, burning corpses lie down.`);

// A body left behind when the heroes walk on into the next section (the room's walls move
// on past it: Varek's body in the longhall when they reach the church, Nick 2026-11-02)
// stays where it lies: it isn't dragged, or flung, after them to the new wall.
{
  const c = new FleshChain([0, 30, 60, 90].map((x) => ({ x: 7600 + x, y: 296 })));
  const bounds = { minX: 7130, maxX: 9370 };
  const floor = () => 300;
  for (let t = 0; t < 8; t++) c.step(floor, bounds, 4); // (still settling)
  const before = c.points.map((p) => p.x);
  bounds.minX = 8430; // (the north gate's section locked in)
  for (let t = 0; t < 240; t++) c.step(floor, bounds, 4);
  c.points.forEach((p, i) => assert.ok(Math.abs(p.x - before[i]) < 5, `left-behind body moved ${Math.round(p.x - before[i])}px when the room moved on`));
  // ...and a dead man left behind isn't pulled to the new wall either
  const w = new World({ width: 10000 });
  const f = w.addFighter(new Fighter({ stats: ENEMIES.grunt, team: 'enemy', x: 7600, z: 420, controller: new Controller() }));
  w.bounds.minX = 7130;
  f.health = 0; f.fsm.change('dead');
  w.tick();
  w.bounds.minX = 8430;
  for (let t = 0; t < 30; t++) w.tick();
  assert.equal(Math.round(f.x), 7600, 'a corpse left behind is dragged to the new wall');
}
console.log('left-behind bodies stay put: ok');

// A jointed half that knows its drawn outline (view/FlexibleCut.js shape/ends) and has
// come to rest propped up (Nick 2026-12-23: a hunched top half sat up on its head with
// its cut end in the air and the guts hanging down from it) slumps down flat: its
// outline ends up much lower, and its cut end down by the floor.
{
  // a bent top half: the cut at the top, then down to the head on the floor, with a wide
  // back (each joint carries a broad box of outline) holding it up
  const c = new FleshChain([{ x: 100, y: 330 }, { x: 120, y: 360 }, { x: 140, y: 390 }]);
  c.skid = true; c.bounce = 0.28;
  const box = (pts) => pts.flatMap((p, i) => i ? [-1, 1].flatMap((s) => [{ x: (p.x + pts[i - 1].x) / 2 + s * 18, y: (p.y + pts[i - 1].y) / 2 - 8 }, { x: (p.x + pts[i - 1].x) / 2 + s * 4, y: (p.y + pts[i - 1].y) / 2 + 8 }]) : []);
  c.shape = (pts = c.points) => box(pts).concat(pts.map((p) => ({ x: p.x, y: p.y + 6 })));
  c.ends = (pts = c.points) => [pts[0], pts.at(-1)];
  const tall = () => { const ys = c.shape().map((q) => q.y); return Math.max(...ys) - Math.min(...ys); };
  const lift = () => { const ys = c.shape().map((q) => q.y); return Math.max(...ys) - c.points[0].y; };
  // (held up as it lies: the floor props it on its broad back, as the drawn outline does in game)
  const t0 = tall();
  c.down = 12;
  assert.ok(c.standing(), 'a half propped up on its back is taken for lying flat');
  assert.ok(c.lay, 'no way down found for a propped half');
  for (let t = 0; t < 60 && c.lay.t < 1; t++) c.layDown();
  assert.ok(tall() < t0 * 0.7, `the propped half still stands ${Math.round(tall())}px tall (was ${Math.round(t0)})`);
  assert.ok(lift() < 20, `its cut end still ${Math.round(lift())}px up off the floor`);
  for (let i = 1; i < c.points.length; i++) assert.ok(Math.abs(Math.hypot(c.points[i].x - c.points[i - 1].x, c.points[i].y - c.points[i - 1].y) - c.lengths[i - 1]) < 0.5, 'slumping stretched the joints');
}
console.log('propped-up halves slump flat: ok');
