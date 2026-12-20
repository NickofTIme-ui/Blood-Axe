// GuardPose.js — How a HERO'S BODY takes a blow on his guard, a parry, a broken guard and a
// primed riposte (the 2026-12-18 block/parry overhaul). view/StripHeroView.js lays this on
// top of the painted frame: { lean (deg, + = forward), push (px, + = forward), bob (px, + =
// down), sx, sy (squash), tint, glow: { color, strength } }. View only; the moments it
// reacts to come from view/GuardFX.js, the numbers' homes are config/guardFeel.js.
//
//   brace    a blow on the guard: squashed down onto planted feet, rocked back off it,
//            springing back (Rurik: heavy and planted; the Mage: rocked further, lighter;
//            Vexa: a quick, light give)
//   strain   guard held with stamina low: a fine tremble that grows as it drains
//   parry    the window open: a cold steel rim light; caught: a hard snap back into stance
//   broken   guard caved: thrown back off his heels, a red flash, a reeling sway
//   riposte  primed: a warm gold rim that throbs, the cue that the next strike is a crit

import { GUARD } from '../config/guardFeel.js';

const V = GUARD.vfx;
const BRACE = {
  warrior: { squash: 0.07, lean: 4, push: 3, ms: 190 },
  mage:    { squash: 0.04, lean: 7, push: 5, ms: 230 },
  rogue:   { squash: 0.04, lean: 5, push: 4, ms: 150 },
};

export function guardPose(fx, f, now) {
  const out = { lean: 0, push: 0, bob: 0, sx: 1, sy: 1, tint: null, glow: null };
  if (!fx) return out;
  const st = f.state;
  const B = BRACE[f.stats.id] ?? BRACE.warrior;

  // BRACE: the last blow on the guard
  const h = fx.lastGuardHit(f);
  if (h && h.kind === 'hero' && (st === 'block' || st === 'parry')) {
    const t = (now - h.at) / B.ms;
    if (t >= 0 && t < 1) {
      const hit = Math.exp(-t * 4.5) * Math.cos(t * Math.PI * 1.6);
      out.sx *= 1 + B.squash * hit;
      out.sy *= 1 - B.squash * hit;
      out.bob += 3 * hit;
      out.lean -= B.lean * hit;
      out.push -= B.push * hit;
    }
  }

  // STRAIN: low stamina, guard up
  const ratio = f.stamina / Math.max(1, f.stats.maxStamina);
  if ((st === 'block' || st === 'parry') && ratio < GUARD.strainBelow) {
    const k = 1 - ratio / GUARD.strainBelow; // 0 at the line, 1 empty
    out.lean += (Math.random() - 0.5) * (0.8 + 2.2 * k);
    out.push += (Math.random() - 0.5) * (0.6 + 1.4 * k);
    out.glow = { color: V.strainHot, strength: 0.6 + 1.4 * k * (0.6 + 0.4 * Math.sin(now / 60)) };
  }

  // PARRY WINDOW: a cold rim light along him for as long as it's open
  if (st === 'parry' && f.parryActive) {
    const began = fx.parryBegan(f) ?? now;
    const t = Math.min(1, (now - began) / 120);
    out.glow = { color: f.stats.id === 'mage' ? V.ward : V.steelCold, strength: 1.7 - 0.9 * t };
    out.sy *= 1 - 0.02 * (1 - t); // (the guard snapped up: a small tuck)
  }

  // GUARD BROKEN: reeling
  if (st === 'guardBreak') {
    const at = fx.brokeAt(f);
    const t = at == null ? 1 : (now - at) / 1000;
    const throwBack = Math.exp(-t * 6);
    out.lean += -14 * throwBack + Math.sin(t * 9) * 4 * Math.max(0.25, 1 - t);
    out.push += -8 * throwBack;
    out.sy *= 1 - 0.05 * throwBack * Math.cos(t * 30);
    out.sx *= 1 + 0.04 * throwBack * Math.cos(t * 30);
    if (t < 0.12) out.tint = 0xff6a5a;          // the red flash
    out.glow = { color: 0xff3a20, strength: 1.8 * throwBack };
  }

  // RIPOSTE PRIMED: the warm gold rim, throbbing
  if (fx.ripostePrimed(f) && st !== 'guardBreak') {
    out.glow = { color: V.riposteGold, strength: 1.1 + 1.1 * (0.5 + 0.5 * Math.sin(now / 70)) };
  }
  return out;
}

// The rim light on a sprite (WebGL preFX glow; nothing on the canvas renderer). Taken off
// again as soon as it's not wanted, so a hero only pays for it while it shows.
export function rimGlow(sprite, glow) {
  const fx = sprite.preFX;
  if (!fx) return;
  if (glow && glow.strength > 0.05) {
    if (!sprite.guardGlow) sprite.guardGlow = fx.addGlow(glow.color, 2, 0, false, 0.1, 10);
    sprite.guardGlow.color = glow.color;
    sprite.guardGlow.outerStrength = glow.strength * (V.glowScale ?? 1);
  } else if (sprite.guardGlow) {
    fx.remove(sprite.guardGlow);
    sprite.guardGlow = null;
  }
}
