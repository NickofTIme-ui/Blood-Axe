# The well's painted art (level 1 market square, stage/WellRescue.js)

Made in ChatGPT on Nick's PC, 2026-11-23 (chat "Create Sprite Sheet" in the Bloody axe project).
Originals: docs/well/painted/. Baked with `python tools/bake-pose-row.py <painted> <out> <N>`.

- **mira.png** (5 poses, from mother.png attached): standing frightened; crouched sobbing;
  lunging forward reaching, hood pulled back as if held; screaming, both arms reaching; shoving
  with both palms.
- **butcher_hold.png** (3 poses, from butcher_react.png attached): front arm straight out at
  shoulder height, fist closed "as if holding up a heavy sack by its neck"; the same, shaking it;
  arm lowered to chest height. (ChatGPT refused the butcher and the boy in one picture, so they
  are painted apart and put together in the game: view/NpcView.js drawWellHold, WELL_ART.)
- **boy_held.png** (3 poses, from boy.png attached, facing left): in mid-air as if hoisted by
  the back of his collar: flailing up, reaching down, hanging.

## Round 2, 2026-12-06: Mira repainted and held hostage (Nick: "Mira needs better art ... held hostage by a bad guy with custom art and animations")

Made in ChatGPT (Chrome on Nick's PC, chat "Create Character Sprite Sheet"), all three in one chat so
she's the same woman in each. Originals in docs/well/painted/; baked with
`python tools/bake-pose-blobs.py <painted> <out> <N> <feet|heel>` (cuts each pose out by its own
painted shape, so a reaching arm over the next pose's column stays with its owner).

- **mira.png** (7 poses, `well-mira-v2.png`, anchor feet): Mira as a young mother, green wool dress,
  laced brown bodice, cream apron, faded red shawl, auburn braid. Standing frightened; crouched
  crying; lunging, one arm reaching; screaming, both arms out; shoving with both palms; two running
  strides.
- **mira_held.png** (6 poses, `well-mira-held.png`, anchor heel = his back foot): "a two-actor
  stage-combat sprite strip", the stalker (hood, bone mask, curved dagger, chain-sickle) behind her,
  left arm across her shoulders. Held, dagger up by her shoulder; she strains forward reaching; she
  twists to slip out; he raises the dagger high and shouts; he wrenches her back; her elbow in his
  stomach, she breaks free. Drawn by view/NpcView.js drawHostage, his own sprite hidden meanwhile.
- **mira_family.png** (6 poses, the mother sheet's order): Mira with her boy; standing hand in hand;
  kneeling hugging; reaching, him clinging to her skirt; three running strides hand in hand.
- **ui/portraits/mira.png** (`well-mira-portrait.png`): her story-box portrait, repainted to match.
