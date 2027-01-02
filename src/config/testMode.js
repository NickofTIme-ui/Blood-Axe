// testMode.js — TEST MODE, for playtesting: the heroes can't die and never run out of
// mana or stamina, and a few keys jump between levels and checkpoints.
//
// Hidden from players (Nick 2026-12-23, "ready for real customers not devs"): test mode,
// the F8 test scenes, the F2 overlay and the Director's Cut builds only exist once the
// DEVELOPER CODE has been put in on the title screen's main menu with a gamepad:
// hold LB or RB and press A B A X A B B (again to hide them). Remembered on this computer (DEV.on). ?test=1 on the
// game's address unlocks them too.
// Then turn test mode on in SETTINGS (TEST MODE: ON / OFF; remembered too) or with
// SHIFT+F9 in a fight (again to turn it off). Off in normal play, and never online (one machine alone can't bend the rules
// without splitting the two games apart). A "TEST MODE" tag sits in the corner while on.
//
// In a fight, with test mode on:
//   END        next checkpoint (the level's next section; from the last, the next level)
//   PAGE UP    previous level      PAGE DOWN  next level
// (the campaign's levels in order: levelOrder())
// (these keys are bound in scenes/ArenaScene.js: setupTestKeys)

import { STAGES } from '../data/stages.js';

// FOR NOW (Nick 2027-01-02, "just put test mode in the settings and if i press f8"): TEST MODE
// is on the SETTINGS board and F8 opens the scene selector for everyone, no code needed. false
// hides both behind the developer code again (do that before real players get the build).
export const TEST_OPEN = true;

const fromUrl = () => {
  try { return /^(1|true|on|)$/i.test(new URLSearchParams(location.search).get('test') ?? 'x'); } catch { return false; }
};

const KEY = 'bloodAxe.testMode';
const stored = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

// The developer modes (test mode, test scenes, debug overlay, Director's Cut): off for
// players until the code is put in (core/CheatCode.js, scenes/TitleScene.js).
export const DEV_CODE = ['A', 'B', 'A', 'X', 'A', 'B', 'B'];
const DEV_KEY = 'oathkeepers.devModes';
const devStored = () => { try { return localStorage.getItem(DEV_KEY) === '1'; } catch { return false; } };
export const DEV = { on: typeof location !== 'undefined' && (fromUrl() || devStored()) };

export const TEST = { on: (DEV.on || TEST_OPEN) && (fromUrl() || stored()) };

// Show or hide the developer modes (hiding them turns test mode off too).
export function setDevModes(on) {
  DEV.on = !!on;
  try { localStorage.setItem(DEV_KEY, DEV.on ? '1' : '0'); } catch { /* (private window: this session only) */ }
  if (!DEV.on && TEST.on) toggleTestMode();
  return DEV.on;
}

export function toggleTestMode() {
  if (!DEV.on && !TEST_OPEN && !TEST.on) return false; // (players can't reach it)
  TEST.on = !TEST.on;
  try { localStorage.setItem(KEY, TEST.on ? '1' : '0'); } catch { /* (private window: this session only) */ }
  showTestTag();
  return TEST.on;
}

// The campaign's built levels in play order: from its first level, each naming the next.
export function campaignLevels(stages = STAGES) {
  const order = [];
  for (let id = 'village'; stages[id] && !order.includes(id); id = stages[id].next?.id) order.push(id);
  return order;
}

// The order PAGE UP / PAGE DOWN walk: the campaign's levels only (the Director's Cut's old
// stages, THE OATH ROAD and THE GALLOWS ASCENT, are played from the title's menu instead).
export function levelOrder(stages = STAGES) {
  return campaignLevels(stages);
}

// The level `step` places along levelOrder() from `id` (wraps round).
export function levelAfter(id, step = 1, stages = STAGES) {
  const order = levelOrder(stages);
  const i = Math.max(0, order.indexOf(id));
  return order[(i + step + order.length) % order.length];
}

// Each tick, with test mode on: the heroes topped up (the damage clamps in
// CombatSystem / Stage keep them from ever reaching 0 in between: f.immortal).
// (always: the heroes can't die there either, e.g. THE PRACTICE YARD)
export function applyTestMode(players, always = false) {
  const on = TEST.on || always;
  for (const p of players) {
    p.immortal = on;
    if (!on || !p.alive) continue;
    p.health = p.stats.maxHealth;
    p.mana = p.stats.maxMana;
    p.stamina = p.stats.maxStamina;
  }
}

// The corner tag (a page element, so it sits over every scene at any zoom).
export function showTestTag() {
  if (typeof document === 'undefined') return;
  let el = document.getElementById('test-tag');
  if (!el) {
    el = document.createElement('div');
    el.id = 'test-tag';
    el.style.cssText = 'position:fixed;top:8px;right:10px;padding:4px 10px;background:rgba(20,6,6,.85);color:#ffd27a;font:12px Georgia,serif;border:1px solid #a06a20;border-radius:4px;z-index:10;pointer-events:none;white-space:pre;text-align:right';
    el.textContent = 'TEST MODE · no death, full mana\nEND next checkpoint · PG UP / PG DN level';
    document.body.appendChild(el);
  }
  el.style.display = TEST.on ? 'block' : 'none';
}
