// FireBolt.js — Rurik's Firebolt in flight, as living fire. View only.
//
// Nick, 2027-01-02: "im not liking ruriks fire art, The tail is soo basic looking and not
// thrilled with fireball either". The tail used to be one picture slid along with the ball.
// Here nothing in it is one picture: the head is a churning knot of painted flame, and every
// frame it sheds painted flames INTO THE WORLD, where they stay behind, tear upward, turn from
// flame to black smoke and die on their own. All of it is ChatGPT's paint (spriteStrips.js
// firehead / firepuff / firetongue), drawn at close to its painted size.
//
// Three looks for him to choose from (?fire=1, 2 or 3 in the address):
//   1 DRAGONFIRE  a rolling knot of flame dragging a long torn tail of fire and black smoke
//   2 MOLTEN ROCK a tumbling burning boulder, thick smoke, burning chunks breaking off
//   3 FIRE CUT    the sword's own stroke thrown forward: a tall flying crescent of flame

import { FX } from './stripImporter.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = new URLSearchParams(globalThis.location?.search ?? '').get('fire');
export const FIRE_LOOK = ['1', '2', '3'].includes(pick) ? +pick : 1;

// every loose flame, smoke and spark in the air; it outlives the bolt that shed it
export class FireAir {
  constructor(scene) { this.scene = scene; this.bits = []; }

  // o: key, frames [from, to] over its life, x, y, z, vx, vy (px a frame), g, drag, size [from, to]
  // (drawn height), flip, rot, vr, life, alpha, add, tint, fadeIn
  add(o) {
    const im = this.scene.add.image(o.x, o.y, o.key, o.frames ? `f${o.frames[0]}` : undefined)
      .setOrigin(o.ox ?? 0.5, o.oy ?? 0.5).setDepth(o.z + (o.dz ?? 0.1));
    if (o.add) im.setBlendMode(Phaser.BlendModes.ADD);
    if (o.tint != null) im.setTint(o.tint);
    this.bits.push({ vx: 0, vy: 0, g: 0, drag: 0.94, rot: 0, vr: 0, alpha: 1, fadeIn: 0.08, fadeOut: 0.6, flip: 1, ...o, im, age: 0 });
    this.draw(this.bits.at(-1));
  }

  draw(b) {
    const u = b.age / b.life;
    if (b.frames) b.im.setFrame(`f${Math.min(b.frames[1], Math.floor(b.frames[0] + (b.frames[1] - b.frames[0] + 1) * u))}`);
    const h = b.size[0] + (b.size[1] - b.size[0]) * (1 - (1 - u) * (1 - u));
    const s = h / b.im.frame.height;
    const a = Math.min(1, u / b.fadeIn) * (u > b.fadeOut ? 1 - (u - b.fadeOut) / (1 - b.fadeOut) : 1);
    b.im.setPosition(b.x, b.y).setScale(s * b.flip * (b.long ?? 1), s).setRotation(b.rot).setAlpha(Math.max(0, b.alpha * a));
  }

  update(paused) {
    if (paused) return;
    let n = 0;
    for (const b of this.bits) {
      if (++b.age >= b.life) { b.im.destroy(); continue; }
      b.vy += b.g; b.vx *= b.drag; b.vy *= b.drag;
      b.x += b.vx; b.y += b.vy; b.rot += b.vr;
      if (b.floor != null && b.y > b.floor) { b.y = b.floor; b.vy *= -0.35; b.vx *= 0.6; }
      this.draw(b);
      this.bits[n++] = b;
    }
    this.bits.length = n;
  }
}

const airOf = (scene) => (scene.fireAir ??= new FireAir(scene));

export class FireBolt {
  static ready() { return !!(FX.firehead && FX.firepuff && FX.firetongue); }

  constructor(scene, p, look = scene.fireLook ?? FIRE_LOOK) {
    this.scene = scene; this.p = p; this.look = look; this.age = 0;
    this.air = airOf(scene);
    const img = (key, f) => scene.add.image(0, 0, key, f);
    if (look === 3) {
      this.arcs = [img('fx-hakon-arc'), img('fx-hakon-arc')];
      this.arcs[1].setBlendMode(Phaser.BlendModes.ADD);
    } else {
      // two of the head's paintings at a time, one melting into the next, so it boils
      this.heads = [img(FX.firehead.key, 'f0'), img(FX.firehead.key, 'f1')];
      if (look === 2 && FX.firerock) this.rock = img(FX.firerock.key, 'f3').setTint(0xffa880);
    }
  }

  update() {
    const p = this.p; const dir = p.dir; const t = ++this.age;
    const x = p.x + dir * p.data.w * 0.4; const y = p.z - p.h - p.data.h / 2; const z = p.z;
    const grow = Math.min(1, 0.45 + t / 14);
    if (this.look === 3) this.cut(x, y, z, dir, grow, t);
    else this.ball(x, y, z, dir, grow, t);
  }

  ball(x, y, z, dir, grow, t) {
    const rock = this.look === 2;
    const H = (rock ? 74 : 92) * grow;
    const step = t / 5; const k = Math.floor(step); const mix = step - k;
    this.heads.forEach((im, i) => {
      const n = k + i;
      const s = H / im.frame.height * (1 + 0.05 * Math.sin(t * 0.9 + i));
      im.setFrame(`f${(n * 3) % 4}`).setOrigin(0.62, 0.5).setPosition(x, y).setDepth(z + 0.3 + i * 0.01)
        .setScale(s * dir, s * (n % 2 ? -1 : 1)).setRotation(0.1 * Math.sin(n * 2.1)).setAlpha(i ? mix : 1);
    });
    if (this.rock) {
      const s = 78 * grow / this.rock.frame.height;
      this.rock.setPosition(x + dir * 16, y).setDepth(z + 0.318).setScale(s).setRotation(dir * t * 0.16);
    }
    // (the burning boulder: flames sweep back over the stone itself)
    if (rock) for (let i = 0; i < 2; i++) {
      const v = (i ? 1 : -1) * rnd(0.55, 1.05);
      this.air.add({ key: FX.firetongue.key, frames: [0, 7], oy: 0.95, x: x + dir * (36 - 22 * v * v), y: y + v * 24, z, dz: 0.325, vx: dir * 8.5, drag: 0.97,
        size: [rnd(30, 46), rnd(44, 66)], rot: -dir * (Math.PI / 2 - rnd(-0.1, 0.25)), flip: i ? 1 : -1, life: rnd(8, 13), alpha: 0.85 });
    }
    // the flames torn off it: they hang where they were shed and curl up into smoke
    for (let i = 0; i < 2; i++) {
      const hot = i === 0;
      this.air.add({
        key: FX.firepuff.key, frames: hot ? [Math.random() < 0.4 ? 2 : 1, 5] : [2, 6], ox: 0.25, oy: 0.72,
        x: x - dir * rnd(8, 26), y: y + rnd(-16, 20), z, dz: hot ? 0.2 : -0.2,
        vx: dir * rnd(1.5, 4), vy: rnd(-0.9, 0.1), g: -0.035, drag: 0.93,
        size: hot ? [rnd(30, 60), rnd(56, 100)] : [rnd(50, 66), rnd(90, 130)],
        flip: -dir, rot: dir * rnd(-0.05, 0.95), vr: dir * rnd(-0.012, 0.02),
        life: hot ? rnd(20, 30) : rnd(30, 46), alpha: hot ? 1 : 0.9,
      });
    }
    if (rock && t % 2 === 0 && FX.smokecolumn) {
      this.air.add({
        key: FX.smokecolumn.key, frames: [0, 7], ox: 0.5, oy: 0.8, x: x - dir * 30, y: y + rnd(-8, 8), z, dz: -0.3,
        vx: dir * 1.5, vy: -0.5, g: -0.02, size: [40, rnd(110, 150)], rot: -dir * rnd(0.9, 1.3), vr: dir * 0.008,
        life: rnd(44, 60), alpha: 0.75, tint: 0x77706c, fadeOut: 0.35,
      });
    }
    if (rock && t % 5 === 0 && FX.rockbits) {
      const q = { x: x - dir * 10, y: y + 8, vx: -dir * rnd(0, 2.4), vy: rnd(-3.4, -1), g: 0.24, drag: 0.99, life: 46, floor: z - 3, z };
      this.air.add({ ...q, key: FX.rockbits.key, frames: null, size: [11, 9], dz: 0.32, tint: 0xa0603c, rot: rnd(0, 6), vr: 0.2, frame: 1 });
      this.air.bits.at(-1).im.setFrame(`f${[1, 4, 7, 11][t % 4]}`);
      this.air.add({ ...q, key: FX.firetongue.key, frames: [0, 7], oy: 0.9, size: [26, 14], dz: 0.33 });
    }
    this.sparks(x, y, z, dir, 2);
    this.ground(x - dir * 30, z, dir, t, rock ? 5 : 4);
  }

  // the thrown stroke: Hakon's painted arc stood up, leading edge forward, flames streaming off it
  cut(x, y, z, dir, grow, t) {
    const W = 200 * grow;
    this.arcs.forEach((im, i) => {
      const s = W / im.width;
      im.setOrigin(0.62, 0.3).setPosition(x + dir * 12, y - 14).setDepth(z + 0.3 + i * 0.01)
        .setScale(s * dir * (1 + 0.03 * Math.sin(t * 1.1)), s * (1.05 + 0.05 * Math.sin(t * 0.7))).setRotation(dir * 0.62).setAlpha(i ? 0.18 : 1);
    });
    for (let i = 0; i < 4; i++) {
      const v = rnd(-1, 1); // down the crescent, tip to tip
      this.air.add({
        key: FX.firetongue.key, frames: [0, 7], oy: 0.95, x: x + dir * (34 - 52 * v * v), y: y - 8 + v * 62, z, dz: 0.2,
        vx: dir * rnd(2, 4.5), vy: rnd(-0.5, 0.2), g: -0.03, size: [rnd(50, 78), rnd(34, 50)], flip: Math.random() < 0.5 ? 1 : -1,
        rot: -dir * (Math.PI / 2 - rnd(-0.1, 0.3)), vr: dir * 0.012, life: rnd(12, 22),
      });
    }
    this.air.add({
      key: FX.firepuff.key, frames: [3, 6], ox: 0.25, oy: 0.72, x: x - dir * 24, y: y + rnd(-40, 30), z, dz: 0.1, vx: dir * 2, vy: -0.4, g: -0.03,
      size: [46, rnd(80, 110)], flip: -dir, rot: dir * rnd(0.2, 0.7), life: rnd(26, 38), alpha: 0.8,
    });
    this.sparks(x, y, z, dir, 3);
    this.ground(x - dir * 10, z, dir, t, 2);
  }

  sparks(x, y, z, dir, n) {
    for (let i = 0; i < n; i++) {
      const vx = -dir * rnd(-3, 2.5); const vy = rnd(-2.6, 0.8);
      this.air.add({ key: 'blade-ember', x: x - dir * rnd(0, 30), y: y + rnd(-26, 26), z, dz: 0.34, add: true, vx, vy, g: -0.01, drag: 0.97,
        size: [rnd(3, 5.5), 1.5], long: rnd(1.5, 3.5), rot: Math.atan2(vy, vx), life: rnd(18, 42), tint: Math.random() < 0.5 ? 0xffb050 : 0xff6a20 });
    }
  }

  // the floor under it catches for a moment
  ground(x, z, dir, t, every) {
    if (t < 5 || Math.random() > 1 / every) return;
    this.air.add({ key: FX.firetongue.key, frames: [0, 7], oy: 0.95, x: x + rnd(-16, 16), y: z + rnd(-8, 9), z, dz: 0.4, size: [rnd(18, 50), 8],
      flip: Math.random() < 0.5 ? 1 : -1, rot: -dir * rnd(0, 0.25), life: rnd(30, 54), drag: 0.9 });
  }

  destroy() {
    for (const im of [...(this.heads ?? []), ...(this.arcs ?? []), this.rock]) im?.destroy();
  }
}
