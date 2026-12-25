// SoundPlace.js — Where a sound is, as heard from the camera (numbers: config/soundFeel.js).
// Two players on one screen share the camera, so everyone hears the same side; online each
// machine has its own. View only.

import { SOUND_FEEL } from '../config/soundFeel.js';

const CENTRE = { pan: 0, gain: 1 };

// at: a number (world x) or anything with an x. far: the share of its level left when it is a
// long way off (1 = never quieter, for sounds that already count the distance themselves).
export function placeSound(scene, at, far = SOUND_FEEL.place.far) {
  const x = typeof at === 'number' ? at : at?.x;
  const view = scene.cameras?.main?.worldView;
  if (!Number.isFinite(x) || !(view?.width > 0)) return CENTRE;
  const P = SOUND_FEEL.place;
  const off = (x - (view.x + view.width / 2)) / view.width; // in screens: 0.5 = the edge
  const out = Math.max(0, Math.abs(off) - 0.5 - P.edge) / P.fade;
  let gain = 1 - (1 - far) * Math.min(1, out);
  // (no stereo pan in this browser: only the distance is heard)
  if (!scene.sound?.context?.createStereoPanner) return { pan: 0, gain };
  const pan = Math.max(-1, Math.min(1, off * 2)) * P.maxPan;
  // Phaser feeds the panner a stereo signal, and that folds the far side into the near one: up
  // to 2.6 dB louder at 0.6. Taken off again, so a sound is as loud at the edge as in the middle.
  gain /= Math.sqrt(1 + Math.sin(Math.abs(pan) * Math.PI / 2));
  return { pan, gain };
}

// The middle of a platform, bridge or barred way.
export const blockMid = (b) => (b ? (b.x0 + b.x1) / 2 : undefined);

// Where a stampede (or a runaway cart) breaks out: its door, else the end it runs from.
export const stampedeFrom = (hz) => hz.door?.x ?? ((hz.dir ?? 1) > 0 ? hz.x0 : hz.x1);

// Who loosed a volley or threw a stone: the bowmen's post or the catapult that a hazard is
// silenced by, the nearest one to the screen. None standing (a stone from nowhere): no place.
export function shellSource(scene, hz) {
  const mid = scene.cameras?.main?.worldView?.centerX ?? 0;
  const kind = hz.look === 'arrows' ? 'archers' : 'catapult';
  let best;
  for (const p of scene.stage?.props ?? []) {
    if (p.kind !== kind || p.broken || (hz.silence && p.tag !== hz.silence)) continue;
    if (!best || Math.abs(p.x - mid) < Math.abs(best.x - mid)) best = p;
  }
  return best;
}
