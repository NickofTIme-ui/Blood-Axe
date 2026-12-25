// The music follows the fight (core/MusicFlow.js, the nodes in core/Music.js): up fast when foes
// are near, settling a few seconds after, dipped under executions; other tracks as recorded.
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { SOUND_FEEL } from '../src/config/soundFeel.js';
import { SETTINGS } from '../src/config/settings.js';
import { MusicFlow } from '../src/core/MusicFlow.js';
import { playMusic, playCue, stopMusic, setMusicMood, dipMusic, toggleMute, currentMusic } from '../src/core/Music.js';
const M = SOUND_FEEL.music;
globalThis.location ??= { search: '' };

// when
let mood = null, dips = 0, track = 'cliffs';
const foes = [];
const scene = { world: { events: new EventBus() }, stageData: { music: 'cliffs' }, players: [{ alive: true, x: 1000 }], stage: { livingFoes: () => foes } };
const flow = new MusicFlow(scene, { mood: (m) => { mood = m; }, dip: () => { dips++; }, track: () => track });
flow.update(16); assert.equal(mood, 'calm', 'a walk to begin with');
foes.push({ x: 1000 + M.reach + 50 }); flow.update(16); assert.equal(mood, 'calm', 'a man a long way off');
foes[0].x = 1500; foes[0].hang = 20; flow.update(16); assert.equal(mood, 'calm', 'one still up in the branches');
foes[0].hang = 0; flow.update(16); assert.equal(mood, 'fight');
foes.length = 0; flow.update(M.holdMs - 100); assert.equal(mood, 'fight', 'the gap between two waves');
scene.paused = true; flow.update(60000); assert.equal(mood, 'fight', 'paused'); scene.paused = false;
flow.update(200); assert.equal(mood, 'calm');
foes.push({ x: 1100, dummy: true }); flow.update(16); assert.equal(mood, 'calm', 'straw men'); foes.length = 0;
for (const k of ['boss', 'sanctuary', 'sentence', 'clear']) { track = k; flow.update(16); assert.equal(mood, 'open', k); mood = null; }
track = 'cliffs';
for (const k of ['cutawayOn', 'birthrightActive', 'tallyUp', 'leaving']) { scene[k] = true; flow.update(16); assert.equal(mood, 'open', k); scene[k] = false; }
scene.stage.sentence = { running: true }; flow.update(16); assert.equal(mood, 'open'); scene.stage.sentence = null;
for (const [b, n] of [[{ type: 'seize' }, 0], [{ type: 'slit' }, 1], [{ type: 'chainHit' }, 1], [{ type: 'chainHit', last: true }, 2], [{ type: 'stab' }, 3]]) { scene.world.events.emit('finisherBeat', b); assert.equal(dips, n, b.type); }

// the nodes: a chain of its own per track, never the sound's own volume
const param = (value) => ({ value, log: [], cancelScheduledValues(t) { this.log = this.log.filter((e) => e.t < t); }, setValueAtTime(v, t) { this.value = v; this.log.push({ set: v, t }); }, setTargetAtTime(v, t, tau) { this.log.push({ v, t, tau }); } });
const node = (kind) => ({ kind, to: [], connect(n) { this.to.push(n); return n; }, disconnect() { this.to = []; } });
const out = node('master');
const ctx = { currentTime: 10, createBiquadFilter: () => ({ ...node('filter'), frequency: param(350), Q: param(1) }), createGain: () => ({ ...node('gain'), gain: param(1) }) };
const made = [];
const steps = new Set();
const game = { events: { on: (k, f) => steps.add(f), off: (k, f) => steps.delete(f) } };
const add = (key) => {
  const s = { key, manager: { context: ctx, destination: out }, pannerNode: node('pan'), volume: 0, on: {}, once(k, f) { this.on[k] = f; }, play(c) { this.volume = c.volume; }, destroy() { this.on.destroy?.(); } };
  s.pannerNode.connect(out); made.push(s); return s;
};
const arena = { game, cache: { audio: { exists: () => true } }, sound: { add, locked: false } };
const chain = (s) => { const f = s.pannerNode.to[0]; return { f, level: f.to[0], dip: f.to[0].to[0] }; };

playMusic(arena, 'cliffs', { fadeIn: 0 });
const s = made[0], c = chain(s), v0 = s.volume;
assert.equal(s.pannerNode.to.length, 1); assert.equal(c.f.type, 'lowpass'); assert.equal(c.dip.to[0], out, 'ends at the master, where the near-death muffle listens');
setMusicMood('calm'); assert.equal(c.f.frequency.value, M.calm.hz, 'just begun: starts in its mood'); assert.equal(c.level.gain.value, M.calm.level);
setMusicMood('fight'); const up = c.f.frequency.log.at(-1); assert.equal(up.v, M.fight.hz); assert.equal(c.level.gain.log.at(-1).v, M.fight.level);
const n = c.f.frequency.log.length; setMusicMood('fight'); assert.equal(c.f.frequency.log.length, n, 'asked again: nothing to do');
ctx.currentTime = 20; setMusicMood('calm'); const down = c.f.frequency.log.at(-1);
assert(down.tau > up.tau * 3, 'up quickly, back over seconds'); assert(M.calm.ms >= 3000 && M.calm.hz < 5000 && M.calm.level < 1 && M.fight.level >= 1);
dipMusic(); let g = c.dip.gain.log; assert.equal(g.length, 2); assert.equal(g[0].v, M.dip.level); assert.equal(g[1].v, 1); assert(g[1].t > g[0].t);
ctx.currentTime = 20.1; dipMusic(); g = c.dip.gain.log; assert.equal(g.filter((e) => e.v === 1).length, 1, 'two at once: one comeback'); assert.equal(g.at(-1).v, 1);
assert.equal(s.volume, v0, 'none of it touches the volume');
toggleMute(); assert.equal(s.volume, 0); toggleMute(); assert.equal(s.volume, v0, 'mute and back');
// a scene that takes over the same track opens it up; a new one comes in as recorded
playMusic(arena, 'cliffs'); assert.equal(c.f.frequency.log.at(-1).v, M.open.hz);
setMusicMood('calm'); playMusic(arena, 'boss', { fadeIn: 0 }); const b = chain(made[1]);
assert.equal(b.f.frequency.value, M.open.hz); assert.equal(b.level.gain.value, 1);
playCue(arena, 'sentence'); assert.equal(chain(made[2]).f.frequency.value, M.open.hz);
stopMusic(arena); assert.equal(currentMusic(), null); setMusicMood('fight'); dipMusic(); // (silence: nothing to do)
s.destroy(); assert.equal(c.f.to.length, 0, 'its nodes go with it');
// no Web Audio: it plays straight through
ctx.createBiquadFilter = undefined; playMusic(arena, 'caves', { fadeIn: 0 }); assert.equal(made.at(-1).pannerNode.to[0], out); setMusicMood('calm');
assert(SETTINGS.audio.music > 0);
console.log('Music flow: calm walk, fast up in a fight, slow settle, dips under executions, other tracks as recorded.');
