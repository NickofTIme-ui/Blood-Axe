// LanternView.js — The painted lantern posts standing about a level (data/lanternPosts.js),
// drawn with the light the Gallows Wood red lantern had when it was a thing to smash (Nick,
// 2026-12-07: keep the lantern, "the art and placement is sick", and more like it in every
// level). Scenery only: each post sits in its own pool of shadow and grit (view/propGround.js),
// its wood lit warm by its fire at the top and by the level's own light at the foot; round
// each lantern a soft flickering halo (the 'glow' puff added on, no flat discs: Nick's review
// 2026-11-27), its colour on the ground, and now and then a spark going up.

import { LANTERN_LOOKS } from '../data/lanternPosts.js';
import { artKey } from './levelArt.js';
import { depthScale } from './depths.js';
import { PROP_LIGHT, groundUnder } from './propGround.js';

// a lantern's halo pulled toward the room's fire (the core, its own flame, kept)
const mix = (a, b, t) => [16, 8, 0].reduce((c, sh) => c | (Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t) << sh), 0);
const warmGlow = (G, rim) => ({ wide: mix(G.wide, rim, 0.65), mid: mix(G.mid, rim, 0.45), core: G.core, ground: mix(G.ground, rim, 0.75) });

export class LanternView {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    const s = scene;
    const low = (PROP_LIGHT[stage.data.id] ?? { low: 0x4c4a48 }).low;
    this.posts = [];
    for (const l of stage.data.lanternPosts ?? []) {
      const L = LANTERN_LOOKS[l.look];
      const key = L && artKey(L.theme, L.art);
      if (!key || !s.textures.exists(key)) continue; // (not painted yet: not drawn)
      const ground = Math.max(0, stage.terrain?.groundAt?.(l.x, l.z) ?? 0);
      const y = l.z + 6 - ground;
      const img = s.add.image(l.x, y, key).setOrigin(l.flip ? 1 - L.foot : L.foot, 1).setFlipX(!!l.flip).setDepth(l.z);
      img.setScale(L.h * depthScale(l.z) / img.frame.height);
      // in a fire-lit room of a cold-lit level (a section with its own `propLight`): the post
      // in the room's firelight and its halo warmed toward it (Nick 2026-12-14, the spire)
      const sec = stage.data.sections?.find((q) => l.x >= q.x0 && l.x < q.x1);
      const own = sec?.propLight;
      img.setTint(own ? own.top : L.top, own ? own.top : L.top, own ? own.low : low, own ? own.low : low);
      const G = own?.rim ? warmGlow(L.glow, own.rim) : L.glow;
      groundUnder(s, l.x, l.z + 4, Math.max(24, img.displayWidth * 0.18), l.z, { seed: l.x });
      const fires = L.fires.map((f) => {
        const fx = l.flip ? 1 - f.x : f.x;
        const x = l.x + (fx - (l.flip ? 1 - L.foot : L.foot)) * img.displayWidth;
        const fy = y - (1 - f.y) * img.displayHeight;
        const halo = [0, 1, 2, 3].map(() => s.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD));
        return { x, y: fy, halo };
      });
      this.posts.push({ l, L, G, img, fires, spark: s.add.graphics().setDepth(l.z + 0.5).setBlendMode(Phaser.BlendModes.ADD), ph: (l.x % 997) / 97 });
    }
  }

  update() {
    if (!this.posts.length) return;
    const now = this.scene.time.now;
    const cam = this.scene.cameras.main;
    const left = cam.scrollX - 300; const right = cam.scrollX + cam.width / cam.zoom + 300;
    for (const P of this.posts) {
      const on = P.l.x > left && P.l.x < right;
      P.spark.clear();
      for (const F of P.fires) {
        const [wide, mid, core, mud] = F.halo;
        if (!on) { for (const h of F.halo) h.setVisible(false); continue; }
        const G = P.G; const z = P.l.z;
        const fl = 0.75 + 0.25 * Math.sin(now / 70 + P.ph) * Math.sin(now / 113 + P.ph);
        wide.setVisible(true).setPosition(F.x, F.y).setDepth(z + 2).setTint(G.wide).setDisplaySize(220, 220).setAlpha(0.45 * fl);
        mid.setVisible(true).setPosition(F.x, F.y).setDepth(z + 2).setTint(G.mid).setDisplaySize(110, 110).setAlpha(0.42 * fl);
        core.setVisible(true).setPosition(F.x, F.y).setDepth(z + 2).setTint(G.core).setDisplaySize(40, 40).setAlpha(0.55 * fl);
        mud.setVisible(true).setPosition(F.x - 10, z + 4).setDepth(z - 1).setTint(G.ground).setDisplaySize(220, 40).setAlpha(0.22 * fl);
        const sp = (now / 900 + P.l.x) % 1;
        P.spark.fillStyle(G.core, 0.8 * (1 - sp)).fillCircle(F.x + Math.sin(now / 300 + P.ph) * 6, F.y - 20 - sp * 60, 1.6);
      }
    }
  }
}
