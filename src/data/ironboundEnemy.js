// ironboundEnemy.js — THE IRONBOUND (`ironbound`): iron-masked axemen who fight beside the
// grunts in every level, more and more of them the nearer the Black Keep (Nick, 2026-12-31).
// The grunt's equal in kind, a little harder and a lot colder: they walk in step, wait dead
// still, never taunt, never speak.
//   light1   the HORIZONTAL CLEAVE: a level one-handed swing, drawn right back first
//   light2   the backhand that can follow it
//   heavy    the OVERHEAD CHOP: raised, held a long beat over his head, then down
// Against the grunt: health 110%, damage 110%, walk 95%, wind-ups a few frames longer, the
// axe a hand's breadth further. How many come is data/ironboundMix.js; how they stand and
// wait is the `ironbound` profile in ai/aiProfiles.js.
//
// Nothing the player can read may say who they are: names, titles and lines stay bare.
//
// Written after enemies.js's WINDUP_EXTRA pass (installed at its foot), from the grunt's
// finished numbers, so a change to the grunt carries over.

export const IRONBOUND = {
  health: 1.1, damage: 1.1, speed: 0.95,
  windup: { light1: 5, light2: 4, heavy: 8 }, // frames on top of the grunt's
  reach: { light1: 9, light2: 9, heavy: 8 },  // px on top of the grunt's hitbox
};

export function installIronbound(E) {
  const g = E.grunt;
  const o = structuredClone(g);
  const K = IRONBOUND;
  Object.assign(o, {
    id: 'ironbound', name: 'Ironbound', title: 'Iron and silence',
    art: 'grunt', strips: 'ironbound',
    look: { color: 0x26262a, accent: 0x8a8d92, skin: 0xa8755a },
    variety: { speed: [0.95, 1.05], size: [1.02, 1.08], toughness: 0.5 },
    maxHealth: Math.round(g.maxHealth * K.health),
    walkSpeed: Math.round(g.walkSpeed * K.speed), depthSpeed: Math.round(g.depthSpeed * K.speed),
    silent: true, // no barks, no taunts (core/IronboundAudio.js has what he does sound like)
  });
  for (const [k, m] of Object.entries(o.moves)) {
    m.startup += K.windup[k] ?? 0;
    m.damage = Math.round(m.damage * K.damage);
    if (m.hitbox) m.hitbox.w += K.reach[k] ?? 0;
    for (const c of m.chains ?? []) { c.from += K.windup[k] ?? 0; c.to += K.windup[k] ?? 0; }
  }
  o.moves.light1.name = 'Horizontal Cleave';
  o.moves.light1.cut = 'slash';
  o.moves.heavy.name = 'Overhead Chop';
  o.ai = { ...o.ai, attackRange: g.ai.attackRange + 7, heavyChance: 0.28, comboChance: 0.35 };
  E.ironbound = o;
}
