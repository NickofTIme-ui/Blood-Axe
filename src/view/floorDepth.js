// floorDepth.js — Makes a floor painting lie down. The pavings are painted seen from above,
// the same size of stone all the way up, so the lane read as a wall behind the men's feet.
// Baked once per section (view/StageView.js fadedGround), it costs nothing while playing:
//
//   rows    stones at the back of the lane are squeezed flat, those near the camera open up.
//           Only up and down: sideways they keep their place, so nothing slides under a boot
//   air     the back of the lane goes soft and cool into the level's haze
//   light   the stretch where the fighting is gets a little warm light, so men read against it

export const LAY = { back: 0.66, front: 1.24 }; // how tall a stone is drawn, back edge and front edge

const AIR = {
  village: ['58,40,44', '255,168,104'], wood: ['44,60,68', '188,210,214'], gallows: ['44,60,68', '188,210,214'],
  mine: ['40,34,36', '255,184,120'], ascent: ['112,126,138', '236,236,232'], gates: ['50,44,54', '244,206,176'], keep: ['46,38,60', '214,196,255'],
};

// Where in the painting (0 back .. 1 front) the row at t of the way down is read from.
// Stones grow evenly from LAY.back to LAY.front, and both edges stay where they were.
export function rowAt(t) {
  const { back: a, front: b } = LAY;
  // the reading speed is 1 / size; summed up and scaled so that rowAt(1) = 1
  return Math.log(1 + (b / a - 1) * t) / Math.log(b / a);
}

export function layFlat(cv, theme) {
  const w = cv.width; const h = cv.height;
  const c = cv.getContext('2d');
  const from = document.createElement('canvas'); from.width = w; from.height = h;
  from.getContext('2d').drawImage(cv, 0, 0);
  c.clearRect(0, 0, w, h);
  c.imageSmoothingQuality = 'high';
  const step = 2;
  for (let y = 0; y < h; y += step) {
    const a = rowAt(y / h) * h; const b = rowAt(Math.min(1, (y + step) / h)) * h;
    c.drawImage(from, 0, a, w, Math.max(0.5, b - a), 0, y, w, step);
  }
  from.width = from.height = 0; // (give the memory back now)
  const [air, light] = AIR[theme] ?? AIR.gates;
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const g = c.createLinearGradient(0, 0, 0, h * 0.5);
  g.addColorStop(0, `rgba(${air},0.5)`); g.addColorStop(0.45, `rgba(${air},0.24)`); g.addColorStop(1, `rgba(${air},0)`);
  c.fillStyle = g; c.fillRect(0, 0, w, h * 0.5);
  c.globalCompositeOperation = 'soft-light';
  const l = c.createLinearGradient(0, h * 0.25, 0, h);
  l.addColorStop(0, `rgba(${light},0)`); l.addColorStop(0.45, `rgba(${light},0.3)`); l.addColorStop(1, `rgba(${light},0.12)`);
  c.fillStyle = l; c.fillRect(0, h * 0.25, w, h * 0.75);
  c.restore();
}
