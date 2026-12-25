// CameraFX.js — The camera's weight: how it follows, shakes and punches in. View only.
//
//   follow   eases after its mark by the clock, not by the picture, so it feels the same on
//            every screen; a small dead zone, so shuffling in a fight doesn't drag the view
//            about; and it leans a little the way you're running, to show what's coming
//   shake    one smooth swing that dies away, with a hair of rotation (it used to jump to a
//            random spot every picture)
//   punch    a quick push in on the big blows, eased back out
//
// The shake and the punch are laid on as the picture is drawn, so they never fight the
// zooms and moves the rest of the game gives the camera.

import { SETTINGS } from '../config/settings.js';

export const CAMERA = {
  ease: 0.12,        // of the way there each 60th of a second
  dead: 12,          // px the mark may wander before the view follows
  lead: 54,          // px it looks ahead at a run
  leadPerPx: 15,     // lead per px a tick of speed
  leadMs: 700,       // how slowly the lead comes and goes
  shakePx: 0.8,      // world px of swing per point of shake strength
  shakeTurn: 0.0005, // radians per point
  shakeHz: 13,
  punchMs: [55, 260],
};

const FRAME = 1000 / 60;
// a share per 60th of a second, over ms
export const easeOver = (k, ms) => 1 - (1 - k) ** (ms / FRAME);

// Smooth noise, -1..1: random spots, eased between.
const spot = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
export function smoothNoise(t) {
  const i = Math.floor(t); const u = t - i; const e = u * u * (3 - 2 * u);
  return spot(i) + (spot(i + 1) - spot(i)) * e;
}

// Where the view wants to be: the mark, less the dead zone, plus the lead.
export class Follow {
  constructor(x, y) { this.x = x; this.y = y; this.markX = x; this.lastX = x; this.lead = 0; }
  // mark: { x, y, vx: px a tick, free: he's the one steering }, k: { x, y } easing shares
  step(mark, k, ms) {
    const want = mark.free ? Math.max(-CAMERA.lead, Math.min(CAMERA.lead, mark.vx * CAMERA.leadPerPx)) : 0;
    this.lead += (want - this.lead) * (1 - Math.exp(-ms / CAMERA.leadMs * 2));
    const dead = mark.free ? CAMERA.dead : 0;
    const off = mark.x - this.markX;
    if (Math.abs(off) > dead) this.markX = mark.x - Math.sign(off) * dead;
    this.x += (this.markX + this.lead - this.x) * easeOver(k.x, ms);
    this.y += (mark.y - this.y) * easeOver(k.y, ms);
  }
}

export class CameraFX {
  constructor(scene) {
    this.scene = scene;
    this.cam = scene.cameras.main;
    this.until = 0; // when the current shake ends (scene time, ms)
    this.from = 0;
    this.cur = 0;   // its strength
    this.seed = 0;
    this.hit = null; // the punch: { t0, k }
    this.takeOver(this.cam);
  }

  // strength: pixels of shake; frames: duration at 60fps.
  // A weaker shake never cuts a stronger one short (a body landing during an explosion
  // used to stop the explosion's shake dead): it only takes over once the strong one is
  // nearly spent.
  shake(strength, frames = 8) {
    if (!SETTINGS.shake.enabled || strength <= 0) return;
    const now = this.scene.time.now;
    const left = Math.max(0, this.until - now);
    // (a dying swing needs a little longer than a jitter to read)
    const ms = (frames * 1000) / 60 * 1.6;
    if (left > 0 && strength < this.cur * (left > ms ? 1 : 0.5)) return;
    this.from = now;
    this.until = now + ms;
    this.cur = strength;
    this.seed = (this.seed + 17.3) % 1000;
  }

  // The view jumps in by k (0.03 = 3%) and settles back.
  punch(k = 0.03) {
    if (!SETTINGS.shake.enabled) return;
    const p = this.punchNow();
    if (p >= k) return;
    this.hit = { t0: this.scene.time.now, k, from: p };
  }

  punchNow() {
    const H = this.hit;
    if (!H) return 0;
    const [up, down] = CAMERA.punchMs;
    const t = this.scene.time.now - H.t0;
    if (t < 0) { this.hit = null; return 0; }
    if (t < up) return H.from + (H.k - H.from) * Math.sin(t / up * Math.PI / 2);
    const u = (t - up) / down;
    if (u >= 1) { this.hit = null; return 0; }
    return H.k * (1 - u) ** 2 * (1 + 2 * u);
  }

  // { x, y } in world px and turn in radians, right now
  shakeNow() {
    const now = this.scene.time.now;
    if (now >= this.until || now < this.from) return null; // (a clock set back must not blow it up)
    const u = (now - this.from) / (this.until - this.from);
    const a = this.cur * SETTINGS.shake.scale * (1 - u) ** 2;
    const t = (now - this.from) / 1000 * CAMERA.shakeHz * 2;
    return {
      x: smoothNoise(this.seed + t) * a * CAMERA.shakePx,
      y: smoothNoise(this.seed + 400 + t) * a * CAMERA.shakePx,
      turn: smoothNoise(this.seed + 800 + t * 0.7) * a * CAMERA.shakeTurn,
    };
  }

  takeOver(cam) {
    // anything that shakes the camera the plain way (ms, a share of the screen) gets this one
    cam.shake = (ms = 100, share = 0.05) => { this.shake(share * SETTINGS.width, ms / FRAME); return cam; };
    const draw = Object.getPrototypeOf(cam).preRender;
    cam.preRender = () => {
      const s = this.shakeNow();
      const p = this.punchNow();
      const { zoomX, zoomY, rotation, roundPixels } = cam;
      // (pictures still sit on whole screen pixels; only the view itself stops snapping to
      // whole game pixels, two or three screen pixels at a time)
      cam.roundPixels = false;
      if (p) { cam.zoomX = zoomX * (1 + p); cam.zoomY = zoomY * (1 + p); }
      if (s) cam.rotation = rotation + s.turn;
      draw.call(cam);
      if (s) cam.matrix.translate(s.x, s.y);
      cam.roundPixels = roundPixels;
      cam.zoomX = zoomX; cam.zoomY = zoomY; cam.rotation = rotation;
      cam.renderRoundPixels = roundPixels && !s && !p && Number.isInteger(zoomX) && Number.isInteger(zoomY);
    };
  }

  // Move the view after its mark. k: easing shares { x, y }; it stays inside the level.
  follow(mark, k, ms) {
    const cam = this.cam;
    const F = this.f ??= new Follow(mark.x, mark.y);
    F.step(mark, k, Math.min(ms, 100));
    const hw = cam.width / 2; const hh = cam.height / 2;
    let x = F.x - hw; let y = F.y - hh;
    if (cam.useBounds) { x = cam.clampX(x); y = cam.clampY(y); }
    // (held at the level's edge, it leaves the edge at once, not after winding back)
    F.x = x + hw; F.y = y + hh;
    const px = cam.zoom || 1;
    cam.scrollX = Math.round(x * px) / px;
    cam.scrollY = Math.round(y * px) / px;
    cam.emit('followupdate', cam); // (view/GuardFX.js lays its kicks on top)
  }
}
