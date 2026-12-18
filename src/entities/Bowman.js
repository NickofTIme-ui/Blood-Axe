// Bowman.js — how the Ashen Bowman fights (data/bowmanEnemy.js `bowman`).
// His brain's script (entities/Enemy.js `f.script`): he keeps his distance, steps onto his
// man's line and draws (special1): one arrow flat down the lane.
// Or, when his man won't hold still or isn't on his line, he draws up at the sky (heavy) and
// three arrows come down on where his man is going (the event 'bowmanLoft': stage/Stage.js
// loftArrows marks the spot and lands them). Up close he kicks (the normal fight, light1)
// and backs off again to shoot.

import { BOWMAN, BOWMAN_ARROW } from '../data/bowmanEnemy.js';

const BUSY = ['special1', 'heavy', 'light1', 'hitstun', 'knockdown', 'stagger', 'guardBreak', 'getup', 'block'];

export function bowmanScript(brain, target) {
  const f = brain.fighter;
  const world = brain.world;
  if (f.maimed?.armF || f.maimed?.armB) return false; // (an arm gone: no bow, he runs)
  // the arrow leaves on the shot's first active frame
  if ((f.state === 'special1' || f.state === 'heavy') && (f.move?.shot || f.move?.loft)) {
    if (f.fsm.frame > f.move.startup && f.shotFor !== f.fsm.enterCount) {
      f.shotFor = f.fsm.enterCount;
      if (f.move.loft) {
        // (aimed where he's going: a running man is led)
        const t = f.loftAt ?? target;
        const lead = Math.sign(t.vx || 0) * BOWMAN.loft.lead;
        world.events.emit('bowmanLoft', { fighter: f, x: t.x + lead, z: t.z });
      } else {
        const y = BOWMAN_ARROW.y;
        world.spawnProjectile(f, { ...BOWMAN_ARROW, y }, {
          x: f.x + f.facing * 44, z: f.z, h: (f.floor ?? 0) + y, vx: f.facing * BOWMAN_ARROW.speed,
        });
        world.events.emit('bowmanLoose', { fighter: f });
      }
    }
    return true;
  }
  if (BUSY.includes(f.state)) return true;
  if (brain.cooldown > 0) brain.cooldown--;

  const dx = target.x - f.x;
  const dz = target.z - f.z;
  const adx = Math.abs(dx);
  const side = Math.sign(dx) || f.facing;
  brain.facingHint = side;
  // too close: he backs away to shoot again (ai/aiProfiles.js ranged.backOff), keeping off
  // the hero's line as he goes; only with nowhere left to back to does he stand and fight
  // (the normal fight: the kick or the stock, ai/EnemyFSM.js selfDefense)
  if (adx < BOWMAN.tooClose * brain.profile.backOff) {
    if (adx < BOWMAN.tooClose * 0.5) return false; // (right on him: no turning his back)
    const B = world.bounds;
    const away = -side;
    const cornered = away < 0 ? f.x < B.minX + 50 : f.x > B.maxX - 50;
    if (!cornered) {
      brain.moveX = away;
      brain.moveZ = Math.abs(dz) < 24 ? (f.z < (B.minZ + B.maxZ) / 2 ? 0.5 : -0.5) : 0;
      brain.terrainSteer(target);
      if (brain.moveX) return true;
    }
    return false;
  }

  const [near, far] = BOWMAN.range;
  if (adx < near) brain.moveX = -side;
  else if (adx > far) brain.moveX = side;
  if (Math.abs(dz) > BOWMAN.alignZ * 0.5) brain.moveZ = Math.sign(dz);
  if (brain.cooldown > 0 || !target.alive || target.invincible) return true;
  const inRange = adx >= near * 0.75 && adx <= far * 1.2;
  if (!inRange) return true;
  const onLine = Math.abs(dz) <= BOWMAN.alignZ * 2;
  // the high shot: when his man is off his line, or now and then to keep him moving
  if (!onLine || brain.roll(62) < BOWMAN.loft.chance) {
    f.loftAt = target;
    brain.registerPress('heavy');
  } else {
    brain.registerPress('special1');
  }
  brain.cooldown = brain.randInt([60, 110], 64);
  brain.moveX = 0; brain.moveZ = 0;
  return true;
}
