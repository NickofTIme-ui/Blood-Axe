// Enemy.js — Enemy creation + a simple AI "brain".
//
// The brain is a Controller, just like the keyboard: each frame it decides which
// "buttons" to press. So enemies use the exact same states, frame data, cancels and
// combat rules as the player — no special-case enemy combat code.
//
// Behaviour: line up with the player in depth, walk into range, attack (sometimes a
// combo or a heavy), occasionally block when the player swings, and hang back if
// too many allies are already crowding the player.

import { Controller } from '../core/Controller.js';
import { Fighter } from './Fighter.js';
import { ENEMIES } from '../data/enemies.js';
import { usable } from './fighterStates.js';
import { SETTINGS } from '../config/settings.js';
import { hunt, setHunt } from './HoundHunt.js';
import { arbalestScript } from './Arbalest.js';
import { bowmanScript } from './Bowman.js';
import { profileFor } from '../ai/aiProfiles.js';
import { fight, bodyMode, AI } from '../ai/EnemyFSM.js';

// Enemies never pop into view: a new one is placed just past the edge of anything a
// hero's screen can show, and walks on (his brain's 'entering' leg, below). Placement
// reads only the simulation (heroes, bounds), never a camera, so both machines of an
// online game put him in the same spot.
export const ENTER = {
  halfView: SETTINGS.width / 2, // a screen is centred on its hero (or between two)
  camPad: 30,    // the camera shows at most this far past the locked bounds
  margin: 140,   // + his half-width and the camera's lag behind a running hero
  stagger: 45,   // each next man in a wave a step further back
  onScreen: 400, // he's arrived once he's this close to a hero (and inside the bounds)
  wake: 180,     // a man waiting at his post (Stage placeWaiting) stirs when a hero is this close
  worry: 150,    // a hound worrying at a tree (`worry`) turns on a hero this close (or once hurt)
};

// Where to put the k-th man of a wave coming from this side (+1 right, -1 left).
export function offscreenX(world, heroes, side, k = 0) {
  const b = world.bounds;
  const xs = heroes.length ? heroes.map((p) => p.x) : [(b.minX + b.maxX) / 2];
  // a screen is centred on its hero, but stops at the bounds (+ camPad); it always
  // shows a full screen, so a room narrower than that shows past its far end
  const W = ENTER.halfView * 2;
  const camL = b.minX - ENTER.camPad;
  const camR = Math.max(b.maxX + ENTER.camPad, camL + W);
  const left = (x) => Math.max(camL, Math.min(camR - W, x - ENTER.halfView));
  const edge = side > 0 ? Math.max(...xs.map(left)) + W : Math.min(...xs.map(left));
  return edge + side * (ENTER.margin + k * ENTER.stagger);
}

// Could anyone see a man standing at x? (any hero's screen, worked out as above, plus
// half a body's width so a man half on the edge counts as seen)
export function inView(world, heroes, x) {
  if (!heroes.length) return false;
  const lo = offscreenX(world, heroes, -1) + ENTER.margin - 40;
  const hi = offscreenX(world, heroes, 1) - ENTER.margin + 40;
  return x > lo && x < hi;
}


export class EnemyBrain extends Controller {
  constructor(ai) {
    super();
    this.ai = ai;
    this.fighter = null;
    this.world = null;
    this.cooldown = ai.attackCooldown[0]; // (rolled properly in createEnemy, once he's in a world)
    this.blockTimer = 0;
    this.lastThreatSeen = -1;
    this.comboLeft = 0;
    this.specialTimer = ai.specialEvery ?? 30;
    // the fight as explicit states (ai/EnemyFSM.js), run by the attack director (ai/CombatDirector.js)
    this.directed = true;     // (the director hands this brain tokens)
    this.mode = AI.SPAWN;
    this.aggro = null;        // the hero the director has him on
    this.token = null;        // the hero he holds an attack token on (null: none)
    this.tokenAt = null; this.swungSince = false; this.handBack = false;
    this.wantAt = -99;        // last tick he was fighting (and so wanting a token)
    this.restT = 0;           // ticks before he may hold a token again
    this.recoverT = 0;        // ticks left of his punish window
    this.settle = 0;          // ticks planted in his slot
    this.inSwing = false;
    this.swingsLeft = 1;
    this.holdR = null;        // how far out he waits (rolled from his profile)
    this.strafeT = 0; this.strafeDir = 0; this.feintT = 0; this.flankSide = null;
    this.retreatT = 0; this.retreatCool = 0;
    this.spam = [-1e9, -1e9, -1e9, -1e9, -1e9, -1e9]; this.spamI = 0; this.spamSeen = -1; this.spamming = false;
  }

  // His archetype's tuning (ai/aiProfiles.js): from his kind, or a boss's own look.
  get profile() { return profileFor(this.fighter.stats); }

  // The director's calls (ai/CombatDirector.js)
  onToken() {
    const [a, b] = this.profile.swingsPerToken;
    this.swingsLeft = a + Math.floor(this.roll(90) * (b - a + 1));
    this.settle = 0;
    // a hound handed the go: straight in (entities/HoundHunt.js rush)
    const H = this.fighter.hunt;
    if (this.fighter.stats.hunts && H && ['circle', 'bark', 'stalk'].includes(H.mode)) setHunt(this.fighter, 'rush', 90);
  }
  onTokenLost() { this.settle = 0; }

  // His dice: the world's repeatable rolls (core/World.js roll()), one stream per
  // question (salt), so a fight plays out the same on both machines of an online game.
  roll(salt) { return this.world ? this.world.roll(this.fighter.id, salt) : Math.random(); }
  randInt([min, max], salt) { return min + Math.floor(this.roll(salt) * (max - min + 1)); }

  // Can this press start something right now? (missing arm, no stamina...)
  canUse(press) {
    const f = this.fighter;
    const moves = f.stats.moves;
    if (press === 'heavy') return usable(f, moves.heavy);
    if (press === 'magic') return !!f.stats.spell && usable(f, f.stats.spell) && f.mana >= f.stats.spell.cost;
    return usable(f, moves[press]) && !(f.cool[press] > 0);
  }

  sample(frozen) {
    this.held = {};
    this.moveX = 0;
    this.moveZ = 0;
    const f = this.fighter;
    if (frozen && f?.alive) bodyMode(this); // (frozen in a hitstop: his brain still knows what's happened to him)
    if (frozen || !f || !f.alive) return;

    const target = this.pickTarget();
    if (!target) { this.facingHint = null; return; }

    // A hound behind the bars of its pen (stage/WoodTraps.js): it watches, till the gate drops
    if (f.penned != null) { this.facingHint = Math.sign(target.x - f.x) || f.facing; return; }

    // Waiting at his post for his fight to start (stage/Stage.js placeWaiting): he
    // stands and watches; struck, or a hero right on him, and the waiting is over.
    if (f.lurking != null) {
      const close = Math.abs(target.x - f.x) < ENTER.wake && Math.abs(target.z - f.z) < 80;
      if (f.health >= f.stats.maxHealth && !close && (f.state === 'idle' || f.state === 'walk')) {
        this.facingHint = Math.sign(target.x - f.x) || f.facing;
        return;
      }
      f.lurking = null;
    }

    // Still walking on from off-screen: nothing but the walk (no specials or shots
    // from where nobody can see him), until he's inside the bounds and in view.
    if (f.entering) {
      const b = this.world.bounds;
      const inside = f.x >= b.minX && f.x <= b.maxX;
      const near = this.world.fighters.some((o) => o.team === 'player' && Math.abs(o.x - f.x) < ENTER.onScreen);
      if (!inside || !near) {
        const dir = Math.sign(target.x - f.x) || -f.facing;
        this.facingHint = dir;
        if (f.state === 'idle' || f.state === 'walk') { this.moveX = dir; this.terrainSteer(target); }
        return;
      }
      f.entering = false;
      f.unbounded = false;
    }

    // Waiting up in the branches for the crows to go up (stage/WoodTraps.js holdHanging)
    if (f.hang > 0) return;
    // A man with a job of his own (stage/WoodTraps.js: the hornblower, the woodsman's net):
    // his script steers him, or hands him back to the fight (false)
    // (a bowman or crossbowman is still on the director's books: it splits the heroes
    // between the shooters too, though they never take a melee token)
    if (f.script && this.profile.ranged) this.wantAt = this.world.frame;
    if (f.script && f.script(this, target)) return;

    // A practice-yard dummy (stage/Tutorial.js): he never fights back. He walks back to his
    // post when knocked off it and stands there facing the hero, to be hit.
    if (f.dummy) {
      this.facingHint = Math.sign(target.x - f.x) || f.facing;
      const post = f.post;
      if (post && (f.state === 'idle' || f.state === 'walk')) {
        const px = post.x - f.x, pz = post.z - f.z;
        if (Math.abs(px) > 14) this.moveX = Math.sign(px);
        if (Math.abs(pz) > 10) this.moveZ = Math.sign(pz);
        if (Math.abs(px) > 60) this.facingHint = Math.sign(px);
        // someone in his road: he steps round him (two men shoving head on never get by)
        const inRoad = Math.abs(px) > 14 && this.world.fighters.find((o) => o !== f && o.alive
          && Math.abs(o.z - f.z) < 18 && Math.abs(o.x - f.x) < 60 && Math.sign(o.x - f.x) === Math.sign(px));
        if (inRoad) this.moveZ = f.z <= inRoad.z ? -1 : 1;
      }
      return;
    }

    // A hound at the foot of a tree with a man up it (stage data spawn `worry`, Gallows
    // Wood's Joren: stage/Story.js 'treed'): he paces round the trunk, leaping at it, until a
    // hero comes close or hurts him. Then he's on the hero for good.
    if (f.worry) {
      const close = this.world.fighters.some((o) => o.team === 'player' && o.alive && Math.abs(o.x - f.x) < ENTER.worry && Math.abs(o.z - f.z) < 120);
      if (close || f.health < f.stats.maxHealth) { f.worry = null; if (f.stats.hunts) { setHunt(f, 'rush', 90); f.hunt.howled = true; } } // (it's been baying at the tree: straight at him)
      else {
        const side = ((this.world.frame + f.id * 37) % 120) < 60 ? -1 : 1;
        const tx = f.worry.x + side * 46; const tz = f.worry.z + 24;
        if (f.state === 'idle' || f.state === 'walk') {
          this.moveX = Math.abs(tx - f.x) > 10 ? Math.sign(tx - f.x) : 0;
          this.moveZ = Math.abs(tz - f.z) > 8 ? Math.sign(tz - f.z) : 0;
        }
        this.facingHint = Math.sign(f.worry.x - f.x) || f.facing;
        return;
      }
    }

    // His captain knelt and lost his head in front of him (stage/Sentence.js): he throws
    // the fight and runs for the edge of the room (`routed`: -1 left, 1 right)
    if (this.routed) {
      this.facingHint = this.routed;
      this.comboLeft = 0;
      this.blockTimer = 0;
      if (f.state === 'idle' || f.state === 'walk') this.moveX = this.routed;
      return;
    }
    // Lost an arm: the fight has gone out of him — he tries to run.
    if (f.maimed?.armF || f.maimed?.armB) return this.panic(target);
    // He saw a man executed by a hero under the Crown of the Executioner (combat/ShopGear.js)
    if (this.terrorUntil > this.world.frame) return this.panic(target);
    if (this.terrorUntil) { this.terrorUntil = 0; this.scared = false; this.cowering = false; }

    // A war hound hunts like a dog, not a man (entities/HoundHunt.js): it runs where it's
    // going, circles, flanks, barks, howls, slinks off. A Mage's wall or a ledge between it
    // and its hero: the man's way round those (below).
    if (f.stats.hunts && !this.world.barriers?.between(f, target.x)
      && !(this.world.terrain && Math.abs((target.floor ?? 0) - (f.floor ?? 0)) > 40)) {
      // (only a hound holding an attack token goes in: ai/CombatDirector.js; one that has
      // bitten hands it back and peels off)
      // (not while it's still casting about or howling at first sight)
      if (!f.hunt || (f.hunt.mode !== 'sniff' && f.hunt.mode !== 'howl')) this.wantAt = this.world.frame;
      if (this.world.director) {
        const biting = f.state === 'light1' || f.state === 'heavy';
        if (biting) this.inSwing = true;
        else if (this.inSwing) { this.inSwing = false; if (this.token) { this.handBack = true; this.restT = 60; } }
        if (this.restT > 0) this.restT--;
        if (biting && this.token && f.fsm.frame === 1) this.world.director.noteSwing(f, target);
      }
      hunt(this, target, { noAttack: !!this.world.director && (this.token !== target || !this.world.director.swingOk(f, target)) && !(f.state === 'light1' || f.state === 'heavy') });
      this.terrainSteer(target);
      return;
    }

    // 1b) A Mage's wall between him and his man: wait at it, don't grind into it.
    const wall = this.world.barriers?.between(f, target.x);
    if (wall) {
      this.facingHint = Math.sign(target.x - f.x) || f.facing;
      if (this.cooldown > 0) this.cooldown--;
      if (this.blockTimer > 0) { this.blockTimer--; this.held.block = true; return; }
      if (f.state === 'idle' || f.state === 'walk') this.atWall(wall, target);
      return;
    }

    // The fight itself: explicit states, tokens from the director (ai/EnemyFSM.js).
    fight(this, target);
  }

  // Ledges and pits (stage/Terrain.js): he never walks into a pit, never steps off a drop
  // unless the man he wants is down there, and hops up a ledge he can clear when the man
  // is up on it (or past it). One he can't clear, he waits at its foot.
  terrainSteer(target) {
    const T = this.world.terrain;
    const f = this.fighter;
    if (!T) return;
    // in the air after a deliberate hop: keep heading where he jumped
    if (!f.grounded) {
      if (f.airKind && this.hopDir) this.moveX = this.hopDir;
      return;
    }
    // ...landed: the hop is over
    if (f.airKind && f.state !== 'jump') f.airKind = null;
    // crouched, about to go (the wind-up you can read: view/SpriteEnemyView.js)
    if (f.jumpPrep > 0) {
      this.moveX = 0; this.moveZ = 0;
      if (--f.jumpPrep === 0) {
        this.moveX = this.hopDir;
        this.registerPress('jump');
        f.airKind = this.hopKind;
      }
      return;
    }
    const look = 26;
    const s = f.stats;
    const apex = (s.jumpStrength ** 2) / (2 * s.gravity);
    const reach = s.walkSpeed * (2 * s.jumpStrength / s.gravity) * 0.9; // a running jump's length
    const pit = (x, z) => T.groundAt(x, z) < -1;
    const wantsDown = target.floor < f.floor - 30; // the man he wants is down there
    const risky = (x, z) => {
      if (pit(x, z)) return true;
      const drop = f.floor - T.groundAt(x, z);
      return drop > 45 && !wantsDown; // a drop he has no reason for
    };
    // a crouch, then the jump (prep: frames crouched)
    const hop = (dir, kind, prep) => {
      this.hopDir = dir;
      this.hopKind = kind;
      f.prepKind = kind; // (the view crouches for a jump, leans out for a drop)
      f.jumpPrep = prep;
      this.hopCool = 40;
      this.moveX = 0; this.moveZ = 0;
    };
    const dir = this.moveX || Math.sign(target.x - f.x);
    if (this.hopCool > 0) this.hopCool--;
    // a gap he can clear, with the man beyond it: he jumps it
    if (this.moveX && pit(f.x + dir * look, f.z) && !(this.hopCool > 0) && Math.sign(target.x - f.x) === dir) {
      for (let d = 30; d <= reach; d += 10) {
        const g = T.groundAt(f.x + dir * d, f.z);
        if (g < -1) continue;
        // (the far side a little higher or lower is fine, if he can get up there)
        if (g - f.floor <= apex * 0.45 && g - f.floor >= -70) return hop(dir, 'jump', 6);
        break;
      }
    }
    // a drop down to the man below: not a stumble off the edge, a hop down
    const down = f.floor - T.groundAt(f.x + dir * look, f.z);
    if (this.moveX && down > 12 && down < 400 && !pit(f.x + dir * look, f.z) && wantsDown && !(this.hopCool > 0)) {
      return hop(dir, 'drop', 5);
    }
    if (this.moveX && risky(f.x + this.moveX * look, f.z)) this.moveX = 0;
    if (this.moveZ && risky(f.x, f.z + this.moveZ * look * 0.6)) this.moveZ = 0;
    if (this.hopCool > 0) return;
    const wall = T.wallAt(f.x + dir * 14, f.z, f.h);
    const wantsUp = target.floor > f.floor + 12 || (wall && Math.abs(target.x - f.x) > 40);
    if (wall && wantsUp && wall.top - f.h < apex * 0.92 && !risky(f.x + dir * 50, f.z)) return hop(dir, 'jump', 7);
    this.goRound(target);
  }

  // A big thing he can't get over standing in his road (a `soft` block: the convoy's wagon,
  // its horses): he goes round it by one end and keeps to that end till he's past it,
  // instead of shoving into it, or stepping out and back in again (Nick, 2026-12-07).
  goRound(target) {
    const T = this.world.terrain;
    const f = this.fighter;
    const D = this.detour;
    if (D) {
      const B = D.b;
      const past = D.side > 0 ? f.x > B.x1 + 8 : f.x < B.x0 - 8;
      if (!B.solid || past || Math.sign(target.x - f.x) !== D.side || ++D.t > 420) { this.detour = null; return; }
      if (f.z > B.z0 - 14 && f.z < B.z1 + 14) {
        this.moveZ = D.dir;
        if (this.moveX && T.wallAt(f.x + this.moveX * 6, f.z, f.h)) this.moveX = 0; // (along its end, not into it)
      } else if (Math.sign(this.moveZ) === -D.dir) this.moveZ = 0; // (round the end: no cutting back in)
      return;
    }
    if (!this.moveX) return;
    const B = T.wallAt(f.x + this.moveX * 6, f.z, f.h);
    if (!B?.soft) return;
    const b = this.world.bounds;
    const upRoom = B.z0 - 20 > b.minZ; const downRoom = B.z1 + 20 < b.maxZ;
    // (toward the end the man he wants is nearer, else the nearer end, if there's room past it)
    const want = target.z < B.z0 ? -1 : target.z > B.z1 ? 1 : (f.z - B.z0 < B.z1 - f.z ? -1 : 1);
    const dir = want < 0 ? (upRoom ? -1 : 1) : (downRoom ? 1 : -1);
    this.detour = { b: B, dir, side: this.moveX > 0 ? 1 : -1, t: 0 };
    this.moveZ = dir; this.moveX = 0;
  }


  // Scared: never attacks or blocks again. Runs from the player in a panicked zig-zag,
  // but can't get away — he stumbles and falls, the arena walls trap him, and once
  // he's put some distance between them he's too terrified to keep going and cowers,
  // until the player closes in and he bolts again.
  panic(target) {
    const f = this.fighter;
    const dx = target.x - f.x;
    const away = -(Math.sign(dx) || f.facing);
    this.facingHint = away;          // faces where he's running (the art looks back)
    this.comboLeft = 0;
    this.blockTimer = 0;
    this.scared = true;
    if (f.state !== 'idle' && f.state !== 'walk') return;

    const b = this.world.bounds;
    const wall = this.world.barriers?.between(f, f.x + away * 40);
    const cornered = (away < 0 && f.x <= b.minX + 14) || (away > 0 && f.x >= b.maxX - 14) || !!wall;
    const dist = Math.abs(dx);
    // too far to feel safe? no — too spent to keep running: cower until the killer comes
    if (this.cowering) this.cowering = dist > 170;
    else this.cowering = cornered || dist > 300;
    if (this.cowering) return;

    // run, zig-zagging in depth
    this.zigTimer = (this.zigTimer ?? 0) - 1;
    if (this.zigTimer <= 0) {
      this.zig = this.roll(12) < 0.5 ? -1 : 1;
      this.zigTimer = 18 + Math.floor(this.roll(13) * 40);
    }
    const bz = f.z + this.zig * 6;
    if (bz < b.minZ + 4 || bz > b.maxZ - 4) this.zig = -this.zig;
    // wounded and hobbling: well under half his speed, so he can't outrun anyone
    this.moveX = away * 0.4;
    this.moveZ = this.zig * 0.3;

    // ...and now and then he stumbles and goes down — rarely (once every ~20 s on
    // average), and never with you right on his heels, so a trip can't steal your finisher
    if (f.grounded !== false && dist > 220 && this.roll(14) < 0.0008) {
      f.fsm.change('knockdown', { vx: away * 150, vh: 170 });
    }
  }

  // Cut off by a barrier (combat/Barrier.js): stop a sensible way short of it and pace there along its face, eyes on the man behind it, spread out so
  // the crowd doesn't stack. Brutes batter at a stone wall. The moment it's down his
  // normal brain takes over again (between() finds no wall).
  atWall(wall, target) {
    const f = this.fighter;
    const ai = this.ai;
    const side = wall.sides.get(f.id) ?? (Math.sign(f.x - wall.x) || 1);
    const spread = (f.id % 4) * 16;
    const stand = wall.half + 34 + spread;
    const t = this.world.frame;
    const pace = Math.sin(t * 0.025 + f.id * 1.7) * 12;
    const wantX = wall.x + side * (stand + pace);
    const wantZ = target.z + ((f.id % 5) - 2) * 26;
    this.facingHint = -side; // facing the wall and whoever's behind it
    this.comboLeft = 0;
    // a stone wall: everyone tries to smash it down (a few at a time, in turn — the rest
    // wait their go, spread along it)
    const reach = Math.abs(f.x - wall.x) - wall.half;
    if (wall.maxHp > 0) {
      const batterers = this.world.fighters.filter((o) => o.team === f.team && o.alive && o !== f &&
        Math.abs(o.x - wall.x) - wall.half <= ai.attackRange * 0.9 && (wall.sides.get(o.id) ?? 0) === side).length;
      const myTurn = batterers < 3 || reach <= ai.attackRange * 0.9;
      if (myTurn && reach <= ai.attackRange * 0.8) {
        if (Math.abs(target.z - f.z) > 40) this.moveZ = Math.sign(wantZ - f.z) * 0.3;
        if (this.cooldown <= 0) {
          this.registerPress(this.roll(30) < ai.heavyChance && this.canUse('heavy') ? 'heavy' : 'attack');
          this.cooldown = this.randInt(ai.attackCooldown, 31);
        }
        return;
      }
      if (myTurn && this.cooldown <= 0) { this.moveX = -side; return; } // close in to batter it
    }
    if (Math.abs(wantX - f.x) > 8) this.moveX = Math.sign(wantX - f.x) * 0.6;
    if (Math.abs(wantZ - f.z) > 10) this.moveZ = Math.sign(wantZ - f.z) * 0.5;
  }

  pickTarget() {
    const f = this.fighter;
    // the director's split of the wave between the heroes (ai/CombatDirector.js)
    const a = this.aggro;
    if (a && a.alive && this.world.director && this.world.frame - this.wantAt <= 2) return a;
    let best = null;
    let bestDist = Infinity;
    for (const p of this.world.livingPlayers()) {
      // (a hero he can actually reach comes before one behind a Mage's wall)
      const d = Math.abs(p.x - f.x) + Math.abs(p.z - f.z) + (this.world.barriers?.between(f, p.x) ? 5000 : 0);
      if (d < bestDist) { best = p; bestDist = d; }
    }
    return best;
  }
}

// A kind made bigger, harder-hitting or quicker than the art it shares (data/enemies.js
// `tuned`, Nick's numbers): bigger means drawn bigger AND hit and hurt over more ground, so
// the body, every swing's hitbox and the reach his brain fights at all grow with him.
function retune(f) {
  const s = f.stats;
  const { size = 1, damage = 1, speed = 1 } = s.tuned;
  grow(f, size, { tunedSize: size }); // (grown as a kind, not a giant: he can still be grabbed)
  f.stats.meleeMult = s.meleeMult * damage;
  f.stats.walkSpeed = s.walkSpeed * speed; f.stats.depthSpeed = s.depthSpeed * speed;
}

// Bigger in every way that counts: drawn bigger, and the body, every swing's hitbox and the
// reach his brain fights at all grow with him (a kind's `tuned` size, or a boss's `grow`).
export function grow(f, size, extra = {}) {
  const s = f.stats;
  const box = (b) => ({ ...b, x: b.x * size, y: b.y * size, w: b.w * size, h: b.h * size });
  const moves = {};
  for (const [k, m] of Object.entries(s.moves)) moves[k] = m.hitbox ? { ...m, hitbox: box(m.hitbox) } : m;
  f.stats = {
    ...s, moves, ...extra,
    size: (s.size ?? 1) * size,
    body: { ...s.body, w: Math.round(s.body.w * size), h: Math.round(s.body.h * size) },
  };
  const ai = { ...f.controller.ai };
  for (const k of ['attackRange', 'minRange', 'threatRange']) if (Number.isFinite(ai[k])) ai[k] *= size;
  if (ai.specials) ai.specials = ai.specials.map((p) => ({ ...p, min: p.min * size, max: p.max * size }));
  f.controller.ai = ai;
}

// opts.entering: he starts off-screen (offscreenX) and walks on before he fights.
export function createEnemy(world, typeId, x, z, opts = {}) {
  // ('type:role': one of a kind with a job of his own, stage/WoodTraps.js: 'grunt:horn' the
  // hornblower, 'stalker:net' the woodsman with a net)
  const [kind, role] = String(typeId).split(':');
  typeId = kind;
  const stats = ENEMIES[typeId];
  const brain = new EnemyBrain(stats.ai);
  const f = new Fighter({ stats, team: 'enemy', x, z, controller: brain });
  brain.fighter = f;
  brain.world = world;
  f.facing = -1;
  if (opts.entering) {
    f.entering = true;
    f.unbounded = true; // (the bounds would snap him on-screen)
    f.facing = Math.sign(world.bounds.minX + world.bounds.maxX - 2 * x) || -1;
  }
  if (role) f.role = role;
  if (stats.shooter) f.script = arbalestScript; // (the Iron Gates' crossbowmen: entities/Arbalest.js)
  if (stats.bowman) f.script = bowmanScript; // (the Ashen Bowman: entities/Bowman.js)
  world.addFighter(f);
  vary(world, f);
  if (ROLE_TUNE[role]) tuneRole(f, ROLE_TUNE[role]);
  brain.cooldown = brain.randInt(stats.ai.attackCooldown, 15);
  return f;
}

// The King's own hard men, sent out as plain foes in the Black Keep (no
// boss bar, entrance, boss music or sentence: Nick, 2027-01-01): 'butcher:headsman',
// 'berserker:forgemaster', 'gladiator:crownguard' (sprinkled through the level). They wear their own painted strips (data/levelPacks.js
// ROLE_LOOKS) and are a cut above their kind: tougher, harder hitting, a little bigger.
export const ROLE_TUNE = {
  headsman: { name: 'Headsman', health: 1.6, damage: 1.1, size: 1.12 },
  forgemaster: { name: 'Forgemaster', health: 1.6, damage: 1.1, size: 1.1 },
  crownguard: { name: 'Crown Guard', health: 1.5, damage: 1.1, size: 1 },
};
function tuneRole(f, T) {
  const s = f.stats;
  f.stats = { ...s, name: T.name, named: true, size: (s.size ?? 1) * T.size, maxHealth: Math.round(s.maxHealth * T.health), meleeMult: (s.meleeMult ?? 1) * T.damage };
  f.health = f.stats.maxHealth;
  f.dye = null; // (his own colours)
}

// No two alike (data/enemies.js `variety`): each man rolls his own pace, height and dye
// as he spawns, from the world's dice so both machines of an online game see the same
// men. He gets his own copy of the stats; the kind's numbers are left alone.
function vary(world, f) {
  const v = f.stats.variety;
  if (!v) return;
  const between = (range, salt) => (range ? range[0] + (range[1] - range[0]) * world.roll(f.id, salt) : 1);
  const pace = between(v.speed, 41);
  const size = between(v.size, 42);
  const s = f.stats;
  f.stats = {
    ...s, size,
    walkSpeed: s.walkSpeed * pace, depthSpeed: s.depthSpeed * pace,
    maxHealth: Math.round(s.maxHealth * (1 + (size - 1) * (v.toughness ?? 0))),
  };
  if (s.tuned) retune(f);
  f.health = f.stats.maxHealth;
  f.dye = v.dyes?.length ? v.dyes[Math.floor(world.roll(f.id, 43) * v.dyes.length)] : null;
}
