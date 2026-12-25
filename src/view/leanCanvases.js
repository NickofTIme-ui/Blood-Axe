// leanCanvases.js — Textures made from a canvas, without a second copy of every pixel.
//
// Phaser reads each canvas back the moment it becomes a texture and keeps what it read for as
// long as the texture lives, for drawing on it pixel by pixel. The game never does that (it
// draws with the canvas's own context), and the copies were as big as every cut sheet
// together: some 1.8 GB of memory in a level, and a slow read apiece on the way in.
//
// (So here `texture.imageData`, `.data`, `.pixels` and getPixel / setPixel are empty: to read a
// canvas, ask its context. `texture.update()` still fills them.)

export function leanCanvases(textures) {
  if (textures.addCanvas.lean) return;
  const add = textures.addCanvas;
  textures.addCanvas = function (key, canvas, skipCache) {
    const ctx = canvas?.getContext?.('2d', { willReadFrequently: true }); // (as Phaser asks for it)
    if (!ctx) return add.call(this, key, canvas, skipCache);
    ctx.getImageData = () => null; // (only while Phaser looks: the canvas's own is underneath)
    try { return add.call(this, key, canvas, skipCache); } finally { delete ctx.getImageData; }
  };
  textures.addCanvas.lean = true;
}
