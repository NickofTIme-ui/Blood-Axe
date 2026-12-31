// SpellLight.js — Light thrown by spells: Rurik's Firebolt and Oryn's lightning (Nick,
// 2026-12-27: "make it amazing and cast light from it", "the mages lighting should also cast
// light from it"). View only.
//
// A spell light is a point of light in the world (x along the lane, z down it, h above the
// floor). It lights three things:
//   * the picture itself: the camera pass (view/postGrade.js) brightens the painted wall,
//     floor and props round it by the light's colour, so their own detail shows lit — not a
//     flat disc of glow laid over them;
//   * the men near it: view/FireLight.js asks lightAt() here as well as its fires, and puts a
//     rim of the spell's colour on the side of each man that faces it;
//   * their shadows: view/GroundCopies.js swings each shadow away from the light (it reads
//     FireLight.lightAt, which includes these).
//
// Two kinds:
//   hold()  a light that stays until let go and follows what it's given (the flying Firebolt,
//           the fire gathering in his hand);
//   flash() a short burst (a bolt, a crack, the fireball bursting). Flashes on one channel never
//           stack: a new one while the last is still bright takes it over, and flashes that come
//           quick after each other are dimmed, so a chain of lightning keeps a steady flicker of
//           light instead of strobing the whole screen.
// ?nospelllight in the address turns it off (to compare).

export const FIRE_LIGHT = 0xff8a32;   // the Firebolt: a deep orange
export const HEARTH_LIGHT = 0xffc060; // the Hearthfire Bolt: white-gold
export const STORM_LIGHT = 0xb8d2ff;  // Oryn's lightning: cold blue-white

const MAX_ON_SCREEN = 4; // (the camera pass has four lights)
const PEAK = 1.15;       // the most the pass may brighten anything by (1 + this)

const rgb = (c) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

export class SpellLight {
  constructor(scene, pass) {
    this.scene = scene;
    this.pass = pass;
    this.enabled = !new URLSearchParams(location.search).has('nospelllight');
    this.lights = new Set();
    this.channels = new Map(); // channel -> { light, at } (the last flash on it)
    this.now = 0;
  }

  // A light that stays until release(). Returns it: move(x, z, h) each frame, set({ k, r }).
  hold({ x, z, h = 0, r = 240, k = 0.8, color = FIRE_LIGHT, flicker = 0.12, rise = 60 }) {
    const L = {
      x, z, h, r, k, color, c: rgb(color), flicker, cur: 0, held: true, rise, born: this.now, seed: Math.random() * 100,
      move(nx, nz, nh = 0) { this.x = nx; this.z = nz; this.h = nh; return this; },
      set(o) { Object.assign(this, o); if (o.color != null) this.c = rgb(o.color); return this; },
      release: (ms = 220) => { if (!L.held) return; L.held = false; L.fadeFrom = L.cur; L.fadeAt = this.now; L.fadeMs = ms; },
    };
    if (this.enabled) this.lights.add(L);
    return L;
  }

  // A burst of light that fades over `ms`. channel: flashes sharing one take each other over.
  flash(x, z, h = 0, { r = 260, k = 0.9, color = STORM_LIGHT, ms = 160, channel = null, gap = 240 } = {}) {
    if (!this.enabled) return null;
    const C = channel && this.channels.get(channel);
    if (C && this.lights.has(C.light)) {
      // (one quick after another: weaker, and never less than what's still shining)
      const L = C.light;
      const quick = this.now - C.at < gap;
      const want = k * (quick ? 0.55 : 1);
      L.x = x; L.z = z; L.h = h; L.r = Math.max(r, L.r * 0.8); L.c = rgb(color);
      L.peak = Math.max(this.flashLevel(L), want);
      L.at = this.now; L.ms = ms;
      C.at = this.now;
      return L;
    }
    const L = { x, z, h, r, c: rgb(color), peak: k, at: this.now, ms, cur: k, flash: true };
    this.lights.add(L);
    if (channel) this.channels.set(channel, { light: L, at: this.now });
    return L;
  }

  flashLevel(L) {
    const t = (this.now - L.at) / L.ms;
    return t >= 1 ? 0 : L.peak * (1 - t) * (1 - t);
  }

  update(paused = false) {
    if (!this.enabled) return;
    if (!paused) this.now += Math.min(50, (this.scene.viewDelta ?? this.scene.game.loop.delta) || 16.7);
    for (const L of this.lights) {
      if (L.flash) {
        L.cur = this.flashLevel(L);
        if (L.cur <= 0.005) this.lights.delete(L);
        continue;
      }
      const fl = 1 - L.flicker + L.flicker * (0.55 + 0.45 * Math.sin(this.now * 0.031 + L.seed) * Math.sin(this.now * 0.017 + L.seed * 2));
      const up = Math.min(1, (this.now - L.born) / Math.max(1, L.rise));
      if (L.held) L.cur = L.k * up * fl;
      else {
        const t = (this.now - L.fadeAt) / L.fadeMs;
        L.cur = L.fadeFrom * Math.max(0, 1 - t) * fl;
        if (t >= 1) this.lights.delete(L);
      }
    }
    this.feedPass();
  }

  // How much spell light falls on a spot (the feet at x, z, `height` off the floor), from
  // which side, and its colour: the strongest light wins.
  lightAt(x, z, height = 0) {
    let best = 0, dir = 0, bx = 0, bz = 0, color = null;
    for (const L of this.lights) {
      if (L.cur <= 0.01) continue;
      const dx = x - L.x;
      if (Math.abs(dx) >= L.r) continue;
      const dz = (z - L.z) * 1.6;
      const dh = Math.max(0, Math.abs(height + 50 - L.h) - 70); // (his chest against the light)
      const dist = Math.hypot(dx, dz, dh);
      if (dist >= L.r) continue;
      const v = 0.8 * L.cur * (1 - dist / L.r) ** 1.5; // (a rim, not a wash: the pass lights him too)
      if (v > best) { best = v; dir = Math.sign(dx) || 1; bx = dx; bz = z - L.z; color = L.c; }
    }
    return { v: best, dir, dx: bx, dz: bz, color };
  }

  // the brightest few on screen, handed to the camera pass in shares of the screen
  feedPass() {
    const P = this.pass;
    if (!P) return;
    const cam = this.scene.cameras.main.worldView;
    const on = [];
    for (const L of this.lights) {
      if (L.cur <= 0.01) continue;
      const y = L.z - L.h;
      if (L.x + L.r < cam.left || L.x - L.r > cam.right || y + L.r < cam.top || y - L.r > cam.bottom) continue;
      on.push(L);
    }
    on.sort((a, b) => b.cur * b.r - a.cur * a.r);
    let sum = 0;
    P.lights = on.slice(0, MAX_ON_SCREEN).map((L) => {
      // (all together never brighten a spot by more than PEAK)
      const k = Math.max(0, Math.min(L.cur, PEAK - sum));
      sum += k;
      return [(L.x - cam.x) / cam.width, (L.z - L.h - cam.y) / cam.height, L.r / cam.height, k, ...L.c];
    });
  }

  destroy() {
    this.lights.clear();
    this.channels.clear();
    if (this.pass) this.pass.lights = [];
  }
}
