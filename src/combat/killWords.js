// killWords.js — Combat flavour words the game no longer shouts.
// Nick (2026-12-21): "i dont like the game displays the words like critical and skull
// crushed ect, pointless." Hit and kill words (CRITICAL!, SKULL CRUSHED!, DECAPITATED!,
// RIPOSTE!, PARRY!, THROAT CUT!, ...) are dropped in ArenaScene.callout, so every caller
// (scenes, views, effects, ChatGPT's level code) is covered in one place. The shake,
// slow-mo, sound and gore that went with them all stay. Words that tell the player
// something (GO, RUN!, boss names, SAVED, skill names, hints) still show.
// Don't bring these back.
const KILL_WORDS = [
  /^SUPER CRITICAL!?$/, /^CRITICAL( COUNTER)?!?$/, /^RIPOSTE!?$/, /^COUNTER!?$/,
  /^PARRY!?$/, /^GUARD BREAK!?$/,
  /^DISMEMBERED!?$/, /^DECAPITATED!?$/, /^SKULL CRUSHED!?$/, /^CLEAVED IN TWO!?$/,
  /^SPLIT IN HALF!?$/, /^OBLITERATED!?$/, /^CUT IN HALF!?$/, /^THROAT CUT!?$/,
  /^SKEWERED!?$/, /^SUNDERED!?$/, /^SPIKED!?( TEAMWORK)?$/, /^ARM OFF!?$/, /^DISARMED!?$/,
  /^EXECUTED!?$/, /^EXECUTION x\d+$/, /^CHAIN BLAST\s+x\d+$/, /^\d+ BLOWN APART$/,
  /^STRIKE!?( x\d+)?$/, /^SHOULDER SMASH!?$/, /^RAN THROUGH \d+!?$/,
  /^OFF THE BLADE!?$/, /^BOOTED!?$/, /^BEATEN$/,
  /^BURNED!?$/, /^CRUSHED!?$/, /^PIERCED!?$/, /^SLASHED!?$/, /^FELL!?$/,
  /^THREE ON ONE BOLT!?$/, /^SHIELD DOWN!?$/, /^PLATE CRACKED$/, /^ARMOUR OFF!?$/,
];

export function isKillWord(text) {
  const t = String(text ?? '').trim();
  return KILL_WORDS.some((re) => re.test(t));
}
