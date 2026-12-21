// Nick 2026-12-21: no CRITICAL! / SKULL CRUSHED! style words on screen (combat/killWords.js).
import { isKillWord } from '../src/combat/killWords.js';
import { FATALITY_LABELS } from '../src/combat/Fatality.js';

let fail = 0;
const check = (ok, msg) => { if (!ok) { fail++; console.error('FAIL ', msg); } };
const gone = ['CRITICAL!', 'CRITICAL COUNTER!', 'SUPER CRITICAL!', 'RIPOSTE!', 'COUNTER!', 'PARRY!',
  'GUARD BREAK', ...Object.values(FATALITY_LABELS), 'THROAT CUT!', 'SKEWERED!', 'CUT IN HALF!',
  'SUNDERED!', 'SPIKED! TEAMWORK', 'EXECUTION x3', 'CHAIN BLAST  x3', '4 BLOWN APART', 'STRIKE! x2',
  'RAN THROUGH 3!', 'BOOTED!', 'CRUSHED!', 'ARM OFF!', 'DISARMED!', 'EXECUTED'];
for (const w of gone) check(isKillWord(w), `"${w}" should be hidden`);
const kept = ['GO  →', 'RUN!', 'VICTORY', 'WAVE 2', 'HE CALLS HIS DOGS!', 'GRAVEOATH', 'BLACK LOTUS',
  'MIRA  ·  SAVED', 'GET BEHIND HIM AND TAP ATTACK', 'A HIDDEN SHRINE!', 'HIS LAST SWING  ·  PARRY IT!'];
for (const w of kept) check(!isKillWord(w), `"${w}" should still show`);
if (fail) process.exit(1);
console.log('kill words checks passed');
