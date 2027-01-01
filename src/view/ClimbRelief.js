// ClimbRelief.js — The raised rock of the climbs (Hollow Mountain's lift shaft, spur and broken
// gallery; the Iron Gates' gatehouse steps; the Shattered Ascent's battery), so a step reads as ground you climb onto and not
// as a slab stood on end (Nick, 2026-12-25: "stacked flat slabs"). View only: the blocks, and
// where you can stand, are exactly as they were.
//
// Nothing is drawn by hand here: every picture is baked once per block out of the level's own
// paintings.
//   top      the section's own floor carried up onto the ledge, laid flat as the lane is
//            (view/floorDepth.js), in place of a sheet of dirt or a wall of brick stretched to
//            fit. It darkens under whatever stands over it (the wall behind, a higher step
//            beside it), and crumbles away along an edge with a drop past it
//   front    the painted rock or masonry, bulging and falling back every hundred px or so, dark
//            under the lip and toward the foot; the mine's is shored with its own pit props, the
//            gatehouse's steps out in a course of dressed stone half way down a tall face
//   shade    the shadow the step throws on the lower ground beside it, and along its foot
import { SETTINGS } from '../config/settings.js';
import { DEPTH } from './depths.js';
import { LEVEL_ART } from '../data/levelArt.js';
import { artKey } from './levelArt.js';
import { layFlat } from './floorDepth.js';
import { wobble } from './placeNoise.js';

const R = 2; // (baked at the game's 2x drawing)
const LANE = SETTINGS.world.floorTop - 50; // the street's back edge on screen

const hash2 = (i, k) => wobble(i, k * 0.37);
const noise2 = (t, k) => { const i = Math.floor(t); const f = t - i; const e = f * f * (3 - 2 * f); return hash2(i, k) * (1 - e) + hash2(i + 1, k) * e; };
// The paintings each level's climbs are made of (its art names): the floor (else the section's
// own, else the level's), the face, and the broken coping along its edges.
const KIT = {
  mine: { front: 'surf-rock_front', lip: 'surf-ledge_lip' },
  gates: { front: 'surf-rock_front', lip: 'surf-ledge_lip' },
  ascent: { floor: 'tile-siege_floor', front: 'surf-siege_front', lip: 'surf-siege_lip' }, // (the battery's earth rampart)
};
export const hasRelief = (theme) => !!KIT[theme];
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const grad = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [t, a] of stops) g.addColorStop(t, a); return g; };

// Which painting the floor here is, and how big it's drawn (as StageView lays it).
function floorArt(view, x) {
  const T = view.scene.textures;
  const sec = view.stage.sections.find((s) => x >= s.x0 && x < s.x1);
  const key = [KIT[view.theme].floor && artKey(view.theme, KIT[view.theme].floor), `ground-${sec?.ground}`, artKey(view.theme, 'ground')].find((k) => T.exists(k));
  return key && T.get(key).getSourceImage();
}

// how far above (+) or below (-) the block the ground just past its end is (deepest of three places down it)
function stepAt(view, b, x) {
  const at = [b.z0 + 2, (b.z0 + b.z1) / 2, b.z1 - 2].map((z) => view.terrain.groundAt(x, z));
  return { up: Math.max(...at) - b.top, down: Math.max(0, b.top - Math.min(...at)) };
}

function bakeTop(view, b, w, h) {
  const img = floorArt(view, (b.x0 + b.x1) / 2);
  if (!img) return null;
  // the whole depth of the lane first, laid flat, then the stretch of it this ledge has
  const H = SETTINGS.height - LANE; const lane = canvas(w * R, H * R); const l = lane.getContext('2d');
  const tw = img.width * (H / img.height) * R;
  // (slid along: the ledge isn't the floor under it lifted up, stone for stone)
  for (let x = -(((b.x0 + 311) * R) % tw); x < lane.width; x += tw) l.drawImage(img, Math.floor(x), 0, Math.ceil(tw) + 1, lane.height);
  layFlat(lane, view.theme);
  const cv = canvas(w * R, h * R); const c = cv.getContext('2d');
  c.drawImage(lane, 0, -(b.z0 - LANE) * R);
  lane.width = lane.height = 0;
  // nearer the light than the floor below it: up a shade, most along the front where you land
  // (the mine by its torches; the gatehouse's pale flags under the dim the rest of its floor lies in)
  const lit = view.mine ? 1 : 0.3; const warm = view.mine ? '255,214,164' : '255,226,200';
  if (!view.mine) { c.fillStyle = 'rgba(16,13,16,0.34)'; c.fillRect(0, 0, cv.width, cv.height); }
  c.globalCompositeOperation = 'soft-light';
  c.fillStyle = grad(c, 0, 0, 0, cv.height, [[0, `rgba(${warm},0)`], [0.4, `rgba(${warm},${0.42 * lit})`], [1, `rgba(${warm},${0.75 * lit})`]]);
  c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'source-over';
  // in the shadow of the wall behind it
  const earth = view.theme === 'ascent'; // (the battery stands in the open: no wall behind, and its dirt is trodden into the road's)
  const back = Math.min((earth ? 24 : 58) * R, cv.height * 0.5);
  c.fillStyle = grad(c, 0, 0, 0, back, [[0, 'rgba(4,4,7,0.72)'], [0.35, 'rgba(4,4,7,0.34)'], [1, 'rgba(4,4,7,0)']]);
  c.fillRect(0, 0, cv.width, back);
  for (const side of [0, 1]) {
    const { up, down } = stepAt(view, b, side ? b.x1 + 6 : b.x0 - 6);
    const X = (d) => (side ? cv.width - d : d);
    if (up > 20) { // a higher step beside it: its shadow, dark in the corner
      const d = Math.min(w * 0.6, 26 + up * 0.6) * R;
      c.fillStyle = grad(c, X(0), 0, X(d), 0, [[0, `rgba(3,3,6,${earth ? 0.5 : 0.78})`], [0.3, `rgba(3,3,6,${earth ? 0.2 : 0.42})`], [1, 'rgba(3,3,6,0)']]);
      c.fillRect(side ? cv.width - d : 0, 0, d, cv.height);
    } else if (down > 20) { // a drop: the ground turns down and breaks off
      const d = 22 * R;
      c.fillStyle = grad(c, X(0), 0, X(d), 0, [[0, 'rgba(3,3,6,0.6)'], [1, 'rgba(3,3,6,0)']]);
      c.fillRect(side ? cv.width - d : 0, 0, d, cv.height);
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
      const bite = earth ? 12 : 9; // (trodden earth slumps further than rock breaks)
      const edge = []; for (let y = 0; y <= cv.height + 8; y += 8) edge.push([X((noise2(y / (26 * R), b.x0 + side * 7) * bite + hash2(y, b.x0) * 2) * R), y]);
      c.beginPath(); c.moveTo(X(-4), -4);
      for (const [ex, ey] of edge) c.lineTo(ex, ey);
      c.lineTo(X(-4), cv.height + 8); c.closePath(); c.fill();
      c.globalCompositeOperation = 'source-over';
      // (the battery: its broken earth edge caught by the light where you step up onto it, not
      // darkened into the road below: Nick 2027-01-01 "you cant tell this is a step up". The
      // road beside it takes the step's shadow instead: drawRelief)
      if (earth) {
        c.globalCompositeOperation = 'source-atop';
        const rim = (width, color) => { c.lineWidth = width * R; c.strokeStyle = color; c.beginPath(); edge.forEach(([ex, ey], i) => (i ? c.lineTo(ex, ey) : c.moveTo(ex, ey))); c.stroke(); };
        rim(20, 'rgba(226,214,190,0.14)'); rim(9, 'rgba(232,222,200,0.24)'); rim(3.5, 'rgba(238,228,206,0.36)');
        c.globalCompositeOperation = 'source-over';
      }
      kerb(view, c, b, side, w, h);
    }
  }
  // its far edge runs up broken against the wall, not along a ruler
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
  c.beginPath(); c.moveTo(-4, -4);
  for (let x = 0; x <= cv.width + 8; x += 6) c.lineTo(x, (noise2(x / (34 * R), b.x0 + 31) * 11 + hash2(x, b.x0 + 5) * 3) * R);
  c.lineTo(cv.width + 8, -4); c.closePath(); c.fill();
  if (earth) { c.fillStyle = grad(c, 0, 0, 0, 46 * R, [[0, '#000'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, cv.width, 46 * R); }
  c.globalCompositeOperation = 'source-over';
  return cv;
}

// The broken stones of the ledge's own coping, laid small down that edge, their teeth outward.
function kerb(view, c, b, side, w, h) {
  const T = view.scene.textures; const key = artKey(view.theme, KIT[view.theme].lip);
  if (!T.exists(key) || view.theme === 'ascent') return; // (the battery's parapet of logs, turned on its side, stood there like a ladder: its earth just breaks off)
  const img = T.get(key).getSourceImage(); const k = 0.13 * R * Math.min(1, w / 110); const len = img.width * k; const tall = img.height * k;
  // (turned on its side: its foot lies in on the ledge, and there it melts into the floor, a
  // stone at a time, or it stood as a ruled strip down the edge)
  const strip = canvas(tall, h * R); const k2 = strip.getContext('2d');
  k2.save();
  if (side) k2.transform(0, 1, -1, 0, strip.width, 0); else k2.transform(0, 1, 1, 0, 0, 0);
  for (let x = -((b.x0 * 1.3 + side * 90) % 200) * R; x < h * R; x += len * 0.98) k2.drawImage(img, x, 0, len, tall);
  k2.restore();
  k2.globalCompositeOperation = 'source-atop'; k2.fillStyle = 'rgba(8,7,9,0.3)'; k2.fillRect(0, 0, strip.width, strip.height); // (as dim as the floor it edges)
  k2.globalCompositeOperation = 'destination-in';
  const m = canvas(strip.width, strip.height); const q = m.getContext('2d');
  for (let y = 0; y < m.height; y += 2) {
    const reach = tall * (0.45 + 0.5 * noise2(y / (15 * R), b.x0 + side * 11)); const X = (d) => (side ? m.width - d : d);
    q.fillStyle = grad(q, X(reach * 0.55), 0, X(reach), 0, [[0, '#000'], [1, 'rgba(0,0,0,0)']]); q.fillRect(0, y, m.width, 2);
  }
  k2.drawImage(m, 0, 0);
  c.drawImage(strip, side ? Math.round(w * R) - strip.width : 0, 0);
}

function bakeFront(view, b, w, h, over) {
  const T = view.scene.textures; const key = artKey(view.theme, KIT[view.theme].front);
  if (!T.exists(key)) return null;
  const img = T.get(key).getSourceImage(); const conf = LEVEL_ART[view.theme].surfaces[KIT[view.theme].front.slice(5)];
  const cv = canvas(w * R, h * R); const c = cv.getContext('2d');
  const s = (conf.px * R) / img.height; const tw = img.width * s; const th = img.height * s;
  for (let y = 0; y < cv.height; y += th) for (let x = -((b.x0 * R) % tw); x < cv.width; x += tw) c.drawImage(img, x, y, tw + 1, th + 1);
  // its relief: it stands out and falls back along its length, lit on one flank, dark on the other
  const step = 104 + (b.x0 % 37);
  for (let x = -((b.x0 * 1.7) % step); x < w; x += step) {
    const at = (x + hash2(Math.round(x), b.x0) * 30) * R; const half = step * 0.5 * R;
    c.globalCompositeOperation = 'soft-light';
    c.fillStyle = grad(c, at, 0, at + half, 0, [[0, 'rgba(255,206,150,0)'], [0.5, 'rgba(255,206,150,0.55)'], [1, 'rgba(255,206,150,0)']]);
    c.fillRect(at, 0, half, cv.height);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = grad(c, at + half, 0, at + half * 2, 0, [[0, 'rgba(2,3,6,0)'], [0.55, 'rgba(2,3,6,0.42)'], [1, 'rgba(2,3,6,0)']]);
    c.fillRect(at + half, 0, half, cv.height);
  }
  // under the lip it overhangs, and away down toward the foot (or into the drop)
  c.fillStyle = grad(c, 0, 0, 0, Math.min(cv.height, 34 * R), [[0, 'rgba(2,3,6,0.7)'], [0.4, 'rgba(2,3,6,0.3)'], [1, 'rgba(2,3,6,0)']]);
  c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = grad(c, 0, cv.height * (over ? 0.25 : 0.55), 0, cv.height, [[0, 'rgba(2,3,6,0)'], [1, `rgba(2,3,6,${over ? 0.98 : 0.38})`]]);
  c.fillRect(0, 0, cv.width, cv.height);
  if (over) { // (over a drop it goes out into the dark, not down to a ruled foot)
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = grad(c, 0, cv.height * 0.62, 0, cv.height, [[0, 'rgba(0,0,0,0)'], [1, '#000']]); c.fillRect(0, 0, cv.width, cv.height);
    c.globalCompositeOperation = 'source-over';
  }
  if (view.mine && !over) shoring(T, c, b, w, h);
  else if (view.theme === 'gates' && h >= 110) course(T, c, view.theme, b, w, h);
  return cv;
}

// The mine's own way of holding a face up: squared pit props set against it under a waling beam
// (assets/env/mine/timber_bridge.png), each throwing its shadow on the rock.
function shoring(T, c, b, w, h) {
  const key = artKey('mine', 'timber_bridge');
  if (!T.exists(key) || w < 70 || h < 50) return;
  const img = T.get(key).getSourceImage();
  const beam = (x, y, len, thick, angle, dark) => {
    const cut = Math.min(img.width * 0.62, (len / thick) * img.height); // (a length of it, its grain unstretched)
    const from = (0.04 + 0.3 * hash2(Math.round(x), b.x0 + 3)) * img.width;
    c.save(); c.translate(x * R, y * R); c.rotate(angle);
    c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(-2 * R, 3 * R, len * R + 6 * R, thick * R);
    c.drawImage(img, from, 0, cut, img.height, 0, 0, len * R, thick * R);
    c.fillStyle = `rgba(6,5,6,${dark})`; c.fillRect(0, 0, len * R, thick * R);
    c.restore();
  };
  const n = Math.max(2, Math.round(w / 92)); const foot = Math.min(h, b.top + 2);
  for (let i = 0; i < n; i++) {
    const x = w * ((i + 0.5) / n) + (hash2(i, b.x0) - 0.5) * 16; const lean = (hash2(i, b.x0 + 9) - 0.5) * 0.09;
    beam(x + 6, 20, foot - 20, 15, Math.PI / 2 + lean, 0.05);
  }
  beam(5, 13 + hash2(1, b.x0) * 3, w - 10, 14, (hash2(2, b.x0) - 0.5) * 0.02, 0);
}

// A tall masonry face steps out half way down in a course of broken dressed stone (the ledge
// kit's own coping), with its shadow on the wall under it.
function course(T, c, theme, b, w, h) {
  const key = artKey(theme, 'surf-ledge_lip');
  if (!T.exists(key)) return;
  const img = T.get(key).getSourceImage(); const s = 0.19 * R; const y = h * 0.56 * R;
  c.fillStyle = grad(c, 0, y, 0, y + 30 * R, [[0, 'rgba(2,2,4,0.75)'], [1, 'rgba(2,2,4,0)']]);
  c.fillRect(0, y, c.canvas.width, 30 * R);
  for (let x = -((b.x0 * 2.3) % (img.width * s)); x < c.canvas.width; x += img.width * s) c.drawImage(img, x, y - img.height * s * 0.7, img.width * s, img.height * s);
}

function bakeShade(across) {
  const c = canvas(128, 128); const g = c.getContext('2d'); const d = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const t = across ? x / 127 : 1 - y / 127; const u = across ? y / 127 : x / 127;
    const ends = Math.min(1, Math.min(u, 1 - u) * 9);
    d.data[(y * 128 + x) * 4 + 3] = 210 * t * t * t * ends * ends * (3 - 2 * ends);
  }
  g.putImageData(d, 0, 0);
  return c;
}

const baked = (scene, key, make) => { const T = scene.textures; if (T.exists(key)) return key; const cv = make(); if (!cv) return null; T.addCanvas(key, cv); return key; };

// The block's top and front, in pictures of their own. `v` is TerrainView's record of it; false
// when the paintings aren't in (it's drawn as it was). A block of these never moves.
export function drawRelief(view, v, x0, x1, yTop0, yTop1, depthDown, over) {
  const s = view.scene; const { b } = v;
  const w = b.x1 - b.x0; const h = yTop1 - yTop0; const id = `relief-${view.stage.data.id}-${b.id}`;
  if (!baked(s, `${id}-top`, () => bakeTop(view, b, w, h)) || !baked(s, `${id}-front`, () => bakeFront(view, b, w, depthDown, over))) return false;
  if (!v.relief) {
    v.relief = [s.add.image(0, 0, `${id}-top`), s.add.image(0, 0, `${id}-front`)].map((i) => i.setOrigin(0).setScale(1 / R));
    v.shades = [];
    const shade = (x, y, sw, sh, across, flip, depth) => v.shades.push(s.add.image(x, y, baked(s, across ? 'relief-shade-x' : 'relief-shade-y', () => bakeShade(across)))
      .setOrigin(0).setDisplaySize(sw, sh).setFlipX(flip).setDepth(depth));
    for (const side of [0, 1]) { // (on the floor beside it; a lower step beside it has it baked in; not by the battery's earth, whose end melts into the road)
      const x = side ? b.x1 + 6 : b.x0 - 6;
      // (the battery's earth too, now: without it the step up onto it melted into the road, Nick 2027-01-01)
      if (b.top < 30 || Math.abs(view.terrain.groundAt(x, (b.z0 + b.z1) / 2)) > 1) continue;
      const d = 30 + b.top * 0.5;
      shade(side ? b.x1 - 2 : b.x0 - d + 2, b.z0 - 24, d, b.z1 - b.z0 + 40, true, !!side, DEPTH.floor + 3);
      if (view.theme === 'ascent') shade(side ? b.x1 - 2 : b.x0 - d * 0.45 + 2, b.z0 - 24, d * 0.45, b.z1 - b.z0 + 40, true, !!side, DEPTH.floor + 3); // (darker right at its foot: the earth is pale as the road)
    }
    if (!over) shade(b.x0 - 14, b.z1 - 1, w + 28, 26, false, false, DEPTH.floor + 3);
  }
  v.relief[0].setPosition(x0, yTop0).setDepth(b.z0 - 0.6).setVisible(true);
  v.relief[1].setPosition(x0, yTop1).setDepth(b.z1 + 0.4).setTint(view.theme === 'ascent' ? 0xa8b0ae : LEVEL_ART[view.theme].surfaces.rock_front.tint ?? 0xffffff).setVisible(true);
  return true;
}
