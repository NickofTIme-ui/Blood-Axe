// ragdollGear.js — What each enemy carries in his painted LYING pose (react strip, pose 5),
// so the ragdoll (view/Ragdoll.js) can lift it off the body and let it move on its own.
// Without these a sword lying along his leg would bend at his knee with the leg.
//
// Coordinates are frame px of the lying pose as BootScene cuts it (res 2: a 416 x 480
// frame, the floor line at y 460; the Warlord's frame is twice that). Re-measure them
// after redrawing a react strip: a weapon whose grip / ball centre is no longer on a
// painted pixel is simply left painted on the body.
//
//   flail  a weight on a chain from his hand: ball [x, y, r] (round: cut as a disc) or
//          end { poly, at } (any shape), chain [[x, y], ...] from the hand to it (its
//          painted links come off the body and are drawn swinging), hand [x, y].
//          drops: he lets go of it when he dies (else it's wound round his wrist).
//   blade  anything rigid: polys [[[x, y], ...], ...] (the outline(s) to lift off),
//          grip [x, y] (where it's held), tip [x, y]. Held while he's alive; it leaves
//          his hand when he dies, tumbles and lands on its own.

const ellipse = (cx, cy, rx, ry, n = 18) =>
  Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry]);

// The painted dead lie with the head at the left of the frame, except in these (enemy|strip).
// Told, not guessed: a kilt or a pair of boots is often thicker than the head. Add to it when
// a new lying pose is painted the other way round.
export const LIES_HEAD_RIGHT = new Set([
  'grunt|cowerB', 'stalker|cowerB', 'stalker|cowerF', 'stalker|cowerN', 'crownguard|react',
]);

// Where his neck is on his painted LYING pose, crown to neck as a share of his length (a
// beheaded body goes down into that pose with everything above it torn away: effects/
// SpriteCut.js NECK_LIE is the default). Read off each pose by eye 2026-12-27: big helmets
// and hoods run well past the shoulder joint (Nick saw the gladiator's helmet left on).
export const LYING_NECK = {
  grunt: 0.23, berserker: 0.25, gladiator: 0.37, stalker: 0.29, penitent: 0.22, ghoul: 0.24,
  warlord: 0.3, orsk: 0.21, twin: 0.31, wagonmaster: 0.21, houndmaster: 0.25, warden: 0.21,
  overseer: 0.2, hornblower: 0.21, woodsman: 0.21, forgemaster: 0.2, crownguard: 0.2,
  headsman: 0.19, king: 0.21, butcher: 0.21, ironbound: 0.16,
};

export const RAGDOLL_GEAR = {
  ironbound: { // (his frames are 560 wide: `wide` 36 each side)
    'react:5': [
      { kind: 'blade', polys: [[[288, 451], [358, 449], [358, 445], [374, 445], [375, 455], [378, 467], [348, 467], [356, 459], [288, 462]]], grip: [296, 456], tip: [366, 456] },
    ],
  },
  grunt: {
    'react:5': [
      { kind: 'blade', polys: [[[195, 447], [205, 436], [214, 437], [216, 442], [284, 455], [284, 459], [212, 454], [201, 457], [195, 453]]], grip: [199, 449], tip: [282, 457] },
    ],
  },
  butcher: {
    'react:5': [
      // the meat hook on its chain, and the cleaver
      { kind: 'flail', hand: [190, 441], chain: [[190, 441], [150, 443], [107, 445]], ball: [90, 447, 17], links: 9 },
      { kind: 'blade', polys: [[[205, 436], [218, 433], [272, 436], [274, 452], [270, 460], [247, 460], [216, 452], [214, 445], [205, 445]]], grip: [210, 440], tip: [270, 448] },
    ],
  },
  berserker: {
    'react:5': [
      { kind: 'blade', polys: [[[158, 424], [268, 421], [284, 421], [284, 440], [278, 458], [258, 461], [226, 455], [248, 441], [160, 436]]], grip: [172, 430], tip: [270, 442] },
    ],
  },
  orsk: {
    'react:5': [
      { kind: 'blade', polys: [[[150, 430], [245, 430], [262, 427], [285, 425], [287, 440], [278, 458], [260, 461], [222, 456], [245, 441], [150, 438]]], grip: [165, 434], tip: [270, 442] },
    ],
  },
  gladiator: {
    'react:5': [
      { kind: 'blade', polys: [[[215, 419], [228, 417], [235, 408], [248, 401], [262, 406], [278, 425], [278, 440], [268, 455], [248, 462], [230, 455], [222, 440], [215, 428]]], grip: [219, 424], tip: [248, 433] },
      { kind: 'blade', polys: [ellipse(118, 434, 60, 25)], grip: [118, 434], tip: [170, 434] }, // the spiked shield
    ],
  },
  twin: {
    'react:5': [
      { kind: 'blade', polys: [[[228, 420], [240, 418], [262, 410], [284, 425], [286, 440], [275, 458], [262, 462], [245, 457], [238, 440], [228, 432]]], grip: [232, 426], tip: [262, 437] },
      { kind: 'blade', polys: [ellipse(115, 432, 62, 26)], grip: [115, 432], tip: [170, 432] },
    ],
  },
  stalker: {
    'react:5': [
      { kind: 'blade', polys: [[[120, 445], [140, 441], [188, 456], [187, 461], [140, 456], [121, 452]]], grip: [130, 448], tip: [186, 459] },
      // the second blade, on the chain he throws it with
      { kind: 'flail', hand: [207, 428], chain: [[207, 428], [230, 438], [262, 441]], end: { poly: [[262, 437], [280, 436], [330, 445], [330, 451], [280, 449], [262, 446]], at: [272, 442] }, links: 7 },
    ],
  },
  penitent: {
    'react:5': [
      // the spiked ball, its chain wound round his fist
      { kind: 'flail', hand: [214, 410], chain: [[214, 410], [222, 414], [245, 423], [275, 428], [292, 429]], ball: [318, 432, 27], links: 9 },
    ],
  },
  ghoul: {
    'react:5': [
      { kind: 'blade', polys: [[[198, 424], [206, 423], [259, 446], [256, 451], [206, 440], [198, 440]]], grip: [201, 431], tip: [256, 448] },
      { kind: 'flail', hand: [248, 423], chain: [[248, 423], [285, 428], [322, 432]], ball: [345, 435, 22], links: 8, drops: true },
    ],
  },
  headsman: {
    'react:5': [
      // the great axe, lying in front of him (art/headsman-lying/fit.py --mark finds it)
      { kind: 'blade', polys: [[[98, 451], [246, 451], [251, 449], [249, 446], [261, 442], [270, 441], [288, 441], [300, 445], [306, 451], [296, 453], [296, 459], [307, 459], [303, 468], [287, 475], [266, 475], [248, 467], [256, 461], [98, 461]]], grip: [190, 456], tip: [280, 456] },
    ],
  },
  warlord: {
    'react:5': [
      { kind: 'blade', polys: [[[290, 898], [418, 895], [418, 913], [290, 913]], [[455, 885], [585, 872], [627, 885], [625, 905], [600, 915], [470, 918], [455, 912]]], grip: [300, 905], tip: [620, 895] },
    ],
  },
};

// Loose equipment already resting beside Varek in his execution poses.
// These are imported-frame coordinates, not the source strip coordinates.
export const EXECUTION_GEAR = {
  gladiator: {
    'kneel:1': [
      [[254,435],[330,428],[332,414],[349,408],[365,414],[382,432],[376,454],[354,462],[333,451],[254,452]],
      [[258,380],[285,380],[316,393],[342,413],[330,429],[302,437],[270,418],[258,398]],
    ],
    'kneel:2': [
      [[265,435],[333,428],[335,414],[351,408],[368,414],[385,432],[378,455],[356,462],[335,451],[265,452]],
      [[271,380],[293,380],[323,394],[346,414],[333,429],[309,437],[282,418],[271,398]],
    ],
  },
};

// Varek's head in his execution poses (same imported-frame coordinates): the outline of
// his helmeted head, and the neck under it, where the blade parts it. Without these the
// neck cut is a level line across the frame, and his pauldrons stand as high as his
// neck (bowed, the helmet sits lower than them): the head would take a slab of shoulder.
export const EXECUTION_HEAD = {
  // hood, mask and all: the mask never comes off the head it's on
  ironbound: {
    'kneel:1': { head: [[280,302],[287,290],[297,285],[306,288],[311,298],[310,308],[304,317],[298,322],[291,326],[285,321],[280,312]], neck: [[279,308],[292,326]] },
    'kneel:2': { head: [[251,293],[253,284],[259,277],[268,276],[278,280],[285,288],[291,297],[286,302],[275,304],[262,305],[254,303]], neck: [[255,304],[285,302]] },
  },
  // Measured from the imported 832x960 kneel frame. Banner finials are not his crown.
  warlord: {
    'kneel:1': {
      head:[[417,735],[430,710],[450,706],[482,685],[477,710],[487,718],[478,742],[471,759],[452,773],[439,780],[424,763]],
      neck:[[423,763],[449,781]],
    },
    'kneel:2': {
      head:[[414,690],[424,682],[436,684],[448,700],[458,716],[464,730],[460,742],[448,748],[432,744],[418,732],[410,712]],
      neck:[[418,734],[456,746]],
    },
  },
  gladiator: {
    'kneel:1': {
      head: [[214,304],[224,294],[234,284],[258,288],[268,310],[262,326],[250,336],[236,338],[224,332],[216,320]],
      neck: [[216,318],[240,338]],
    },
    'kneel:2': {
      head: [[176,286],[186,268],[200,256],[214,252],[226,262],[238,276],[252,290],[242,297],[232,304],[214,304],[198,301],[186,296]],
      neck: [[196,301],[234,303]],
    },
  },
  // Every other painted kneel (Nick, 2026-12-07: "when you execute the houndmaster his
  // head slices badly"). Without an outline the neck is a level line a fixed drop below
  // the highest painted pixel, and in a bowed pose that pixel is a raised shoulder, a
  // pauldron, a hood or the wolf's head on his mantle: the line went through the mantle
  // and the top of his skull, and the head that flew was a slab of fur. Measured by hand
  // from the imported 416x480 kneel frames (832x960 for Varek).
  houndmaster: {
    'kneel:1': { head: [[240,326],[252,320],[266,322],[276,330],[280,344],[276,356],[270,366],[262,375],[250,377],[240,369],[236,356],[236,340]], neck: [[238,364],[262,377]] },
    'kneel:2': { head: [[204,292],[214,284],[228,283],[238,290],[244,300],[248,312],[248,322],[240,327],[228,328],[216,326],[206,318],[202,305]], neck: [[210,324],[242,326]] },
  },
  stalker: {
    'kneel:1': { head: [[226,322],[236,312],[252,310],[264,316],[268,330],[266,346],[258,358],[246,362],[234,356],[228,342],[224,330]], neck: [[226,340],[246,362]] },
    'kneel:2': { head: [[216,306],[226,298],[238,297],[246,304],[250,316],[248,330],[242,340],[230,342],[220,336],[214,322]], neck: [[218,332],[244,340]] },
  },
  grunt: {
    'kneel:1': { head: [[258,346],[268,340],[280,342],[288,350],[290,360],[286,372],[276,380],[264,382],[256,374],[252,362],[253,352]], neck: [[252,356],[266,382]] },
    'kneel:2': { head: [[222,306],[234,299],[250,299],[262,306],[268,316],[270,328],[264,340],[250,346],[236,342],[226,334],[220,320]], neck: [[226,332],[256,346]] },
  },
  berserker: {
    'kneel:1': { head: [[212,304],[228,297],[246,298],[260,305],[264,318],[262,332],[248,336],[246,343],[236,347],[224,343],[218,330],[214,316]], neck: [[220,338],[244,345]] },
    'kneel:2': { head: [[208,284],[218,277],[232,277],[240,286],[240,296],[240,308],[238,318],[230,322],[218,320],[210,314],[206,302],[205,292]], neck: [[210,316],[236,321]] },
  },
  ghoul: {
    'kneel:1': { head: [[234,312],[248,308],[260,314],[266,326],[266,342],[262,356],[252,364],[240,362],[232,350],[228,336],[228,322]], neck: [[230,344],[248,364]] },
    'kneel:2': { head: [[224,304],[236,298],[248,298],[256,306],[260,320],[258,334],[250,340],[238,340],[228,334],[222,322],[220,312]], neck: [[226,330],[252,340]] },
  },
  penitent: {
    'kneel:1': { head: [[230,282],[244,276],[258,274],[270,280],[276,292],[274,306],[266,318],[254,324],[240,322],[230,312],[226,298]], neck: [[228,300],[248,324]] },
    'kneel:2': { head: [[186,262],[190,250],[198,242],[212,236],[226,242],[236,252],[240,266],[238,280],[228,288],[210,290],[194,286],[184,276]], neck: [[188,282],[236,284]] },
  },
  orsk: {
    'kneel:1': { head: [[218,306],[228,299],[240,300],[246,308],[248,320],[244,334],[236,342],[224,342],[216,334],[212,320]], neck: [[214,326],[236,343]] },
    'kneel:2': { head: [[194,286],[198,278],[208,275],[220,277],[226,286],[228,296],[222,304],[210,306],[200,302],[194,294]], neck: [[198,300],[224,305]] },
  },
  twin: {
    'kneel:1': { head: [[214,298],[224,291],[238,289],[248,294],[252,306],[250,320],[242,330],[228,332],[218,326],[212,312]], neck: [[214,318],[236,332]] },
    'kneel:2': { head: [[192,288],[196,279],[208,275],[222,276],[232,282],[234,292],[230,302],[216,306],[200,304],[192,298]], neck: [[196,302],[230,303]] },
  },
  warden: {
    'kneel:1': { head: [[354,314],[365,313],[372,309],[381,308],[389,312],[393,321],[393,330],[388,338],[379,345],[369,344],[365,342],[362,338],[358,331],[354,322]], neck: [[354,315],[366,344]] },
    'kneel:2': { head: [[343,294],[348,288],[359,286],[369,288],[374,294],[375,302],[377,308],[375,322],[368,323],[362,322],[355,326],[346,319],[341,311],[342,302]], neck: [[341,312],[362,325]] },
  },
  forgemaster: {
    'kneel:1': { head: [[222,306],[230,300],[240,300],[246,308],[248,320],[246,332],[240,342],[230,345],[222,340],[218,328],[218,316]], neck: [[219,330],[244,340]] },
    'kneel:2': { head: [[192,290],[198,282],[210,279],[222,282],[228,290],[230,300],[226,308],[216,312],[204,310],[194,302],[190,296]], neck: [[194,302],[226,310]] },
  },
  crownguard: {
    'kneel:1': { head: [[234,296],[244,289],[256,291],[262,300],[262,314],[260,326],[256,336],[246,340],[236,336],[230,324],[228,310],[230,300]], neck: [[232,330],[254,339]] },
    'kneel:2': { head: [[188,280],[192,270],[202,266],[214,268],[222,274],[226,284],[226,296],[220,300],[206,302],[196,300],[190,294],[187,286]], neck: [[192,298],[222,301]] },
  },
  headsman: {
    'kneel:1': { head: [[214,306],[224,299],[236,299],[244,306],[246,318],[244,330],[236,338],[224,338],[216,330],[211,318]], neck: [[212,322],[232,339]] },
    'kneel:2': { head: [[188,286],[194,278],[204,275],[214,278],[220,286],[222,296],[216,304],[204,306],[192,302],[186,294]], neck: [[192,302],[216,305]] },
  },
  king: {
    'kneel:1': { head: [[224,284],[236,278],[252,276],[270,270],[290,284],[280,300],[266,306],[264,322],[260,336],[250,340],[238,334],[228,320],[224,302]], neck: [[226,322],[256,340]] },
    'kneel:2': { head: [[194,252],[192,244],[206,246],[214,240],[222,252],[230,262],[236,276],[232,284],[222,288],[208,288],[198,282],[194,268]], neck: [[198,284],[230,288]] },
  },
};

// An enemy whose strips are cut finer (BootScene ENEMY_HD: k times the pixels) needs the
// coordinates above k times bigger too. Every number inside an array here is a frame
// coordinate (or a ball's radius); plain number fields (links) are counts and stay.
const scaled = new Set();
export function scaleGearCoords(id, k) {
  if (k === 1 || scaled.has(id)) return;
  scaled.add(id);
  const walk = (v, inArr) => {
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) { if (typeof v[i] === 'number') v[i] *= k; else walk(v[i], true); } return; }
    if (v && typeof v === 'object') for (const key of Object.keys(v)) { const x = v[key]; if (typeof x !== 'number') walk(x, inArr); }
  };
  for (const table of [RAGDOLL_GEAR, EXECUTION_GEAR, EXECUTION_HEAD]) if (table[id]) walk(table[id], false);
}
