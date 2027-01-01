// reckonArt.js — Rurik's RECKONING sheets (stage/Sentence.js RECKON, view/SpriteFighterView.js
// reckonFrame; Nick 2027-01-01): `reckon` the beaten king dragged out by the scruff, painted as
// one picture with the king in it (0 the grab, 1 the haul, 2-4 the drag's steps, 5 the fling);
// `judge` the overhead judgment (0 the lift, 1 held high, 2 coming down, 3 landed, 4 leaning on
// the sword). ChatGPT pictures in art/reckoning/raw/, baked by tools/bake-reckon.py at his
// swingV5 size (grow 1). A sheet not baked yet is left out: he plays his own moves instead.
const sheet = (name, m) => ({ id: `rurik-ulricOath-${name}`, hero: 'rurik', key: 'ulricOath', name, file: `assets/sprites/heroes-hd/rurik-ulricOath-${name}.png`, swords: [], ...m });
export const RECKON_SHEETS = [
  sheet('reckon', { frames: 6, fw: 780, fh: 471, cols: 3, originX: 0.625, originY: 0.9669 }),
];
