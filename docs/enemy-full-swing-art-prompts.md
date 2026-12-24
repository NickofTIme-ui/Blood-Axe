# Fuller enemy swings: art prompts (Nick's AAA pass, item 3, 24 December 2026)

One ChatGPT image per strip; the reference is the foe's own swings laid on black
(project files aaa-visual-pass/swing-refs/<id>.png). Save as assets/enemies/strips/<id>_<name>.png
and list it in FULL_SWINGS (data/enemyStrips.js). Names: swing1 (for atk1), swing2 (atk2),
smash (heavy), hurt (3 poses).

## How it is made (what worked, 24 December)

Keep the foe's old five (heavy: six) drawings and have ChatGPT paint only the FOUR in-betweens, one image per
swing, all foes in one chat ("Create Skeleton Cut Poses"), with the old strip attached. Raws: project files
aaa-visual-pass/swings-raw/. Then tools/build-full-swing.py lays all of them on one ground line, matches the new
ones' tone to the old, and `--grow` matches their size. Two old men who touch must be parted first (the grunt's
heavy: swings-raw/grunt_heavy_parted.png). Order: overhead cut o0,a,b,o1,c,o2,o3,d; others o0,a,o1,b,c,o2,o3,d;
heavy (`--count 6`) o0,a,o1,o2,b,c,o3,o4,d.

The four: A weight rocks back, the weapon starts to draw back. B the deepest wind-up. C the smear: body driving
off the back foot, weapon half way, a thin streak behind it. D gathering himself back to the ready stance.
Always say: look up online how animators draw this move; ONE image; exact same character, size and weapons;
facing RIGHT; one ground line; wide gaps; pure black; 3:1; no text, no droplets.

## First plan (whole strips, not used)

## swing1 / swing2 / smash

> Look up on the internet how fighting-game animators draw a weapon swing (anticipation, smear
> frame, impact, follow-through, recovery), then paint a game sprite strip of the character in
> the picture I attached. EXACT same character: same face, helmet, clothes, colours, weapon,
> body size, side view facing RIGHT, same crisp detailed dark-fantasy pixel-painted style and
> sharpness. One single row of EXACTLY 8 full-body poses, evenly spaced with clear empty gaps,
> all feet on the same ground line, no pose touching another, plain solid black background, no
> text, no numbers, no ground, no shadows. Wide image, 3:1.
> The move: {MOVE}
> 1 ready stance, the same as the first pose in my picture. 2 weight shifts onto the back foot,
> knees bend, weapon starts to draw back. 3 weapon halfway up, body coiling, shoulders turning.
> 4 full wind-up, stretched and coiled as far as he goes, eyes on the target. 5 the smear: body
> driving forward off the back foot, the weapon drawn as one fast curved streak of motion from
> the wind-up to the front. 6 the blow lands: front knee deep, arm fully out. 7 follow-through:
> weapon carried past, body over the front foot, cloak and straps still swinging. 8 pulling back
> to the ready stance, half upright. Every pose clearly different from the one before.

## hurt

> Same character, same rules, one row of EXACTLY 3 poses: 1 the jolt, struck in the chest from
> the right, head snapping back, shoulders hunched. 2 thrown furthest back, spine arched, front
> foot off the ground, weapon arm flung out. 3 catching his balance, bent forward, one hand to
> his chest, weapon low.
