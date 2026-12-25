// Tutorial.js — THE TRAINING YARD's lessons (data/stagePractice.js, data/tutorial.js).
//
// One move at a time: the card (view/TutorialCard.js) names it and its buttons; the hero
// does it, the card ticks it off, and a moment later the next one comes up. D-pad left
// (X on the keys) skips a lesson; HELD it skips the rest of the chapter (BASICS, SPECIALS,
// ADVANCED: a banner opens each one). An ADVANCED lesson lends the hero the skill-tree
// nodes it lists (statsWithNodes) for as long as it runs; any other lesson, his bare base
// kit. After the last one the yard stays open to keep practising.
//
// Men to hit: two who stand at their posts and never fight back (Enemy.js `dummy`), walking
// back to their post when they're knocked off it; one who does fight back for the BLOCK
// lesson (and for free practice at the end). A man killed is replaced a moment later.
// The hero can't die here and never runs short of mana or stamina.
//
// Pure logic, run on the simulation's tick from Stage.update (so both machines of a
// co-op game would agree, and it runs in the node tests).

import { lessonsFor } from '../data/tutorial.js';
import { statsWithNodes } from '../data/skills.js';
import { createEnemy, offscreenX } from '../entities/Enemy.js';

export const TUTORIAL = {
  posts: [{ x: 700, z: 370 }, { x: 760, z: 470 }, { x: 880, z: 410 }], // where the standing men wait
  standing: 2,    // how many stand waiting (the third post: the sparring man's, once he's done)
  sparAt: { x: 900, z: 420 },                        // where the man who fights back comes from
  type: 'grunt',
  health: 2,      // x his usual health: a whole combo lands before he drops
  respawn: 45,    // ticks before a man who fell is replaced
  firstMen: 20,   // ticks before the first men come in
  advance: 55,    // ticks the ticked-off card stays up before the next lesson
  chapterSkip: 36, // ticks D-pad left is held to skip the rest of a chapter
};

export class Tutorial {
  constructor(stage, lessons = null) {
    this.stage = stage;
    this.world = stage.world;
    this.fixed = lessons; // (null: the hero's own list, read once he's there)
    this.lessons = null;
    this.index = 0;
    this.count = 0;
    this.walked = 0;
    this.doneFor = -1;     // ticks since this lesson was done (-1: not done yet)
    this.finished = false;
    this.skipped = new Set();
    this.wait = TUTORIAL.firstMen;
    this.men = [];         // the men this yard brought in
    this.last = null;      // the hero's state last tick
    this.base = null;      // the hero's own stats (an ADVANCED lesson lends him more)
    this.skipHeld = 0;
    const names = ['attackStart', 'block', 'parry', 'grabThrow', 'sprintStart', 'roll', 'jump', 'blinkOut', 'mineDrop', 'knifeThrow', 'thunderStrike'];
    for (const n of names) this.world.events.on(n, (e) => this.onEvent(n, e));
  }

  get hero() { return this.stage.players?.[0] ?? null; }
  get lesson() { return this.lessons?.[this.index] ?? null; }
  get total() { return this.lessons?.length ?? 0; }
  get done() { return this.doneFor >= 0; }

  // ------------------------------------------------------------ what the hero did

  onEvent(name, e) {
    const L = this.lesson;
    if (!L || this.done || this.finished) return;
    const who = e?.fighter ?? e?.defender ?? e?.strike?.by;
    if (!who || who !== this.hero) return;
    if (name === 'attackStart') return e.move?.poseOf ? undefined : this.saw(e.state); // (a slash out of a roll borrows another move's poses: not that lesson)
    if (L.done.events?.includes(name)) this.credit();
  }

  saw(state) {
    const L = this.lesson;
    if (L && !this.done && !this.finished && L.done.moves?.includes(state)) this.credit();
  }

  credit() {
    this.count++;
    if (this.count < (this.lesson.times ?? 1)) return;
    this.doneFor = 0;
    this.world.events.emit('lessonDone', { lesson: this.lesson, index: this.index });
  }

  skip() {
    if (!this.lesson || this.done || this.finished) return;
    this.skipped.add(this.lesson.id);
    this.doneFor = 0;
    this.world.events.emit('lessonDone', { lesson: this.lesson, index: this.index, skipped: true });
  }

  // the rest of this chapter skipped: straight on to the next chapter's first lesson
  skipChapter() {
    const L = this.lesson;
    if (!L || this.finished) return;
    let i = this.index;
    while (i < this.total && this.lessons[i].chapter === L.chapter) { if (i > this.index || !this.done) this.skipped.add(this.lessons[i].id); i++; }
    this.index = i - 1;
    this.doneFor = TUTORIAL.advance; // (next tick moves on)
  }

  // The chapter a lesson opens, if it's the first of one (the banner shows it).
  chapterAt(i) {
    const L = this.lessons?.[i];
    if (!L?.chapter) return null;
    return i === 0 || this.lessons[i - 1].chapter !== L.chapter ? L.chapter : null;
  }

  begin() {
    const L = this.lesson;
    this.lend(L);
    const chapter = this.chapterAt(this.index);
    if (chapter) this.world.events.emit('chapterStart', { chapter, index: this.index });
    this.world.events.emit('lessonStart', { lesson: L, index: this.index });
  }

  // an ADVANCED lesson: the hero has its skill-tree nodes; any other: his own kit. (Swapped
  // once he's back on his feet doing nothing: a lent move still running needs its node.)
  lend(L) { this.lendNext = { L }; }

  lendNow(L) {
    const p = this.hero;
    if (!p || !this.base) return;
    p.stats = L?.skills?.length ? statsWithNodes(this.base.id, this.base, L.skills) : this.base;
    p.airJumpsLeft = p.grounded ? (p.stats.airJumps ?? 0) : Math.min(p.airJumpsLeft, p.stats.airJumps ?? 0);
    p.cool = {}; // (a lent move is ready at once)
  }

  next() {
    this.index++;
    this.count = 0;
    this.walked = 0;
    this.doneFor = -1;
    if (this.index >= this.total) {
      this.finished = true;
      // free practice: everything he has learned, the lent moves too (the top of each branch)
      const lent = [...new Set(this.lessons.flatMap((l) => l.skills ?? []))];
      if (this.base) { this.lend(lent.length ? { skills: lent } : null); }
      this.world.events.emit('practiceDone', { skipped: [...this.skipped] });
    } else {
      this.begin();
    }
  }

  // ------------------------------------------------------------ each tick

  update() {
    const p = this.hero;
    if (!p) return;
    if (!this.lessons) {
      this.base = p.stats;
      this.lessons = this.fixed ?? lessonsFor(p.stats.id);
      this.begin();
    }
    // can't die, never short of breath or mana
    p.immortal = true;
    if (p.alive) { p.health = p.stats.maxHealth; p.mana = p.stats.maxMana; p.stamina = p.stats.maxStamina; }

    if (this.done) {
      if (++this.doneFor >= TUTORIAL.advance) this.next();
    } else if (!this.finished) {
      if (p.state !== this.last && p.move?.poseOf !== p.state) this.saw(p.state); // (a state entered: the hero's move)
      const L = this.lesson;
      if (L.done.walk && p.state === 'walk') {
        this.walked += Math.hypot(p.x - (this.px ?? p.x), p.z - (this.pz ?? p.z));
        if (this.walked >= L.done.walk) this.credit();
      }
      if (L.done.sprinting && p.sprinting && p.state === 'walk') this.credit();
      if (L.done.check?.(p)) this.credit();
      if (p.controller?.consume?.('padLeft', 4)) this.skip();
    }
    // D-pad left held: the rest of the chapter goes
    if (!this.finished && p.controller?.isDown?.('padLeft')) {
      if (++this.skipHeld === TUTORIAL.chapterSkip) this.skipChapter();
    } else this.skipHeld = 0;
    if (this.lendNext && ['idle', 'walk'].includes(p.state)) { this.lendNow(this.lendNext.L); this.lendNext = null; }
    this.last = p.state;
    this.px = p.x; this.pz = p.z;
    this.updateMen();
  }

  // ------------------------------------------------------------ the men

  updateMen() {
    this.men = this.men.filter((f) => f.alive);
    const sparNow = this.finished || !!this.lesson?.spar;
    // the lesson that wanted a fight is over: the man who fought stands at a post again
    if (!sparNow) for (const f of this.men) if (!f.dummy) this.makeDummy(f);
    if (this.wait > 0) { this.wait--; return; }
    const standing = this.men.filter((f) => f.dummy);
    // (the man who fights back first: the lesson waits on him)
    if (sparNow && !this.men.some((f) => !f.dummy)) {
      this.bring(TUTORIAL.sparAt, false);
    } else if (standing.length < TUTORIAL.standing) {
      const free = TUTORIAL.posts.find((post) => !standing.some((f) => f.post === post));
      this.bring(free, true);
    }
  }

  // one man in from off-screen, on the side his spot is on
  bring(at, dummy) {
    const p = this.hero;
    const side = at.x >= p.x ? 1 : -1;
    const x = offscreenX(this.world, this.stage.players.filter((q) => q.alive), side);
    const f = createEnemy(this.world, TUTORIAL.type, x, at.z, { entering: true });
    f.stats = { ...f.stats, maxHealth: Math.round(f.stats.maxHealth * TUTORIAL.health) };
    f.health = f.stats.maxHealth;
    f.lootDropped = true; // (no trophies in the yard)
    f.practice = true;
    if (dummy) this.makeDummy(f, at);
    this.men.push(f);
    this.wait = TUTORIAL.respawn;
    return f;
  }

  makeDummy(f, post = null) {
    const taken = this.men.filter((m) => m !== f && m.dummy).map((m) => m.post);
    f.dummy = true;
    f.post = post ?? TUTORIAL.posts.find((q) => !taken.includes(q)) ?? TUTORIAL.posts[0];
  }
}
