// lightFlash.js — A quick flash of light that fades out to nothing at its edge.
//
// Blows, spells and firebolts used to flash with a flat round disc (a hard edge, like a
// coin over the picture). This is the same flash as light: hot in the middle, soft outside.

// r: how far the light reaches at the start; grow: how much it swells; ms: how long it lives.
export function lightFlash(scene, x, y, r, color, { alpha = 0.7, grow = 1.8, ms = 140, depth = 0, ease = 'Quad.easeOut' } = {}) {
  if (!scene.textures.exists('soft')) return null;
  const s = (r * 3.2) / scene.textures.getFrame('soft').width; // (most of a soft puff is its faint edge)
  const img = scene.add.image(x, y, 'soft').setTint(color).setAlpha(alpha).setScale(s).setDepth(depth)
    .setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: img, scaleX: s * grow, scaleY: s * grow, alpha: 0, duration: ms, ease, onComplete: () => img.destroy() });
  return img;
}
