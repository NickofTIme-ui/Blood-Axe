// device.js — Which device is in the player's hands: the last one pressed. Button prompts
// name that device's button only ("Y" on a pad, "R" on the keyboard), never both.

import { realPads } from './InputManager.js';

let pad = null; // (null: nothing pressed yet; a connected pad counts as the one in use)

export function noteDevice(isPad) { pad = !!isPad; }
export function usingPad() { return pad ?? realPads().length > 0; }
export const says = (key, button) => (usingPad() ? button : key);
