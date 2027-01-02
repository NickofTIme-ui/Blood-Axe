// lanternPosts.js — The painted lantern posts that stand about each level as scenery (Nick,
// 2026-12-07: the Gallows Wood red lantern "the art and placement is sick... add a few more
// throughout the map and stuff like that for each map but designed for the map with the same
// quality"). Nothing to smash and nothing they do to a fight: they light the ground and the
// men who pass them (view/LanternView.js, view/FireLight.js), and you walk round their posts
// (stage/Stage.js solidDecor).
//
// A level lists its own in `lanternPosts`: { look, x, z, flip }, x the post's foot. A look
// whose picture isn't painted yet is simply not drawn (and not solid).
//
//   theme, art  the painted piece (data/levelArt.js `pieces`: assets/env/<theme>/<art>.png)
//   h           drawn this tall in the world at the lane's back edge (a man is ~120)
//   foot        where the post meets the ground, a share of the picture's width from its left
//   fires       the burning lanterns in the picture: { x, y } shares of its width and height
//   glow        the light round each: wide halo, middle, hot core, its pool on the ground
//   top         the painted wood/iron lit by the fire (the level's own light at the foot)
//   post        the solid footprint: half-width and half-depth in px, and how high it stands

const RED = { wide: 0xff3a18, mid: 0xff6a30, core: 0xffc080, ground: 0xff4020 };
const AMBER = { wide: 0xff7a20, mid: 0xffa040, core: 0xffe0a0, ground: 0xff8a30 };
const VIOLET = { wide: 0x7a40ff, mid: 0xa070ff, core: 0xe0c8ff, ground: 0x8a50ff };

export const LANTERN_LOOKS = {
  // Gallows Wood: the Ashen's red signal lantern on its pole, a tattered crown banner nailed
  // under its arm (ChatGPT 2026-11-20); the one by the cage carts that Nick picked out
  signal: { theme: 'wood', art: 'signal_lantern', h: 210, foot: 0.393, fires: [{ x: 0.709, y: 0.349 }], glow: RED, top: 0xffe0d0, post: { hw: 10, hd: 8, h: 160 } },
  // ...and the new ones, the same red: one hung off a hunter's crook, one on a spear in a cairn
  woodCrook: { theme: 'wood', art: 'lantern_crook', h: 220, foot: 0.29, fires: [{ x: 0.749, y: 0.404 }], glow: RED, top: 0xffe0d0, post: { hw: 10, hd: 8, h: 160 } },
  woodSpear: { theme: 'wood', art: 'lantern_spear', h: 215, foot: 0.46, fires: [{ x: 0.707, y: 0.467 }], glow: RED, top: 0xffe0d0, post: { hw: 14, hd: 10, h: 150 } },
  // the Burning Village: the Ashen's claim posts staked in the street, their crown banners up
  villageClaim: { theme: 'village', art: 'lantern_claim', h: 215, foot: 0.34, fires: [{ x: 0.81, y: 0.445 }], glow: RED, top: 0xffd8c0, post: { hw: 10, hd: 8, h: 160 } },
  villageBracket: { theme: 'village', art: 'lantern_bracket', h: 215, foot: 0.26, fires: [{ x: 0.71, y: 0.41 }], glow: AMBER, top: 0xffd8c0, post: { hw: 10, hd: 8, h: 150 } },
  // Hollow Mountain: slavers' ember lanterns off the pit-props and on a chain from a tripod
  minePitprop: { theme: 'mine', art: 'lantern_pitprop', h: 225, foot: 0.34, fires: [{ x: 0.826, y: 0.417 }], glow: AMBER, top: 0xffe0b8, post: { hw: 12, hd: 8, h: 170 } },
  mineTripod: { theme: 'mine', art: 'lantern_tripod', h: 200, foot: 0.487, fires: [{ x: 0.487, y: 0.458 }], glow: AMBER, top: 0xffe0b8, post: { hw: 40, hd: 12, h: 150 } },
  // the Shattered Ascent: the army's war lanterns on cairns and pikes, banners in the wind
  // (the Ascent's under a storm sky: lit by it, grey-blue, with only the lantern's own glow warm;
  // the old near-white stood out like a cut-out at the end of the level: Nick 2027-01-01, "the
  // objects arent lit right")
  ascentCairn: { theme: 'ascent', art: 'lantern_cairn', h: 230, foot: 0.3, fires: [{ x: 0.479, y: 0.52 }], glow: RED, top: 0xc6c4ce, post: { hw: 34, hd: 12, h: 90 } },
  ascentPike: { theme: 'ascent', art: 'lantern_pike', h: 240, foot: 0.339, fires: [{ x: 0.44, y: 0.486 }], glow: RED, top: 0xc6c4ce, post: { hw: 10, hd: 8, h: 180 } },
  // the Iron Gates: the garrison's wrought-iron lantern standards and gibbet lamps
  gatesStandard: { theme: 'gates', art: 'lantern_standard', h: 240, foot: 0.265, fires: [{ x: 0.724, y: 0.285 }], glow: RED, top: 0xffd8c0, post: { hw: 12, hd: 8, h: 180 } },
  gatesGibbet: { theme: 'gates', art: 'lantern_gibbet', h: 235, foot: 0.279, fires: [{ x: 0.698, y: 0.333 }], glow: RED, top: 0xffd8c0, post: { hw: 12, hd: 8, h: 170 } },
  // the Black Keep: the King's black iron lanterns burning his cold violet fire
  keepCrown: { theme: 'keep', art: 'lantern_crown', h: 220, foot: 0.5, fires: [{ x: 0.5, y: 0.32 }], glow: VIOLET, top: 0xe8e0ff, post: { hw: 26, hd: 12, h: 170 } },
  keepChain: { theme: 'keep', art: 'lantern_chain', h: 240, foot: 0.24, fires: [{ x: 0.73, y: 0.47 }], glow: VIOLET, top: 0xe8e0ff, post: { hw: 18, hd: 10, h: 180 } },
};

// the solid footprints of a level's lantern posts (for stage/Stage.js solidDecor). `has`: which
// pictures loaded (the sim has no textures; tests and the headless sim stand them all)
export function lanternPostFeet(list, has = () => true) {
  const out = [];
  for (const l of list ?? []) {
    const L = LANTERN_LOOKS[l.look];
    if (!L?.post || !has(L)) continue;
    out.push({ x: l.x, z: l.z - 4, hw: L.post.hw, hd: L.post.hd, top: L.post.h });
  }
  return out;
}
