// SmoothMotion.js — Everything on screen glides between the game's ticks (view only).
//
// The fight runs at a fixed 60 ticks a second (online play depends on it), but many screens
// draw 120, 144 or 240 pictures a second. Drawn straight from the ticks, everyone stood still
// for a picture or two and then jumped. Here each picture shows them part of the way from
// where the last tick had them to where this one does.
//
// It works on the pictures, never on the fighters: around each tick it notes what the game
// itself moved (`before`, `after`), then slides those pictures between the two spots (`show`)
// and puts them back on their true spots before the game looks at them again (`restore`).
// Whatever a tween moves already glides by itself and is left alone.
// ?nosmooth in the address turns it off (to compare).

export const STEP_MS = 1000 / 60;
const FAR = 90;     // px in one tick: a jump cut (a blink, a respawn, a reused picture), not a move
const TURN = 0.9;   // radians in one tick: a new pose, not a tumble

// The ticks owed for this picture. On a 60 Hz screen the clock is snapped to exactly one tick
// a picture, so none is ever shown twice or skipped and nothing lags behind.
export class TickClock {
  constructor() { this.avg = null; this.locked = false; }
  // delta: real ms since the last picture -> ms to add to the tick accumulator
  feed(delta) {
    const d = Math.min(delta, 100);
    // (a hitch says nothing about the screen)
    if (d < 40) this.avg = this.avg == null ? d : this.avg + (d - this.avg) * 0.05;
    this.locked = Math.abs((this.avg ?? 0) - STEP_MS) < 0.4 && Math.abs(d - STEP_MS) < 5;
    return this.locked ? STEP_MS : d;
  }
}

export class SmoothMotion {
  constructor(root) {
    this.root = root;   // () -> the scene's display list
    this.moved = [];    // { o, x0, y0, r0, x1, y1, r1, sx, sy, sr }
    this.enabled = typeof location === 'undefined' || !new URLSearchParams(location.search).has('nosmooth');
    this.shown = false;
  }

  each(list, fn) {
    for (const o of list) {
      if (typeof o.x !== 'number') continue;
      fn(o);
      if (Array.isArray(o.list) && o.visible) this.each(o.list, fn);
    }
  }

  // Back on their true spots, before anything reads them.
  restore() {
    if (!this.shown) return;
    this.shown = false;
    for (const m of this.moved) {
      // (moved by something else since: it's theirs now)
      if (m.o.x !== m.sx || m.o.y !== m.sy) { m.lost = true; continue; }
      m.o.x = m.x1; m.o.y = m.y1;
      if (m.r1 !== m.r0 && m.o.rotation === m.sr) m.o.rotation = m.r1;
    }
  }

  // A tick for every picture: nothing to slide between, so nothing to keep track of.
  rest() { this.moved.length = 0; }

  before() {
    if (!this.enabled) return;
    this.stamp = (this.stamp ?? 0) + 1;
    this.each(this.root(), (o) => {
      o.smX = o.x; o.smY = o.y; o.smR = o.rotation ?? 0; o.smAt = this.stamp;
      o.smOn = o.visible !== false;
    });
  }

  after(steps = 1) {
    if (!this.enabled) return;
    this.moved.length = 0;
    this.each(this.root(), (o) => {
      if (o.smAt !== this.stamp || !o.smOn) return; // (new, or only just shown)
      const dx = o.x - o.smX; const dy = o.y - o.smY;
      let dr = (o.rotation ?? 0) - o.smR;
      if (Math.abs(dr) > TURN) dr = 0;
      if (!dx && !dy && !dr) return;
      if (Math.abs(dx) > FAR * steps || Math.abs(dy) > FAR * steps) return;
      const r1 = o.rotation ?? 0;
      this.moved.push({ o, x1: o.x, y1: o.y, r1, x0: o.x - dx / steps, y0: o.y - dy / steps, r0: r1 - dr / steps });
    });
  }

  // The views were drawn again with no new tick (slow motion, a held game): same slide, to
  // wherever they stand now.
  redrawn() {
    for (const m of this.moved) {
      const dx = m.o.x - m.x1; const dy = m.o.y - m.y1;
      if (Math.abs(dx) > FAR || Math.abs(dy) > FAR) { m.lost = true; continue; }
      m.x1 = m.o.x; m.y1 = m.o.y;
      if (m.r1 !== m.r0) m.r1 = m.o.rotation;
    }
  }

  // k: 0 = the last tick, 1 = this one
  show(k) {
    if (!this.enabled || k >= 1) return;
    this.shown = true;
    for (const m of this.moved) {
      const o = m.o;
      if (m.lost || !o.scene) { m.sx = NaN; continue; }
      o.x = m.sx = m.x0 + (m.x1 - m.x0) * k;
      o.y = m.sy = m.y0 + (m.y1 - m.y0) * k;
      if (m.r1 !== m.r0) { o.rotation = m.r0 + (m.r1 - m.r0) * k; m.sr = o.rotation; }
    }
  }
}
