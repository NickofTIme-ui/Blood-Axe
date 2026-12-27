// RURIK'S READY STANCE, REPAINTED (ChatGPT, 20 Dec 2026). Nick: "first he's tiny, second his
// swing balloons his size". The old idle (combo1 pose 0, a 416x480 sheet) was upscaled art drawn
// about a quarter smaller than his swings. This one is the same pose and Graveoath grip,
// repainted at full detail on the swings' 696x600 canvas (feet at 348,462) and at the V3 combo's
// body size, so it is drawn as it is (not in RURIK_SHEET_GROW) and nothing pops going in or
// out of a swing. Inputs + ChatGPT raw: art/idle/ (the old pose scaled 1.32 onto the canvas,
// then the repaint registered back onto it by tools/greatsword/register-frame.py).
// The starter sword has the same stance since 25 Dec 2026 (art/rurik-poses/v5-steel/poseidle.png).
// RURIK'S WALK (Nick 2026-12-26 picked "Dec 22 walk, body moving"): the 12-pose walk painted
// 22 Dec over a computed gait (Nick: "the best ive seen from the footwork"), with the upper body
// swayed by tools/rurik-poses/walk12-sway.py (lean, rock, a dip after each footfall; legs untouched)
// from the painted sheets in art/rurik-poses/walk12/. Drawn at the swings' body size (not in
// RURIK_SHEET_GROW). One sheet per sword. (The 25 Dec walkV5 Nick turned down: "this is no good".)
export const RURIK_IDLE_SHEETS=[{"id":"rurik-ulricOath-idleHD","hero":"rurik","key":"ulricOath","name":"idleHD","file":"assets/sprites/heroes-hd/rurik-ulricOath-idleHD.png","frames":1,"fw":696,"fh":600,"cols":1,"originX":0.5,"originY":0.7666666666666667,"swords":[]},{"id":"rurik-ulric-idleHD","hero":"rurik","key":"ulric","name":"idleHD","file":"assets/sprites/heroes-hd/rurik-ulric-idleHD.png","frames":1,"fw":696,"fh":600,"cols":1,"originX":0.5,"originY":0.7666666666666667,"swords":[]},{"id":"rurik-ulricOath-walk12","hero":"rurik","key":"ulricOath","name":"walk12","file":"assets/sprites/heroes-hd/rurik-ulricOath-walk12.png","frames":12,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[]},{"id":"rurik-ulric-walk12","hero":"rurik","key":"ulric","name":"walk12","file":"assets/sprites/heroes-hd/rurik-ulric-walk12.png","frames":12,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[]}];
