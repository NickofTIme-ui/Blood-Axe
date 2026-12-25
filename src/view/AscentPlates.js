// The Shattered Ascent's painted road (assets/env/ascent/scene_strip_0..4.jpg): the cliff road,
// the refuge, the gorge crossing, the battery, the camp and the high pass, one continuous
// painting the length of the level.
//
// It used to be the scenes themselves laid end to end here, each fading in over the one
// before. That showed at every join: mountains through a half-there cliff, and the earlier
// scene's far edge as a ruled line in the sky, where the shorter scene over it (the battery)
// faded out at its own top and so covered nothing. tools/bake-ascent-strip.py now cuts the scenes
// into each other along their rocks and paints the sky on over the short ones, once.
import {DEPTH} from './depths.js';
import {featheredKey} from './levelArt.js';

export const STRIP = { x0: -180, x1: 9986, y0: -96, y1: 450, tiles: 5, tile: 2033 }; // (world px; the same numbers are in the tool)
const SCENES = ['road', 'refuge', 'causeway', 'battery', 'camp', 'pass'];

export class AscentPlates {
  constructor(scene) {
    this.scene = scene;
    const key = (i) => `lvl-ascent-scene_strip_${i}`;
    this.painted = Array.from({ length: STRIP.tiles }, (_, i) => scene.textures.exists(key(i))).every(Boolean);
    if (!this.painted) return;
    for (let i = 0; i < STRIP.tiles; i++) {
      // only the strip's own outer edges fade; one length meets the next whole (it runs on a
      // couple of px under it)
      const soft = featheredKey(scene, key(i), { left: i === 0 ? .06 : 0, right: i === STRIP.tiles - 1 ? .06 : 0, top: .08, bottom: .14 });
      // one source pixel per render pixel at the game's 2x drawing: no stretch
      scene.add.image(STRIP.x0 + i * STRIP.tile, STRIP.y0, soft).setOrigin(0).setScale(.5).setDepth(DEPTH.floor + .05 + i * .001);
    }
    // local warm spill at the painted camp fires, kept behind the fighters
    for (const [x, y] of [[7690, 280], [8040, 280], [8435, 265], [8670, 260]]) {
      const glow = scene.add.image(x, y, 'glow').setDisplaySize(190, 135).setTint(0xd4864b).setAlpha(.11).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.floor + .06);
      scene.tweens.add({ targets: glow, alpha: .17, duration: 780 + x % 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }
  // is this scene's painting in the strip?
  has(name) { return this.painted && SCENES.includes(name); }
}
