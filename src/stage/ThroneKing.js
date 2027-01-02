// ThroneKing.js — KING VAURATH WAITS ON HIS THRONE (level 6, the Ashen Throne; a boss's
// `throne`). Nick, 2027-01-01: "he should be sitting on his throne when you find him, have an
// epic exchange then he steps down to kill you".
//
//   boss.throne: { x, z, h, toX, toZ, riseAt, talk, speed, stepEvery }
//
// From the moment the room opens he sits IN the Ashen Throne, untouchable. The throne stands
// whole at the back of the floor, and he's painted together with it (Nick, 2027-01-02: "hes
// sitting on a damn staircase"): while `enthroned` is set (0 brooding, 1 pointing, 2 rising)
// view/KeepView.js shows that painting and his own sprite stays hidden; once he's on his feet
// it's the empty throne behind him and his fighting art in front. (x, z: the floor at its foot.)
// When a hero reaches the section's fightAt the boss is "spawned" (Stage.spawnBoss): his name,
// the finale's music, and the held `talk` exchange; the whole field stands still. While he
// speaks he leans in and points (1). On line `riseAt` he rises (2), stands, and steps down off
// the slab to (toX, toZ), each footfall a 'bossStomp'. Once he's down and the last word is said,
// the field is let go and the duel begins.
//
// He stays in the 'bossEntrance' state all along (every system already leaves a boss making
// his entrance alone: no grabs, no targeting, no hits); `entrance.throne` marks this kind.

const RISE = 40;  // frames half risen, pushing himself up off the lions
const STAND = 34; // frames standing before the throne, then down off its slab

export function seatKing(stage, sec) {
  const def = sec.boss;
  const T = def.throne;
  const boss = stage.makeBoss(def, T.x, T.z);
  boss.fsm.change('bossEntrance', { throne: T, step: 'sit', t: 0, stepEvery: T.stepEvery ?? 36 });
  placeSeated(boss, T);
  boss.enthroned = 0;
  boss.throneWait = true; // (not one of the room's foes yet: Stage.livingFoes)
  return boss;
}

function placeSeated(f, T) {
  f.x = T.x; f.z = T.z;
  f.h = f.floor = T.h;
  f.vx = f.vz = f.vh = 0;
  f.facing = -1; // (toward the doors the heroes come through)
}

// the stage's hand on him, every tick (before a held line can stop the stage's update)
export function updateThroneKing(stage) {
  const b = stage.throned;
  if (!b) return;
  // (gone before he could rise, some other way than a blow: he's untouchable on the throne)
  if (!b.alive || b.removeMe) { stage.throned = null; if (stage.bossSpawned) stage.world.release(); return; }
  const E = b.entrance;
  if (b.state !== 'bossEntrance' || !E?.throne) { stage.throned = null; return; }
  const T = E.throne;
  place(b); // (again after the world's own push: he sits inside the plinth's footprint)
  const c = stage.story?.current;
  const talking = c && c.beat.id === T.talk && c.age >= 0;
  E.speaking = !!talking && c.beat.lines[c.index]?.[0] === 'VAURATH';
  // (he rises on the riseAt line; or, with nothing to say (the exchange already heard, a
  // checkpoint back at the throne), a moment after the heroes walk in)
  if (E.step === 'sit' && stage.bossSpawned) {
    E.heard = (E.heard ?? 0) + 1;
    const coming = stage.story?.queue.some((q) => q.id === T.talk);
    if (talking ? c.index >= (T.riseAt ?? 0) : !coming && E.heard > 20) { E.step = 'rise'; E.t = 0; }
  }
  if (E.step === 'wait' && !talking) {
    // down, and nothing left to say: the duel
    stage.throned = null;
    stage.world.release();
    b.enthroned = null;
    b.unbounded = false;
    b.invincible = false;
    b.world.events.emit('bossArrived', { boss: b });
    b.fsm.change('idle');
  }
}

// where he is on his way: on the seat, down the steps, at their foot. (The steps are painted;
// the plinth's block there stands in for the colossus later: he passes through it.)
function place(f) {
  const E = f.entrance;
  const T = E.throne;
  f.vx = f.vz = f.vh = 0;
  if (E.step === 'sit' || E.step === 'rise') { placeSeated(f, T); return; }
  const k = E.step === 'down' ? Math.min(1, E.t / E.len) : 1;
  f.x = T.x + (T.toX - T.x) * k;
  f.z = T.z + (T.toZ - T.z) * k;
  const g = k >= 1 && f.world.terrain ? Math.max(0, f.world.terrain.groundAt(f.x, f.z)) : 0;
  f.h = f.floor = k >= 1 ? g : T.h * (1 - k);
  f.facing = Math.sign(T.toX - T.x) || -1;
}

// his 'bossEntrance' state while he has a throne (entities/fighterStates.js)
export function throneTick(f) {
  const E = f.entrance;
  const T = E.throne;
  f.invincible = true;
  E.t = (E.t ?? 0) + 1;
  if (E.step === 'sit') f.enthroned = E.speaking ? 1 : 0;
  else if (E.step === 'rise') {
    f.enthroned = E.t < RISE ? 2 : null;
    if (E.t === RISE) f.world.events.emit('bossStomp', { boss: f, x: f.x, z: f.z });
    if (E.t >= RISE + STAND) {
      E.step = 'down'; E.t = 0;
      const dz = (T.toZ - T.z) * 1.4; // (depth counts for more: the steps come toward you)
      E.len = Math.max(30, Math.round((Math.hypot(T.toX - T.x, dz) / (T.speed ?? 46)) * 60));
    }
  } else if (E.step === 'down') {
    f.enthroned = null;
    if (E.t % E.stepEvery === 0) f.world.events.emit('bossStomp', { boss: f, x: f.x, z: f.z });
    if (E.t >= E.len) E.step = 'wait';
  } // ('wait': on the floor before them till the last word is said)
  place(f);
}
