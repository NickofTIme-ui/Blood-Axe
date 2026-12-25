// HitRumble.js — The controller answers every blow: a tick or a thump as yours lands, a low knock
// as you're hit (numbers: config/rumbleFeel.js). View only: it hears 'hit' and writes nothing.
//
// Only the pad in the hands of the player it happened to: in two-player each hero has his own,
// online only this machine's hero counts, and allies (never one of the scene's `players`)
// shake nothing. PadShaker also carries the game's big shakes (ArenaScene.rumble), so a small
// one can never cut a big one short.

import { RUMBLE_FEEL } from '../config/rumbleFeel.js';

const weight = ([strong, weak]) => strong + weak * 0.5; // (the low motor is felt far more)

export class PadShaker {
  constructor(now = () => performance.now()) {
    this.now = now;
    this.pads = new Map(); // pad slot -> { until, weight } of the last shake
  }

  // Always plays: a big moment (it was asked for by name).
  big(pads, shake) { for (const p of pads) this.play(p, shake); }

  // Plays unless something as strong is running, or has only just stopped.
  small(pads, shake) {
    for (const p of pads) {
      const last = this.pads.get(p?.index);
      if (last && this.now() < last.until + RUMBLE_FEEL.restMs && weight(shake) <= last.weight) continue;
      this.play(p, shake);
    }
  }

  play(pad, shake) {
    if (!pad) return;
    const [strong, weak, ms] = shake;
    this.pads.set(pad.index, { until: this.now() + ms, weight: weight(shake) });
    try {
      pad.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak })?.catch?.(() => {});
    } catch { /* no rumble on this pad / browser */ }
  }
}

// The pads of the player on THIS machine who plays this hero (none: an ally, an enemy, the other
// side of an online game, or a player on the keyboard half).
export function padsOf(scene, f) {
  const s = scene.session;
  const seat = f ? (scene.players ?? []).indexOf(f) : -1;
  if (!s || seat < 0) return [];
  const device = s.net ? (f === scene.player ? s.sampler : null) : s.samplers?.[seat];
  return device?.getPads?.() ?? [];
}

const heavyMove = (m) => !!m?.knockdown || (m?.hitstop ?? 0) >= RUMBLE_FEEL.heavyHitstop;

export class HitRumble {
  constructor(scene, shaker) {
    scene.world.events.on('hit', (e) => {
      const R = RUMBLE_FEEL;
      const mine = padsOf(scene, e.attacker);
      if (mine.length && e.attacker !== e.defender) shaker.small(mine, heavyMove(e.move) ? R.hitHeavy : R.hitLight);
      const hurt = padsOf(scene, e.defender);
      if (hurt.length) {
        const big = heavyMove(e.move) || (e.damage ?? 0) >= (e.defender.stats.maxHealth ?? 100) * R.heavyShare;
        shaker.small(hurt, big ? R.hurtHeavy : R.hurtLight);
      }
    });
  }
}
