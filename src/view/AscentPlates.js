// The Shattered Ascent's painted scenes (assets/env/ascent/scene_*.png): whole views of the
// cliff road, the refuge, the gorge crossing, the battery and the camp, each one a screen
// wide, laid end to end so the level is one continuous painting.
//
// Each spot names the painting it wants and what stands in for it until that one is painted
// (a mirrored copy of a neighbour), so no two copies of the same view ever sit side by side
// the same way round. Neighbours overlap, and the later one fades in over the earlier, which
// stays solid underneath: were both see-through at the join, the bare rock wall and the road's
// back edge showed through them as a ruled line (visual pass, 2026-12-24).
import {DEPTH} from './depths.js';
import {featheredKey} from './levelArt.js';

// [x0 (left edge, world), y (the painting's lift: its foot is at y + 530), wants, stand-ins, flip]
const SPOTS = [
  [-180, -80, 'road', [], false],
  [ 700, -80, 'road_b', ['road'], true],
  [1580, -80, 'road_c', ['road'], false],
  [2420, -80, 'road_b', ['road'], true],
  [3217, -80, 'refuge', [], false],
  [4140, -80, 'road_c', ['road'], true],
  [4757, -80, 'causeway', [], false], // (its gorge over the causeway's pit, 5000-5600)
  [5700, -80, 'road_b', ['road'], true],
  [6200, -150, 'battery', [], false],
  [7560, -80, 'camp_b', ['camp'], true],
  [8240, -80, 'camp', [], false],
  [8900, -80, 'pass', [], false], // (the high pass: the Iron Gates below, the Black Keep filling the sky)
];

export class AscentPlates {
  constructor(scene) {
    this.scene = scene; this.names = new Set(); this.spans = [];
    const has = (n) => scene.textures.exists('lvl-ascent-scene_' + n);
    const laid = SPOTS.map(([x, y, want, alts, flip]) => ({ x, y, want, flip, name: has(want) ? want : alts.find(has) })).filter((p) => p.name);
    const wide = (p) => scene.textures.get('lvl-ascent-scene_' + p.name).getSourceImage().width * .5;
    laid.forEach((p, i) => {
      const { x, y, want, flip, name } = p;
      const mirror = name !== want ? flip : false; // (a stand-in is turned round; its own painting is not)
      const key = 'lvl-ascent-scene_' + name;
      const source = scene.textures.get(key).getSourceImage();
      // (it fades in across exactly what the one before it covers; only the last one's far edge fades)
      // (where two don't meet, past the battery's end, each melts into the sky by itself)
      const lap = (a, b) => (a && b ? (a.x + wide(a) - b.x) / wide(b) : 0); // how much of b lies over a
      const near = lap(laid[i - 1], p) > 0 ? Math.round(Math.max(.03, Math.min(.2, lap(laid[i - 1], p))) * 100) / 100 : .12;
      const far = lap(p, laid[i + 1]) > 0 ? 0 : .12;
      const soft = featheredKey(scene, key, { left: mirror ? far : near, right: mirror ? near : far, top: source.height < 800 ? .17 : .09, bottom: name === 'battery' ? 0 : .14 });
      // one source pixel per render pixel at the game's 2x drawing: no stretch
      const scale = .5, w = source.width * scale, h = source.height * scale, bottom = y + 530;
      // later spots draw over earlier ones, so each cross-fades over the one before it
      scene.add.image(x, bottom - h, soft).setOrigin(0).setScale(scale).setFlipX(mirror).setDepth(DEPTH.floor + .05 + i * .001);
      this.names.add(want); this.spans.push([x, x + w]);
    });
    // local warm spill at the painted camp fires, kept behind the fighters
    const fires = has('camp_b') ? [[7690, 280], [8040, 280]] : [[7700, 190]]; // (camp_b's two braziers, or the stand-in's)
    if (this.has('camp')) for (const [x, y] of [[8400, 190], [8720, 190], ...fires]) {
      const glow = scene.add.image(x, y, 'glow').setDisplaySize(190, 135).setTint(0xd4864b).setAlpha(.11).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + .06);
      scene.tweens.add({ targets: glow, alpha: .17, duration: 780 + x % 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
  has(name) { return this.names.has(name); }
  // is this stretch of the level under a painted scene?
  covers(x) { return this.spans.some(([a, b]) => x >= a + 60 && x <= b - 60); }
}
