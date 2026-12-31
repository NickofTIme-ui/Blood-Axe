// Coins.js — THE COINS that pay the travelling trader (data/shop.js COINS, Nick 2026-12-27:
// "coins when you break barrels and the treasures you find are worth a certain amount").
//
// A smashed barrel or crate spills a couple, an urn a few, a chest bursts with them, a
// hidden treasure is worth a fortune, a big man and a boss drop a purse. They fly out in a
// spray, bounce, and lie there glinting; a hero who comes near pulls them in. Every one taken
// is reported with 'coins' ({ value, fighter, x, z }); the arena puts it in the purse
// (progression/Progress.js) and the view rings it up (view/CoinView.js).
//
// Sim-side and diced from the world's rolls, so an online game's two copies agree on where
// they lie. Plain logic (no Phaser).

import { COINS, GEAR } from '../data/shop.js';

export class Coins {
  constructor(stage) {
    this.stage = stage;
    this.world = stage.world;
    this.list = [];
    this.next = 1;
    this.total = 0; // taken this level
  }

  // A pile worth `value` bursts out at x, z (up at y) for `why` (barrel, chest, boss...)
  spill(why, x, z, y = 0, value = COINS[why] ?? 0) {
    if (!(value > 0) || this.stage.data?.practice) return; // (the practice yard has no trader to pay)
    const W = this.world;
    const n = Math.max(1, Math.min(COINS.pieces[why] ?? 3, value));
    const b = W.bounds;
    const big = why === 'chest' || why === 'treasure' || why === 'boss';
    let left = value;
    for (let i = 0; i < n; i++) {
      const v = i === n - 1 ? left : Math.max(1, Math.floor(value / n));
      left -= v;
      const id = this.next++;
      const a = W.roll(id, 7100) * Math.PI * 2;
      const sp = (big ? 90 : 60) + W.roll(id, 7101) * (big ? 170 : 90);
      this.list.push({
        id, value: v, gold: v >= COINS.gold || big, x, z: Math.max(b.minZ + 4, Math.min(b.maxZ - 4, z)), h: y + 26, floor: y,
        vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.45, vh: 230 + W.roll(id, 7102) * (big ? 260 : 150),
        x0: x, z0: z, back: 0, age: 0, spin: W.roll(id, 7103), still: false,
      });
    }
    W.events.emit('coinSpill', { why, x, z, value, n });
  }

  update() {
    const W = this.world;
    const b = W.bounds;
    const dt = 1 / 60;
    const heroes = (this.stage.players ?? []).filter((p) => p.alive);
    for (const c of this.list) {
      c.age++;
      // fly, fall and bounce
      if (!c.still) {
        c.x += c.vx * dt; c.z += c.vz * dt; c.h += c.vh * dt;
        c.vh -= 1300 * dt;
        c.z = Math.max(b.minZ + 2, Math.min(b.maxZ - 2, c.z));
        // over a pit: it skips back to where it spilled from, never lost down the hole
        if (c.h <= 0 && c.back < 3 && this.stage.terrain && this.stage.terrain.groundAt(c.x, c.z) < -20) {
          c.back++; c.h = 1; c.vh = 260; c.vx = (c.x0 - c.x) / 0.4; c.vz = (c.z0 - c.z) / 0.4;
        }
        const floor = this.stage.terrain ? Math.max(0, this.stage.terrain.groundAt(c.x, c.z)) : c.floor;
        if (c.h <= floor) {
          c.h = floor;
          if (c.vh < -120) { c.vh = -c.vh * 0.42; c.vx *= 0.6; c.vz *= 0.6; W.events.emit('coinBounce', { coin: c }); }
          else { c.vh = 0; c.vx *= 0.7; c.vz *= 0.7; if (Math.abs(c.vx) + Math.abs(c.vz) < 6) c.still = true; }
        }
      }
      if (c.age < 24) continue; // (it has to land before it can be taken)
      // the nearest hero pulls it in once he's close
      let best = null, bd = 1e9;
      for (const p of heroes) {
        const d = Math.hypot(p.x - c.x, (p.z - c.z) * 1.6);
        if (d < bd) { bd = d; best = p; }
      }
      if (!best) continue;
      if (Math.abs(best.x - c.x) <= COINS.reach && Math.abs(best.z - c.z) <= COINS.depth) { this.take(c, best); continue; }
      if (bd <= COINS.magnet) {
        c.still = false;
        const k = 7 + (1 - bd / COINS.magnet) * 9;
        c.vx = (best.x - c.x) * k; c.vz = (best.z - c.z) * k;
        c.vh = Math.max(c.vh, 0); c.h = Math.max(c.h, (best.h ?? 0) + 6);
      }
    }
    // (an untaken coin is gone after a while, and so is one left far behind)
    this.list = this.list.filter((c) => !c.taken && c.age < COINS.life && c.x > b.minX - 400);
  }

  take(c, by) {
    c.taken = true;
    const mult = by.stats?.gear?.purse ? GEAR.purse.mult : 1; // (the Cursed Purse: data/shop.js)
    const value = c.value * mult;
    this.total += value;
    this.world.events.emit('coins', { value, fighter: by, x: c.x, z: c.z, h: c.h, gold: c.gold });
  }
}
