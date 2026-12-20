// RURIK'S READY STANCE, REPAINTED (ChatGPT, 20 Dec 2026). Nick: "first he's tiny, second his
// swing balloons his size". The old idle (combo1 pose 0, a 416x480 sheet) was upscaled art drawn
// about a quarter smaller than his swings. This one is the same pose and Graveoath grip,
// repainted at full detail on the swings' 696x600 canvas (feet at 348,462) and at the V3 combo's
// body size, so it is drawn as it is (not in RURIK_SHEET_GROW) and nothing pops going in or
// out of a swing. Inputs + ChatGPT raw: art/idle/ (the old pose scaled 1.32 onto the canvas,
// then the repaint registered back onto it by tools/greatsword/register-frame.py).
// RURIK'S 8-POSE WALKS (ChatGPT, 20 Dec 2026, Nick's spec): contact/down/passing/up on each leg, the
// far leg painted darker, one per sword, each repainted frame by frame from his strut (art/walk8/,
// baked by tools/walk8/bake-walk8.py onto the strut's 696x600 canvas at its own size: walk8 is in
// RURIK_SHEET_GROW with the strut).
export const RURIK_IDLE_SHEETS=[{"id":"rurik-ulricOath-idleHD","hero":"rurik","key":"ulricOath","name":"idleHD","file":"assets/sprites/heroes-hd/rurik-ulricOath-idleHD.png","frames":1,"fw":696,"fh":600,"cols":1,"originX":0.5,"originY":0.7666666666666667,"swords":[]},{"id":"rurik-ulricOath-walk8","hero":"rurik","key":"ulricOath","name":"walk8","file":"assets/sprites/heroes-hd/rurik-ulricOath-walk8.png","frames":8,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[]},{"id":"rurik-ulric-walk8","hero":"rurik","key":"ulric","name":"walk8","file":"assets/sprites/heroes-hd/rurik-ulric-walk8.png","frames":8,"fw":696,"fh":600,"cols":4,"originX":0.5,"originY":0.7666666666666667,"swords":[]}];
