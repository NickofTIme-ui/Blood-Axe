# Enemy recoil strips (blocked / parried), ChatGPT

Nick, 2026-12-05: "when you block guys the animation they make is so low quality, they just
shake frozen ... lets step this up big time". Code: src/view/Recoil.js (beats and body motion),
src/combat/CombatSystem.js (REBOUND), data/enemyStrips.js (RECOIL_DRAWN lists who has one).

One strip per enemy: `assets/enemies/strips/<id>_recoil.png`, 6 poses in one row, facing
right, on black, feet on one baseline, the same scale as his `_react` strip.

Attach his `_react.png` strip (and `_atk1.png` for the weapon) and ask:

> Using the attached sprite strips of this exact character (same pixel-art style, same
> outfit, same weapon, same proportions and palette), draw ONE new horizontal sprite strip of
> 6 full-body poses, evenly spaced in a single row, facing right, on a plain black
> background, feet on the same baseline, no shadows, no text, no motion lines, no effects:
> 1. his ready fighting stance (as the first attached pose)
> 2. jolted: his weapon has just bounced off a raised shield in front of him, arms jarred
>    back up, shoulders hunched, wincing
> 3. weapon arm flung wide back behind him, chest wide open, leaning back off balance on his
>    back foot
> 4. stumbling a step backward, front foot lifted off the ground, free arm out for balance
> 5. dazed and open: guard dropped low, weapon hanging at his side, head lolling forward
> 6. gathering himself, bringing his weapon back up into guard

Poses 1 and 6 should stand as tall as the attached ready stance (pose 1 is used for size).
