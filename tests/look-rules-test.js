// look-rules-test.js — The small rules behind the picture: the hit flash never strobes, hits
// are layered by weight, the roof fire stands in separate tongues, lightning dies away.
import { boltAt } from '../src/view/TitleBackdrop.js';
import { flashAt } from '../src/view/HitFlash.js';
import { layersFor } from '../src/effects/ImpactLayers.js';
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
process.exit(failed ? 1 : 0);
