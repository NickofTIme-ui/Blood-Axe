// Level 4's strip, the harmless stones' missing marks, and the climbs (view only: node tests/climb-art-test.js)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STAGES } from '../src/data/stages.js';
import { LEVEL_ART } from '../src/data/levelArt.js';

globalThis.Phaser ??= { BlendModes: { ADD: 1 }, Math: {}, Display: { Color: {} }, Scene: class {}, Renderer: { WebGL: { Pipelines: {} } } };
globalThis.window ??= globalThis; globalThis.location ??= { search: '' };
const { StageView } = await import('../src/view/StageView.js');
const { STRIP } = await import('../src/view/AscentPlates.js');
const { hasRelief } = await import('../src/view/ClimbRelief.js');
const stages = Object.values(STAGES).filter((s) => s?.sections);
const ascent = stages.find((s) => s.id === 'shatteredAscent');

// a stone that can hurt nobody warns nobody: no ring, no shadow; it still falls
{
  const drew = [];
  const g = new Proxy({}, { get: (_, k) => (...a) => { drew.push(k); return g; } });
  const view = Object.assign(Object.create(StageView.prototype), {
    scene: { add: { graphics: () => g } }, stage: {}, siege: { sideOf: () => 1 },
    drawCatapultMark() { drew.push('MARK'); return true; }, drawLandingMark() { drew.push('MARK'); return true; }, drawStone() { drew.push('STONE'); return true; },
  });
  const fall = (more) => { drew.length = 0; view.drawBombard({ type: 'bombard', destructive: true, radius: 92, t: 130, shells: [{ x: 5230, z: 238, from: 0, land: 145 }], ...more }); return [...drew]; };
  const harmless = fall({ visualOnly: true });
  assert(!harmless.includes('MARK') && !harmless.includes('fillEllipse'), 'no mark in the sky');
  assert(harmless.includes('STONE'), 'its stone still falls');
  const real = fall({});
  assert(real.includes('MARK') && real.includes('fillEllipse'), 'a real one is still marked');
}
// (and nowhere is a stone that does hurt aimed up off the lane, where its mark would hang in the sky)
for (const st of stages) for (const sec of st.sections) for (const hz of sec.hazards ?? []) {
  if (hz.type === 'bombard' && hz.scenery) assert(hz.visualOnly, `${st.id}/${sec.id}: scenery stones are harmless`);
}

// the Ascent's painting is all there and reaches both ends of the level
const pics = Object.values(LEVEL_ART.ascent.pictures);
assert.equal(pics.length, STRIP.tiles);
for (const p of pics) assert(fs.existsSync(LEVEL_ART.ascent.dir + p), p);
{ // (and the itch build packs it: its folder is in PACKS, and only the scenes it's baked from are left out)
  const build = fs.readFileSync('tools/build-release.py', 'utf8');
  assert(/'env': \[[^\]]*'assets\/env\/ascent'/.test(build) && /'\.jpg'/.test(build) && !build.includes('scene_strip'));
}
assert.equal(STRIP.x0 + STRIP.tiles * STRIP.tile, STRIP.x1 - 1);
assert(STRIP.x0 < 0 && STRIP.x1 > ascent.width);

// every climb's painting slot is loaded, and cuts no ledge or drop in two
for (const st of stages) for (const c of st.climbs ?? []) {
  assert(hasRelief(st.theme) && LEVEL_ART[st.theme].pieces.includes(c.art), c.art);
  const near = st.terrain.filter((d) => d.x1 > c.x0 && d.x0 < c.x1);
  assert(near.length > 2 && near.every((d) => d.x0 >= c.x0 && d.x1 <= c.x1), `${c.art} holds its whole climb`);
}
console.log('climb art: ok');
