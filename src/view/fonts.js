// fonts.js — The game's two typefaces (files in assets/fonts, named by @font-face in index.html),
// the pause menu's own, everywhere since 2027-01-02 (Nick: "find bad fonts and UI that needs
// updating like the pause menu ... fix all of it"). The hand-cut MedievalSharp and the thin
// Cormorant Garamond are gone: don't bring them back.
//
//   display / carved  Cinzel — roman capitals as cut in stone: titles, names, buttons
//   ui / body         Source Sans 3 — everything that is read: labels, hints, descriptions, speech
// Both hold every weight in one file. Cinzel has no arrows or ticks, so those come from
// Source Sans 3 rather than whatever the computer has.

const CARVED = "'Cinzel', 'Source Sans 3', Georgia, serif";
const PLAIN = "'Source Sans 3', Arial, sans-serif";

export const FONT = { display: CARVED, carved: CARVED, ui: PLAIN, body: PLAIN };

// The weight a text is set in when its style names none (main.js gives it to every text):
// Cinzel's thin regular cut gets lost over the art, and so does plain 400 at small sizes.
export function faceWeight(family) {
  return family === CARVED ? '600' : family === PLAIN ? '500' : undefined;
}

// Canvas text only uses a web font once it has loaded, so wait for them before the game
// draws anything (never longer than `timeout` ms — if one is missing, just carry on).
export function loadFonts(timeout = 3000) {
  if (!document.fonts?.load) return Promise.resolve();
  const loads = ["600 32px 'Cinzel'", "500 18px 'Source Sans 3'", "italic 500 18px 'Source Sans 3'"]
    .map((f) => document.fonts.load(f).catch(() => null));
  return Promise.race([Promise.all(loads), new Promise((r) => setTimeout(r, timeout))]);
}

// Gradient fill + soft drop shadow on a Phaser Text, top-to-bottom colours.
// Call again after changing the text (the gradient is sized to it).
export function epicFill(text, stops = ['#ff5a3a', '#b3000f', '#3d0004']) {
  const h = text.canvas.height / (text.style.resolution || 1);
  const g = text.context.createLinearGradient(0, 0, 0, h);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  text.setFill(g);
  text.setShadow(0, 3, 'rgba(0,0,0,0.85)', 8, true, true);
  return text;
}

// Several changes to a text, painted once at the end instead of once each.
export function atOnce(t, change) {
  t.updateText = () => t;
  try { change(); } finally { delete t.updateText; }
  t.updateText?.();
}
