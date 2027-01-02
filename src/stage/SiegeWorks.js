// SiegeWorks.js — the Ashen siege pieces as things in the fight (Nick, 2 January 2027:
// "Upgrade catapults, and archer towers in every way!"): the archer towers (prop 'archers')
// and the catapults (prop 'catapult') whose fire is the hazard 'bombard' (stage/Stage.js).
//   a tower's men    three bowmen up top; each third of its hit points gone, one is shaken off
//                    it, and its volleys thin (fewer arrows, a tighter patch of ground)
//   a tower wrecked  it topples the way it was struck, and lands on the Ashen standing there
//   a catapult wrecked  the pitch its stones are dipped in goes up: whoever of theirs stands
//                    near is blown off his feet, and the spill burns on the Ashen a while
// Neither ever hurts a hero: it's his reward for getting to them. All on the world's fixed
// tick, no dice: the same on both machines of an online game.
// Events (view/SiegeAnim.js): siegeManDown { prop, left, dir }, towerFall { prop, dir },
//   towerLand { prop, dir, x }, pitchBlast { prop, x, z, y }

export const SIEGE = {
  men: 3,
  thin: { radius: [0, 0.72, 0.86, 1], arrows: [0, 4, 6, 8] }, // by how many bowmen are left
  // the tower's fall: ticks from the last blow to the ground, how far along the street it
  // reaches from its foot, how deep in front of it, what it does to a boss under it
  fall: { ticks: 40, reach: 270, near: 30, depth: 105, boss: 45 },
  // the pitch: ticks after the wreck, its reach, the spill (ticks it burns)
  pitch: { ticks: 16, x: 165, z: 85, boss: 40, spill: { w: 170, d: 56, left: 210 } },
  stagger: { arrows: 9, stones: 16 }, // ticks between one volley's marks: they walk across the ground
};

// How many bowmen a tower still has.
export const towerMen = (pr) => {
  if (pr.broken) return 0;
  pr.hpMax ??= pr.hp;
  return Math.max(1, Math.min(SIEGE.men, Math.ceil((pr.hp / pr.hpMax) * SIEGE.men)));
};

export class SiegeWorks {
  constructor(stage) {
    this.stage = stage;
    this.due = [];
    for (const pr of stage.props) if (pr.kind === 'archers' || pr.kind === 'catapult') { pr.hpMax ??= pr.hp; pr.men = SIEGE.men; }
    const ev = stage.world.events;
    ev.on('propHit', ({ prop, dir }) => {
      if (prop.kind !== 'archers') return;
      const left = towerMen(prop);
      while (prop.men > left) { prop.men--; ev.emit('siegeManDown', { prop, left: prop.men, dir }); }
    });
    ev.on('propBreak', ({ prop, dir }) => {
      const d = dir || 1;
      if (prop.kind === 'archers') {
        prop.men = 0;
        // (a tower bolted to a keep's wall doesn't topple: it's wrecked where it stands)
        if (prop.fixed) return;
        this.due.push({ at: stage.propTick + SIEGE.fall.ticks, kind: 'tower', prop, dir: d });
        ev.emit('towerFall', { prop, dir: d });
      } else if (prop.kind === 'catapult') this.due.push({ at: stage.propTick + SIEGE.pitch.ticks, kind: 'pitch', prop, dir: d });
    });
  }

  reset() { this.due = []; }

  update() {
    if (!this.due.length) return;
    const now = this.stage.propTick;
    const ready = this.due.filter((d) => d.at <= now);
    if (!ready.length) return;
    this.due = this.due.filter((d) => d.at > now);
    for (const d of ready) (d.kind === 'tower' ? this.towerLands(d) : this.pitchGoes(d));
  }

  foes(y, hits) {
    return this.stage.world.fighters.filter((f) => f.team === 'enemy' && f.alive && Math.abs(f.h - y) < 80 && hits(f));
  }

  towerLands({ prop: pr, dir }) {
    const F = SIEGE.fall; const y = pr.y ?? 0;
    const hz = { cool: new Map(), fx: 'trample' };
    for (const f of this.foes(y, (m) => { const a = (m.x - pr.x) * dir; return a > -F.near && a < F.reach && Math.abs(m.z - pr.z) < F.depth; })) {
      this.stage.hurt(hz, f, F.boss, dir, 'siege'); // ('siege' crushes a common man outright)
    }
    this.stage.world.events.emit('towerLand', { prop: pr, dir, x: pr.x + dir * F.reach * 0.55 });
  }

  pitchGoes({ prop: pr }) {
    const P = SIEGE.pitch; const y = pr.y ?? 0;
    const hz = { cool: new Map() };
    for (const f of this.foes(y, (m) => Math.abs(m.x - pr.x) < P.x && Math.abs(m.z - pr.z) < P.z)) {
      this.stage.hurt(hz, f, f.stats.boss ? P.boss : f.health + f.stats.maxHealth, Math.sign(f.x - pr.x) || 1, 'siegeBlast');
    }
    this.stage.blazes.push({ x: pr.x, z: pr.z + 16, y, ...P.spill, at: this.stage.propTick, foes: true, pitch: true, hz: { cool: new Map() } });
    this.stage.world.events.emit('pitchBlast', { prop: pr, x: pr.x, z: pr.z, y });
  }
}
