// Sounds sit where they happen: panned by their place on screen, faint when far off it; the
// menus and everything given no place stay in the middle at full level (core/SoundPlace.js).
import assert from 'node:assert/strict';
import { SOUND_FEEL } from '../src/config/soundFeel.js';
import { SETTINGS } from '../src/config/settings.js';
import { placeSound, shellSource, stampedeFrom } from '../src/core/SoundPlace.js';
import { playSfx, startLoop, landThud, playSplash } from '../src/core/Sfx.js';
import { voiceDeath } from '../src/core/Voices.js';

const P = SOUND_FEEL.place;
const played = [];
const hooks = {};
const view = { x: 1000, width: 960, centerX: 1480 };
const scene = {
  cameras: { main: { worldView: view } },
  cache: { audio: { exists: () => true } },
  sound: { locked: false, context: { createStereoPanner() {} }, play: (key, o) => played.push({ key, ...o }) },
};
const near = (a, b, why) => assert(Math.abs(a - b) < 1e-9, `${why}: ${a} vs ${b}`);

// pan
near(placeSound(scene, 1480).pan, 0, 'the middle of the screen');
near(placeSound(scene, 1000).pan, -P.maxPan, 'the left edge'); near(placeSound(scene, 1960).pan, P.maxPan, 'the right edge');
near(placeSound(scene, 9000).pan, P.maxPan, 'never past the maximum'); assert(P.maxPan <= 0.6);
assert(placeSound(scene, 1700).pan > 0 && placeSound(scene, 1700).pan < 0.4);
near(placeSound(scene, { x: 1960 }).pan, P.maxPan, 'an emitter is as good as a number');
for (const at of [undefined, null, {}, NaN]) assert.deepEqual(placeSound(scene, at), { pan: 0, gain: 1 });
// as loud at the edge as in the middle, through Phaser's stereo-fed panner (L = R in)
for (const x of [1480, 1700, 1960]) {
  const { pan, gain } = placeSound(scene, x), a = pan * Math.PI / 2;
  near(gain * Math.hypot(Math.cos(a), 1 + Math.sin(a)), Math.SQRT2, 'same power');
}
// distance: only well past the edge, down to the floor and no further
const mono = { ...scene, sound: { context: {} } };
near(placeSound(mono, 1960).gain, 1, 'full level at the edge'); near(placeSound(mono, 1960 + 90).gain, 1, 'and just past it');
const half = placeSound(mono, 1960 + 96 + 480).gain;
assert(half < 1 && half > P.far); near(placeSound(mono, 9000).gain, P.far, 'far off: faint, not silent');
near(placeSound(mono, 9000, 1).gain, 1, 'far: 1 keeps its level'); near(placeSound(mono, 1960).pan, 0, 'no stereo pan here: quietly none');

await new Promise((r) => setTimeout(r, 150)); // (the rate limits count from the page's own start)
// playSfx: volume, pitch and the rate limit are untouched; a sound with no place has no pan
const rnd = Math.random; Math.random = () => 0.5;
playSfx(scene, 'a', { volume: 0.5, pitch: -300, minGapMs: 0 });
assert.deepEqual(played.pop(), { key: 'a', volume: SETTINGS.audio.sfx * 0.5, detune: -300 });
playSfx(scene, 'b', { x: 1000, volume: 0.5, minGapMs: 30 }); near(played.pop().pan, -P.maxPan, 'panned');
playSfx(scene, 'b', { x: 1960, minGapMs: 30 }); assert.equal(played.length, 0, 'too soon after the last');
landThud(scene, false, { x: 1960 }); near(played.pop().pan, P.maxPan, 'a body part thuds where it lands');
playSplash({ ...scene, time: { delayedCall: (ms, fn) => fn() } }, 1000); assert(played.length === 3 && played.every((p) => p.pan === -P.maxPan)); played.length = 0;
voiceDeath(scene, { defender: { x: 1960, team: 'enemy', stats: { id: 'grunt' } } }); near(played.pop().pan, P.maxPan, 'his last cry comes from him');
Math.random = rnd;
// (a scene with no camera at all, as in the tests and before the first frame)
playSfx({ cache: scene.cache, sound: scene.sound }, 'c', { x: 5 }); assert.equal(played.pop().pan, undefined);

// a loop stays on what carries it, its fades still working
const tweens = [];
const snd = { volume: 0, pan: 0, isPlaying: true, play() {}, stop() { this.isPlaying = false; }, destroy() { this.dead = true; } };
const live = { ...scene, sound: { ...scene.sound, add: () => snd }, sys: { isActive: () => true },
  tweens: { add: (t) => { tweens.push(t); return t; }, killTweensOf() {} }, time: { delayedCall() {} },
  events: { on: (k, f) => { hooks[k] = f; }, once: (k, f) => { hooks[k] = f; }, off: (k, f) => { if (hooks[k] === f) delete hooks[k]; } } };
const bolt = { x: 1000 };
const h = startLoop(live, 'loop', { x: bolt, volume: 0.5 });
tweens[0].targets.volume = tweens[0].volume; hooks.postupdate();
near(snd.pan, -P.maxPan, 'starts at his hand'); const edge = snd.volume; assert(edge > 0);
bolt.x = 1960; hooks.postupdate(); near(snd.pan, P.maxPan, 'crosses with the bolt'); near(snd.volume, edge, 'same level across');
bolt.x = 9000; hooks.postupdate(); near(snd.volume, edge * P.far, 'and off into the distance');
h.stop(100); tweens.at(-1).onComplete(); assert(snd.dead && !hooks.postupdate && !hooks.shutdown, 'let go of');

// who loosed it, where it breaks out
const post = { kind: 'archers', tag: 'a', x: 2000 };
const st = { ...scene, stage: { props: [{ kind: 'archers', tag: 'a', x: 5000 }, post, { kind: 'archers', tag: 'b', x: 1480 }, { kind: 'archers', tag: 'a', x: 1480, broken: true }] } };
assert.equal(shellSource(st, { look: 'arrows', silence: 'a' }), post); assert.equal(shellSource(st, { look: 'stones' }), undefined);
assert.equal(stampedeFrom({ dir: 1, x0: 10, x1: 90 }), 10); assert.equal(stampedeFrom({ dir: -1, x0: 10, x1: 90 }), 90);
console.log('Sound places: pan by the screen, level steady across it, faint far off, menus centred, loops follow.');
