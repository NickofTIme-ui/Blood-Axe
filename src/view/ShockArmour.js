// ShockArmour.js — lightning through plate (Nick, 28 November 2026: "when the mage hits them
// with electric you see them light up like an antenna ... the lighting coursing through the
// armor"). A man in metal struck by a shock blow (move.cut 'shock': the Mage's bolts, his
// storm, Thunder Staff, comet...) has his steel go white-blue and arcs crawl over the plates
// for a moment, flickering, while the rest of him goes cold and dark.
//
// Drawn from his own painted frame: the steel in it (grey, not too dark: low saturation,
// some light) is found once per frame and kept as a glow mask plus a scatter of points on
// the metal; the arcs are jagged runs from point to nearby point, so they hug the armour.
// CombatSystem stamps f.shockedAt on the hit; SpriteEnemyView calls draw() every frame.

// (Phaser is the global from index.html, as in the other views)

// the enemies whose sheets are painted in metal (data/enemyStrips.js ids)
export const METAL = new Set(['ironclad', 'warden5', 'crownguard', 'arbalest', 'siegeguard', 'warlord', 'king', 'forgemaster']);
export const SHOCK = { frames: 48 }; // how long the armour stays live after a shock blow

const cache = new Map(); // `${texture}:${frame}` -> { key, pts }

function metalOf(scene, sprite) {
  const tex = sprite.texture.key; const fr = sprite.frame;
  const id = `${tex}:${fr.name}`;
  let m = cache.get(id);
  if (m) return m;
  const src = fr.source.image;
  const w = fr.cutWidth; const h = fr.cutHeight;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, fr.cutX, fr.cutY, w, h, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h); const d = img.data;
  const pts = [];
  for (let p = 0, i = 0; p < w * h; p++, i += 4) {
    const a = d[i + 3];
    let v = 0;
    if (a > 0) {
      const r = d[i]; const gg = d[i + 1]; const b = d[i + 2];
      const mx = Math.max(r, gg, b); const mn = Math.min(r, gg, b);
      const sat = (mx - mn) / Math.max(1, mx); const lum = mx / 255;
      v = Math.max(0, Math.min(1, (0.5 - sat) / 0.3)) * Math.max(0, Math.min(1, (lum - 0.12) / 0.35));
    }
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(v * 255);
    if (v > 0.45 && (p * 2654435761 >>> 0) % 23 === 0) pts.push(p % w, (p / w) | 0);
  }
  g.putImageData(img, 0, 0);
  const key = `shockmask-${cache.size}`;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, c);
  m = { key, pts, w, h };
  cache.set(id, m);
  return m;
}

export class ShockArmour {
  constructor(scene) {
    this.scene = scene;
    this.glow = scene.add.image(0, 0, '__WHITE').setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    this.arcs = scene.add.graphics().setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    this.seed = 1;
  }

  hide() { this.glow.setVisible(false); this.arcs.setVisible(false); this.bloom?.setVisible(false); }

  // s: his sprite, as just placed for this frame; age: frames since the shock landed
  draw(s, age, tick) {
    if (!s.visible || s.alpha <= 0) { this.hide(); return false; }
    const m = metalOf(this.scene, s);
    const k = 1 - age / SHOCK.frames;            // fading out
    const flick = 0.55 + 0.45 * Math.sin(tick * 1.9) * Math.sin(tick * 0.7 + 1);
    s.setTint(0x7088c8);                         // the man goes cold under it
    // the steel itself lit, glowing blue-white
    this.glow.setTexture(m.key).setVisible(true)
      .setOrigin(s.originX, s.originY).setPosition(s.x, s.y).setScale(s.scaleX, s.scaleY).setAngle(s.angle)
      .setDepth(s.depth + 0.05).setTint(0xb8dcff).setAlpha(Math.min(1, (0.8 + 0.6 * flick) * k));
    // (and a second, softer pass a hair larger: the light bleeds off the plate edges)
    (this.bloom ??= this.scene.add.image(0, 0, '__WHITE').setBlendMode(Phaser.BlendModes.ADD)).setTexture(m.key).setVisible(true)
      .setOrigin(s.originX, s.originY).setPosition(s.x, s.y).setScale(s.scaleX * 1.03, s.scaleY * 1.03).setAngle(s.angle)
      .setDepth(s.depth + 0.04).setTint(0x3c78ff).setAlpha(0.5 * flick * k);
    // the arcs: new paths every couple of frames (the crawl), point to near point over the plate
    const pts = m.pts;
    const g = this.arcs.clear().setVisible(true).setDepth(s.depth + 0.06);
    if (pts.length < 8) return true;
    if (tick % 2 === 0) this.seed = (tick * 7919 + pts.length) >>> 0;
    let r = this.seed;
    const rnd = () => { r = (r * 1103515245 + 12345) >>> 0; return r / 4294967296; };
    const n = pts.length / 2;
    const ox = s.originX * m.w; const oy = s.originY * m.h;
    const ca = Math.cos(s.rotation); const sa = Math.sin(s.rotation);
    const toWorld = (px, py) => {
      const lx = (px - ox) * s.scaleX; const ly = (py - oy) * s.scaleY;
      return [s.x + lx * ca - ly * sa, s.y + lx * sa + ly * ca];
    };
    const reach = 110 * Math.abs(s.scaleY) * (m.h / 480) + 10; // (about a hand-span to an arm's length, on screen)
    const chains = Math.round(5 + 9 * k);
    for (let c = 0; c < chains; c++) {
      let i = Math.floor(rnd() * n);
      let [x, y] = toWorld(pts[i * 2], pts[i * 2 + 1]);
      for (let hop = 0; hop < 3; hop++) {
        let j = i; let tx = x; let ty = y;
        for (let t = 0; t < 30; t++) {
          j = Math.floor(rnd() * n);
          [tx, ty] = toWorld(pts[j * 2], pts[j * 2 + 1]);
          const dd = Math.abs(tx - x) + Math.abs(ty - y);
          if (dd > reach * 0.25 && dd < reach) break;
        }
        const path = jag(x, y, tx, ty, rnd);
        g.lineStyle(9, 0x2a60ff, 0.3 * k).strokePoints(path);
        g.lineStyle(4, 0x8cc4ff, 0.85 * k).strokePoints(path);
        g.lineStyle(1.5, 0xffffff, k).strokePoints(path);
        i = j; x = tx; y = ty;
      }
    }
    return true;
  }

  destroy() { this.glow.destroy(); this.arcs.destroy(); this.bloom?.destroy(); }
}

// a jagged run from a to b (midpoint displacement)
function jag(x0, y0, x1, y1, rnd) {
  let pts = [{ x: x0, y: y0 }, { x: x1, y: y1 }];
  for (let d = 0; d < 4; d++) {
    const q = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]; const b = pts[i + 1];
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; const o = (rnd() - 0.5) * 0.6 * L;
      q.push({ x: (a.x + b.x) / 2 - (b.y - a.y) / L * o, y: (a.y + b.y) / 2 + (b.x - a.x) / L * o }, b);
    }
    pts = q;
  }
  return pts;
}
