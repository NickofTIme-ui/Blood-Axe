import { DEPTH, depthScale } from './depths.js';

// The lock and wheels occupy the same places in both halves of each authored sheet.
export class CageCartView {
  constructor(scene, npc) {
    this.key = npc.cartArt;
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
  }

  draw(n) {
    const open = n.state !== 'trapped';
    if (open !== this.open) {
      this.cart.setTexture(open ? this.key + '-broken' : this.key);
      this.open = open;
    }
    const age = n.state === 'free' ? n.t : Infinity;
    const pick = open ? 0 : n.pick;
    const kick = age < 22 ? Math.sin(age * 0.60) * Math.exp(-age / 6) : 0;
    const rattle = pick > 0 ? Math.sin(pick * 0.82) * Math.sin(pick * 0.23) : 0;
    this.cart.setAngle(1.35 * kick + 0.22 * rattle);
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
