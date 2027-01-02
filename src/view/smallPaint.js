// smallPaint.js — Paintings shown far smaller than they're painted, made smooth (2027-01-02).
//
// A brazier painted 900 px tall and shown 110 px tall has eight painted pixels for every one on
// the screen, and the graphics card only ever looks at four of them: the rest are skipped, a
// different few each time the view moves, so fine detail came out gritty and crawled as you
// walked. Here such a painting's copy ON THE GRAPHICS CARD is scaled down properly once, to a
// little over the size it's shown at. The painting itself, and its size to the game, stay as they
// were: nothing that places, cuts or reads it can tell. It is also less for the card to hold.
//
// If a picture turns up bigger than that (a closer look, another scene), its copy is made again
// at the size that needs, before it's seen soft. View only, WebGL. ?nosmooth turns it off.

const FROM = 1.9;     // painted pixels to a screen pixel before it's worth doing
const KEEP = 1.35;    // ...and how many are kept: room to spare, so it stays crisp
const EVERY = 6;      // how often what's on show is looked over (pictures)
const SMALLEST = 48;  // leave tiny pictures be (px)
// fighters and people have sheets of their own (view/packedFrames.js); letters are never touched
const NOT = /^(enemy-|hero-|ulric|spr-|impale-|execution-|burn-|blade-|blood|gore|gut-|living-|load-|__|hud|portrait)/;

// The size to keep of a painting `w` x `h` whose largest showing is `shown` screen px per
// painted px. null: leave it whole.
export function keptSize(w, h, shown) {
  if (!(shown > 0) || Math.min(w, h) < SMALLEST || 1 / shown < FROM) return null;
  const k = Math.min(1, shown * KEEP);
  let W = Math.max(8, Math.round(w * k)); const H = Math.max(8, Math.round(h * k));
  const two = (n) => (n & (n - 1)) === 0;
  if (two(W) && two(H)) W++; // (a power-of-two picture is made to repeat, and its far edge shows at the near one)
  return [W, H];
}

// halved and halved again, then the rest of the way: every painted pixel counts
function shrink(img, W, H) {
  let src = img; let w = img.width; let h = img.height;
  const make = (cw, ch) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, w, h, 0, 0, cw, ch);
    if (src !== img) src.width = src.height = 0;
    src = c; w = cw; h = ch;
  };
  while (w > W * 2 && h > H * 2) make(Math.max(W, Math.ceil(w / 2)), Math.max(H, Math.ceil(h / 2)));
  make(W, H);
  return src;
}

export class SmallPaint {
  constructor(game) {
    this.game = game;
    this.r = game.renderer;
    this.on = this.r?.type === Phaser.WEBGL && !new URLSearchParams(location.search).has('nosmooth');
    this.done = new Map();  // key -> { source, shown, gl } (kept from level to level)
    this.queue = [];
    this.n = 0;
  }

  // the largest every painting is being shown, over every scene that's up
  look() {
    const most = new Map();
    const see = (o, k) => {
      if (Array.isArray(o.list)) { const s = k * Math.max(Math.abs(o.scaleX ?? 1), Math.abs(o.scaleY ?? 1)); for (const c of o.list) see(c, s); return; }
      const key = o.texture?.key;
      if (!key || !o.frame || NOT.test(key)) return;
      // (anything but a plain picture, a strip that repeats or a cut-up mesh, counts as full size)
      const s = o.type === 'Image' || o.type === 'Sprite' ? k * Math.max(Math.abs(o.scaleX), Math.abs(o.scaleY)) : Infinity;
      if (!(most.get(key) >= s)) most.set(key, s);
      if (o.type === 'TileSprite' && o.displayTexture?.key) most.set(o.displayTexture.key, Infinity);
    };
    for (const scene of this.game.scene.getScenes(true)) {
      const z = scene.baseZoom ?? scene.cameras?.main?.zoomX ?? 1; // (a level's own zoom: KEEP covers the camera pushing in on a blow)
      for (const o of scene.children?.list ?? []) see(o, z);
    }
    return most;
  }

  // Whole pictures with nothing else cut from them.
  plain(tex) { return tex && tex.source.length === 1 && tex.frameTotal <= 1 && tex.source[0].image && !tex.source[0].isGLTexture && !tex.source[0].isRenderTexture; }

  upload(source, img) {
    const r = this.r; const old = source.glTexture;
    source.glTexture = r.createTextureFromSource(img, img.width, img.height, source.scaleMode, false);
    if (old) r.deleteTexture(old);
    return source.glTexture;
  }

  fit(key, shown) {
    const T = this.game.textures;
    if (!T.exists(key)) return;
    const tex = T.get(key); const source = tex.source[0];
    const was = this.done.get(key);
    try {
      const size = keptSize(source.width, source.height, shown);
      if (!size) {
        if (was?.source === source && source.glTexture === was.gl) this.upload(source, source.image); // (shown big now: the whole of it again)
        this.done.delete(key);
        return;
      }
      const gl = this.upload(source, shrink(source.image, ...size));
      this.done.set(key, { source, shown, gl });
    } catch (err) { console.warn(`[smallPaint] ${key}`, err); }
  }

  // Every picture. now: everything at once (the level is only just coming up)
  update(now = false) {
    if (!this.on) return;
    if (!now && ++this.n % EVERY) { this.next(); return; }
    const level = this.game.scene.isActive('Arena'); // (only a level's scenery is made smaller; growing back is for any scene)
    const T = this.game.textures;
    const waiting = new Set(this.queue.map((q) => q[0]));
    for (const [key, shown] of this.look()) {
      const was = this.done.get(key);
      const source = T.exists(key) ? T.get(key).source[0] : null;
      if (!source) { this.done.delete(key); continue; }
      if (was?.source === source && was.gl === source.glTexture) { // (still the copy made here)
        if (shown > was.shown * 1.2) this.fit(key, shown * 1.3); // (seen closer: at once, with room to come closer yet)
        continue;
      }
      if (!level || waiting.has(key) || 1 / shown < FROM || !this.plain(T.get(key))) continue;
      this.queue.push([key, shown]);
    }
    if (now) { while (this.queue.length) this.next(); } else this.next();
  }

  // one a picture, so nothing ever waits on it
  next() { const q = this.queue.shift(); if (q) this.fit(...q); }
}

// One for the whole game: every scene's pictures are watched from the first level on.
export function smallPaint(game) {
  if (!game.smallPaint) { game.smallPaint = new SmallPaint(game); game.events.on('poststep', () => game.smallPaint.update()); }
  return game.smallPaint;
}
