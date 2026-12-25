// FlailSim.js — A real ball and chain, swung from a painted foe's fist (data/flails.js).
//
// Nick 2026-12-25 (the Iron Penitent, Brother Cinder): "could his chain be completely
// physics based and not static art?" view/flailCut.js took the painted flail off every one
// of his poses at boot and noted, per pose, where his fist was and where the ball was
// painted. Here the chain hangs from that fist as links under gravity (Verlet), and the ball
// on its end is a weight:
//   - walking, standing, flinching: the ball swings and drags behind his hand on its own,
//     only nudged toward where it was painted, so it lags, sways and settles;
//   - swinging it at a man: pulled hard to the painted ball, so every blow lands where the
//     drawing (and the hitbox) has it, the chain whipping out behind;
//   - floored or dead: let go of entirely: it drops, rolls and comes to rest on the ground.
// A pose whose flail is still painted (view/flailCut.js couldn't lift it off) hides this one.
// Purely a picture: nothing here touches the fight or goes over the network.

import { drawChain } from './chainDraw.js';
import { FLAILS } from '../data/flails.js';

const LINKS = 9;            // points along the chain (the fist is the first)
const G = 1700 / 3600;      // gravity, px / frame² (the same as the gore's)
const ATTACKS = ['light1', 'light2', 'light3', 'heavy', 'special1', 'special2', 'airAttack'];
// how hard the ball is pulled to where it's painted, by what he's doing (0: not at all)
const PULL = { attack: 0.55, walk: 0.035, idle: 0.05, hit: 0.025, down: 0 };

// a point of the painted frame -> the screen, as the sprite is drawn
function onSprite(s, sheet, x, y) {
  const dx = (x - sheet.ax) * s.scaleX; const dy = (y - sheet.ay) * s.scaleY;
  const c = Math.cos(s.rotation); const n = Math.sin(s.rotation);
  return { x: s.x + dx * c - dy * n, y: s.y + dx * n + dy * c };
}

export class FlailSim {
  // id: whose flail (data/flails.js); sheet: his cut sheet (sheet.flail: per strip, per pose)
  static for(scene, id, sheet) {
    const def = FLAILS[id];
    if (!def || !sheet.flail || !scene.textures.exists(`eflail-${id}`)) return null;
    return new FlailSim(scene, id, def, sheet);
  }

  constructor(scene, id, def, sheet) {
    this.scene = scene;
    this.def = def;
    this.sheet = sheet;
    this.key = `eflail-${id}`;
    this.g = scene.add.graphics();
    this.ball = scene.add.image(0, 0, this.key).setOrigin(def.ball.cx / scene.textures.getFrame(this.key).width, def.ball.cy / scene.textures.getFrame(this.key).height).setVisible(false);
    this.rope = null;
    this.spin = 0;
    this.on = true;
  }

  // the pose's notes (frame px), or null where its flail is still painted
  notes(ref) {
    if (!ref) return null;
    const [strip, i] = ref.split(':');
    const list = this.sheet.flail[strip];
    return list ? list[+i] ?? null : undefined; // (undefined: a strip that had no flail cut)
  }

  // One screen refresh. view: the SpriteEnemyView (its sprite is placed already).
  step(view) {
    const f = view.f; const s = view.sprite;
    if (!this.on) return this.hide();
    const n = this.notes(view.lastRef);
    // (a pose with it still painted: hidden, but the chain is kept a moment, so a blow that
    //  cuts him apart in a hit pose still hands it on: release())
    const now = this.scene.time.now;
    // (a pose with no flail at all: he lost the arm that held it, or he's being killed: it drops)
    if (n === undefined && this.rope && (f.maimed?.armF || f.maimed?.armB || f.health <= 0)) return this.release(view);
    if (!n || !s.visible) { this.hide(); if (now - (this.seenAt ?? 0) > 300) this.rope = null; return; }
    this.seenAt = now;
    const k = Math.abs(s.scaleY);
    const R = this.sheet.flail.r * k;                // the ball's radius on screen
    // his fist (a pose with the chain lost into him: where it comes out of him, or the ball)
    if (n.hand) this.lastHand = n.hand;
    const handF = n.hand ?? n.ball;
    const hand = onSprite(s, this.sheet, handF[0], handF[1]);
    const painted = onSprite(s, this.sheet, n.ball[0], n.ball[1]);
    const len = this.def.chain.length * this.sheet.flail.r * k;
    const seg = len / (LINKS - 1);
    const floorY = f.z - (f.floor ?? 0);
    if (!this.rope) {
      // new: laid from his fist to the painted ball, at rest
      this.rope = [];
      for (let i = 0; i < LINKS; i++) {
        const t = i / (LINKS - 1);
        const x = hand.x + (painted.x - hand.x) * t; const y = hand.y + (painted.y - hand.y) * t;
        this.rope.push({ x, y, px: x, py: y });
      }
    }
    const st = f.state;
    const down = st === 'dead' || st === 'knockdown' || st === 'getup' || st === 'executed' || st === 'burning';
    const mode = down ? 'down' : ATTACKS.includes(st) ? 'attack' : st === 'walk' ? 'walk' : st === 'hitstun' || st === 'stagger' ? 'hit' : 'idle';
    const pull = PULL[mode];
    const P = this.rope;
    // (frozen on a hit: held where it is)
    const frozen = (f.hitstop ?? 0) > 0;
    P[0].x = P[0].px = hand.x; P[0].y = P[0].py = hand.y;
    if (!frozen) {
      for (let i = 1; i < P.length; i++) {
        const p = P[i];
        const onFloor = p.y >= floorY - (i === P.length - 1 ? R : 1.5) - 0.5;
        const vx = (p.x - p.px) * (onFloor ? 0.82 : 0.985); const vy = (p.y - p.py) * 0.985;
        p.px = p.x; p.py = p.y;
        p.x += vx; p.y += vy + G * (i === P.length - 1 ? 1.1 : 1);
      }
      // swung (or carried): drawn toward where the painting has it
      const e = P[P.length - 1];
      if (pull > 0) { e.x += (painted.x - e.x) * pull; e.y += (painted.y - e.y) * pull; }
      for (let it = 0; it < 10; it++) {
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1]; const b = P[i];
          const dx = b.x - a.x; const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          if (d <= seg) continue; // (a chain goes slack; it only pulls)
          const diff = (d - seg) / d;
          const wa = i === 1 ? 0 : i === P.length - 1 ? 0.8 : 0.5; // (the fist doesn't give; the ball least)
          a.x += dx * diff * wa; a.y += dy * diff * wa;
          b.x -= dx * diff * (1 - wa); b.y -= dy * diff * (1 - wa);
        }
        for (let i = 1; i < P.length; i++) {
          const fl = floorY - (i === P.length - 1 ? R * 0.9 : 1.5);
          if (P[i].y > fl) { const v = P[i].y - P[i].py; P[i].y = fl; P[i].py = fl + (v > 1.5 ? v * 0.25 : 0); }
        }
      }
      // the ball turns as it rolls and swings
      this.spin += (e.x - e.px) / Math.max(2, R) * 0.9;
      this.spin *= onFloorDamp(e, floorY, R);
    }
    this.draw(view, k);
  }

  draw(view, k) {
    const f = view.f; const s = view.sprite;
    const P = this.rope;
    const C = this.def.chain;
    const r = this.sheet.flail.r * k;
    const e = P[P.length - 1];
    // the chain runs from his fist into the ball's ring (not its middle)
    const ringOff = (this.def.ball.cy - this.def.ball.ring[1]) / this.def.ball.r * r * 0.92;
    const a = Math.atan2(e.y - P[P.length - 2].y, e.x - P[P.length - 2].x); // the pull on it
    const ring = { x: e.x - Math.cos(a) * ringOff, y: e.y - Math.sin(a) * ringOff };
    const pts = P.slice(0, -1).map((p) => ({ x: p.x, y: p.y }));
    pts.push(ring);
    this.g.clear().setVisible(true).setDepth(f.z + 0.004).setAlpha(s.alpha);
    drawChain(this.g, smooth(pts), { link: Math.max(4, C.link * r), thick: Math.max(3, C.thick * r), dark: C.dark, iron: C.iron, light: C.light });
    const bs = (r / this.def.ball.r);
    this.ball.setVisible(true).setPosition(e.x, e.y).setScale(bs * Math.sign(s.scaleX || 1), bs)
      .setRotation(a - Math.PI / 2 + this.spin * 0.15).setDepth(f.z + 0.005).setAlpha(s.alpha);
    if (s.isTinted) this.ball.setTint(s.tintTopLeft); else this.ball.clearTint();
  }

  // He came apart (or was cleared away): the ball and chain go on alone (effects/SpriteCut.js)
  // still: he's simply been cleared away, lying there (it lies on where it is)
  release(view, still = false) {
    if (!this.rope || !this.on || !this.scene.cuts?.dropFlail) return this.hide();
    const k = Math.abs(view.sprite.scaleY);
    const p = this.scene.cuts.dropFlail(this.ball, view.f.z, { rope: this.rope, still, g: { r: this.sheet.flail.r }, link: this.def.chain.link * this.sheet.flail.r * k, thick: this.def.chain.thick * this.sheet.flail.r * k, dark: this.def.chain.dark, iron: this.def.chain.iron, light: this.def.chain.light }, k);
    if (this.ball.isTinted && p?.img) p.img.setTint(this.ball.tintTopLeft); // (lit as he was)
    this.on = false;
    this.hide();
  }

  hide() { this.g.clear().setVisible(false); this.ball.setVisible(false); }

  destroy() { this.g.destroy(); this.ball.destroy(); }
}

function onFloorDamp(e, floorY, R) { return e.y >= floorY - R - 1 ? 0.9 : 0.995; }

// a few more points along the chain, so the links follow a curve, not a bent wire
function smooth(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]; const b = pts[i];
    out.push({ x: (a.x * 2 + b.x) / 3, y: (a.y * 2 + b.y) / 3 }, { x: (a.x + b.x * 2) / 3, y: (a.y + b.y * 2) / 3 }, b);
  }
  return out;
}
