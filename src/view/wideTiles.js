// wideTiles.js — Full-level strips (a wall or a floor 9,000 px long) without the waste.
//
// Phaser gives every tiled strip a canvas as big as the strip and sends it to the graphics
// card once, though only the canvas renderer ever draws it: some 12 MB for each wall, and an
// error on cards that take nothing wider than 8,192 px. Made tiny and then sized, the strip
// draws just the same and none of that is sent.

export function leanTiles(game) {
  const F = Phaser.GameObjects.GameObjectFactory.prototype;
  if (F.tileSprite.lean || game.renderer.type !== Phaser.WEBGL) return;
  const make = F.tileSprite;
  F.tileSprite = function (x, y, w, h, key, frame) {
    if (!(w > 1 && h > 1)) return make.call(this, x, y, w, h, key, frame);
    const t = make.call(this, x, y, 1, 1, key, frame);
    t.setSize(Math.floor(w), Math.floor(h));
    t.updateDisplayOrigin();
    return t;
  };
  F.tileSprite.lean = true;
}
