// RURIK'S COMBO, FOURTH SET (ChatGPT 6.3 Astra, 22 Dec 2026). Nick: "the last swing of his X X X
// combo to be straight down north to south slicing vertically through stuff". The third set's
// cuts all ran behind him -> in front, so between hits the blade jumped from in front of him to
// behind him in one frame. Now the blade travels one unbroken path in the plane of the screen:
//   X      laid back over the shoulder, over the top and down in front of him
//   X X    dragged back low past his leg, then ripped up in front of him and over the shoulder
//   X X X  lifted over his head, then straight down, north to south, into the floor
// Eight poses, one sheet per sword (696x600 frames, feet at 348,462), painted over mannequin
// guides (tools/rurik-poses/guide.js, art/rurik-poses/), cut by tools/rurik-poses/bake-grid.py,
// table written by tools/rurik-poses/build-combo-data.py. swords = blade line per pose
// (view/BladeTrail.js, view/PaintedSmear.js: the painted smear follows the blade itself).
export const RURIK_COMBO_SHEETS=[{"id":"rurik-ulricOath-swingV4","hero":"rurik","key":"ulricOath","name":"swingV4","file":"assets/sprites/heroes-hd/rurik-ulricOath-swingV4.png","frames":8,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":296,"y":225},"tip":{"x":122.2,"y":116.4}},{"hilt":{"x":336,"y":168},"tip":{"x":336.0,"y":0}},{"hilt":{"x":255,"y":352},"tip":{"x":93.3,"y":424.0}},{"hilt":{"x":426,"y":349},"tip":{"x":590.4,"y":455.7}},{"hilt":{"x":412,"y":152},"tip":{"x":549.2,"y":0}},{"hilt":{"x":462,"y":270},"tip":{"x":665.9,"y":291.4}},{"hilt":{"x":458,"y":350},"tip":{"x":591.7,"y":493.3}},{"hilt":{"x":412,"y":186},"tip":{"x":514.5,"y":8.5}}]},{"id":"rurik-ulric-swingV4","hero":"rurik","key":"ulric","name":"swingV4","file":"assets/sprites/heroes-hd/rurik-ulric-swingV4.png","frames":8,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":258,"y":211},"tip":{"x":177,"y":145}},{"hilt":{"x":348,"y":159},"tip":{"x":348,"y":45}},{"hilt":{"x":255,"y":355},"tip":{"x":157,"y":397}},{"hilt":{"x":426,"y":360},"tip":{"x":516,"y":415}},{"hilt":{"x":412,"y":149},"tip":{"x":492,"y":64}},{"hilt":{"x":468,"y":270},"tip":{"x":584,"y":280}},{"hilt":{"x":462,"y":351},"tip":{"x":540,"y":440}},{"hilt":{"x":414,"y":172},"tip":{"x":480,"y":65}}]}];

// 0 loaded over the shoulder, 1 raised overhead, 2 dragged low behind, 3 low in front,
// 4 coming down (up and in front), 5 level in front, 6 the impact, 7 top of the rising cut.
// Hits 2 and 3 only come out of the hit before, so each starts on the pose that one ended on
// (SpriteFighterView skips that first pose when the chain has already shown it).
const P=l=>l.map(i=>`swingV4:${i}`);
const PHASES={
  light1:{startup:P([0]),active:P([7,5]),recovery:P([3])},
  light2:{startup:P([3,2]),active:P([5,7]),recovery:P([7,0])},
  light3:{startup:P([0,1]),active:P([4,5,6]),recovery:P([6,6,3])},
};
export function installRurikComboPoses(overrides){
  for(const key of new Set(RURIK_COMBO_SHEETS.map(s=>s.key)))
    for(const[anim,phases]of Object.entries(PHASES))overrides[key][anim]={needs:['swingV4'],phases};
}
