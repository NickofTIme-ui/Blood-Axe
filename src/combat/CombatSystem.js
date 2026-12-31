// CombatSystem.js — Checks hitboxes against hurtboxes each frame and decides what
// happens: parry, block, guard break or a clean hit (damage, hitstun, knockdown,
// hitstop). It emits events ('hit', 'kill', 'block', 'parry', 'guardBreak') that
// the effects/HUD layers listen to — this file never draws anything.
// A move marked `unblockable` skips parry and block and always lands as a clean hit.

import { soakBlow, cheatDeath } from './ShopGear.js';
import { SETTINGS } from '../config/settings.js';
import { GUARD, guardLeft, riposteKills } from '../config/guardFeel.js';
import { toWorldBox, overlaps, contactPoint } from './Boxes.js';
import { movePhase, totalFrames } from './MoveRunner.js';
import { chooseFatality, chooseMaim } from './Fatality.js';

const BLADES_CUT = new Set(['slash', 'chop', 'cleave']); // (as in Fatality.js: a blade's kill stays a kill)
import { furyArmor } from './Skills.js';
import { juggles, juggleHit } from './Juggle.js';
import { addStatic, staticOn } from './Mage.js';
import { shieldCheck, plateCheck } from './GatesArmor.js';
import { heroHitScale, heroHitstun, lastStand } from './Vitality.js';
import { MOVE_FEEL } from '../config/moveFeel.js';
import { DAMAGE_FEEL } from '../config/damageFeel.js';

// Elemental hits take priority over the physical delivery of an enchanted strike.
export function armorDamageMultiplier(stats,move,kind){
 const p=stats.damageProfile;if(!p)return 1;
 if(move.cut==='shock'||move.fx==='lightning')return p.shock??p.magic??1;
 if(kind==='magic'||move.cut==='fire'||move.cut==='ice')return p.magic??1;
 if(['slash','chop','cleave','pierce'].includes(move.cut))return p.blade??1;
 return 1;
}
const FEEL = SETTINGS.feel;
const ATTACK_STATES = ['light1', 'light2', 'light3', 'launcher', 'sunder', 'heavy', 'special1', 'special2', 'shoulder'];

// RIPOSTE: a hero who parries a blow has a moment to answer it. His next hit on the man
// he parried is a riposte: a sure critical, harder still, with a long freeze.
// (its numbers: config/guardFeel.js)
// cuts that slice (a kill with one passes straight through: see bladeKill below)
const BLADE_CUTS = new Set(['slash', 'chop', 'cleave', 'pierce']);

export const RIPOSTE = { window: GUARD.T.riposteWindow, mult: GUARD.riposteMult, hitstop: GUARD.T.riposteExtraHitstop };

// A fighter who lost their weapon arm hits with a bloody stump.
const armMult = (f) => (f.maimed?.armF ? 0.4 : 1);

// Moves with superArmor can't be interrupted during startup/active.
function hasSuperArmor(f) {
  if (furyArmor(f)) return true; // (Rurik's OATH OF FURY, low on health: combat/Skills.js)
  if (f.stats.machine) return true; // (a war machine: iron doesn't flinch; the Ore Crusher)
  return !!f.move?.superArmor && ATTACK_STATES.includes(f.state) &&
    movePhase(f.move, f.fsm.frame) !== 'recovery';
}

// REBOUND (Nick, 2026-12-05: "when you block guys they just shake frozen"): an enemy's
// blade turned on a hero's guard jars back off it. He is thrown out of his swing (a
// combo is cut short), rocks back a step and only then recovers: never sooner than his
// own swing would have let him (so blocking doesn't make him faster), and a few frames
// later than that, the opening to answer him. No counter bonus: that's the parry's. A
// boss, or a man in a super-armoured swing, only jolts (the view) and carries on.
export const REBOUND = { extra: 8, min: 16, max: 40 };
function rebound(a, dir, frame) {
  if (a.team === 'player' || !a.alive || !a.move || !ATTACK_STATES.includes(a.state)) return null;
  const recoil = { kind: 'block', dir: -dir, at: frame };
  if (a.stats.boss || hasSuperArmor(a) || a.stats.machine) { a.jolt = recoil; return 'jolt'; }
  const left = Math.max(0, totalFrames(a.move) - a.fsm.frame);
  const frames = Math.max(REBOUND.min, Math.min(REBOUND.max, left + REBOUND.extra));
  a.fsm.change('stagger', { frames, recoil });
  a.vx = 0; // (his stagger slides him back: entities/fighterStates.js)
  return 'rebound';
}

export class CombatSystem {
  constructor(world) {
    this.world = world;
  }

  canBeHit(def, attackerTeam, hitList) {
    return def.team !== attackerTeam && def.alive && !def.invincible && !hitList.has(def.id);
  }

  update() {
    const fighters = this.world.fighters;

    // Melee hitboxes
    for (const atk of fighters) {
      const info = atk.activeAttack;
      if (!info) continue;
      const hb = info.hitbox ?? info.move.hitbox; // a move can grow its hitbox (thrust)
      const hitbox = toWorldBox(atk, hb);
      const tol = hb.depth ?? FEEL.depthTolerance;
      for (const def of fighters) {
        if (def === atk) continue;
        if (info.move.maxTargets && info.hitList.size >= info.move.maxTargets) break; // (a lunge's limit)
        if (this.shadowCheck(atk, def, info, hitbox, tol)) continue;
        if (!this.canBeHit(def, atk.team, info.hitList)) continue;
        if (this.world.barriers?.blocks(atk, def)) continue; // a Mage's wall between them
        const hurt = toWorldBox(def, def.hurtbox);
        if (!overlaps(hitbox, hurt, tol)) continue;
        info.hitList.add(def.id);
        this.resolve(atk, def, info.move, {
          kind: 'melee',
          fromX: atk.x,
          dir: Math.sign(def.x - atk.x) || atk.facing,
          contact: contactPoint(hitbox, hurt),
          nth: info.hitList.size, // 1 = first body the blade meets, 2+ = run through the next
        });
      }
    }

    // Projectiles
    for (const p of this.world.projectiles) {
      if (!p.alive) continue;
      const box = p.box;
      for (const def of fighters) {
        if (!p.alive || !this.canBeHit(def, p.team, p.hitList)) continue;
        const hurt = toWorldBox(def, def.hurtbox);
        if (!overlaps(box, hurt, p.data.depth ?? FEEL.depthTolerance)) continue;
        p.hitList.add(def.id);
        this.resolve(p.owner, def, p.data, {
          kind: 'magic',
          fromX: p.x - p.dir * 10,
          dir: p.dir,
          contact: contactPoint(box, hurt),
          projectile: p,
        });
        if (!p.data.pierce) p.alive = false;
      }
    }
  }

  // SHADOW WINDOW (the Rogue's perfect dodge): a blow that would have landed in the first
  // frames of her dodge. She gets a moment to answer it — her next hit on that man
  // EXPOSES him (see resolve). Returns true if this was one (the blow is spent on air).
  shadowCheck(atk, def, info, hitbox, tol) {
    const K = def.stats.kit?.shadow;
    if (!K || def.state !== 'dodge' || def.fsm.frame > K.window || def.team === atk.team || info.hitList.has(def.id)) return false;
    if (!overlaps(hitbox, toWorldBox(def, def.hurtbox), tol)) return false;
    info.hitList.add(def.id);
    def.shadowTarget = atk;
    // (her window to answer starts once the dodge is over)
    const d = def.stats.dodge;
    def.shadowUntil = this.world.frame + Math.max(0, d.duration + d.recovery - def.fsm.frame) + K.counter;
    this.world.events.emit('shadowWindow', { fighter: def, attacker: atk });
    return true;
  }

  // EXPOSED: the Rogue's precision opens a man up; every player hits him harder for a while.
  expose(by, def) {
    const K = by.stats.kit?.expose;
    if (!K || !def.alive || def.team === by.team) return;
    if (def.stats.boss && !K.bosses) return;
    if (def.stats.maxHealth < (K.minHealth ?? 0)) return;
    if (def.exposeCool > 0) return;
    if (def.exposed > 0 && !K.refresh) return;
    const fresh = !(def.exposed > 0);
    def.exposed = K.duration;
    def.exposedBonus = K.bonus;
    def.exposedBy = by;
    def.exposedCrit = K.crit ?? 1;
    def.exposedConsumes = K.critConsumes !== false;
    def.exposeCoolFrames = K.cooldown ?? 0;
    def.exposedExec = K.execute ?? 0;
    this.world.events.emit('exposed', { defender: def, by, fresh });
  }

  // attacker: who is responsible; def: who got touched; move: frame data
  resolve(attacker, def, move, ctx) {
    const bus = this.world.events;
    const dir = ctx.dir;
    const facingSource = ctx.fromX === def.x || Math.sign(ctx.fromX - def.x) === def.facing;
    const event = {
      attacker, defender: def, move, kind: ctx.kind, dir,
      x: ctx.contact.x, z: def.z, h: ctx.contact.h,
    };
    const melee = ctx.kind === 'melee';
    // an unblockable blow (the Warlord's Earthbreaker): no parry, no guard — it lands
    const guarded = !move.unblockable;

    // THE GATE WARDEN'S PAVISE (combat/GatesArmor.js): a blow into its face rings off it
    if (def.stats.pavise && shieldCheck(this.world, attacker, def, move, ctx, facingSource) === 'blocked') return;

    // ---- PARRY: block tapped just in time, facing the attack
    if (guarded && facingSource && def.parryActive) {
      def.hitstop = GUARD.T.parryHitstop; // (both held in the clash pose)
      if (melee) {
        attacker.hitstop = GUARD.T.parryHitstop;
        // (knocked wide and stumbling back, then stood there open: view/SpriteEnemyView.js)
        attacker.fsm.change('stagger', { frames: attacker.stats.staggerFrames, recoil: { kind: 'parry', dir: -dir, at: this.world.frame } });
        const T = this.world.terrain; // (not over an edge: see the stagger's own slide)
        attacker.vx = T && (T.inPit(attacker.x - dir * 40, attacker.z) || T.groundAt(attacker.x - dir * 40, attacker.z) < T.groundAt(attacker.x, attacker.z) - 2) ? 0 : -dir * GUARD.parryKnockback;
        // (the crowd holds off him while he answers it: ai/CombatDirector.js)
        if (def.team === 'player') this.world.director?.turnLost?.(attacker, def);
      } else if (ctx.projectile) {
        ctx.projectile.alive = false;
        event.projectile = ctx.projectile; // (an arrow knocked aside: splinters, view/GuardFX.js)
      }
      def.stamina = Math.min(def.stats.maxStamina, def.stamina + 10);
      if (melee && def.team === 'player') def.riposte = { target: attacker, until: this.world.frame + RIPOSTE.window };
      def.fsm.change(def.controller.isDown('block') ? 'block' : 'idle');
      bus.emit('parry', event);
      return;
    }

    // ---- KICK INTO A GUARD: smashes the guard open and lands as a full hit (launch + bowl)
    let guardKicked = false;
    if (guarded && facingSource && def.state === 'block' && move.bowl) {
      def.stamina = 0;
      def.staminaDelay = def.stats.staminaRegenDelay;
      guardKicked = true;
      event.guardKick = true;
      if (def.team !== 'player' && attacker?.team === 'player') this.world.director?.turnLost?.(def, attacker);
      bus.emit('guardBreak', event);
      // fall through to the clean hit below
    } else if (guarded && facingSource && def.state === 'block') {
      // ---- BLOCK (or guard break)
      const guardDamage = (move.guardDamage ?? 10) * def.stats.guardEfficiency;
      const chip = move.damage * (melee ? attacker.stats.meleeMult : attacker.stats.magicMult) *
        armMult(attacker) * (1 - def.stats.blockReduction) * armorDamageMultiplier(def.stats,move,ctx.kind);
      def.health = Math.max(1, def.health - chip); // chip damage can't kill

      // a hero's guard holds playerGuardHits blows in a row, the next one breaks it
      // (config/guardFeel.js); an enemy's breaks when his stamina runs out
      let breaks;
      if (def.team === 'player') {
        if (this.world.frame - (def.guardHitAt ?? -1e9) > GUARD.T.guardHitsReset) def.guardHits = 0;
        def.guardHits = (def.guardHits ?? 0) + 1;
        def.guardHitAt = this.world.frame;
        breaks = def.guardHits > GUARD.playerGuardHits;
        if (breaks) def.guardHits = 0;
      } else breaks = move.breaksGuard || def.stamina - guardDamage <= 0;
      if (breaks) {
        def.stamina = 0;
        def.staminaDelay = def.stats.staminaRegenDelay;
        def.fsm.change('guardBreak', { frames: GUARD.T.guardBreakStun });
        def.vx = dir * (def.team === 'player' ? GUARD.playerGuardBreakPush : 120);
        def.hitstop = GUARD.T.guardBreakHitstop;
        if (melee) attacker.hitstop = def.hitstop;
        if (def.team !== 'player' && attacker?.team === 'player') this.world.director?.turnLost?.(def, attacker);
        bus.emit('guardBreak', event);
        return;
      }

      def.spendStamina(guardDamage);
      def.blockstun = Math.round((move.hitstun ?? 20) * 0.6);
      def.blockedAt = this.world.frame; // (multi-hit safety: entities/fighterStates.js block)
      def.hitstop = GUARD.T.blockHitstop;
      if (melee) attacker.hitstop = def.hitstop;
      if (melee) event.rebound = rebound(attacker, dir, this.world.frame);
      if (def.team === 'player') {
        // planted: slid back a hand's breadth (heavier blows further), dust off his heels.
        // (friction 0.8 a tick: a slide of d px needs a push of d * 12 px/s)
        const [lo, hi] = GUARD.playerBlockSlidePx;
        const heavy = Math.min(1, Math.max(0, ((move.knockback?.x ?? 60) - 60) / 300));
        def.vx = dir * (lo + (hi - lo) * heavy) * 12;
        // a boss's or an armoured blow keeps coming: never a long jar, so he can roll out
        if (event.rebound === 'jolt') def.blockstun = Math.min(def.blockstun, GUARD.T.joltBlockstun);
      } else def.vx = dir * (move.knockback?.x ?? 60) * 0.5;
      event.strain = guardLeft(def) < GUARD.strainBelow;
      bus.emit('block', event);
      return;
    }

    // ---- CLEAN HIT
    // a piece from the travelling shop takes it instead (combat/ShopGear.js): no damage, no flinch
    if (def.team === 'player' && attacker?.team !== 'player' && !move.nonLethal && !def.immortal && soakBlow(this.world, def, attacker, dir)) return;
    // answering a perfect dodge (the Rogue's shadow window): a counter, and it EXPOSES him
    const shadow = attacker?.shadowTarget === def && this.world.frame <= (attacker.shadowUntil ?? -1);
    if (shadow) attacker.shadowTarget = null;
    const counter = (def.state === 'stagger' && def.recoil?.kind !== 'block') || def.state === 'guardBreak' || shadow;
    const mult = (melee ? attacker.stats.meleeMult : attacker.stats.magicMult) * armMult(attacker);
    // the Rogue's mark: her own hits +bonus; ANOTHER player's hit is a SUPER CRITICAL
    const marked = def.exposed > 0 && attacker?.team === 'player';
    // (her own BACKSTAB, the heel of THOUSAND CUTS and NIGHT FALLS cash her mark in too:
    // `markCash`, so a lone Vexa gets the super critical as well)
    const superCrit = marked && (attacker !== def.exposedBy || !!move.markCash) && (def.exposedCrit ?? 1) > 1;
    const exposed = !marked ? 1 : superCrit ? def.exposedCrit : 1 + (def.exposedBonus ?? 0);
    if (superCrit && def.exposedConsumes) def.exposed = 0;
    // heroes' clean hits can land CRITICAL (rolled from the world's dice, so online stays in step)
    const riposte = melee && attacker?.riposte?.target === def && this.world.frame <= attacker.riposte.until;
    if (riposte) attacker.riposte = null;
    const critChance = attacker?.team === 'player' && !superCrit ? (attacker.stats.critChance ?? FEEL.critChance) : 0;
    const crit = riposte || (critChance > 0 && this.world.roll(def.id, 2300 + attacker.id) < critChance);
    // (a juggle hit: the Hangman's Hood trophy pays more for it — data/trophies.js)
    const juggleMult = juggles(attacker, def) ? (attacker.stats.juggleMult ?? 1) : 1;
    // the SUNDER (X, X, Y, Y: combat/Juggle.js): a man caught in the air is cut in half
    const sunder = !!move.sunder && juggles(attacker, def);
    let damage = move.damage * mult * (counter ? FEEL.counterMultiplier : 1) * exposed *
      (crit ? FEEL.critMultiplier : 1) * juggleMult * (riposte ? RIPOSTE.mult : 1) *
      (def.ward ?? 1) * armorDamageMultiplier(def.stats,move,ctx.kind); // (ward: a boss taking only part of a blow: King Vaurath's guard, stage/Stage.js)
    // THE IRON GUARD'S PLATE (combat/GatesArmor.js): light blows glance, heavy ones crack it
    const plate = def.stats.plates ? plateCheck(this.world, attacker, def, move, ctx, { crit, superCrit }) : null;
    if (plate) damage *= plate.mult;
    if (sunder) damage = Math.max(damage, def.health + 1);
    // the riposte after a parry: a violent killshot on any man short of the big ones (config/guardFeel.js)
    if (riposte && attacker?.team === 'player' && riposteKills(def)) { damage = Math.max(damage, def.health + def.stats.maxHealth * 2); event.riposteKill = true; }
    // the Mage's THUNDER STAFF sets off the Static his staff left (combat/Mage.js)
    const S = attacker?.stats.kit?.static;
    const discharged = move.discharge && S ? staticOn(def, this.world.frame) : 0;
    if (discharged) damage *= 1 + discharged * S.perMark * 1.5;
    // EXECUTIONER'S MARK (Vexa's skill tree): a marked man brought this low dies to the blow
    if (marked && def.exposedExec > 0 && !def.stats.boss && def.health - damage <= def.stats.maxHealth * def.exposedExec) {
      damage = Math.max(damage, def.health + 1);
      event.execMark = true;
    }
    // a hero: a string of blows hurts less each time, and once per checkpoint a killing blow
    // leaves him on 1 (combat/Vitality.js; numbers: config/damageFeel.js)
    let mercy = 0;
    if (def.team === 'player') {
      const LH = DAMAGE_FEEL.lethalHits;
      if (LH.on && attacker?.team !== 'player' && !def.immortal && !move.nonLethal && (LH.practice || !this.world.practice)) {
        // THREE HITS AND DEAD: a third of his full health, whatever hit him (config/damageFeel.js)
        damage = def.stats.maxHealth / LH.hits + 0.01;
        mercy = LH.mercy;
      } else damage *= heroHitScale(this.world, def) * DAMAGE_FEEL.incoming;
      if (!def.immortal && !move.nonLethal) damage = lastStand(this.world, def, damage);
      if (!def.immortal && !move.nonLethal && attacker?.team !== 'player') damage = cheatDeath(this.world, def, damage); // (the Bell, a Phoenix Feather: combat/ShopGear.js)
    }
    const healthBefore = def.health;
    // BLASTED, NOT KILLED (Nick, 2026-11-05: 'the mage never gets enemies to run'): his
    // spells killed men outright before they could ever take an arm, so nobody fled and
    // his finishers (which need a runner) never came up. A maiming spell that would kill a
    // man still standing strong can instead blow his arm off and leave him alive to run.
    const blasted = !!move.maims && !BLADES_CUT.has(move.cut) && def.stats.art && !def.stats.boss && !def.spare &&
      !(def.maimed?.armF && def.maimed?.armB) && def.health - damage <= 0 && healthBefore >= def.stats.maxHealth * 0.3 &&
      this.world.rngFor(def.id, 24)() < (typeof move.maims === 'number' ? move.maims : 0.35);
    def.health = Math.max(def.spare || def.immortal || blasted || move.nonLethal ? 1 : 0, def.health - damage); // (spare: a boss beaten to his knees, not killed: stage/Sequence.js; immortal: config/testMode.js)
    // (a blow glancing off plate doesn't flash him solid white: the Iron Guard soaks a run of
    // them without flinching, and the strobe read as him blinking off the screen. A quick
    // cold glint on the steel instead: view/SpriteEnemyView.js)
    if (move.cut === 'shock') def.shockedAt = this.world.frame; // (lightning through his armour, if he wears any: view/ShockArmour.js)
    if (plate?.glance) def.glintAt = this.world.frame;
    else def.flash = 6;
    if (attacker) def.lastAttacker = attacker; // (a kick off a ledge into a pit is his kill)
    if (mercy && def.health > 0) def.breakGuard = Math.max(def.breakGuard ?? 0, mercy); // (a moment nobody can touch him: combat/Vitality.js)
    // the Mage's staff refills him: mana equal to the health his melee blow took (data/characters.js manaOnMelee)
    if (melee && attacker?.stats.manaOnMelee && attacker.alive) {
      attacker.mana = Math.min(attacker.stats.maxMana, attacker.mana + (healthBefore - def.health) * attacker.stats.manaOnMelee);
    }
    if (discharged) { def.static = null; bus.emit('staticBurst', { by: attacker, target: def, n: discharged }); }
    else if (move.static && S && def.health > 0) addStatic(attacker, def, move.static);
    const armored = hasSuperArmor(def) || !!plate?.glance;
    if (!armored) def.faceToward(ctx.fromX);
    event.damage = damage;
    event.counter = counter;
    event.exposed = exposed > 1;
    event.superCrit = superCrit;
    event.crit = crit;
    event.riposte = riposte;
    if ((move.expose || shadow) && !(def.health <= 0)) this.expose(attacker, def);

    const kb = move.knockback ?? { x: 0, y: 0 };
    const lethal = def.health <= 0;
    let hitstop = Math.min(FEEL.maxHitstop, (move.hitstop ?? 4) + (counter ? 3 : 0) + (superCrit ? 8 : crit ? 3 : 0) + (riposte ? RIPOSTE.hitstop : 0));
    if (guardKicked) hitstop = Math.min(FEEL.maxHitstop, hitstop + GUARD.T.guardKickExtraHitstop); // (config/guardFeel.js)
    // A killing blow with a blade goes through him like a hot knife through butter (Nick
    // 2026-12-18: the long kill freeze read as "a pause for a split second"): only a tiny
    // catch on him and almost none on the swing. Other killing blows keep a short thud.
    const bladeKill = lethal && melee && BLADE_CUTS.has(move.cut);
    if (lethal) hitstop = bladeKill ? FEEL.bladeKillHitstop : FEEL.killHitstop;
    event.bladeKill = bladeKill;
    def.hitstop = hitstop;
    // a piercing blade already buried in someone keeps driving: later victims only
    // cost the attacker a short catch, so the thrust stays one continuous motion
    if (melee) {
      attacker.hitstop = bladeKill ? Math.max(0, FEEL.bladeKillSwingHitstop)
        : move.pierce && (ctx.nth ?? 1) > 1
          ? Math.max(attacker.hitstop, Math.round(hitstop * 0.35))
          : hitstop;
      // a heavy blow that doesn't kill: the man hangs on it, the hero is let go early and
      // stands planted till the man drops (config/moveFeel.js freeze)
      const Z = MOVE_FEEL.freeze;
      if (attacker.team === 'player' && !lethal && hitstop >= Z.heavyFrom && (move.hitstop ?? 4) >= Z.heavyFrom) {
        attacker.hitstop = Math.min(attacker.hitstop, Math.max(Z.min, Math.round(hitstop * Z.share)));
        if (!move.pierce) attacker.plantUntil = this.world.frame + hitstop;
      }
    }
    event.nth = ctx.nth ?? 1;

    // Kicked bodies go bowling into whoever is behind them (see World.bowling()).
    if (move.bowl) def.bowl = { frames: 36, dir, hit: new Set([def.id]) };

    if (lethal) {
      // a kill gives back health (the Warden's Chain trophy)
      if (attacker?.stats.killHeal && attacker.alive) attacker.health = Math.min(attacker.stats.maxHealth, attacker.health + attacker.stats.killHeal);
      // How do they come apart? (only rigged enemies can be dismembered)
      if (def.stats.art && sunder) event.fatality = 'halfV'; // (split head to groin, always)
      else if (def.stats.art && superCrit && move.cut !== 'chop') event.fatality = 'explode'; // overhead blades keep their downward cut
      else if (def.stats.art && move.fatality && !(def.stats.boss && move.cut === 'fire')) event.fatality = move.fatality; // (a mine says how; Rurik's fire never blows a boss apart: his death is his own)
      else if (def.stats.art) {
        event.fatality = chooseFatality({
          cut: move.cut,
          damage,
          overkill: damage - healthBefore,
          counter,
          rel: (ctx.contact.h - def.h) / def.stats.body.h,
        }, this.world.rngFor(def.id, 21));
      }
      def.fatality = event.fatality ?? 'none';
      if(event.fatality==='halfV')event.attachedSplit=!sunder&&this.world.rngFor(def.id,23)()<.4; // (a sunder throws the halves apart)
      event.sunder = sunder;
      // a runner skewered from behind crumples where he stood instead of flying off
      if (move.impale && def.controller?.scared) def.fsm.change('knockdown', { vx: dir * 50, vh: 140 });
      else if (sunder) def.fsm.change('knockdown', { vx: dir * 40, vh: -200 }); // (the halves come down with the blade)
      else def.fsm.change('knockdown', { vx: dir * Math.max(kb.x, 220), vh: Math.max(kb.y, 380) });
      bus.emit('hit', event);
      bus.emit('kill', event);
      return;
    }

    // Hard blade hits can take an arm clean off.
    // (not the boss: he doesn't lose an arm, lose his nerve and get executed like fodder —
    // he's fought to the end)
    // (nor off a blow that answers a block or parry: move.nonLethal, Nick 2026-12-06 "blocks shouldn't kill anyone")
    if (def.stats.art && !def.stats.boss && !(def.plates > 0) && !move.nonLethal) { // (no arm comes off through plate)
      const limb = chooseMaim({
        cut: move.cut, damage, counter, maxHealth: def.stats.maxHealth, maimed: def.maimed, maims: move.maims ?? false, overhead: !!move.overhead,
      }, blasted ? () => 0 : this.world.rngFor(def.id, 22));
      if (limb) {
        def.maimed = { ...def.maimed, [limb]: true };
        def.maimedAt = this.world.frame; // (the Mage's next bolts pass him by: combat/Mage.js)
        event.limb = limb;
        bus.emit('maim', event);
      }
    }

    // Super armor: takes the damage, keeps swinging.
    if (armored) {
      def.hitstop = Math.min(def.hitstop, 4);
      bus.emit('hit', event);
      return;
    }
    if (def.isDowned) {
      // hitting a man who's down: he stays down (twitches from the blow), no juggling
      def.vx = dir * 30;
      def.hitstop = Math.min(def.hitstop, 6);
    } else if (move.impale && def.controller?.scared && def.grounded) {
      // the power thrust stops a fleeing man dead: pinned on the blade, going nowhere
      def.fsm.change('hitstun', { frames: 48 });
      def.vx = 0;
      def.vz = 0;
    } else if (juggles(attacker, def) && juggleHit(def, attacker, move, dir, melee)) {
      // AIR JUGGLE: a hero's hit on a man in the air keeps him up (combat/Juggle.js)
      event.juggle = def.juggles;
    } else if (move.knockdown || !def.grounded) {
      def.fsm.change('knockdown', { vx: dir * kb.x, vh: kb.y || 250 });
    } else {
      // (a hero flinches off a light blow, staggers off a heavy one: combat/Vitality.js)
      const stun = heroHitstun(def, move.hitstun ?? 20, healthBefore - def.health);
      def.fsm.change('hitstun', { frames: stun.frames });
      def.vx = dir * kb.x * stun.push;
    }
    bus.emit('hit', event);
  }
}
