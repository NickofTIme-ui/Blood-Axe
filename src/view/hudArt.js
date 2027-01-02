// hudArt.js — The hero's HUD: one forged-iron and bronze piece holding his face, the crimson
// health, the sapphire magic, the party's coins and the potion belt (Nick's own design with
// Gemini, 2027-01-02: "yes make it crimson red, its one slot but with items you purchase you
// unlock more"; no stamina bar and no name on it, by his call).
//
// assets/ui/hud-chassis.png is the painting cut into layers by tools/cut-gemini-hud.py, which
// prints the PARTS table below. Drawn back to front: the dark glass, the glowing fill cropped
// to the value, then the iron with holes where they show through. Every belt socket is painted
// LOCKED (chains and padlock); an open one is laid over it once the slot is bought.
//
// Textures are built at renderScale x so they land 1:1 on the full-resolution canvas (razor
// sharp) and are shown at 1 / renderScale. scenes/HUDScene.js puts it on screen.
//
// Also here: the small canvas helpers the other iron is cut with (view/ironBars.js and more),
// and HUD_SRC, the older painted bars those are cut from.

export const HUD_SRC = 'assets/ui/hud-source.png';
export const CHASSIS_SRC = 'assets/ui/hud-chassis.png';

// name: [x, y, w, h in the sheet, x, y in the frame] (tools/cut-gemini-hud.py)
const PARTS = {
  frame: [0, 0, 1364, 518, 0, 0],
  health: [0, 520, 728, 72, 487, 119],
  healthEmpty: [0, 594, 728, 72, 487, 119],
  magic: [0, 668, 646, 53, 488, 242],
  magicEmpty: [648, 668, 646, 53, 488, 242],
  open: [0, 723, 135, 133, 470, 352],
  coin: [137, 723, 94, 94, 85, 372],
};
const SCALE = 0.205;             // world px to a sheet px: the whole piece ends just short of a boss's bar
const LEAD = { health: 28, magic: 25 };  // how much of each fill's left end is under the emblem's star
const TAIL = 5;                  // ...and of its right end under the iron
const SOCKET = 157.9;            // from one belt socket to the next
// Without the purse and belt (my partner's, online, the training yard): the iron cut along its
// own edges, just under the face and the magic bar.
const SHORT = [[0, 0], [0, 359], [9, 360], [38, 357], [86, 357], [98, 351], [154, 352], [184, 368], [214, 352], [272, 351], [280, 356],
  [356, 360], [366, 356], [394, 370], [402, 346], [416, 328], [436, 338], [443, 323], [480, 321], [486, 343], [500, 344], [532, 332],
  [560, 321], [588, 327], [618, 314], [1090, 314], [1112, 326], [1364, 326], [1364, 0]];

export const HUD_ART = {}; // filled by buildHudArt (world px, from the piece's top left corner)

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// Smooth downscale in halving steps (keeps the fine detail crisp).
export function shrink(src, w, h) {
  let cur = src;
  while (cur.width / 2 > w && cur.height / 2 > h) {
    const n = canvas(cur.width / 2, cur.height / 2);
    const nx = n.getContext('2d');
    nx.imageSmoothingQuality = 'high';
    nx.drawImage(cur, 0, 0, n.width, n.height);
    cur = n;
  }
  const out = canvas(w, h);
  const ox = out.getContext('2d');
  ox.imageSmoothingQuality = 'high';
  ox.drawImage(cur, 0, 0, out.width, out.height);
  return out;
}

// Black background -> transparent, flood-filled from the edges (dark metal inside stays).
export function keyBlack(c) {
  const x = c.getContext('2d', { willReadFrequently: true });
  const img = x.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const W = c.width;
  const H = c.height;
  const dark = (p) => d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2] < 42;
  const seen = new Uint8Array(W * H);
  const stack = [];
  const push = (p) => { if (!seen[p] && dark(p)) { seen[p] = 1; stack.push(p); } };
  for (let i = 0; i < W; i++) { push(i); push((H - 1) * W + i); }
  for (let i = 0; i < H; i++) { push(i * W); push(i * W + W - 1); }
  while (stack.length) {
    const p = stack.pop();
    const px = p % W;
    if (px > 0) push(p - 1);
    if (px < W - 1) push(p + 1);
    if (p >= W) push(p - W);
    if (p < W * (H - 1)) push(p + W);
  }
  for (let p = 0; p < W * H; p++) {
    if (seen[p]) d[p * 4 + 3] = 0;
    else {
      // soften the dark fringe left by the flood fill
      const lum = d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2];
      if (lum < 90) d[p * 4 + 3] = Math.min(255, lum * 3);
    }
  }
  x.putImageData(img, 0, 0);
}

export function buildHudArt(scene, renderScale = 2) {
  if (!scene.textures.exists('hud-chassis')) return false;
  const src = scene.textures.get('hud-chassis').getSourceImage();
  const s = SCALE, k = renderScale;
  const put = (key, cv) => {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    scene.textures.addCanvas(key, cv);
    return key;
  };
  // a piece of the sheet (x, y, w, h in the sheet), at the screen's own resolution
  const cut = (x, y, w, h, shape) => {
    const c = canvas(w, h), g = c.getContext('2d');
    if (shape) { g.beginPath(); shape.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.clip(); }
    g.drawImage(src, x, y, w, h, 0, 0, w, h);
    return shrink(c, w * s * k, h * s * k);
  };
  const part = (name) => cut(...PARTS[name].slice(0, 4));
  const at = (name) => ({ x: PARTS[name][4] * s, y: PARTS[name][5] * s });
  const [, , fw, fh] = PARTS.frame;
  Object.assign(HUD_ART, {
    texScale: 1 / k, // what to setScale() the images by
    width: fw * s, height: fh * s, shortHeight: 370 * s,
    frame: put('hud-frame', part('frame')),
    short: put('hud-frame-short', cut(0, 0, fw, 372, SHORT)),
    face: { x: 184 * s, y: 186.5 * s, size: 274 * s },        // the window his portrait looks out of
    coin: { key: put('hud-coin', part('coin')), x: 132 * s, y: 419 * s },
    coins: { x: 246 * s, y: 419 * s, w: 122 * s },            // the count, centred on the bare plaque
    tray: { right: 1118 * s },
    open: put('hud-slot-open', part('open')),
    lock: put('hud-slot-lock', cut(PARTS.open[4] + Math.round(SOCKET), PARTS.open[5], PARTS.open[2], PARTS.open[3])),
    slot: (i) => ({ x: (PARTS.open[4] + PARTS.open[2] / 2 + SOCKET * i) * s, y: (PARTS.open[5] + PARTS.open[3] / 2) * s }),
    slotSize: PARTS.open[2] * s,
    bars: {},
  });
  for (const name of ['health', 'magic']) {
    const fill = part(name), lead = LEAD[name] * s * k;
    HUD_ART.bars[name] = {
      fill: put(`hud-${name}-fill`, fill), track: put(`hud-${name}-track`, part(`${name}Empty`)), ...at(name),
      // (texture px, for cropping: the value runs from `lead` over `w`)
      lead, w: fill.width - lead - TAIL * s * k, h: fill.height,
    };
  }
  return true;
}
