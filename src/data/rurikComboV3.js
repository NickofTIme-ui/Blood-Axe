// RURIK'S COMBO, THIRD SET (ChatGPT, 8 Dec 2026). Nick: the swings must read as a heavy
// broadsword obeying physics, in ONE unbroken sequence: a long forehand sweep across, the
// backhand sweep back, then a finisher that comes down and across at once. Each strip ends
// on the pose the next one starts from (sweep ends wrapped over the front shoulder = the
// backhand's loaded pose; the backhand ends with the blade high behind = the finisher's
// raised pose), so the combo flows with no jump of the blade from one side to the other.
// Six poses each, HD only (696x600 frames, feet at 348,462), baked by
// tools/bake-rurik-swing.py ("strip": false, scale 0.81), then ONCE: tools/sharpen-rurik-hd.py
// --amount 1.6 --radius 1.2 and contrast x1.18, colour x1.15 (Nick: the first bake was softer
// and smaller-looking than the old poses). Re-bake from the raws before grading again. Then (2026-12-10) toned to match his ready stance by tools/match-rurik-combo-v3.py (they flashed brighter with a pale rim when the combo started). Swords = blade landmarks per pose
// (view/BladeTrail.js, view/PaintedSmear.js).
export const RURIK_COMBO_V3_SHEETS=[{"id":"rurik-ulricOath-swingSweepV3","hero":"rurik","key":"ulricOath","name":"swingSweepV3","file":"assets/sprites/heroes-hd/rurik-ulricOath-swingSweepV3.png","frames":6,"fw":696,"fh":600,"cols":6,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":288.0,"y":222.0},"tip":{"x":134.1,"y":307.3}},{"hilt":{"x":283.0,"y":359.9},"tip":{"x":107.0,"y":363.0}},{"hilt":{"x":352.98,"y":306.98},"tip":{"x":358.5,"y":481.1}},{"hilt":{"x":463.0,"y":321.0},"tip":{"x":639.0,"y":317.9}},{"hilt":{"x":340.36,"y":280.15},"tip":{"x":166.4,"y":270.2}},{"hilt":{"x":328.0,"y":225.0},"tip":{"x":155.8,"y":188.4}}]},{"id":"rurik-ulricOath-swingBackV3","hero":"rurik","key":"ulricOath","name":"swingBackV3","file":"assets/sprites/heroes-hd/rurik-ulricOath-swingBackV3.png","frames":6,"fw":696,"fh":600,"cols":6,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":332.0,"y":202.0},"tip":{"x":173.8,"y":124.8}},{"hilt":{"x":370.88,"y":293.06},"tip":{"x":288.4,"y":446.6}},{"hilt":{"x":352.12,"y":276.86},"tip":{"x":289.0,"y":439.3}},{"hilt":{"x":433.0,"y":302.0},"tip":{"x":608.9,"y":295.9}},{"hilt":{"x":259.0,"y":356.4},"tip":{"x":89.0,"y":402.0}},{"hilt":{"x":326.0,"y":222.0},"tip":{"x":193.2,"y":106.5}}]},{"id":"rurik-ulricOath-swingFinishV3","hero":"rurik","key":"ulricOath","name":"swingFinishV3","file":"assets/sprites/heroes-hd/rurik-ulricOath-swingFinishV3.png","frames":6,"fw":696,"fh":600,"cols":6,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":336.0,"y":208.0},"tip":{"x":197.3,"y":99.6}},{"hilt":{"x":339.0,"y":194.0},"tip":{"x":375.6,"y":21.8}},{"hilt":{"x":355.0,"y":293.0},"tip":{"x":497.4,"y":396.5}},{"hilt":{"x":425.0,"y":399.0},"tip":{"x":575.9,"y":489.6}},{"hilt":{"x":331.3,"y":409.9},"tip":{"x":167.0,"y":473.0}},{"hilt":{"x":388.8,"y":416.1},"tip":{"x":533.0,"y":517.0}}]},{"id":"rurik-ulric-swingSweepV3","hero":"rurik","key":"ulric","name":"swingSweepV3","file":"assets/sprites/heroes-hd/rurik-ulric-swingSweepV3.png","frames":6,"fw":696,"fh":600,"cols":6,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":311.47,"y":240.46},"tip":{"x":186.73,"y":302.02}},{"hilt":{"x":286.05,"y":337.66},"tip":{"x":174.27,"y":341.71}},{"hilt":{"x":352.98,"y":306.98},"tip":{"x":354.6,"y":358.01}},{"hilt":{"x":448.87,"y":295.54},"tip":{"x":583.33,"y":299.59}},{"hilt":{"x":340.36,"y":280.15},"tip":{"x":240.73,"y":274.48}},{"hilt":{"x":361.29,"y":260.71},"tip":{"x":214.68,"y":221.83}}]},{"id":"rurik-ulric-swingBackV3","hero":"rurik","key":"ulric","name":"swingBackV3","file":"assets/sprites/heroes-hd/rurik-ulric-swingBackV3.png","frames":6,"fw":696,"fh":600,"cols":6,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":321.41,"y":225.21},"tip":{"x":225.83,"y":177.42}},{"hilt":{"x":357.3,"y":319.98},"tip":{"x":260.1,"y":386.4}},{"hilt":{"x":339.16,"y":286.77},"tip":{"x":339.16,"y":328.89}},{"hilt":{"x":413.22,"y":281.1},"tip":{"x":560.64,"y":278.67}},{"hilt":{"x":255.07,"y":342.66},"tip":{"x":123.85,"y":372.63}},{"hilt":{"x":311.08,"y":241.41},"tip":{"x":241.42,"y":174.99}}]},{"id":"rurik-ulric-swingFinishV3","hero":"rurik","key":"ulric","name":"swingFinishV3","file":"assets/sprites/heroes-hd/rurik-ulric-swingFinishV3.png","frames":6,"fw":696,"fh":600,"cols":6,"originX":0.5,"originY":0.7666666666666667,"swords":[{"hilt":{"x":319.59,"y":226.98},"tip":{"x":241.83,"y":161.37}},{"hilt":{"x":312.36,"y":193.77},"tip":{"x":339.09,"y":95.76}},{"hilt":{"x":341.38,"y":249.85},"tip":{"x":475.84,"y":357.58}},{"hilt":{"x":425.39,"y":370.54},"tip":{"x":548.51,"y":449.92}},{"hilt":{"x":343.58,"y":386.74},"tip":{"x":224.51,"y":432.1}},{"hilt":{"x":340.03,"y":361.44},"tip":{"x":480.97,"y":457.83}}]}];

// coil, hips drive | blade toward the viewer, the hit | follow-through, settle. Hits 2 and 3
// only ever come out of the hit before (a chain), usually pressed before its follow-through
// has played, so each one's wind-up IS the last one's follow-through: the blade carries on
// around in the direction it was already going instead of jumping to the next start.
const S='swingSweepV3',B='swingBackV3',F='swingFinishV3';
const PHASES={
  light1:{startup:[[S,0],[S,1]],active:[[S,2],[S,3]],recovery:[[S,4],[S,5]]},
  light2:{startup:[[S,4],[B,0],[B,1]],active:[[B,2],[B,3]],recovery:[[B,4],[B,5]]},
  light3:{startup:[[B,4],[B,5],[F,1]],active:[[F,2],[F,3]],recovery:[[F,4],[F,5]]},
};
export function installRurikComboV3(overrides){
  const keys=new Set(RURIK_COMBO_V3_SHEETS.map(s=>s.key));
  for(const key of keys)for(const[anim,ph]of Object.entries(PHASES)){
    const seq=l=>l.map(([n,i])=>`${n}:${i}`);
    const needs=[...new Set(Object.values(ph).flat().map(([n])=>n))];
    overrides[key][anim]={needs,phases:{startup:seq(ph.startup),active:seq(ph.active),recovery:seq(ph.recovery)}};
  }
}
