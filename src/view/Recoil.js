// Recoil.js — How a man's body takes having his blow turned (Nick, 2026-12-05: "when you
// block guys the animation they make is so low quality, they just shake frozen").
//
// Off a hero's GUARD (f.recoil.kind 'block', combat/CombatSystem.js REBOUND) his blade
// jars back off the steel: a jolt up his arms, a step back, his guard back up.
// Off a PARRY ('parry') it's worse: his weapon knocked wide, chest open, stumbling back
// two or three steps, then stood there dazed with his guard down (the counter opening),
// and only then pulling himself together.
//
// His painted recoil strip when he has one (data/enemyStrips.js `recoil`: 0 ready stance
// (the size), 1 jolted, 2 weapon knocked wide, 3 stumbling back, 4 dazed, guard down,
// 5 bringing his guard back up). Without it, his own frames stand in: the hit pose for
// the jolt, his walk played backwards for the stumble, his stance for the daze and his
// block pose for the guard coming back. The lean, the steps and the sway are drawn on top
// by the view either way. Cosmetic only (reads the sim, never writes it).

// the beats, in frames of the stagger
export const RECOIL = {
  parry: { jolt: 6, wide: 14, stumble: 26, settle: 8 },
  block: { jolt: 4, wide: 0, stumble: 11, settle: 6 },
};

// Where he is in it: { phase, t (0..1 through the phase), fr }
export function recoilBeat(f) {
  const r = f.recoil;
  if (!r || f.state !== 'stagger') return null;
  const B = RECOIL[r.kind] ?? RECOIL.block;
  const fr = f.fsm.frame;
  const total = Math.max(f.stunFrames ?? 20, B.stumble + B.settle);
  const at = (phase, from, to) => ({ phase, t: Math.max(0, Math.min(1, (fr - from) / Math.max(1, to - from))), fr, kind: r.kind, total });
  if (fr < B.jolt) return at('jolt', 0, B.jolt);
  if (fr < B.wide) return at('wide', B.jolt, B.wide);
  if (fr < B.stumble) return at('stumble', Math.max(B.jolt, B.wide), B.stumble);
  // (off a plain block he's not dazed: once he's caught his step his guard comes back up)
  if (r.kind === 'block') return at('settle', B.stumble, total);
  if (fr < total - B.settle) return at('dazed', B.stumble, total - B.settle);
  return at('settle', total - B.settle, total);
}

// The pose (a frame ref) for that beat. A = the view's animation set; walkFrames: his walk.
export function recoilCell(b, A) {
  const R = A.recoil?.frames;
  if (R) {
    switch (b.phase) {
      case 'jolt': return R[1];
      case 'wide': return R[2];
      case 'stumble': return R[3];
      case 'dazed': return R[4];
      default: return b.t < 0.5 ? R[5] : R[0];
    }
  }
  switch (b.phase) {
    case 'jolt':
    case 'wide': return A.hit.frames[0];
    case 'stumble': {
      // backpedalling: his walk run backwards, quick, short steps
      const W = A.walk?.frames;
      if (!W?.length) return A.hit.frames[0];
      const i = Math.floor(b.fr * 16 / 60);
      return W[(W.length * 8 - i) % W.length];
    }
    case 'dazed': return A.idle.frames[0];
    default: return (A.block ?? A.idle).frames[0];
  }
}

// The body on top: lean (degrees, + = forward), shove (px, + = forward), bob (px, + = down).
// painted: true when his recoil strip carries the lean already (gentler on top).
export function recoilBody(b, painted) {
  const k = painted ? 0.45 : 1;
  const P = b.kind === 'parry';
  const ease = (t) => 1 - (1 - t) ** 3;
  switch (b.phase) {
    case 'jolt': {
      // snapped back off the steel: hard, at once, a little overshoot
      const e = ease(b.t);
      return { lean: -(P ? 18 : 10) * k * (0.7 + 0.3 * e), shove: -(P ? 9 : 5) * e, bob: -1.5 * Math.sin(b.t * Math.PI) }; // (chest thrown open: 2026-12-18 overhaul)
    }
    case 'wide':
      return { lean: -18 * k + 4 * b.t, shove: -9 - 3 * b.t, bob: -1 };
    case 'stumble': {
      // a heavy step back on each stride: dip, catch himself, dip
      const steps = P ? 2 : 1;
      const s = Math.sin(b.t * Math.PI * steps);
      const lean = (P ? -11 : -6) * k * (1 - b.t * 0.6) + Math.abs(s) * 2.5;
      return { lean, shove: -(P ? 10 : 4) + b.t * (P ? 4 : 3), bob: Math.abs(s) * 3 };
    }
    case 'dazed': {
      // stood there, open: the weight rolling round his feet, head heavy
      const w = Math.sin(b.fr * 0.16);
      return { lean: -3 + w * 3.5, shove: -6 + w * 1.2, bob: 1 + Math.abs(Math.sin(b.fr * 0.08)) * 1.5 };
    }
    default: {
      // pulling himself together, back over his feet
      const e = ease(b.t);
      return { lean: (P ? -2 : -3) * (1 - e), shove: (P ? -6 : -1) * (1 - e), bob: 0 };
    }
  }
}

// A boss (or a man in a super-armoured swing) whose blow was blocked doesn't stop: he
// jolts where he stands and carries on. { lean, shove } or null.
export function joltBody(f, tick) {
  const j = f.jolt;
  if (!j) return null;
  const t = tick - j.at;
  if (t < 0 || t > 10) return null;
  const a = Math.exp(-t / 3) * Math.cos(t * 0.7);
  return { lean: -7 * a, shove: -4 * a };
}
