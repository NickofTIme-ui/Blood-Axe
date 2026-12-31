// FootContact.js — Feet planted in the ground (Nick 2026-12-23: "how can we make the feet feel
// planted in the grounds of the game?"). View only. Every man standing or walking on the ground,
// heroes, enemies and the villagers, read from the pose drawn this frame (view/footPrint.js):
//
//   sole line     a pose painted a pixel or two above or below the others is put back on the
//                 ground line (walks and stances only; Rurik's sheets are left as they are)
//   contact       a small dark spot pressed under each boot that's on the ground, fading as the
//                 boot lifts (on top of the soft pool and the cast shadow, view/GroundCopies.js)
//   footfalls     each boot coming down is a 'footfall' on the scene's events:
//                 { x, z, foot, heavy, surface, floor, man } (surface: 'water' 'blood' 'mud'
//                 'snow' 'ash' 'wood' 'stone'). The dust is view/LevelAir.js's; here:
//                   water  a splash and a ring round the boot
//                   blood  a red print, and red prints for a few steps after
//                   mud / snow  a print that fades
//                   ash    near a fire: a few embers kicked up (straight up, never blown)
//   sinking       on mud, in water and on snow a lip of the ground over the bottom of the boot,
//                 so he stands IN the ground, not on top of it
//   weight        a little settle down onto each boot as it lands (from the feet, so they stay
//                 put); a big man's steps thud, and the biggest shake the screen a touch
//
// ?nofeet in the address turns it all off (to compare).

import { DEPTH } from './depths.js';
import { feetIn, strideOf } from './footPrint.js';
import { playSfx } from '../core/Sfx.js';
import { onWood } from '../core/Footsteps.js';

// ---------------------------------------------------------------- reading the poses

const feetCache = new Map();
// Reading a pose takes about a millisecond, so one new pose a tick and no more: the poses of
// everyone about to walk on are asked for ahead (warmPoses) and read while nothing waits on them.
// (It was ten a tick, and a whole walk at once: a visible hitch as each new kind of foe took his
// first step, 2026-12-24.)
let budget = 0;
const BUDGET = 1;
const WARM_MS = 2200;
const waiting = [];
const asked = new Set();
export function warmPoses(key, names) {
  for (const n of names) { const id = `${key}|${n}`; if (!asked.has(id) && !feetCache.has(id)) { asked.add(id); waiting.push([key, n]); } }
}
function readWaiting(scene) {
  while (budget > 0 && waiting.length) { const [key, n] = waiting.shift(); asked.delete(`${key}|${n}`); if (scene.textures.exists(key)) poseFeet(scene, key, n); }
}

// The feet of a texture frame (frame px), or null (not read yet, or no feet in it).
export function poseFeet(scene, key, name) {
  const id = `${key}|${name}`;
  if (feetCache.has(id)) return feetCache.get(id);
  if (budget <= 0) return undefined;
  budget--;
  // a sheet that is still a plain picture has to be unpacked before it can be read, whole, 10 to
  // 45 ms of it: in a fight the browser does that on the side and the pose is read when it's done
  const img = scene.textures.getFrame(key, name)?.source?.image;
  if (!warming && img?.decode) {
    if (!unpacking.has(id)) {
      unpacking.add(id);
      img.decode().catch(() => {}).then(() => { unpacking.delete(id); if (scene.textures.exists(key)) readPose(scene, key, name, id); });
    }
    return undefined;
  }
  return readPose(scene, key, name, id);
}
const unpacking = new Set();
let warming = false; // (the level is still loading: read it all now)
function readPose(scene, key, name, id) {
  let fp = null;
  try {
    const fr = scene.textures.getFrame(key, name);
    const c = document.createElement('canvas');
    c.width = fr.cutWidth; c.height = fr.cutHeight;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(fr.source.image, fr.cutX, fr.cutY, c.width, c.height, 0, 0, c.width, c.height);
    fp = feetIn(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, 4);
  } catch { fp = null; }
  feetCache.set(id, fp);
  return fp;
}

// How much ground one full cycle of a walk covers, in its frames' px (data/... anims:
// frames 'strip:index'), or null when the poses don't show it. `tex(strip)`: the strip's
// texture key. Read once per walk.
const strides = new Map();
export function walkStride(scene, anim, tex) {
  if (!anim?.frames?.length) return null;
  const id = tex(anim.frames[0].split(':')[0]) + '|' + anim.frames.join(',');
  if (strides.has(id)) return strides.get(id);
  const seen = []; // (each pose once, in order: a hold repeats one)
  for (const ref of anim.frames) if (!seen.includes(ref)) seen.push(ref);
  const poses = seen.map((ref) => { const [s, i] = ref.split(':'); return poseFeet(scene, tex(s), `f${i}`); });
  if (poses.includes(undefined)) { // (not all read yet: the old timing till they are)
    for (const ref of seen) { const [s, i] = ref.split(':'); warmPoses(tex(s), [`f${i}`]); }
    return null;
  }
  const st = strideOf(poses);
  const tall = Math.max(...poses.map((p) => p?.tall ?? 0));
  // (a stride outside what a man's legs can do is a misread: keep the old timing)
  const out = st && st.stride > tall * 0.5 && st.stride < tall * 1.3 ? st.stride : null;
  strides.set(id, out);
  return out;
}

// One step of a walk played over the ground covered (view/SpriteEnemyView.js, StripHeroView.js):
// how many poses to move on for `dist` world px, at a frame scale of `k` (world px per frame px).
export function posesFor(dist, n, stride, k) {
  return stride > 0 && k > 0 ? (dist * n) / (stride * k) : 0;
}

// ---------------------------------------------------------------- the look

export const FEET = {
  spot: 0.62,       // how dark the contact spot is under a planted boot
  spotLift: 9,      // world px a boot rises before its spot is gone
  spotWide: 1.3,    // the spot's width, times the boot's
  plant: 1.6,       // world px off the ground that still counts as planted
  soleFix: 5,       // world px a pose may be moved onto the ground line, at most
  settle: 0.022,    // the settle onto a landing boot (share of his height; heavy: double)
  settleTicks: 7,
  heavyTall: 140,   // world px tall: a big man (his steps thud)
  shakeTall: 175,   // ...and the screen feels the biggest
  printLife: 9000,  // ms a print in mud or snow lasts
  bloodSteps: 7,    // prints left after walking through blood
  lip: 0.55,        // how much of the boot's bottom the mud / water / snow covers (its alpha)
};
const LIP = { mud: 0x231f1d, water: 0x34444e, snow: 0xb8bcc4 };
const PRINT = { mud: 0x15110f, snow: 0x5a6070, blood: 0x4a0000 };
// themes whose open ground is soft (the rest is cobbles, rock and flagstones)
const SOFT = { wood: 'mud' };
const ASHY = { village: true, keep: true, gates: true };
const GROUND_STATES = new Set(['idle', 'walk', 'run', 'block', 'parry', 'charge', 'light1', 'light2', 'light3', 'heavy', 'kick', 'special1', 'special2', 'hitstun', 'bossEntrance', 'grab', 'thrust', 'spin', 'shoulder', 'launcher', 'cast', 'taunt']);

function softSpotTex(scene) {
  if (scene.textures.exists('foot-spot')) return;
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 16, 0, 32, 16, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.8)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.setTransform(1, 0, 0, 0.5, 0, 8); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  scene.textures.addCanvas('foot-spot', c);
}
// a boot print, toe to the right: the sole and the heel, soft edged
function printTex(scene) {
  if (scene.textures.exists('foot-print')) return;
  const c = document.createElement('canvas'); c.width = 48; c.height = 20;
  const ctx = c.getContext('2d');
  ctx.filter = 'blur(1.2px)';
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(31, 10, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(11, 10, 7, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  scene.textures.addCanvas('foot-print', c);
}
// the lip of the ground over a boot: a low lumpy mound, soft all round. (Its foot was cut off
// level, so in the wood's mud a ruled line ran under every hound's paws.) LIP_FOOT: how far
// down the picture the boot's sole is; the rest melts into the ground in front of it
const LIP_FOOT = 0.62;
function lipTex(scene) {
  if (scene.textures.exists('foot-lip')) return;
  const c = document.createElement('canvas'); c.width = 63; c.height = 27;
  const ctx = c.getContext('2d');
  for (const [x, y, rx, ry, a] of [[31, 15, 27, 9, 0.8], [18, 16, 15, 9, 0.6], [44, 15, 16, 8, 0.6], [32, 17, 20, 8, 0.7]]) {
    ctx.setTransform(rx, 0, 0, ry, x, y);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.5, `rgba(255,255,255,${a * 0.75})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2);
  }
  scene.textures.addCanvas('foot-lip', c);
}

const inPoly = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]; const b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

// reading the ground's colour off the screen (groundColour): a patch's size (px), how long one
// reading is good for, and the least time between two (ms)
const GROUND_READ = { wide: 160, deep: 28, keep: 30000, gap: 900 };

export class FootContact {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    this.theme = stage.data?.theme;
    this.enabled = !new URLSearchParams(location.search).has('nofeet');
    this.men = new Map();   // sprite -> what we keep about him (his feet last frame, the settle...)
    this.spots = []; this.spotsUsed = 0;
    this.lips = []; this.lipsUsed = 0;
    this.prints = [];
    this.blood = new Map(); // coarse cells of the floor with blood on them (Gore.onStain)
    if (!this.enabled) return;
    softSpotTex(scene); printTex(scene); lipTex(scene);
    // where the blood is: every stain the gore paints on the floor (effects/Gore.js)
    if (scene.gore) scene.gore.onStain = (x, y, size) => this.stain(x, y, size);
    // the snow on the cliff paths (level 4's painted snow patches)
    this.snow = (stage.data?.floorBits ?? []).filter((b) => /floor_snow/.test(b.art ?? '')).map((b) => ({ x0: b.x - b.w * 0.45, x1: b.x + b.w * 0.45, z0: b.z - b.w * 0.12, z1: b.z + b.w * 0.12 }));
  }

  stain(x, y, size = 20) {
    const r = Math.max(1, Math.round(size / 40));
    const cx = Math.round(x / 24); const cy = Math.round(y / 12);
    for (let i = -r; i <= r; i++) for (let j = -1; j <= 1; j++) { const k = `${cx + i},${cy + j}`; this.blood.set(k, (this.blood.get(k) ?? 0) + 1); }
  }

  surfaceAt(x, z, floor) {
    const s = this.scene;
    if (floor > 0) {
      const b = this.stage.terrain?.blockAt?.(x, z);
      return onWood(b, this.theme) ? 'wood' : 'stone';
    }
    if ((this.stage.terrain?.wadeAt?.(x, z) ?? 1) < 1) return 'water';
    for (const w of s.terrainView?.waterShapes ?? []) if (inPoly(w.pts, x, z)) return 'water';
    if ((this.blood.get(`${Math.round(x / 24)},${Math.round(z / 12)}`) ?? 0) >= 3) return 'blood'; // (a pool, not a drop or two)
    if (this.snow.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) return 'snow';
    if (SOFT[this.theme]) return SOFT[this.theme];
    if (ASHY[this.theme] && (s.fireLight?.lightAt?.(x, z, 0)?.v ?? 0) > 0.3) return 'ash';
    return 'stone';
  }

  // everyone on the ground this frame: { s, f (or null), x, z, h, floor, key: who he is }
  *people() {
    const a = this.scene;
    for (const v of a.views?.values() ?? []) {
      const s = v.sprite ?? v.img; const f = v.fighter ?? v.f;
      if (!s?.frame || !f || f.state === 'dead' || f.stats?.hover) continue;
      if (f.lyingSince != null || f.execBy || f.byNeck || f.thrown || f.crushed || v.cutAway) continue;
      if (!GROUND_STATES.has(f.state)) continue;
      yield { s, f, x: f.x, z: f.z, h: f.h ?? 0, floor: f.floor ?? 0, rurik: String(v.key ?? '').startsWith('ulric'), tall: (f.stats?.body?.h ?? 108) * (f.stats?.size ?? 1) };
    }
    for (const c of a.npcView?.companions ?? []) {
      if (c.mode === 'ally' || !c.view?.sprite?.frame) continue;
      yield { s: c.view.sprite, f: null, x: c.f.x, z: c.f.z, h: c.f.h ?? 0, floor: c.f.floor ?? 0, moving: true, tall: 108 };
    }
    for (const n of a.npcView?.story?.npcs ?? []) {
      const h = n.h ?? 0;
      if (n.dead || n.lying) continue;
      for (const s of a.npcView.views.get(n.id)?.imgs ?? []) if (Math.abs(s.y - (n.z - h)) < 14) yield { s, f: null, x: s.x, z: n.z, h, floor: 0, moving: n.moving !== false && n.state !== 'stand', tall: 108 };
    }
  }

  update() {
    if (!this.enabled) return;
    budget = BUDGET;
    const cam = this.scene.cameras.main.worldView;
    const tick = this.scene.world?.frame ?? 0;
    this.spotsUsed = 0; this.lipsUsed = 0;
    const seen = new Set();
    for (const m of this.people()) {
      const { s } = m;
      if (!s.active || !s.visible || s.alpha < 0.05 || m.h < -1) continue;
      if (Math.abs(s.rotation) > 0.14) continue;
      const half = Math.abs(s.displayWidth);
      if (s.x + half + 60 < cam.left || s.x - half - 60 > cam.right) continue;
      seen.add(s);
      this.person(m, tick);
    }
    for (let i = this.spotsUsed; i < this.spots.length; i++) this.spots[i].setVisible(false);
    for (let i = this.lipsUsed; i < this.lips.length; i++) this.lips[i].setVisible(false);
    for (const k of this.men.keys()) if (!seen.has(k) && !k.active) this.men.delete(k);
    this.updatePrints();
    readWaiting(this.scene);
  }

  // The standing, walking and fighting poses of every kind of foe this level sends, read while
  // the level is still loading (WARM_MS at most; any left over follow one a tick).
  warm() {
    const T = this.scene.textures;
    const kinds = new Set();
    // the heroes in play come first: theirs are the biggest sheets to read, each a hitch of its
    // own the first time he took a step or swung (2026-12-27; Rurik's weren't read ahead at all)
    const SHEETS = {
      warrior: /^ulric-(idleHD|walk\w*|sprint|swing\w*|combo\d|airV5|slash|cleave|thrust|kick|launcher|charge\w*)$/,
      mage: /^hero-mage-(idle|walk[UD]?|hover[UD]?|run[UD]?|combo\d|smash\d)$/,
      rogue: /^hero-rogue-(idle|breath|walk[UD]?|run[UD]?|sprint|combo\d|smash\d)$/,
    };
    const party = new Set((this.scene.players ?? []).map((p) => p.stats?.id));
    for (const who of party) for (const key of T.getTextureKeys()) if (SHEETS[who]?.test(key)) warmPoses(key, T.get(key).getFrameNames());
    // (a wave names its men many ways: any word in the level that has a walk drawn is one of them)
    const word = (w) => { if (typeof w === 'string' && w.length < 24 && T.exists(`enemy-${w}-walk`)) kinds.add(w); };
    JSON.stringify(this.scene.stageData ?? {}, (k, v) => { word(k); word(v); return v; });
    for (const kind of kinds) {
      for (const [strip, n] of [['walk', 8], ['walkU', 8], ['walkD', 8], ['react', 3], ['atk1', 5], ['atk2', 5], ['heavy', 6]]) {
        const key = `enemy-${kind}-${strip}`;
        if (T.exists(key)) warmPoses(key, Array.from({ length: n }, (_, i) => `f${i}`).filter((f) => T.get(key).has(f)));
      }
    }
    warming = true;
    for (const until = performance.now() + WARM_MS; waiting.length && performance.now() < until;) { budget = 1; readWaiting(this.scene); }
    warming = false;
  }

  person(m, tick) {
    const { s, f } = m;
    const fp = poseFeet(this.scene, s.texture.key, s.frame.name);
    let M = this.men.get(s);
    if (!M) { M = { down: [], settle: 0, last: -99, bloody: 0, foot: 0, at: null, went: false }; this.men.set(s, M); }
    if (!fp?.feet.length) { M.down = []; return; }
    const floor = Math.max(0, m.floor);
    const ground = m.z - floor;
    const sx = s.scaleX; const sy = s.scaleY;
    const ox = s.originX * s.frame.cutWidth; const oy = s.originY * s.frame.cutHeight;
    // (a pose lying flat or crouched small is no stance: no feet to plant)
    if (fp.tall * Math.abs(sy) < m.tall * 0.45) { M.down = []; return; }

    // 1. the sole line: the pose's own planted boot onto the ground (only a few px; only
    //    standing and walking; never Rurik's: his sheets are lined up by hand)
    const air = m.h - floor;
    if (!m.rurik && air < 1 && f && (f.state === 'walk' || f.state === 'idle')) {
      const soleY = s.y + (fp.sole + 1 - oy) * sy;
      const fix = ground - soleY;
      if (Math.abs(fix) > 0.4 && Math.abs(fix) <= FEET.soleFix) s.y += fix;
    }
    // 2. the settle onto a landing boot: squashed from the feet down, so they stay put
    if (M.settle > 0) {
      const t = M.settle / FEET.settleTicks;
      s.setScale(sx, sy * (1 - M.squash * Math.sin(t * Math.PI)));
      if (M.lastTick !== tick) M.settle--;
    }
    M.lastTick = tick;

    // where each boot is in the world, and how high it is off the ground
    const feet = fp.feet.map((ft) => {
      const wx = s.x + (ft.x - ox) * s.scaleX;
      const wy = s.y + (ft.y + 1 - oy) * s.scaleY;
      return { x: wx, lift: ground - wy, w: ft.w * Math.abs(s.scaleX) };
    });

    // 3. the contact spots, and the lip of soft ground over the boots
    const surf = this.surfaceAt(m.x, m.z, floor);
    const dz = floor > 0 ? m.z - 0.45 : DEPTH.shadows + 0.5;
    for (const ft of feet) {
      if (ft.lift > FEET.spotLift || ft.lift < -6) continue;
      const k = 1 - Math.max(0, ft.lift) / FEET.spotLift;
      const sp = this.spot();
      const w = Math.max(6, ft.w * FEET.spotWide);
      sp.setPosition(ft.x, ground + 0.5).setDisplaySize(w, w * 0.32).setAlpha(FEET.spot * k * s.alpha).setDepth(dz);
      const soft = LIP[surf === 'blood' && SOFT[this.theme] ? SOFT[this.theme] : surf];
      const lipCol = soft != null ? this.groundColour(ft.x, ground) ?? soft : null;
      if (lipCol != null && ft.lift < 1.5 && floor <= 0) {
        const L = this.lip();
        const lw = ft.w * 1.35; const lh = Math.max(3, ft.w * 0.16);
        L.setTint(lipCol).setPosition(ft.x, ground + 1.2).setDisplaySize(lw * 1.1, lh / LIP_FOOT)
          .setAlpha(FEET.lip * s.alpha * (surf === 'snow' ? 0.8 : 1)).setDepth(s.depth + 0.002);
      }
    }

    // 4. footfalls: a boot down now that wasn't down near here a moment ago
    // (really going somewhere: pushing against a wall or a log is no step)
    const moved = M.at ? Math.hypot(m.x - M.at.x, m.z - M.at.z) : 0;
    if (M.at?.tick !== tick) { M.went = moved > 0.15; M.at = { x: m.x, z: m.z, tick }; }
    const moving = M.went && (f ? f.state === 'walk' || f.state === 'run' || f.state === 'bossEntrance' : m.moving);
    const down = feet.filter((ft) => ft.lift <= FEET.plant && ft.lift > -6);
    if (moving && M.down.length) {
      const near = Math.max(7, m.tall * 0.07);
      for (const ft of down) {
        if (M.down.some((x) => Math.abs(x - ft.x) < near)) continue;
        // (rocking on the spot, two people wrestling: the body has gone nowhere, so no step)
        if (M.stepAt && Math.hypot(m.x - M.stepAt.x, m.z - M.stepAt.z) < near) break;
        if (tick - M.last < 6 || Math.abs(ft.x - (M.lastX ?? -1e9)) < near) break; // (the same boot again)
        M.lastX = ft.x;
        M.last = tick;
        M.stepAt = { x: m.x, z: m.z };
        this.footfall(m, M, ft, surf, floor);
        break;
      }
    }
    M.down = down.map((ft) => ft.x);
  }

  footfall(m, M, ft, surf, floor) {
    const s = this.scene;
    const heavy = m.tall >= FEET.heavyTall;
    M.foot ^= 1;
    if (surf === 'blood') M.bloody = FEET.bloodSteps;
    s.events.emit('footfall', { x: ft.x, z: m.z, foot: M.foot, heavy, surface: surf, floor, man: m.f ?? null });
    // the weight going onto it
    M.settle = FEET.settleTicks;
    M.squash = FEET.settle * (heavy ? 2 : 1) * (m.f?.sprinting ? 1.3 : 1);
    const facing = Math.sign(m.s.scaleX) || 1;
    if (floor <= 0) {
      if (surf === 'water') this.splash(ft.x, m.z, ft.w, heavy);
      if (surf === 'mud' || surf === 'snow') this.print(ft.x, m.z, ft.w, facing, PRINT[surf], surf === 'snow' ? 0.32 : 0.36, false);
      if (surf === 'ash') this.embers(ft.x, m.z, heavy);
      if (surf === 'blood' || M.bloody > 0) {
        this.print(ft.x, m.z, ft.w, facing, PRINT.blood, 0.25 + 0.45 * (M.bloody / FEET.bloodSteps), true);
        M.bloody = Math.max(0, M.bloody - 1);
      }
    }
    if (heavy && m.f) {
      const cam = s.cameras.main.worldView;
      const near = ft.x > cam.left - 40 && ft.x < cam.right + 40;
      if (near && m.f.state !== 'bossEntrance') { // (a boss's entrance stomps have their own)
        playSfx(s, 'kick', { x: ft, volume: Math.min(0.55, 0.18 + (m.tall - FEET.heavyTall) / 200), pitch: -1700, spread: 120, minGapMs: 90 });
        if (m.tall >= FEET.shakeTall) s.fx?.shake?.(1.2, 5);
      }
    }
  }

  // The colour the ground really shows just in front of a boot (lit, fogged, wet), read off
  // the screen now and then and kept per patch of floor: the lip over the boot is that, so it
  // blends in whatever the light and the mist are doing there. Null until read.
  // (Reading the screen makes the graphics card finish everything it has in hand first, which is
  // a hitch: it was up to 8 a second on the move. Big patches, kept long, and a patch not read
  // yet borrows the one read nearest it: about one in a second at the very most, 2026-12-24.)
  groundColour(x, y) {
    const P = GROUND_READ;
    const i = Math.round(x / P.wide); const j = Math.round(y / P.deep);
    const key = `${i},${j}`;
    const now = this.scene.time.now;
    const map = this.ground ??= new Map();
    const c = map.get(key);
    if (c && now - c.t < P.keep) return c.col;
    const known = c?.col ?? map.get(`${i - 1},${j}`)?.col ?? map.get(`${i + 1},${j}`)?.col ?? map.get(`${i},${j - 1}`)?.col ?? map.get(`${i},${j + 1}`)?.col ?? null;
    const r = this.scene.sys.renderer; const cam = this.scene.cameras.main;
    if (!r?.snapshotPixel || this.reading || now - (this.lastRead ?? -P.gap) < P.gap) return known;
    const sx = Math.round((x - cam.worldView.x) * cam.zoom); const sy = Math.round((y + 9 - cam.worldView.y) * cam.zoom);
    if (sx < 0 || sy < 0 || sx >= r.width || sy >= r.height) return known;
    this.reading = true; this.lastRead = now;
    try {
      r.snapshotPixel(sx, sy, (col) => {
        this.reading = false;
        if (col?.color != null) map.set(key, { col: col.color & 0xffffff, t: this.scene.time.now });
      });
    } catch { this.reading = false; }
    return known;
  }

  spot() {
    let sp = this.spots[this.spotsUsed++];
    if (!sp) { sp = this.scene.add.image(0, 0, 'foot-spot').setTint(0x000000); this.spots.push(sp); }
    return sp.setVisible(true);
  }

  lip() {
    let L = this.lips[this.lipsUsed++];
    if (!L) { L = this.scene.add.image(0, 0, 'foot-lip').setOrigin(0.5, LIP_FOOT); this.lips.push(L); }
    return L.setVisible(true);
  }

  // a print on the floor: blood is stamped into the gore's floor layer (it stays, like the
  // blood); mud and snow prints fade
  print(x, z, w, facing, tint, alpha, keep) {
    const s = this.scene;
    const pw = Math.max(10, w * 1.1); const ph = pw * 0.36;
    if (keep && s.gore?.decalsLive && s.gore.stamp) {
      const st = s.gore.stamp;
      st.setTexture('foot-print').setTint(tint).setAlpha(alpha).setRotation(0)
        .setScale((pw / 48) * facing, ph / 20);
      s.gore.drawDecal(x, z - s.gore.rtY);
      st.setTexture('dot').setRotation(0).setScale(1);
      return;
    }
    if (this.prints.length > 70) this.prints.shift().img.destroy();
    const img = s.add.image(x, z, 'foot-print').setTint(tint).setAlpha(alpha).setDisplaySize(pw, ph).setFlipX(facing < 0).setDepth(DEPTH.decals + 1);
    this.prints.push({ img, a: alpha, t0: s.time.now });
  }

  updatePrints() {
    const now = this.scene.time.now;
    for (const p of this.prints) {
      const t = (now - p.t0) / FEET.printLife;
      p.img.setAlpha(p.a * Math.max(0, 1 - t * t));
    }
    while (this.prints.length && now - this.prints[0].t0 > FEET.printLife) this.prints.shift().img.destroy();
  }

  splash(x, z, w, heavy) {
    const g = this.scene.gore;
    if (!g) return;
    const size = (heavy ? 1.5 : 1) * Math.max(26, w * 2.2);
    g.fx('fx-splash', x, z - size * 0.08, z + 1, { size, tint: 0xc8d6e0, dur: 380, grow: 1.6, alpha: 0.55 });
    g.fx('fx-drops', x, z - size * 0.25, z + 1, { size: size * 0.7, tint: 0xd8e2ea, dur: 260, grow: 1.3, alpha: 0.5, drift: size * 0.15, flip: Math.random() < 0.5 });
    // the ring spreading round the boot
    const ring = this.scene.add.ellipse(x, z + 0.5, w * 1.2, w * 0.36).setStrokeStyle(1.2, 0xd0dce6, 0.4).setDepth(DEPTH.shadows + 1);
    this.scene.tweens.add({ targets: ring, scaleX: 2.6, scaleY: 2.6, alpha: 0, duration: 700, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }

  // a boot near a fire scuffs up a few embers from the ash: they rise straight up and die
  embers(x, z, heavy) {
    const s = this.scene;
    if (!s.textures.exists('soft')) return;
    const n = (heavy ? 3 : 1) + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const e = s.add.image(x + (Math.random() - 0.5) * 14, z - 2, 'soft').setTint(Math.random() < 0.5 ? 0xff8a2a : 0xffc060)
        .setBlendMode(Phaser.BlendModes.ADD).setScale(0.05 + Math.random() * 0.04).setDepth(z + 1);
      s.tweens.add({ targets: e, y: e.y - 14 - Math.random() * 22, alpha: 0, duration: 500 + Math.random() * 500, ease: 'Sine.easeOut', onComplete: () => e.destroy() });
    }
  }
}
