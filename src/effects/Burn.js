// Burn.js — Fire has consequences. Anything organic that sits in an erupting fire grate
// — a living enemy, a corpse, a sliced-off torso, a severed arm — soaks up heat, catches,
// and cooks: fresh → scorched → roasted brown → charred. Each body or part keeps its own
// burn state, so it doesn't restart, and it burns from the side that's in the flames.
//
//   heat 0 .. 1      how far gone it is (drives the colour, in stages — never a swap)
//   lit              it's burning by itself now: carries on a while after leaving the fire
//   done             fully charred: flames die to embers, then nothing — a static husk
//
// The look is drawn from the body's own art (no new textures, no swelling): scorched,
// then eaten by ragged black char with a glowing burning edge and ember cracks (the
// CharBurn shader below), the low side ahead of the high side while it spreads. Flames are a
// small shared pool of sprites; smoke and embers are a few light particles. One timer per
// burning thing, nothing per-pixel: dozens of parts can burn at once.
//
// What can burn (ArenaScene feeds these in):
//   fighters                  via f.burn, drawn by their view (applyBurn below)
//   finisher pieces           effects/SpriteCut.js
//   dismembered chunks        effects/Dismember.js

import { wholeUV, paintedShare } from '../view/packedFrames.js';
import { playSfx } from '../core/Sfx.js';

const rand = (a, b) => a + Math.random() * (b - a);

export const BURN = {
  soak: 1 / 150,     // heat per tick while in the flames (~2.5 s of fire = fully charred)
  catchAt: 0.22,     // past this it's alight (about half a second in the fire)
  self: 1 / 420,     // heat per tick it adds by itself once alight
  residual: 150,     // ticks it keeps burning after leaving the fire, if it wasn't far gone
  sustainAt: 0.5,    // past this it burns to the end wherever it is
  embers: 110,       // ticks of embers and smoke after it's fully charred
  maxFlames: 26,     // flame sprites on screen at once (shared)
  maxSmoke: 36,
};

// heat → colour the art is multiplied by. Stages: ignition (barely changed), scorching
// (soot, darkening), heavy char (roasted brown-black), burnt remains (dry, near-black
// but never pure black, so the art's own detail still reads).
const STOPS = [
  [0.00, 0xff, 0xff, 0xff],
  [0.15, 0xf4, 0xe0, 0xcc],
  [0.38, 0xd0, 0xa0, 0x7c],
  [0.62, 0x9c, 0x68, 0x48],
  [0.82, 0x4a, 0x30, 0x24],
  [1.00, 0x24, 0x1c, 0x18],
];
export function burnColour(heat) {
  const t = Math.max(0, Math.min(1, heat));
  for (let i = 1; i < STOPS.length; i++) {
    if (t <= STOPS[i][0]) {
      const a = STOPS[i - 1]; const b = STOPS[i];
      const u = (t - a[0]) / (b[0] - a[0]);
      const c = (k) => Math.round(a[k] + (b[k] - a[k]) * u);
      return (c(1) << 16) | (c(2) << 8) | c(3);
    }
  }
  return 0x302520;
}

// THE CHARRED LOOK (Nick, 2026-12-18: "when someone's burnt they just look DIM, it's a
// horrible feature"). A plain multiply only ever dimmed the whole body evenly. Now, on
// WebGL, a burning body is drawn through its own shader (CharBurn below), which:
//   * scorches the skin and cloth first: reddened, blistered, flecked with soot
//   * spreads real char across it in ragged patches, like paper catching, darkest
//     creases first, with a glowing orange-yellow burning edge where the char is advancing
//   * once charred: deep black-brown with the art's own shape still in the highlights,
//     grey ash flecks, and glowing cracks that throb while alight and fade to dull embers
// The body's burn state rides in the vertex tint (red = heat, green = glow, blue = a seed
// for this body's pattern), so the low side (in the fire) still runs ahead of the high.
// On the canvas renderer there is no shader: the old tint is used, pushed darker.
const PIPE = 'CharBurn';

const CHAR_FRAG = `
#define SHADER_NAME OATH_CHAR_BURN_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec4 uFrame;   // frame's top-left uv and 1 / its height in uv (pattern sticks to the body, sized to it)
uniform float uTime;
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// distance to the nearest edge between cells: the cracked crust of something charred
float cells(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  float d1 = 8.0; float d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 o = vec2(hash(i + g), hash(i + g + 31.7));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1;
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}

void main() {
  vec4 tex = texture2D(uMainSampler, outTexCoord);
  if (outTintEffect != 0.0) {
    // tint-fill flashes and the like: exactly as the normal pipeline draws them
    vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);
    vec4 col = tex * texel;
    if (outTintEffect == 1.0) col.rgb = mix(tex.rgb, outTint.bgr * outTint.a, tex.a);
    else if (outTintEffect == 2.0) col = texel;
    gl_FragColor = col;
    return;
  }
  if (tex.a < 0.004) { gl_FragColor = vec4(0.0); return; }
  vec3 st = outTint.bgr;           // (r, g, b) as set by applyBurn
  float heat = st.r;
  float glow = st.g;
  float seed = st.b * 255.0;
  vec3 c = tex.rgb / tex.a;        // straight colour (textures are premultiplied)
  float L = dot(c, vec3(0.299, 0.587, 0.114));
  // across the frame: 0..1 down its height (whatever size the sheet is painted at)
  vec2 q = (outTexCoord - uFrame.xy) * uFrame.zw;
  vec2 px = q * 160.0 + vec2(seed * 37.0, seed * 91.0);

  float blot = fbm(px / 18.0);                 // where the char takes: ragged patches
  float fine = noise(px / 2.6);                // soot / ash grain
  float v = blot * 0.72 + L * 0.28;            // dark creases go first
  float front = heat * 1.25;                   // char has eaten everything below this
  float d = front - v;                         // > 0: charred; near 0: the burning edge

  // 1. scorched: skin and cloth reddened, blistered, sooted (stronger as the char nears)
  float scorch = clamp(heat * 1.6, 0.0, 1.0) * (0.55 + 0.45 * smoothstep(-0.35, 0.0, d));
  vec3 sc = c * vec3(1.06, 0.78, 0.6);
  sc = (sc - 0.45) * 1.18 + 0.45;              // harsher, not dimmer
  sc *= 1.0 - 0.55 * smoothstep(0.5, 0.85, fine) * scorch;   // soot flecks
  vec3 col = mix(c, sc, scorch);
  // singed brown just ahead of the char
  col = mix(col, vec3(0.32, 0.17, 0.08) * (0.6 + L), smoothstep(-0.12, 0.0, d) * 0.7);

  // 2. charred: black-brown, the art's light still shaping it, grey ash flecks, cracks
  // charcoal: shadows go black, the painting's lit edges turn to grey ash, so every line
  // of the art still reads, in black and ash instead of a dimmed copy of itself
  float sh = smoothstep(0.1, 0.75, L);
  vec3 ch = mix(vec3(0.028, 0.022, 0.02), vec3(0.4, 0.37, 0.34), sh * sh * 0.85) + c * 0.05;
  float cr = cells(px / 7.0 + noise(px / 3.0) * 0.35);
  float ash = smoothstep(0.72, 0.95, fine) * smoothstep(0.1, 0.5, d);
  ch = mix(ch, vec3(0.42, 0.40, 0.38) * (0.6 + 0.6 * L), ash * 0.55);
  ch *= 0.55 + 0.45 * smoothstep(0.0, 0.12, cr); // the crust's seams
  float crack = (1.0 - smoothstep(0.02, 0.09, cr)) * smoothstep(0.08, 0.35, d) * smoothstep(0.35, 0.6, noise(px / 16.0 + 5.0));
  float inChar = smoothstep(0.0, 0.05, d);
  col = mix(col, ch, inChar);

  // 3. fire in it: the advancing edge burns bright, the cracks glow (throb while alight)
  float pulse = 0.75 + 0.25 * sin(uTime * 0.008 + px.x * 0.07 + px.y * 0.05);
  float rim = exp(-d * d / 0.0003) * (1.0 - smoothstep(0.75, 0.95, heat)) // (nothing left to catch)
    * (0.35 + 0.65 * smoothstep(0.2, 0.7, fine));                          // ragged, never a flat band
  vec3 hot = mix(vec3(1.0, 0.33, 0.05), vec3(1.0, 0.78, 0.32), smoothstep(0.3, 1.0, fine));
  col += hot * rim * glow;
  col += vec3(1.0, 0.42, 0.08) * crack * (0.06 + 0.75 * glow * pulse);

  float a = tex.a * outTint.a;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * a, a);
}
`;

let CharPipe = null;
function charPipeClass() {
  if (CharPipe) return CharPipe;
  CharPipe = class extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
    constructor(game) {
      super({ game, name: PIPE, fragShader: CHAR_FRAG });
      this.lastKey = null;
    }
    onPreRender() {
      this.set1f('uTime', this.game.loop.time % 600000);
      this.lastKey = null;
    }
    onBind(go) {
      const fr = go?.frame;
      if (!fr) return;
      if (fr === this.lastKey) return;
      this.flush();
      this.lastKey = fr;
      // (scaled so a frame's height is 1 in both directions: the texture may be any shape)
      const [u0, v0, u1, v1] = wholeUV(fr);
      const vh = Math.abs(v1 - v0) || 1;
      const ar = fr.source.height / fr.source.width;
      this.set4f('uFrame', Math.min(u0, u1), Math.min(v0, v1), 1 / (vh * ar), 1 / vh);
    }
  };
  return CharPipe;
}

function charPipeline(img) {
  const r = img.scene?.renderer;
  if (!r?.pipelines || !r.gl || !Phaser.Renderer?.WebGL?.Pipelines?.SinglePipeline) return null;
  if (!r.pipelines.has(PIPE)) {
    try { r.pipelines.add(PIPE, new (charPipeClass())(r.game)); } catch (e) { console.warn('CharBurn pipeline failed', e); r.charBurnBroken = true; }
  }
  return r.charBurnBroken ? null : PIPE;
}

// Back to the normal look (a hit flash on a burning man, an image that's reused).
export function unBurn(img) {
  if (img?.burnPiped) { img.resetPipeline(); img.burnPiped = false; }
}

// Draw one image in its burn state: the side of it that's lowest on screen (in the fire)
// runs ahead of the side that's highest, until the whole thing has caught up.
export function applyBurn(img, burn) {
  if (!burn || burn.heat <= 0.01) { unBurn(img); return; }
  const lowH = Math.min(1, burn.heat * 1.3);
  const highH = Math.max(0, burn.heat * 1.3 - 0.3);
  // which texture corners are lowest on screen, given how the image is turned and flipped
  const r = img.rotation;
  const sx = Math.sign(img.scaleX) || 1;
  const sy = Math.sign(img.scaleY) || 1;
  const down = (lx, ly) => (lx * sx * Math.sin(r) + ly * sy * Math.cos(r)) > 0;
  const pipe = charPipeline(img);
  let paint = burnColour;
  if (pipe) {
    if (!img.burnPiped || img.pipeline?.name !== PIPE) { img.setPipeline(pipe); img.burnPiped = true; }
    // burn state carried in the tint: red = heat, green = how fiercely it glows, blue = seed
    const glow = burn.lit ? 1 : burn.cool > 0 ? 0.55 * (burn.cool / BURN.embers) : 0;
    const g = Math.round(glow * 255);
    const sd = Math.floor((burn.seed ?? 0) * 2.55) & 255;
    paint = (h) => (Math.round(h * 255) << 16) | (g << 8) | sd;
  }
  // (the heat at the corners of his whole frame, read where the painted part's corners are)
  const H = (lx, ly) => (down(lx, ly) ? lowH : highH);
  const tl = H(-1, -1); const tr = H(1, -1); const bl = H(-1, 1); const br = H(1, 1);
  const at = (u, v) => (tl * (1 - u) + tr * u) * (1 - v) + (bl * (1 - u) + br * u) * v;
  const [x0, y0, x1, y1] = paintedShare(img.frame);
  img.setTint(paint(at(x0, y0)), paint(at(x1, y0)), paint(at(x0, y1)), paint(at(x1, y1)));
}

export class Burning {
  constructor(scene) {
    this.scene = scene;
    this.recs = new Map(); // thing -> burn record
    this.flames = [];
    this.smoke = [];
    this.lastSizzle = 0;
    if (!scene.textures.exists('burn-flame')) {
      const cv = document.createElement('canvas');
      cv.width = 20; cv.height = 40;
      const c = cv.getContext('2d');
      const g = c.createLinearGradient(0, 40, 0, 0);
      g.addColorStop(0, 'rgba(255,244,190,1)'); g.addColorStop(0.3, 'rgba(255,160,48,0.95)');
      g.addColorStop(0.7, 'rgba(226,58,14,0.6)'); g.addColorStop(1, 'rgba(120,10,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(10, 0); c.bezierCurveTo(20, 20, 18, 40, 10, 40); c.bezierCurveTo(2, 40, 0, 20, 10, 0); c.fill();
      scene.textures.addCanvas('burn-flame', cv);
    }
  }

  // The burn record for a thing (made on first use). kind: 'fighter' | 'piece' | 'chunk'.
  rec(thing, kind) {
    let b = this.recs.get(thing);
    if (!b) {
      b = { kind, heat: 0, lit: false, done: false, inFire: 0, away: 0, cool: 0, seed: Math.random() * 100 };
      this.recs.set(thing, b);
      if (kind === 'fighter') thing.burn = b;
    }
    return b;
  }

  // A dead man's remains carry on exactly as burnt as he was (Nick, 2026-12-19: "when they
  // die they don't stay burnt"): his corpse, the halves and pieces a kill cuts him into,
  // and the chunks he's blown into all take over his burn, glowing or cold.
  inherit(thing, kind, src) {
    if (!src || src.heat <= 0.01) return null;
    const b = this.rec(thing, kind);
    Object.assign(b, { heat: Math.max(b.heat, src.heat), lit: src.lit, done: src.done, cool: src.cool, sustain: src.sustain || src.lit, seed: src.seed });
    // (a piece dries a little as it cooks: start from the size it would have had, no jump)
    if (kind === 'piece' && thing.img) {
      const k = 1 - 0.05 * b.heat;
      b.base = { x: thing.img.scaleX / k, y: thing.img.scaleY / k };
    }
    thing.burnRec = b;
    return b;
  }

  // Set something alight outright (killed by fire: it burns to the end where it falls).
  ignite(thing, kind, heat = 0.3) {
    const b = this.rec(thing, kind);
    b.heat = Math.max(b.heat, heat);
    if (!b.lit && !b.done) this.catchFire(b, thing);
    b.sustain = true;
    return b;
  }

  catchFire(b, thing) {
    b.lit = true;
    const p = this.place(thing, b);
    if (Math.abs(p.x - this.scene.player.x) < 700) playSfx(this.scene, 'fireWhoosh', { x: p, volume: 0.3, pitch: 500, spread: 200, minGapMs: 250 });
  }

  // Where a thing is and how big: { x, z, h (its underside), w, hgt, gone }
  place(thing, b) {
    if (b.kind === 'fighter') {
      const lying = thing.state === 'dead' || (thing.state === 'knockdown' && thing.lyingSince != null);
      const B = thing.stats.body;
      return { x: thing.x, z: thing.z, h: thing.h, w: lying ? B.h * 0.9 : B.w, hgt: lying ? B.w * 0.5 : B.h, gone: thing.removeMe };
    }
    if (b.kind === 'piece') {
      return { x: thing.x, z: thing.z, h: Math.max(0, thing.h - Math.abs(thing.edge ?? 10)), w: 34, hgt: Math.abs(thing.edge ?? 14) * 1.6, gone: thing.dead || !thing.img.active };
    }
    return { x: thing.x, z: thing.z, h: Math.max(0, thing.h - thing.rad), w: Math.max(thing.bw, thing.bh), hgt: Math.min(thing.bw, thing.bh), gone: thing.dead || !thing.cont.active };
  }

  // One game tick. fires: [{ x, z, w, d }] regions that are erupting right now.
  update(fires) {
    const scene = this.scene;
    // 1. what's in the flames soaks up heat
    if (fires.length) {
      const test = (thing, kind, x, z, h) => {
        for (const f of fires) {
          if (Math.abs(x - f.x) <= f.w / 2 + 6 && Math.abs(z - f.z) <= f.d / 2 + 6 && h < 44) { this.rec(thing, kind).inFire = 2; return; }
        }
      };
      // (a body that's been cut up or taken apart burns as its pieces, not as a fighter)
      for (const f of scene.world.fighters) {
        if (f.team === 'enemy' && !f.execCut && !(f.fatality && f.fatality !== 'none')) test(f, 'fighter', f.x, f.z, f.h);
      }
      // (dropped weapons don't char: Nick 2026-12-27, the Penitent's ball "became a dark blue"
      //  lying in the street fire; iron doesn't burn black like flesh)
      for (const p of scene.cuts?.pieces ?? []) if (!p.weapon) test(p, 'piece', p.x, p.z, Math.max(0, p.h - Math.abs(p.edge ?? 10)));
      for (const c of scene.gore?.dismemberer?.chunks ?? []) test(c, 'chunk', c.x, c.z, Math.max(0, c.h - c.rad));
    }

    // 2. every burning thing moves along its own timeline
    let flamesWanted = 0;
    const tick = scene.world.frame;
    for (const [thing, b] of this.recs) {
      const p = this.place(thing, b);
      if (p.gone) { this.recs.delete(thing); continue; }
      if (b.inFire > 0) {
        b.inFire--;
        b.away = 0;
        if (!b.done) b.heat = Math.min(1, b.heat + BURN.soak);
        if (!b.lit && !b.done && b.heat >= BURN.catchAt) this.catchFire(b, thing);
      } else if (b.lit) {
        b.away++;
        // out of the fire: it gutters out unless it was well alight (or was killed by fire)
        if (!b.sustain && b.heat < BURN.sustainAt && b.away > BURN.residual) b.lit = false;
      }
      if (b.lit && !b.done) {
        b.heat = Math.min(1, b.heat + BURN.self);
        if (b.heat >= 1) { b.done = true; b.lit = false; b.cool = BURN.embers; }
      }
      if (b.cool > 0) b.cool--;

      // the look: pieces and chunks are tinted here; fighters by their own view (f.burn)
      if (b.kind === 'piece') {
        thing.burnRec = b; // (a jointed half draws its ragdoll with it: SpriteCut update)
        applyBurn(thing.img, b);
        if (!b.base) b.base = { x: thing.img.scaleX, y: thing.img.scaleY };
        const k = 1 - 0.05 * b.heat; // dries and tightens a little; never deforms
        thing.img.setScale(b.base.x * k, b.base.y * k);
      } else if (b.kind === 'chunk') {
        for (const img of thing.cont.list) if (img.setTint) applyBurn(img, b);
        thing.wounds = false; // cooked: no more wet smears
        if (b.heat > 0.4) { thing.fountains.length = 0; thing.drips = null; }
      } else if (b.heat > 0.35) {
        thing.burnDry = true;
      }
      if (b.kind === 'piece' && b.heat > 0.4) thing.bleed = 0; // cauterised

      // flames, smoke, embers — in proportion, and only near the camera
      const near = Math.abs(p.x - scene.cameras.main.midPoint.x) < 620;
      if (!near) continue;
      const fierce = b.lit ? 0.45 + 0.55 * Math.sin(Math.min(1, b.heat * 1.4) * Math.PI) : 0;
      if (b.lit) {
        const n = p.w > 50 ? 3 : p.w > 26 ? 2 : 1;
        for (let i = 0; i < n && flamesWanted < BURN.maxFlames; i++) {
          const fl = this.flame(flamesWanted++);
          const u = ((i + 0.5) / n - 0.5) * p.w * 0.8 + Math.sin(tick * 0.31 + b.seed + i * 2.1) * 3;
          const lift = Math.min(p.hgt * 0.55, 30) * (0.3 + 0.7 * Math.abs(Math.sin(b.seed + i * 1.7)));
          const hgt = (14 + p.hgt * 0.28) * fierce * (0.8 + 0.25 * Math.sin(tick * 0.9 + i * 1.3 + b.seed));
          fl.setVisible(true).setPosition(p.x + u, p.z - p.h - lift).setDisplaySize(7 + hgt * 0.32, Math.max(6, hgt))
            .setDepth(p.z + 0.9).setAlpha(0.9);
        }
        if (tick % 5 === 0) this.puff(p.x + rand(-p.w, p.w) * 0.35, p.z, p.h + p.hgt * 0.6, 0.5);
        if (tick % 7 === 0) this.ember(p);
        if (tick - this.lastSizzle > 34 && Math.abs(p.x - scene.player.x) < 500) {
          this.lastSizzle = tick + Math.floor(rand(0, 20));
          playSfx(scene, 'fireWhoosh', { x: p, volume: 0.09 + 0.06 * fierce, pitch: 1100 + rand(-200, 300), spread: 200, minGapMs: 200 }); // crackle / sizzle
        }
      } else if (b.cool > 0) {
        if (tick % 9 === 0) this.puff(p.x + rand(-p.w, p.w) * 0.3, p.z, p.h + p.hgt * 0.5, 0.35 * (b.cool / BURN.embers));
        if (tick % 16 === 0) this.ember(p);
      }
    }
    for (let i = flamesWanted; i < this.flames.length; i++) this.flames[i].setVisible(false);

    // 3. smoke drifts up and thins
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const s = this.smoke[i];
      s.life--;
      s.img.y -= s.vy; s.img.x += s.vx; s.vy *= 0.985;
      const t = s.life / s.max;
      s.img.setAlpha(s.a * t).setScale(s.s * (1.9 - t));
      if (s.life <= 0) { s.img.destroy(); this.smoke.splice(i, 1); }
    }
  }

  flame(i) {
    while (this.flames.length <= i) {
      this.flames.push(this.scene.add.image(0, 0, 'burn-flame').setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
    }
    return this.flames[i];
  }

  puff(x, z, h, alpha) {
    if (this.smoke.length >= BURN.maxSmoke) return;
    const img = this.scene.add.image(x, z - h, 'dot').setTint(0x1a1512).setDepth(z + 1.2);
    const life = Math.floor(rand(40, 70));
    this.smoke.push({ img, life, max: life, vy: rand(0.5, 1.1), vx: rand(-0.25, 0.25), a: alpha, s: rand(0.8, 1.5) });
  }

  ember(p) {
    this.scene.gore.spawn({
      x: p.x + rand(-p.w, p.w) * 0.4, z: p.z + rand(-2, 2), h: p.h + rand(2, p.hgt * 0.6),
      vx: rand(-25, 25), vz: 0, vh: rand(110, 230), tint: Math.random() < 0.5 ? 0xffb040 : 0xff6a20,
      scale: rand(0.15, 0.3), decal: false, life: Math.floor(rand(16, 30)),
    });
  }

  clear() {
    for (const f of this.flames) f.destroy();
    for (const s of this.smoke) s.img.destroy();
    this.flames = []; this.smoke = []; this.recs.clear();
  }
}
