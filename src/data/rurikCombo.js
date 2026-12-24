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
export const RURIK_COMBO_SHEETS=[{"id":"rurik-ulricOath-swingV5","hero":"rurik","key":"ulricOath","name":"swingV5","file":"assets/sprites/heroes-hd/rurik-ulricOath-swingV5.png","frames":10,"fw":760,"fh":640,"cols":5,"originX":0.5,"originY":0.78125,"swords":[{"hilt":{"x":377.2,"y":298.6},"tip":{"x":200.6,"y":179.2}},{"hilt":{"x":300.5,"y":331.0},"tip":{"x":89.5,"y":331.0}},{"hilt":{"x":370.5,"y":240.7},"tip":{"x":185.0,"y":143.0}},{"hilt":{"x":375.3,"y":209.5},"tip":{"x":374.2,"y":10.7}},{"hilt":{"x":445.3,"y":248.2},"tip":{"x":612.2,"y":107.2}},{"hilt":{"x":505.3,"y":322.7},"tip":{"x":720.1,"y":322.7}},{"hilt":{"x":512.1,"y":418.6},"tip":{"x":731.7,"y":488.5}},{"hilt":{"x":463.0,"y":397.8},"tip":{"x":664.1,"y":471.8}},{"hilt":{"x":342.8,"y":367.9},"tip":{"x":251.6,"y":435.9}},{"hilt":{"x":454.6,"y":298.0},"tip":{"x":273.8,"y":217.9}}]},{"id":"rurik-ulric-swingV4","hero":"rurik","key":"ulric","name":"swingV4","file":"assets/sprites/heroes-hd/rurik-ulric-swingV4.png","frames":8,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":258,"y":211},"tip":{"x":177,"y":145}},{"hilt":{"x":348,"y":159},"tip":{"x":348,"y":45}},{"hilt":{"x":255,"y":355},"tip":{"x":157,"y":397}},{"hilt":{"x":426,"y":360},"tip":{"x":516,"y":415}},{"hilt":{"x":412,"y":149},"tip":{"x":492,"y":64}},{"hilt":{"x":468,"y":270},"tip":{"x":584,"y":280}},{"hilt":{"x":462,"y":351},"tip":{"x":540,"y":440}},{"hilt":{"x":414,"y":172},"tip":{"x":480,"y":65}}]}];

// V5 (24 Dec 2026), Graveoath: the whole body drives the sword. The motion is the eight-frame swing
// ChatGPT Codex worked out from real greatsword footage, repainted as Rurik himself, one picture
// per pose (art/rurik-poses/v5/, cut by tools/rurik-poses/bake-poses.py, table by build-v5-data.py),
// plus two poses for the side-to-side cuts:
//   X      wound back level behind him, swept flat across the front of him and round to the far side
//   X X    swept all the way back again
//   X X X  lifted, held a beat at the top, then straight down into the floor
// 0 on the shoulder, 1 wound back level, 2 lifted, 3 the top, 4 coming down, 5 level ahead,
// 6 in the floor, 7 recovery, 8 mid-sweep in front of him, 9 round on the far side.
const V5=l=>l.map(i=>`swingV5:${i}`);
// the starter sword still swings the fourth set: 0 loaded over the shoulder, 1 raised overhead,
// 2 dragged low behind, 3 low in front, 4 coming down, 5 level in front, 6 the impact, 7 top of the rising cut.
const V4=l=>l.map(i=>`swingV4:${i}`);
// Hits 2 and 3 only come out of the hit before, so each starts on the pose that one ended on
// (SpriteFighterView skips that first pose when the chain has already shown it).
const PHASES={
  ulricOath:{sheet:'swingV5',
    light1:{startup:V5([0,1]),active:V5([8,5,9]),recovery:V5([9])},
    light2:{startup:V5([9]),active:V5([5,8,1]),recovery:V5([1])},
    light3:{startup:V5([1,2,3,3]),active:V5([4,5,6]),recovery:V5([6,6,7])}},
  ulric:{sheet:'swingV4',
    light1:{startup:V4([0]),active:V4([7,5]),recovery:V4([3])},
    light2:{startup:V4([3,2]),active:V4([5,7]),recovery:V4([7,0])},
    light3:{startup:V4([0,1]),active:V4([4,5,6]),recovery:V4([6,6,3])}},
};
// The side-to-side cuts: how flat their trail lies (view/PaintedSmear.js bladePath).
export const FLAT_CUTS={ulricOath:{light1:.78,light2:.78}};
export function installRurikComboPoses(overrides){
  for(const[key,{sheet,...anims}]of Object.entries(PHASES))
    for(const[anim,phases]of Object.entries(anims))overrides[key][anim]={needs:[sheet],phases};
}
