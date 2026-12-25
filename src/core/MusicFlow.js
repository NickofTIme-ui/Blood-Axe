// MusicFlow.js — The music follows the fight: opened up and fuller while there are men to fight,
// settling back, a little muffled, a few seconds after the last of them (config/soundFeel.js
// music; the nodes are core/Music.js's). Only ever the level's own looped track: a boss's theme,
// the sanctuary, a sentence, the story's scenes and the menus play as recorded.
// View only: it reads the fight and writes nothing.

import { SOUND_FEEL } from '../config/soundFeel.js';
import { currentMusic, setMusicMood, dipMusic } from './Music.js';

const M = SOUND_FEEL.music;

// the beats of an execution (combat/Finisher.js) the music gets out of the way of
const DIPS = new Set(['slit', 'stab', 'kick', 'sever', 'boot']);

// A living foe near enough to a hero to be in it (not one still up in the branches, waiting at
// his post, or a straw man)
export function fighting(scene) {
  const heroes = (scene.players ?? []).filter((p) => p.alive);
  return (scene.stage?.livingFoes?.() ?? []).some((f) => !f.dummy && !(f.hang > 0)
    && heroes.some((p) => Math.abs(p.x - f.x) <= M.reach));
}

export class MusicFlow {
  constructor(scene, { mood = setMusicMood, dip = dipMusic, track = currentMusic } = {}) {
    this.scene = scene; this.setMood = mood; this.dip = dip; this.track = track;
    this.quiet = Infinity; // ms since the last foe was near
    scene.world.events.on('finisherBeat', (b) => { if (DIPS.has(b.type) || (b.type === 'chainHit' && b.last)) this.dip(); });
  }

  // Is the level's own track on, with nothing else going on that the music belongs to?
  ours() {
    const s = this.scene, st = s.stage, D = s.stageData ?? {};
    return this.track() === (D.music ?? 'battle') && !D.practice
      && !s.leaving && !s.cutawayOn && !s.tallyUp && !s.birthrightActive && !st?.sentence?.running;
  }

  update(delta) {
    if (this.scene.paused) return;
    this.quiet = fighting(this.scene) ? 0 : this.quiet + delta;
    this.setMood(!this.ours() ? 'open' : this.quiet < M.holdMs ? 'fight' : 'calm');
  }
}
