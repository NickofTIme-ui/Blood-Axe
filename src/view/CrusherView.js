// CrusherView.js — THE ORE CRUSHER (data/enemies.js `crusher`), Hollow Mountain's rusted steam
// war machine, put together from its painted parts (assets/enemies/crusher/, ChatGPT 2026-12-27,
// cut by tools/cut-crusher-parts.py, all at one scale):
//   hull   the body: furnace, chimney, skull plates, the two steam vents at the back
//   wheel  the rear spoked wheel        drum  the spiked grinding drum in front
//   arm    the boom and its iron hammer head, hinged on the bracket at the hull's front top
//   wreck  the same body torn open (cross-faded in as it dies)
//
// Nick, 2026-12-27: "the art and animation on the spinning wheels is terrible, theres old
// effects to when it dies, it also changes size a lot especially when hit or dead ... he should
// have a charge attack where he builds up steam then charges, and he should be able to slam his
// front bucket down too". So: the parts are only ever turned and moved, never swapped for
// pictures painted at other sizes; the wheel and the drum are whole discs that really turn; and
// every move is the machine's own:
//   rolling    the wheel turns with the ground covered, the drum grinds, the pistons chug,
//              the frame groans, the chimney smokes
//   light1     THE GRIND: the drum spun up to a scream and shoved in, sparks and grit
//   heavy      THE HAMMER: the boom hauled up and back, held shuddering, then smashed down
//   special1   THE STEAM CHARGE: the vents scream, steam pours out behind, the wheels spin in
//              place, then it lets go and charges with the hammer down like a ram
//   dead       WRECKED: the boiler bursts, the hammer and the drum are thrown off, the wheel
//              rolls away, the hull drops on its belly torn open, burning and smoking a while
// (No blood and no flesh: scenes/ArenaScene.js hands a machine's death to wreck() here.)
//
// The rig is drawn in the hull's own pixels (RIG, H_* below) and turned and scaled into the world
// by place(): K world px per hull px, the ground under the wheels at y G.

import { DEPTH } from './depths.js';
import { movePhase } from '../combat/MoveRunner.js';
import { softShadow } from './atmosphere.js';
import { playSfx, REC } from '../core/Sfx.js';
import { PHYSICS } from '../effects/Physics.js';
import { steamJet } from './SteamJet.js';

const K = 0.26;          // world px per hull px (the hull is 629 x 441; Nick 12-30 "too damn big": was 0.36)
const CX = 330;          // the fighter's x, in the hull's pixels
const G = 560;           // the ground (the wheel's and the drum's spikes' feet)
// where each part sits on the hull, and how big it is drawn (its texture's px to hull px)
const RIG = {
  hull: { x: 314.5, y: 220.5 },
  wheel: { x: 203, y: 405, r: 155, scale: 310 / 356 },
  drum: { x: 560, y: 405, r: 155, scale: 310 / 394 },
  // the boom: its pivot on the hull's bracket, the hub's bolt in its own picture (707 x 252)
  arm: { x: 545, y: 68, px: 38, py: 97, w: 707, h: 252, scale: 1 },
  vents: [{ x: 10, y: 325 }, { x: 10, y: 382 }],
  chimney: { x: 130, y: 6 },
  furnace: { x: 165, y: 262 },
};
// the boom's angle (rad, + = down toward the ground in front) for each pose
const ARM = { rest: -0.5, raised: -1.3, slam: 0.55, ram: 0.15 };
// the middle of the hammer's striking face in the arm's picture: where the slam lands
const FACE = { x: 620, y: 250 };

const STEAM = 0xdfe7ec;
const SMOKE = 0x3a3634;
const rand = (a, b) => a + Math.random() * (b - a);
const ease = (u) => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));

export class CrusherView {
  constructor(scene, fighter) {
    this.scene = scene;
    this.f = fighter;
    const T = scene.textures;
    this.painted = ['crusher-hull', 'crusher-wheel', 'crusher-drum', 'crusher-arm'].every((k) => T.exists(k));
    this.shadow = softShadow(scene, fighter.x, fighter.z, 200, 30, 0.5).setDepth(DEPTH.shadows);
    const img = (key) => scene.add.image(fighter.x, fighter.z, this.painted ? key : '__WHITE').setOrigin(0.5, 0.5);
    this.hull = img('crusher-hull');
    this.wreckImg = T.exists('crusher-wreck') ? img('crusher-wreck').setVisible(false) : null;
    this.drum = img('crusher-drum');
    this.wheel = img('crusher-wheel');
    this.arm = img('crusher-arm');
    this.glow = scene.add.image(fighter.x, fighter.z, 'glow').setTint(0xff6a20).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.4);
    if (fighter.team === 'enemy') {
      this.hpBg = scene.add.rectangle(0, 0, 90, 6, 0x000000, 0.7).setOrigin(0, 0.5);
      this.hpFill = scene.add.rectangle(0, 0, 90, 6, 0xc0282d).setOrigin(0, 0.5);
    }
    this.puffTex = T.exists('fx-smoke') ? 'fx-smoke' : 'glow';
    this.puffs = [];
    this.wheelAng = 0; this.drumAng = 0; this.drumSpeed = 0.06;
    this.armAng = ARM.rest; this.tilt = 0; this.tiltV = 0; this.lift = 0;
    this.lastX = fighter.x; this.rolled = 0; this.t = 0;
    this.creakAt = 90 + Math.random() * 120;
    this.lastState = null; this.lastFlash = 0;
    this.wrecked = null;
    // the painted steam jets (view/SteamJet.js) out of the two vents at the back, blasting
    // backward: a hiss when it works hard, full jets when it builds up and lets go its charge
    this.jets = RIG.vents.map((v, i) => steamJet(scene, fighter.x, fighter.z, { height: 150, depth: fighter.z + 0.03, seed: i * 5 + 2, copies: 2, spread: 3, alpha: 0.9 })).filter(Boolean);
    this.jetLevel = 0;
  }

  // the jets: `want` 0..1, placed on the vents, leaning back along the machine
  steamJets(want, z) {
    if (!this.jets.length) return;
    this.jetLevel += (want - this.jetLevel) * (want > this.jetLevel ? 0.35 : 0.08);
    const lean = -this.facing * (Math.PI / 2 - 0.12) + this.facing * this.tilt;
    RIG.vents.forEach((v, i) => {
      const J = this.jets[i]; if (!J) return;
      const [x, y] = this.at(v.x + 4, v.y);
      J.place(x, y).set(this.jetLevel < 0.03 ? 0 : this.jetLevel);
      for (const p of J.parts) p.sp.setRotation(lean).setDepth(z + 0.035 + i * 0.002);
    });
  }

  // a point on the rig (hull px) in the world, and the angle it turns by: the whole machine is
  // tilted by `tilt` (+ = nose down) about `pivot` (hull px), lifted `lift` hull px, flipped by
  // its facing
  at(lx, ly) {
    const f = this.f; const d = this.facing;
    const p = this.pivot; const c = Math.cos(this.tilt); const s = Math.sin(this.tilt);
    const rx = (lx - p.x) * c - (ly - p.y) * s + p.x - CX;
    const ry = (lx - p.x) * s + (ly - p.y) * c + p.y - G - this.lift;
    return [this.baseX + d * K * rx, this.baseY + K * ry];
  }

  // an image whose middle sits at (lx, ly) on the rig, turned `rot` on the rig
  place(img, lx, ly, rot, scale, depth) {
    const [x, y] = this.at(lx, ly);
    const d = this.facing;
    img.setPosition(x, y).setRotation(d * (rot + this.tilt)).setFlipX(d < 0).setScale(K * scale).setDepth(depth);
  }

  // the boom's picture centred at its pivot turned `ang`; and the hammer's face in hull px
  armPoint(ax, ay, ang) {
    const A = RIG.arm;
    const vx = (ax - A.px) * A.scale; const vy = (ay - A.py) * A.scale;
    return [A.x + vx * Math.cos(ang) - vy * Math.sin(ang), A.y + vx * Math.sin(ang) + vy * Math.cos(ang)];
  }

  // (a blow lights the whole engine: view/HitFlash.js)
  flashParts() { return this.wrecked ? [] : [this.hull, this.wheel, this.drum, this.arm]; }

  update() {
    if (this.wrecked) return; // (the wreck runs itself: wreckTick)
    const f = this.f;
    this.t++;
    const st = f.state;
    const fr = f.fsm.frame;
    const m = f.move;
    const ph = m && ['light1', 'heavy', 'special1'].includes(st) ? movePhase(m, fr) : null;
    if (st === 'dead') { this.wreck(); return; }
    this.facing = f.facing || 1;
    this.baseX = f.x; this.baseY = f.z - f.h;
    this.pivot = { x: CX, y: G };

    // the ground covered turns the wheel; the drum grinds all the time
    const moved = f.x - this.lastX; this.lastX = f.x;
    const along = moved * this.facing;
    const wheelR = RIG.wheel.r * K;
    this.wheelAng += along / wheelR;
    this.rolled += Math.abs(moved);
    let drumWant = 0.05 + Math.abs(along) / (RIG.drum.r * K);
    let armWant = ARM.rest; let armRate = 0.08;
    let tiltWant = 0; let heat = 0.35; let shudder = 0; let liftWant = 0; let jet = 0;

    if (st !== this.lastState) this.enter(st);
    this.lastState = st;

    if (st === 'light1' && ph) { // THE GRIND
      const u = fr / m.startup;
      if (ph === 'startup') { drumWant = 0.1 + 0.5 * u; tiltWant = -0.025 * u; heat = 0.5; shudder = 0.6 * u; jet = 0.25 * u; }
      else if (ph === 'active') { drumWant = 0.75; tiltWant = 0.03; heat = 0.7; shudder = 1; this.grindFx(); }
      else { drumWant = 0.2; tiltWant = 0; }
      armWant = ARM.rest + 0.1;
    } else if (st === 'heavy' && ph) { // THE HAMMER
      if (ph === 'startup') {
        const u = fr / m.startup;
        armWant = ARM.rest + (ARM.raised - ARM.rest) * ease(u / 0.7); armRate = 0.12;
        tiltWant = -0.035 * ease(u); heat = 0.4 + 0.6 * u * (0.75 + 0.25 * Math.sin(fr * 0.9)); // (the warning)
        if (u > 0.7) { shudder = 1.2; jet = 0.35; }
        if (fr === m.startup - 10) this.vent(1, 4, 0.8); // (a gasp of steam as the boom locks up)
      } else if (ph === 'active') { armWant = ARM.slam; armRate = 0.75; tiltWant = 0.06; heat = 1; }
      else {
        const r = fr - m.startup - m.active;
        armWant = r < 18 ? ARM.slam : ARM.rest; armRate = r < 18 ? 0.6 : 0.06;
        tiltWant = r < 10 ? 0.05 : 0; heat = 0.6;
      }
    } else if (st === 'special1' && ph) { // THE STEAM CHARGE
      if (ph === 'startup') {
        const u = fr / m.startup;
        heat = 0.5 + 0.5 * u * (0.7 + 0.3 * Math.sin(fr * 1.3)); shudder = 0.5 + 1.6 * u;
        this.wheelAng += 0.12 + 0.35 * u; // (spinning in place)
        drumWant = 0.2 + 0.5 * u;
        armWant = ARM.rest + (ARM.ram - ARM.rest) * ease(u * 1.6); armRate = 0.1;
        tiltWant = -0.04 * u; liftWant = 0; jet = 0.2 + 0.7 * u;
        if (fr % 3 === 0) this.vent(0.5 + u, 1, 0.5 + u * 0.7);
        if (fr % 5 === 0) this.steamRise(RIG.chimney, SMOKE, 1 + u);
        if (u > 0.4 && fr % 4 === 0) this.sparksAt(RIG.wheel.x - RIG.wheel.r * 0.3, G, 0xffc060, 3);
      } else if (ph === 'active') {
        heat = 1; armWant = ARM.ram; armRate = 0.3; tiltWant = -0.03; drumWant = 0.6; shudder = 0.8; jet = 1;
        if (fr % 2 === 0) this.vent(1.4, 1, 1.3);
        if (fr % 3 === 0) this.dustAt(RIG.wheel.x - 40, 0.7);
        if (fr % 4 === 0) this.sparksAt(RIG.drum.x + 60, G, 0xffc060, 4);
      } else {
        const r = fr - m.startup - m.active;
        heat = 0.6; armWant = r < 20 ? ARM.ram : ARM.rest; armRate = 0.06;
        tiltWant = r < 16 ? 0.06 * (1 - r / 16) : 0; drumWant = 0.25; jet = r < 10 ? 0.5 : 0;
        if (r < 14 && r % 2 === 0) this.sparksAt(RIG.drum.x + 40, G, 0xffc060, 3);
        if (r < 20 && r % 3 === 0) this.dustAt(RIG.drum.x, 0.8);
      }
    } else if (Math.abs(moved) > 0.05) {
      shudder = 0.25;
      // the pistons chug with the wheel (about four to a turn); the frame groans now and then
      if (this.rolled > wheelR * 1.6) { this.rolled = 0; playSfx(this.scene, REC.crusherChug, { x: f, volume: 0.32, minGapMs: 120 }); this.vent(0.4, 1, 0.35); }
      if (--this.creakAt < 0) { this.creakAt = rand(100, 220); playSfx(this.scene, REC.crusherCreak, { x: f, volume: 0.4, spread: 200, minGapMs: 600 }); }
    } else if (--this.creakAt < 0) { this.creakAt = rand(160, 320); playSfx(this.scene, REC.crusherCreak, { x: f, volume: 0.25, spread: 200, minGapMs: 600 }); }

    // struck: iron doesn't flinch, but it rocks and rattles on its springs
    if (f.flash > 0 && f.flash > this.lastFlash) { this.tiltV -= 0.012; this.rattle = 8; this.sparksAt(RIG.hull.x + rand(-120, 120), rand(150, 380), 0xffd890, 4); }
    this.lastFlash = f.flash;
    if (this.rattle > 0) { this.rattle--; shudder = Math.max(shudder, this.rattle / 4); }

    // the machine's body: springs toward its pose, the idle chug a slow rise and fall
    this.tiltV += (tiltWant - this.tilt) * 0.18; this.tiltV *= 0.7; this.tilt += this.tiltV;
    this.lift += (liftWant - this.lift) * 0.2;
    this.armAng += (armWant - this.armAng) * armRate;
    this.drumSpeed += (drumWant - this.drumSpeed) * 0.08;
    this.drumAng += this.drumSpeed;
    const chug = Math.sin(this.t * 0.35) * 0.8 + Math.sin(this.wheelAng * 4) * 0.6;
    const jitter = shudder ? rand(-1, 1) * shudder * 2 : 0;
    this.baseX += jitter * K * 2; this.baseY += (chug * 0.5 + (shudder ? rand(-1, 1) * shudder : 0)) * K * 2;

    this.draw(heat);
    this.steamJets(jet, f.z);
    if (this.t % 14 === 0) this.steamRise(RIG.chimney, SMOKE, 0.8);
    if (this.t % 50 === 0 && !ph) this.vent(0.3, 1, 0.3);
    this.tickPuffs();
    // (a hit point bar over him)
    if (this.hpFill) {
      const show = f.health < f.stats.maxHealth && f.alive;
      const [, top] = this.at(CX, -40);
      const bx = f.x - 45; const by = Math.min(top, f.z - f.h - 200);
      this.hpBg.setVisible(show).setPosition(bx, by).setDepth(f.z + 0.1);
      this.hpFill.setVisible(show).setPosition(bx, by).setDepth(f.z + 0.2);
      this.hpFill.scaleX = Math.max(0, f.health / f.stats.maxHealth);
    }
  }

  draw(heat) {
    const f = this.f; const z = f.z;
    const A = RIG.arm;
    this.place(this.hull, RIG.hull.x, RIG.hull.y, 0, 1, z);
    this.place(this.drum, RIG.drum.x, RIG.drum.y, this.drumAng, RIG.drum.scale, z + 0.01);
    this.place(this.wheel, RIG.wheel.x, RIG.wheel.y, this.wheelAng, RIG.wheel.scale, z + 0.02);
    const [cx, cy] = this.armPoint(A.w / 2, A.h / 2, this.armAng);
    this.place(this.arm, cx, cy, this.armAng, A.scale, z + 0.03);
    const [gx, gy] = this.at(RIG.furnace.x, RIG.furnace.y);
    this.glow.setPosition(gx, gy).setScale(1.6 + heat * 1.6, 1.3 + heat * 1.1).setAlpha(0.12 + 0.5 * heat).setDepth(z + 0.015);
    this.shadow.setPosition(f.x + this.facing * 8, f.z).setDisplaySize(180, 28).setAlpha(0.5);
  }

  // a move begins: its sound
  enter(st) {
    const f = this.f; const s = this.scene;
    if (st === 'light1') { playSfx(s, REC.crusherGrind, { x: f, volume: 0.6, minGapMs: 200 }); this.vent(0.8, 3, 0.6); }
    else if (st === 'heavy') playSfx(s, REC.crusherRaise, { x: f, volume: 0.7, minGapMs: 200 });
    else if (st === 'special1') playSfx(s, REC.crusherHiss, { x: f, volume: 0.75, minGapMs: 200 });
    this.lastMoveFrame = -1;
    this.watchMove = st;
  }

  // ---------------------------------------------------------------- the moves' big moments
  // (called by the scene's swing event: the frame the hitbox comes out)
  swing(move) {
    const f = this.f; const s = this.scene;
    if (this.wrecked) return;
    if (f.state === 'heavy') {
      // the hammer hits the floor: a deep boom, the ground jumps, rock flies
      playSfx(s, REC.crusherSlam, { x: f, volume: 0.95, minGapMs: 200 });
      s.fx?.shake?.(11, 16);
      this.armAng = ARM.slam; // (it lands on the frame the blow does)
      this.facing = f.facing || 1;
      const [tx, ty] = this.armPoint(FACE.x, FACE.y, ARM.slam);
      const [wx] = this.at(tx, ty);
      for (let i = 0; i < 3; i++) s.gore?.fxAnim?.('dust', wx + rand(-30, 30), f.z - rand(4, 14), f.z + 3, { size: rand(80, 115), alpha: 0.85, tint: 0xb0a090, ms: 60 });
      s.gore?.spark?.(wx, f.z, 8, 0xffd080, 10);
      for (let i = 0; i < 10; i++) {
        s.gore?.spawn({ x: wx + rand(-30, 30), z: f.z + rand(-6, 6), h: 6, vx: rand(-160, 160), vz: rand(-30, 30), vh: rand(160, 380), tint: 0x6a6660, texture: 'px', scale: rand(0.9, 1.8), decal: false, life: 90, spin: rand(-8, 8), material: PHYSICS.stone });
      }
      this.vent(1.2, 5, 1.1);
    } else if (f.state === 'special1') {
      // the steam let go: a blast out of the vents, the engine roaring off
      playSfx(s, REC.crusherCharge, { x: f, volume: 0.9, minGapMs: 200 });
      s.fx?.shake?.(6, 12);
      this.vent(2, 8, 1.8);
      this.steamRise(RIG.chimney, SMOKE, 2.2);
    } else if (f.state === 'light1') {
      s.fx?.shake?.(3, 8);
    }
  }

  grindFx() {
    const f = this.f;
    if (this.t % 2 === 0) this.sparksAt(RIG.drum.x + RIG.drum.r * 0.8, G - 30, 0xffc060, 3);
    if (this.t % 5 === 0) this.dustAt(RIG.drum.x + RIG.drum.r * 0.6, 0.6);
    if (this.t % 3 === 0) {
      const [x] = this.at(RIG.drum.x + RIG.drum.r, G - 10);
      this.scene.gore?.spawn({ x, z: f.z + rand(-4, 4), h: rand(6, 30), vx: this.facing * rand(80, 260), vz: rand(-20, 20), vh: rand(80, 240), tint: 0x6a6660, texture: 'px', scale: rand(0.6, 1.2), decal: false, life: 60, spin: rand(-8, 8), material: PHYSICS.stone });
    }
  }

  sparksAt(lx, ly, color, n) {
    const [x, y] = this.at(lx, ly);
    this.scene.gore?.spark?.(x, this.f.z + 1, this.f.z - y, color, n);
  }

  dustAt(lx, k = 1) {
    const [x] = this.at(lx, G);
    this.scene.gore?.fxAnim?.('dust', x, this.f.z - 8, this.f.z + 2, { size: 90 * k, alpha: 0.6, tint: 0xa09484, ms: 55, flip: Math.random() < 0.5 });
  }

  // ---------------------------------------------------------------- steam and smoke
  // steam out of the back vents: `power` how far and fat it blows, `n` puffs each, `alpha`
  vent(power, n = 1, alpha = 0.5) {
    for (const v of RIG.vents) {
      for (let i = 0; i < n; i++) {
        const [x, y] = this.at(v.x, v.y);
        this.puff(x, y, -this.facing * rand(90, 200) * power, rand(-40, -5) * power, STEAM, rand(30, 48) * (0.7 + power * 0.5), rand(2, 3.2), Math.min(0.95, alpha * 1.3), rand(30, 50));
      }
    }
  }

  // smoke (or steam) rising off a point of the rig
  steamRise(p, tint, k = 1) {
    const [x, y] = this.at(p.x, p.y);
    this.puff(x + rand(-4, 4), y, -this.facing * rand(4, 18), -rand(30, 55) * k, tint, rand(28, 44) * k, rand(2, 3), Math.min(0.8, 0.5 * k), rand(50, 80));
  }

  puff(x, y, vx, vy, tint, size, grow, alpha, life) {
    let p = this.puffs.find((q) => !q.live);
    if (!p) {
      if (this.puffs.length > 140) return;
      const img = this.scene.add.image(x, y, this.puffTex);
      p = { img }; this.puffs.push(p);
    }
    Object.assign(p, { live: true, x, y, vx, vy, size, grow, alpha, life, age: 0, spin: rand(-1.5, 1.5) });
    p.img.setVisible(true).setTint(tint).setAngle(rand(0, 360)).setFlipX(Math.random() < 0.5);
  }

  tickPuffs() {
    const dt = 1 / 60; const z = this.f?.z ?? this.wrecked?.z ?? 0;
    for (const p of this.puffs) {
      if (!p.live) continue;
      p.age++;
      const u = p.age / p.life;
      if (u >= 1) { p.live = false; p.img.setVisible(false); continue; }
      p.vx *= 0.95; p.vy = p.vy * 0.97 - 12 * dt; // (steam slows and rises)
      p.x += p.vx * dt; p.y += p.vy * dt;
      const s = p.size * (1 + (p.grow - 1) * Math.sqrt(u));
      p.img.setPosition(p.x, p.y).setDisplaySize(s * 1.3, s).setAlpha(p.alpha * (1 - u) * Math.min(1, p.age / 4)).setDepth(z + 0.04).setAngle(p.img.angle + p.spin);
    }
  }

  // ---------------------------------------------------------------- wrecked
  // Its last blow: the boiler bursts, the hammer and the drum are flung off, the wheel pops off
  // and rolls, the hull drops onto its belly torn open (the wreck painting), and burns and smokes
  // a while where it lies. Runs on the screen's clock from here, so it outlives the fighter
  // (lingerCorpse / destroy).
  wreck() {
    if (this.wrecked) return;
    const f = this.f; const s = this.scene;
    this.facing = f.facing || 1;
    this.baseX = f.x; this.baseY = f.z - f.h;
    this.pivot = { x: CX, y: G };
    const z = f.z;
    this.wrecked = { z, t: 0, x: f.x, drop: 0, dropV: 0, fade: 1 };
    this.hpBg?.setVisible(false); this.hpFill?.setVisible(false);
    // the burst
    s.fx?.shake?.(12, 22);
    const [fx, fy] = this.at(RIG.furnace.x, RIG.furnace.y);
    s.gore?.fx?.('fx-fireburst', fx, fy, z + 0.05, { size: 230, add: true, dur: 520, grow: 1.7 });
    s.gore?.spark?.(fx, z, z - fy, 0xffb050, 14);
    this.vent(2.4, 10, 1.6);
    for (let i = 0; i < 8; i++) this.steamRise({ x: rand(60, 560), y: rand(80, 360) }, i % 2 ? STEAM : SMOKE, 2);
    // the parts thrown off it (each its own little body: x, height, velocities, spin)
    const part = (img, lx, ly, rot, scale, vx, vh, spin, r) => {
      const [x, y] = this.at(lx, ly);
      return { img, x, h: z - y, vx: this.facing * vx, vh, rot: this.facing * rot, spin: this.facing * spin, scale, r: r * K, w: img.width, hh: img.height, rest: false };
    };
    const A = RIG.arm;
    const [acx, acy] = this.armPoint(A.w / 2, A.h / 2, this.armAng);
    this.parts = [
      part(this.arm, acx, acy, this.armAng, A.scale, rand(120, 200), rand(260, 360), rand(3, 5), 0),
      part(this.drum, RIG.drum.x, RIG.drum.y, this.drumAng, RIG.drum.scale, rand(150, 230), rand(120, 200), 6, RIG.drum.r),
      part(this.wheel, RIG.wheel.x, RIG.wheel.y, this.wheelAng, RIG.wheel.scale, -rand(220, 290), rand(180, 260), -5, RIG.wheel.r),
    ];
    for (const p of this.parts) { p.img.setDepth(z + rand(-0.03, 0.06)); p.img.setFlipX(this.facing < 0); }
    // debris: plates and bolts and coals
    for (let i = 0; i < 14; i++) {
      const [x, y] = this.at(rand(80, 560), rand(120, 400));
      s.gore?.spawn({ x, z: z + rand(-8, 8), h: z - y, vx: rand(-240, 240), vz: rand(-40, 40), vh: rand(120, 420), tint: i % 3 ? 0x4a4440 : 0xff8030, texture: 'px', scale: rand(0.9, 2), decal: false, life: 140, spin: rand(-10, 10), material: i % 3 ? PHYSICS.stone : null });
    }
    // the wreck painting comes in over the hull
    if (this.wreckImg) { this.wreckImg.setVisible(true).setAlpha(0); }
    this.tickFn = () => this.wreckTick();
    s.events.on('update', this.tickFn);
  }

  wreckTick() {
    const W = this.wrecked; const s = this.scene; const z = W.z;
    if (!this.hull.active) return;
    W.t++;
    const dt = 1 / 60;
    // the hull falls onto its belly (no wheels under it now), bounces once, settles nose down
    const floor = G - 441; // (the hull's bottom edge onto the ground)
    W.dropV += 2.2; W.drop += W.dropV;
    if (W.drop > floor) { W.drop = floor; W.dropV = Math.abs(W.dropV) > 6 ? -W.dropV * 0.3 : 0; if (!W.landed) { W.landed = true; s.fx?.shake?.(9, 14); this.dustAt(CX - 120, 1.6); this.dustAt(CX + 120, 1.6); playSfx(s, REC.crusherSlam, { x: W.x, volume: 0.6, pitch: -300, minGapMs: 0 }); } }
    this.tilt += (0.07 - this.tilt) * 0.1;
    this.lift = -W.drop;
    this.pivot = { x: CX, y: G };
    // the wreck painting cross-fades in, then everything fades out at the end
    const life = 480;
    const out = Math.max(0, Math.min(1, (W.t - life) / 60));
    const a = 1 - out;
    this.place(this.hull, RIG.hull.x, RIG.hull.y, 0, 1, z);
    this.hull.setAlpha(a * (1 - Math.min(1, W.t / 18)));
    if (this.wreckImg) { this.place(this.wreckImg, RIG.hull.x, RIG.hull.y, 0, 1, z + 0.001); this.wreckImg.setAlpha(a * Math.min(1, W.t / 18)); }
    else this.hull.setAlpha(a).setTint(0x8a7a70);
    // the parts fly, land, roll and settle
    for (const p of this.parts) {
      if (!p.rest) {
        p.vh -= 900 * dt; p.x += p.vx * dt; p.h += p.vh * dt; p.rot += p.spin * dt;
        const foot = p.r || (Math.abs(p.w * Math.sin(p.rot)) + Math.abs(p.hh * Math.cos(p.rot))) * K * p.scale / 2;
        if (p.h <= foot) {
          p.h = foot;
          if (p.vh < -140) { p.vh *= -0.35; p.vx *= 0.7; p.spin = p.r ? p.vx / p.r : p.spin * 0.5; playSfx(s, REC.crusherHit, { x: p.x, volume: 0.45, pitch: 200, minGapMs: 60 }); this.scene.gore?.spark?.(p.x, z, 4, 0xffd080, 5); }
          else { p.vh = 0; p.vx *= 0.96; p.spin = p.r ? p.vx / p.r : p.spin * 0.8; 
            // (the long boom never stops stood on a corner: it topples over flat)
            const flat = p.r ? p.rot : Math.round(p.rot / Math.PI) * Math.PI;
            if (!p.r) { p.spin = 0; p.fall = (p.fall || 0) + 0.006; const d = flat - p.rot; p.rot += Math.sign(d) * Math.min(Math.abs(d), p.fall); }
            if (Math.abs(p.vx) < 4 && Math.abs(flat - p.rot) < 0.01) p.rest = true;
          }
        }
      }
      p.img.setPosition(p.x, z - p.h).setRotation(p.rot).setScale(K * p.scale).setAlpha(a);
    }
    // the fire in its open belly, its smoke
    const [gx, gy] = this.at(RIG.furnace.x, RIG.furnace.y);
    const flick = 0.5 + 0.3 * Math.sin(W.t * 0.4) + 0.2 * Math.sin(W.t * 1.7);
    this.glow.setPosition(gx, gy).setScale(2.4 * flick + 1, 2 * flick + 0.6).setAlpha(Math.max(0, 0.55 - W.t / 900) * a).setDepth(z + 0.015);
    if (W.t % 5 === 0 && out === 0) this.steamRise({ x: rand(100, 500), y: rand(150, 300) }, SMOKE, 1.3);
    if (W.t % 9 === 0 && W.t < 200) this.vent(0.5, 1, 0.4);
    if (W.t % 23 === 0 && W.t < 300) { const [x, y] = this.at(RIG.furnace.x + rand(-40, 40), RIG.furnace.y + rand(-20, 30)); s.gore?.spark?.(x, z, z - y, 0xff9030, 3); }
    this.shadow.setPosition(W.x, z).setAlpha(0.5 * a);
    this.steamJets(W.t < 40 ? 1 : 0, z);
    this.tickPuffs();
    if (out >= 1) this.finish();
  }

  // the fighter is gone (dead long enough): a wreck stays where it lies, running itself
  lingerCorpse() { if (this.wrecked) this.keep = true; }

  destroy() {
    if (this.keep && this.wrecked && !this.finished) return; // (wreckTick finishes it)
    this.finish();
  }

  finish() {
    if (this.finished) return;
    this.finished = true;
    if (this.tickFn) this.scene.events.off('update', this.tickFn);
    for (const o of [this.hull, this.wreckImg, this.wheel, this.drum, this.arm, this.glow, this.shadow, this.hpBg, this.hpFill]) o?.destroy();
    for (const J of this.jets ?? []) J.destroy();
    for (const p of this.puffs) p.img.destroy();
    this.puffs = [];
  }
}
