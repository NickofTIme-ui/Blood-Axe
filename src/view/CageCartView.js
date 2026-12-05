import { DEPTH, depthScale } from './depths.js';

// The prisoners in a cage cart are alive (Nick 2026-12-05, "no static images"): the cart is
// painted empty (assets/env/wood/cage_empty.webp), each prisoner kneels inside on his own
// six-pose ChatGPT sheet (assets/sprites/npc/caged_*.png: grip the bars, shout and rattle them,
// reach out begging, cower, look aside, hands clasped), and the cage's bars are drawn again
// over them (cage_cart_bars.webp), so they're seen through the bars.
export const CAGED_POSE = { grip: 0, rattle: 1, beg: 2, cower: 3, look: 4, hope: 5 };
const CAGED_FRAME = { w: 220, h: 300 };
// where each kneels on the painted half (900 x 808): the cage's left bay, its door, its right bay
const CAGED_SLOT = { left: 190, door: 388, right: 556 };
const CAGED_KNEE = 503; // the cage floor's line on the painting
const SRC_W = 900, SRC_H = 808, OX = 0.55, OY = 0.985;
const ENEMY_NEAR = 520; // an Ashen this near (x) and they shrink from the bars
const HERO_NEAR = 420; // a hero this near and they call to him

// The lock and wheels occupy the same places in both halves of each authored sheet.
export class CageCartView {
  constructor(scene, npc) {
    this.scene = scene;
    // (the empty cart only once every prisoner's sheet and the bars are in: else the old
    // painting with its people painted in)
    const live = npc.liveCart && scene.textures.exists(npc.liveCart) && scene.textures.exists('cagecart-bars')
      && (npc.caged ?? []).every((c) => scene.textures.exists(`caged-${c.who}`));
    this.key = live ? npc.liveCart : npc.cartArt;
    this.x = npc.home.x;
    this.z = npc.home.z;
    this.width = (npc.group ? 292 : 278) * depthScale(this.z);
    this.cart = scene.add.image(this.x, this.z + 7, this.key).setOrigin(0.55, 0.985)
      .setDepth(this.z + 0.5).setTint(0xdce3e7, 0xe3dcce, 0xa9adb1, 0xb4b2ab);
    this.cart.setScale(this.width / this.cart.frame.width);
    this.height = this.cart.displayHeight;
    // Two contact patches stay planted as the heavy cart rocks on its axles.
    for (const dx of [-0.35, 0.07]) {
      scene.add.image(this.x + dx * this.width, this.z + 6, 'glow')
        .setTint(0x090b0d).setDisplaySize(this.width * 0.28, 13)
        .setAlpha(0.76).setDepth(DEPTH.shadows);
    }
    this.metal = scene.add.graphics().setDepth(this.z + 0.55);
    // the live prisoners and the bars over them
    this.caged = [];
    const sheets = live ? npc.caged : [];
    if (sheets.length) {
      const s = this.width / SRC_W;
      this.bars = scene.add.image(this.x, this.z + 7, 'cagecart-bars').setOrigin(OX, OY).setScale(s)
        .setDepth(this.z + 0.53).setTint(0xdce3e7, 0xe3dcce, 0xa9adb1, 0xb4b2ab);
      sheets.forEach((c, i) => {
        const img = scene.add.image(0, 0, `caged-${c.who}`, 0).setOrigin(0.5, 0.985).setDepth(this.z + 0.51 + i * 0.001)
          // (deep in the cage's shadow: darker than the cart, the lantern side warmer)
          .setTint(0x9a8f80, 0xb59a7c, 0x564e46, 0x62564a);
        const seed = (i * 7919 + Math.round(this.x)) % 997;
        this.caged.push({ img, who: c.who, sx: CAGED_SLOT[c.slot] ?? CAGED_SLOT.door, k: c.size ?? 1,
          pose: 'grip', until: 0, seed, flip: false, rattle: 0 });
      });
    }
  }

  // world position of a point on the painted half
  at(sx, sy) {
    const s = this.width / SRC_W;
    return { x: this.x + (sx - OX * SRC_W) * s, y: this.z + 7 + (sy - OY * SRC_H) * s };
  }

  // what each prisoner is doing: shrinking from the Ashen, calling to the heroes and rattling
  // the bars, clasping their hands while the lock's worked, looking about when it's quiet
  drawCaged(n, stage, t) {
    if (!this.caged.length) return 0;
    const locked = n.state === 'trapped' || n.state === 'threatened';
    let shake = 0;
    const foes = locked && stage?.livingFoes ? stage.livingFoes().filter((f) => Math.abs(f.x - this.x) < ENEMY_NEAR) : [];
    const heroes = locked ? (stage?.players ?? []).filter((p) => p.alive && Math.abs(p.x - this.x) < HERO_NEAR) : [];
    const foeX = foes.length ? foes.reduce((a, f) => a + f.x, 0) / foes.length : null;
    const hero = heroes.sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0];
    const s = this.width / SRC_W;
    for (const c of this.caged) {
      c.img.setVisible(locked);
      if (!locked) continue;
      const rnd = (m) => { c.seed = (c.seed * 9301 + 49297) % 233280; return (c.seed / 233280) * m; };
      if (t >= c.until || c.mood !== (n.pick > 0 ? 'lock' : foes.length ? 'foe' : hero ? 'hero' : 'calm')) {
        c.mood = n.pick > 0 ? 'lock' : foes.length ? 'foe' : hero ? 'hero' : 'calm';
        const r = rnd(1);
        if (c.mood === 'lock') c.pose = r < 0.75 ? 'hope' : 'grip';
        else if (c.mood === 'foe') c.pose = r < 0.6 ? 'cower' : r < 0.85 ? 'look' : 'grip';
        else if (c.mood === 'hero') c.pose = r < 0.38 ? 'beg' : r < 0.72 ? 'rattle' : r < 0.88 ? 'grip' : 'hope';
        else c.pose = r < 0.55 ? 'grip' : r < 0.8 ? 'look' : r < 0.92 ? 'rattle' : 'cower';
        c.until = t + (c.pose === 'rattle' ? 40 + rnd(40) : 70 + rnd(110));
        // the face turns to what matters: the begging hand to the hero, the frightened look to the Ashen
        const toward = c.pose === 'beg' ? hero?.x : c.pose === 'look' ? (foeX ?? hero?.x ?? this.x + (rnd(1) < 0.5 ? -1 : 1)) : null;
        const wx = this.at(c.sx, 0).x;
        // (the beg reaches to the picture's left, the look turns to its right)
        c.flip = toward == null ? false : c.pose === 'beg' ? toward > wx : toward < wx;
      }
      const p = this.at(c.sx, CAGED_KNEE);
      const ph = t * 0.05 + c.seed;
      // breathing; a shake on the bars; a tremble while they cower
      let dx = 0, dy = Math.sin(ph) * 1.2 * s * 2;
      if (c.pose === 'rattle') { dx = Math.sin(t * 0.9 + c.seed) * 2.4 * s * 2; dy += Math.abs(Math.sin(t * 0.45)) * -1.5; shake += 1; }
      if (c.pose === 'cower') dx = Math.sin(t * 1.3 + c.seed) * 0.6;
      if (c.pose === 'beg') dx += Math.sin(t * 0.08 + c.seed) * 1.5;
      const k = (s * 305 / CAGED_FRAME.h) * c.k;
      c.img.setFrame(CAGED_POSE[c.pose]).setFlipX(c.flip).setPosition(p.x + dx, p.y + dy)
        .setScale(k, k * (1 + Math.sin(ph) * 0.008));
    }
    return shake;
  }

  draw(n, stage, t = 0) {
    const shook = this.drawCaged(n, stage, t);
    const open = n.state !== 'trapped';
    if (open !== this.open) {
      this.cart.setTexture(open ? this.key + '-broken' : this.key);
      this.open = open;
    }
    const age = n.state === 'free' ? n.t : Infinity;
    const pick = open ? 0 : n.pick;
    const kick = age < 22 ? Math.sin(age * 0.60) * Math.exp(-age / 6) : 0;
    const rattle = pick > 0 ? Math.sin(pick * 0.82) * Math.sin(pick * 0.23) : 0;
    const bars = shook ? Math.sin(t * 0.9) * 0.18 * Math.min(2, shook) : 0;
    this.cart.setAngle(1.35 * kick + 0.22 * rattle + bars);
    this.bars?.setAngle(this.cart.angle).setVisible(!open);
    const g = this.metal.clear();
    const x = this.x;
    const y = this.z + 7 - this.height * 0.47;
    if (!open && pick > 0) {
      const shine = (1 + Math.cos(pick * 0.54)) * 0.5;
      g.lineStyle(1.4, 0xffe4aa, shine * 0.86).lineBetween(x - 3, y, x + 3, y - 2);
    }
    if (age >= 45) return;
    // The freed lock drops onto the wheel track, hops once and settles into the mud.
    const drop = Math.min(1, age / 19);
    const bounce = Math.min(1, Math.max(0, (age - 19) / 12));
    const lx = x + 16 * drop + 6 * bounce;
    const ly = y + (this.z + 7 - y) * drop * drop - 8 * Math.sin(Math.PI * bounce);
    const alpha = Math.min(1, (45 - age) / 10);
    g.lineStyle(1.8, 0xb9a383, alpha).strokeCircle(lx + 1, ly - 3, 3.2);
    g.fillStyle(0x665447, alpha).fillRoundedRect(lx - 3.7, ly - 2, 8, 7, 1.4);
    g.lineStyle(1, 0xffd795, alpha).lineBetween(lx - 3, ly - 1, lx + 2, ly - 1);
    if (age < 9) {
      for (const [vx, vy] of [[-1.4,-1.0],[1.1,-1.5],[1.8,0.4]]) {
        const sx = x + vx * age, sy = y + vy * age + 0.07 * age * age;
        g.lineStyle(1.3, 0xffdb96, 1 - age / 9).lineBetween(sx, sy, sx + vx * 2.5, sy + vy * 2.5);
      }
    }
  }
}
