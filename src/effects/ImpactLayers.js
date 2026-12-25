// ImpactLayers.js — What a blow throws off, in layers, each on its own clock. View only.
//
//   1  the cut      one thin painted spark lying along the line of the cut, on the side of him
//                   the blade came in by, gone in 2 to 3 ticks even while the two stand frozen.
//                   A heavy blow's is longer and throws the guard's painted burst of embers
//                   and two or three short slivers after it. (Slivers on a light cut too
//                   crossed the wound like matchsticks; before that it was a big gold star
//                   over the wound that outlasted the freeze: Nick, round 2.)
//   2  the puff     blood haze off flesh, stone dust off iron and big bodies: slow, soft, lazy
//   3  the bits     lit chips off armour (or the floor under a heavy blow) that arc, bounce,
//                   cool from orange to dark and lie where they land for a while
//   4  the mark     blood stays on the floor (effects/Gore.js); the chips are the iron's mark
//
// The pieces fly through GuardFX's own bits (gravity, floor, fade). Magic brings its own show.

import { ATLAS_KEY } from '../view/GuardFX.js';

const rand = (a, b) => a + Math.random() * (b - a);
const HOT = [0xfffdf0, 0xffe6b0, 0xffc070];
const ICE = [0xdce8ff, 0x9ab8ff, 0xb070ff];
const SPARK_TINT = { rogue: 0xffd2dc };

// How much of each layer a blow earns.
export function layersFor(e) {
  const m = e.move ?? {};
  const w = Math.min(1, 0.25 + (e.damage ?? 0) / 60 + (m.hitstop ?? 0) / 40 + (e.crit ? 0.2 : 0) + (e.superCrit ? 0.4 : 0));
  const st = e.defender?.stats ?? {};
  const iron = !!(st.machine || st.armorTint || (st.armor ?? 0) > 0 || (st.body?.h ?? 0) >= 124);
  const heavy = w > 0.6 || !!m.knockdown;
  const big = !!m.knockdown || (m.hitstop ?? 0) >= 12 || !!e.crit || !!e.superCrit; // (earns the bigger spark)
  return {
    sparks: big ? Math.round(1 + 2 * w) : 0, puff: m.noBlood ? 0 : heavy ? 3 : 1, blood: !st.machine,
    big,
    chips: iron ? Math.round(2 + 4 * w) : heavy ? 3 : 0, iron, heavy, w,
  };
}

// The way the edge is travelling as it meets the man, in screen radians: square to the arm of
// the swing (move.smear, the arc the blade is drawn along) where it reaches (x, y), leaning the
// way the blow goes. Moves without an arc: a stab, a boot or an arrow flat, a chop steep,
// Vexa's cuts down, up and across by turns.
const TURNS = { light1: 0.7, light2: -0.65, light3: 0.2, light4: -1.1, viper: -0.15, dive: 1.1, airAttack: 0.8 };
export function cutAngle(e) {
  const m = e.move ?? {}; const a = e.attacker;
  const dir = e.dir || 1;
  const flat = (up) => Math.atan2(Math.sin(up), Math.cos(up) * dir);
  const arc = m.smear?.arc;
  if (arc && a && e.kind !== 'projectile') {
    const dx = Math.max(1, (e.x - a.x) * dir - (m.smear.cx ?? 0));
    const dy = (e.z - e.h) - (a.z - a.h - (m.smear.cy ?? 60));
    const lo = Math.min(...arc); const hi = Math.max(...arc);
    const th = Math.max(lo, Math.min(hi, Math.atan2(dy, dx) * 180 / Math.PI)) * Math.PI / 180;
    const way = Math.sign(arc[1] - arc[0]) || 1;
    return Math.atan2(Math.cos(th) * way, (-Math.sin(th) * way + 0.55) * dir);
  }
  if (m.cut === 'chop') return flat(1.1);
  return flat(m.cut === 'slash' ? TURNS[a?.state] ?? 0.5 : 0);
}

// Where the spark sits: at the height of the blow (kept under the face) on the side of him the
// blade came in by, never on his middle, where the wound and the blood are.
export function entryPoint(e) {
  const d = e.defender; const dir = e.dir || 1;
  const w = d?.stats?.body?.w ?? 40; const H = d?.stats?.body?.h ?? 100;
  const x = d ? (dir > 0 ? Math.min(e.x, d.x - w * 0.34) : Math.max(e.x, d.x + w * 0.34)) : e.x;
  const h = d ? Math.min(e.h, (d.h ?? 0) + H * 0.7) : e.h;
  return { x, y: e.z - h };
}

// How long a spark is up, in game ticks (and never past that in real time either, so slow
// motion can't hold it over the wound), and how much of it shows `t` ticks in.
export const SPARK_TICKS = { light: 3, heavy: 5 };
export function sparkAt(t, ticks) {
  if (t < 0 || t >= ticks) return null;
  const u = t / ticks;
  return { len: 0.72 + 0.28 * Math.min(1, t / 1.5), thick: 1 - 0.6 * u, alpha: 1 - 0.65 * u * u };
}

// The painted streak (props2 fx_hits: it's painted climbing to the right) laid level, once, so
// it can be turned to any angle and drawn thin.
const LINE = 'fx-cutline';
const STREAK_LEAN = 0.73;
function lineTex(scene) {
  const T = scene.textures;
  if (T.exists(LINE)) return true;
  if (!T.exists('fx-streak')) return false;
  const src = T.get('fx-streak').getSourceImage();
  const c = document.createElement('canvas');
  const len = Math.hypot(src.width, src.height);
  c.width = Math.round(len); c.height = Math.round(len * 0.36);
  const g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2); g.rotate(STREAK_LEAN);
  g.drawImage(src, -src.width / 2, -src.height / 2);
  T.addCanvas(LINE, c).setFilter(Phaser.Textures.FilterMode.LINEAR);
  return true;
}

export class ImpactLayers {
  constructor(scene) { this.scene = scene; this.last = -1e9; this.n = 0; this.lines = []; this.pool = []; }

  // A thin painted spark along a cut at (x, y). len: px from end to end; ticks: how long.
  line(x, y, angle, { len = 50, thick = 1, tint = 0xffffff, ticks = SPARK_TICKS.light, depth = 0, alpha = 0.95 } = {}) {
    if (!lineTex(this.scene)) return;
    this.put({ key: LINE, frame: undefined, x, y, angle, ticks, depth, alpha, tint, sx: len, sy: len * 0.24 * thick, slide: len * 0.12, add: true, ox: 0.5 });
  }

  // The guard's painted burst (view/GuardFX.js) thrown along the blow, for a heavy one.
  burst(x, y, angle, { size = 60, ticks = SPARK_TICKS.heavy, depth = 0, tint = 0xffffff } = {}) {
    if (!this.scene.guardFX?.painted) return;
    this.put({ key: ATLAS_KEY, frame: 'block2', x, y, angle, ticks, depth, alpha: 0.8, tint, sx: size, sy: size, slide: size * 0.15, add: false, ox: 0.17 });
  }

  put(o) {
    const img = this.pool.pop() ?? this.scene.add.image(0, 0, o.key, o.frame);
    img.setTexture(o.key, o.frame).setOrigin(o.ox, 0.5).setDepth(o.depth).setTint(o.tint).setRotation(o.angle)
      .setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setVisible(true);
    this.lines.push({ ...o, img, at: this.scene.world.frame, ms: this.scene.time.now });
    this.draw(this.lines.at(-1), 0);
  }

  draw(l, t) {
    const F = sparkAt(t, l.ticks);
    if (!F) return false;
    l.img.setPosition(l.x + Math.cos(l.angle) * l.slide * t, l.y + Math.sin(l.angle) * l.slide * t)
      .setDisplaySize(l.sx * F.len, l.sy * F.thick).setAlpha(l.alpha * F.alpha);
    return true;
  }

  update() {
    const now = this.scene.world.frame; const ms = this.scene.time.now;
    this.lines = this.lines.filter((l) => {
      if (this.draw(l, Math.max(now - l.at, (ms - l.ms) * 0.06))) return true;
      l.img.setVisible(false); this.pool.push(l.img);
      return false;
    });
  }

  hit(e) {
    const G = this.scene.guardFX;
    if (!G || !e.defender || e.move?.cut === 'fire') return;
    const now = this.scene.time.now;
    // (a sweep through a crowd: the first few carry the show)
    if (now - this.last > 60) this.n = 0;
    this.last = now;
    if (this.n++ > 3) return;
    const L = layersFor(e);
    const y = e.z - (e.h ?? 60);
    const dir = e.dir || 1;
    const floor = e.z - Math.max(0, e.defender.floor ?? 0);
    const bloody = this.scene.gore?.level > 0 && L.blood;
    const mage = e.attacker?.stats?.archetype === 'mage'; // (his hammer's light is effects/MageFX.js)
    const at = entryPoint(e);
    if (!mage) {
      const angle = cutAngle(e);
      const boot = e.move?.fx === 'kick' || !!e.move?.shoulder;
      const depth = e.z + 2.4;
      if (!boot) this.line(at.x, at.y, angle, { len: L.big ? 84 : 48, thick: L.big ? 1.15 : 0.9, tint: SPARK_TINT[e.attacker?.stats?.archetype] ?? (e.attacker?.team === 'player' ? 0xfff0d0 : 0xe6ecf6), ticks: L.big ? SPARK_TICKS.heavy : SPARK_TICKS.light, depth });
      if (L.big) this.burst(at.x, at.y, boot ? (dir > 0 ? 0 : Math.PI) : angle, { size: boot ? 70 : 54, depth: depth - 0.1 });
    }
    // (strung out along the way they fly: all from one point they made a white star of their own)
    for (let i = 0; i < L.sparks; i++) G.sparks(at.x + dir * rand(2, 26), at.y + rand(-12, 12), 1, { dir, speed: [300, 560], spread: 0.9, up: 0.12, tint: mage ? ICE : HOT, scale: 0.6 + 0.4 * L.w, life: [36, 56] });
    for (let i = 0; i < L.puff; i++) {
      G.bit({
        tex: 'gfx-dust', frame: G.painted ? (Math.random() < 0.5 ? 'dust0' : 'dust1') : null, x: e.x + dir * rand(4, 16), y: y + rand(-8, 8),
        vx: dir * rand(30, 90), vy: rand(-26, -6), g: 26, drag: 2.6, scale: rand(0.4, 0.62) * (0.8 + 0.5 * L.w), grow: 1.5,
        tint: bloody ? 0x7a1712 : 0x9a8f84, add: false, alpha: bloody ? 0.42 : 0.36, life: rand(420, 640), depth: e.z + 1,
      });
    }
    if (L.heavy) G.dust(e.defender.x, floor, 2, dir, 0.9);
    for (let i = 0; i < L.chips; i++) {
      const from = L.iron ? y + rand(-6, 6) : floor - 4;
      G.bit({
        tex: 'gfx-shard', frame: G.painted && G.shardFrames.length ? G.shardFrames[Math.floor(Math.random() * G.shardFrames.length)] : null,
        x: e.x + rand(-6, 6), y: from, vx: dir * rand(50, 260), vy: rand(-330, -150), g: 1050, drag: 0.6, scale: rand(0.2, 0.38), spin: rand(-16, 16),
        add: false, cool: L.iron ? [0xffd890, 0x6e6660] : [0x9a9086, 0x6a625a], life: rand(700, 900), floor: floor + rand(-7, 9), rest: rand(3500, 6000), depth: e.z + 0.8,
      });
    }
  }
}
