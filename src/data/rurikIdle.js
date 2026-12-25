// RURIK'S READY STANCE, REPAINTED (ChatGPT, 20 Dec 2026). Nick: "first he's tiny, second his
// swing balloons his size". The old idle (combo1 pose 0, a 416x480 sheet) was upscaled art drawn
// about a quarter smaller than his swings. This one is the same pose and Graveoath grip,
// repainted at full detail on the swings' 696x600 canvas (feet at 348,462) and at the V3 combo's
// body size, so it is drawn as it is (not in RURIK_SHEET_GROW) and nothing pops going in or
// out of a swing. Inputs + ChatGPT raw: art/idle/ (the old pose scaled 1.32 onto the canvas,
// then the repaint registered back onto it by tools/greatsword/register-frame.py).
// The starter sword has the same stance since 25 Dec 2026 (art/rurik-poses/v5-steel/poseidle.png).
// RURIK'S 12-POSE WALK (ChatGPT 6.3 Astra, 22 Dec 2026; Nick: "his walk must be good"). The older
// walks were painted pose by pose with nothing holding the feet: long lunges, a high knee, eight
// uneven poses. This one was painted over a computed gait (tools/rurik-poses/guide.js): twelve
// evenly spaced poses, heel down, sole flat, heel up, toe off, the foot on the ground sliding
// back at exactly one speed, hips dropping and rising with each step, the free arm swinging.
// Raws in art/rurik-poses/, cut by tools/rurik-poses/bake-grid.py straight to the swings' body
// size (not in RURIK_SHEET_GROW). One sheet per sword.
export const RURIK_IDLE_SHEETS=[{"id":"rurik-ulricOath-idleHD","hero":"rurik","key":"ulricOath","name":"idleHD","file":"assets/sprites/heroes-hd/rurik-ulricOath-idleHD.png","frames":1,"fw":696,"fh":600,"cols":1,"originX":0.5,"originY":0.7666666666666667,"swords":[]},{"id":"rurik-ulric-idleHD","hero":"rurik","key":"ulric","name":"idleHD","file":"assets/sprites/heroes-hd/rurik-ulric-idleHD.png","frames":1,"fw":696,"fh":600,"cols":1,"originX":0.5,"originY":0.7666666666666667,"swords":[]},{"id":"rurik-ulricOath-walk12","hero":"rurik","key":"ulricOath","name":"walk12","file":"assets/sprites/heroes-hd/rurik-ulricOath-walk12.png","frames":12,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[]},{"id":"rurik-ulric-walk12","hero":"rurik","key":"ulric","name":"walk12","file":"assets/sprites/heroes-hd/rurik-ulric-walk12.png","frames":12,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[]}];
