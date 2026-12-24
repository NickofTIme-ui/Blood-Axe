// ImpactLayers.js — What a blow throws off, in layers, each on its own clock. View only.
//
//   1  the spark    a few white-hot slivers thrown on the way of the blow, gone in 2 to 3 ticks
//   2  the puff     blood haze off flesh, stone dust off iron and big bodies: slow, soft, lazy
//   3  the bits     lit chips off armour (or the floor under a heavy blow) that arc, bounce,
//                   cool from orange to dark and lie where they land for a while
//   4  the mark     blood stays on the floor (effects/Gore.js); the chips are the iron's mark
//
// The pieces fly through GuardFX's own bits (gravity, floor, fade). Magic brings its own show.

const rand = (a, b) => a + Math.random() * (b - a);
const HOT = [0xfffdf0, 0xffe6b0, 0xffc070];

// How much of each layer a blow earns.
export function layersFor(e) {
  const m = e.move ?? {};
  const w = Math.min(1, 0.25 + (e.damage ?? 0) / 60 + (m.hitstop ?? 0) / 40 + (e.crit ? 0.2 : 0) + (e.superCrit ? 0.4 : 0));
  const st = e.defender?.stats ?? {};
  const iron = !!(st.machine || st.armorTint || (st.armor ?? 0) > 0 || (st.body?.h ?? 0) >= 124);
  const heavy = w > 0.6 || !!m.knockdown;
  return {
    sparks: Math.round(3 + 5 * w), puff: m.noBlood ? 0 : heavy ? 3 : 1, blood: !st.machine,
    chips: iron ? Math.round(2 + 4 * w) : heavy ? 3 : 0, iron, heavy, w,
  };
}

export class ImpactLayers {
  constructor(scene) { this.scene = scene; this.last = -1e9; this.n = 0; }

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
    G.sparks(e.x, y, L.sparks, { dir, speed: [620, 1150], spread: 0.9, up: 0.12, tint: HOT, scale: 0.75 + 0.5 * L.w, life: [36, 56] });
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
