// packedFrames.js — Character sheets without the empty space (2027-01-02).
//
// Every pose of a fighter is painted in a cell big enough for his widest swing, so two thirds
// of each sheet was nothing at all, and a level held some 4 GB of sheets on the graphics card.
// Here each pose is cut down to what's painted and the poses are laid close together in a
// smaller sheet. The pixels are the same ones and land on the same spots: a frame still says
// it's as big as it was (the engine's own trimmed frames), so origins, scales and every
// coordinate measured in a pose hold as they did.
//
// Code that reads a pose's pixels must go by these (a packed frame's cutX / cutWidth are only
// its painted part): wholeW / wholeH for its size, drawWhole to put it on a canvas, and
// wholeUV for a shader that works in shares of the whole pose.

export const MARGIN = 6;     // empty px kept round each pose: shaders sway and feel about a few px past the paint
const GAP = 2;               // ...and between two poses' margins, so none shows in another's edge
const MAX_SIDE = 4096;       // no sheet wider than the weakest cards take
const FAINT = 2;             // alpha up to this can't be seen
const WORTH = 0.85;          // leave a sheet alone unless it gets at least this much smaller

// ---------------------------------------------------------------- reading a pose

export const wholeW = (fr) => (fr.pack ? fr.realWidth : fr.cutWidth);
export const wholeH = (fr) => (fr.pack ? fr.realHeight : fr.cutHeight);

// The pose, whole, at the canvas's 0, 0.
export function drawWhole(ctx, fr) {
  const x = fr.pack ? fr.x : 0; const y = fr.pack ? fr.y : 0;
  ctx.drawImage(fr.source.image, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, x, y, fr.cutWidth, fr.cutHeight);
}

// Where the whole pose's corners would be in its sheet: [u0, v0, u1, v1] (may run past its
// painted part, even off the sheet: for working out shares, not for reading there).
export function wholeUV(fr) {
  if (!fr.pack) return [fr.u0, fr.v0, fr.u1, fr.v1];
  const W = fr.source.width; const H = fr.source.height;
  const x = fr.cutX - fr.x; const y = fr.cutY - fr.y;
  return [x / W, y / H, (x + fr.realWidth) / W, (y + fr.realHeight) / H];
}

// What of the whole pose is really drawn, in shares of it: [left, top, right, bottom]. For a
// shade laid over a picture corner by corner (setTint / setAlpha with four values).
export function paintedShare(fr) {
  if (!fr?.pack) return [0, 0, 1, 1];
  return [fr.x / fr.realWidth, fr.y / fr.realHeight, (fr.x + fr.cutWidth) / fr.realWidth, (fr.y + fr.cutHeight) / fr.realHeight];
}

// ---------------------------------------------------------------- packing

// The painted box of a cell in RGBA pixels seen as 32-bit words: [x0, y0, x1, y1) or null.
export function paintedBox(px, W, cx, cy, cw, ch) {
  const on = (i) => (px[i] >>> 24) > FAINT;
  const row = (y) => { for (let i = (cy + y) * W + cx, e = i + cw; i < e; i++) if (on(i)) return true; return false; };
  let y0 = 0; while (y0 < ch && !row(y0)) y0++;
  if (y0 === ch) return null;
  let y1 = ch; while (!row(y1 - 1)) y1--;
  let x0 = cw; let x1 = 0;
  for (let y = y0; y < y1; y++) {
    const s = (cy + y) * W + cx;
    for (let x = 0; x < x0; x++) if (on(s + x)) { x0 = x; break; }
    for (let x = cw - 1; x >= x1; x--) if (on(s + x)) { x1 = x + 1; break; }
  }
  return [x0, y0, x1, y1];
}

// Lay boxes [{ w, h }] out in rows. Returns { w, h, at: [{ x, y }] } or null if they don't fit.
export function shelves(boxes, maxSide = MAX_SIDE) {
  const area = boxes.reduce((n, b) => n + (b.w + GAP) * (b.h + GAP), 0);
  const widest = boxes.reduce((n, b) => Math.max(n, b.w), 1);
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b].h - boxes[a].h || a - b);
  let best = null;
  for (const k of [1, 1.25, 1.5, 2, 3, 4]) { // (a few widths, the tightest kept)
    const W = Math.min(maxSide, Math.max(widest, Math.ceil(Math.sqrt(area) * k)));
    const at = []; let x = 0; let y = 0; let tall = 0; let right = 0;
    for (const i of order) {
      const b = boxes[i];
      if (x && x + b.w > W) { y += tall + GAP; x = 0; tall = 0; }
      at[i] = { x, y }; x += b.w + GAP; tall = Math.max(tall, b.h); right = Math.max(right, x - GAP);
    }
    const H = y + tall;
    if (right > maxSide || H > maxSide) continue;
    if (!best || right * H < best.w * best.h) best = { w: right, h: H, at };
  }
  return best;
}

// Pack a sheet's cells [{ x, y, w, h }]. Returns { canvas, cells: [{ x, y, w, h, ox, oy }] }
// (ox, oy: the painted part's place in the whole pose), or null when it isn't worth it.
export function packSheet(image, cells, margin = MARGIN) {
  const W = image.width; const H = image.height;
  if (!W || !H || !cells.length || cells.some((c) => [c.x, c.y, c.w, c.h].some((v) => v !== Math.floor(v)) || c.x + c.w > W || c.y + c.h > H)) return null;
  let src = image; let read = null;
  if (image.tagName !== 'CANVAS') {
    src = document.createElement('canvas'); src.width = W; src.height = H;
    read = src.getContext('2d', { willReadFrequently: true });
    read.drawImage(image, 0, 0);
  } else read = image.getContext('2d', { willReadFrequently: true });
  const px = new Uint32Array(read.getImageData(0, 0, W, H).data.buffer);
  const boxes = cells.map((c) => {
    const b = paintedBox(px, W, c.x, c.y, c.w, c.h);
    if (!b) return { ox: 0, oy: 0, w: 1, h: 1 }; // (an empty pose)
    const ox = Math.max(0, b[0] - margin); const oy = Math.max(0, b[1] - margin);
    return { ox, oy, w: Math.min(c.w, b[2] + margin) - ox, h: Math.min(c.h, b[3] + margin) - oy };
  });
  const lay = shelves(boxes);
  const free = () => { if (src !== image) src.width = src.height = 0; };
  if (!lay || lay.w * lay.h > W * H * WORTH) { free(); return null; }
  const canvas = document.createElement('canvas'); canvas.width = lay.w; canvas.height = lay.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const out = boxes.map((b, i) => {
    const c = cells[i]; const { x, y } = lay.at[i];
    ctx.drawImage(src, c.x + b.ox, c.y + b.oy, b.w, b.h, x, y, b.w, b.h);
    return { x, y, w: b.w, h: b.h, ox: b.ox, oy: b.oy };
  });
  free();
  return { canvas, cells: out };
}

// f0, f1... of a texture made from a packed sheet, each as big as the whole pose was.
export function addPacked(tex, cells, fw, fh) {
  cells.forEach((c, i) => {
    const fr = tex.add(`f${i}`, 0, c.x, c.y, c.w, c.h);
    if (!fr) return;
    fr.setTrim(fw, fh, c.ox, c.oy, c.w, c.h);
    // (the game asks a frame's width for the whole pose's)
    fr.width = fw; fr.height = fh;
    fr.halfWidth = Math.floor(fw / 2); fr.halfHeight = Math.floor(fh / 2);
    fr.centerX = Math.floor(fw / 2); fr.centerY = Math.floor(fh / 2);
    fr.pack = true;
  });
  return tex;
}

// A new texture from a sheet laid out `cols` to a row, packed when that's worth it. The sheet
// handed in is done with after.
export function addSheet(T, key, img, { frames, cols, fw, fh }, margin = MARGIN) {
  const cells = Array.from({ length: frames }, (_, i) => ({ x: (i % cols) * fw, y: Math.floor(i / cols) * fh, w: fw, h: fh }));
  let P = null;
  try { P = OFF() || typeof document === 'undefined' ? null : packSheet(img, cells, margin); } catch (err) { console.warn(`[pack] ${key}`, err); }
  if (P) {
    if (T.exists(key)) T.remove(key);
    if (img.tagName === 'IMG') img.removeAttribute('src'); else img.width = img.height = 0; // (view/packs.js dropTextures: its pixels go now, not some time later)
    return addPacked(T.addCanvas(key, P.canvas), P.cells, fw, fh);
  }
  const tex = T.exists(key) ? T.get(key) : T.addCanvas(key, img);
  cells.forEach((c, i) => tex.add(`f${i}`, 0, c.x, c.y, c.w, c.h));
  return tex;
}

// The same for a sheet already loaded as texture `key`: swapped for a packed one under the same
// name. (Called again on one already done: nothing happens.)
export function packTexture(T, key, sheet, margin = MARGIN) {
  const tex = T.get(key);
  return tex.has('f0') ? tex : addSheet(T, key, tex.getSourceImage(), sheet, margin);
}

// ?nopack in the address: whole sheets as before (to compare).
export const OFF = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('nopack');
