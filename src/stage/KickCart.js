// KickCart.js — Hollow Mountain's loose ore cart (Nick, 2026-12-27: "this cart should be on the
// track and you should be able to kick or charging shoulder it to turn it into a weapon
// blowing up baddies it hits").
//
// A terrain block with `kickCart: { rails: [far, near] }` (data/stageMine.js) stands on the
// rails painted across the floor, solid, to hop or walk round as before. A hero's Sparta kick,
// shoulder smash (any move that bowls men over: `bowl`, the Rogue's crescent kick) or the
// Mage's force blast sends it off down the rails the way he's facing, the shoulder harder than
// the kick. It rolls on its own weight, slowing as it goes; every enemy on the rails in its way
// is smashed apart (Stage.hurt 'trample': a boss takes a heavy blow and is thrown, and slows it
// hard). It runs through barrels and crates, and stops dead at the end of its section's rails,
// against a ledge or at the edge of a drop. Once stopped it's a solid cart again, where it
// stands, ready to be kicked again (once nobody is standing inside it).
//
// Fixed-step, no dice: both online players see the same run. Drawn by view/OreCarts.js
// (drawKickCarts: the painted cart with its sparks while it rolls; standing, it's the block's
// own painting, view/TerrainView.js).
import { toWorldBox, overlaps } from '../combat/Boxes.js';

export const KICK_CART = {
  kick: 11,        // px a frame a kick sends it off at
  shoulder: 14,    // ...and a shoulder smash (or a hold-charged blow)
  friction: 0.989, // its speed kept each frame (it rolls ~1000 px off a kick, ~1270 off a shoulder)
  stop: 0.7,       // slower than this and it stands
  reach: 14,       // px past its ends that it catches a man
  lane: 34,        // px either side of its rails' middle that it catches a man
  high: 60,        // a man this far up off the ground (jumping) is clear of it
  damage: 60,      // what a boss takes (anyone else is smashed apart)
  hitSlow: 0.92,   // its speed kept through each man it smashes
  bossSlow: 0.3,   // ...and through a boss
  buffer: 40,      // px short of its section's end that it stops
};

export function setupKickCarts(stage) {
  const blocks = stage.terrain?.blocks.filter((b) => b.kickCart) ?? [];
  stage.kickCarts = blocks.map((b) => {
    const x = (b.x0 + b.x1) / 2;
    const si = Math.max(0, stage.sections.findIndex((s) => x >= s.x0 && x < s.x1));
    const rails = b.kickCart.rails ?? [b.z0, b.z1];
    return {
      b, x, half: (b.x1 - b.x0) / 2, v: 0, dir: 0, rolling: false, settle: false, section: si,
      rails, mid: (rails[0] + rails[1]) / 2, struckBy: null, travelled: 0,
      hz: { cool: new Map(), look: 'kickcart', dir: 1, x, z: rails[1] },
    };
  });
}

export function updateKickCarts(stage) {
  for (const c of stage.kickCarts ?? []) {
    for (const [id, n] of c.hz.cool) { if (n <= 1) c.hz.cool.delete(id); else c.hz.cool.set(id, n - 1); }
    if (c.rolling) roll(stage, c);
    else {
      if (c.settle) settle(stage, c);
      struck(stage, c);
    }
  }
}

// A hero's bowling blow (or the Mage's force blast) landing on the standing cart sends it off.
function struck(stage, c) {
  const { b } = c;
  for (const f of stage.world.fighters) {
    if (f.team !== 'player' || !f.alive) continue;
    const ps = f.propStrike;
    const info = f.activeAttack ?? (ps ? (ps.key ?? (ps.key = { move: { breaksGuard: true } })) : null);
    if (!info || info === c.struckBy) continue;
    const shoves = f.activeAttack ? !!(info.move.bowl || info.move.fx === 'rkick' || info.move.shoulder) : true;
    if (!shoves) continue;
    if (f.h >= b.top - 6) continue; // (up on it: kicking at nothing)
    if (Math.sign(c.x - f.x) !== f.facing) continue; // (it goes the way he drives it)
    const hb = f.activeAttack ? toWorldBox(f, info.hitbox ?? info.move.hitbox) : ps.box;
    if (!hb) continue;
    const box = { left: b.x0, right: b.x1, bottom: 0, top: b.top + 40, z: (b.z0 + b.z1) / 2 };
    const depth = (b.z1 - b.z0) / 2 + 26;
    if (!overlaps(hb, box, f.activeAttack ? depth : Math.max(ps.depth ?? 0, depth))) continue;
    c.struckBy = info;
    const hard = f.activeAttack ? !!(info.move.shoulder || info.move.fx === 'vault') : (ps.smash ?? 1) >= 2;
    launch(stage, c, f.facing, hard ? KICK_CART.shoulder : KICK_CART.kick, f);
    return;
  }
}

function launch(stage, c, dir, speed, by) {
  c.rolling = true; c.settle = false;
  c.dir = dir; c.v = speed; c.travelled = 0;
  c.b.solid = false; // (rolling: drawn by the view, out of everyone's way but its victims')
  c.hz.dir = dir;
  stage.world.events.emit('cartKick', { cart: c, by, dir, speed });
}

function roll(stage, c) {
  const K = KICK_CART;
  const sec = stage.sections[c.section];
  const lo = Math.max(sec.x0, 0) + K.buffer + c.half;
  const hi = sec.x1 - K.buffer - c.half;
  let x = c.x + c.dir * c.v;
  let crash = false;
  // the end of its rails (its section's end), a ledge across them, or a drop
  if (x < lo || x > hi) { x = Math.max(lo, Math.min(hi, x)); crash = true; }
  const front = x + c.dir * c.half;
  const T = stage.terrain;
  if (T) {
    const wall = T.blocks.find((o) => o !== c.b && o.solid && o.top > 20 && front > o.x0 && front < o.x1 && o.z1 > c.rails[0] && o.z0 < c.rails[1]);
    if (wall) { x = (c.dir > 0 ? wall.x0 : wall.x1) - c.dir * (c.half + 1); crash = true; }
    else if (T.inPit(front, c.rails[1] - 1) || T.inPit(front, c.rails[0] + 1)) { x = c.x; crash = true; }
  }
  c.travelled += Math.abs(x - c.x);
  c.x = x; c.hz.x = x;
  // everyone in its way: an enemy is smashed apart; a boss is thrown, and slows it hard
  for (const f of stage.world.fighters) {
    if (f.team !== 'enemy' || !f.alive || f.entering || f.cinematic) continue;
    if (f.h - (f.floor ?? 0) > K.high) continue; // (jumped clear)
    if (Math.abs(f.x - c.x) > c.half + K.reach || Math.abs(f.z - c.mid) > K.lane) continue;
    if (c.hz.cool.has(f.id)) continue;
    const boss = !!f.stats.boss;
    stage.hurt(c.hz, f, K.damage, c.dir, 'trample');
    if (!c.hz.cool.has(f.id)) continue; // (he couldn't be hurt just now: it rolls on by)
    c.v *= boss ? K.bossSlow : K.hitSlow;
  }
  // and the barrels and crates on the rails
  for (const pr of stage.props) {
    if (pr.broken || pr.fly || (pr.y ?? 0) > 20) continue;
    if (!['barrel', 'crate', 'urn', 'sack'].includes(pr.kind)) continue;
    if (Math.abs(pr.x - c.x) <= c.half + (pr.w ?? 30) / 2 && Math.abs(pr.z - c.mid) <= K.lane + 8) stage.breakProp(pr, c.dir, false, 3);
  }
  c.v *= K.friction;
  if (crash || c.v < K.stop) stop(stage, c, crash);
}

function stop(stage, c, crash) {
  c.rolling = false;
  c.b.x0 = c.x - c.half; c.b.x1 = c.x + c.half;
  c.settle = true;
  stage.world.events.emit('cartStop', { cart: c, crash, speed: c.v });
  c.v = 0;
  settle(stage, c);
}

// it stands solid again once nobody is inside where it stopped
function settle(stage, c) {
  const { b } = c;
  const inside = stage.world.fighters.some((f) => f.alive && f.x > b.x0 - 8 && f.x < b.x1 + 8 && f.z >= b.z0 - 8 && f.z <= b.z1 + 8 && f.h < b.top);
  if (inside) return;
  b.solid = true;
  c.settle = false;
}
