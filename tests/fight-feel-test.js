// fight-feel-test.js — How the three heroes move and swing (config/moveFeel.js), on the real
// simulation: a tapped combo lands every swing, weight in the walk, the small step a swing takes
// onto the man in front, the short freeze for the hero on a heavy blow, the slash out of a roll.
//   node tests/fight-feel-test.js

import { World } from '../src/core/World.js';
import { SETTINGS } from '../src/config/settings.js';
import { MOVE_FEEL } from '../src/config/moveFeel.js';
import { Controller } from '../src/core/Controller.js';
import { Fighter } from '../src/entities/Fighter.js';
import { CHARACTERS } from '../src/data/characters.js';
import { ENEMIES } from '../src/data/enemies.js';
import { Terrain } from '../src/stage/Terrain.js';
import { Stage } from '../src/stage/Stage.js';
import { STAGE_PRACTICE } from '../src/data/stagePractice.js';
import { strikeOver } from '../src/combat/MoveRunner.js';
import { MarchCycle } from '../src/view/MarchCycle.js';

const CRIT = SETTINGS.feel.critChance;
SETTINGS.feel.critChance = 0;
const HEROES = ['warrior', 'mage', 'rogue'];

class Pad extends Controller {
  constructor(fn = () => {}) { super(); this.fn = fn; this.t = 0; }
  sample() { this.t++; this.held = {}; this.moveX = 0; this.moveZ = 0; this.fn(this, this.t); }
}
const at = (k, a) => (c, t) => { if (t === k) c.registerPress(a); };

function setup(hero, fn, { gap = 70, dz = 0, hp = 1e5, x = 1000, z = 420, terrain = null } = {}) {
  const w = new World({ seed: 3 });
  if (terrain) w.terrain = new Terrain(w, terrain);
  const p = w.addFighter(new Fighter({ stats: CHARACTERS[hero], team: 'player', x, z, controller: new Pad(fn) }));
  const d = gap == null ? null : w.addFighter(new Fighter({ stats: { ...ENEMIES.grunt, maxHealth: hp }, team: 'enemy', x: x + gap, z: z + dz, controller: new Pad() }));
  if (d) d.facing = -1;
  for (const f of [p, d]) if (f && terrain) { f.floor = w.terrain.groundAt(f.x, f.z); f.h = f.floor; }
  return { w, p, d, run: (n, each) => { for (let i = 0; i < n; i++) { w.tick(); each?.(w.frame); } } };
}

let failed = 0;
function test(name, fn) { try { const r = fn(); console.log(`  ok   ${name}${r ? ` (${r})` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }
function assert(c, m) { if (!c) throw new Error(m); }

// ---------------------------------------------------------------- 1. tapping

// Every swing thrown in a tapped combo at a man who's always there, and how many landed.
function tap(hero, every, ticks = 600) {
  const t = setup(hero, (c, k) => { if (k % every === 1) c.registerPress('attack'); });
  const swings = [];
  t.run(ticks, () => {
    if (/^light/.test(t.p.state) && t.p.attackInfo !== swings.at(-1)?.info) {
      swings.push({ state: t.p.state, info: t.p.attackInfo });
      // (back on his feet in front of the blade for each new swing)
      t.d.fsm.change('idle'); t.d.hitstop = 0; t.d.h = 0; t.d.vh = 0; t.d.vx = 0; t.d.x = t.p.x + t.p.facing * 60; t.d.z = t.p.z;
    }
  });
  swings.pop(); // (still in the air when the clock ran out)
  return { all: swings.length, hit: swings.filter((s) => s.info.hitList.size).length, damage: Math.round(1e5 - t.d.health), states: new Set(swings.map((s) => s.state)) };
}

test('tapping: every swing of every hero has its chance to land, at any speed', () => {
  const out = [];
  for (const hero of HEROES) for (const every of [5, 6, 7, 8, 9, 11]) {
    const r = tap(hero, every);
    assert(r.all > 8 && r.hit === r.all, `${hero} at ${(60 / every).toFixed(1)}/s: ${r.hit}/${r.all}`);
    assert(r.states.has(hero === 'rogue' ? 'light4' : 'light3'), `${hero}: the combo goes all the way`);
    if (every === 8) out.push(`${hero} ${r.hit}/${r.all}, ${r.damage} damage in 10 s`);
  }
  return out.join('; ');
});

test('tapping: no chained move in the data starts inside the swing it comes out of', () => {
  for (const hero of HEROES) for (const [k, m] of Object.entries(CHARACTERS[hero].moves)) for (const ch of m.chains ?? []) {
    assert(ch.from >= strikeOver(m), `${hero} ${k} -> ${ch.next}: from ${ch.from}, wants ${strikeOver(m)}`);
  }
});

test('tapping: a press anywhere in a swing flows on the first tick it may; X, X, Y tapped fast is still the launcher', () => {
  for (const hero of HEROES) {
    const m = CHARACTERS[hero].moves.light1;
    for (let k = 1; k <= strikeOver(m); k++) {
      let from = null;
      const t = setup(hero, (c, n) => { if (n === 1 || n === 1 + k) c.registerPress('attack'); }, { gap: null });
      t.run(40, (f) => { if (!from && t.p.state === 'light2') from = f; });
      assert(from === 1 + strikeOver(m), `${hero}: pressed ${k} ticks in, next at ${from}`);
    }
  }
  const t = setup('warrior', (c, n) => { if (n === 1 || n === 8) c.registerPress('attack'); if (n === 15) c.registerPress('heavy'); });
  let up = false;
  t.run(70, () => { if (t.p.state === 'launcher') up = true; });
  assert(up, 'X, X, Y at 8 a second throws him up');
});

// ---------------------------------------------------------------- 2. weight

function walk(hero, sprint) {
  const t = setup(hero, (c, k) => {
    if (k < 60 || k >= 100) c.moveX = k >= 140 ? -1 : 1;
    if (sprint && (k === 12 || k === 112)) c.registerPress('sprint');
  }, { gap: null });
  const v = []; const x = [];
  t.run(200, (f) => { v[f] = t.p.vx; x[f] = t.p.x; });
  const top = v[59];
  let stop = 60; while (v[stop] > 0) stop++;
  let turn = 140; while (v[turn] > 0) turn++;
  let back = 140; while (v[back] > -top + 1e-6) back++;
  const first = v.findIndex((q) => q > 0);
  const walkTop = Math.max(...v.slice(1, 12));
  return { top, up: v.findIndex((q) => q >= walkTop - 1e-6) - first + 1, stop: stop - 60 + 1, slide: x[99] - x[59], turn: turn - 140 + 1, back: back - 140 + 1, first: v[first] / walkTop };
}

test('weight: a push-off, a short slide, a planted turn; Rurik heavy, Vexa almost none, Oryn drifts', () => {
  const r = Object.fromEntries(HEROES.map((h) => [h, walk(h, false)]));
  const s = Object.fromEntries(HEROES.map((h) => [h, walk(h, true)]));
  assert(r.warrior.up >= 5 && r.warrior.up <= 7, `Rurik full speed in ${r.warrior.up}`);
  assert(r.rogue.up <= 2 && r.rogue.stop <= 2, `Vexa ${r.rogue.up}, stops in ${r.rogue.stop}`);
  assert(r.mage.slide > r.warrior.slide && r.mage.slide > r.rogue.slide, 'Oryn drifts furthest');
  for (const h of HEROES) {
    assert(r[h].first > 0.2, `${h} moves on the first tick`);
    assert(r[h].slide > 0 && r[h].slide < 16 && s[h].slide < 28, `${h} slides ${r[h].slide} / ${s[h].slide}`);
    assert(r[h].back <= 12, `${h} turned and at full speed in ${r[h].back}`);
  }
  assert(Math.abs(r.warrior.top - 132) < 1e-6 && Math.abs(r.mage.top - 172) < 1e-6 && Math.abs(r.rogue.top - 235) < 1e-6, 'top speeds as they were');
  return HEROES.map((h) => `${h}: full in ${r[h].up}, slides ${r[h].slide.toFixed(1)} px (sprint ${s[h].slide.toFixed(1)}), turned in ${r[h].back}`).join('; ');
});

test('weight: rolls, blocks, attacks and jumps answer on the same tick, from a stand, a push-off, a full run, a slide or a turn', () => {
  for (const hero of HEROES) for (const b of ['attack', 'dodge', 'block', 'jump']) for (const k of [2, 4, 30, 41, 42, 61, 62]) {
    const t = setup(hero, (c, n) => { c.moveX = n < 40 ? 1 : n < 60 ? 0 : -1; if (b === 'jump' || b === 'block') c.held[b] = n >= k; if (n === k) c.registerPress(b); }, { gap: null });
    t.run(k);
    const want = { attack: ['light1', 'jab'], dodge: ['dodge', 'blink'], block: ['parry'], jump: ['jump'] }[b];
    assert(want.includes(t.p.state), `${hero} ${b} at ${k}: ${t.p.state}`);
    if (b === 'jump' && k === 30) assert(Math.abs(t.p.vx - t.p.stats.walkSpeed) < 1e-6, `${hero}: a running jump keeps its full speed`);
    if (b === 'jump' && k === 4) assert(Math.abs(t.p.vx - t.p.stats.walkSpeed) < 1e-6, `${hero}: ...even off the push-off`);
  }
});

test('weight: a landing with the stick held runs on at full speed, no second push-off', () => {
  for (const hero of HEROES) {
    let landed = 0; let v = null;
    const t = setup(hero, (c, n) => { c.moveX = 1; if (n === 20) c.registerPress('jump'); c.held.jump = n >= 20; }, { gap: null });
    t.run(160, (f) => { if (f > 24 && !landed && t.p.grounded) landed = f; if (landed && f === landed + 3) v = t.p.vx; });
    assert(v >= t.p.stats.walkSpeed * (t.p.stats.walkPace ?? 1) - 1e-6, `${hero}: ${v}`);
  }
});

test('weight: letting go (or turning back) at the very edge never slides him off a ledge, into a pit, or into a trap', () => {
  const LEDGE = [{ kind: 'block', x0: 100, x1: 1100, z0: 250, z1: 600, top: 90 }];
  const PIT = [{ kind: 'pit', x0: 1100, x1: 1400, z0: 250, z1: 600 }];
  const DEEP = [{ kind: 'pit', x0: 0, x1: 3000, z0: 470, z1: 600 }];
  for (const hero of HEROES) for (const sprint of [0, 1]) for (const back of [0, -1]) for (const [name, terrain, axis] of [['ledge', LEDGE, 'x'], ['pit', PIT, 'x'], ['pit down the lane', DEEP, 'z']]) {
    for (let let0 = 0; let0 < 12; let0++) { // (let go 0-11 px short of the edge)
      let gone = false;
      const edge = axis === 'x' ? 1105 : 470;
      const t = setup(hero, (c, n) => {
        const near = axis === 'x' ? t.p.x : t.p.z;
        const v = (axis === 'x' ? t.p.vx : t.p.vz) / 60;
        if (near + v >= edge - let0) gone = true;
        c[axis === 'x' ? 'moveX' : 'moveZ'] = gone ? back : 1;
        if (sprint && n === 10) c.registerPress('sprint');
      }, { gap: null, x: 900, terrain });
      const h0 = t.p.h;
      t.run(115, () => assert(t.p.grounded && t.p.h === h0, `${hero} went off the ${name}, let go ${let0} px short (h ${t.p.h})`));
      assert(gone, `${hero} got to the ${name}`);
    }
  }
  // a trap: a fire grate between its bursts
  for (const hero of HEROES) {
    const w = new World({ seed: 2 });
    const st = new Stage(w, STAGE_PRACTICE);
    let gone = false;
    const p = w.addFighter(new Fighter({ stats: CHARACTERS[hero], team: 'player', x: 500, z: 420, controller: new Pad((c, n) => { if (p.x + p.vx / 60 >= 699) gone = true; c.moveX = gone ? 0 : 1; if (n === 10) c.registerPress('sprint'); }) }));
    st.hazards.push({ id: 900, type: 'fire', x: 760, z: 420, w: 120, d: 80, section: 0, last: 0, t: 0, cool: new Map() });
    st.index = 0;
    for (let i = 0; i < 90; i++) w.tick();
    assert(gone && p.x < 700 && p.x > 690, `${hero} stopped short of the fire (${p.x.toFixed(1)})`);
    assert(st.dangerAt(720, 420, 0) && !st.dangerAt(690, 420, 0), 'and it is a trap');
  }
});

test('weight: his painted steps follow the ground he covers through the push-off, the slide and the turn', () => {
  const march = new MarchCycle(); march.stride = 125;
  let walked = 0; let turned = 0; let last = null; let was = 0;
  const t = setup('warrior', (c, k) => { c.moveX = k < 40 ? 1 : k < 60 ? 0 : k < 90 ? -1 : 0; }, { gap: null });
  t.run(38); march.update(t.p); last = t.p.x; was = march.phase;
  t.run(6, () => { // (through letting go: still 'walk' until he has come to rest)
    march.update(t.p);
    if (t.p.state !== 'walk') return;
    walked += Math.abs(t.p.x - last); last = t.p.x;
    turned += (march.phase - was + 1) % 1; was = march.phase;
  });
  assert(walked > 5 && Math.abs(turned * 125 - walked) < 0.01, `walked ${walked}, stepped ${turned * 125}`);
});

// ---------------------------------------------------------------- 3. the step onto him

const swingAt = (hero, o, stick = null, button = 'attack') => {
  const t = setup(hero, (c, n) => { if (stick && n >= 2) { c.moveX = stick[0]; c.moveZ = stick[1]; } if (n === 2) c.registerPress(button); }, o);
  let most = 0;
  const from = { x: t.p.x, z: t.p.z };
  t.run(45, () => { most = Math.max(most, Math.abs(t.p.z - from.z)); });
  return { ...t, hit: t.d ? t.d.health < 1e5 : false, dx: t.p.x - from.x, dz: t.p.z - from.z, most };
};

test('reach: a swing finds the man in front up or down the lane and just out of reach', () => {
  const out = [];
  for (const hero of HEROES) {
    let n = 0; let hit = 0;
    for (let gap = 40; gap <= 100; gap += 10) for (let dz = -44; dz <= 44; dz += 4) { n++; if (swingAt(hero, { gap, dz }).hit) hit++; }
    assert(hit === n, `${hero}: ${hit}/${n}`);
    const m = CHARACTERS[hero].moves.light1.hitbox;
    const far = m.x + m.w + 45;
    assert(swingAt(hero, { gap: far }).hit, `${hero}: a man ${far} px off`);
    out.push(`${hero} ${hit}/${n}`);
  }
  assert(swingAt('warrior', { gap: 80, dz: 40 }, null, 'heavy').hit && swingAt('warrior', { gap: 70, dz: 40 }, null, 'kick').hit, "Rurik's heavy and kick too");
  return out.join(', ');
});

test('reach: a small step only: capped, never with nobody near, never against the stick, never turning him round', () => {
  for (const hero of HEROES) {
    const alone = swingAt(hero, { gap: null });
    const far = swingAt(hero, { gap: 230 });
    const wide = swingAt(hero, { gap: 70, dz: 60 });
    for (const [n, r] of [['alone', alone], ['too far', far], ['too wide', wide]]) assert(Math.abs(r.dx - alone.dx) < 1e-6 && r.dz === 0, `${hero} ${n}: moved ${r.dx}, ${r.dz}`);
    for (const dz of [-44, -30, 30, 44]) { const r = swingAt(hero, { gap: 80, dz }); assert(r.most <= MOVE_FEEL.assist.depth + 1e-6 && Math.sign(r.dz) === Math.sign(dz), `${hero} ${r.dz}`); }
    const m = CHARACTERS[hero].moves.light1.hitbox;
    const fwd = swingAt(hero, { gap: m.x + m.w + 45 });
    assert(fwd.dx - alone.dx <= MOVE_FEEL.assist.forward + 1e-6 && fwd.dx > alone.dx, `${hero} forward ${fwd.dx - alone.dx}`);
    const held = swingAt(hero, { gap: 70, dz: 36 }, [0, -1]);
    assert(held.dz <= 0 && !held.hit, `${hero}: stick held up the lane, man below: ${held.dz}`);
    const behind = swingAt(hero, { gap: -70, dz: 30 });
    assert(behind.p.facing === 1 && behind.dz === 0 && !behind.hit, `${hero}: a man behind him is left behind`);
  }
});

test('reach: never through a wall, over an edge or through a barrier', () => {
  const wall = [{ kind: 'block', x0: 800, x1: 1400, z0: 440, z1: 600, top: 90 }];
  const pit = [{ kind: 'pit', x0: 800, x1: 1400, z0: 432, z1: 440 }];
  for (const hero of HEROES) {
    const alone = swingAt(hero, { gap: null }).dx;
    for (const [n, terrain] of [['wall', wall], ['pit', pit]]) {
      const r = swingAt(hero, { gap: 70, dz: 34, terrain });
      assert(r.dz === 0 && Math.abs(r.dx - alone) < 1e-6, `${hero} ${n}: ${r.dx}, ${r.dz}`);
    }
    // a gap in front of him, the man on its far side: wherever it starts past his own lunge
    for (let edge = Math.ceil(alone) + 7; edge < 60; edge++) {
      const r = swingAt(hero, { gap: CHARACTERS[hero].moves.light1.hitbox.w + 45, terrain: [{ kind: 'pit', x0: 1000 + edge, x1: 1066, z0: 250, z1: 600 }] });
      assert(r.p.h === 0 && r.p.grounded, `${hero}: over the edge ${edge} px ahead (${r.dx})`);
    }
    const t = setup(hero, at(3, 'attack'), { gap: 90, dz: 30 });
    t.run(1);
    t.w.barriers.list.push({ id: 1, kind: 'earth', x: t.p.x + 40, half: 4, standoff: 0, team: 'enemy', owner: t.d, life: 600, maxHp: 0, hp: 0, state: 'up', t: 0, collapse: 30, sides: new Map([[t.p.id, -1], [t.d.id, 1]]), cool: new Map(), hitBy: new WeakSet(), cfg: {} });
    t.run(30);
    assert(t.p.z === 420, `${hero}: a barrier between them (${t.p.z})`);
  }
});

// ---------------------------------------------------------------- 5. the freeze

test('freeze: a heavy blow that does not kill holds the man, lets Rurik go after a third; he stands planted till the man drops', () => {
  const out = [];
  for (const [b, whole] of [['heavy', 18], ['kick', 14]]) {
    let a = 0; let d = 0; let hitAt = 0; let x = 0; let drift = 0;
    const t = setup('warrior', at(2, b));
    t.run(70, (f) => {
      if (t.d.hitstop && !hitAt) { hitAt = f; a = t.p.hitstop; d = t.d.hitstop; x = t.p.x; }
      if (hitAt && f <= hitAt + whole) drift = Math.max(drift, Math.abs(t.p.x - x));
    });
    assert(d === whole, `${b}: the man hangs ${d}`);
    assert(a === Math.round(whole / 3), `${b}: Rurik is held ${a}`);
    assert(drift < 0.01, `${b}: he walks ${drift} px into the hanging man`);
    out.push(`${b} ${a}/${d}`);
  }
  const light = setup('warrior', at(2, 'attack'));
  let both = null;
  light.run(20, () => { if (light.d.hitstop && !both) both = [light.p.hitstop, light.d.hitstop]; });
  assert(both[0] === 7 && both[1] === 7, `a light holds both alike (${both})`);
  const kill = setup('warrior', at(2, 'heavy'), { hp: 5 });
  let most = 0;
  kill.run(70, () => { most = Math.max(most, kill.p.hitstop); });
  assert(!kill.d.alive && most <= SETTINGS.feel.bladeKillSwingHitstop, `a blade kill has no pause (${most})`);
  // an enemy's heavy on a hero is as it was: no early start for him
  const e = setup('warrior', () => {}, { gap: 60 });
  e.d.controller.fn = at(2, 'heavy');
  let held = null;
  e.run(120, () => { if (e.p.hitstop && !held) held = [e.d.hitstop, e.p.hitstop]; });
  assert(held && held[0] === held[1], `an enemy's own blow holds both (${held})`);
  return `hero/man: ${out.join(', ')}`;
});

// ---------------------------------------------------------------- 6. out of a roll

const rollThen = (hero, k) => {
  const t = setup(hero, (c, n) => { if (n === 2) c.registerPress('dodge'); if (n === 2 + k) c.registerPress('attack'); }, { gap: 400 });
  const r = { at: null, hit: null, safe: 0, t };
  t.run(80, (f) => {
    if (!['dodge', 'blink'].includes(t.p.state) && r.at == null && t.p.state !== 'idle') { r.at = f - 2; r.state = t.p.state; r.move = t.p.move; }
    if (r.at != null && f - 2 > r.at && t.p.state === r.state && t.p.invincible) r.safe++;
    if (t.d.state === 'idle') { t.d.x = t.p.x + t.p.facing * 60; }
    if (r.hit == null && t.d.health < 1e5) r.hit = f - 2;
  });
  return r;
};

test('roll: attack pressed at any time in it comes out early as the rising slash, lands, and can be hit through', () => {
  const out = [];
  for (const [hero, R] of Object.entries(MOVE_FEEL.rollOut)) {
    const s = CHARACTERS[hero];
    const whole = s.dodge.duration + s.dodge.recovery;
    assert(R.from > s.dodge.iframes && R.from < whole, `${hero}: after the safe ticks, before the end`);
    for (let k = 0; k < whole; k++) {
      const r = rollThen(hero, k);
      assert(r.at === Math.max(R.from, k) && r.state === R.state && r.move === s.moves.rollSlash, `${hero} pressed at ${k}: ${r.state} at ${r.at}`);
      assert(r.hit != null && r.hit <= r.at + strikeOver(r.move), `${hero} pressed at ${k}: lands at ${r.hit}`);
      assert(r.safe === 0, `${hero}: untouchable for ${r.safe} ticks of the slash`);
    }
    out.push(`${hero} from tick ${R.from} of ${whole}, lands ${rollThen(hero, 5).hit}`);
  }
  const b = CHARACTERS.mage.kit.blink.actFrom;
  for (let k = 0; k <= b; k++) assert(rollThen('mage', k).at === b, `Oryn: pressed ${k} into the blink`);
  // no press, no slash: the roll is as long as ever; a press from before the roll is not one
  const t = setup('warrior', (c, n) => { if (n === 1) c.registerPress('attack'); if (n === 4) c.registerPress('attack'); if (n === 6) c.registerPress('dodge'); }, { gap: null });
  const seen = new Set();
  t.run(36, () => seen.add(t.p.state));
  assert(seen.has('dodge') && !seen.has('launcher') && t.p.state === 'idle', [...seen].join());
  return out.join('; ');
});

test('roll: the slash goes on into the combo, lifts nobody, and is not the RISING CLEAVE lesson', () => {
  const t = setup('warrior', (c, n) => { if (n === 2) c.registerPress('dodge'); if (n > 6 && n % 8 === 0) c.registerPress('attack'); }, { gap: 330 });
  const seen = [];
  t.run(100, () => { if (seen.at(-1) !== t.p.state) seen.push(t.p.state); });
  const i = seen.indexOf('launcher');
  assert(i > 0 && seen[i + 1] === 'light2' && seen[i + 2] === 'light3', seen.join());
  const w = new World({ seed: 11 });
  const st = new Stage(w, STAGE_PRACTICE);
  const p = w.addFighter(new Fighter({ stats: CHARACTERS.warrior, team: 'player', x: 400, z: 420, controller: new Pad((c, n) => { if (n === 100) c.registerPress('dodge'); if (n === 105) c.registerPress('attack'); }) }));
  st.start([p]);
  const run = (n) => { for (let k = 0; k < n; k++) { w.tick(); st.update(); } };
  run(2);
  st.tutorial.index = st.tutorial.lessons.findIndex((l) => l.id === 'launcher');
  let slashed = false;
  for (let k = 0; k < 160; k++) { run(1); if (p.state === 'launcher') slashed = true; }
  assert(slashed && !st.tutorial.done, 'the roll slash does not pass the lesson');
});

// ---------------------------------------------------------------- online

test('online: two machines fed the same buttons play the same fight to the last digit', () => {
  SETTINGS.feel.critChance = CRIT;
  const play = () => {
    const w = new World({ seed: 77 });
    const pads = (s) => new Pad((c, n) => {
      const r = (k) => { let h = Math.imul((n >> 2) + 1, 0x9e3779b1) ^ Math.imul(s * 31 + k, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
      c.moveX = Math.round(r(1) * 2 - 1); c.moveZ = Math.round(r(2) * 2 - 1);
      if (n % 4 === 0) for (const [i, a] of ['attack', 'attack', 'heavy', 'kick', 'dodge', 'jump', 'sprint'].entries()) if (r(10 + i) < 0.16) c.registerPress(a);
    });
    const ps = HEROES.map((h, i) => w.addFighter(new Fighter({ stats: CHARACTERS[h], team: 'player', x: 900 + i * 60, z: 380 + i * 30, controller: pads(i) })));
    for (let i = 0; i < 5; i++) w.addFighter(new Fighter({ stats: { ...ENEMIES.grunt, maxHealth: 900 }, team: 'enemy', x: 1000 + i * 40, z: 360 + i * 25, controller: pads(9 + i) }));
    const log = []; const seen = new Set();
    for (let i = 0; i < 1500; i++) { w.tick(); for (const f of w.fighters) { log.push(f.x, f.z, f.h, f.health, f.state); } ps.forEach((p) => { seen.add(p.state); if (p.assist) seen.add('step'); if (p.move?.poseOf === p.state) seen.add('slash'); }); }
    return { log: JSON.stringify(log), seen };
  };
  const a = play(); const b = play();
  assert(a.log === b.log, 'they drifted apart');
  for (const k of ['step', 'slash', 'light2', 'dodge', 'blink']) assert(a.seen.has(k), `the fight never had a ${k}`);
});

console.log(failed ? `\n${failed} fight-feel test(s) FAILED` : '\nAll fight-feel tests passed.');
process.exit(failed ? 1 : 0);
