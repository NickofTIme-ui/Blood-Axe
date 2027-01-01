// floor-stamp-test.js — a mark burned into the floor is cut to the ground it lies on:
// nothing of it hangs past a ledge's edge or off the front of the lane (effects/floorArt.js).
import { floorCover } from '../src/effects/floorArt.js';
import { Terrain } from '../src/stage/Terrain.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

const world = { bounds: { minX: 0, maxX: 4000, minZ: 250, maxZ: 520 } };
world.terrain = new Terrain(world, [{ kind: 'block', x0: 0, x1: 1000, z0: 300, z1: 440, top: 90 }]);
const at = (C, x, z, X, Z, w, h) => C.grid[Math.floor((Z - (z - h / 2)) / 4) * C.cols + Math.floor((X - (x - w / 2)) / 4)];

// on the ledge, near its right and front edges
const C = floorCover(world, 900, 400, 90, 330, 140);
ok(C.out > 0, 'some of it hangs off the ledge');
ok(at(C, 900, 400, 900, 400, 330, 140) === 1, 'the point is on the ground');
ok(at(C, 900, 400, 1050, 400, 330, 140) === 0, 'nothing past the ledge end');
ok(at(C, 900, 400, 900, 460, 330, 140) === 0, 'nothing past the ledge front');
// on the open floor in the middle of the lane: the whole of it
const D = floorCover(world, 2000, 400, 0, 330, 120);
ok(D.out === 0, 'open floor: nothing cut');
// on the floor in front of the ledge: nothing up its face
const E = floorCover(world, 900, 470, 0, 330, 120);
ok(at(E, 900, 470, 900, 430, 330, 120) === 0, 'nothing climbing the ledge face');
ok(at(E, 900, 470, 1040, 430, 330, 120) === 1, 'beside the ledge: floor');
// off the front of the lane
const F = floorCover(world, 2000, 510, 0, 330, 120);
ok(at(F, 2000, 510, 2000, 560, 330, 120) === 0, 'nothing off the front of the lane');

if (fails) { console.log(`${fails} failed`); process.exit(1); }
console.log('floor stamp: all good');
