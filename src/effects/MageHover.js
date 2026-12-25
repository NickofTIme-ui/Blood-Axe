// MageHover.js — The Mage's hover, dressed up on top of his painted strips
// (view/StripHeroView.js): only the picture, nothing here touches the fight.
//
//   - cloth: a WebGL shader ripples the painted cape and robe hem, a wave running down
//     the cloth and out along its tattered back edge, harder as he glides. His staff,
//     boots and lantern are found in each frame and left still, so only cloth moves.
//   - the float itself: a layered drift instead of one sine (a slow swell under a
//     quicker bob), a little sway with it, and the floor shadow breathing with height.
//   - magic: the painted rune circle on the floor under him, a glow at his boots,
//     motes rising through the updraft under his hem, and the hammer's crystal breathing
//     light and shedding sparks.
//
// All of it fades in while he hovers (idle / gliding) and out for everything else, so
// attacks, spells and finishers look exactly as before. On the canvas renderer the cloth
// shader is skipped; the rest still runs.

import { FX } from '../view/stripImporter.js';
import { DEPTH } from '../view/depths.js';

const TAU = Math.PI * 2;
const PIPE = 'MageCloth';
const HOVER_STATES = new Set(['idle', 'walk']);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

// ---------------------------------------------------------------- cloth shader

const FRAG = `
#define SHADER_NAME MAGE_CLOTH_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
uniform vec4 uFrame;   // the frame's uv rect (u0, v0, u1, v1)
uniform vec4 uBox;     // the figure inside it, 0..1 of the frame (x0, y0, x1, y1)
uniform vec2 uSize;    // the frame's size in texels
uniform vec2 uStaff;   // staff column (0..1 of the frame; < 0 = none), half width in texels
uniform float uTime;
uniform float uAmp;    // ripple, texels
uniform float uWind;   // extra streaming back, texels
uniform float uSide;   // 1 = side view (the cape trails left in the art), 0 = front / back
varying vec2 outTexCoord;
varying float outTintEffect;
varying vec4 outTint;

void main ()
{
    vec2 lp = (outTexCoord - uFrame.xy) / (uFrame.zw - uFrame.xy);
    vec2 bp = (lp - uBox.xy) / max(vec2(1e-3), uBox.zw - uBox.xy); // 0..1 over the figure
    // where the cloth hangs free: from the waist down, most at the trailing back edge
    float below = smoothstep(0.32, 0.98, bp.y);
    float back = mix(0.55, 1.0 - smoothstep(0.28, 0.66, bp.x), uSide);
    float front = mix(0.12, 1.0, back);
    // the staff stays put (with a margin wider than the ripple, so it's never smeared)
    float staff = 1.0;
    if (uStaff.x >= 0.0) {
        float d = abs(lp.x - uStaff.x) * uSize.x;
        staff = smoothstep(uStaff.y, uStaff.y + 2.5 * (uAmp + uWind) + 2.0, d);
    }
    float w = below * front * staff;
    // a wave running down and back through the cloth, a second, quicker one over it
    float ph = uTime * 2.3 - bp.y * 10.0 + bp.x * 6.0;
    float ph2 = uTime * 3.7 - bp.y * 17.0 - bp.x * 4.0;
    float gust = 0.5 + 0.5 * sin(uTime * 0.83 + bp.y * 3.0);
    vec2 off = vec2(
        (sin(ph) * 0.75 + sin(ph2) * 0.25) * uAmp + gust * uWind * (0.4 + 0.6 * back),
        cos(ph * 0.9 + 1.3) * uAmp * 0.3
    ) * w;
    vec2 uv = outTexCoord + off / uSize * (uFrame.zw - uFrame.xy);
    vec2 px = (uFrame.zw - uFrame.xy) / uSize;
    uv = clamp(uv, uFrame.xy + px * 0.5, uFrame.zw - px * 0.5);
    vec4 texture = texture2D(uMainSampler, uv);
    vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);
    vec4 color = texture * texel;
    if (outTintEffect == 1.0)
    {
        color.rgb = mix(texture.rgb, outTint.bgr * outTint.a, texture.a);
    }
    else if (outTintEffect == 2.0)
    {
        color = texel;
    }
    gl_FragColor = color;
}
`;

// One sprite per batch: its uniforms are set, it's drawn, the batch is closed.
function clothPipeline(game) {
  const Single = Phaser.Renderer.WebGL.Pipelines.SinglePipeline;
  class MageClothPipeline extends Single {
    constructor() { super({ game, name: PIPE, fragShader: FRAG }); }
    batchSprite(go, camera, parent) {
      const c = go.cloth;
      this.flush();
      if (c) {
        const fr = go.frame;
        this.set4f('uFrame', fr.u0, fr.v0, fr.u1, fr.v1);
        this.set4f('uBox', c.box[0], c.box[1], c.box[2], c.box[3]);
        this.set2f('uSize', fr.cutWidth, fr.cutHeight);
        this.set2f('uStaff', c.staff, c.staffHalf);
        this.set1f('uTime', c.time);
        this.set1f('uAmp', c.amp);
        this.set1f('uWind', c.wind);
        this.set1f('uSide', c.side);
      }
      super.batchSprite(go, camera, parent);
      this.flush();
    }
  }
  return new MageClothPipeline();
}

function ensurePipeline(scene) {
  const r = scene.sys.renderer;
  if (!r || r.type !== Phaser.WEBGL || !Phaser.Renderer?.WebGL?.Pipelines?.SinglePipeline) return false;
  try {
    if (!r.pipelines.has(PIPE)) r.pipelines.add(PIPE, clothPipeline(scene.sys.game));
    return true;
  } catch (err) {
    console.warn('[mage] cloth shader unavailable', err);
    return false;
  }
}

// ---------------------------------------------------------------- frame reading

// What's where in one painted frame (texels of the frame): the figure's box, the staff's
// column, the lantern. Read once per frame from the cut strip's canvas, then cached.
const frameInfo = new Map();
function readFrame(tex, frameName, src = tex.getSourceImage()) {
  const key = `${tex.key}:${frameName}`;
  if (frameInfo.has(key)) return frameInfo.get(key);
  let info = null;
  try {
    const fr = tex.get(frameName);
    const W = fr.cutWidth; const H = fr.cutHeight;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(src, fr.cutX, fr.cutY, W, H, 0, 0, W, H);
    const d = cx.getImageData(0, 0, W, H).data;
    let x0 = W; let y0 = H; let x1 = 0; let y1 = 0;
    const wood = new Float32Array(W);
    let lx = 0; let ly = 0; let ln = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (d[i + 3] < 40) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        const r = d[i]; const g = d[i + 1]; const b = d[i + 2];
        // the lantern: hot orange-yellow light
        if (r > 200 && g > 90 && b < 110 && r - b > 120) { lx += x; ly += y; ln++; }
        // staff wood: a dull warm brown (not the bright gold trim, not the navy cloth)
        if (r > b + 22 && g > b + 4 && r < 185 && r > 45 && g < 140) wood[x]++;
      }
    }
    if (x1 > x0) {
      // the staff: the column with the most wood in it, if it really is a long run
      let best = 0; let bx = -1;
      for (let x = 1; x < W - 1; x++) { const s = wood[x - 1] + wood[x] + wood[x + 1]; if (s > best) { best = s; bx = x; } }
      let staff = -1; let staffHalf = 0;
      if (bx >= 0 && best / 3 > (y1 - y0) * 0.35) {
        let a = bx; let b = bx;
        while (a > 0 && wood[a - 1] > best / 3 * 0.35) a--;
        while (b < W - 1 && wood[b + 1] > best / 3 * 0.35) b++;
        staff = (a + b) / 2 / W;
        staffHalf = Math.min(14, (b - a) / 2 + 2);
      }
      info = {
        W, H,
        box: [x0 / W, y0 / H, x1 / W, y1 / H],
        staff, staffHalf,
        lantern: ln > 6 ? { x: lx / ln, y: ly / ln } : null,
        feet: { x: (x0 + x1) / 2, y: y1 },
      };
    }
  } catch (err) {
    info = null;
  }
  frameInfo.set(key, info);
  return info;
}

// His standing and drifting poses read while the level loads. (Each was read the first time it
// was drawn, and pulling the sheet back off the graphics card for one pose stopped the game for
// some 20 ms: here a sheet is copied once and all its poses read from the copy.)
function warmHover(scene) {
  for (const strip of ['idle', 'hover', 'hoverU', 'hoverD']) {
    const key = `hero-mage-${strip}`;
    if (!scene.textures.exists(key)) continue;
    const tex = scene.textures.get(key);
    const names = tex.getFrameNames().filter((n) => !frameInfo.has(`${key}:${n}`));
    if (!names.length) continue;
    const sheet = tex.getSourceImage();
    const copy = document.createElement('canvas'); copy.width = sheet.width; copy.height = sheet.height;
    copy.getContext('2d', { willReadFrequently: true }).drawImage(sheet, 0, 0);
    for (const n of names) readFrame(tex, n, copy);
    copy.width = copy.height = 0;
  }
}

// ---------------------------------------------------------------- the hover

export class MageHover {
  constructor(scene, view) {
    this.scene = scene;
    this.view = view;
    this.f = view.f;
    this.shader = ensurePipeline(scene);
    warmHover(scene);
    this.k = 0;          // how much he's hovering right now (eased 0..1)
    this.t = Math.random() * 100;
    this.sway = 0;
    this.lastLift = 0;
    this.speedK = 0;
    this.motes = [];
    this.sparks = [];
    this.glows = [];
    this.back = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.front = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
  }

  // One gentle five-second rise/fall (px, up = positive), with almost no sway
  // (degrees) that follows it. Called by the view before it places the sprite.
  motion(downed) {
    const t = this.t;
    const lift = downed ? 0 : Math.sin(t * TAU / 300) * 2.2;
    const v = lift - this.lastLift;
    this.lastLift = lift;
    this.sway += (Math.sin(t * TAU / 420 + 0.4) * 0.22 - this.sway) * 0.08;
    return { lift, sway: this.sway * this.k, rising: v };
  }

  update(sprite, ref, downed) {
    const f = this.f;
    const st = f.state;
    // he's not on screen (hidden, or a companion gone off ahead): nothing of the hover stays
    if (!sprite.visible || ref === null) {
      if (sprite.cloth) { sprite.cloth = null; sprite.resetPipeline(); }
      this.hide();
      return;
    }
    const frozen = f.hitstop > 0;
    const tick = f.world?.frame ?? 0;
    const dt = this.lastTick == null ? 0 : Math.max(0, Math.min(4, tick - this.lastTick));
    this.lastTick = tick;
    if (!frozen) this.t += dt;
    const on = HOVER_STATES.has(st) && !downed && !f.sprinting;
    this.k += ((on ? 1 : 0) - this.k) * (on ? 0.08 : 0.25);
    const speed = clamp01(Math.hypot(f.vx, f.vz) / Math.max(1, f.stats.walkSpeed));
    this.speedK += ((st === 'walk' ? speed : 0) - this.speedK) * 0.06;

    // ---- the cloth (the strip and its view decide which way the art faces)
    const strip = ref ? ref.split(':')[0] : '';
    // (only the hover's own poses are read, never a swing's: `k` lingers a moment after he strikes)
    const info = ref && (on || frameInfo.has(`${sprite.texture.key}:${sprite.frame.name}`)) ? readFrame(sprite.texture, sprite.frame.name) : null;
    if (this.shader && on && info && this.k > 0.02) {
      sprite.cloth = {
        box: info.box, staff: info.staff, staffHalf: info.staffHalf,
        time: this.t / 60,
        amp: (0.65 + this.speedK * 2.95) * this.k * 2,
        wind: (0.15 + this.speedK * 4.95) * this.k * 2,
        side: strip === 'hoverU' || strip === 'hoverD' ? 0 : 1,
      };
      if (sprite.pipeline?.name !== PIPE) sprite.setPipeline(PIPE);
    } else if (sprite.cloth) {
      sprite.cloth = null;
      sprite.resetPipeline();
    }

    this.draw(sprite, info);
  }

  // frame texel -> world
  toWorld(sprite, x, y) {
    const ox = sprite.displayOriginX; const oy = sprite.displayOriginY;
    const lx = (x - ox) * sprite.scaleX; const ly = (y - oy) * sprite.scaleY;
    const a = sprite.rotation;
    return { x: sprite.x + lx * Math.cos(a) - ly * Math.sin(a), y: sprite.y + lx * Math.sin(a) + ly * Math.cos(a) };
  }

  draw(sprite, info) {
    const f = this.f;
    const k = this.k;
    const bk = this.back; const fr = this.front;
    bk.clear(); fr.clear();
    for (const g of this.glows) g?.setVisible(false);
    bk.setDepth(f.z - 0.3); fr.setDepth(f.z + 0.3);
    const alpha = sprite.alpha;
    const frozen = f.hitstop > 0;
    const t = this.t;
    const s = Math.abs(sprite.scaleX) * this.view.sheet.res; // world scale (depth)

    // ---- the rune circle on the floor, brighter as he sinks
    if (k > 0.02) {
      const gx = f.x; const gy = f.z;
      const near = 0.75 + 0.25 * Math.sin(t * f.stats.hover.driftRate + Math.PI);
      const a0 = k * alpha * (0.42 + 0.18 * near);
      // the painted circle of runes (assets/fx/mage-runes-floor-strip.png) lying under him; it
      // breathes, and now and then a rune flares (it was rings, spokes and a star drawn in lines)
      const P = FX.magerunes;
      if (P) {
        this.circle ??= this.scene.add.image(gx, gy, P.key, 'f0').setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.shadows + 1);
        const flare = Math.sin(t * 0.021) + Math.sin(t * 0.13) > 1.9;
        this.circle.setVisible(true).setFrame(flare ? 'f1' : 'f0').setPosition(gx, gy)
          .setScale((92 * s) / P.fw * (0.97 + 0.03 * near)).setAlpha(Math.min(1, a0 * (flare ? 0.9 : 1.5)));
      }
    } else this.circle?.setVisible(false);

    if (!info) { this.tickParticles(frozen, alpha); return; }

    // ---- the glow under his boots and the updraft between him and the floor
    const feet = this.toWorld(sprite, info.feet.x, info.feet.y);
    if (k > 0.02) {
      const pulse = 0.8 + 0.2 * Math.sin(t * 0.09);
      this.glow(0, feet.x, feet.y + 2, 34 * s, 12 * s, 0x8a7aff, 0.3 * k * alpha * pulse, f.z + 0.3);
      if (!frozen && Math.random() < 0.3 * k) {
        const front = Math.random() < 0.5;
        this.motes.push({
          x: f.x + (Math.random() - 0.5) * 34 * s, y: f.z + (Math.random() - 0.3) * 4, z: front,
          vx: (Math.random() - 0.5) * 0.3 - f.vx * 0.002, vy: -(0.5 + Math.random() * 0.8),
          life: 0, max: 40 + Math.random() * 40, top: feet.y - 30 * s - Math.random() * 30 * s,
          c: Math.random() < 0.65 ? 0xffa040 : Math.random() < 0.6 ? 0xffe0a0 : 0x8a9cff, r: 0.6 + Math.random() * 0.8,
        });
      }
    }

    // ---- the lantern: breathing light and the odd spark lifting off it
    if (info.lantern && k > 0.02) {
      const L = this.toWorld(sprite, info.lantern.x, info.lantern.y);
      const flick = 0.85 + Math.sin(t * 0.21) * 0.08 + Math.sin(t * 0.63) * 0.05 + (Math.random() - 0.5) * 0.05;
      const a0 = k * alpha * flick;
      // the wide halo goes behind him (a rim of light, not a wash over his face)
      this.glow(1, L.x, L.y, 52 * s, 52 * s, 0x6a5aff, 0.3 * a0, f.z - 0.3);
      this.glow(2, L.x, L.y, 16 * s, 16 * s, 0xb8c8ff, 0.28 * a0, f.z + 0.3);
      if (!frozen && Math.random() < 0.12 * k) {
        this.sparks.push({ x: L.x + (Math.random() - 0.5) * 8 * s, y: L.y - 4 * s, vx: (Math.random() - 0.5) * 0.5 - f.vx * 0.003, vy: -(0.4 + Math.random() * 0.7), life: 0, max: 30 + Math.random() * 30 });
      }
    }
    this.tickParticles(frozen, alpha);
  }

  // a soft pool of light (the shared soft puff), one image to each of the three places
  glow(i, x, y, w, h, tint, alpha, depth) {
    if (!this.scene.textures.exists('soft')) return;
    const g = this.glows[i] ??= this.scene.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD);
    g.setVisible(true).setPosition(x, y).setDisplaySize(w, h).setTint(tint).setAlpha(alpha).setDepth(depth);
  }

  tickParticles(frozen, alpha) {
    const bk = this.back; const fr = this.front;
    const t = this.t;
    this.motes = this.motes.filter((m) => {
      if (!frozen) { m.life++; m.x += m.vx + Math.sin((t + m.max) * 0.08) * 0.2; m.y += m.vy; }
      const u = m.life / m.max;
      if (u >= 1 || m.y < m.top) return false;
      const a = Math.sin(u * Math.PI) * 0.65 * alpha;
      (m.z ? fr : bk).fillStyle(m.c, a).fillCircle(m.x, m.y, m.r);
      (m.z ? fr : bk).fillStyle(m.c, a * 0.18).fillCircle(m.x, m.y, m.r * 2.4);
      return true;
    });
    this.sparks = this.sparks.filter((p) => {
      if (!frozen) { p.life++; p.x += p.vx + Math.sin((t + p.max) * 0.15) * 0.25; p.y += p.vy; p.vy *= 0.985; }
      const u = p.life / p.max;
      if (u >= 1) return false;
      const a = (1 - u) * 0.9 * alpha;
      fr.fillStyle(u < 0.4 ? 0xffe0a0 : 0xff7a30, a).fillCircle(p.x, p.y, 1.1 * (1 - u * 0.5));
      return true;
    });
  }

  // Gone at once, not faded: the circle, the glows and every mote and spark. For when the
  // view stops updating him (a companion off out of sight) or his sprite is hidden.
  hide() {
    this.k = 0;
    this.speedK = 0;
    this.motes = [];
    this.sparks = [];
    for (const g of this.glows) g?.setVisible(false);
    this.circle?.setVisible(false);
    this.back.clear();
    this.front.clear();
  }

  destroy() {
    for (const g of this.glows) g?.destroy();
    this.circle?.destroy();
    this.back.destroy();
    this.front.destroy();
  }
}
