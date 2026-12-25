// Afterimages.js — What a fast body leaves hanging in the air behind it: true copies of the
// picture it was drawn with (its texture and pose, the way it faced, its size and lean), tinted,
// standing where it was and fading. View only. (They were stacks of flat purple ellipses: Nick,
// round 2.) Copies are pooled: a dozen at most, the oldest taken first.

const MAX = 12;

export class Afterimages {
  constructor(scene) { this.scene = scene; this.live = []; this.pool = []; }

  // One copy of a view's body as it is right now. at: { x, z } if it was somewhere else a
  // moment ago (his floor position then); dx: px to one side; alpha: how strong it starts.
  drop(view, { color = 0xb888ff, alpha = 0.55, ms = 240, at = null, dx = 0 } = {}) {
    const s = view?.sprite; const f = view?.f ?? view?.fighter;
    if (!s?.active || !s.frame || !f || (!s.visible && !at) || s.alpha < 0.05) return null;
    const o = this.pool.pop() ?? (this.live.length >= MAX ? this.live.shift() : { img: this.scene.add.image(0, 0, s.texture.key, s.frame.name) });
    const x = s.x + dx + (at ? at.x - f.x : 0); const y = s.y + (at ? at.z - f.z : 0);
    o.img.setTexture(s.texture.key, s.frame.name).setOrigin(s.originX, s.originY).setFlip(s.flipX, s.flipY)
      .setScale(s.scaleX, s.scaleY).setRotation(s.rotation).setPosition(x, y).setTint(color)
      .setDepth((at?.z ?? f.z) - 0.25 - this.live.length * 0.001).setVisible(true).setAlpha(alpha);
    Object.assign(o, { at: this.scene.time.now, ms, alpha });
    this.live.push(o);
    return o;
  }

  // `n` of them, one every `gap` ms, as she moves out from under them.
  trail(view, n, opts = {}, gap = 30) {
    const f = view?.f ?? view?.fighter;
    for (let i = 0; i < n; i++) {
      this.scene.time.delayedCall(i * gap, () => { if (view.sprite?.active) this.drop(view, { ...opts, dx: -(f.facing || 1) * i * 6 }); });
    }
  }

  update() {
    const now = this.scene.time.now;
    this.live = this.live.filter((o) => {
      const u = (now - o.at) / o.ms;
      if (u < 1) { o.img.setAlpha(o.alpha * (1 - u) ** 1.3); return true; }
      o.img.setVisible(false); this.pool.push(o);
      return false;
    });
  }
}
