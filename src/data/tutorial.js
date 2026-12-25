// tutorial.js — THE TRAINING YARD's lessons, one list per hero (title menu: TRAINING).
//
// Nick, 2026-11-04: "a tutorial in its own space that shows the player quickly, not too
// wordy, and lets them try all the mechanics, for each player".
// Nick, 2026-12-25: "comprehensive yet not overbearing ... well produced, slick ... quick,
// and not too wordy ... at the start menu. Can even include advanced moves that aren't
// unlocked yet like Rurik's fireball". So every hero's list now runs in three CHAPTERS:
//   THE BASICS   moving, the combo, heavy, kick, the dodge, block, grab
//   SPECIALS     the rest of the hero's own kit: juggles, held moves, sprint moves, air moves
//   ADVANCED     the moves the campaign holds back (Rurik's Firebolt comes with Graveoath in
//                level 1) and the skill tree's moves, lent for the lesson: `skills` lists
//                the nodes (data/skills.js) the hero has for it, `unlock` says where they're
//                earned. Outside an ADVANCED lesson the hero has his bare base kit.
// The logic is stage/Tutorial.js, the card view/TutorialCard.js, the yard data/stagePractice.js.
//
// A hero not listed here gets BASICS. When a hero's kit changes (the Mage and the Assassin
// are being reworked), change their list here and nothing else.
//
// A lesson:
//   id, name       the move, as the card shows it (keep it to two or three words)
//   keys           the buttons, in order: an action from config/controls.js ('attack',
//                  'heavy', 'kick', 'dodge', 'block', 'magic', 'jump', 'sprint', 'grab',
//                  'down'), 'stick' (move), 'hold:<action>', or '+' / '>' between them
//                  ('+' = together, '>' = then)
//   hint           at most one short line, only when the buttons don't say it all
//   done           what counts as having done it (any one of these):
//                    walk: px        moved this far in all
//                    sprinting: true running at a sprint
//                    moves: [...]    the hero went into one of these states / started one
//                                    of these moves (fighterStates.js, the attackStart events)
//                    events: [...]   a world event with the hero as its fighter (or defender)
//                    check: (hero) => true   anything else (double jumps, a second blink)
//   times          how many times (default 1)
//   spar           a sparring partner who fights back comes in for this lesson
//   chapter        BASICS / SPECIALS / ADVANCED (set by ch() below)
//   skills         ADVANCED: the skill-tree nodes lent for this lesson (their reqs come too)
//   unlock         ADVANCED: where it's earned in the game, one short line

const MOVE = { id: 'move', name: 'MOVE', keys: ['stick'], done: { walk: 260 } };
const BLOCK = {
  id: 'block', name: 'BLOCK', keys: ['hold:block'], hint: 'Tap just before a hit to PARRY',
  done: { events: ['block', 'parry'] }, spar: true,
};
const GRAB = { id: 'grab', name: 'GRAB & THROW', keys: ['grab', '>', 'grab'], hint: 'Aim the throw with the stick', done: { events: ['grabThrow'] } };
const SPRINT = { id: 'sprint', name: 'SPRINT', keys: ['sprint', '+', 'stick'], done: { sprinting: true } };
// (in the air, with an air jump spent)
const airJumped = (p) => !p.grounded && (p.stats.airJumps ?? 0) > 0 && p.airJumpsLeft < p.stats.airJumps;
const allAirJumps = (p) => !p.grounded && (p.stats.airJumps ?? 0) > 0 && p.airJumpsLeft === 0;

// the chapters, in order, as the banner between them names them
export const CHAPTERS = {
  BASICS: { name: 'THE BASICS', sub: 'Move, fight, survive' },
  SPECIALS: { name: 'SPECIALS', sub: 'The rest of the kit' },
  ADVANCED: { name: 'ADVANCED', sub: 'Moves you earn later · lent to you here' },
};
const ch = (chapter, list) => list.map((l) => ({ ...l, chapter }));

const BASIC_LIST = [
  MOVE,
  { id: 'combo', name: 'COMBO', keys: ['attack', 'attack', 'attack'], done: { moves: ['light3'] } },
  { id: 'heavy', name: 'HEAVY', keys: ['heavy'], done: { moves: ['heavy'] } },
  { id: 'kick', name: 'KICK', keys: ['kick'], done: { moves: ['kick'] } },
  { id: 'dodge', name: 'DODGE', keys: ['dodge'], done: { moves: ['dodge'] } },
  BLOCK,
  GRAB,
  { id: 'jumpAttack', name: 'JUMP ATTACK', keys: ['jump', '>', 'attack'], done: { moves: ['airAttack'] } },
  { id: 'magic', name: 'MAGIC', keys: ['magic'], done: { moves: ['cast'] } },
];
export const BASICS = ch('BASICS', BASIC_LIST);

export const LESSONS = {
  // RURIK (characters.js warrior), with Graveoath
  warrior: [
    ...ch('BASICS', [
      MOVE,
      { id: 'combo', name: 'SWORD COMBO', keys: ['attack', 'attack', 'attack'], done: { moves: ['light3'] } },
      { id: 'heavy', name: 'CLEAVE', keys: ['heavy'], done: { moves: ['heavy'] } },
      { id: 'kick', name: 'SPARTA KICK', keys: ['kick'], hint: 'Breaks a guard', done: { moves: ['kick'] } },
      { id: 'dodge', name: 'ROLL', keys: ['dodge'], done: { moves: ['dodge'] } },
      BLOCK,
      GRAB,
    ]),
    ...ch('SPECIALS', [
      // THE JUGGLE: the rising cleave throws him up, the second heavy splits him in the air (combat/Juggle.js)
      { id: 'launcher', name: 'RISING CLEAVE', keys: ['attack', 'attack', 'heavy'], hint: 'Throws him into the air', done: { moves: ['launcher'] } },
      { id: 'sunder', name: 'JUGGLE: SUNDER', keys: ['attack', 'attack', 'heavy', 'heavy'], hint: 'Heavy again while he is up', done: { moves: ['sunder'] } },
      { id: 'thrust', name: 'POWER THRUST', keys: ['hold:attack'], done: { moves: ['thrust'] } },
      { id: 'shoulder', name: 'SHOULDER SMASH', keys: ['sprint', '>', 'attack'], hint: 'Sprint at them first', done: { moves: ['shoulder'] } },
      { id: 'jumpAttack', name: 'AIR SLASH', keys: ['jump', '>', 'attack'], done: { moves: ['airAttack'] } },
    ]),
    ...ch('ADVANCED', [
      { id: 'magic', name: 'FIREBOLT', keys: ['magic'], unlock: 'Comes with Graveoath · level 1', done: { moves: ['cast'] } },
      { id: 'hearthfire', name: 'HEARTHFIRE BOLT', keys: ['magic'], hint: 'Burns through into the next man', skills: ['oathkeeperWakes'], unlock: "Skill tree · The King's Wrath", done: { moves: ['cast'] } },
      { id: 'kingsfire', name: 'KINGSFIRE', keys: ['hold:magic'], hint: 'A road of fire', skills: ['kingsfire'], unlock: "Skill tree · The King's Wrath", done: { moves: ['kingsfire'] } },
      { id: 'wrath', name: "KING'S WRATH", keys: ['hold:magic'], hint: 'Fire runs both ways', skills: ['kingsWrath'], unlock: "Skill tree · The King's Wrath", done: { moves: ['kingsfire'] } },
      { id: 'spin', name: 'WHIRLWIND CLEAVE', keys: ['padDown'], hint: 'Cuts in front, then behind', skills: ['executionersArc'], unlock: 'Skill tree · The Butcher', done: { moves: ['spin'] } },
      { id: 'airJump', name: 'DOUBLE JUMP', keys: ['jump', '>', 'jump'], skills: ['windStep'], unlock: 'Skill tree · The Skybreaker', done: { check: airJumped } },
      { id: 'plunge', name: 'LEAP SMASH', keys: ['jump', '>', 'heavy'], hint: 'Hold jump for height', skills: ['leapSmash'], unlock: 'Skill tree · The Skybreaker', done: { moves: ['plunge'] } },
    ]),
  ],

  // ORYN (characters.js mage)
  mage: [
    ...ch('BASICS', [
      MOVE,
      { id: 'combo', name: 'HAMMER COMBO', keys: ['attack', 'attack', 'attack'], done: { moves: ['light3'] } },
      { id: 'bolt', name: 'CHAIN LIGHTNING', keys: ['heavy'], hint: 'Hit him with the hammer first', done: { moves: ['bolt'] } },
      { id: 'force', name: 'FORCE BLAST', keys: ['kick'], hint: 'Hold it for a stronger push', done: { moves: ['force'] } },
      { id: 'blink', name: 'BLINK', keys: ['dodge'], done: { moves: ['blink'] } },
      BLOCK,
      GRAB,
    ]),
    ...ch('SPECIALS', [
      { id: 'thunder', name: 'THUNDER HAMMER', keys: ['heavy', 'heavy', 'attack'], done: { moves: ['thunder'] } },
      { id: 'twirl', name: 'HAMMER TWIRL', keys: ['hold:attack'], hint: 'Arrows glance off it', done: { moves: ['twirl'] } },
      SPRINT,
      { id: 'shoulder', name: 'POLE-VAULT KICK', keys: ['sprint', '>', 'attack'], hint: 'Sprint at them first', done: { moves: ['shoulder'] } },
      { id: 'jumpAttack', name: 'AIR STRIKE', keys: ['jump', '>', 'attack'], done: { moves: ['airAttack'] } },
      { id: 'ward', name: 'STONE WALL', keys: ['magic'], hint: 'Throw or blast men into its spikes', done: { moves: ['ward'] } },
    ]),
    ...ch('ADVANCED', [
      { id: 'spikes', name: 'STONE SPIKES', keys: ['padDown'], hint: 'Throws every man in the line up', skills: ['stoneSpikes'], unlock: 'Skill tree · The Cataclysm', done: { moves: ['spikes'] } },
      { id: 'tempest', name: 'THE TEMPEST', keys: ['padDown'], hint: 'Lightning on everyone in reach', skills: ['tempest'], unlock: 'Skill tree · The Cataclysm', done: { moves: ['tempest'] } },
      { id: 'thunderhead', name: 'THUNDERHEAD', keys: ['hold:heavy'], hint: 'Hold it till it is full', skills: ['thunderhead'], unlock: 'Skill tree · The Stormcaller', done: { events: ['thunderStrike'] } },
      { id: 'phase', name: 'PHASE WALK', keys: ['dodge', '>', 'dodge'], hint: 'Blink again as you re-form', skills: ['phaseWalk'], unlock: 'Skill tree · The Waywalker', done: { check: (p) => p.state === 'blink' && (p.blinkChain ?? 0) >= 1 } },
      { id: 'livingRock', name: 'LIVING ROCK', keys: ['magic'], hint: 'Your wall marches on them', skills: ['livingRock'], unlock: 'Skill tree · The Earthshaper', done: { moves: ['ward'] } },
    ]),
  ],

  // VEXA (characters.js rogue)
  rogue: [
    ...ch('BASICS', [
      MOVE,
      { id: 'combo', name: 'DAGGER COMBO', keys: ['attack', 'attack', 'attack', 'attack'], hint: 'The 4th hit throws him up', done: { moves: ['light4'] } },
      { id: 'viper', name: 'VIPER STRIKE', keys: ['heavy'], hint: 'Up close', done: { moves: ['viper'] } },
      { id: 'kick', name: 'CRESCENT KICK', keys: ['kick'], hint: 'Up close', done: { moves: ['kick'] } },
      { id: 'dodge', name: 'ROLL', keys: ['dodge'], done: { moves: ['dodge'] } },
      BLOCK,
      GRAB,
    ]),
    ...ch('SPECIALS', [
      { id: 'cuts', name: 'THOUSAND CUTS', keys: ['attack', 'attack', 'attack', 'attack', '>', 'heavy'], done: { moves: ['cuts'] } },
      { id: 'tether', name: 'BLOODTETHER', keys: ['heavy'], hint: 'From afar, then heavy or jump', done: { moves: ['tether'] } },
      { id: 'knife', name: 'SHURIKEN', keys: ['kick'], hint: 'From further away', done: { moves: ['knife'] } },
      { id: 'sweep', name: 'LEG SWEEP', keys: ['down', '+', 'kick'], done: { moves: ['sweep'] } },
      { id: 'rush', name: 'SHADOW RUSH', keys: ['sprint', '>', 'attack'], hint: 'Sprint at them first', done: { moves: ['rush'] } },
      { id: 'backstab', name: 'BACKSTAB', keys: ['hold:attack'], done: { moves: ['backstab'] } },
      { id: 'fade', name: 'FADE', keys: ['attack', '>', 'jump', '+', 'stick'], hint: 'Jump away out of a swing', done: { moves: ['fade'] } },
      { id: 'airJump', name: 'DOUBLE JUMP', keys: ['jump', '>', 'jump'], done: { check: airJumped } },
      { id: 'fan', name: 'SHURIKEN FAN', keys: ['jump', '>', 'kick'], done: { moves: ['fan'] } },
      { id: 'dive', name: 'FALLING VIPER', keys: ['jump', '>', 'heavy'], done: { moves: ['dive'] } },
      { id: 'mine', name: 'WIDOW MINE', keys: ['magic'], done: { moves: ['mine'] } },
    ]),
    ...ch('ADVANCED', [
      { id: 'smoke', name: 'SMOKE BOMB', keys: ['padDown'], hint: 'Blinds them, next cut exposes', skills: ['smokeBomb'], unlock: 'Skill tree · The Nightblade', done: { moves: ['smoke'] } },
      { id: 'nightfall', name: 'NIGHT FALLS', keys: ['padDown'], hint: 'Six men, six killing cuts', skills: ['nightFalls'], unlock: 'Skill tree · The Nightblade', done: { moves: ['nightfall'] } },
      { id: 'skullStep', name: 'TRIPLE JUMP', keys: ['jump', '>', 'jump', '>', 'jump'], hint: "Over a man's head: spring off it", skills: ['skullStep'], unlock: 'Skill tree · The Skydancer', done: { check: allAirJumps } },
    ]),
  ],
};

export function lessonsFor(heroId) {
  return LESSONS[heroId] ?? BASICS;
}
