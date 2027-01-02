// Sentence.js — THE SENTENCE. The Oath Keepers' oath is older than the night their village
// burned: every captain who leads the Ashen against their people kneels, hears his crimes and pays.
// So a boss is never simply cut down: beaten, he drops to his knees, the field goes still,
// the hero who beat him walks up, proclaims his crimes and his sentence, and the one who
// passes the sentence swings the blade. Then his men, who watched it, break and run.
// Pure logic on top of the Stage (the views and the arena listen to its events), timed in
// game frames so both online machines play it on the same tick.
//
// Every section boss gets it (the twins: the one left standing), except:
//   boss.sentence: false   (a machine has nothing to answer for)
//   stats.machine          (the same, by type: the Ore Crusher, should one be a boss)
//   the section a `sequence` ends (the king's judgment: stage/Sequence.js)
// Stage data on the boss: sentence: { speaker, last, silent, crimes: [line, ...], by, lines }
//   speaker  how his own line is labelled (default: the first word of his name)
//   last     his last words, said on his knees when the hero asks for them
//   silent   he has none: asked, he says nothing (his `last` is kept, unused)
//   crimes   the hero's charges, one line each (default: GENERIC)
//   by       whose sentence it is (a hero's id): he passes it whoever struck last, if he stands
//   lines    the whole scene, [who, text] ('$HERO': the executioner), in place of the above;
//            with `by`, only when he is the one passing it (anyone else: the crimes)
// The hero's side (data/characters.js `sentence`): { move, fatality, cut, as } — which of
// his moves is the killing blow, how it takes the man apart (default: heavy, decap), and
// the name he passes the sentence in.
//
// STEPS: watch -> fall -> kneel -> walk -> speak -> raise -> swing -> after -> watch
//   watch  the fight; the boss is `spare` (his health stops at 1). At 1 he is beaten:
//          every projectile is dropped and the field holds still (World.holdStill), all
//          but him and his executioner
//   fall   he lands (if a blow threw him)
//   kneel  he sinks to his knees (the 'kneel' state)
//   walk   the executioner walks to his side, at the reach of his killing blow
//   speak  the charges and the sentence: a held story beat (skippable line by line)
//   raise  a silence before the blow
//   swing  the killing move; on its first active frame his head comes off (a 'kill')
//   after  the field stays still a moment longer; then it lets go and his men run
//
// THE MUSIC (assets/audio/sentence.mp3, Nick's "Black Cell"): the scene is timed to it.
// `clock` counts the scene's frames on the music's own timeline (frame 0 = the track's
// first note; the arena plays the track and keeps it on `clock`). Its swell crests at
// SENTENCE.slice, and that is the frame the blade lands: the lines share out the time
// left once the executioner stands at his side, and the swing starts so that its first
// active frame falls on the crest. When the words would need more time than the track
// gives, the track starts a little later (clock < 0: silence while he drops to his
// knees) and the words run quicker. A line
// skipped moves the clock (and so the music) on with it; the lines wait for a press
// (stage/Story.js LINE.wait), so a slow reader holds the music at the words' end.
//
// HOW HE GOES: no two executions alike. The blow rolls how the head comes off (HEADS:
// flung high, rolled to the executioner's feet, popped straight up, tipped off in front
// of his knees, skidded away across the floor) and how what's left of him goes down
// (BODIES: slumped onto his front, kept kneeling a long moment before it pitches over,
// fallen back, knocked flat by the blow, a shudder and a collapse). Rolled with the
// world's dice (the same on both online machines), never the same pair twice running;
// carried on the kill (e.head, e.body) for effects/Gore.js to throw.
//
// Events: sentenceStart { boss, hero }, sentenceKneel { boss, hero },
//         sentenceStrike { boss, hero, fatality, dir, head, body }, sentenceDone { boss, hero, routed }

import { Controller } from '../core/Controller.js';
import { stateFor } from '../entities/fighterStates.js';

export const SENTENCE = {
  fallMax: 90,     // waiting for him to land, at most
  drop: 30,        // frames he takes to sink to his knees (the view eases it)
  walkMax: 150,    // the executioner walks to his place for at most this long, then is put there
  stand: 20,       // a breath before the first word
  raise: 34,       // after the last word: the silence before the swing
  hitstop: 16,     // the killing blow freezes both of them this long
  after: 80,       // the field stays still after the head falls
  hold: 1e9,       // (the field is held until it's let go)
  edge: 160,       // a routed man is gone this far past the edge of the room
  slice: 993,      // the music's crest (16.55 s into the track): the blade lands on it
  arrive: 200,     // about how long he takes to drop and be walked up to (to start the track)
  pace: 0.6,       // the words may run this much faster than the story's reading pace
  late: 120,       // the track starts at most this late (a short silence as he drops), however many the words
  minLine: 60,     // but no line shorter than this
};

// THE RECKONING (Nick 2027-01-01, the king): "have rurik drag the king out in front of the NPC
// all gathered around ... then he tells the crimes and a final powerful execution. Hes made an
// example of". Boss data `sentence.reckon`: { spot: { x, z }, min, room: { x0, x1 } }.
// Beaten, he is not judged where he fell: the people the heroes saved come in and ring the
// floor (stage/Story.js audience), and he is taken out in front of them.
//   Rurik (his painted pair, view/SpriteFighterView.js reckonFrame): walks up behind him,
//   seizes him by the scruff (seize), drags him backwards on his knees to the spot (drag),
//   hurls him down on his knees facing him (fling). Then the words and the overhead blow
//   (his own painted `judge` poses).
//   Anyone else (Vexa or Oryn, alone): the king is marched there at blade point, walking
//   ahead of them (march), and drops to his knees at the spot.
// STEPS with a reckoning: watch -> fall -> kneel -> walk (behind him) -> seize -> drag ->
//   fling -> kneel -> walk (to his side) -> speak -> raise -> swing -> after
//                        kneel -> march -> kneel -> walk (to his side) -> ...
export const RECKON = {
  gap: 96,        // Rurik's feet to the king's: his fist at the king's collar (the neck grip's reach)
  seize: 26,      // frames: bending to grab the scruff
  haul: 22,       // frames: hauling him round
  speed: 0.42,    // the drag's pace (of his walk speed): slow, heavy
  fling: 34,      // frames: hurling him down at the spot
  march: 0.36,    // the king's pace, marched (of his walk speed)
  behind: 118,    // the hero walks this far behind the marched king
  min: 260,       // he's always taken at least this far
  stride: 64,     // world px per drag cycle (the view's step)
  walkMax: 900,   // (the drag and the march give up and put him there after this long)
};

// How the head comes off, and how the body goes down (see HOW HE GOES above).
export const HEADS = ['fly', 'roll', 'pop', 'drop', 'skid'];
export const BODIES = ['slump', 'linger', 'back', 'blown', 'shudder'];

// After the charges the hero asks for his last words. Some answer; some say nothing.
export const ASK = 'Any last words?';
export const SILENCE = '...';
export const NOTHING = 'Nothing. So be it.';

// The charges when a boss has none of his own.
export const GENERIC_CRIMES = [
  'For every home your men put to the torch.',
  'For every life you took on the King\'s word.',
];

// The hero's killing blow when his kit doesn't name one.
const DEFAULT_BLOW = { move: 'heavy', fatality: 'decap', cut: 'chop' };

export class Sentence {
  constructor(stage) {
    this.stage = stage;
    this.world = stage.world;
    this.step = 'watch';
    this.t = 0;
    this.boss = null;
    this.hero = null;
    this.count = 0;
    this.clock = 0;
  }

  get running() { return this.step !== 'watch'; }
  // The words have had their share of the track and the last line is still up: the music
  // waits (scenes/ArenaScene.js syncSentenceMusic).
  get waiting() { return this.step === 'speak' && this.sb != null && this.clock >= this.sb + this.off.at(-1); }

  // Is this the man the sentence waits for? (the section's boss, the last twin standing)
  eligible(b) {
    const st = this.stage;
    const def = st.section?.boss;
    if (!b || !b.alive || !b.stats.boss || b.stats.machine || !def || def.sentence === false) return false;
    if (st.twins) return false; // (both twins up: the first to fall dies fighting)
    if (st.sequence && st.sequence.si === st.index) return false; // (the king: the judgment)
    return b !== this.passed;
  }

  // The hero's killing blow: { move, state, fatality, cut, frames }.
  blow(h) {
    const S = { ...DEFAULT_BLOW, ...(h.stats.sentence ?? {}) };
    const move = h.stats.moves[S.move] ?? h.stats.moves.heavy;
    return { ...S, state: stateFor(h, S.move), frames: move };
  }

  // Who passes the sentence: the hero who beat him, or the nearest one standing.
  pickHero(b) {
    const alive = this.stage.players.filter((p) => p.alive && !p.downed);
    // (`sentence.by`: the one whose sentence it is to pass, when he's standing: the King's is Rurik's)
    const by = this.stage.section?.boss?.sentence?.by;
    const own = by && alive.find((p) => p.stats.id === by);
    if (own) return own;
    if (alive.includes(b.lastAttacker)) return b.lastAttacker;
    return alive.sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0] ?? null;
  }

  go(step) {
    this.step = step;
    this.t = 0;
  }

  // He stands at his side: the words share out the time left before the swing (each in
  // proportion to its length), so the last word ends a breath before the blade falls.
  timeLines() {
    const beat = this.stage.story?.beats.find((x) => x.id === this.beatId);
    if (!beat) return;
    const nat = this.natural;
    const sum = nat.reduce((a, n) => a + n, 0);
    const least = SENTENCE.minLine * nat.length;
    let left = this.speechEnd - this.clock - 1;
    // (walked up too late for even the shortest lines: the music steps back to make room)
    if (left < least) { this.clock -= least - left; left = least; }
    const times = nat.map((n) => Math.max(SENTENCE.minLine, Math.floor(n * left / sum)));
    times[times.length - 1] += left - times.reduce((a, n) => a + n, 0); // (the sentence itself takes what's over)
    beat.times = times;
    this.off = [0];
    for (const t of times) this.off.push(this.off.at(-1) + t);
  }

  // Runs every frame. Returns true while it has the stage (the fight logic stands aside).
  update() {
    this.updateRouted();
    if (this.step === 'watch') {
      const b = this.stage.boss;
      if (!this.eligible(b)) return false;
      b.spare = true;
      if (b.health > 1) return false;
      if (!this.begin(b)) return false;
    }
    this.t++;
    // (the reckoning plays in silence: the music waits until he's on his knees at the spot)
    if (!this.rk || this.rk.done) this.clock++;
    const b = this.boss;
    const h = this.hero;
    if (!h.alive) { this.abandon(); return false; }
    if (this.step === 'fall') {
      if (b.grounded || this.t >= SENTENCE.fallMax) {
        b.fsm.change('kneel');
        this.world.events.emit('sentenceKneel', { boss: b, hero: h });
        this.go('kneel');
      }
    } else if (this.step === 'kneel') {
      const ready = ['idle', 'walk'].includes(h.state) && h.grounded;
      if (this.t >= SENTENCE.drop && (ready || this.t >= SENTENCE.drop + 120)) {
        if (this.rk && !this.rk.done) this.startReckon(b, h);
        else { this.spot = this.place(b, h); this.go('walk'); }
      }
    } else if (['seize', 'drag', 'fling', 'march'].includes(this.step)) {
      this.updateReckon(b, h);
    } else if (this.step === 'walk') {
      const s = this.spot;
      const near = Math.abs(h.x - s.x) <= 4 && Math.abs(h.z - s.z) <= 4;
      if (near || this.t >= SENTENCE.walkMax) {
        if (!near) { h.x = s.x; h.z = s.z; this.stage.placeOnGround(h); }
        h.vx = h.vz = 0;
        if (h.state === 'walk') h.fsm.change('idle');
        h.facing = Math.sign(b.x - h.x) || h.facing;
        if (s.seize) { this.go('seize'); this.steer(); return this.running; }
        b.facing = -h.facing; // (he looks up at the man who will do it)
        this.go('speak');
      }
    } else if (this.step === 'speak') {
      const story = this.stage.story;
      if (this.t === SENTENCE.stand) { this.timeLines(); story?.cue(this.beatId); }
      // (nothing else is said now: a line left up from the fight would wait forever for
      // a press his scripted pad drops; see Story.cutShort)
      story?.cutShort(this.beatId);
      // (his own line: he lifts his head to say it)
      b.defiant = story?.line?.who === this.speaker && story.line.text !== SILENCE;
      // the clock follows the words (a skipped line takes the music on with it)
      const c = story?.current;
      if (this.off && c?.beat.id === this.beatId && c.age >= 0) {
        this.sb ??= this.clock - this.off[c.index] - c.age;
        // (the lines wait for a press, the music doesn't: it plays on through the words'
        // share of the track and holds at its end until the last line is moved on; it
        // never steps back for a line read slowly)
        this.clock = Math.min(Math.max(this.clock, this.sb + this.off[c.index] + c.age), this.sb + this.off.at(-1));
      }
      if (this.t > SENTENCE.stand && (!story || story.done.has(this.beatId))) {
        if (this.sb != null) this.clock = this.sb + this.off.at(-1);
        b.defiant = false;
        this.go('raise');
      }
    } else if (this.step === 'raise') {
      if (this.clock >= this.swingAt && this.t >= 12) {
        h.facing = Math.sign(b.x - h.x) || h.facing;
        h.fsm.change(this.blowOf.state);
        this.go('swing');
      }
    } else if (this.step === 'swing') {
      const m = h.move;
      const struck = h.state === this.blowOf.state && m && h.fsm.frame >= m.startup + 1;
      if (struck || h.state !== this.blowOf.state || this.t > 120) {
        this.strike();
        this.go('after');
      }
    } else if (this.step === 'after') {
      if (this.t >= (this.afterFor??SENTENCE.after)) this.finish();
    }
    if (this.rk && h && this.running) h.reckon = { ...(h.reckon ?? {}), step: this.step, t: this.t, d: this.rk.d ?? h.facing, pair: this.rk.pair };
    this.steer();
    return this.running;
  }

  // He's beaten: the fight stops where it stands.
  begin(b) {
    const h = this.pickHero(b);
    if (!h) { b.spare = false; this.passed = b; return false; } // (nobody left to do it: the fight goes on to the death)
    const W = this.world;
    this.boss = b;
    this.hero = h;
    this.blowOf = this.blow(h);
    this.count++;
    b.sentenced = true;
    b.invincible = true;
    b.entering = false;
    b.unbounded = false;
    b.controller = new Controller(); // (no more thinking: he's beaten)
    b.activeAttack = null;
    b.vx = b.vz = 0;
    for (const p of W.projectiles) p.alive = false;
    W.holdStill(SENTENCE.hold, [b, h]);
    h.scripted = { moveX: 0, moveZ: 0, mute: true };
    h.awe = 0; // (still in awe of his entrance: not any more)
    // the words: built now, played as a held story beat when he stands at his side
    const def = { ...(this.stage.section?.boss?.sentence ?? {}), ...(b.sentence ?? {}) }; // (b.sentence: words changed in the fight, the Houndmaster broken)
    this.speaker = def.speaker ?? speakerOf(b.stats.name);
    this.rk = def.reckon ? { def: def.reckon, done: false, pair: h.stats.id === (def.reckon.pair ?? def.by) } : null;
    this.beatId = `sentence:${this.stage.section?.id ?? 'boss'}:${this.count}`;
    const lines = sentenceLines(b, h, def, this.speaker);
    this.stage.story?.beats.push({ id: this.beatId, hold: true, delay: 0, lines });
    this.stage.story?.cutShort(this.beatId); // (his taunts end where he kneels)
    // the music: the swing starts so its first active frame lands on the crest; the
    // words fill the time before it. Too many words for the track: it starts later.
    this.swingAt = SENTENCE.slice - (this.blowOf.frames.startup ?? 0) - 1;
    this.afterFor=def.after??SENTENCE.after;
    this.speechEnd = this.swingAt - (def.raise??SENTENCE.raise);
    this.natural = lines.map(([, text]) => this.stage.story?.frames(text) ?? 120);
    const need = Math.round(this.natural.reduce((a, n) => a + n, 0) * SENTENCE.pace);
    const budget = this.speechEnd - SENTENCE.arrive - SENTENCE.stand;
    this.clock = -Math.min(SENTENCE.late, Math.max(0, need - budget));
    if (this.rk) this.clock = Math.min(this.clock, -60);
    this.off = null;
    this.sb = null;
    this.go('fall');
    W.events.emit('sentenceStart', { boss: b, hero: h });
    return true;
  }

  // THE RECKONING: where he's taken, and how.
  startReckon(b, h) {
    const rk = this.rk;
    const R = rk.def;
    const room = R.room ?? { x0: this.world.bounds.minX, x1: this.world.bounds.maxX };
    // (the room closed in on the last ground: open it again, he's taken out into the hall)
    const B = this.world.bounds;
    B.minX = Math.min(B.minX, room.x0); B.maxX = Math.max(B.maxX, room.x1);
    const lo = room.x0 + 220; const hi = room.x1 - 220;
    const min = R.min ?? RECKON.min;
    let x = Math.max(lo, Math.min(hi, R.spot?.x ?? b.x));
    let d = Math.sign(x - b.x) || (b.x < (lo + hi) / 2 ? 1 : -1);
    if (Math.abs(x - b.x) < min) {
      x = b.x + d * min;
      if (x < lo || x > hi) { d = -d; x = b.x + d * min; }
      x = Math.max(lo, Math.min(hi, x));
    }
    d = Math.sign(x - b.x) || d;
    rk.d = d;
    rk.spot = { x, z: R.spot?.z ?? b.z };
    this.world.events.emit('reckonStart', { boss: b, hero: h, spot: rk.spot, d, pair: rk.pair });
    if (rk.pair) {
      // Rurik comes round to the crowd's side of him, face to face
      b.facing = d;
      this.spot = { x: b.x + d * RECKON.gap, z: b.z, seize: true };
      this.go('walk');
    } else {
      // marched: up off his knees, walking ahead of the blade
      b.facing = d;
      b.fsm.change('idle');
      b.scripted = { moveX: 0, moveZ: 0, mute: true };
      b.reckon = { marched: true };
      this.go('march');
    }
  }

  updateReckon(b, h) {
    const rk = this.rk;
    const d = rk.d;
    const W = this.world;
    if (this.step === 'seize') {
      b.reckon = { held: true, by: h };
      h.facing = -d; // (face to face: he takes him by the collar)
      if (this.t === RECKON.seize) W.events.emit('reckonSeize', { boss: b, hero: h });
      if (this.t >= RECKON.seize + RECKON.haul) { rk.go = true; this.go('drag'); }
    } else if (this.step === 'drag') {
      h.facing = -d; // (stepping backwards, hauling)
      // he comes along after him, on his knees
      b.x = h.x - d * RECKON.gap; b.z = h.z; this.stage.placeOnGround(b);
      b.facing = d;
      b.reckon = { held: true, by: h };
      const there = d * (h.x - (rk.spot.x + d * RECKON.gap)) >= 0;
      if (there || this.t >= RECKON.walkMax) {
        rk.go = false;
        if (h.state === 'walk') h.fsm.change('idle');
        h.vx = h.vz = 0;
        h.facing = -d;
        this.go('fling');
      }
    } else if (this.step === 'fling') {
      h.facing = -d;
      if (this.t === Math.round(RECKON.fling * 0.45)) {
        // down on his knees at the spot, facing the man who will do it
        b.x = rk.spot.x; b.z = h.z; this.stage.placeOnGround(b);
        b.facing = d;
        b.reckon = null;
        if (b.state !== 'kneel') b.fsm.change('kneel'); // (on them already: he doesn't drop twice)
        W.events.emit('reckonFling', { boss: b, hero: h, spot: rk.spot });
      }
      if (this.t >= RECKON.fling) this.reckonDone(b, h);
    } else if (this.step === 'march') {
      const sc = b.scripted;
      const dx = rk.spot.x - b.x;
      const dz = rk.spot.z - b.z;
      sc.moveX = Math.abs(dx) > 4 ? Math.sign(dx) * RECKON.march : 0;
      sc.moveZ = Math.abs(dz) > 3 ? Math.sign(dz) * Math.min(1, 0.3 + Math.abs(dz) / 40) : 0;
      if ((Math.abs(dx) <= 4 && Math.abs(dz) <= 3) || this.t >= RECKON.walkMax) {
        if (Math.abs(dx) > 4) { b.x = rk.spot.x; b.z = rk.spot.z; this.stage.placeOnGround(b); }
        b.scripted = null; b.reckon = null; b.vx = b.vz = 0;
        b.facing = -d; // (turned to face the blade)
        b.fsm.change('kneel');
        W.events.emit('reckonFling', { boss: b, hero: h, spot: rk.spot });
        this.reckonDone(b, h);
      }
    }
  }

  // At the spot, on his knees: the executioner takes his place at his side; then the words.
  reckonDone(b, h) {
    this.rk.done = true;
    this.clock = Math.min(this.clock, -30); // (a breath, then the music)
    if (h.state === 'walk') h.fsm.change('idle');
    h.vx = h.vz = 0;
    this.spot = this.place(b, h);
    this.go('walk');
  }

  // Where the executioner stands: at his side, the reach of his killing blow away (he
  // swings it planted: `scripted.planted`, no lunge).
  place(b, h) {
    const m = this.blowOf.frames;
    const hb = m.hitbox ?? { x: 0, w: 60 };
    // (far enough that the two pictures don't run into each other: a captain's shield
    // and shoulders reach well past his body box)
    const gap = Math.max(104, (hb.x ?? 0) + (hb.w ?? 60) * 0.75 + b.stats.body.w * 0.5);
    const B = this.world.bounds;
    let side = Math.sign(h.x - b.x) || -b.facing || -1;
    const fits = (s) => b.x + s * gap > B.minX + 20 && b.x + s * gap < B.maxX - 20;
    if (!fits(side) && fits(-side)) side = -side;
    const x = Math.max(B.minX + 20, Math.min(B.maxX - 20, b.x + side * gap));
    return { x, z: b.z };
  }

  // Each tick (read by Fighter.update): the executioner's legs are the scene's, not the pad's.
  steer() {
    const h = this.hero;
    const sc = h?.scripted;
    if (!sc) return;
    sc.moveX = 0; sc.moveZ = 0;
    if (this.step === 'drag' && this.rk?.go) sc.moveX = this.rk.d * RECKON.speed;
    if (this.step === 'march' && this.rk) {
      // (the hero keeps his distance behind the king, at the king's pace)
      const want = this.boss.x - this.rk.d * RECKON.behind;
      const dx = want - h.x;
      if (Math.abs(dx) > 4) sc.moveX = Math.sign(dx) * Math.min(1, 0.2 + Math.abs(dx) / 90);
      const dz = this.boss.z - h.z;
      if (Math.abs(dz) > 3) sc.moveZ = Math.sign(dz) * Math.min(1, 0.3 + Math.abs(dz) / 40);
    }
    if (this.step === 'walk') {
      const dx = this.spot.x - h.x;
      const dz = this.spot.z - h.z;
      if (Math.abs(dx) > 3) sc.moveX = Math.sign(dx) * Math.min(1, 0.3 + Math.abs(dx) / 60);
      if (Math.abs(dz) > 3) sc.moveZ = Math.sign(dz) * Math.min(1, 0.3 + Math.abs(dz) / 40);
    }
    // (while the words play, the pad is the story's: presses move the lines on)
    const c = this.stage.story?.current;
    sc.mute = !(this.step === 'speak' && c?.beat.id === this.beatId);
    sc.planted = this.step === 'raise' || this.step === 'swing' || this.step === 'after';
  }

  // The blow lands.
  strike() {
    const b = this.boss;
    const h = this.hero;
    const B = this.blowOf;
    const dir = Math.sign(b.x - h.x) || h.facing;
    b.spare = false;
    b.invincible = false;
    b.defiant = false;
    b.health = 0;
    b.fatality = B.fatality;
    h.hitstop = b.hitstop = SENTENCE.hitstop;
    const { head, body } = this.howHeGoes(b);
    const H = b.stats.body.h;
    const e = {
      attacker: h, defender: b, dir, kind: 'melee', sentence: true,
      move: { cut: B.cut, damage: b.stats.maxHealth, hitstop: SENTENCE.hitstop },
      x: b.x, z: b.z, h: b.h + H * 0.57, damage: b.stats.maxHealth, fatality: B.fatality, head, body,
    };
    b.fsm.change('dead');
    this.world.events.emit('sentenceStrike', { boss: b, hero: h, fatality: B.fatality, dir, head, body });
    this.world.events.emit('kill', e);
  }

  // Roll how this one goes: never the same head, or the same fall, as the last man's.
  howHeGoes(b) {
    if(this.speaker==='MALGOR')return {head:'drop',body:'linger'};
    const pick = (list, last, salt) => {
      const pool = list.filter((x) => x !== last);
      return pool[Math.floor(this.world.roll(b.id, salt) * pool.length)];
    };
    const head = pick(HEADS, this.lastHead, 71);
    const body = pick(BODIES, this.lastBody, 72);
    this.lastHead = head;
    this.lastBody = body;
    return { head, body };
  }

  // The field lets go; his men, who watched it, break and run.
  finish() {
    const W = this.world;
    const b = this.boss;
    const h = this.hero;
    W.release();
    if (h) { h.scripted = null; h.reckon = null; }
    if (b) b.reckon = null;
    for (const p of this.stage.players) for (const a in p.controller.pressAge) p.controller.pressAge[a] = Infinity;
    const routed = [];
    for (const f of W.fighters) {
      if (f.team !== 'enemy' || !f.alive || f === b || !f.controller) continue;
      const B = W.bounds;
      // to the nearer edge that isn't through the heroes
      const left = f.x - B.minX < B.maxX - f.x;
      let dir = left ? -1 : 1;
      if (Math.sign(h.x - f.x) === dir && Math.abs(h.x - f.x) < 200) dir = -dir;
      f.controller.routed = dir;
      f.entering = false;
      f.unbounded = true;
      f.ghost = true; // (over ledges and through the rubble: they're running for their lives)
      routed.push(f);
    }
    this.passed = b;
    this.boss = null;
    this.hero = null;
    this.go('watch');
    W.events.emit('sentenceDone', { boss: b, hero: h, routed });
  }

  // The executioner fell before the blow (can't happen in a held field, but): the boss
  // stays on his knees, killable, and the fight goes on.
  abandon() {
    const b = this.boss;
    if (b?.alive) { b.spare = false; b.invincible = false; b.sentenced = false; }
    if (this.hero) { this.hero.scripted = null; this.hero.reckon = null; }
    if (b) { b.reckon = null; b.scripted = null; }
    this.world.release();
    this.passed = b;
    this.boss = null;
    this.hero = null;
    this.go('watch');
  }

  // Routed men run off the edge of the room and are gone.
  updateRouted() {
    const B = this.world.bounds;
    for (const f of this.world.fighters) {
      if (!f.controller?.routed || !f.alive) continue;
      if (f.x < B.minX - SENTENCE.edge || f.x > B.maxX + SENTENCE.edge) f.removeMe = true;
    }
  }
}

// 'Brother Cinder, the Rear Guard' -> 'CINDER'; 'The Houndmaster' -> 'HOUNDMASTER'.
export function speakerOf(name = '') {
  const words = name.split(',')[0].split(' ').filter((w) => !['The', 'Brother', 'Siege', 'Commander', 'Warlord'].includes(w));
  return (words[0] ?? 'HE').toUpperCase();
}

// The charges, the hero's question, his last words (or his silence), the sentence.
export function sentenceLines(b, h, def, speaker = speakerOf(b.stats.name)) {
  const hero = (h.stats.name ?? 'Rurik').toUpperCase();
  if (def.lines && (!def.by || h.stats.id === def.by)) return def.lines.map(([who, text]) => [who === '$HERO' ? hero : who, text]); // (`by`: his own words, only in his mouth)
  const crimes = def.crimes?.length ? def.crimes : GENERIC_CRIMES;
  const lines = [[hero, `${b.stats.name}. On your knees, hear your crimes.`]];
  for (const c of crimes) lines.push([hero, c]);
  lines.push([hero, ASK]);
  if (def.last && !def.silent) lines.push([speaker, def.last]);
  else lines.push([speaker, SILENCE], [hero, NOTHING]);
  const as = h.stats.sentence?.as ?? `${h.stats.name} of the Oathkeepers`;
  lines.push([hero, `By the oath I keep, I, ${as}, sentence you to die.`]);
  return lines;
}
