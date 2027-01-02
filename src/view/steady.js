// steady.js — Holds the frame rate on weaker computers (2027-01-02). View only.
//
// It watches how long pictures really take. When a level can't hold close to 60 a second for a
// few seconds on end, one layer of finish goes at a time, the ones missed least first; the fight,
// its rules and its timing are never touched. If taking them all away hasn't helped (the screen
// itself is slower than 60, say, or the browser is holding back), they all come back and it
// leaves well alone. A computer that holds 60 never sees any of it.
//
// ?finish=0..3 in the address holds it at one setting (3 = everything, 0 = least), to compare.

export const STEADY = {
  slow: 18.6,      // ms a picture: slower than this on average isn't 60 (54 a second)
  window: 120,     // pictures to an average
  strikes: 2,      // slow windows in a row before anything goes
  worth: 0.92,     // the time must come down to this share of what it was, or it all comes back
  settle: 30,      // pictures let pass after a change
  start: 240,      // ...and after a level comes up
};
export const FULL = 3;

// The sums, apart from the game so they can be tested: feed it each picture's ms, it answers
// with the setting (FULL..0).
export class Governor {
  constructor(level = FULL) { this.level = level; this.wait = STEADY.start; this.sum = 0; this.n = 0; this.bad = 0; this.first = null; this.gaveUp = false; }
  feed(ms) {
    if (this.gaveUp || !(ms > 0) || ms > 250) return this.level; // (a tab left and come back to is no slow picture)
    if (this.wait > 0) { this.wait--; return this.level; }
    this.sum += ms; this.n++;
    if (this.n < STEADY.window) return this.level;
    const mean = this.sum / this.n; this.sum = this.n = 0;
    this.bad = mean > STEADY.slow ? this.bad + 1 : 0;
    if (this.bad < STEADY.strikes) return this.level;
    this.bad = 0;
    this.first ??= mean;
    if (this.level > 0) { this.level--; this.wait = STEADY.settle; }
    else if (mean > this.first * STEADY.worth) { this.level = FULL; this.gaveUp = true; }
    return this.level;
  }
}

export class Steady {
  constructor(scene) {
    this.scene = scene;
    const q = new URLSearchParams(location.search).get('finish');
    this.held = q != null && q !== '' ? Math.max(0, Math.min(FULL, parseInt(q, 10) || 0)) : null;
    const kept = scene.registry.get('finish'); // (the last level's, one step up: this one may be lighter)
    this.gov = new Governor(Math.min(FULL, (kept?.level ?? FULL) + 1));
    this.gov.gaveUp = !!kept?.gaveUp;
    this.at = null;
    this.apply(this.held ?? this.gov.level);
  }

  update(delta) {
    const s = this.scene;
    if (this.held != null || s.paused || s.cutawayOn || s.skillOpen || document.hidden) return;
    const level = this.gov.feed(delta);
    if (level !== this.at) this.apply(level);
  }

  apply(level) {
    this.at = level;
    const s = this.scene;
    s.registry.set('finish', { level, gaveUp: this.gov.gaveUp });
    // 2: the fighters' rim light and their reflections on wet ground
    s.levelLight?.show(level >= 3);
    s.groundCopies?.showReflections(level >= 3);
    // 1: the sharpening and the heat over fires
    if (s.gradePass) { s.gradePass.fine = level >= 2; s.gradePass.glow = level >= 1; }
    // 0: the glow and the low fog
    s.livingFog?.show(level >= 1);
  }
}
