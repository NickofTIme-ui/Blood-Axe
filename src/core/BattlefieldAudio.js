import { playSfx, REC } from './Sfx.js';
import { woodStep } from './Footsteps.js';
import { blockMid, shellSource } from './SoundPlace.js';
import { SOUND_FEEL } from '../config/soundFeel.js';
import { LEVER } from '../stage/MillRescue.js';

// Archer volleys 20% louder (Nick, 2026-11-03)
const VOLLEY_GAIN = 1.2;
const SWORD_USERS = new Set(['grunt', 'thrall', 'stalker', 'gladiator', 'warlord', 'king']);
export function playSwordSheath(scene) {
  playSfx(scene, [['swordSheath1', 1], ['swordSheath2', 1]], { volume: 0.55, spread: 55, minGapMs: 350 });
}

// Cosmetic only: these random choices never touch simulation RNG or combat timing.
export class BattlefieldAudio {
  constructor(scene) {
    this.scene = scene;
    this.pending = new Set();
    this.nextDraw = 0;
    this.nextVolley = 0;
    this.steps = new Map();
    scene.world.events.on('millTrapdoor',()=>playSfx(scene,'gateClose',{ x: LEVER.x, volume:.75,spread:50,minGapMs:0}));
    // the hangman's warning (stage/MillRescue.js): steel drawn as he takes his place, a hard
    // ring of iron when he's about to pull the lever
    scene.world.events.on('millWarning',({final})=>final
      ?playSfx(scene,'block',{volume:.9,pitch:-900,spread:30,minGapMs:0})
      :playSfx(scene,[['swordUnsheath1',1],['swordUnsheath2',1]],{volume:.8,spread:40,minGapMs:0}));
    scene.world.events.on('millBondsCut',()=>playSfx(scene,'bladeOut',{ x: LEVER.x, volume:.5,spread:50,minGapMs:0}));
    scene.world.events.on('lockPick', ({ npc }) => playSfx(scene, 'lockUnlock', { x: npc, volume: 0.5}));
    scene.world.events.on('wayOpen', ({ block }) => playSfx(scene, 'gateOpen', { x: blockMid(block), volume: 0.55, minGapMs: 400}));
    scene.world.events.on('chestOpen', ({ prop }) => playSfx(scene, [['chestOpen1',1],['chestOpen2',1],['chestOpen3',2]], { x: prop, volume:0.65,spread:50}));
    // the lock of a cage giving way as the man inside is freed (Nick's take, 2026-11-30)
    scene.world.events.on('npcRescued', ({ npc }) => { if (npc?.rescue === 'cage') playSfx(scene, 'cageUnlock', { x: npc, volume: 0.8, spread: 40, minGapMs: 0}); });
    scene.world.events.on('fighterAdded', f => {
      // Troops already stationed in the scene have their weapons drawn.
      if (f.team === 'enemy' && f.entering && SWORD_USERS.has(f.stats.id)) this.pending.add(f);
    });
    scene.world.events.on('shellLaunch', ({ hazard, count }) => {
      if (hazard.look === 'arrows') this.volley(count, shellSource(scene, hazard));
    });
  }
  update() {
    const s = this.scene;
    if (s.paused || s.leaving || s.sound.locked) return;
    const cam = s.cameras.main.worldView;
    for (const f of s.players ?? []) {
      const last = this.steps.get(f);
      const moving = f.alive && f.grounded && (f.state === 'walk' || f.state === 'run') && !f.hitstop && f.stats.id !== 'mage';
      const state = { x:f.x, z:f.z, distance:last?.distance ?? 0, moving, tick:s.world.frame, foot:last?.foot ?? 0 };
      if (moving && last?.moving && last.tick !== s.world.frame) {
        const distance = Math.hypot(f.x-last.x,(f.z-last.z)*(f.stats.walkSpeed/f.stats.depthSpeed || 1));
        if (distance < 40) state.distance += distance;
        const stride = f.sprinting ? 77 : 64;
        if (state.distance >= stride) {
          state.distance %= stride;
          // sprinting: the step brought up to full level, so it carries over the music
          // (Gallows Wood: steps in the grass, and none of these in the ford: the wade has its own)
          // on timber (a log or plank bridge, the village's beams and roofs): Nick's wood steps,
          // the two takes alternating, walk or run (core/Footsteps.js, 2026-11-30)
          const wood = woodStep(s, f, state);
          if (wood) playSfx(s, wood, { x: f, volume: f.sprinting ? 0.6 : 0.55, spread: 70, minGapMs: 0 });
          else if (s.stageId === 'gallowsWood') { if ((s.stage?.terrain?.wadeAt?.(f.x, f.z) ?? 1) >= 1) playSfx(s, REC.grassStep, { x: f, volume: f.sprinting ? 0.7 : 0.5, spread: 90, minGapMs: 70 }); }
          else if (f.sprinting) playSfx(s,'sprintStep',{ x: f, volume:0.415,spread:90,minGapMs:70});
          else playSfx(s,'stoneStep',{ x: f, volume:0.29,spread:90,minGapMs:70});
        }
      } else if (!moving) state.distance = 0;
      this.steps.set(f,state);
    }
    for (const f of this.pending) {
      if (!f.alive || !s.world.fighters.includes(f)) { this.pending.delete(f); continue; }
      if (f.x < cam.left || f.x > cam.right) continue;
      if (s.time.now < this.nextDraw) break;
      this.pending.delete(f);
      this.nextDraw = s.time.now + 320 + Math.random() * 180;
      playSfx(s, [['swordUnsheath1', 1], ['swordUnsheath2', 1]], { x: f, volume: 0.48, spread: 70, minGapMs: 0 });
      break;
    }
  }
  volley(count = 1, from) {
    const s = this.scene;
    if (s.paused || s.leaving || s.time.now < this.nextVolley) return;
    this.nextVolley = s.time.now + 240;
    const layers = Math.min(4, Math.max(2, count));
    const first = Math.random() < 0.5 ? 1 : 2;
    for (let i = 0; i < layers; i++) {
      const fire = () => {
        if (!s.sys.isActive() || s.paused || s.leaving) return;
        // One clear release leads the volley; alternating quieter shots give it width
        // without burying every layer under the fire/music bed.
        const key = `bowShot${i % 2 ? 3 - first : first}`;
        playSfx(s, key, { x: from, far: SOUND_FEEL.place.warnFar, volume: (i === 0 ? 0.95 : 0.52 / Math.sqrt(layers - 1)) * VOLLEY_GAIN, spread: 65, minGapMs: 0 });
      };
      if (!i) fire(); else s.time.delayedCall(i * 42 + Math.random() * 22, fire);
    }
  }
}
