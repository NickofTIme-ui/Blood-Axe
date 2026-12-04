// WoodView.js — GALLOWS WOOD's backdrop and road (campaign level 2, data/stageWood.js).
// ALL TEMPORARY ART, drawn in code; the painted replacements are listed in
// docs/cloud-handoff.md (art requests).
//
// Its colours: wet black pines, a cold blue-grey mist, mud, and the warm lanterns of the
// convoy's road. The Black Keep is nearer than from the village: a silhouette over the
// trees (view/castle.js).
//
// Back to front: sky and moon, the castle over the far ridge, three ranks of pines
// (further = paler in the mist), mist bands, the trunks along the back of the road (the
// hanging tree, the convoy's broken carts, the rockslide over the pass), then the road.

import { SETTINGS } from '../config/settings.js';
import { DEPTH } from './depths.js';
import { drawCastle } from './castle.js';
import { PaintedLevel, artKey, featheredKey } from './levelArt.js';
import { LEVEL_ART } from '../data/levelArt.js';
import { PROP_LIGHT, lightProp } from './propGround.js';

// the painted boulder and shelf (drawShelf): its width in px, the boulder's left edge (share
// of the width), its top faces' y (px of 720)
const SHELF_ART = { w: 1077, left: 0.04, lo: 365, hi: 40 };

const COL = {
  skyTop: 0x05080c, skyLow: 0x1c2630,
  ridge: 0x0e141a,
  pineFar: 0x18222a, pineMid: 0x10181e, pineNear: 0x0a0f13,
  mist: 0x8aa0b0,
  trunk: 0x14100c, trunkLit: 0x2a2218,
  mud: 0x1e1a16, mudLine: 0x15120f, puddle: 0x2a3a48,
  rock: 0x34343a, rockDark: 0x1e1e24,
  lantern: 0xffc070,
};

const HORIZON = 150; // where the far ridge meets the sky (screen px; the castle stands on it)

function rng(seed) {
  let k = seed;
  return () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
}

export class WoodBackdrop {
  constructor(scene, stage) {
    this.scene = scene;
    this.stage = stage;
    this.data = stage.data;
    this.width = this.data.width;
    this.mists = [];
    // painted art where it exists (data/levelArt.js), the code-drawn stand-ins elsewhere
    const art = this.art = new PaintedLevel(scene, 'wood', this.width);
    if (art.has('sky')) art.layer('sky', DEPTH.sky); else this.drawSky();
    if (art.has('far')) art.layer('far', DEPTH.far - 1); else this.drawCastle();
    if (art.has('mid')) art.layer('mid', DEPTH.far + 2); else this.drawPines();
    // (the wall's upper trunks in the canopy's cold dark, warming to its own light by the mud)
    if (art.has('wall')) art.wall().setTint(0x7c8898, 0x7c8898, 0xf0f0f0, 0xf0f0f0); else this.drawTrunks();
    // the treetops over the wall: its trunks used to end on a straight line against the sky
    // whenever the camera went up (Nick, 2026-11-20: "the trees cut off in the sky really
    // abruptly"); a painted band of pine crowns (ChatGPT, canopy.png) laps over the wall's top
    // and finishes the forest in a ragged skyline
    if (art.has('wall') && art.has('canopy')) this.canopy();
    // (the painted mud darkened and its puddles' glare taken down: fighters read against it,
    // and it sits back behind them the way the village's paving does; Nick's review 2026-11-05)
    if (art.has('ground')) art.ground().setTint(0x8c9294); else this.drawRoad();
    if (art.has('wall') && art.has('ground')) this.softenSeam();
    this.drawSetPieces();
    this.drawFloorBits();
  }

  get pad() { return SETTINGS.width * 2; }

  // THE SEAM where the road's mud meets the foot of the painted wood: the wall's foot is lit
  // near white, the mud tinted down, so the two met on a ruled line straight across the screen
  // (Nick, 2026-12-03: "there's still a line going across the middle of the screen"). The
  // wall's foot is shaded down to the mud's light over its last 110 px, and a soft crease of
  // shadow laps a little way onto the mud, so the road runs in under the trees.
  softenSeam() {
    const top = SETTINGS.world.floorTop - 50;
    const x0 = -this.pad; const w = this.width + this.pad * 2;
    this.scene.add.graphics().setDepth(DEPTH.floor - 0.9)
      .fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.5, 0.5)
      .fillRect(x0, top - 110, w, 118);
    // (the wall's painted foot ends at top + 8 on a ruled line over the mud: a soft belt of the
    // mud's own dark rubs it out, densest right on the join, the trees' shadow on the road)
    const mud = 0x120e0b; const k = 0.5;
    this.scene.add.graphics().setDepth(DEPTH.floor + 1.8)
      .fillGradientStyle(mud, mud, mud, mud, 0, 0, k, k).fillRect(x0, top - 30, w, 30)
      .fillGradientStyle(mud, mud, mud, mud, k, k, 0, 0).fillRect(x0, top, w, 36);
  }

  drawSky() {
    const s = this.scene;
    const H = SETTINGS.height;
    const pad = this.pad;
    const sky = s.add.graphics().setDepth(DEPTH.sky).setScrollFactor(0.1, 0.4);
    sky.fillGradientStyle(COL.skyTop, COL.skyTop, COL.skyLow, COL.skyLow, 1);
    sky.fillRect(-pad, -700, SETTINGS.width + pad * 2 + this.width * 0.1, H + 900);
    const c = this.data.castle ?? { x: SETTINGS.width * 0.7, scale: 0.5 };
    s.add.image(c.x + 30, HORIZON - 100, 'glow').setScale(8).setTint(0x8aa0c0).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(DEPTH.sky + 1).setScrollFactor(0.05, 0.5);
    s.add.circle(c.x + 30, HORIZON - 100, 40, 0xd0dce6, 0.7).setDepth(DEPTH.sky + 1).setScrollFactor(0.05, 0.5);
  }

  drawCastle() {
    const c = this.data.castle;
    if (!c) return;
    const s = this.scene;
    const g = s.add.graphics().setDepth(DEPTH.far - 2).setScrollFactor(0.05, 0.5);
    drawCastle(g, c.x, HORIZON + 8, c.scale, c.detail ?? 0.4);
    s.add.image(c.x, HORIZON - 120 * c.scale, 'glow').setScale(4 * c.scale + 1).setTint(0x7a5ad0).setAlpha(0.2)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.far - 2.5).setScrollFactor(0.05, 0.5);
    const ridge = s.add.graphics().setDepth(DEPTH.far - 1).setScrollFactor(0.1, 0.6);
    const r = rng(5);
    ridge.fillStyle(COL.ridge, 1);
    ridge.beginPath();
    ridge.moveTo(-this.pad, 420);
    for (let x = -this.pad; x <= SETTINGS.width + this.pad + this.width * 0.1; x += 70) ridge.lineTo(x, HORIZON + 4 + r() * 30);
    ridge.lineTo(SETTINGS.width + this.pad + this.width * 0.1, 420);
    ridge.closePath();
    ridge.fillPath();
  }

  // a rank of pine silhouettes: tiers of triangles on a trunk
  pineRank(g, { base, height, gap, seed, color, span }) {
    const r = rng(seed);
    g.fillStyle(color, 1);
    for (let x = -this.pad; x < span; x += gap * (0.6 + r() * 0.8)) {
      const h = height * (0.7 + r() * 0.5);
      const w = h * 0.34;
      g.fillRect(x - 2, base - h * 0.2, 4, h * 0.2 + 200);
      for (let t = 0; t < 4; t++) {
        const y = base - h * 0.2 - t * h * 0.22;
        const ww = w * (1 - t * 0.2);
        g.fillTriangle(x - ww, y, x + ww, y, x, y - h * 0.34);
      }
    }
    g.fillRect(-this.pad, base, span + this.pad * 2, 400);
  }

  drawPines() {
    const s = this.scene;
    const ranks = [
      { sf: 0.25, base: 236, height: 120, gap: 46, seed: 3, color: COL.pineFar },
      { sf: 0.45, base: 252, height: 170, gap: 64, seed: 9, color: COL.pineMid },
      { sf: 0.65, base: 262, height: 230, gap: 90, seed: 17, color: COL.pineNear },
    ];
    ranks.forEach((k, i) => {
      const g = s.add.graphics().setDepth(DEPTH.far + i * 2).setScrollFactor(k.sf, 0.8);
      this.pineRank(g, { ...k, span: SETTINGS.width + this.width * k.sf + this.pad });
      // mist between the ranks: the further, the paler
      const m = s.add.rectangle(-this.pad, k.base - 60 - i * 10, SETTINGS.width + this.width * k.sf + this.pad * 2, 70, COL.mist, 0.07 - i * 0.015)
        .setOrigin(0).setDepth(DEPTH.far + i * 2 + 1).setScrollFactor(k.sf, 0.8);
      this.mists.push({ img: m, base: m.x, amp: 30 + i * 10, rate: 0.004 + i * 0.002 });
    });
  }

  // the trunks along the back of the road: tall, black, wet, a few lit by the lanterns
  drawTrunks() {
    const s = this.scene;
    const top = SETTINGS.world.floorTop - 50;
    const g = s.add.graphics().setDepth(DEPTH.floor - 1);
    const r = rng(41);
    for (let x = 30; x < this.width; x += 90 + r() * 110) {
      const w = 16 + r() * 18;
      g.fillStyle(COL.trunk, 1).fillRect(x, top - 360, w, 380);
      g.fillStyle(COL.trunkLit, 1).fillRect(x + w - 3, top - 360, 3, 380);
      // a low bough
      if (r() < 0.4) g.fillStyle(COL.trunk, 1).fillTriangle(x + w / 2, top - 150 - r() * 80, x + w / 2 + 70, top - 120, x + w / 2 + 10, top - 110);
    }
    // the mist on the road itself
    const m = s.add.rectangle(0, top - 30, this.width, 50, COL.mist, 0.08).setOrigin(0).setDepth(DEPTH.floor - 0.9);
    this.mists.push({ img: m, base: 0, amp: 20, rate: 0.006 });
  }

  drawRoad() {
    const s = this.scene;
    const top = SETTINGS.world.floorTop - 50;
    const g = s.add.graphics().setDepth(DEPTH.floor);
    g.fillStyle(COL.mud, 1).fillRect(0, top, this.width, SETTINGS.height - top + 40);
    g.lineStyle(1, COL.mudLine, 1);
    for (let y = top + 22; y < SETTINGS.height + 40; y += 38) g.lineBetween(0, y, this.width, y);
    // cart ruts and puddles
    const r = rng(77);
    g.lineStyle(3, 0x120f0c, 0.8).lineBetween(0, 400, this.width, 400).lineBetween(0, 444, this.width, 444);
    for (let i = 0; i < this.width / 260; i++) {
      g.fillStyle(COL.puddle, 0.5).fillEllipse(r() * this.width, 300 + r() * 210, 40 + r() * 50, 8 + r() * 6);
    }
    g.fillStyle(0x000000, 0.35).fillRect(0, top, this.width, 24);
  }

  // The cage carts' boulder and the rock shelf over it (terrain tags 'boulder', 'shelf'): one
  // painted mossy outcrop (boulder_shelf.png) in place of the rock tiles' boxes. Its picture:
  // the boulder's top face at y 365 of 720 (left 47%), the shelf's at y 40 (the rest); scaled so
  // both meet their blocks' tops, standing on the boulder's front edge.
  drawShelf() {
    const T = this.stage.terrain?.blocks ?? [];
    const lo = T.find((b) => b.tag === 'boulder'); const hi = T.find((b) => b.tag === 'shelf');
    if (!lo || !hi || !this.art.has('boulder_shelf')) return;
    const key = artKey('wood', 'boulder_shelf');
    const loY = (lo.z0 + lo.z1) / 2 - lo.top; const hiY = (hi.z0 + hi.z1) / 2 - hi.top;
    const k = (loY - hiY) / (SHELF_ART.lo - SHELF_ART.hi);
    const img = this.scene.add.image(lo.x0 - SHELF_ART.left * SHELF_ART.w * k, hiY - SHELF_ART.hi * k, key).setOrigin(0, 0).setScale(k)
      .setDepth(lo.z0 - 1);
    lightProp(img, PROP_LIGHT.gallowsWood, 1);
    lo.hideArt = true; hi.hideArt = true;
    // (a dark pool where it meets the mud)
    this.scene.add.image(img.x + img.displayWidth / 2, lo.z1 + 2, 'glow').setTint(0x000000).setAlpha(0.35)
      .setDisplaySize(img.displayWidth * 1.05, 28).setDepth(DEPTH.shadows);
  }

  // the band of treetops along the top of the back wall (canopy.png, repeating): its dense lower
  // half over the wall's top edge, its crowns up into the sky
  canopy() {
    const s = this.scene;
    // (its lower trunks melt down into the wall's, lapping further over it, and it's graded to
    // meet the wall's own light: it ended on a hard dark line over a brighter wall, Nick 2026-11-23)
    const key = featheredKey(s, artKey('wood', 'canopy'), { bottom: 0.47 });
    const img = s.textures.get(key).getSourceImage();
    const top = SETTINGS.world.floorTop - 50;
    const wallTop = top - LEVEL_ART.wood.wall.height + 8;
    const h = 300; const k = h / img.height;
    s.add.tileSprite(0, wallTop - h * 0.62 + 60, this.width, h, key).setOrigin(0).setTileScale(k, k)
      .setDepth(DEPTH.floor - 0.995).setTint(0xc8d0d8, 0xc8d0d8, 0xb4bcc4, 0xb4bcc4);
  }

  // the hanging tree, the convoy's carts, the rockslide (data: gallows, carts, the pass)
  drawSetPieces() {
    const s = this.scene;
    const D = this.data;
    const top = SETTINGS.world.floorTop - 50;
    const tree = D.gallows && this.art.piece('hanging_tree', D.gallows.x - 260, D.gallows.x + 120, { depth: D.gallows.z - 2, bottom: D.gallows.z - top });
    if (tree) {
      // (painted pale, grey-white and much brighter than the wood round it, it looked pasted
      // on: Nick's review 2026-11-27. In the wood's own cold light, a shade darker at its roots)
      lightProp(tree, PROP_LIGHT.gallowsWood, 0.72);
    } else if (D.gallows) {
      // a great dead oak with a long bough out over the road; the rope hangs from it (NpcView)
      const { x, z } = D.gallows;
      const g = s.add.graphics().setDepth(z - 2);
      g.fillStyle(0x1a140e, 1).fillRect(x - 120, z - 300, 34, 300);
      g.fillTriangle(x - 120, z - 300, x - 86, z - 300, x - 60, z - 420);
      g.fillStyle(0x1a140e, 1).fillRect(x - 100, z - 214, 150, 12);
      g.fillStyle(0x2a2218, 1).fillRect(x - 100, z - 214, 150, 3);
      g.fillStyle(0x0e0a08, 1).fillTriangle(x - 120, z, x - 160, z, x - 120, z - 30).fillTriangle(x - 86, z, x - 50, z, x - 86, z - 24);
    }
    // (the painted cage carts carry their own wheels: view/NpcView.js draws them with the cages)
    for (const c of s.textures.exists('cagecart') ? [] : D.carts ?? []) {
      // a broken cart: a tipped bed, a wheel off; the cage on it is drawn with its prisoner
      const g = s.add.graphics().setDepth(c.z - 3);
      g.fillStyle(0x2a2016, 1).fillRect(c.x - 70, c.z - 26, 140, 14);
      g.fillStyle(0x1a140e, 1).fillCircle(c.x - 48, c.z - 8, 14).fillCircle(c.x + 60, c.z + 2, 14);
      g.fillStyle(0x3a2e20, 1).fillCircle(c.x - 48, c.z - 8, 4);
    }
    this.drawShelf();
    const pass = D.sections.find((sec) => sec.id === 'pass');
    if (pass) {
      // the rockslide: boulders heaped across the pass, higher than anyone can climb
      const slide = D.terrain.find((t) => t.kind === 'block' && t.x0 >= pass.x0 && t.top >= 200);
      // (painted: the heap fills the road's end from the back wall to the front of the
      // lane, in front of everyone, and the rock block under it isn't drawn; the camera
      // never looks past the level's end, so it reads as the road buried)
      const heap = slide && this.art.piece('rockslide', slide.x0 - 60, slide.x0 + 520, { depth: slide.z1 + 2, bottom: SETTINGS.height + 10 - top });
      if (heap) lightProp(heap, PROP_LIGHT.gallowsWood, 0.92); // (its pale grey stone in the wood's night light, 2026-11-27)
      if (heap) {
        const b = this.stage.terrain?.blocks.find((q) => q.x0 === slide.x0 && q.top === slide.top);
        if (b) b.hideArt = true;
      } else if (slide) {
        const g = s.add.graphics().setDepth(DEPTH.floor - 0.5);
        const r = rng(91);
        for (let i = 0; i < 40; i++) {
          const bx = slide.x0 - 40 + r() * (slide.x1 - slide.x0 + 120);
          const by = top - 280 + r() * 300;
          const rad = 18 + r() * 40;
          g.fillStyle(r() < 0.5 ? COL.rock : COL.rockDark, 1).fillCircle(bx, by, rad);
        }
      }
    }
  }

  // THE FLOOR'S LITTER (data/stageWood.js `floorBits`): roots, puddles, fallen branches, a
  // poacher's broken snare, painted lying flat (ChatGPT, tools/cut-wood-floor.py) and laid on
  // the mud under everyone, so the road isn't one wide bare plain (Nick, 2026-12-02). In the
  // floor's own light, under the section's darkness; nothing stands on them or is hit by them.
  drawFloorBits() {
    for (const b of this.data.floorBits ?? []) {
      if (!this.art.has(b.art)) continue;
      const img = this.scene.add.image(b.x, b.z, artKey('wood', b.art)).setOrigin(0.5, b.foot ?? 0.62)
        .setDepth(DEPTH.floor + 2).setTint(b.tint ?? 0xb8bcbc);
      img.setScale(b.w / img.width);
      if (b.flip) img.setFlipX(true);
      if (b.alpha != null) img.setAlpha(b.alpha);
    }
  }

  update() {
    const t = this.scene.time.now / 1000;
    if (!this.kennelsDone) {
      // the kennels at the back of the clearing (painted only: the code draws none)
      this.kennelsDone = true;
      const k = this.data.sections.find((sec) => sec.id === 'kennels');
      if (k) this.art.piece('kennels', k.x0 + 380, k.x0 + 900);
    }
    for (const m of this.mists) m.img.x = m.base + Math.sin(t * m.rate * 60) * m.amp;
  }
}
