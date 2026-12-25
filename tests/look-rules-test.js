// look-rules-test.js — The small rules behind the picture: the hit flash never strobes, hits
// are layered by weight, the roof fire stands in separate tongues, lightning dies away.
import { boltAt } from '../src/view/TitleBackdrop.js';
import { flashAt } from '../src/view/HitFlash.js';
import { layersFor, cutAngle, entryPoint, sparkAt, SPARK_TICKS } from '../src/effects/ImpactLayers.js';
import { Afterimages } from '../src/effects/Afterimages.js';
import { CHARACTERS } from '../src/data/characters.js';
import { StripHeroView } from '../src/view/StripHeroView.js';
import { tongues } from '../src/view/RoofFire.js';
import { rowAt } from '../src/view/floorDepth.js';

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };

// the flash: starts strong, only ever falls, and is gone
const f = Array.from({ length: 30 }, (_, t) => { return flashAt(t)?.edge ?? 0; });
ok(f[0] > 0 && f.at(-1) === 0, `the flash starts lit (${f[0]}) and ends out`);
ok(f.every((v, i) => !i || v <= f[i - 1] + 1e-6), 'it only fades, never comes back (no strobe)');

// lightning
ok(boltAt(-1) === 0 && boltAt(0) > 0.5 && boltAt(2000) === 0, 'lightning strikes, then dark again');

// the roof fire
let k = 7; const r = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
for (const w of [60, 180, 300, 520]) {
  const t = tongues(w, r);
  ok(t.length >= 1 && t.length <= 4 && t.every((q) => q.x > 0 && q.x < w && q.w <= w), `a ${w} px roof burns in ${t.length} tongue(s), on the roof`);
}
ok(new Set(tongues(480, r).map((q) => q.h.toFixed(3))).size === 4, 'no two tongues the same height');

// the floor laid flat: rows run back in order, and bunch up toward the far edge
const rows = Array.from({ length: 11 }, (_, i) => rowAt(i / 10));
ok(Math.abs(rows[0]) < 1e-6 && Math.abs(rows[10] - 1) < 1e-6 && rows.every((v, i) => !i || v > rows[i - 1]), 'the floor keeps its two edges and its order');
ok(rows[1] - rows[0] > rows[10] - rows[9], 'far stones are drawn smaller than near ones');

const light = layersFor({ damage: 6, move: {}, defender: { stats: {} } });
const big = layersFor({ damage: 60, move: { knockdown: true }, defender: { stats: { armor: 1 } } });
ok(big.sparks > light.sparks && big.puff > light.puff && big.chips > light.chips, 'a heavy blow on iron throws more of everything than a light cut');

// the light of a hit never hides the hit (Nick, round 2)
ok(f0Body() <= 0.12, 'the struck man keeps his own colours: his paint is barely lifted');
function f0Body() { return flashAt(0).body; }
ok(SPARK_TICKS.light <= 3 && !sparkAt(SPARK_TICKS.light, SPARK_TICKS.light), 'a light cut\'s spark is gone in three ticks');
const cut = (id, name, dir) => {
  const move = CHARACTERS[id].moves[name];
  return { move, kind: 'melee', dir, x: dir * 55, z: 400, h: 90, damage: move.damage,
    attacker: { x: 0, z: 400, h: 0, state: name, team: 'player', stats: { archetype: id } }, defender: { x: dir * 60, h: 0, stats: { body: { w: 40, h: 96 } } } };
};
const down = cutAngle(cut('warrior', 'light1', 1)); const up = cutAngle(cut('warrior', 'light2', 1));
ok(Math.sin(down) > 0.5 && Math.sin(up) < -0.5, 'the spark lies along the cut: down on his first, up on the ripping second');
ok(['light1', 'light2', 'light3', 'heavy'].every((n) => Math.abs(Math.sin(cutAngle(cut('warrior', n, 1))) - Math.sin(cutAngle(cut('warrior', n, -1)))) < 1e-6 && Math.cos(cutAngle(cut('warrior', n, -1))) < 0), 'and mirrors when he faces the other way');
for (const dir of [1, -1]) {
  const at = entryPoint(cut('rogue', 'light1', dir));
  ok((60 * dir - at.x) * dir >= 13 && 400 - at.y <= 96 * 0.7 + 0.01, `it sits off his middle, on the blade's side, below the face (${dir})`);
}
ok(!layersFor(cut('warrior', 'light1', 1)).big && layersFor(cut('warrior', 'light3', 1)).big && !layersFor(cut('rogue', 'light1', 1)).big, 'only the heavy blows earn the bigger spark');

// Oryn's swing: the painted band in violet behind the men, fainter while a blow holds them
{
  const f = { x: 0, z: 400, h: 0, facing: 1, hitstop: 0, state: 'light1', stats: CHARACTERS.mage };
  const sm = CHARACTERS.mage.moves.light1; const drawn = [];
  const paint = (ok, hitstop) => StripHeroView.prototype.paintSwing.call({ band: ok ? { ok, draw: (k, path, o) => drawn.push(o) && true } : null }, { ...f, hitstop }, sm, sm.startup + 2);
  ok(paint(true, 0) && paint(true, 9) && drawn.length === 2, 'his swing is the painted band');
  ok(drawn.every((o) => o.depth < f.z && o.tint) && drawn[1].alpha <= drawn[0].alpha * 0.5, 'behind the men, and faint during the freeze');
  ok(paint(false, 0) === false, 'without the painting the drawn crescent still shows');
}

// afterimages: copies of the picture itself, pooled, never more than a dozen
{
  let made = 0; let now = 0;
  const scene = { time: { get now() { return now; } }, add: { image: () => { made++; return chain(); } } };
  function chain() { const c = new Proxy({}, { get: (q, k) => (k === 'vals' ? q : (...a) => { q[k] = a; return c; }) }); return c; }
  const sprite = { active: true, visible: true, alpha: 1, texture: { key: 'vexa-rush' }, frame: { name: 'f3' }, x: 10, y: 20, scaleX: -0.5, scaleY: 0.5, rotation: 0.2, flipX: false, flipY: false, originX: 0.5, originY: 1 };
  const A = new Afterimages(scene);
  const o = A.drop({ sprite, f: { x: 10, z: 20, facing: -1 } });
  ok(o.img.vals.setTexture.join() === 'vexa-rush,f3' && o.img.vals.setScale[0] === -0.5 && o.img.vals.setDepth[0] < 20, 'an afterimage is her own picture and pose, facing her way, behind her');
  for (let i = 0; i < 40; i++) A.drop({ sprite, f: { x: 10, z: 20, facing: 1 } });
  ok(made <= 12, `forty of them use ${made} pictures`);
  now = 1000; A.update();
  ok(A.live.length === 0, 'and they are gone a moment later');
}
process.exit(failed ? 1 : 0);
