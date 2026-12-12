// bowmanEnemy.js — THE ASHEN BOWMAN (`bowman`): the Ashen army's archers on the ground, in
// every level beside the Arbalesters (Nick, 2026-12-12: "add crossbowmen and archers in each
// level to mix things up"). Where the Arbalester is slow and deadly (one piercing bolt down a
// red line, then the windlass), the bowman is quick and nagging:
//   special1  the flat shot: he nocks and draws to the cheek (the draw is the tell), then an
//             arrow flies the lane at chest height. Block it, parry it, roll it, step off.
//   heavy     the high shot: he draws up at the sky and looses over the fight; three arrows
//             drop on where you stood, the painted landing mark showing where (Stage
//             loftArrows: the same arrows as the archer posts' volleys). Keep moving.
//   light1    up close he kicks you off and backs away to shoot again.
// Few hit points: close the gap and he's yours. His brain is entities/Bowman.js.
//
// His moves are written after enemies.js's WINDUP_EXTRA pass (installed at its foot), so
// the wind-ups here are the full ones and meet TELEGRAPH themselves.

// the flat arrow (an enemy projectile: World.spawnProjectile, the same hit rules as a hero's;
// stops in the first man it meets; a parry snaps it)
export const BOWMAN_ARROW = {
  cut: 'pierce', look: 'arrow', speed: 780, lifetime: 90, y: 64, w: 40, h: 10, depth: 16,
  damage: 9, hitstun: 20, hitstop: 5, shake: 2,
  knockback: { x: 160, y: 0 }, guardDamage: 14,
};

// how the bowman fights (entities/Bowman.js)
export const BOWMAN = {
  range: [260, 520],  // where he likes to stand from his man
  tooClose: 130,      // nearer than this he kicks (or backs off)
  drawFrames: 46,     // nock and draw: the flat shot's startup (the tell)
  loftFrames: 52,     // drawing up at the sky: the high shot's startup
  alignZ: 16,         // he looses flat only with his man on his line (or near enough)
  loft: { warn: 72, lead: 70, chance: 0.35 }, // the high shot: frames in the air, how far ahead of a running man it's aimed, how often he picks it
};

const NO_HIT = { x: -9999, y: -9999, w: 1, h: 1 }; // (a move that strikes nothing itself)

export function installBowman(E) {
  const b = structuredClone(E.grunt);
  Object.assign(b, {
    id: 'bowman', name: 'Ashen Bowman', title: 'Keep moving',
    art: 'grunt', body: { w: 42, h: 98 }, maxHealth: 46, maxStamina: 45,
    walkSpeed: 132, depthSpeed: 104, blockReduction: 0.5,
    variety: { speed: [0.94, 1.1], size: [0.96, 1.04], toughness: 0.8 },
    bowman: true,
  });
  b.moves = {
    light1: { // the kick: shoves a man who comes too close back out of his way
      anim: 'bash', cut: 'blunt', startup: 30, active: 3, recovery: 18,
      damage: 6, hitstun: 22, hitstop: 5, shake: 2,
      knockback: { x: 360, y: 0 }, guardDamage: 10, lunge: 26,
      hitbox: { x: 12, y: 30, w: 54, h: 40 },
    },
    special1: { // the flat shot: the draw is the startup; the arrow leaves on its first active frame
      anim: 'thrust', cut: 'pierce', startup: BOWMAN.drawFrames, active: 2, recovery: 18,
      damage: 0, hitstun: 0, hitbox: NO_HIT, shot: true,
    },
    heavy: { // the high shot: drawn up at the sky, loosed over the fight
      anim: 'chop', cut: 'pierce', startup: BOWMAN.loftFrames, active: 2, recovery: 24,
      damage: 0, hitstun: 0, hitbox: NO_HIT, loft: true,
    },
  };
  b.ai = {
    ...b.ai, attackRange: 60, minRange: 30, waitRange: 280, maxCrowd: 9, threatRange: 100,
    attackCooldown: [36, 64], heavyChance: 0, comboChance: 0, blockChance: 0.1,
  };
  E.bowman = b;
}
