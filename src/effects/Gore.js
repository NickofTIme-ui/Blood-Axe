// Gore.js — Stylized blood: particle bursts on hit, splatter that stays on the floor,
// bigger "finisher" effects on kills, and non-gory sparks for blocks/parries.
//
// Gore level comes from SETTINGS.gore.level (0 OFF, 1 LOW, 2 FULL; G cycles it in game).
// Floor decals are painted onto one big RenderTexture, so thousands of splats cost
// no more than one image.

import { SETTINGS } from '../config/settings.js';
import { DEPTH } from '../view/depths.js';
import { Dismember } from './Dismember.js';
import { landDebris, PHYSICS } from './Physics.js';
import { debrisTint } from '../view/propGround.js';
const SQUARE = 'px'; // (the flat square bit other views still ask for: swapped for a painted one, paintedBit)

const BLOOD = [0x8a0303, 0xa10a0a, 0x6e0202, 0xb3120f];
const DECAL = [0x5a0000, 0x6b0505, 0x4a0000];
const GRAVITY = 1400;

const rand = (a, b) => a + Math.random() * (b - a);

// 'soft': a round puff that fades to nothing at its edge (mist, smoke, fire), painted once.
export function softTex(scene) {
  if (scene.textures.exists('soft')) return;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  scene.textures.addCanvas('soft', c);
}
// widest strip of the floor's blood layer (one RenderTexture each)
const DECAL_TILE = 2048;
const DECAL_REACH = 320; // (half the widest stamp, with room to spare)
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Gore {
  constructor(scene) {
    this.scene = scene;
    if(scene.textures.exists('blood-ink-sheet')) {
      const tex=scene.textures.get('blood-ink-sheet'),src=tex.getSourceImage();
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      const w=Math.floor(src.width/2),h=Math.floor(src.height/2);
      for(let i=0;i<4;i++)if(!tex.has(`ink-${i}`))tex.add(`ink-${i}`,0,(i%2)*w,Math.floor(i/2)*h,w,h);
      // the painted droplet (top left) cut tight to its paint, so it is drawn at its own
      // shape and never squashed into a rod: the whole teardrop for fast drops, and just its
      // round head for slow ones (sheet is 1254 square: the drop sits at 57..577 x 221..389)
      const k=w/627;
      if(!tex.has('ink-drop'))tex.add('ink-drop',0,57*k,221*k,520*k,168*k);
      if(!tex.has('ink-bead'))tex.add('ink-bead',0,57*k,221*k,240*k,168*k);
      this.bloodArt=true;
    }
    this.drops = []; // flying blood, gibs and sparks
    const W = SETTINGS.world;
    this.rtY = W.floorTop - 60;
    // (the whole stage, not the test arena's 5600: a campaign level runs to 9400 and more,
    // and past the old edge blood stopped staining the floor. In strips, so no texture
    // is wider than a GPU will take)
    const width = scene.stageWidth ?? W.width;
    this.decalTiles = [];
    for (let x0 = 0; x0 < width; x0 += DECAL_TILE) {
      const rt = scene.add.renderTexture(x0, this.rtY, Math.min(DECAL_TILE, width - x0), SETTINGS.height - this.rtY)
        .setOrigin(0, 0).setDepth(DEPTH.decals);
      this.decalTiles.push({ x0, x1: x0 + rt.width, rt });
    }
    this.stamp = scene.make.image({ key: 'dot', add: false });
    // (stamps are queued and painted together once a frame: drawing into a strip costs a
    // copy of the whole strip, so one copy per frame instead of one per drop of blood)
    this.decalQueue = [];
    scene.events?.on('postupdate', this.flushDecals, this);
    scene.events?.once('shutdown', () => scene.events.off('postupdate', this.flushDecals, this));
    this.dismemberer = new Dismember(this);
    this.dismemberer.minZ = W.floorTop;
    this.dismemberer.maxZ = W.floorBottom;
    this.dismemberer.minX = W.edgePadding;
    this.dismemberer.maxX = width - W.edgePadding;
    this.puffs = [];
    softTex(scene);
  }

  get decalsLive() { return this.decalTiles[0]?.rt.active ?? false; }

  // Stamp `this.stamp` onto the floor at world x (y is already relative to rtY): into every
  // strip it might overlap, so a splat on a seam isn't cut in half. Queued as the stamp
  // looks now; painted at the end of the frame's update (flushDecals).
  drawDecal(x, y) {
    // (never wider than a strip's reach: a stamp left on a big frame once smeared one dark
    // mark over the whole floor, see scorch)
    const st = this.stamp, wide = Math.max(st.displayWidth, st.displayHeight);
    if (wide > DECAL_REACH * 2) st.setScale(st.scaleX * DECAL_REACH * 2 / wide, st.scaleY * DECAL_REACH * 2 / wide);
    for (const t of this.decalTiles) {
      if (x + DECAL_REACH < t.x0 || x - DECAL_REACH > t.x1) continue;
      this.decalQueue.push({ t, x: x - t.x0, y, key: st.texture.key, frame: st.frame.name, tint: st.tintTopLeft, sx: st.scaleX, sy: st.scaleY, rot: st.rotation, alpha: st.alpha });
    }
  }

  flushDecals() {
    const Q = this.decalQueue;
    if (!Q.length) return;
    this.decalQueue = [];
    const st = this.stamp;
    const keep = { key: st.texture.key, frame: st.frame.name, tint: st.tintTopLeft, sx: st.scaleX, sy: st.scaleY, rot: st.rotation, alpha: st.alpha, x: st.x, y: st.y };
    const look = (e) => {
      if (st.texture.key !== e.key || st.frame.name !== e.frame) st.setTexture(e.key, e.frame);
      st.setTint(e.tint).setScale(e.sx, e.sy).setRotation(e.rot).setAlpha(e.alpha).setPosition(e.x, e.y);
    };
    for (const t of this.decalTiles) {
      let open = false;
      for (const e of Q) {
        if (e.t !== t) continue;
        if (!t.rt.active) break;
        if (!open) { t.rt.beginDraw(); open = true; }
        look(e);
        t.rt.batchDraw(st);
      }
      if (open) t.rt.endDraw();
    }
    look(keep);
  }

  get level() { return SETTINGS.gore.level; }
  get amount() { return [0, 0.35, 2.7][this.level] ?? 2.7; }

  // ------------------------------------------------------------ spawning

  spawn({ x, z, h, vx, vz, vh, tint, scale, texture = 'dot', frame, decal = true, life = 999, spin = 0, material = null }) {
    if (texture === SQUARE) ({ texture, tint, scale } = this.paintedBit(material, tint, scale, life));
    if (this.drops.length >= SETTINGS.gore.maxDrops) {
      const old = this.drops.shift();
      old.img.destroy();
    }
    const blood=this.bloodArt&&texture==='dot'&&decal&&!material;
    // (Nick 2026-12-05: blood flew as ruler-straight lines. The jet painting was squashed
    // to a sliver, so its streaks read as parallel rods. Now every drop is the painted
    // droplet at its own shape: round head leading, tail trailing, turning with its arc
    // as gravity bends it, a little longer while it is fast. Mostly small, a few big.)
    const fast=blood&&Math.hypot(vx,vh)>260;
    const img = this.scene.add.image(x, z - h, blood?'blood-ink-sheet':texture,blood?(fast?'ink-drop':'ink-bead'):frame).setTint(blood?0xffffff:tint).setScale(scale);
    const thick=blood?(Math.random()<0.12?rand(7,11):rand(2.6,6))*Math.max(0.45,scale):0;
    const d={ img, x, z, h, vx, vz, vh, scale, decal, life, spin, material, blood, thick, aspect: fast?520/168:240/168 };
    if(blood){img.setFlipX(true);this.shapeDrop(d);}
    this.drops.push(d);
  }

  // The flat 4 px square ('px') loose bits used to be (Nick's old-art sweep, 2026-12-13:
  // flat coloured squares flying off every break): a painted bit of the same kind and
  // size in its place (view/propArt.js debris, assets/env/props2/rubble.png): a splinter
  // off wood, a pottery shard, a stone chip or a crumb of grit off stone, lit to the level;
  // a spark (no material, short-lived) a round glowing dot.
  paintedBit(material, tint, scale, life) {
    const T = this.scene.textures;
    const has = (keys) => keys.filter((k) => T.exists(k));
    const px = 4 * scale; // (how big the square was)
    let keys = [];
    if (material === PHYSICS.stone) {
      // grey (stone, iron) or brown (earth): the colour it was given says which
      const r = (tint >> 16) & 255, b = tint & 255;
      keys = has(r - b > 24 ? ['deb-clod-0', 'deb-clod-1', 'deb-clod-2', 'deb-clod-3', 'deb-clod-4', 'deb-clod-5'] : ['deb-stone-0', 'deb-stone-1', 'deb-stone-2', 'deb-stone-3', 'deb-stone-4', 'deb-stone-5']);
    } else if (material === PHYSICS.pottery) keys = has(['deb-shard-0', 'deb-shard-1', 'deb-shard-2']);
    else if (material === PHYSICS.wood) {
      const r = (tint >> 16) & 255, g = (tint >> 8) & 255;
      keys = has(r > 150 && g > 110 ? ['deb-straw-0', 'deb-straw-1'] : ['deb-splinter-1', 'deb-splinter-2', 'deb-splinter-3']);
    }
    if (!keys.length) return material || life > 60 ? { texture: SQUARE, tint, scale } : { texture: 'dot', tint, scale: scale * 0.8 };
    const key = keys[Math.floor(Math.random() * keys.length)];
    const fh = T.getFrame(key)?.cutHeight || 40;
    return { texture: key, tint: debrisTint(this.scene.stage?.data?.id), scale: Math.max(7, px * 1.8) / fh };
  }

  // a flying drop: its length from its speed (a fast one draws out, a slow one rounds up),
  // pointing the way it is going right now
  shapeDrop(d){
    const sp=Math.hypot(d.vx,d.vh);
    d.img.setDisplaySize(d.thick*d.aspect*(0.8+Math.min(0.55,sp/1400)),d.thick).setRotation(Math.atan2(d.vz-d.vh,d.vx));
  }

  // A spray of blood. dir = direction the hit was travelling (-1/1).
  burst(x, z, h, dir, count, power = 1) {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x, z: z + rand(-4, 4), h,
        vx: dir * rand(40, 280) * power + rand(-40, 40),
        vz: rand(-50, 50),
        vh: rand(40, 320) * power,
        tint: pick(BLOOD),
        scale: rand(0.3, 0.9) * (this.level === 1 ? 0.8 : 1),
      });
    }
  }

  // A painted effect (view/propArt.js fx_hits: 'fx-flash', 'fx-streak', 'fx-drops',
  // 'fx-splash', 'fx-dust', 'fx-splinters', 'fx-fireburst', 'fx-smoke'), played once: it
  // pops up at `size` px across, grows a little and fades. False if it isn't painted.
  fx(key, x, y, depth, { size = 60, tint = null, add = false, dur = 160, grow = 1.4, rot = 0, flip = false, alpha = 1, drift = 0 } = {}) {
    const T = this.scene.textures;
    if (!T.exists(key)) return false;
    const img = this.scene.add.image(x, y, key).setDepth(depth).setRotation(rot).setFlipX(flip).setAlpha(alpha);
    img.setScale(size / T.get(key).getSourceImage().width);
    if (tint != null) img.setTint(tint);
    if (add) img.setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: img, scale: img.scale * grow, alpha: 0, y: y - drift, duration: dur, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
    return true;
  }

  // A painted effect that plays (view/propArt.js fx_strips: `fxa-<name>-0..5`): six frames,
  // `ms` each, at `size` px across. False if it isn't painted.
  fxAnim(name, x, y, depth, { size = 80, tint = null, add = false, ms = 45, flip = false, rot = 0, alpha = 1 } = {}) {
    const T = this.scene.textures;
    if (!T.exists(`fxa-${name}-0`)) return false;
    const img = this.scene.add.image(x, y, `fxa-${name}-0`).setDepth(depth).setFlipX(flip).setRotation(rot).setAlpha(alpha);
    img.setScale(size / T.get(`fxa-${name}-0`).getSourceImage().width);
    if (tint != null) img.setTint(tint);
    if (add) img.setBlendMode(Phaser.BlendModes.ADD);
    let f = 0;
    this.scene.time.addEvent({ delay: ms, repeat: 5, callback: () => { f++; if (f > 5 || !img.active) { img.destroy(); return; } img.setTexture(`fxa-${name}-${f}`); } });
    return true;
  }

  // Non-gory impact sparks (shown even with gore OFF): the painted flash and a streak or two
  // of sparks flying off it (Nick, 2026-11-02: the old dots were the last of the old art).
  spark(x, z, h, color = 0xfff2a0, count = 8) {
    // (the painted impact, playing; tinted toward the spark's colour)
    if (this.fxAnim('impact', x, z - h, z + 2, { size: 40 + count * 2.5, tint: color === 0xffffff ? null : color, add: true, ms: 35, rot: rand(-0.4, 0.4), flip: Math.random() < 0.5 })) return;
    if (this.fx('fx-flash', x, z - h, z + 2, { size: 26 + count * 2.2, tint: color, add: true, dur: 140, grow: 1.6 })) {
      for (let i = 0; i < Math.min(3, Math.ceil(count / 8)); i++) {
        this.fx('fx-streak', x, z - h, z + 2, { size: 20 + count * 1.6, tint: color, add: true, dur: 170, grow: 1.5, rot: rand(0, Math.PI * 2), flip: Math.random() < 0.5 });
      }
      return;
    }
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(120, 380);
      this.spawn({
        x, z, h, vx: Math.cos(a) * s, vz: 0, vh: Math.sin(a) * s,
        tint: color, scale: rand(0.25, 0.5), decal: false, life: Math.floor(rand(8, 16)),
      });
    }
  }

  // ------------------------------------------------------------ reactions

  onHit(e) {
    // (the light of the blow is effects/ImpactLayers.js: a thin spark along the cut, never a
    // flash over the wound)
    if (this.level === 0) return;
    // a spray of blood thrown the way it went
    if (!this.fxAnim('blood', e.x + e.dir * 22, e.z - e.h, e.z + 2, { size: (70 + Math.min(70, e.damage * 2.4)) * (this.level === 1 ? 0.7 : 1), ms: 40, flip: e.dir < 0 })) this.fx('fx-drops', e.x + e.dir * 18, e.z - e.h, e.z + 2, { size: (50 + Math.min(60, e.damage * 2)) * (this.level === 1 ? 0.7 : 1), dur: 260, grow: 1.25, flip: e.dir < 0, alpha: 0.95, drift: -8 });
    const count = Math.round(Math.min(40, 4 + e.damage * 1.3) * this.amount);
    this.burst(e.x, e.z, e.h, e.dir, count, e.move.hitstop >= 8 ? 1.4 : 1);
    this.splat(e.defender.x + e.dir * rand(5, 30), e.z + rand(-4, 4), rand(0.8, 1.6));
  }

  // view: the victim's view. Rigged enemies (EnemyView) can be taken apart.
  // Returns true if the body came apart (so the caller can shout about it).
  onKill(e, view) {
    if (this.level === 0) return this.spark(e.x, e.z, e.h, 0xffffff, 16), false;
    const victim = e.defender;
    this.burst(e.x, e.z, e.h, e.dir, Math.round(70 * this.amount), 1.7);

    // an enemy drawn with painted strips comes apart as that painting (effects/SpriteCut.js),
    // never as the old paper doll underneath it
    if (e.fatality && e.fatality !== 'none' && this.cutSprite(e.fatality, view, e)) return true;

    // a war hound cut down by a heavy blade is torn to chunks too (it has no fatalities of
    // its own: CombatSystem only picks them for men with painted art)
    if (view?.painted && view.img && victim?.stats?.view === 'hound' && !view.cutAway && this.level >= 1
      && ['slash', 'chop', 'cleave', 'crush', 'explosive'].includes(e.move?.cut) && Math.random() < 0.6
      && this.chunkKill('hound', view, e, e.dir || victim.facing)) return true;

    if (view?.snapshot && e.fatality && e.fatality !== 'none') {
      const snap = view.snapshot();
      view.hideAll();
      return this.dismember(e.fatality, snap, e);
    }

    if (this.level >= 2) {
      // Painted flesh replaces the old solid square kill particles.
      this.dismemberer.bits(e.x,e.z-e.h,e.z,['meat1','meat2'],2,.65,e.dir);
    }
    // A pool spreads under the body once it lands.
    const pool = () => {
      if (!this.decalsLive) return;
      for (let i = 0; i < 6; i++) this.splat(victim.x + rand(-30, 30), victim.z + rand(-5, 5), rand(2.5, 4.5), 0.6);
    };
    this.scene.time.delayedCall(700, pool);
    return false;
  }

  // A killing blow on a painted enemy (view/SpriteEnemyView.js): the frame on screen is
  // divided along the cut and the pieces thrown. Returns false if this view can't be cut
  // that way (no painted sprite showing), so the caller falls back to the doll.
  //   decap / headPop  the head comes off at the neck (flung, or popped straight up)
  //   halfH            cut through at the waist, the top half thrown clear
  //   halfV            lengthwise through the body; both sides tumble independently
  //   limbs            the legs taken at the knee, the body dropping where it stood
  //   explode          torn to pieces (blowApart), in a storm of meat
  cutSprite(type, view, e) {
    const cuts = this.scene.cuts;
    view?.prepareCut?.(); // (down as a ragdoll: back to his painted lying pose to be cut)
    if (!cuts || !view?.sheet || !view.sprite?.visible || view.cutAway) return false;
    const dir = e.dir || view.f.facing;
    const cut = { decap: 'neck', headPop: 'neck', halfH: 'waist', halfV: 'vertical', limbs: 'legs', explode: 'waist' }[type];
    if (!cut) return false;
    const f = view.f;
    const mid = f.h + f.stats.body.h * 0.5;
    // a mine doesn't cut a man in two: there are no halves, only what's left of him
    if (type === 'explode' && e.move?.fx === 'mine') return this.blowApart(view, e, { pieces: 15, power: 1.15 });
    // the deadfall's spikes: the whole of him, thrown on the way the trunk swings, guts and all,
    // for bullet time to linger on (not the stampede's lean spill: Nick, 2027-01-01)
    if (type === 'explode' && e.move?.fx === 'deadfall') return this.blowApart(view, e, { pieces: 14, power: 1.3, push: dir * 380 });
    if (type === 'explode' && e.move?.fx === 'trample') return this.blowApart(view,e,{pieces:10,power:1.15,push:dir*260,lean:true});
    // anything else that blows a man up (a lotus, a rupture, a crushing crit) tears him
    // into fewer, bigger pieces, thrown the way the blow was going
    if (type === 'explode') return this.blowApart(view, e, { pieces: 9, power: 0.95, push: dir * 140 });
    if (e.sentence && cut === 'neck' && e.body) return this.sentenceCut(view, e, type, dir);
    // SKULL CRUSHED: the head caved in where it sits, never popped off whole (Nick 2026-12-20)
    if (type === 'headPop' && this.crushKill(view, e, dir)) return true;
    // a body cut through at the waist or the legs comes apart in torn CHUNKS that tumble
    // and settle, not two long clean slices (Nick 2026-12-06; SpriteCut.chunk). Head to
    // groin is the exception: chunks hid it completely, and Nick wants to SEE him split in
    // half (2026-12-27), so halfV stays two halves, parted along a torn, bony wound
    // (SpriteCut.bake), with his insides spilling out between them.
    if (['halfH', 'limbs'].includes(type) && this.chunkKill(type, view, e, dir)) return true;
    const { upper, lower } = cuts.split(view, cut, dir, {
      impact:Number.isFinite(e.h)?Math.max(0,Math.min(1,(e.h-f.h)/f.stats.body.h)):null,
      impactSide:Number.isFinite(e.x)?(e.x-f.x)/f.stats.body.w*(Math.sign(view.sprite.scaleX)||1):0,
      // The blow supplies the broad direction; variation stays within the torso band.
      tilt: e.move?.cut === 'chop' ? rand(0.65, 1) : rand(0.15, 0.65),
    });
    view.cutAway = true;
    view.hideAll();
    if (type === 'decap') cuts.launch(upper, dir * rand(180, 420), rand(380, 520), dir * rand(9, 16));
    else if (type === 'headPop') this.burstHead(view, upper, dir); // (no painted kneel to crush him in: the head bursts)
    else if (type === 'halfH') cuts.launch(upper, dir * rand(160, 320), rand(260, 380), dir * rand(5, 9));
    else if (type === 'halfV') {
      const face=Math.sign(view.sprite.scaleX)||f.facing;
      const spread=e.attachedSplit?rand(35,55):rand(85,150);
      cuts.launch(upper, -face*spread+dir*35,rand(140,220),-face*rand(2,4));
      cuts.launch(lower, face*spread+dir*35,rand(110,190),face*rand(2,4));
      if(e.attachedSplit)cuts.attachSplit(upper,lower);
      // Spill from the opened abdomen, rather than dropping unrelated limb art.
      const D=this.dismemberer,belly=f.z-f.h-f.stats.body.h*.42;
      const skin=f.stats.look.skin;
      D.skin=typeof skin==='number'?`#${skin.toString(16).padStart(6,'0')}`:(skin??'#b06a48');
      D.bits(f.x,belly,f.z,['organ','gut'],2,.4,0);
      D.rope({x:f.x-5,y:belly},f.z,{chunk:upper,lenU:42,dir:-face,power:.3,copies:1});
      if(!e.attachedSplit)D.rope({x:f.x+5,y:belly+6},f.z,{chunk:lower,lenU:30,dir:face,power:.25,copies:1}); // (both sides trail him)
      this.mist?.(f.x,f.z,mid,10);
    }
    else if (type === 'limbs') cuts.launch(upper, dir * rand(20, 70), rand(120, 180), dir * rand(1, 2.5));
    view.ragdollCut?.(type, upper, lower); // (what's left of him flops: view/Ragdoll.js)
    this.burst(f.x, f.z, mid, dir, Math.round(60 * this.amount), 1.6);
    return true;
  }

  // SKULL CRUSHED on a man with a painted kneel (Nick 2026-12-20: "make this guy's head
  // smashed in, to make the game feel more brutal"): the blow hammers him down onto his
  // knees with his skull caved in (effects/HeadCrush.js: his own painted head squashed into
  // his shoulders, the crown torn open, brain and splinters of bone in it, blood running
  // down his face). He kneels a long moment, the wound pumping, then folds over limp and
  // lies there with his head stove in. Skull, brain and an eye are thrown out of it.
  // False if he can't be crushed like that (no painted kneel, off the ground, lying).
  crushKill(view, e, dir) {
    const cuts = this.scene.cuts;
    const outline = view.crushKneel?.();
    if (!outline) return false;
    const f = view.f;
    const { upper, lower } = cuts.split(view, 'neck', dir);
    view.cutAway = true;
    view.hideAll();
    // the head goes back on the kneeling body, caved in
    if (!cuts.crushOnto(lower, upper, outline)) cuts.launch(upper, dir * rand(-15, 25), rand(660, 740), rand(-6, 6));
    else { upper.img.setVisible(false); upper.age = (upper.life ?? 540) + 1; upper.bleed = 0; if (lower.lie) lower.lie.crush = true; }
    // (a beat longer on his knees than a beheaded man: the wreck of his head is the picture)
    lower.stand = 58; lower.bleed = 360;
    // what the blow drove out of it
    const D = this.dismemberer;
    const skin = f.stats.look?.skin;
    D.skin = typeof skin === 'number' ? `#${skin.toString(16).padStart(6, '0')}` : (skin ?? '#b06a48');
    const hx = f.x + dir * 4, hy = f.z - f.h - f.stats.body.h * 0.62;
    D.bits(hx, hy, f.z, ['skullBit', 'skullBit', 'skullBit', 'meat2', 'meat1', 'eyeball', 'sinew'], 8, 0.75, dir);
    for (let i = 0; i < 3; i++) this.burst(hx, f.z, f.z - hy, dir * (i - 1 || 1), Math.round(40 * this.amount), 1.3);
    this.mist(hx, f.z, f.z - hy, 10);
    // spattered on the ground in front of him
    this.scene.time.delayedCall(260, () => {
      if (!this.decalsLive) return;
      for (let i = 0; i < 5; i++) this.splat(f.x + dir * rand(6, 60), f.z + rand(-5, 5), rand(1.4, 3.2), 0.75);
    });
    return true;
  }

  // SKULL CRUSHED on a man who can't be knelt (no painted kneel): his head bursts apart
  // where it was, torn into lumps of his own picture, instead of flying off whole.
  burstHead(view, upper, dir) {
    const cuts = this.scene.cuts;
    const f = view.f;
    const parts = cuts.burst?.(upper, 5, dir, f.dye) ?? [];
    if (!parts.length) { cuts.launch(upper, dir * rand(-40, 60), rand(620, 760), dir * rand(4, 9)); return; }
    upper.img.setVisible(false); upper.age = (upper.life ?? 540) + 1; upper.bleed = 0;
    const hy = f.z - f.h - f.stats.body.h * 0.85;
    this.dismemberer.bits(f.x, hy, f.z, ['skullBit', 'skullBit', 'meat2', 'eyeball'], 5, 0.9, dir);
    this.mist(f.x, f.z, f.z - hy, 8);
  }

  // Torn to chunks (cutSprite, and the war hounds: onKill): the pieces fly, the inside of
  // him spills (organs and gut, one short rope off the biggest middle chunk), blood bursts.
  chunkKill(type, view, e, dir) {
    const f = view.f;
    const parts = this.scene.cuts?.chunk?.(view, type, dir);
    if (!parts?.length) return false;
    view.cutAway = true;
    view.hideAll?.();
    const mid = f.h + f.stats.body.h * 0.5;
    const D = this.dismemberer;
    if (type !== 'limbs') {
      const skin = f.stats.look?.skin;
      D.skin = typeof skin === 'number' ? `#${skin.toString(16).padStart(6, '0')}` : (skin ?? '#b06a48');
      const belly = f.z - f.h - f.stats.body.h * 0.42;
      D.bits(f.x, belly, f.z, type === 'halfV' ? ['organ', 'gut'] : ['gut', 'meat1'], type === 'halfH' ? 1 : 2, 0.5, dir);
      // (the rope hangs off the chunk that flew from nearest his belly)
      let core = parts[0], best = Infinity;
      for (const p of parts) { const d = Math.abs(p.z - p.h - belly) + Math.abs(p.x - f.x) * 0.5; if (d < best) { best = d; core = p; } }
      if (type !== 'hound') D.rope({ x: f.x, y: belly }, f.z, { chunk: core, lenU: 36, dir: -dir, power: 0.3, copies: 1 });
    }
    this.burst(f.x, f.z, mid, dir, Math.round(60 * this.amount), 1.6);
    this.mist(f.x, f.z, mid, 8);
    return true;
  }

  // A sentenced man's head (stage/Sentence.js HOW HE GOES): the head goes the way the
  // blow rolled (e.head; the staff's blow always pops it) and the kneeling body after it
  // (e.body). `face` is the way he was kneeling (toward his executioner), `dir` the blade's.
  sentenceCut(view, e, type, dir) {
    const cuts = this.scene.cuts;
    const f = view.f;
    const { upper, lower } = cuts.split(view, 'neck', dir);
    view.cutAway = true;
    view.hideAll();
    const face = upper.face;
    const head = type === 'headPop' ? 'pop' : e.head;
    // the Mage's staff on a kneeling man: his skull caved in where he kneels (crushKill)
    const outline = type === 'headPop' ? view.crushOutline?.() : null;
    if (outline && cuts.crushOnto(lower, upper, outline)) {
      upper.img.setVisible(false); upper.age = (upper.life ?? 540) + 1; upper.bleed = 0;
      if (lower.lie) lower.lie.crush = true; // (he lies with it stove in, not torn off)
      const hy = f.z - f.h - f.stats.body.h * 0.62;
      this.dismemberer.bits(f.x, hy, f.z, ['skullBit', 'skullBit', 'meat2', 'eyeball', 'sinew'], 6, 0.7, dir);
      this.mist(f.x, f.z, f.z - hy, 8);
    } else if (head === 'roll') { cuts.launch(upper, -dir * rand(80, 120), rand(220, 280), -dir * rand(4, 7)); upper.roll = 0.975; } // (back to the executioner's feet)
    else if (head === 'pop') cuts.launch(upper, dir * rand(-15, 25), rand(660, 740), rand(-6, 6));
    else if (head === 'drop') { cuts.launch(upper, face * rand(25, 45), rand(70, 120), face * rand(2, 3.5)); upper.roll = 0.93; } // (tips off in front of his knees)
    else if (head === 'skid') { cuts.launch(upper, dir * rand(360, 440), rand(110, 160), dir * rand(12, 18)); upper.roll = 0.985; }
    else cuts.launch(upper, dir * rand(240, 360), rand(470, 560), dir * rand(9, 14)); // fly
    // the body: how long it stays kneeling, which way and how far it goes over, how fast
    const B = {
      slump: { stand: 46, speed: 0.003, fall: face, to: 0.5, limp: { push: 45, spin: 1.1 } },
      linger: { stand: 120, speed: 0.0045, fall: face, to: 1.35, sway: true, limp: { push: 60, spin: 1.5 } },
      back: { stand: 30, speed: 0.004, fall: -face, to: 1.3, limp: { push: 50, spin: 1.6 } },
      blown: { stand: 6, speed: 0.02, fall: dir, to: Math.PI / 2 * 0.96, vx: dir * 110, limp: { push: 90, lift: 90, spin: 2.6 } },
      shudder: { stand: 64, speed: 0.014, fall: face, to: 1.45, shudder: true, limp: { push: 70, spin: 2 } },
    }[e.body] ?? { stand: 46, speed: 0.003, fall: face, to: 0.5 };
    Object.assign(lower, { stand: B.stand, toppleSpeed: B.speed, fallDir: B.fall, toppleTo: B.to, sway: B.sway, shudder: B.shudder, vx: B.vx ?? 0, bleed: 320, limpLaunch: B.limp });
    this.burst(f.x, f.z, f.h + f.stats.body.h * 0.5, dir, Math.round(60 * this.amount), 1.6);
    return true;
  }

  // A painted enemy blown to pieces: his picture torn into jagged fragments of armour,
  // cloth and skin (effects/SpriteCut.js shatter), painted meat, organs, gut, bone,
  // skull and an eye thrown out with them (effects/goreArt.js, the same pieces the doll
  // fatalities use), a heavy spray and a hanging red mist, a scorched ring of blood
  // below. push: extra sideways throw (the way the blow was travelling).
  // lean: the stampede's (fewer, darker pieces from inside him: a herd tramples a whole wave,
  // and their pink insides came out like confetti; Nick's second level 1 review, 2026-11-03)
  blowApart(view, e, { pieces = 12, power = 1, push = 0, lean = false } = {}) {
    const f = view.f;
    const mid = f.h + f.stats.body.h * 0.5;
    const dir = e.dir || f.facing;
    // the blast's centre: a little below his middle, toward where it came from
    const bx = f.x - push * 0.05;
    const bh = f.h + f.stats.body.h * 0.4;
    const frags = this.scene.cuts.shatter(view, Math.round(pieces * (this.level === 1 ? 0.7 : 1)), bx, bh, power);
    if (push) for (const p of frags) p.vx += push * rand(0.5, 1.2);
    view.cutAway = true;
    view.hideAll();
    // what was inside him
    const D = this.dismemberer;
    const skin = f.stats.look.skin;
    D.skin = typeof skin === 'number' ? `#${skin.toString(16).padStart(6, '0')}` : (skin ?? '#b06a48');
    const y = f.z - mid;
    const dark = lean ? 0x8a4a46 : 0xffffff;
    D.bits(f.x, y, f.z, lean ? ['meat1', 'meat2', 'meat3', 'gut'] : ['meat1', 'meat2', 'meat3', 'organ', 'organ', 'gut'], lean ? 3 : 8, 1.25 * power, Math.sign(push), dark);
    D.bits(f.x, y - 6, f.z, ['bone', 'bone', 'sinew'], lean ? 2 : 4, 1.1 * power, Math.sign(push), dark);
    D.bits(f.x, f.z - f.h - f.stats.body.h * 0.85, f.z, ['skullBit', 'skullBit', 'eyeball'], lean ? 1 : 3, 1.3 * power, Math.sign(push), dark);
    // blood: one heavy spray all round, a fan of it up, and a fine mist that hangs
    for (let i = 0; i < Math.round(70 * this.amount); i++) {
      const a = rand(-Math.PI, 0) + rand(-0.4, 0.4);
      const sp = rand(120, 620) * power;
      this.spawn({
        x: f.x + rand(-10, 10), z: f.z + rand(-6, 6), h: mid + rand(-24, 24),
        vx: Math.cos(a) * sp + push * 0.6, vz: rand(-80, 80), vh: -Math.sin(a) * sp + 80,
        tint: pick(BLOOD), scale: rand(0.25, 0.75),
      });
    }
    this.burst(f.x, f.z, mid, dir, Math.round(40 * this.amount), 1.5);
    this.mist(f.x, f.z, mid, 18);
    this.scorch(f.x, f.z);
    // the pool he leaves behind spreads as the last of it rains down
    this.scene.time.delayedCall(450, () => {
      if (!this.decalsLive) return;
      for (let i = 0; i < 8; i++) this.splat(f.x + rand(-50, 50), f.z + rand(-7, 7), rand(1.6, 3.6), 0.7);
    });
    return true;
  }

  // Take a rigged body apart (see effects/Dismember.js).
  dismember(type, snap, e) {
    return this.dismemberer.run(type, snap, e);
  }

  // An arm cut off a living enemy.
  onMaim(e, view) {
    if (this.level === 0 || !view?.sever) return;
    // a painted enemy: his scared one-armed art takes over; what flies off is meat and
    // blood, not the doll's arm
    if (view.sheet && view.sprite) {
      const f = view.f;
      const h = f.h + f.stats.body.h * 0.68;
      const dir = e.dir || f.facing;
      this.burst(f.x, f.z, h, dir, Math.round(46 * this.amount), 1.5);
      // Preserve the wound spray without spawning unrelated generic arm artwork.
      this.dismemberer.bits(f.x,f.z-h,f.z,['meat1','sinew'],2,.6,dir);
      return;
    }
    this.dismemberer.maim(view.sever(e.limb), e);
  }

  // Red mist that hangs in the air after something bursts.
  mist(x, z, h, count) {
    if (this.level === 0) return;
    for (let i = 0; i < count; i++) {
      const img = this.scene.add.image(x + rand(-18, 18), z - h + rand(-18, 12), 'soft')
        .setTint(pick([0x6e0202, 0x8a0303, 0x4a0000, 0x5a0408])).setScale(rand(0.5, 1.1)).setAlpha(rand(0.22, 0.42)).setDepth(z + 2);
      this.scene.tweens.add({
        targets: img, alpha: 0, scale: img.scale * 2, y: img.y + rand(-6, 26), x: img.x + rand(-28, 28),
        duration: rand(700, 1500), ease: 'Sine.easeOut', onComplete: () => img.destroy(),
      });
    }
  }

  // Black burn mark + a wide blood ring (explosions).
  scorch(x, z, fire = false) {
    if (this.level === 0) return;
    // (back to the small soft dot first: a splat may have left a 627-px blood-ink frame on the
    // stamp, and at 9x that's a dark smear over the whole floor, which the stampede piles up)
    this.stamp.setTexture('dot').setRotation(0).setScale(9, 3.2).setTint(fire ? 0x120a06 : 0x2a0000).setAlpha(0.7);
    this.drawDecal(x, z - this.rtY);
    for (let i = 0; i < 14; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(20, 70);
      this.splat(x + Math.cos(a) * d, z + Math.sin(a) * d * 0.3, rand(1, 2.4));
    }
  }

  // ------------------------------------------------------------ decals

  splat(x, z, size, alpha = 0.85) {
    if (this.level === 0) return;
    this.onStain?.(x, z, size * 36); // (where the blood lies, for the boots that walk through it: view/FootContact.js)
    if(this.bloodArt) {
      this.stamp.setTexture('blood-ink-sheet',`ink-${Math.random()<.5?2:3}`)
        .setTint(0xffffff).setDisplaySize(size*rand(28,44),size*rand(12,20))
        .setRotation(rand(-.2,.2)).setAlpha(this.level===1?alpha*.6:alpha);
      this.drawDecal(x,z-this.rtY);this.stamp.setTexture('dot').setRotation(0);return;
    }
    this.stamp.setTexture('dot').setRotation(0)
      .setScale(size * rand(1, 1.8), size * rand(0.45, 0.7))
      .setTint(pick(DECAL))
      .setAlpha(this.level === 1 ? alpha * 0.6 : alpha);
    this.drawDecal(x, z - this.rtY);
  }

  clearDecals() {
    this.decalQueue = [];
    for (const t of this.decalTiles) t.rt.clear();
    this.dismemberer.clear();
  }

  // ------------------------------------------------------------ per frame (60fps)

  update() {
    const dt = 1 / 60;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.vh -= GRAVITY * dt;
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      d.h += d.vh * dt;
      d.life--;
      if (d.spin) d.img.rotation += d.spin * dt;
      if(d.blood)this.shapeDrop(d);

      // (on a stage with ledges it lands on whatever is under it; the floor's stains are
      // only for the floor: a drop that lands on a ledge just soaks in)
      const T = this.scene.world?.terrain;
      const ground = T ? T.groundAt(d.x, d.z) : 0;
      if (d.material && ground >= 0 && d.h <= ground && d.life > 0) {
        landDebris(d, ground, d.material);
        d.img.setAlpha(Math.min(1, d.life / 30));
      } else if (d.h <= ground || d.life <= 0) {
        if (d.decal && d.h <= ground && ground === 0) this.splat(d.x, d.z, d.scale * (d.spin ? 1.2 : 0.8));
        d.img.destroy();
        this.drops.splice(i, 1);
        continue;
      }
      d.img.setPosition(d.x, d.z - d.h).setDepth(d.z + 1);
    }
    this.dismemberer.update();
  }
}
