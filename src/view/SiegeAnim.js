// SiegeAnim.js — The Ashen siege pieces brought to life (view only): the archer towers and the
// war catapults (Stage props 'archers' and 'catapult', the bombardments they feed; what they do
// in the fight is stage/SiegeWorks.js).
//
// Nick, 2 January 2027: "Upgrade catapults, and archer towers in every way!" The paintings are
// ChatGPT's (art/siege/raw, baked by tools/siege/bake-siege.py), each already in its parts:
//   the tower     its frame whole, battered (half its hit points gone) and lying wrecked. The
//                 three men up in it are real Bowmen (the enemy's own strips), stood behind the
//                 mantlet and under the eave; a live flame in the fire basket
//   the catapult  its frame whole, battered and wrecked; the throwing arm on its own, turning
//                 in the rope skein; the burning stone; a wheel, a pitch barrel, a snapped arm
// What plays:
//   a volley      each bowman nocks, draws up, looses, lowers, in turn; the arrows leave his bow
//   a throw       the arm strains, shaking, whips up onto its padded stop, the stone goes from
//                 its cup; it rebounds, is wound down click by click, a new stone burns in it
//   a blow        the whole piece shudders, splinters; at half strength the battered painting
//   a man down    shaken off the tower, thrown out and down into the street
//   a tower lost  it topples about its foot and comes down full length, and the wreck lies there
//   a catapult    its arm snaps away, then its pitch goes up
// The Black Keep's crossbow balcony (bolted to the wall, its own painting) and the code-drawn
// stand-ins get the shudder, the burst and the dust.

import { playSfx, REC } from '../core/Sfx.js';
import { FX } from './stripImporter.js';
import { torchFlame } from './TorchFlame.js';
import { FIRE_LIGHT } from './SpellLight.js';
import { SIEGE } from '../stage/SiegeWorks.js';

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const RAD = Math.PI / 180;

// Places in the paintings, in their own pixels.
// tower: how tall it's drawn (world px), the middle and bottom of its feet, its two outer feet
// (it topples about one), where the bowmen's feet are behind the mantlet, the fire basket
const TOWER = {
  tall: 278, foot: [334, 880], toes: [60, 608], men: [[182, 556], [330, 560], [482, 556]], basket: [43, 372],
  wreck: { scale: 0.22, back: 70, sink: 10 }, // (drawn from `back` px behind its middle, along the way it fell)
};
// catapult: its height drawn; the bottom of its wheels; the skein's socket (the arm turns in
// it); the arm's own pivot and its cup's middle; how much bigger than painted the arm is drawn;
// its angles (degrees, 0 = level, pointing away from the heroes): cocked, and on the stop
const ENGINE = {
  tall: 170, foot: [426, 648], socket: [381, 457], arm: { pivot: [48, 39], cup: [570, 16], scale: 1.04 },
  cocked: -27, stop: -87, wreck: { scale: 0.175, back: 155, sink: 8 },
  strain: 26, whip: 5, settle: 30, wind: 70, // ticks
  stone: 16, // the stone's radius in the cup
};
// a bowman's turn (ticks from his loosing): drawing, full draw, loose, lowering, a new arrow
const DRAW = { pull: -14, full: -7, loose: 7, lower: 18, reach: 34 };
const TIMBER = 0x86644a; // (the shared broken planks are pale new pine: these are dark, old, tarred)
const BLAST_MS = [40, 60, 110, 130, 150, 150]; // the stone's blast, frame by frame

export class SiegeAnim {
  constructor(view) {
    this.view = view;
    this.scene = view.scene;
    this.pieces = new Map(); // prop id -> its moving parts (the painted ones)
    this.tumbling = [];      // bowmen thrown off a tower
    this.blasts = [];
    const ev = view.scene.world?.events ?? view.stage?.world?.events;
    ev?.on('siegeManDown', ({ prop, dir }) => this.manDown(prop, dir));
  }

  tex(key) { return this.scene.textures.exists(key); }

  // Set a siege prop up in parts (after StageView.makeProp made its image).
  setup(pr, v, painted, key = `prop-${pr.kind}`) {
    if (!painted || key !== `prop-${pr.kind}` || !this.tex(`${key}-hurt`)) return;
    if (pr.kind !== 'archers' && pr.kind !== 'catapult') return;
    const A = pr.kind === 'archers' ? TOWER : ENGINE;
    const src = this.scene.textures.get(key).getSourceImage();
    const S = { pr, v, W: src.width, H: src.height, s: A.tall / src.height, kids: [], angle: 0, jolt: 0, side: 1, hp: pr.hp };
    v.s = S.s;
    v.img.setScale(S.s).setOrigin(A.foot[0] / S.W, A.foot[1] / S.H);
    S.home = { x: pr.x, y: pr.z - (pr.y ?? 0) };
    if (pr.kind === 'archers') this.crew(S); else this.rig(S);
    this.pieces.set(pr.id, S);
    v.siege = S;
  }

  owns(pr) { return this.pieces.has(pr.id); }

  // the bowmen and the fire basket
  crew(S) {
    const sc = this.scene; const { pr } = S;
    const B = sc.registry.get('enemySprites')?.bowman;
    S.men = [];
    if (B && this.tex('enemy-bowman-heavy')) {
      TOWER.men.forEach((at, i) => {
        const img = sc.add.image(0, 0, 'enemy-bowman-heavy', 'f1').setScale(1 / B.res).setDepth(pr.z - 0.05 + i * 0.001);
        S.men.push({ img, at, i, ox: B.ax / B.fw, oy: B.ay / B.fh, casts: [], up: true });
      });
    }
    S.fire = torchFlame(sc, 0, 0, { height: 40, depth: pr.z + 0.02 });
    this.settle(S);
  }

  // the arm and its stone
  rig(S) {
    const sc = this.scene; const { pr } = S; const E = ENGINE;
    S.arm = sc.add.image(0, 0, 'prop-catapult-arm').setScale(S.s * E.arm.scale).setDepth(pr.z + 0.05);
    const t = S.arm.frame;
    S.arm.setOrigin(E.arm.pivot[0] / t.width, E.arm.pivot[1] / t.height);
    S.turn = E.cocked; S.casts = []; S.loaded = 1; S.tick = this.view.stage.propTick;
    S.stone = sc.add.image(0, 0, this.stoneKey() ?? 'dot').setDisplaySize(E.stone * 2, E.stone * 2).setDepth(pr.z + 0.04);
    S.flame = torchFlame(sc, 0, 0, { height: 34, depth: pr.z + 0.045 });
    this.settle(S);
  }

  // A point of the piece's painting, on the screen, as it stands (or leans, or falls) now.
  at(S, [u, w]) {
    const im = S.v.img; const r = im.rotation;
    const dx = (u - im.originX * S.W) * S.s; const dy = (w - im.originY * S.H) * S.s;
    return { x: im.x + dx * Math.cos(r) - dy * Math.sin(r), y: im.y + dx * Math.sin(r) + dy * Math.cos(r), r };
  }

  // the middle of the arm's cup
  cup(S) {
    const a = S.arm; const k = S.s * ENGINE.arm.scale; const A = ENGINE.arm;
    const dx = (A.cup[0] - A.pivot[0]) * k; const dy = (A.cup[1] - A.pivot[1]) * k; const r = a.rotation;
    return { x: a.x + dx * Math.cos(r) - dy * Math.sin(r), y: a.y + dx * Math.sin(r) + dy * Math.cos(r) };
  }

  // everything that rides on the piece, put where it belongs
  settle(S) {
    if (S.men) for (const m of S.men) {
      if (!m.up) continue;
      const p = this.at(S, m.at); const left = this.faces(S);
      m.img.setFlipX(left).setOrigin(left ? 1 - m.ox : m.ox, m.oy).setPosition(p.x, p.y + (m.bob ?? 0)).setRotation(p.r);
    }
    if (S.fire) { const p = this.at(S, TOWER.basket); S.fire.setPosition(p.x, p.y).setRotation(p.r * 0.3); }
    if (S.arm) {
      const p = this.at(S, ENGINE.socket);
      S.arm.setPosition(p.x, p.y).setRotation(p.r + S.turn * RAD);
      const c = this.cup(S); const on = S.loaded > 0.02;
      S.stone.setVisible(on).setAlpha(S.loaded).setPosition(c.x, c.y - 3).setRotation(S.arm.rotation);
      S.flame.setVisible(on).setAlpha(S.loaded).setPosition(c.x, c.y + 2);
    }
  }

  // do its bowmen look left? (toward the heroes)
  faces(S) {
    const dx = (this.scene.player?.x ?? S.pr.x - 1) - S.pr.x;
    if (S.left == null || Math.abs(dx) > 60) S.left = dx <= 0;
    return S.left;
  }

  near(pr, d = 900) { return Math.abs((this.scene.player?.x ?? 0) - pr.x) < d; }

  // ------------------------------------------------------------ shooting

  // The painted burning stone, for the ones in the air; null without it.
  stoneKey() { return this.tex('siege-stone') ? 'siege-stone' : null; }

  pieceOf(s) { const S = this.pieces.get(s.post); return S && !S.pr.broken ? S : null; }

  // Which side a bombardment's stones come from: toward its nearest catapult still standing
  // (+1: from the right, as the heroes go)
  sideOf(hz, x) {
    let best = null;
    for (const pr of this.view.stage.props) {
      if (pr.kind !== 'catapult' || pr.broken || (hz.silence && pr.tag !== hz.silence)) continue;
      if (!best || Math.abs(pr.x - x) < Math.abs(best.x - x)) best = pr;
    }
    return best ? Math.sign(best.x - x) || 1 : 1;
  }

  // A volley ordered: the men of the tower that looses each mark take their turns. `share`:
  // how far through the warning they loose (StageView ARROWS.loose).
  volley(hz, shells, share) {
    for (const s of shells) {
      const S = this.pieceOf(s);
      if (!S) { const pr = this.view.stage.props.find((p) => p.id === s.post && !p.broken); if (pr) this.kick(pr); continue; }
      const men = (S.men ?? []).filter((m) => m.up);
      men.forEach((m, i) => m.casts.push({ hz, at: s.from + (s.land - s.from) * (share + (1 - share) * 0.07 * i) }));
    }
  }

  // Where a tower's arrow leaves from: one of its bowmen's bows.
  bowAt(s, i) {
    const S = this.pieceOf(s);
    const men = S?.men?.filter((m) => m.up);
    if (!men?.length) return null;
    const m = men[i % men.length]; const k = S.left ? -1 : 1;
    return { x: m.img.x + k * 30, y: m.img.y - 78 - (i % 2) * 5 };
  }

  // A throw ordered: the catapults that throw these stones, each to let go at its own moment
  // (`go(s)`: the hazard tick the stone leaves the cup). True if one of them is standing.
  throw(hz, shells, go) {
    let any = false;
    for (const s of shells) {
      const S = this.pieceOf(s);
      if (!S?.arm) { const pr = this.view.stage.props.find((p) => p.id === s.post && !p.broken); if (pr) { this.kick(pr); any = true; } continue; }
      S.casts.push({ hz, s, at: go(s) });
      any = true;
    }
    return any;
  }

  // a piece with no moving parts kicks as it shoots
  kick(pr) {
    const v = this.view.propSprites.get(pr.id);
    if (!v?.img?.active) return;
    this.scene.tweens.add({ targets: v.img, scaleY: v.s * 1.025, x: pr.x + 3, duration: 70, yoyo: true, ease: 'Quad.easeOut', onComplete: () => { if (v.img.active && !pr.broken) v.img.setX(pr.x).setScale(v.s); } });
  }

  // one tick of a catapult's arm
  turnArm(S) {
    const E = ENGINE; const { pr } = S; const near = this.near(pr, 1300);
    S.casts = S.casts.filter((c) => c.hz.shells?.includes(c.s) && c.hz.t < c.at + 2);
    const c = S.casts[0]; const left = c ? c.at - c.hz.t : Infinity;
    if (S.loose) { // on the stop: it rebounds, then is wound down, click by click
      const n = ++S.loose;
      if (n < E.settle) S.turn = E.stop + 15 * Math.exp(-n / 8) * Math.abs(Math.sin(n * 0.42));
      else {
        const u = clamp((n - E.settle) / E.wind); const step = Math.floor(u * 9);
        const want = E.stop + (E.cocked - E.stop) * clamp((step + 0.4 * Math.min(1, (u * 9 - step) * 3)) / 9);
        S.turn = u >= 1 ? E.cocked : want;
        if (step !== S.step && step < 9) { S.step = step; if (near) playSfx(this.scene, REC.woodKnock, { x: pr, volume: 0.28, pitch: 500 + step * 40, minGapMs: 0 }); }
        S.loaded = clamp((u - 0.8) / 0.2);
        if (u >= 1) { S.loose = 0; S.loaded = 1; }
      }
      if (left > E.strain) return;
      S.loose = 0; // (the next throw is due: the last of the winding at a rush)
    }
    if (left > E.strain) { S.turn += (E.cocked - S.turn) * 0.2; S.loaded = Math.min(1, S.loaded + 0.08); return; }
    if (!c.heard && left <= 21) { // (the recording: 21 ticks of creaking rope, then the slam)
      c.heard = true;
      if (near) playSfx(this.scene, 'ascentLaunch', { x: pr, volume: 0.8, spread: 80, minGapMs: 0 });
    }
    if (left > E.whip) { // the strain: pulled a little further down, shaking harder
      const u = 1 - (left - E.whip) / (E.strain - E.whip);
      S.turn += (E.cocked + 5 * u - S.turn) * 0.4;
      S.turn += Math.sin(c.hz.t * 2.4) * 0.7 * u; S.loaded = 1;
      return;
    }
    const u = clamp(1 - left / E.whip);
    S.turn = E.cocked + (E.stop - E.cocked) * u * u;
    if (left > 0) return;
    // the stone goes
    S.turn = E.stop; S.loose = 1; S.step = -1; S.loaded = 0; S.jolt = 1; S.side = 1;
    this.settle(S); c.s.cup = this.cup(S); S.casts.shift();
    if (near) {
      playSfx(this.scene, 'heavySwing', { x: pr, volume: 0.5, pitch: -1000, minGapMs: 0 });
      playSfx(this.scene, REC.crusherSlam, { x: pr, volume: 0.45, pitch: -200, minGapMs: 0 });
      this.scene.fx?.shake(4, 10);
    }
    this.scene.gore.fx('fx-fireburst', c.s.cup.x, c.s.cup.y, pr.z + 1, { size: 90, add: true, dur: 170, grow: 1.3, alpha: 0.8 });
    this.dust(pr.x, pr.z, pr.y ?? 0, 190, 0.6);
  }

  // one frame of a tower's men
  drill(S) {
    const now = this.scene.time.now;
    for (const m of S.men) {
      if (!m.up) continue;
      m.casts = m.casts.filter((c) => c.hz.shells?.length && c.hz.t - c.at < DRAW.reach && c.hz.t >= c.at - 200);
      let f = 'f1';
      const due = m.casts.filter((c) => c.hz.t - c.at > DRAW.pull);
      const c = due[due.length - 1];
      if (c) {
        const t = c.hz.t - c.at;
        f = t < DRAW.full ? 'f2' : t < 0 ? 'f3' : t < DRAW.loose ? 'f4' : t < DRAW.lower ? 'f5' : 'f0';
        if (t >= 0 && !c.shot) { c.shot = true; if (this.near(S.pr, 1100)) playSfx(this.scene, m.i % 2 ? 'bowShot1' : 'bowShot2', { x: S.pr, volume: 0.45, spread: 120, minGapMs: 30 }); }
      }
      m.img.setFrame(f);
      m.bob = Math.sin(now / 420 + m.i * 2.1) * 1.3;
    }
  }

  // ------------------------------------------------------------ struck, and wrecked

  // A blow on it: it shudders on its foot, splinters fly; at half strength, battered.
  hit(pr, dir) {
    const S = this.pieces.get(pr.id); const sc = this.scene;
    playSfx(sc, REC.woodKnock, { x: pr, volume: 0.9, pitch: -350, spread: 150, minGapMs: 40 });
    playSfx(sc, 'kick', { x: pr, volume: 0.5, pitch: -500, minGapMs: 0 });
    if (!S) {
      const v = this.view.propSprites.get(pr.id);
      if (v) sc.tweens.add({ targets: v.img, angle: dir * 2.5, duration: 60, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
      this.view.chips(pr, 6, dir);
      return;
    }
    S.jolt = 1; S.side = dir || 1;
    sc.fx?.shake(2, 6);
    this.splinters(pr, pr.x - (dir || 1) * pr.w * 0.3, rand(50, 90), 90);
    this.planks(pr, dir, 1, 40, 100);
    if (!S.hurt && pr.hp <= (pr.hpMax ?? S.hp) / 2) {
      S.hurt = true;
      S.v.img.setTexture(`prop-${pr.kind}-hurt`);
      playSfx(sc, REC.woodBreak, { x: pr, volume: 1, pitch: -350, minGapMs: 0 });
      playSfx(sc, 'woodCreak', { x: pr, volume: 0.9, pitch: -200, minGapMs: 0 });
      this.planks(pr, dir, 6, 60, 190);
      this.dust(pr.x, pr.z, pr.y ?? 0, 170, 0.8);
      sc.fx?.shake(5, 12);
    }
  }

  // A bowman shaken off his tower.
  manDown(pr, dir) {
    const S = this.pieces.get(pr.id);
    const up = S?.men?.filter((m) => m.up);
    if (!up?.length) return;
    this.toss(S, dir > 0 ? up[up.length - 1] : up[0], dir || 1, 1);
  }

  toss(S, m, dir, hard, up = rand(200, 300)) {
    m.up = false;
    const { pr } = S; const z = pr.z + 10 + m.i * 7;
    m.img.setTexture('enemy-bowman-react', 'f3').setOrigin(0.5, 0.6).setDepth(z + 0.5).setFlipX(dir > 0);
    const k = m.img.y - 45;
    this.tumbling.push({ img: m.img, x: m.img.x, z, h: z - k, floor: pr.y ?? 0, vx: dir * rand(120, 220) * hard, vh: up, spin: dir * rand(2, 4), t: 0, oy: m.oy, ox: m.ox });
    playSfx(this.scene, Math.random() < 0.6 ? REC.manYell : REC.manDeath, { x: pr, volume: 0.9, spread: 150, minGapMs: 0 });
  }

  tumble(d, dt) {
    const im = d.img;
    if (!im.active) return false;
    if (d.down) {
      d.t += dt;
      if (d.t > 7) im.setAlpha(clamp(1 - (d.t - 7) / 1.5));
      if (d.t > 8.5) { im.destroy(); return false; }
      return true;
    }
    d.vh -= 1150 * dt; d.x += d.vx * dt; d.h += d.vh * dt;
    im.rotation += d.spin * dt;
    if (d.vh < 120) im.setFrame('f4');
    im.setPosition(d.x, d.z - d.h);
    if (d.h > d.floor + 30 || d.vh > 0) return true;
    // he lands: dead where he fell
    d.down = true;
    im.setFrame('f5').setRotation(0).setOrigin(im.flipX ? 1 - d.ox : d.ox, d.oy).setPosition(d.x, d.z - d.floor).setDepth(d.z - 1);
    const g = this.scene.gore;
    if (g.level !== 0) { g.burst(d.x, d.z, d.floor + 14, Math.sign(d.vx) || 1, 26, 1.2); g.splat(d.x, d.z, 1.5); }
    playSfx(this.scene, 'kick', { x: d, volume: 0.9, pitch: -900, minGapMs: 0 });
    playSfx(this.scene, REC.manDeath, { x: d, volume: 0.6, minGapMs: 200 });
    this.dust(d.x, d.z, d.floor, 90, 0.5);
    return true;
  }

  // The last blow (StageView.propBreak). True: it's the painted piece, all its own end is here.
  wreck(pr, dir) {
    const S = this.pieces.get(pr.id); const sc = this.scene;
    dir = dir || 1;
    sc.fx?.shake(7, 16);
    playSfx(sc, REC.woodBreak, { x: pr, volume: 1, pitch: -450, minGapMs: 0 });
    playSfx(sc, 'kick', { x: pr, volume: 0.9, pitch: -1100, minGapMs: 0 });
    this.splinters(pr, pr.x - dir * pr.w * 0.25, 70, 190);
    this.dust(pr.x, pr.z, pr.y ?? 0, pr.w * 1.6, 0.9);
    if (!S) { this.planks(pr, dir, 10, 40, pr.h); this.stones(pr, dir, 10); return false; }
    S.gone = { at: this.view.stage.propTick, dir };
    S.v.img.setTexture(`prop-${pr.kind}-hurt`);
    this.planks(pr, dir, 6, 30, 120);
    if (pr.kind === 'archers') {
      playSfx(sc, 'woodCreak', { x: pr, volume: 1, pitch: -300, minGapMs: 0 });
      // it turns about the toe on the side it goes over, in front of what it falls on
      const toe = TOWER.toes[dir > 0 ? 1 : 0]; const p = this.at(S, [toe, TOWER.foot[1]]);
      S.v.img.setOrigin(toe / S.W, TOWER.foot[1] / S.H).setPosition(p.x, p.y).setDepth(pr.z + 30);
      S.fire.setDepth(pr.z + 30.02);
      for (const m of S.men) m.img.setDepth(pr.z + 29.9 + m.i * 0.001);
    } else {
      // the arm snaps out of its skein and goes end over end; the stone drops, rolling
      for (const o of [S.arm, S.stone, S.flame]) o.setVisible(false);
      this.piece(pr, 'prop-catapult-arm', S.s, { vx: dir * 190, vh: 520, h: 120, spin: dir * 9, long: 'h' });
      if (this.stoneKey()) this.piece(pr, this.stoneKey(), 0.44, { vx: dir * 130, vh: 160, h: 90, spin: dir * 8 });
      playSfx(sc, 'woodCreak', { x: pr, volume: 0.8, pitch: 300, minGapMs: 0 });
    }
    return true;
  }

  // a tower on its way over
  falling(S) {
    const { at, dir } = S.gone; const { pr } = S;
    const u = clamp((this.view.stage.propTick - at) / SIEGE.fall.ticks);
    S.v.img.setAngle(dir * 84 * u ** 2.3);
    if (u > 0.45) for (const m of S.men) if (m.up) this.toss(S, m, dir, 1.5 + (dir > 0 ? m.i : 2 - m.i) * 0.25, 60); // (flung out ahead of it)
    this.settle(S);
    if (u < 1) return;
    S.done = true;
    const sc = this.scene; const y = pr.y ?? 0; const W = TOWER.wreck;
    S.fire.destroy();
    sc.fx?.shake(15, 30); sc.rumble?.(0.9, 0.6, 320);
    playSfx(sc, 'woodLogs', { x: pr, volume: 0.9, pitch: -200, minGapMs: 0 });
    playSfx(sc, REC.crusherSlam, { x: pr, volume: 0.9, pitch: -500, minGapMs: 0 });
    playSfx(sc, REC.woodBreak, { x: pr, volume: 1, pitch: -600, minGapMs: 0 });
    for (let i = 0; i < 4; i++) {
      const x = pr.x + dir * (20 + i * 85);
      this.dust(x, pr.z + 8, y, 190, 1); this.splinters(pr, x, 30, 150);
      this.planks({ ...pr, x, w: 70 }, dir, 3, 10, 50);
    }
    this.lay(S, 'prop-archers-broken', W, dir);
    const fx = pr.x + dir * 255; // (the fire basket bursting at the far end)
    this.fireball(fx - dir * 170, pr.z + 2, y, 90);
  }

  // a catapult whose pitch is about to go up, and then does
  burning(S) {
    const { at, dir } = S.gone; const { pr } = S; const n = this.view.stage.propTick - at;
    if (n < SIEGE.pitch.ticks) {
      S.v.img.setAngle(Math.sin(n * 1.9) * 1.6 + dir * n * 0.2);
      if (!(n % 4) && n !== S.puffed) { S.puffed = n; this.scene.gore.fx('fx-fireburst', pr.x + rand(-70, 70), pr.z - (pr.y ?? 0) - rand(30, 90), pr.z + 1, { size: 70, add: true, dur: 200, grow: 1.5 }); }
      return;
    }
    S.done = true;
    const sc = this.scene; const y = pr.y ?? 0;
    playSfx(sc, 'rogueMineBlast', { x: pr, volume: 1, pitch: -250, minGapMs: 0 });
    playSfx(sc, 'fireWhoosh', { x: pr, volume: 0.8, pitch: -500, minGapMs: 0 });
    sc.fx?.shake(16, 32); sc.rumble?.(1, 0.7, 380);
    this.blast(pr.x, pr.z + 6, y, 330);
    this.fireball(pr.x - 55, pr.z + 5, y + 30, 190); this.fireball(pr.x + 60, pr.z + 5, y + 20, 160);
    for (const k of [-1, 1]) this.piece(pr, 'prop-catapult-wheel', S.s, { x: pr.x + k * 70, vx: k * rand(190, 280), vh: rand(330, 460), h: 40, spin: k * 10 });
    this.piece(pr, 'prop-catapult-barrel', S.s, { x: pr.x + 20, vx: dir * 120, vh: 480, h: 60, spin: -8 });
    this.piece(pr, 'prop-catapult-armbroken', S.s * 1.1, { x: pr.x - 20, vx: -dir * 170, vh: 420, h: 90, spin: 11, long: 'h' });
    this.planks(pr, dir, 8, 30, 120);
    this.dust(pr.x, pr.z, y, 300, 1);
    for (const o of [S.arm, S.stone, S.flame]) o.destroy();
    this.lay(S, 'prop-catapult-broken', ENGINE.wreck, dir);
  }

  // the wreck's painting laid where the piece came down (painted going over to the right)
  lay(S, key, W, dir) {
    const { pr, v } = S;
    const w = this.scene.textures.get(key).getSourceImage().width * W.scale;
    v.img.setTexture(key).setAngle(0).setOrigin(W.back / w, 1).setFlipX(false).setDepth(pr.z - 0.2).clearTint();
    if (dir < 0) v.img.setFlipX(true).setOrigin(1 - W.back / w, 1);
    v.img.setPosition(pr.x, S.home.y + W.sink).setScale(W.scale * 1.06, W.scale * 0.7);
    this.scene.tweens.add({ targets: v.img, scaleX: W.scale, scaleY: W.scale, duration: 200, ease: 'Back.easeOut' });
    v.ground?.slice(0, 2).forEach((g) => g.setAlpha(g.alpha * 0.5));
  }

  // ------------------------------------------------------------ fire, dust and pieces

  // The painted blast (FX.siegeblast: flash, earth and flame thrown up, smoke), `tall` px high.
  blast(x, z, y, tall = 220) {
    const B = FX.siegeblast; const sc = this.scene;
    if (B) {
      const img = sc.add.image(x, z - y + 6, B.key, 'f0').setOrigin(0.5, 1).setScale(tall / B.fh).setDepth(z + 2).setFlipX(Math.random() < 0.5);
      this.blasts.push({ img, t: 0, f: 0 });
    }
    sc.spellLight?.flash(x, z, y + 20, { r: tall * 1.7, k: 1, color: FIRE_LIGHT, ms: 380, channel: 'siege', gap: 120 });
  }

  fireball(x, z, y, size) {
    const g = this.scene.gore;
    g.fx('fx-fireburst', x, z - y - size * 0.25, z + 3, { size, add: true, dur: 300, grow: 1.5 });
    g.fx('fx-smoke', x, z - y - size * 0.4, z + 2.5, { size: size * 1.1, dur: 1500, grow: 1.9, alpha: 0.7, drift: 70, tint: 0x3a3430 });
  }

  splinters(pr, x, h, size) { this.scene.gore.fxAnim('splinter', x, pr.z - (pr.y ?? 0) - h, pr.z + 31, { size, ms: 40, tint: 0xb08a68, flip: Math.random() < 0.5 }); }

  dust(x, z, y, size, alpha = 0.85) {
    if (this.scene.gore.fxAnim('dust', x, z - y - size * 0.14, z + 1, { size, ms: 75, flip: Math.random() < 0.5, alpha, tint: 0xcfc4b4 })) return;
    this.scene.gore.fx('fx-dust', x, z - y - size * 0.14, z + 1, { size, dur: 800, grow: 1.5, alpha });
  }

  // painted broken timber thrown out of it, from between h0 and h1 up
  planks(pr, dir, n, h0, h1) {
    const keys = ['chk-plank', 'chk-post', 'chk-plank', 'deb-splinter-1', 'deb-splinter-2'].filter((k) => this.tex(k));
    for (let i = 0; keys.length && i < n; i++) {
      this.piece(pr, keys[Math.floor(Math.random() * keys.length)], rand(0.24, 0.4), { tint: TIMBER, x: pr.x + rand(-pr.w / 2, pr.w / 2), h: rand(h0, h1), vx: dir * rand(20, 190) + rand(-90, 90), vh: rand(120, 340), spin: rand(-12, 12), lie: 3500 });
    }
  }

  piece(pr, key, scale, o) {
    if (this.tex(key)) this.view.shatter.addPiece({ key, scale, x: pr.x, z: pr.z + rand(0, 16), floor: pr.y ?? 0, vz: rand(-20, 45), long: null, lie: 9000, ...o, h: (o.h ?? 0) + (pr.y ?? 0) });
  }

  // painted chips of stone
  stones(at, dir, n, h = 30) {
    const B = FX.rockbits;
    for (let i = 0; B && i < n; i++) {
      const a = Math.random() * Math.PI * 2; const s = rand(70, 260);
      this.scene.gore.spawn({ x: at.x + rand(-20, 20), z: at.z + rand(-6, 6), h: (at.y ?? 0) + h, vx: Math.cos(a) * s + dir * 60, vz: Math.sin(a) * s * 0.25, vh: rand(140, 400), tint: 0xffffff, texture: B.key, frame: `f${Math.floor(Math.random() * B.count)}`, scale: rand(0.3, 0.75), decal: false, life: rand(55, 95), spin: rand(-0.3, 0.3) });
    }
  }

  // Every drawn frame.
  update(delta = 1000 / 60) {
    const tick = this.view.stage.propTick;
    for (const S of this.pieces.values()) {
      if (S.done) continue;
      if (S.gone) { if (S.pr.kind === 'archers') this.falling(S); else this.burning(S); continue; }
      // the shudder of a blow (or of its own throw), dying away
      const n = clamp(tick - (S.tick ?? tick), 0, 6); S.tick = tick;
      S.jolt = S.jolt > 0.02 ? S.jolt * 0.87 ** n : 0;
      const sway = S.jolt * Math.sin(tick * 0.9) * (S.pr.kind === 'archers' ? 1.5 : 2.2) * S.side;
      S.v.img.setAngle(sway + (S.hurt && S.pr.kind === 'archers' ? 1.2 : 0)).setPosition(S.home.x + S.jolt * S.side * 3, S.home.y);
      if (S.men) this.drill(S);
      if (S.arm) for (let i = 0; i < n; i++) this.turnArm(S);
      this.settle(S);
    }
    const dt = Math.min(0.05, delta / 1000);
    this.tumbling = this.tumbling.filter((d) => this.tumble(d, dt));
    this.blasts = this.blasts.filter((b) => {
      b.t += delta;
      while (b.f < BLAST_MS.length && b.t > BLAST_MS[b.f]) { b.t -= BLAST_MS[b.f]; b.f++; }
      if (b.f >= BLAST_MS.length || !b.img.active) { b.img.destroy(); return false; }
      b.img.setFrame(`f${b.f}`);
      return true;
    });
  }
}
