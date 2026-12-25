# Enemy life between blows: art prompts (Nick's enemy plan, phases 2 and 3, 25 December 2026)

Five ChatGPT images per foe: idle, taunt, hurt, knock-down, recoil. Phase 2 did the first seven foes
(grunt, stalker, butcher, penitent, berserker, ghoul, gladiator). Phase 3 does the nine newer ones below
(the two archers have their own repaint on magenta and are left out).

## How

1. Reference: the foe's own stance, a walk pose and two react poses on black, made from his strips
   (`art-refs-tmp/<id>_ref.png` on the work branch only, never on main). Open it full size and screenshot it
   at full scale (a scaled screenshot uploads tiny).
2. One chat per foe. Upload the reference with the first prompt (idle); the other four go in the same chat
   so he stays the same man. Save each download under its own name: `ba-<id>-<name>.png`.
3. Cut: `python3 tools/build-enemy-strip.py <id> RAW --count N --out <name>=...`
   (`--react assets/npcs/mill-rescue/executioner-react.png` for the executioner):
   - idle, taunt (4 poses, pose 1 is his stance): `--count 4 --out idle=0,1,2,3`
   - hurt (4 poses): `--count 4 --out hurt=1,2,3`
   - knock (6 poses): `--count 6 --out knock=1,2,3,4,5 --drop 1`
   - recoil (6 poses): `--count 6 --no-old --out recoil=0,1,2,3,4,5`, then add the foe to RECOIL_DRAWN and his
     six hip centres to RECOIL_CENTERS (centre of the lower half's lit pixels in each cell).
   Then list the name in LIFE_DRAWN (data/enemyStrips.js). Check every strip against his old poses for size
   and sharpness before showing Nick.

Every prompt keeps: look it up on the internet first; same character, same size and style; 3:1; pure black
background; facing RIGHT; one ground line; wide gaps; no text, no droplets; crisp and detailed.

## Prompts

**idle** (first message, with the reference attached)
> Create an image. First look up on the internet how fighting-game animators draw an enemy's idle breathing
> loop, so the motion is right. Then paint a game sprite strip of the character in the picture I attached
> (his stance, a walk pose, getting hit). EXACT same character: {LOOK}, colours, body size and proportions,
> side view facing RIGHT, same crisp, detailed dark-fantasy pixel-painted style and the same sharpness. ONE
> single row of EXACTLY 4 full-body poses, BIG: each figure as tall as the image allows, evenly spaced with
> wide empty gaps, all feet on the same ground line, no pose touching another, plain solid pure black
> background, no text, no numbers, no ground, no shadows, no effects. Wide image, 3:1. A subtle idle loop in
> his fighting stance, feet planted on the same spot in every pose: 1 his ready stance, exactly like the first
> pose in my picture. 2 breathing in: chest up, shoulders raised a little, grip tightening. 3 weight rocked onto
> his back foot, head turned a little as he eyes his target. 4 breathing out: shoulders dropped, weapon lowered
> a little. Every pose slightly different, all the same height as pose 1.

**taunt**
> Next image, same character, same big size and style (3:1, pure black background, facing RIGHT, one ground
> line, wide gaps, no text, crisp and detailed). First look up on the internet how fighting-game animators draw
> an enemy taunt. EXACTLY 4 poses, a short menacing taunt, feet planted: 1 his ready stance, same as before.
> {TAUNT 2-4}. All the same scale as pose 1.

**hurt**
> Next image, same character, same big size and style (... no droplets ...). First look up on the internet how
> fighting-game animators draw an enemy getting hit. EXACTLY 4 poses: 1 his ready stance, same as before. 2 the
> jolt: struck in the chest from the right, head snapping back, shoulders hunched. 3 thrown furthest back, spine
> arched, front foot off the ground, weapon arm flung out. 4 catching his balance, bent forward, one hand to his
> chest, weapon low. All the same scale as pose 1.

**knock**
> Next image, same character, same big size and style (... no droplets ...). First look up on the internet how
> fighting-game animators draw an enemy being knocked down and getting back up. EXACTLY 6 poses: 1 his ready
> stance, same as before. 2 flung backwards off his feet, body tilted back in the air, arms flailing. 3 lying
> flat on his back on the ground. 4 rolled onto his side, pushing up on one elbow. 5 up on one knee, weapon in
> hand. 6 almost standing, getting back into his stance. Lying poses on the same ground line, all the same
> scale as pose 1.

**recoil**
> Next image, same character, same big size and style (... no motion lines, no droplets, no effects ...). First
> look up on the internet how fighting-game animators draw an attack that gets blocked and bounces back.
> EXACTLY 6 poses: 1 his ready stance, same as before. 2 jolted: his weapon has just bounced off a raised shield
> in front of him, arms jarred back up, shoulders hunched, wincing. 3 weapon arm flung wide back behind him,
> chest wide open, leaning back off balance on his back foot. 4 stumbling a step backward, front foot lifted
> off the ground, free arm out for balance. 5 dazed and open: guard dropped low, weapon hanging at his side,
> head lolling forward. 6 gathering himself, bringing his weapon back up into guard. Poses 1 and 6 as tall as
> his ready stance, all the same scale.

## The nine newer foes: {LOOK} and {TAUNT 2-4}

| id | LOOK | TAUNT 2-4 |
| --- | --- | --- |
| wagonmaster | gaunt bearded old driver, wide-brimmed hat, long ragged blue-grey coat, coiled whip | 2 cracking the whip out to his side, 3 coiling it back slowly, grinning, 4 beckoning with the whip hand |
| overseer | stocky bald man, leather apron over a shirt, coiled whip in one hand, short club in the other | 2 slapping the club into his open palm, 3 pointing the club at his foe, 4 snapping the coiled whip taut between both hands |
| hornblower | red hood, grey fur mantle, leather armour, long curved blade | 2 raising the blade high with a shout, 3 tapping its flat on his shoulder, 4 beckoning with his free hand |
| woodsman | fur hat, coils of rope net over his shoulder, iron hook in one hand, knife in the other | 2 swinging the hook in a slow loop on its rope, 3 scraping the knife along the hook, 4 crouching, grinning, ready to throw |
| executioner | black hood, blood-soaked red apron over leather, huge cleaver | 2 resting the cleaver on his shoulder, 3 running a thumb along its edge, 4 pointing the cleaver at his foe |
| siegeguard | steel plate armour, open-faced helm, heater shield, short sword | 2 banging the sword on his shield rim, 3 shield raised, sword levelled at his foe, 4 stamping his front foot |
| stonebreaker | leather mask, bare muscled arms, leather jerkin, heavy stone hammer | 2 hefting the hammer onto his shoulder, 3 thumping its head into the ground, 4 rolling his shoulders, head lowered like a bull |
| warden5 | great helm, scale armour, tall tower shield painted with a crown, short blade | 2 slamming the tower shield down in front of him, 3 peering over its top, blade raised, 4 beckoning past its edge |
| ironclad | dark plate armour, spiked crowned helm, crown tabard, heavy warhammer | 2 lifting the warhammer high in both hands, 3 slamming its head down beside his boot, 4 pointing it at his foe |

## The two archers (last)

Their strips are painted on magenta (on black their dark leather and iron ran into the background), so ask for
"plain solid pure MAGENTA #FF00FF background" instead of black, cut with `--bg magenta`, then key each strip:
`python3 tools/archers/key-magenta.py assets/enemies/strips/<id>_<name>.png assets/enemies/strips/<id>_<name>.png`.
Their new strips get `bg: 'magenta'` like the rest of theirs.

| id | LOOK | TAUNT 2-4 |
| --- | --- | --- |
| bowman | red hood and ragged red cloak, mail shirt, quiver of arrows on his back, longbow, dagger at his belt | 2 drawing an arrow and twirling it in his fingers, 3 sighting down it at his foe, 4 tapping the bow against his boot, smirking |
| arbalest | round iron kettle helm, padded red jerkin over mail, heavy crossbow, windlass at his hip | 2 patting the crossbow's stock, 3 levelling it at his foe from the hip, 4 spinning the windlass crank once, grinning |
