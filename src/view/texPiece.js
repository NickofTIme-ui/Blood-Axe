// texPiece.js — Name one piece of a painted picture, leaving the whole picture as what's drawn
// when no piece is asked for.
//
// Phaser makes the first named piece of a picture its default: every image made from (or set
// to) that picture afterwards, with no piece named, then showed only the piece stretched over
// the whole. The hanged dead became a smear of rope the second time level 2 was played, and
// level 1's broken wreckage a single log once a beam had fallen.

export function texPiece(tex, name, x, y, w, h) {
  if (tex.has(name)) return;
  const whole = tex.firstFrame;
  tex.add(name, 0, x, y, w, h);
  tex.firstFrame = whole;
}
