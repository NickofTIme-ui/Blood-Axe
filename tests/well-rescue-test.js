// The well in the market square (stage/WellRescue.js): the butcher holds Mira's boy out over
// the well, a raider holds her by the hood. Hit the butcher and he drops the boy on the stones;
// too slow and he throws him down the well, to be hauled up once the square is won. Either way
// the two of them end up together, then run.
import assert from 'node:assert/strict';
import { World } from '../src/core/World.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { CHARACTERS } from '../src/data/characters.js';
import { Stage } from '../src/stage/Stage.js';
import { STAGE_VILLAGE } from '../src/data/stageVillage.js';
import { WELL_RESCUE } from '../src/stage/WellRescue.js';

function setup() {
  const w = new World({ seed: 7 }), p = w.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: 1460, z: 440, controller: new Controller() }));
  const st = new Stage(w, STAGE_VILLAGE); st.start(p, { section: 1 });
  p.invincible = true;
  const tick = () => { w.tick(); st.update(); };
  for (let i = 0; i < 400 && st.story.busy; i++) { st.story.skipScene?.(); tick(); }
  for (let i = 0; i < 5; i++) tick();
  return { w, p, st, tick, R: st.wellRescue };
}
const killAll = (st) => { for (const f of st.livingFoes()) { f.health = 0; f.removeMe = true; } };

{
  const { p, st, tick, R } = setup();
  assert.ok(R, 'The village has the well scene');
  assert.equal(R.phase, 'held');
  assert.ok(R.butcher && R.butcher.stats.id === 'butcher', 'The butcher has the boy');
  assert.ok(R.grip && R.grip !== R.butcher, 'Another man has Mira');
  assert.ok(R.npc.split && R.boy.shown, 'Mother and son are apart');
  assert.ok(Math.abs(R.boy.x - R.butcher.x) > 40 && R.boy.h > WELL_RESCUE.rim, 'The boy is held out over the rim');
  const x0 = R.butcher.x;
  for (let i = 0; i < 100; i++) tick();
  assert.equal(R.phase, 'held');
  assert.ok(Math.abs(R.butcher.x - x0) < 1, 'The butcher keeps his place while he holds the boy, even with the fight on');
  assert.ok(R.clock > 0 && R.bark, 'The clock runs and he taunts');
  // hit him: he drops the boy on the stones
  R.butcher.health -= 10;
  tick();
  assert.equal(R.phase, 'falling');
  assert.ok(R.butcher.controller !== null && !R.butcher.wellHolder, 'The butcher fights');
  for (let i = 0; i < WELL_RESCUE.fall + 2; i++) tick();
  assert.equal(R.boy.h, 0, 'He lands on the stones, not in the well');
  for (let i = 0; i < 400 && R.phase === 'back'; i++) tick();
  assert.ok(R.shoved, 'Mira turned on the man holding her');
  assert.equal(R.phase, 'hug', 'The boy ran back to his mother');
  assert.ok(!R.npc.split, 'Drawn together again');
  // the square won: after the hug they run
  for (let i = 0; i < 4000 && R.phase !== 'done'; i++) { killAll(st); tick(); }
  assert.equal(R.phase, 'done');
  for (let i = 0; i < 30; i++) tick();
  assert.ok(['fleeing', 'safe'].includes(R.npc.state), 'They run for it');
}
{
  const { st, tick, R } = setup();
  for (let i = 0; i < WELL_RESCUE.throw + 30 && R.phase === 'held'; i++) tick();
  assert.equal(R.phase, 'thrown', 'Too slow: he throws the boy down the well');
  for (let i = 0; i < 30; i++) tick();
  assert.ok(!R.boy.shown, 'Gone down the well');
  for (let i = 0; i < 6000 && R.phase === 'thrown'; i++) { killAll(st); tick(); }
  assert.equal(R.phase, 'hauling', 'The square won, he is hauled up');
  for (let i = 0; i < 1200 && R.phase !== 'done'; i++) { killAll(st); tick(); }
  assert.equal(R.phase, 'done', 'Back with his mother, then away');
  assert.ok(st.story.isRescued('mira'));
}
// Mira held hostage: the stalker has her at knifepoint, painted as one; he warns off a hero who
// comes near, wrenches her back each time the boy slips; hit him and she tears loose; once the
// boy's free she elbows him off
{
  const { p, st, tick, R } = setup();
  assert.equal(R.grip?.stats.id, 'stalker', 'The stalker has Mira');
  assert.ok(R.hostage && R.npc.hostage, 'Held hostage, drawn as one picture');
  assert.ok(Math.abs(R.grip.x - (R.npc.x - WELL_RESCUE.hostage.behind)) < 2, 'Right behind her');
  p.x = R.grip.x - 200; p.z = R.grip.z;
  for (let i = 0; i < 4; i++) tick();
  assert.equal(R.hostage.frame, 3, 'A hero near: the knife goes up');
  assert.ok(R.gripBark, 'and he warns him off');
  p.x = 1460; p.z = 440;
  for (let i = 0; i < WELL_RESCUE.slip[0] + 2 && R.slips === 0; i++) tick();
  assert.equal(R.hostage.frame, 4, 'The boy slips: he wrenches her back');
  R.grip.health -= 10; tick();
  assert.ok(R.shoved && !R.hostage && !R.npc.hostage, 'Hit him: she tears loose');
  assert.ok(!R.grip.wellGrip, 'and he is in the fight');
}
{
  const { tick, R } = setup();
  for (let i = 0; i < 5; i++) tick();
  R.butcher.health -= 10; tick(); // (the boy dropped: free)
  let elbow = false;
  for (let i = 0; i < 200 && !R.shoved; i++) { tick(); if (R.hostage?.frame === 5) elbow = true; }
  assert.ok(elbow, 'The boy free: her elbow goes into him');
  assert.ok(R.shoved && !R.grip.wellGrip, 'and he lets go, staggering off');
}
console.log('Well rescue: the boy held over the well, dropped when the butcher is hit, thrown in when too slow and hauled up, reunited, then away.');
