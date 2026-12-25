// flails.js — Foes whose ball and chain is a real one (view/FlailSim.js), not painted.
//
// Nick 2026-12-25, of the Iron Penitent (Brother Cinder is one too): "could his chain be
// completely physics based and not static art?" His strips keep the painted flail; at boot
// view/flailCut.js takes it off every pose and notes where his fist and the ball were, and the
// game swings this ball on a chain from that fist instead.
//
//   ball   the ball on its own (ChatGPT's, from his parts sheet): file, the sphere's centre
//          (cx, cy) and radius r in its px (spikes not counted), ring: where the chain is
//          fixed to it
//   chain  the chain's links: pitch and width as a share of the ball's radius, and its length
//          from fist to ball (share of the ball's radius; the painted poses measure ~5), and
//          its rusty colours (dark rim, iron, highlight) to match the painted links
//   fix    poses where the ball was found in the wrong place (his helmet is round too), by
//          strip and pose: [x, y] in the strip's own px, or null to leave that pose painted;
//          [x, y, r, hx, hy] also gives his fist, where the chain is hard to follow

export const FLAILS = {
  penitent: {
    ball: { file: 'assets/enemies/penitent_flail_ball.png', cx: 165, cy: 195, r: 108, ring: [165, 22] },
    chain: { link: 0.7, thick: 0.42, length: 5.2, dark: 0x2a1208, iron: 0x8a4a3a, light: 0xd8a890 },
    // strips with no flail painted: the one-armed fleeing and cowering poses (his flail arm is
    // gone; the ball drops when he loses it), and the throat grab and impaling
    none: ['fleeF', 'fleeN', 'cowerF', 'cowerN', 'throat', 'impaled'],
    fix: {
      knock: { 2: [1238, 315], 4: [2066, 341], 5: [2513, 341] },
      taunt: { 1: [507, 352] },
      guard: { 0: [311, 577, null, 299, 417], 1: [927, 580, null, 934, 417], 2: [1530, 574, null, 1553, 417] },
      walkD: { 0: [38, 480], 2: [787, 478], 3: [877, 478, null, 863, 375], 5: [1585, 478], 6: [1685, 491] },
    },
  },
};
