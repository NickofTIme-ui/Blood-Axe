// Story.js — A level's story: short lines of dialogue fired by where the heroes are and
// what just happened, and the villagers in it (the wounded, the trapped, the threatened)
// with their rescue states. Pure logic on top of the Stage (the HUD shows the lines,
// view/NpcView.js draws the villagers), timed in game frames so both online players see
// the same thing at the same moment, and the tests can drive it.
//
// BEATS (stage data `story`): { id, lines: [[who, text], ...], ...trigger }
//   at: x        fires when a hero gets this far along
//   on: key      fires on an event: 'start', 'clear:<sectionId>', 'enter:<sectionId>',
//                'boss:<sectionId>' (he appears), 'rage:<sectionId>', 'rescued:<npcId>',
//                'broken:<tag>' (the last prop with that tag smashed), 'twin:<sectionId>'
//                (one of the twins down), 'bolt:many' (a scorpion bolt through two men or
//                more), 'bolt:boss' (one through the boss), 'fight:<sectionId>' (its fight
//                starts), 'counter' (King Vaurath answers a blow into his guard), 'heart'
//                (the colossus's heart laid open)
//   (neither: offered by a villager's `talk`; press INTERACT nearby to speak)
//   calm: true   waits until no enemy is alive (essential lines are said on safe ground)
//   hold: true   a held scene: the heroes stand still while it plays (never in a fight);
//                any hero's jump or attack moves to the next line
// A line stays up until a player moves it on (LINE.wait): D-pad right / N (or a mouse
// click, scenes/ArenaScene.js) in any line, jump / attack too in a held scene; D-pad
// left / X: a tap is the next line, held it skips the conversation. Either player can do it.
// Except a line said in passing (Story.passing: a bark, a cry, a taunt, a remark mid-
// fight, nobody talking with you): it goes by itself after LINE.pass time for its
// length (a press still moves it on sooner). A conversation waits: a held scene, a
// villager you talk to, or an exchange with one of the heroes in it (two speakers or
// more, narration aside). A beat's own `passing: true / false` overrides.
//   if: 'rescued:<npcId>'   only if that villager was saved (by now, in this level)
//       'lost:<npcId>'      only if he was lost (an execution or an escort gone wrong)
//       'saved:<npcId>'     saved in this level or any level before (the campaign save)
//       'done:<beatId>'     only after that beat has played
//   unless: (the same keys)
//   delay: frames    a pause before its first line (default LINE.gap)
// A line can carry a cue as its third item, done the moment the line comes up:
//   ['RURIK', '...', { flag: 'oathkeeper' }]   sets a campaign flag (campaignFlag { key },
//                    the arena saves it: Rurik is handed Oathkeeper) and emits storyCue
// A beat fires once. Beats queue: one plays at a time.
//
// VILLAGERS (stage data `npcs`): { id, name, x, z, rescue?, ... }
//   rescue: 'defend'    threatened by the men of section `section` until its first `wave`
//                       line-ups are dead (default 1)
//           'wreckage'  trapped until the prop with this `tag` is broken
//           'reach'     trapped until a hero gets to him (a platforming route)
//           'cage'      locked in: a hero stands at the lock (`lock`: { x, z, h? }, default where
//                       he is) and holds INTERACT (E, D-pad up) for `hold` frames, with no
//                       enemy left standing
//           'execution' on the gallows: his section's men (its first `wave` line-ups, or with
//                       `by: 'boss'` its boss) must die before `time` frames run out, counted
//                       from the fight starting. Too slow: he's LOST (state 'lost';
//                       beats `on: 'lost:<id>'`). Rising at the checkpoint resets it.
//           'treed'     up a tree with hounds at its foot (Gallows Wood's Joren): every hound
//                       within TREED.reach of him wears his grip down (`hp`, default
//                       NPC.nerve); at 0 he falls and is LOST. Saved once his section's first
//                       `wave` line-ups are dead (as 'defend'). Draw the hounds off him (a hero
//                       near them pulls them away: entities/Enemy.js `worry`) or kill them.
//           'escort'    a hero walks up to him and he follows (state 'escort') until he
//                       reaches `to.x`. Enemies close to him wear his nerve down (`hp`,
//                       default NPC.nerve): he cowers and won't move; at 0 he's lost
//           'convoy'    inside a rolling prop (`tag`: the convoy's wagon, Stage.updateRolling):
//                       carried along with it; out when it's wrecked, LOST if it gets away
//   (no rescue: a survivor who only talks; `talk` names a beat offered via INTERACT.
//    All NPC exchanges wait for interaction, including rescue conversations.)
//   flee: { x, z }      where he runs once free (null: he slips away out of sight)
//   gather: { x, z }    where he waits later (the gate at the end of the level)
//   posts: [{ section, x, z }]   once gathered, where he stands as the level goes on: the
//                       last post whose section has been reached (Vincent at his scorpion,
//                       then at the Keep road)
//   if / unless         only there if that holds ('saved:<npcId>': someone saved in an
//                       earlier level, come back to stand with you)
//   guide: { section, falls: [keys], cry, words }   A GUIDE (Nicholas on the Shattered Ascent):
//                       he walks the road a little ahead of the leading hero (never past a
//                       fight that isn't won yet; in a fight he keeps back behind the heroes),
//                       climbs ledges, and where he can't walk (a drop, broken planks) he
//                       takes his own way round and turns up ahead again. The first of
//                       `falls` (event keys, as beats' `on`) strikes him down (state
//                       'dying'; `cry`: the beat he calls out as he falls); once the beat
//                       `words` (his last) has played he is dead.
//                       Rising at a checkpoint in his `section` before then: he's back on
//                       his feet; starting past it, he is gone.
// States: idle (a survivor), threatened / trapped / escort -> free (says his line) ->
// fleeing -> safe (gone from here) -> gathered (at his gather point); or lost. Saved ones
// are reported with 'npcRescued' (the arena keeps them in the campaign save), the lost with
// 'npcLost'. Nobody's rescue fails in level 1, and nothing is scored: the ones saved are
// simply there later, the lost are missing.
//
// INTERACT is the D-pad's up button (`padUp`; E on the keys). `prompts` lists what a hero
// standing near someone can do right now, for the view.

import { NARRATION, MINOR, ALWAYS_BOXED } from '../data/speakers.js';
import { grabTarget } from '../combat/Grab.js';
import { SKIP_LOCK_MS } from '../config/settings.js';
import { updateStableMaster } from './StableMaster.js';
import { updateSmith } from './SmithLife.js';
import { gateBars } from './GatesTraps.js';

// (the held-scene skip lock, in the story's 60-a-second frames)
const SKIP_LOCK_FRAMES = Math.round(SKIP_LOCK_MS * 60 / 1000);
const SKIP_HOLD_FRAMES = 36; // (hold D-pad left / X this long: skip the conversation)

// (wait: a line never moves on by itself — Nick: the text went by too fast. false: lines
// time out by their length, as they used to)
export const LINE = {
  base: 70, perChar: 2.4, max: 330, minSkip: 16, gap: 14, wait: true,
  pass: { base: 90, perChar: 4, max: 600 }, // a passing line's time up (frames): a 60-letter line ~5.5 s, 10 s at most
};
// (who the heroes are, for telling a conversation from a remark)
const HEROES = new Set(['RURIK', 'ORYN', 'VEXA']);

// THE RECKONING's crowd (gatherAudience): ring slots [dx, dz] from where the king kneels
export const AUDIENCE = {
  slots: [[-250, -96], [250, -96], [-105, -112], [105, -112], [-370, -20], [370, -20], [-400, 50], [400, 50]],
  zMin: 300, zMax: 500, from: 760, speed: 120, cheer: 150,
};

export const NPC = {
  speed: 110, fleeSpeed: 150, offScreen: 1100, offCrowd: 320, runOffMax: 900, reach: 44, depth: 32, height: 34, talkReach: 90, talkDepth: 260, freeFor: 50,
  askReach: 70, askDepth: 50,          // how near a hero must be to ask (INTERACT)
  pick: 45,                            // frames of INTERACT held to open a cage
  nerve: 100, threat: 110, threatDepth: 50, fear: 0.12, // escort: his nerve, how near a foe frightens him, the drain per foe a frame
  follow: 80, keep: 50,                // escort: he follows when this far behind, and stops this far back
};
// A guide: how far ahead of the leading hero he walks, how far back he keeps in a fight,
// how near a fight line he waits, his pace, and when he gives up on the road and goes round
export const GUIDE = {
  ahead: 170, back: 150, wait: 60, speed: 150, settle: 12, stuck: 20, far: 520, fade: 30,
  fight: 520, calm: 640,   // a foe this near starts a fight for him; none this near ends it
  go: 70,                  // he sets off only once his spot is this far off
  catchUp: 1.6,            // left well behind, he walks this much faster
  accel: 10,               // px/s his pace changes by a frame (he eases in and out of a walk)
  lane: 60, laneSlack: 45, // his lane: this far up the road from the lead's; moved once the lead strays this far
};
// A man up a tree (rescue 'treed'): how near a hound must be to the foot of it to tear at
// it, and how much grip each one costs him a frame (two hounds: about 17 s from full)
export const TREED = { reach: 110, depth: 70, drain: 0.05 };
export const INTERACT = 'padUp';

export class Story {
  constructor(stage, data) {
    this.stage = stage;
    this.world = stage.world;
    this.beats = (data.story ?? []).map((b) => ({ ...b, fired: false }));
    this.npcs = (data.npcs ?? []).map((n) => ({
      ...n,
      state: n.startState ?? (n.stableMaster ? 'waiting' : n.guide ? 'guide' : n.rescue === 'defend' || n.rescue === 'execution' || n.rescue === 'treed' ? 'threatened' : n.rescue ? 'trapped' : 'idle'),
      x: n.x, z: n.z, h: 0, t: 0, home: { x: n.x, z: n.z }, clock: 0, pick: 0, nerve: n.hp ?? NPC.nerve,
    }));
    this.prompts = [];
    this.queue = [];
    this.current = null;  // { beat, index, age } — the line on screen
    this.done = new Set(); // beat ids that have played out
    this.rescued = new Set(stage.opts?.rescued ?? stage.data.rescuedBefore ?? []);
    this.lost = new Set(stage.opts?.lost ?? []);
    this.savedBefore = new Set(stage.opts?.saved ?? []); // (every level's, from the campaign save)
    // (a villager with `if` / `unless` is only there if that holds: the rescued who come back)
    this.npcs = this.npcs.filter((n) => !(n.if || n.unless) || this.ok(n));
    for(const [id,talk] of Object.entries(data.gateTalk??{}))for(const phase of ['before','after']){
      this.beats.push({id:`vigil-${id}-${phase}`,lines:[[talk.who,talk[phase]]],passing:true,fired:false,contextOnly:true});
    }
    // Civilian exchanges become invitations, including rescue thank-yous. Combat
    // barks and commander scenes still use their own event/cinematic triggers.
    for (const b of this.beats) {
      const [event, id] = (b.on ?? '').split(':');
      let n = ['rescued', 'follow'].includes(event) ? this.npc(id) : null;
      const civilian = b.lines.some(([who]) => !HEROES.has(who) && !NARRATION.has(who));
      if (!civilian) continue;
      if (!n && b.at != null && !b.after && (b.hold || b.calm)) {
        for(const [who] of b.lines){
          n=this.npcs.find(q=>!q.guide&&(who.toLowerCase()===q.id||who.toLowerCase()===q.name.toLowerCase()||who===q.speaker));
          if(n)break;
        }
      }
      if (n && n.pose !== 'horses') b.npcTalkFor = n.id;
    }
    const short = {
      'village:mira': 'They took my husband north, toward the castle. We’ll wait at the north gate.',
      'wood:joren': 'Mira’s alive? Thank the gods. They drove the other prisoners farther north.',
      'keep:ilse': 'Rurik! My father’s alive? Thank the gods. I’ll find him.',
    };
    for (const b of this.beats) {
      const optional = !b.hold && (b.npcTalkFor || this.npcs.some(n=>n.talk===b.id));
      const text = short[`${stage.data.id}:${b.id}`];
      if (text && !b.lines.some(l=>l[2])) b.lines = [[b.lines[0][0], text]];
      else if (optional && b.lines.length>1 && !b.lines.some(l=>l[2])) b.lines = [[b.lines[0][0], b.lines.map(l=>l[1]).join(' ')]];
      if (optional) b.passing = true;
    }
    const ev = this.world.events;
    ev.on('sectionClear', ({ section }) => this.trigger(`clear:${section.id}`));
    ev.on('sectionStart', ({ section }) => this.trigger(`enter:${section.id}`));
    ev.on('bossRage', () => this.trigger(`rage:${stage.section?.id}`));
    ev.on('bossSpawn', () => this.trigger(`boss:${stage.section?.id}`));
    ev.on('bossPhase', ({ phase }) => this.trigger(`phase:${stage.section?.id}:${phase.id}`));
    ev.on('propsDown', ({ tag }) => this.trigger(`broken:${tag}`));
    ev.on('twinFall', () => this.trigger(`twin:${stage.section?.id}`));
    ev.on('boltHit', ({ bolt, fighter }) => this.trigger(fighter.stats.boss ? 'bolt:boss' : bolt.hit.size >= 2 ? 'bolt:many' : 'bolt:one'));
    // (the Black Keep: a fight starting, the King's answer to a blow into his guard, the colossus's heart laid open)
    ev.on('fightStart', ({ section }) => this.trigger(`fight:${section.id}`));
    ev.on('waveStart', ({ section, wave }) => this.trigger(`wave:${section.id}:${wave}`));
    ev.on('emberCounter', () => this.trigger('counter'));
    ev.on('heartOpen', () => this.trigger('heart'));
    // THE RECKONING (stage/Sentence.js RECKON): the people the heroes saved come in and ring
    // the floor where the king is judged; they cheer the blow
    ev.on('reckonStart', ({ spot }) => this.gatherAudience(spot));
    ev.on('sentenceStrike', () => { if (this.audience) this.audience.cheer = 1; });
  }

  // Everyone saved who waits in this room: a loose ring at the back and the sides of `spot`,
  // the open front left for the camera. They come in from both ends of the hall.
  gatherAudience(spot) {
    const room = this.stage.section ?? {};
    const x0 = room.x0 ?? spot.x - 800; const x1 = room.x1 ?? spot.x + 800;
    const here = this.npcs.filter((n) => n.state === 'gathered' && n.x >= x0 - 40 && n.x <= x1 + 40);
    const slots = AUDIENCE.slots;
    const A = this.audience = { spot, t: 0, cheer: 0, who: [] };
    here.forEach((n, i) => {
      const [dx, dz] = slots[i % slots.length];
      const ring = Math.floor(i / slots.length); // (more than the slots: a second ring behind)
      const side = Math.sign(dx) || 1;
      const tx = Math.max(x0 + 40, Math.min(x1 - 40, spot.x + dx + side * ring * 60));
      let tz = Math.max(AUDIENCE.zMin, Math.min(AUDIENCE.zMax, spot.z + dz - ring * 30));
      // (never up on a block: the colossus's hands, its plinth. Forward onto the floor)
      const T = this.stage.terrain;
      while (T && tz < AUDIENCE.zMax && T.groundAt(tx, tz) > 4) tz += 8;
      // (in from the near end of the hall, just out of sight)
      n.x = Math.max(x0, Math.min(x1, spot.x + side * AUDIENCE.from + dx * 0.3));
      n.z = tz;
      n.audience = { x: tx, z: tz };
      n.showNow = true; // (hidden in the fight, view/NpcView.js: shown from here on)
      A.who.push(n);
    });
  }

  updateAudience() {
    const A = this.audience;
    if (!A) return;
    A.t++;
    const T = this.stage.terrain;
    for (const n of A.who) {
      const a = n.audience;
      if (!a || n.state !== 'gathered') continue;
      const dx = a.x - n.x; const dz = a.z - n.z; const d = Math.hypot(dx, dz);
      const step = Math.min(d, AUDIENCE.speed / 60);
      n.gatherMoving = d > 2;
      if (d > 0) { n.x += dx / d * step; n.z += dz / d * step; }
      n.h = T ? Math.max(0, T.groundAt(n.x, n.z)) : 0;
      if (!n.gatherMoving) n.dir = Math.sign(A.spot.x - n.x) || 1;
      else n.dir = Math.sign(dx) || n.dir;
      n.gatherDir = n.dir;
      // the blow lands: arms up, a roar
      if (A.cheer) { A.cheer++; n.act = A.cheer < AUDIENCE.cheer ? 'wave' : null; }
    }
    if (A.cheer >= AUDIENCE.cheer) A.cheer = 0;
  }

  // ------------------------------------------------------------ queries

  get busy() { return !!this.current || this.queue.length > 0; }
  get holding() { return !!this.current?.beat.hold; }
  // The line in the dialogue box: { who, text, beat, index, of } (null: none). A held
  // scene's lines, but a minor villager's shout-out (bark) floats over him instead; and
  // Irvolino gets the box whenever he speaks (data/speakers.js, the box rules).
  get line() {
    const c = this.current;
    if (!c || c.age < 0) return null;
    const [who, text] = c.beat.lines[c.index];
    if (c.beat.hold ? this.bark(c) : !ALWAYS_BOXED.has(who)) return null;
    return { who, text, beat: c.beat.id, index: c.index, of: c.beat.lines.length, hold: !!c.beat.hold, passing: this.passing(c.beat), age: c.age };
  }

  // The line floating over a villager's head (view/NpcView.js): { npc, text } (null: none)
  get fieldLine() {
    const c=this.current;if(!c||c.age<0)return null;
    const [who,text]=c.beat.lines[c.index];
    if(c.beat.hold){const n=this.bark(c);return n?{npc:n,text}:null;}
    if(ALWAYS_BOXED.has(who))return null;
    const n=this.speakerNpc(c.beat,who);
    return n&&!['ORYN','VEXA'].includes(who)?{npc:n,text}:null;
  }

  speakerNpc(b,who){return this.npcs.find(n=>n.id===b.talkedTo||n.id===b.npcTalkFor||n.id===who.toLowerCase()||n.name?.toUpperCase()===who);}
  // A minor villager's line in a held scene: said as a shout-out over him, not in the box
  // (his villager, there to be seen; else null and the line keeps the box)
  bark(c){
    if(c.beat.boxed)return null;
    const who=c.beat.lines[c.index][0];
    if(!MINOR.has(who))return null;
    const n=this.npcs.find(n=>n.id===who.toLowerCase()||n.name?.toUpperCase()===who);
    return n&&!['lost','safe'].includes(n.state)&&!n.insideChurch?n:null;
  }

  npc(id) { return this.npcs.find((n) => n.id === id); }
  vigilNpc(id){return this.npc(id==='barn'&&this.lost.has('barn')?'elsbeth':id);}
  isRescued(id) { return this.rescued.has(id); }
  // A section's head count (section.tally: the barn's villagers): how many of the people in
  // those groups are out, of how many (a group counts its `people`)
  tally(def) {
    let saved = 0, total = 0;
    for (const id of def.npcs) {
      const n = this.npc(id); if (!n) continue;
      const k = n.people ?? 1; total += k;
      if (this.isRescued(id) && n.state !== 'trapped') saved += k; // (a test start marks everyone saved: still shut in is not out)
    }
    return { saved, total };
  }

  frames(text) { return Math.min(LINE.max, Math.round(LINE.base + text.length * LINE.perChar)); }
  // How long line i of a beat stays up: the beat's own `times` if it has them (the
  // sentence, timed to its music), else by its length.
  lineFrames(beat, i) { return beat.times?.[i] ?? this.frames(beat.lines[i][1]); }
  // A passing line's time up, by its length (longer than a conversation's old timing:
  // it has to be read in a fight).
  passFrames(text) { const P = LINE.pass; return Math.min(P.max, Math.round(P.base + text.length * P.perChar)); }

  // Is this beat said in passing (it goes by itself) rather than a conversation (it waits
  // for a press)? See the top of the file.
  passing(b) {
    if (!b.hold) return true;
    if (b.passing != null) return b.passing;
    if (b.hold || this.npcs.some((n) => n.talk && n.talk === b.id)) return false;
    const who = new Set(b.lines.map((l) => l[0]).filter((w) => !NARRATION.has(w)));
    return !(who.size > 1 && [...who].some((w) => HEROES.has(w)));
  }

  // ------------------------------------------------------------ firing beats

  ok(b) {
    const cond = (c) => {
      const [k, id] = c.split(':');
      return k === 'rescued' ? this.isRescued(id) : k === 'lost' ? this.lost.has(id)
        : k === 'saved' ? this.isRescued(id) || this.savedBefore.has(id) : k === 'done' ? this.done.has(id) : true;
    };
    if (b.if && !cond(b.if)) return false;
    if (b.unless && cond(b.unless)) return false;
    return true;
  }

  fire(b) {
    if (b.fired) return;
    b.fired = true;
    if (!this.ok(b)) { this.done.add(b.id); return; }
    b.lines=b.lines.filter(l=>(!(l[2]?.if||l[2]?.unless)||this.ok(l[2]))&&(b.hold||!['ORYN','VEXA'].includes(l[0])||l[2]));
    if(!b.lines.length){this.done.add(b.id);return;}
    this.queue.push(b);
  }

  trigger(key) {
    for (const b of this.beats) if (b.on === key) b.fire = true; // (fired on the next tick, with its calm check)
    for (const n of this.npcs) if (n.state === 'guide' && n.guide.falls?.includes(key)) this.strike(n);
  }

  // The guide is struck down (he lives until his last words are said).
  strike(n) {
    n.state = 'dying'; n.t = 0; n.moving = false; n.stuck = 0; n.vx = n.vz = 0; n.going = 0;
    this.world.events.emit('npcStruck', { npc: n });
  }

  // Fire one beat by its id (a sequence's scene: stage/Sequence.js).
  cue(id) {
    const b = this.beats.find((x) => x.id === id);
    if (b) b.fire = true;
  }

  // Cut every line but the beat `keep` short: the one up ends on the next tick (as if
  // skipped), the ones waiting are spent. A beaten boss's sentence (stage/Sentence.js)
  // clears the floor this way: the hero's presses are the scene's then, so a taunt left
  // up from the fight could never be moved on.
  cutShort(keep) {
    const c = this.current;
    if (c && c.beat.id !== keep) { c.index = c.beat.lines.length - 1; c.age = Math.max(c.age, 0); c.skip = true; }
    this.queue = this.queue.filter((b) => {
      if (b.id === keep) return true;
      const c = { beat: b };
      for (let i = 0; i < b.lines.length; i++) this.lineCue(c, i);
      this.done.add(b.id);
      this.world.events.emit('storyBeatDone', { beat: b });
      return false;
    });
  }

  // ------------------------------------------------------------ per frame

  update() {
    const st = this.stage;
    const heroes = st.players.filter((p) => p.alive);
    const calm = st.livingFoes().length === 0;
    if (!this.started) { this.started = true; this.trigger('start'); }

    for (const b of this.beats) {
      if (b.fired) continue;
      if(b.contextOnly)continue;
      const due = (!b.after || this.done.has(b.after)) && (b.fire || (b.at != null && heroes.some((p) => p.x >= b.at)));
      if (due && b.npcTalkFor) { b.readyToTalk = true; continue; }
      if (due && (!b.calm || calm)) this.fire(b);
    }
    this.updateNpcs(heroes);
    this.play(heroes);
  }

  play(heroes) {
    let c = this.current;
    if (!c) {
      const b = this.queue.shift();
      if (!b) return;
      c = this.current = { beat: b, index: 0, age: -(b.delay ?? LINE.gap) };
      this.world.events.emit('storyBeat', { beat: b });
      this.lineCue(c);
    }
    c.age++;
    c.beatAge = (c.beatAge ?? 0) + 1;
    if (c.beat.hold) {
      // A held conversation pauses the whole fight, not just the helpless heroes.
      // Preserve holds owned by the opening, a boss entrance or an execution.
      if (!this.stage.opening?.active && !this.stage.sentence?.running && !this.stage.sequence?.running
        && (!this.world.hold || this.world.hold.owner === 'story')) {
        this.world.holdStill(2);
        this.world.hold.owner = 'story';
      }
      // a held scene: everyone stands still and listens
      for (const p of this.stage.players) if (p.alive) { p.awe = Math.max(p.awe ?? 0, 2); p.vx = p.vz = 0; }
    }
    if (c.age < 0) return;
    const text = c.beat.lines[c.index][1];
    const minFrames = c.beat.lines[c.index][2]?.minFrames ?? 0;
    const ready = c.age >= minFrames;
    let next = (ready && c.beat.lines[c.index][2]?.autoAdvance)
      || (c.skip && (ready || c.skipAll))
      || (ready && (this.passing(c.beat) || this.bark(c) ? c.age >= this.passFrames(text) : !LINE.wait && c.age >= this.lineFrames(c.beat, c.index)));
    // (a 'quick' beat takes a press as soon as a line is up, whatever its minFrames: the
    // father's death at the church was a minute of waiting; Nick, 2026-11-05)
    const pressAt = c.beat.quick ? LINE.minSkip : Math.max(LINE.minSkip, minFrames);
    if (c.beat.hold && c.age >= pressAt) {
      for (const p of heroes) if (p.controller.consume('jump', 4) || p.controller.consume('attack', 4)) next = true;
    }
    // any line, in a fight too: D-pad right (N) on to the next, D-pad left (X) skips the
    // whole conversation (the fight buttons stay the fight's)
    if (c.age >= pressAt) {
      for (const p of heroes) {
        // (not when that press grabbed a man: combat/Grab.js)
        const grabbing = p.state === 'grab' && p.fsm.frame <= 1 || (p.controller.peek('grab') && grabTarget(p));
        if (!grabbing && p.controller.consume('padRight', 4)) next = true;
        // D-pad left (X) is the one story button, in levels and the castle scenes alike: a tap
        // is the next line, held SKIP_HOLD_FRAMES it skips the whole conversation (D-pad right
        // is left to GRAB alone; Nick's inconsistency sweep, 2026-12-18)
        if (p.controller.consume('padLeft', 4)) next = true;
        const held = p.controller.isDown('padLeft');
        p.storySkipHold = held ? (p.storySkipHold ?? 0) + 1 : 0;
        // (a held scene can't be skipped whole in its first 5 s: SKIP_LOCK_MS)
        if (c.beat.hold && c.beatAge < SKIP_LOCK_FRAMES) continue;
        if (p.storySkipHold >= SKIP_HOLD_FRAMES) { p.storySkipHold = -9999; next = true; c.skipAll = true; c.index = c.beat.lines.length - 1; }
      }
    }
    if (!next) return;
    c.index++;
    c.age = 0;
    if (c.index < c.beat.lines.length) { this.lineCue(c); return; }
    // the beat is over
    for (let i = 0; i < c.beat.lines.length; i++) this.lineCue(c, i);
    this.done.add(c.beat.id);
    this.current = null;
    for (const n of this.npcs) {
      if (n.state === 'dying' && n.guide.words === c.beat.id) { n.state = 'dead'; n.t = 0; this.world.events.emit('npcDied', { npc: n }); }
    }
    if (c.beat.hold) {
      if(this.world.hold?.owner === 'story')this.world.release();
      // (what was pressed to skip the last line doesn't carry into the fight)
      for (const p of this.stage.players) { p.awe = 0; for (const a of ['jump', 'attack', 'padRight', 'padLeft']) p.controller.consume(a, 99); }
    }
    this.world.events.emit('storyBeatDone', { beat: c.beat });
  }

  // The line up now carries a cue (a line's third item): do it.
  // (a skipped scene still does its cues, at its end: what it changes isn't skippable)
  lineCue(c, i = c.index) {
    const q = c.beat.lines[i]?.[2];
    if (!q || c.cued?.has(i)) return;
    (c.cued ??= new Set()).add(i);
    if(q.moment==='fatherDies') {
      const father=this.npc('hakon');
      if(father){father.state='dead';father.t=0;}
    }
    if (q.flag) this.world.events.emit('campaignFlag', { key: q.flag });
    this.world.events.emit('storyCue', { beat: c.beat, cue: q });
  }

  // Skip the held scene playing now, whole (its outcome is the same as watching it).
  skipScene() {
    const c = this.current;
    if (!c?.beat.hold) return;
    c.index = c.beat.lines.length - 1;
    c.age = Math.max(0, c.age);
    c.skip = true;
    c.skipAll = true;
  }

  // ------------------------------------------------------------ villagers

  updateNpcs(heroes) {
    const st = this.stage;
    const T = st.terrain;
    this.prompts = [];
    this.updateChurchProcession();
    this.updateAudience();
    for (const n of this.npcs) {
      n.t++;
      if(n.helpAge>0)n.helpAge--;
      // (no help cry from the horses: they can't speak, and the stable master already calls for them: view/StableMasterView.js)
      if(!n.helpCalled&&!n.stableMaster&&n.pose!=='horses'&&['threatened','trapped'].includes(n.state)&&heroes.some(p=>Math.abs(p.x-n.x)<300&&Math.abs(p.z-n.z)<200)){
        n.helpCalled=true;n.helpAge=180;
        n.helpText=n.rescue==='wreckage'?'HELP! I’M TRAPPED!':n.rescue==='cage'?(n.pose==='gatewright'?'GET ME OUT OF HERE!':'GET US OUT OF HERE!'):n.rescue==='execution'?'HELP! CUT ME DOWN!':n.rescue==='treed'?'GET THEM OFF ME!':'HELP! OVER HERE!';
      }
      if(n.insideChurch){n.state='gone';continue;}
      if(n.stableMaster){updateStableMaster(n,heroes,T);continue;}
      if (n.life === 'smith' && n.state === 'idle') updateSmith(n, heroes, st); // (Hale's own life: stage/SmithLife.js)
      if (n.state === 'idle' || n.state === 'threatened' || n.state === 'trapped') {
        n.h = T ? Math.max(0, T.groundAt(n.x, n.z)) : 0;
      }
      if (this.talkBeat(n)) this.updateTalk(n, heroes);
      if (n.state === 'threatened') {
        if (n.rescue === 'execution') this.updateExecution(n);
        else if (n.rescue === 'treed') this.updateTreed(n);
        else if (this.defended(n)) this.free(n);
      } else if (n.state === 'trapped') {
        if (n.rescue === 'wreckage' && st.props.some((pr) => pr.tag === n.tag && pr.broken)) this.free(n);
        else if (n.rescue === 'reach' && heroes.some((p) => p.grounded && Math.abs(p.x - n.x) <= NPC.reach
          && Math.abs(p.z - n.z) <= NPC.depth && Math.abs(p.floor - n.h) <= NPC.height)) this.free(n);
        else if (n.rescue === 'cage') this.pickLock(n, heroes);
        else if (n.rescue === 'convoy') {
          // inside the wagon: they go where it goes; out when it's wrecked, gone if it escapes
          const pr = st.props.find((q) => q.tag === n.tag);
          if (pr?.broken) this.free(n);
          else if (pr?.escaped) this.lose(n);
          else if (pr) n.x = pr.x;
        }
        else if (n.rescue === 'escort' && heroes.some((p) => Math.abs(p.x - n.x) <= NPC.askReach && Math.abs(p.z - n.z) <= NPC.askDepth)) {
          n.state = 'escort'; n.t = 0;
          this.world.events.emit('npcFollow', { npc: n });
          this.trigger(`follow:${n.id}`);
        }
      } else if (n.state === 'escort') this.updateEscort(n, heroes);
      else if (n.state === 'guide') this.updateGuide(n, heroes);
      else if (n.state === 'free') {
        // (stay: one who stands by where he was held, in full view, until the heroes have gone
        // on out of sight; Nick 2026-11-28: Vincent mustn't vanish the moment he's out)
        const gone = !n.stay || heroes.every((p) => Math.abs(p.x - n.x) > NPC.offScreen * 0.8);
        if (n.t >= (n.freeFor ?? NPC.freeFor) && gone) { n.state = n.flee ? 'fleeing' : 'safe'; n.t = 0; }
      } else if (n.state === 'fleeing') {
        const dx = n.flee.x - n.x; const dz = (n.flee.z ?? n.z) - n.z;
        const d = Math.hypot(dx, dz);
        // (sprint: one who runs for his life, stage/MillRescue.js; a freed crowd runs flat out: NPC.fleeSpeed)
        const crowd = n.pose === 'group' || n.pose === 'convoy' || n.group;
        const step = (n.sprint ?? (crowd ? NPC.fleeSpeed : NPC.speed)) / 60;
        // Nick (2026-11-24): no fading out. Past his flee point he keeps running, away from the
        // heroes, until he (and a crowd's stragglers) are off the screen; only then is he safe.
        if (n.runOff || d <= step) {
          if (!n.runOff) {
            const mid = heroes.length ? heroes.reduce((a, p) => a + p.x, 0) / heroes.length : n.x - (n.dir ?? 1);
            n.runOff = Math.sign(n.x - mid) || n.dir || 1; n.runT = 0;
          }
          const off = NPC.offScreen + (crowd ? NPC.offCrowd : 0);
          n.runT += 1;
          if (heroes.every((p) => Math.abs(p.x - n.x) > off) || n.runT > NPC.runOffMax) { n.state = 'safe'; n.t = 0; n.runOff = 0; }
          else { n.x += n.runOff * step; n.dir = n.runOff; n.stride = (n.stride ?? 0) + step; }
        } else { n.x += (dx / d) * step; n.z += (dz / d) * step; n.dir = Math.sign(dx) || n.dir; n.stride = (n.stride ?? 0) + step; }
        n.h = T ? Math.max(0, T.groundAt(n.x, n.z)) : 0;
      }
      if (n.state === 'safe' && n.gather) {
        n.state = 'gathered'; n.x = n.gather.x; n.z = n.gather.z;
        n.h = T ? Math.max(0, T.groundAt(n.x, n.z)) : 0;
      }
      if (n.state === 'gathered' && n.posts) this.toPost(n);
    }
    if(!this.procession && this.stage.data.id==='village' && heroes.some(p=>p.x>=7400)) {
      const father=this.npc('hakon');
      const dead=father?.state==='dead';
      const seats=dead?{mira:[-80,55],tam:[-25,95],barn:[110,60],hale:[15,0]}:{mira:[-125,85],tam:[-40,125],barn:[155,95],hale:[105,40]};
      for(const [id,[dx,dz]] of Object.entries(seats)) {
        const n=this.vigilNpc(id);
        if(!father||!n||n.state==='lost'||(id!=='hale'&&!this.isRescued(n.id)))continue;
        // Hale joins off-screen well before the gate. Saved villagers retain their
        // existing identities and walk from their waiting positions into the huddle.
        if(id==='hale'&&!n.gatePlaced){n.x=8600;n.z=390;n.state='gathered';n.gatePlaced=true;}
        if(n.state!=='gathered')continue;
        if(!heroes.some(p=>p.x>=8100))continue;
        const tx=father.x+dx,tz=father.z+dz,d=Math.hypot(tx-n.x,tz-n.z),step=Math.min(d,65/60);
        n.gatherMoving=d>2;
        if(d>0){n.x+=(tx-n.x)/d*step;n.z+=(tz-n.z)/d*step;}
        n.h=T?Math.max(0,T.groundAt(n.x,n.z)):0;
        n.dir=Math.sign(father.x-n.x)||-1;n.mourning=dead&&!n.gatherMoving;
      }
    }
  }

  // Where a gathered man with posts stands now: the last post whose section is reached.
  toPost(n) {
    const S = this.stage.sections;
    let post = null;
    for (const q of n.posts) if (S.findIndex((s) => s.id === q.section) <= this.stage.index) post = q;
    if (!post || (n.x === post.x && n.z === post.z)) return;
    const T = this.stage.terrain;
    n.x = post.x; n.z = post.z; n.h = T ? Math.max(0, T.groundAt(n.x, n.z)) : 0;
    n.post = post.section;
  }

  talkBeat(n) {
    if (!['idle', 'free', 'fleeing', 'gathered', 'escort', 'dying'].includes(n.state)) return null;
    if (n.showAfter && !n.showNow && !this.beats.find((b) => b.id === n.showAfter)?.fired) return null; // (not in the room yet: view/NpcView.js notYet)
    if(this.stage.section?.id==='gate' && this.stage.data.gateTalk?.[n.id] && n.state==='gathered'){
      if(this.procession)return null;
      const phase=this.npc('hakon')?.state==='dead'?'after':'before';
      return this.beats.find(b=>b.id===`vigil-${n.id}-${phase}`&&!b.fired)??null;
    }
    return this.beats.find(b => !b.fired && this.ok(b) &&
      ((b.id === n.talk && !n.talked) || (b.npcTalkFor === n.id && b.readyToTalk)));
  }

  updateChurchProcession(){
    const church=this.stage.data.church;
    if(!church||!this.done.has('vow'))return;
    const father=this.npc('hakon');if(!father)return;
    const p=this.procession??={age:0,from:{x:father.x,z:father.z},x:father.x,z:father.z,progress:0,phase:'lift'};
    if(p.phase==='inside')return;
    p.age++;
    p.phase=p.age<=60?'lift':'walk';
    p.progress=Math.max(0,Math.min(1,(p.age-60)/300));
    p.x=p.from.x+(church.door.x-p.from.x)*p.progress;
    p.z=p.from.z+(church.door.z-p.from.z)*p.progress;
    father.carried=true;father.carrierBlend=Math.max(0,1-p.age/60);
    const followers={hale:[-80,0],barn:[85,0],mira:[-50,50],tam:[35,65]};
    for(const [id,[dx,dz]]of Object.entries(followers)){
      const n=this.vigilNpc(id);if(!n||n.state!=='gathered')continue;
      n.mourning=false;n.gatherMoving=p.age>60;
      n.processionAlpha=Math.min(1,(1-p.progress)/.3);
      if(id==='hale'||id==='barn'){n.carrier=true;n.carrierBlend=father.carrierBlend;}
      const tx=p.x+dx*(1-p.progress*.7),tz=p.z+dz*(1-p.progress*.7),d=Math.hypot(tx-n.x,tz-n.z);
      if(d>.1){const speed=Math.min(d,1);n.x+=(tx-n.x)/d*speed;n.z+=(tz-n.z)/d*speed;}
      n.dir=Math.sign(tx-n.x)||n.dir;
    }
    if(p.progress>=1){
      p.phase='inside';father.insideChurch=true;
      for(const id of Object.keys(followers)){const n=this.vigilNpc(id);if(n?.state==='gathered')n.insideChurch=true;}
      this.done.add('churchFarewell');this.world.events.emit('churchFarewell');
    }
  }

  // Every NPC waits for a deliberate interaction. Walking past never opens UI.
  updateTalk(n, heroes) {
    const b = this.talkBeat(n);
    if (!b || this.busy || (b.calm && this.stage.livingFoes().length)) return;
    const p = heroes.find(q => Math.abs(q.x-n.x)<=NPC.askReach && Math.abs(q.z-n.z)<=NPC.askDepth && Math.abs((q.h??0)-n.h)<=NPC.height);
    if (!p) return;
    this.prompts.push({ npc: n, kind: 'talk', hero: p });
    if (!p.controller.consume(INTERACT, 6)) return;
    if (b.id === n.talk) n.talked = true;
    b.talkedTo = n.id;
    this.fire(b);
  }

  // The section a villager belongs to (named, or the one he stands in).
  sectionOf(n) {
    const S = this.stage.sections;
    return n.section != null ? S.findIndex((s) => s.id === n.section) : S.findIndex((s) => n.home.x >= s.x0 && n.home.x < s.x1);
  }

  // A threatened villager is safe once the men round him are dead: his section's first
  // line-up(s) beaten.
  defended(n) {
    const st = this.stage;
    const si = this.sectionOf(n);
    if (si < 0 || st.index < si) return false;
    if (st.index > si || (st.cleared ?? -1) >= si) return true;
    return st.waveIndex >= (n.wave ?? 1) && st.livingFoes().length === 0 && st.fightOn;
  }

  // The gallows: the rope's time runs from the fight starting; the hangman (his section's
  // first line-ups, or its boss) dead in time and he's cut down, too late and he's lost.
  updateExecution(n) {
    const st = this.stage;
    const si = this.sectionOf(n);
    if (si < 0 || st.index < si) return;
    const saved = n.by === 'boss'
      ? st.index > si || (st.cleared ?? -1) >= si || (st.index === si && st.bossSpawned && !st.boss?.alive)
      : this.defended(n);
    if (saved) { this.free(n); return; }
    if (!st.fightOn || st.index !== si) return;
    n.clock++;
    if (n.clock >= (n.time ?? 900)) this.lose(n);
  }

  // Up a tree: safe once his section's first line-ups are dead; until then each hound at
  // the foot of the tree wears his grip down, and at nothing he falls.
  updateTreed(n) {
    const st = this.stage;
    const si = this.sectionOf(n);
    if (si < 0 || st.index < si) return;
    if (this.defended(n)) { n.cower = false; this.free(n); return; }
    if (!st.fightOn || st.index !== si) return;
    const near = st.livingFoes().filter((f) => f.stats.id === 'hound' && Math.abs(f.x - n.x) <= TREED.reach && Math.abs(f.z - n.z) <= TREED.depth).length;
    n.cower = near > 0;
    if (!near) return;
    n.nerve -= TREED.drain * near;
    if (n.nerve <= 0) { n.nerve = 0; this.lose(n); }
  }

  // A cage: a hero at its lock holds INTERACT (once nobody is left fighting) until it opens.
  pickLock(n, heroes) {
    const L = n.lock ?? n.home;
    const p = heroes.find((q) => q.grounded && Math.abs(q.x - L.x) <= NPC.reach && Math.abs(q.z - L.z) <= NPC.depth + 10
      && Math.abs(q.floor - (L.h ?? n.h)) <= NPC.height);
    if (!p) return;
    const calm = this.stage.livingFoes().length === 0;
    this.prompts.push({ npc: n, kind: calm ? 'open' : 'busy', hero: p, at: L, progress: n.pick / (n.hold ?? NPC.pick) });
    if (!calm || !p.controller.isDown(INTERACT)) return;
    n.pick++;
    if (n.pick === 1) this.world.events.emit('lockPick', { npc: n, by: p });
    if (n.pick >= (n.hold ?? NPC.pick)) this.free(n);
  }

  // An escort: he keeps close behind the nearest hero, cowering (and losing his nerve)
  // while enemies are near him; he's safe at `to.x`.
  updateEscort(n, heroes) {
    const st = this.stage;
    const T = st.terrain;
    const near = st.livingFoes().filter((f) => Math.abs(f.x - n.x) <= NPC.threat && Math.abs(f.z - n.z) <= NPC.threatDepth).length;
    n.cower = near > 0;
    if (n.cower) {
      n.nerve -= NPC.fear * near;
      if (n.nerve <= 0) { n.nerve = 0; this.lose(n); }
      return;
    }
    if (n.to && n.x >= n.to.x) { this.free(n); return; }
    const lead = heroes.reduce((a, p) => (!a || Math.abs(p.x - n.x) < Math.abs(a.x - n.x) ? p : a), null);
    if (!lead) return;
    const tx = lead.x - Math.sign(lead.x - n.x || 1) * NPC.keep;
    const dx = tx - n.x; const dz = lead.z - n.z;
    if (Math.abs(lead.x - n.x) < NPC.follow && Math.abs(dz) < NPC.depth) { n.moving = false; return; }
    const d = Math.hypot(dx, dz) || 1;
    // (lame, and wading through the ford's shallows: slower still. Terrain.wadeAt)
    n.wading = !!T?.wades?.length && n.h <= 1 && T.wadeAt(n.x, n.z) < 1;
    const step = NPC.speed / 60 * (n.wading ? T.wadeAt(n.x, n.z) : 1);
    const nx = n.x + (dx / d) * step; const nz = n.z + (dz / d) * step;
    // (he walks; he doesn't jump: never into a pit or up a ledge. Blocked, he looks along
    // the lane for the way across — a bridge, a log — and heads for that)
    const ok = (x, z) => !T || (T.safeAt(x, z) && Math.abs(T.groundAt(x, z) - n.h) <= 30);
    let to = ok(nx, nz) ? [nx, nz] : null;
    if (!to) {
      const sx = n.x + Math.sign(dx || 1) * 24;
      for (let k = 0; k <= 240 && !to; k += 8) {
        for (const z of [n.z - k, n.z + k]) {
          if (z < 290 || z > 515 || !ok(sx, z)) continue;
          to = k === 0 ? [n.x + Math.sign(dx) * step, n.z] : [n.x, n.z + Math.sign(z - n.z) * step];
          break;
        }
      }
    }
    if (!to || !ok(to[0], to[1])) { n.moving = false; return; }
    n.x = to[0]; n.z = to[1]; n.h = Math.max(0, T ? T.groundAt(n.x, n.z) : 0); n.dir = Math.sign(dx) || n.dir; n.moving = true;
  }

  // The guide: a little ahead of the leading hero on the road, held at a fight line until
  // that fight is won, back behind the heroes while one is on. He climbs (any ledge); he
  // won't step into a drop or onto rotten planks: blocked there (or left far behind), he
  // fades out, goes round by his own way and fades in again where he means to be.
  // He moves like a man, not a marker: he walks a lane of his own a little up the road from
  // the heroes (out of their way, never on top of them), sets off only once his spot is
  // well off (a hero's shuffle doesn't move him), eases in and out of his walk, and turns
  // to face you only once he has stopped. A fight starts for him when a foe comes near and
  // ends only when none is near any more, so he doesn't wheel back and forth at its edge.
  updateGuide(n, heroes) {
    const st = this.stage;
    const T = st.terrain;
    const G = GUIDE;
    if (n.fade > 0) n.fade--;
    n.vx ??= 0; n.vz ??= 0; n.stride ??= 0; n.still ??= 0;
    const lead = heroes.reduce((a, p) => (!a || p.x > a.x ? p : a), null);
    if (!lead || this.holding) { this.guideStep(n, 0, 0); return; }
    // (a drop gate that isn't hung up: he waits for it, not counting that as stuck)
    const ok = (x, z) => {
      if (gateBars(st, n.x, n.z, x, z)) { n.gateWait = true; return false; }
      return !T || T.safeAt(x, z);
    };
    n.gateWait = false;
    // going round by his own way: fading out where he stands, then in where he means to be
    if (n.going > 0) {
      if (n.going > 1) this.guideStep(n, 0, 0, ok);
      if (--n.going === 0) {
        n.x = n.goTo.x; n.z = n.lane = n.goTo.z; n.h = T ? Math.max(0, T.groundAt(n.x, n.z)) : 0;
        n.fade = G.fade; n.vx = n.vz = 0;
        this.world.events.emit('npcRound', { npc: n });
      }
      return;
    }
    const sec = st.section;
    const near = (r) => st.livingFoes().some((f) => Math.min(Math.abs(f.x - lead.x), Math.abs(f.x - n.x)) < r);
    n.braced = n.braced ? near(G.calm) : near(G.fight);
    let tx = n.braced ? lead.x - G.back : lead.x + G.ahead;
    // (not past the place a fight starts until it's won)
    if (!n.braced && sec?.fightAt != null && (st.cleared ?? -1) < st.index) tx = Math.min(tx, sec.fightAt - G.wait);
    // his lane: up the road from the lead (in front of him where there's no room), on firm
    // ground; changed only once the lead has strayed well off it
    const clampZ = (z) => Math.max(300, Math.min(500, z));
    n.side ??= -1;
    if (lead.z + n.side * G.lane < 300 || lead.z + n.side * G.lane > 500) n.side = -n.side;
    let want = clampZ(lead.z + n.side * G.lane);
    if (!ok(tx, want)) want = ok(tx, clampZ(lead.z - n.side * G.lane)) ? clampZ(lead.z - n.side * G.lane) : clampZ(lead.z - 20);
    if (n.lane == null || Math.abs(want - n.lane) > G.laneSlack || !ok(n.x, n.lane)) n.lane = want;
    if (n.parked != null && Math.abs(tx - n.parked) >= G.go) n.parked = null;
    const dx = n.parked != null ? 0 : tx - n.x;
    if (!n.walking && Math.abs(dx) > G.go) n.walking = true;
    else if (n.walking && Math.abs(dx) <= G.settle) n.walking = false;
    const pace = Math.max(G.speed, (lead.stats?.walkSpeed ?? G.speed) * 1.18);
    const top = pace * (Math.abs(dx) > G.go * 4 ? G.catchUp : 1);
    const wx = n.walking ? Math.sign(dx) * Math.min(top, 40 + Math.abs(dx) * 2.4) : 0;
    const dz = n.lane - n.z;
    const wz = Math.abs(dz) > 4 ? Math.sign(dz) * Math.min(G.speed * 0.6, Math.abs(dz) * 2) : 0;
    if (this.guideStep(n, wx, wz, ok) || n.gateWait) n.stuck = 0; else n.stuck++;
    // (blocked: he fades out first; left far behind, at the screen's edge, he just goes)
    // (and where the nearest firm ground to his spot is where he already stands, he stays:
    // until the heroes move on he waits there, he doesn't flicker out and back)
    if (n.stuck >= G.stuck || Math.abs(n.x - lead.x) > G.far) {
      const spot = this.firmNear(tx, n.lane);
      n.stuck = 0;
      if (!spot || Math.hypot(spot.x - n.x, spot.z - n.z) < G.go) { n.parked = tx; n.walking = false; n.vx = n.vz = 0; }
      else { n.going = Math.abs(n.x - lead.x) > G.far ? 1 : G.fade; n.goTo = spot; }
    }
    n.h = T ? Math.max(0, T.groundAt(n.x, n.z)) : 0;
    // he faces the way he walks; stopped a moment ahead of the heroes he looks on up the
    // road (and points the way: view/NpcView.js), in a fight or left behind he faces them
    if (Math.abs(n.vx) > 30) n.dir = Math.sign(n.vx);
    else if (n.still > 20) n.dir = n.braced || lead.x > n.x + 40 ? Math.sign(lead.x - n.x) || n.dir : 1;
    n.pointing = n.still > 20 && !n.braced && n.dir === 1 && lead.x < n.x;
  }

  // one frame of the guide's walk: his pace eased toward (wx, wz) px/s, a step taken where
  // the ground is firm; false if he was blocked
  guideStep(n, wx, wz, ok = () => true) {
    const A = GUIDE.accel;
    const ease = (v, w) => (Math.abs(w - v) <= A ? w : v + Math.sign(w - v) * A);
    n.vx = ease(n.vx ?? 0, wx); n.vz = ease(n.vz ?? 0, wz);
    let moved = true;
    const nx = n.x + n.vx / 60; const nz = n.z + n.vz / 60;
    if (ok(nx, nz)) { n.x = nx; n.z = nz; }
    else if (ok(nx, n.z)) { n.x = nx; n.vz = 0; }
    else if (ok(n.x, nz)) { n.z = nz; n.vx = 0; moved = !wx; }
    else { n.vx = n.vz = 0; moved = false; }
    const sp = Math.hypot(n.vx, n.vz);
    n.stride = (n.stride ?? 0) + sp / 60; // (how far he has walked: his steps keep pace with it)
    n.moving = sp > (n.moving ? 15 : 45); // (a walk, not a drift into place)
    n.still = n.moving ? 0 : (n.still ?? 0) + 1;
    return moved;
  }

  // the nearest firm spot (no drop, no rotten plank) to x, z along the lane
  firmNear(x, z) {
    const T = this.stage.terrain;
    if (!T) return { x, z };
    for (let d = 0; d <= 400; d += 10) {
      for (const sx of d ? [x - d, x + d] : [x]) {
        for (const sz of [z, 440, 360, 480]) if (T.safeAt(sx, sz) && T.safeAt(sx + 20, sz) && T.safeAt(sx - 20, sz)) return { x: sx, z: sz };
      }
    }
    return null;
  }

  // the guide, put back at the start of section k (he walks on with you from there)
  placeGuide(n, k) {
    const T = this.stage.terrain;
    const sp = this.stage.sections[k].spawn ?? { x: this.stage.sections[k].x0 + 60, z: 440 };
    const spot = this.firmNear(sp.x + GUIDE.ahead, sp.z - 20) ?? { x: sp.x, z: sp.z };
    n.state = 'guide'; n.x = spot.x; n.z = spot.z; n.h = T ? Math.max(0, T.groundAt(n.x, n.z)) : 0;
    n.t = 0; n.stuck = 0; n.moving = false; n.fade = GUIDE.fade;
    n.vx = n.vz = 0; n.walking = false; n.going = 0; n.lane = null; n.parked = null; n.braced = false;
  }

  lose(n) {
    n.state = 'lost';
    n.t = 0;
    this.lost.add(n.id);
    this.world.events.emit('npcLost', { npc: n });
    this.trigger(`lost:${n.id}`);
  }

  // ------------------------------------------------------------ checkpoints

  // Starting a level at a later section (a saved checkpoint): what came before has happened.
  // Beats from earlier sections are spent; villagers there are safe if the save says they
  // were saved, otherwise gone.
  skipTo(k) {
    if (k <= 0) return;
    const S = this.stage.sections;
    const x0 = S[k].x0;
    const early = new Set(S.slice(0, k).map((s) => s.id));
    const earlyNpc = new Set(this.npcs.filter((n) => { const i = this.sectionOf(n); return i >= 0 && i < k; }).map((n) => n.id));
    for (const b of this.beats) {
      const [kind, id] = (b.on ?? '').split(':');
      const spent = b.on === 'start' || (b.at != null && b.at < x0)
        || (['clear', 'enter', 'boss', 'rage', 'phase'].includes(kind) && early.has(id))
        || (['rescued', 'lost', 'follow'].includes(kind) && earlyNpc.has(id))
        || this.npcs.some((n) => n.talk === b.id && earlyNpc.has(n.id));
      if (spent) { b.fired = true; this.done.add(b.id); }
    }
    this.started = true;
    for (const n of this.npcs) {
      if (n.guide) {
        // the guide: walking on with you, or (starting past the place he fell) gone, his
        // last words spent
        const fell = S.findIndex((s) => s.id === n.guide.section);
        if (fell >= 0 && k > fell) {
          n.state = 'gone';
          for (const b of this.beats) if (b.id === n.guide.words || b.id === n.guide.cry) { b.fired = true; this.done.add(b.id); }
        } else this.placeGuide(n, k);
        continue;
      }
      if (!earlyNpc.has(n.id)) continue;
      if(n.stableMaster){n.state='gone';continue;}
      n.talked = true;
      if (this.rescued.has(n.id)) n.state = 'safe'; // (and on to his gather point, if he has one)
      else if (n.rescue) n.state = 'gone';
    }
  }

  // Rising at a checkpoint: the section's fight starts again, and with it a captive's rope
  // or an escort (put back as they were when you came in).
  resetSection(k) {
    for (const n of this.npcs) {
      if (n.guide) {
        // (struck down in a fight you then lost: he's up again, the fight to do again)
        if (n.state === 'guide' || n.state === 'dying') {
          this.placeGuide(n, k);
          for (const b of this.beats) if (b.id === n.guide.cry || b.id === n.guide.words) { b.fired = false; b.fire = false; this.done.delete(b.id); }
        }
        continue;
      }
      if (this.sectionOf(n) !== k || this.rescued.has(n.id)) continue;
      if (!['execution', 'escort', 'convoy', 'treed'].includes(n.rescue) && !n.burns) continue; // (burns: a Keep cell the fire can take)
      this.lost.delete(n.id);
      n.state = n.rescue === 'execution' || n.rescue === 'treed' ? 'threatened' : 'trapped';
      n.x = n.home.x; n.z = n.home.z; n.clock = 0; n.nerve = n.hp ?? NPC.nerve; n.cower = false; n.t = 0;
      for (const b of this.beats) if (b.on === `lost:${n.id}` || b.on === `follow:${n.id}`) { b.fired = false; b.fire = false; this.done.delete(b.id); }
    }
  }

  free(n) {
    n.state = 'free';
    n.t = 0;
    if (n.stay) n.x = n.home.x + n.stay; // (he steps out of his cage and stands beside it)
    this.rescued.add(n.id);
    this.world.events.emit('npcRescued', { npc: n });
    this.trigger(`rescued:${n.id}`);
  }
}
