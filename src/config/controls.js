// controls.js — Rebindable controls. Change the lists below to rebind.
//
// KEYBOARD: use Phaser key names, e.g. 'A', 'SPACE', 'SHIFT', 'LEFT', 'ENTER', 'F2',
//           'ONE' (the 1 key), 'NUMPAD_ZERO'. You can list several keys per action.
// GAMEPAD:  button numbers in the "standard" layout (Xbox names shown):
//           0=A 1=B 2=X 3=Y 4=LB 5=RB 6=LT 7=RT 8=Back/View 9=Start/Menu
//           10=left stick click 12=D-pad Up 13=D-pad Down 14=D-pad Left 15=D-pad Right
//           The left analog stick always moves. The D-pad does NOT move a hero (it's kept
//           free for new actions: padUp/padDown/padLeft/padRight below); in the menus
//           (title, hero select, skill tree) it still moves the cursor.

export const CONTROLS = {
  keyboard: {
    // Movement
    left:  ['A', 'LEFT'],
    right: ['D', 'RIGHT'],
    up:    ['W', 'UP'],
    down:  ['S', 'DOWN'],

    // Combat actions
    attack: ['J'],          // light attack (press repeatedly for a 3-hit combo)
    heavy:  ['K'],          // heavy attack
    block:  ['L'],          // hold to block; tap right before a hit to PARRY
    dodge:  ['SHIFT', 'I'], // dodge roll (direction = movement keys)
    magic:  ['U'],          // cast spell
    kick:   ['O'],          // forward Sparta kick: breaks guards, sends people flying
    jump:   ['SPACE'],
    sprint: ['C'],          // sprint on / off (while moving)
    grab:   ['F'],          // grab the man in front of you, then press again to throw him (left stick / keys aim)
    item:     ['Q'],        // use the potion picked on your belt (data/shop.js; Nick 2026-12-27 picked LT / Q)
    itemNext: ['TAB'],      // pick the next potion on the belt

    // Menus / system
    confirm: ['ENTER', 'J', 'SPACE'],
    debug:   ['F2', 'BACKTICK'], // show hitboxes & state info
    gore:    ['G'],              // cycle gore level
    pause:   ['P', 'ENTER'],     // pause / resume (the game also pauses itself if you tab away)
    restart: ['R'],              // only on the death screen: rise at the checkpoint (any other time: nothing)
    menu:    ['ESC'],            // playing: pause. Paused / dead / won: back to character select
    mute:    ['M'],              // music on/off
    back:    ['ESC', 'B', 'BACKSPACE'], // leave a menu (the skill tree)
    // the D-pad's four buttons, free for whatever the game needs next (no keys yet)
    // padUp: INTERACT (E): talk to a survivor, open a cage's lock (hold) — stage/Story.js
    // padDown: Rurik's 360 WHIRLWIND CLEAVE once he has Executioner's Arc (H on the keys)
    // padLeft: a story line — tap for the next (X), hold to skip the conversation. N: next too
    // (D-pad right is GRAB only — `grab` above)
    padUp: ['E'], padDown: ['H'], padLeft: ['X'], padRight: ['N'],
  },

  gamepad: {
    left: [], right: [], up: [], down: [], // (the left stick moves: the D-pad is free)
    attack: [2],     // X
    heavy:  [3],     // Y
    jump:   [0],     // A
    dodge:  [1],     // B
    block:  [7],     // RT: hold to block, tap to parry
    kick:   [5],     // RB — Sparta kick
    magic:  [4],     // LB (LT is the belt now: Nick 2026-12-27)
    item:   [6],     // LT: use the potion picked on your belt
    itemNext: [11],  // click the right stick: pick the next potion on the belt
    sprint: [10],    // click the left stick: sprint on / off
    grab:   [15],    // D-pad right: grab, then again (or X / Y / RB) to throw where the stick points
    confirm: [0, 9],
    pause:   [9],    // Start
    restart: [3],    // Y — only acts on the death screen (it's the heavy button in a fight)
    menu:    [8],    // Back / View
    back:    [1, 8, 9], // B, Back or Start: leave a menu (the skill tree)
    padUp: [12], padDown: [13], padLeft: [14], padRight: [], // the D-pad: Up = interact, Down = the 360 swing (a skill), Left = next story line (hold: skip it all). Right is GRAB only
  },

  stickDeadzone: 0.3,
};

// TWO PLAYERS ON ONE COMPUTER. Gamepads are handed out first (one pad: player 2 gets
// it; two pads: one each). Whoever is left on the keyboard uses these: player 1 keeps
// the left side as above (minus the arrow keys), player 2 takes the arrows + number pad.
export const CONTROLS_P1_SHARED = {
  ...CONTROLS,
  keyboard: { ...CONTROLS.keyboard, left: ['A'], right: ['D'], up: ['W'], down: ['S'], confirm: ['J', 'SPACE'], pause: ['P'] },
};
export const CONTROLS_P2 = {
  keyboard: {
    left: ['LEFT'], right: ['RIGHT'], up: ['UP'], down: ['DOWN'],
    attack: ['NUMPAD_ONE'], heavy: ['NUMPAD_TWO'], block: ['NUMPAD_THREE'],
    dodge: ['NUMPAD_ZERO'], kick: ['NUMPAD_FOUR'], magic: ['NUMPAD_FIVE'], jump: ['NUMPAD_SIX'], sprint: ['NUMPAD_SEVEN'], grab: ['NUMPAD_NINE'],
    confirm: ['NUMPAD_ONE', 'ENTER'], pause: ['ENTER'], restart: [], menu: [], debug: [], gore: [], mute: [],
    padUp: ['NUMPAD_EIGHT'], padRight: ['NUMPAD_NINE'], padLeft: ['NUMPAD_ADD'],
    item: ['NUMPAD_SUBTRACT'], itemNext: ['NUMPAD_MULTIPLY'],
  },
  gamepad: CONTROLS.gamepad,
  stickDeadzone: CONTROLS.stickDeadzone,
};

// The names a player reads for a binding: what a key cap or a pad button says on screen
// ('U', 'NUM 5'; 'LB', 'RT'). Used by on-screen prompts (view/AbilityNotice.js).
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', 'MENU', 'L-STICK', 'R-STICK', 'D-PAD UP', 'D-PAD DOWN', 'D-PAD LEFT', 'D-PAD RIGHT'];
const DIGITS = { ZERO: 0, ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, EIGHT: 8, NINE: 9 };
export function keyLabel(name) {
  const num = /^NUMPAD_(\w+)$/.exec(name);
  if (num) return DIGITS[num[1]] !== undefined ? `NUM ${DIGITS[num[1]]}` : `NUM ${num[1] === 'ADD' ? '+' : num[1]}`;
  if (name in DIGITS) return String(DIGITS[name]);
  return name === 'SPACE' ? 'SPACE' : name.replace(/_/g, ' ');
}
export function padLabel(button) { return PAD_NAMES[button] ?? `BUTTON ${button}`; }

// One action's first key and first pad button for a player's bindings (null: none / not used).
export function actionButtons(action, bindings = CONTROLS, { keyboard = true, pad = true } = {}) {
  const k = keyboard ? bindings.keyboard?.[action]?.[0] : undefined;
  const b = pad ? bindings.gamepad?.[action]?.[0] : undefined;
  return { key: k ? keyLabel(k) : null, pad: b !== undefined ? padLabel(b) : null };
}
