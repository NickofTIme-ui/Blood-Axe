# READ FIRST: where the latest build lives (25 October 2026)

Nick also edits the game with ChatGPT. Those edits live only in his PC folder
`Documents\Codex\Blood Axe Builds` (the one labelled "latest") and are never saved
to git. So cloud work must start from what the PC thread bundles into git (for
example `/mnt/project-files/blood-axe-chatgpt-oct25.bundle`), not from an older
branch, or ChatGPT's work gets lost.

- 2 January 2027 (cloud, thread "Make the game look and run better"). ON BRANCH claude/project-thread-m4qhfo, waiting for Nick's
  "push". Nick: "find 5 ways to Make the game look and run better without changing gameplay", "complete them all". No gameplay change.
  1 view/roundShapes.js (circles get the sides they need, not 100) + settled gut ropes kept as one picture (GutRope.bake):
    level 1 after six kills 17 ms a picture -> 5. 2 view/packedFrames.js: character sheets without their empty space (graphics
    memory level 1 3.9 -> 1.8 GB, level 6 4.9 -> 2.9). READ A POSE'S PIXELS ONLY WITH drawWhole / wholeW / wholeH, a shader's frame
    box with wholeUV, four-corner tints with paintedShare: cutX / cutWidth are now just the painted part. Cut strips are cached packed,
    so everybody's first load after this cuts them once more. 3 view/smallPaint.js: paintings shown under half size get a properly
    shrunk copy on the graphics card (source sizes unchanged). 4 postGrade.js: the glow is made on small copies (BRIGHT, BLUR).
  5 view/steady.js: where 60 can't be held, rim light + reflections, then sharpening + heat, then glow + fog go.
  Compare with ?nopack, ?nosmooth, ?finish=0..3. Test: tests/look-run-better-test.js.
- 2 January 2027 (cloud, thread "Put Vaurath on his throne"). ON MAIN 2 January (Nick "push"), not on itch. Nick: "horrible art ... hes
  sitting on a damn staircase" (he sat on the painted dais; the throne was cut off by the top of the screen). Now a whole
  Ashen Throne stands at the back of the floor (x 16650), painted by ChatGPT (chat "Throne Sprite Creation") empty and with
  the King in it (brooding, pointing, rising): assets/env/keep/throne_{empty,sit,point,rise}.png, cut and lined up by
  tools/cut-throne.py, shown by KeepView.js (`thrones`) from the boss's `enthroned` (0/1/2, null = on his feet). The hall
  (throne_hall.png) is repainted with no throne, stairs or carpet. king_throne.png (bearded, off-model) is gone.
  Raws: project files vaurath-throne/raw/.
- 1 January 2027 (cloud, thread "Put Vaurath on his throne"). ON MAIN 2 January (Nick "go go go"), not on itch.
  Nick: "he should be sitting on his throne when you find him, have an epic exchange then he steps down to kill you".
  King Vaurath now sits on the painted Ashen Throne (boss `throne` in stageKeep.js, stage/ThroneKing.js), seated as
  soon as the Falling Span is cleared. At fightAt the held 'king' exchange plays (12 lines, all three heroes); he
  points while he speaks, rises on "Then let them watch." (riseAt), walks down the dais, and the duel starts after the
  last line. New ChatGPT strip king_throne.png (4 poses: seated, pointing, rising, standing; chat "Create Vaurath
  Sprite Strip"). The colossus plinth ('chest' block) is hidden until the Keep phase so the throne shows.
  His old walk-in entrance is gone. Test: logic-test "King Vaurath waits on his throne".
- 2 January 2027 (cloud, thread "Make the falling gates feel deadly"). ON MAIN 2 January (Nick "push"), not on itch:
  the slanted gates below are replaced (Nick: "looks like shit", "sideways looking gate not even even with the ground").
  Level 5's winch room now drops FALLING CAGES: square on, straight up and down on a chain, landing flat, three per spot,
  one over each third of the lane (stage/GatesTraps.js ROWS, underGate). A hazard's `rows` says which fall on each beat: the two
  middle spots leave one lane open and it moves. Shadows darken where they'll hit. Art: ChatGPT, tools/bake-dropcage.py into
  dropcage.png + dropcage_mark.png (view/GatesFoesView.js CAGE); the chain is still from bake-dropgate.py (its grille and
  slot pictures are gone). Tests: gates-foes-test.js "falling cages". Never slant a gate across the lane again.
- 1 January 2027 (cloud, thread "Make the falling gates feel deadly"). ON MAIN 2 January (Nick "go go go"),
  not on itch. Nick: the winch room gates' "art looks bad, it doesnt feel dangerous, the falling cages must feel
  impactful and take strategy to get by". New ChatGPT sheet (art/deadly-gates/, chat "Sprite Strip Clarification") cut by
  tools/bake-dropgate.py into dropgate_grille/slot/chain.png (levelArt.js gates props dropgrille/dropslot/dropchain,
  alpha). The gate hangs on two chains with its bloody spikes just over the heroes' heads, lands in an iron slot; the
  old diagonal lintels and grey shadow strips are gone (GatesFoesView.drawGate/slam). Logic (GatesTraps.js): ratchet
  clicks + the gate slipping a notch each click before it drops; a hero caught loses 45% of his health; `stutter` gates
  catch half way and then slam or go back up (rolled per drop). Run is now FOUR gates (3330 teacher, 3550+3770 an
  alternating pair, 3990 fast liar). Also fixed levelArt.js: a non-pair `alpha` prop never became a texture.
  Tests: gates-foes-test.js "killing gates".
- 1 January 2027 (cloud, thread "Fix shrine lighting and random props"). ON MAIN 2 January (Nick "go go go"), not
  on itch. Nick: "the shrine doesnt fit the level lighting, also theres a lot of misplaced random crates and objects in
  this level" (level 4). Siege Camp shrine now firelit with ember runes (SHRINE_SECTION_LOOK 'shatteredAscent:camp' in
  view/TerrainView.js); the cliff shrine's stone dimmed to the overcast rock, runes and halo softer. 13 lone crates and barrels
  and a chest in stageAscent.js moved off the open floor to the back band beside tents, shoring, lamps and tunnels (no
  stacking). The level-end pass area (x 9000+) left to the thread fixing that scene. Shots: project files level4-shrine-props/.
- 1 January 2027 (cloud, thread "Shrink the game for itch"). Branch claude/project-thread-a6zwdc, NOT on main, not on itch.
  ITCH BUILD FITS: python tools/build-release.py on main 6f6e720a gives 634 files / 472 MB (was 1099 / 597; limits
  1000 / 500). What changed in the build only (the repo keeps every original): the 170 pictures and sounds the game
  never asks for are left out (tools/release-drop.json, written by `node tools/release-drop.mjs` from BootScene.queueArt;
  tests/release-drop-test.js fails if a listed file comes back into use, so re-run the tool then). Hero HD sheets and
  assets/npcs go AVIF 4:4:4 q90 inside packs (needs Pillow 11.3+, `pip install -U pillow`; without it the build warns
  and is ~40 MB bigger). Never lossy WebP for heroes: it halves colour detail and dulls gold trim and red cloth.
  Opaque pictures: WebP q94 only where smaller AND closer to the original than the JPEG. 320 kbps music: -V2 web copies
  in tools/release-media. Packs are fetched when first asked for (new packs people, scenes, heroes).
  TWO BUILD BUGS FIXED: since 25 Dec the pack list was pasted inside the play-link script of index.html, so no pack
  loaded (no sounds, level art or effects); and the web copy of the opening film was the Nov one ending on the old
  BLOOD AXE logo (the date check missed it after a git checkout). Web copies are now matched by SHA-256 in
  tools/release-media/sources.json: remake the copy and update its hash whenever the original changes.
  Build now uses every core (~8 min). Checked: levels 1 and 2 play from release/stage in headless Chromium, every pack
  read, all 133 hero sheets in, no errors. AVIF needs Safari 16.4+ (March 2023).
- 2 January 2027 (cloud, thread "Stop the heartbeat at full health"). ON MAIN 2 January (Nick "push"), not on itch.
  Nick: the lighting changed and the heart beat at full health. Cause: level 6's two allies (entities/Ally.js)
  are on the heroes' team, so one of them beaten low set off the low-health screen. view/VitalityFX.js now drives the
  heartbeat, red edges, colour drain and muffle from played heroes only; a hurt ally still looks hurt himself.
- 1 January 2027 (cloud, thread "Send out three headsmen at once"). ON MAIN 1 January (Nick "push all"), not on itch.
  Level 6: the Headsman and the Forgemaster are no longer bosses (Nick: no boss music, no slow walk out, no execution).
  The scaffold's 2nd wave is three `butcher:headsman`; the forge floor's 3rd wave is three `berserker:forgemaster` with
  thralls and a ghoul. Role looks (levelPacks ROLE_LOOKS) + Enemy.js ROLE_TUNE (health 1.6x, damage 1.1x, a little bigger,
  named foe bar). Scaffold rock falls now start with the headsmen (hazard `when: 'wave:N'`).
  The Crown Guard (Ser Aldous/Berric twins) are no longer bosses either: 'gladiator:crownguard' (health 1.5x) two in the
  Crown Walk's 2nd wave and one each in the causeway, cells, crucible and spire waves (none added to the Muster Hall).
- 1 January 2027 (cloud, thread "Build Vaurath's last line of defense"). ON MAIN 1 January (Nick "push all"), not on itch.
  Nick: "two layers of them and then after a layer of the iron guys with shields". Level 6 Muster Hall drum formation is
  three ranks of four: two of gladiators, then Gate Wardens (`warden5`, iron pavise; the Iron Guard carries a maul).
  `formation.rankGap` 74 (stage/KeepSetPieces.js): each man keeps his lane; when one falls the men behind step up a rank.
  VOICE "THE KING'S LAST LINE! HOLD!" on fight:muster. Test: logic-test "the drum formation".
- 1 January 2027 (cloud, thread "Remove the floor fire pits"). Nick: "all these firepits in ground is stupid, remove
  them". ON MAIN 1 January (Nick "push all"), not on itch. Every round fire grate in the floor is gone from the campaign: level 1 (4), level 5 gatehouse (2, with its hint and
  Oryn's "murder holes" line), level 6 Burning Cells (12), Crucible Line (2) and Forge Floor (2). The Burning Cells' rising
  fire still loses shut cells on its timer (callouts only). Kept: mine steam vents, the colossus's breath, and the old
  test stages (oath road, gallows slice) that the logic tests use. Don't add floor fire grates back.
- 1 January 2027 (cloud, thread "Make Vincent push forward behind you"). ON MAIN 1 January (Nick "push all"),
  not on itch. Nick: enemies spawned behind Vincent; he jumped about and popped up in front. Now the Iron
  Gates' gate yard, lower town and Malgor's yard have `entranceSide: 1` (every wave walks on from ahead). Vincent's scorpion
  is ONE cart (ballista `follow: true`, Stage.rollCart, tuning CART_FOLLOW): parked by the yard's gate (x 4960, turned the
  Ashen's way, Vincent standing by it) until the heroes come in, then he turns it and pushes it steadily up the road
  240 px behind the rearmost hero (never back, never past him, still while he aims), through the town and on into
  Malgor's yard (the marshal ballista shares the cart; cartShift gone). Vincent says on entering the yard: "Push on, I'll
  roll her up right behind you. I built her: every bolt flies past you and into them. You have my word."
- 1 January 2027 (cloud, thread "Toughen the spiked-shield gladiators"). On branch claude/project-thread-tny47l, not on
  main yet. Level 5 winch twins (Hask and Hrolf, data/stageGates.js winch boss): health 1.8 -> 3.0 each, damage 1.15,
  their own brain numbers (`boss.ai`: faster follow-ups, 70% guard, shield rush far more often) and a new 'twin' AI
  profile (ai/aiProfiles.js: close in, flank from both sides, short breather). The one left gets `grief.ai` too. Room:
  `section.gatesUpForBoss` keeps the passage drop gates up while a twin stands (Stage.js gatesHeldUp), so the fight
  has the whole winch room. Test: logic-test "the twins get the whole room".
- 1 January 2027 (cloud, thread "Make the step up easy to see"). ON MAIN 1 January (Nick "push all"),
  not on itch. Nick: "you cant tell this is a step up" (level 4 battery terrace). The
  battery's earth ends (view/ClimbRelief.js, theme ascent) were darkened into the road with no shadow beside them;
  now the broken edge gets a lit lip and the road beside the step takes the step's shadow. Code only.
- 1 January 2027 (cloud, thread "Shrink and repaint catapult markers"). ON MAIN 1 January (Nick "push all"), NOT on
  itch. Nick: "the catapult markers at times are WAY too big and in general look low quality". assets/fx/catapult-mark.png
  repainted by ChatGPT (chat "Create catapult impact sprite") as a thin ring of fire with four inward flame points on black,
  keyed to alpha and drawn ADD (raw: project files catapult-marker-jan01/). StageView.drawCatapultMark now sizes it to the
  exact ground the stone hurts (radius across, depth up/down the lane) with no swell on the first flash, and the stone's
  hard black shadow ellipse is a feathered soft-shadow pool instead. Arrow volleys and friendly stones are unchanged.
- 1 January 2027 (cloud, thread "Resize the heroes and shopkeeper"). ON MAIN 1 January (Nick "push all"), not on itch.
  Nick: "the shopkeeper looks big compared to the main characters. make the mains like 5 percent bigger, and shrink the
  shopkeeper 5 percent". view/depths.js HERO_VISUAL_SCALE 1.05 -> 1.05 x 1.05 (all three heroes; Rurik's walk stride in
  data/spriteStrips.js follows), view/ShopView.js TRADER.height 172 -> 163. No art touched.
- 1 January 2027 (cloud, thread "Fix the skipping level 2 cinematic"). ON MAIN 1 January (Nick "push all"), not on itch.
  Nick: "the second cinematic after the second level always skips by ... make the start button the only button you can use
  to skip these scenes". The war map after each Black Keep scene ended on ANY next-line press (A, D-pad left, Space, a click)
  once its 5 s lock ran out, so tapping through the king's lines skipped it. Now in CutawayScene.js and EpilogueScene.js
  only Start (pad button 9) / Esc skips; B, View and Backspace no longer do; the map plays out with its music unless
  Start is pressed. Hints read "ESC/START skip". Test in tests/logic-test.js.
- 1 January 2027 (cloud, thread "Have Nicholas standing when met"). ON MAIN 1 January (Nick "push all"), not on itch.
  Nick: "it doesnt really make sense nicholas is sitting when met. have him standing at the end". Level 2's
  blocked-road Nicholas (npc `pilgrim`, data/stageWood.js) lost `pose: 'wounded'` (drawn sitting), so he stands.
- 1 January 2027 (cloud, thread "Make the swinging log trap satisfying"). On branch claude/project-thread-eyocn4,
  NOT on main yet (waiting for Nick's "push"), not on itch. Gallows Wood deadfall (swinging spiked log): its ropes are now
  the trap painting's own twisted rope (assets/env/wood/trap_rope.png, cut by tools/cut-trap-rope.py from trap_deadfall.png,
  repeated along each line as a tileSprite) instead of flat code-drawn lines. BULLET TIME, trap only (blade kills keep no
  slow-mo): stage/WoodTraps.js deadfallBrace looks 12 ticks ahead and emits `deadfallBrace`; WoodTrapsView slows the world
  to 0.3x and leans the camera in, then 0.12x for 1.7 s on the hit so the guts are seen flying (TRAPS.deadfall.bullet).
  Kills by it now blow the whole man apart (move.fx 'deadfall' -> Gore.blowApart 14 pieces, full guts, thrown with the swing).
- 1 January 2027 (cloud, thread "Make the level-end villagers look cohesive"). ON MAIN 1 January (Nick "push all"), not on itch. Nick: level 3's far side crowd "looks random and not cohesive". The passage
  miners were dealt bright outlined village folk (data/folk.js) in front of the grimy mine prisoners. Now the passage
  crowd keeps its own looks (stageMine.js `crowd` + `keepCrowd`, NpcView.folkFor): Bram (Hilde's man, his sheet was
  painted but unused), a miner and an old miner, all the mine's own style. Gather spots moved into one knot at the
  way out; Tobin and Hilde wave thanks (`gatherPose`), the three chained miners stand staggered (NpcView MINERS_GATHER).
  (The passage three are miner, captive and old miner: Bram stays in level 4, where he is found.)
  Level 4's end too ("npcs just staring around at nothing and the objects arent lit right"): Wren, the shelter miners
  (folk picks apprentice/farmer/one-eye) and Bram gather as one group all facing the Iron Gates (`gatherDir: 1`), one
  or two raising a hand at them; the Ascent lantern posts lit by the storm sky (lanternPosts.js top 0xc6c4ce, was
  near white); scree and snow floor decals tinted 30% darker (StageView.groundDecals) so they sit on the dark road.
  Level 5's end ("same thing here"): Bram, Hilde and Joren were three copies of the bearded villager (no `art`); now on
  their own sheets. Everyone saved stands as one crowd on the Keep road, all facing the Keep (`gatherDir` now also works
  for 'idle' people), weary cowering dropped, each group given its own folk picks (no repeats). Vincent not moved.
  ALL LEVELS: freed/standing people now take the level's light like the heroes do (NpcView.peopleLight, half way to
  plain, same as SpriteFighterView.heroLight); they used to stand daylight-bright with glowing rims.
  Level 6 throne room ("place them better"): the whole road's saved stood in one clump beside the colossus's right arm
  for the entire fight. Now `showAfter: 'oathKept'` (NpcView.notYet, Story.talkBeat) keeps them out until the last words,
  then two loose knots along the back wall: the Keep's prisoners at the way in (x ~15950-16150, facing right) and the
  road's people past the right arm (x ~17150-17370, facing left). Vincent on his own sheet (drawVincent), Joren on his.
- 1 January 2027 (cloud, thread "Find ways to reach AAA visuals"). ON MAIN 1 January (Nick tapped "Push it"), not on itch.
  The last five code-drawn hit effects painted by ChatGPT (raws art/hit-fx/, cut by tools/cut-hit-fx.py): archers'
  aim line, blade point out of a man's back, dust ring (FX_STRIPS.dustring, floorArt.js dustRing, drawn as a far and
  a near half), shock crescent (loaded as `gfx-ring`), King Hakon's burning arc (KingView.js fire/drawFire).
- 31 December 2026 (cloud, thread "Create the Ironbound enemy"). ON MAIN 31 December (Nick "push"), not on
  itch. New foot soldier THE IRONBOUND (`ironbound`, data/ironboundEnemy.js): iron-masked axemen beside the grunts. Health
  and damage 110%, walk 95%, longer wind-ups, a little more reach; Horizontal Cleave, a backhand, a long-held Overhead Chop;
  his own AI profile (plants his feet a beat before a blow, never feints). No taunt, no shouts: core/IronboundAudio.js (boots,
  chain, breath; only the nearest two heard) + iron-* sounds (tools/sfx-gen/ironbound.sh, all CC0). data/ironboundMix.js puts
  him in place of some grunts (and some of each thrall horde) in the waves of all six levels, 14% rising to 48%; no wave
  grows, men with jobs / bosses' escorts / called men untouched. Art: ChatGPT chat "Create Ironbound Walk Cycle", sheets
  in project files ironbound/raw. ALL PAINTED (31 December), cut by tools/cut-ironbound.py (which pose is which: tools/ironbound_sheets.py). Rurik's painted
  throat hold has him in it too (rurik-*-pair-ironbound.png, tools/cut-ironbound-pair.py).
  SECRET until the last level: who they are. Nothing in names, titles or lines may hint at it, and his mask never comes off.
  Test: tests/ironbound-test.js.
- 31 December 2026 (cloud, thread "Fix the Chain Warden's art"). ON MAIN 31 December (Nick "push all"),
  not on itch. Nick: "the chain warden art is soooo crappy, the black around his edges", "his execution looks bad, and the
  sizing of his body". Look `warden` (level 3 boss) fully repainted by ChatGPT on magenta: all 7 sets, plus his own idle,
  taunt, hurt and knock (LIFE_DRAWN). Raw sheets /mnt/project-files/chain-warden/final, built by
  tools/build-chain-warden.py (keys, matches and calms the browns, puts his club in his fist in the walk). One size in
  every pose; `wide: 60` so the thrown hook is not clipped. EXECUTION_HEAD.warden re-measured for the new kneel.
- 27 December 2026 (cloud, thread "Make the metal war machine terrifying"). On main 31 December (Nick
  "push all"), not on itch. Nick (Ore Crusher, level 3): "the art and animation on the spinning wheels is terrible, theres old
  effects to when it dies, it also changes size a lot ... he should have a charge attack where he builds up steam then
  charges, and he should be able to slam his front bucket down ... The sounds are bad too". The 4 painted strips (each at
  its own size, wheels cut out and spun as discs) are gone (assets/enemies/strips/crusher_*.png deleted). New ChatGPT
  parts (art-incoming/crusher/*_raw.png, cut by tools/cut-crusher-parts.py into assets/enemies/crusher/: hull, wreck,
  wheel, drum, arm) put together by view/CrusherView.js at ONE scale (K, RIG, ARM constants): wheel + spiked drum
  really turn, a toothed ore bucket on a boom replaces the hammer. Moves (data/enemies.js crusher): light1 grind,
  heavy BUCKET SLAM (hauled up, held shuddering, smashed down; dust, rock, shake), special1 STEAM CHARGE (72-tick build:
  painted steam jets out of the back vents (view/SteamJet.js), wheels spin in place, then lunge 430 with the bucket
  low). Death: ArenaScene's kill handler sends machines to view.wreck() (no blood, meat, pools or flesh kill sound): the
  boiler bursts, bucket/drum/wheel fly off and roll, the hull drops onto its belly as the wreck painting, burns and
  smokes ~8 s (lingerCorpse keeps it past the fighter). Sounds: tools/sfx-gen/crusher-v2.sh (Kenney CC0 pitched
  down + noise steam), REC.crusherHit/Creak/Chug/Hiss/Charge/Raise/Slam/Grind + new crusher-wreck. Pictures load as
  crusher-* (shared group, levelPacks SHARED).
  UPDATE 30 December 2026, Nick: "the thing is too damn big, and the bucket looks silly". K 0.36 -> 0.26 (body, hitboxes
  and AI ranges scaled with it, charge lunge 360) and the bucket is now a great iron hammer (ChatGPT, hammer_raw.png,
  its own SCALE in the cut tool). The thrown-off boom topples flat instead of stopping on a corner.
- 27 December 2026 (cloud, thread "Make the LB fireball look amazing"). TEST BRANCH claude/project-thread-xdejfu,
  not on main, not on itch. Nick: "the LB fireball needs art, still has old stuff. make it amazing and cast light from it",
  then "the mages lighting should also cast light from it", and on the first try "cartoony not mean and fierce".
  New ChatGPT fire (raw in art/firebolt/raw/, cut by tools/firebolt/cut-fire.py): firebolt-fierce-strip (flight),
  firebolt-burst-strip (burst, played by view/ProjectileView.js paintBurst), firebolt-charge-strip (the fire gathering in
  his hand, view/CastFire.js); the Hearthfire Bolt is the same fire toned white-gold (tools/firebolt/hearth-tone.py).
  SPELL LIGHT (view/SpellLight.js): hold() lights that follow (the bolt, the hand) and flash() bursts; the camera pass
  (postGrade.js uLit) brightens the painted wall/floor round each one, FireLight.lightAt now includes them (rim on men,
  shadows swing away from them), and FireLight runs on every level now. Oryn: every MageFX.bolt, hammerCrack, flashAt
  (cold colours) and thunder flash cold blue-white light on channel 'storm' (no stacking, quick repeats dimmed, so no
  strobe). ?nospelllight turns it off. Nick: "the animation was already good": the cast animation stays as it was
  (the v5-cast poses are dropped); the charge fire sits on the sword near its point (CastFire CAST_BLADE). Then "its the
  trail behind the fireball ... old art" and "a large generic fire flashes" on a hit: new firebolt-trail-strip (comet
  tail, replaces the old round ember dots), firebolt-hit-strip (directional splash, FX.firehit) and firebolt-cling-strip
  (flames riding on the man it hit). The hit looked generic because FX_STRIPS 'fireburst' made texture fx-fireburst,
  the same key as the props' fire picture (propArt fx_hits): the round strip is now 'boltburst' (fallback only).
- 31 December 2026 (cloud, thread "Redo the falling rock warning"). On main (Nick "push"), not on itch. Nick: "this line that shows were the rocks will fall is low budget fix", "the effects too that are
  old". The code-drawn bar, dots and grey puff are now painted (ChatGPT, art/rockfall-fx/, cut by
  tools/cut-rockfall-fx.py; FX_STRIPS rockgrit / rockbits / rockpatch; view/RockfallFX.js): grit pouring from the roof,
  stone chips, gravel gathering on the floor, the slam's dust burst on the crash. Every falling rock, levels 3 and 6.
  slam-quake-strip.png recut (tools/cut-slam-fx.py): its big clouds had been sliced straight at the frame lines, so the
  jump + Y slam is cleaner too, same size. +3 itch files.
- 31 December 2026 (cloud, thread "Turn mine carts into weapons"). Branch claude/project-thread-8rvj7i, not on main,
  not on itch. Nick: the mine mouth's parked ore cart "should be on the track and you should be able to kick or charging
  shoulder it to turn it into a weapon blowing up baddies it hits". New stage/KickCart.js: the terrain block with
  `kickCart` (data/stageMine.js, x 600-690) now stands with its wheels on the painted near rail (rails measured in game
  at z ~334 / ~380, not the old 355 / 403). Sparta kick, shoulder smash, the Rogue's crescent kick or the Mage's force
  blast sends it down the rails (shoulder 14 px/frame, kick 11, friction 0.989); every non-boss enemy it reaches is
  'trample'd (blown apart), a boss takes 60 and slows it; it bursts barrels/crates, stops at a ledge, a drop or 40 px
  short of its section's end, then is solid again and can be kicked again. Drawn rolling by view/OreCarts.js
  drawKickCarts (shared drawCartAt with the Workings' runaways). The Workings' runaway carts were also off their rails:
  lane z 379 -> 357, RAIL_Z [334, 380]. Two new logic tests. No new art.
- 27 December 2026 (cloud, thread "Redo the mine gate and its mechanism"). Branch claude/project-thread-uxtjxs, not on
  main, not on itch. Nick: the level 3 lift shaft gate, its break and the counterweight "needs updating ... the sizing
  is weird and the lighting". New ChatGPT art (cut by tools/mine-gate/cut-gate-art.py, raws in
  /mnt/project-files/mine-gate/): assets/env/mine/prop_counterweight.png (a timber headframe, pulley wheel, chain and
  stone; smashed) and assets/env/mine/portcullis.png (painted straight on now, sheared across the lane in code like the
  Iron Gates' drop gate). StageView PROP_TALL draws the counterweight 270 px tall (was ~90), COUNTERWEIGHT light/chain
  exit, counterweightLink runs its chain to the gate and snaps on break; TerrainView PORTCULLIS (lean, light, raise) and
  raisePortcullis: the gate is hauled up into the roof in two heaves instead of vanishing. Counterweight moved to x 3950
  z 300, prop size 110x220.
- 31 December 2026 (cloud, thread "Fix the rock wall chase"). On main (Nick "push", 31 December), not on
  itch. Nick (level 3 chase): "didnt see the wall until the end ... the end where you break through the wall ... hard to
  tell anything". A sprinting hero outran the 150 px/s wall and left it off screen: it now never falls more than ~400 px
  behind the hindmost hero (`leash` in stageMine.js WALL, easing in Stage.updateCollapse; walkers' pace unchanged). The
  passage: the prop you hit was a small picture hidden behind a second heap, with daylight all round it. Now one painting
  fills the lane (prop `art`, block `drawnBy: 'prop'`), set in solid fallen rock from roof to floor (`cave`,
  StageView.makeCaveIn), hit from anywhere across the lane (`reach`), and broken, the whole face comes down and the
  daylight opens (fallCaveIn). No new art files. Also: the ruled line across the far side's backdrop is gone (MineView).
- 27 December 2026 (cloud, thread "Replace the ugly gray smoke blobs"). Branch claude/project-thread-9da84n, not on
  main yet, not on itch. Nick (screenshot of the Crusher Hall, level 3): "whatever this is supposed to be, not good". The
  steam vents' jet was 14 small smoke stamps stacked in a column (read as grey blobs). Now a painted, looping steam jet
  (new ChatGPT art art/steam-jet/raw-chatgpt.png, cut by tools/bake-steam-jet.py into assets/fx/steam-jet-strip.png,
  FX_STRIPS.steamjet, view/SteamJet.js): a faint hiss at the grate during the warning, the jet shoots up on the burst and
  dies back when it shuts; the burst steam main uses three copies. The old stamps stay only as a fallback if the strip
  is missing. +1 itch file.
- 27 December 2026 (cloud, thread "Find ways to reach AAA visuals"). Branch claude/project-thread-b0ahg6, not on main
  yet, not on itch. Nick: "optimise so it runs smooth as butter". Measured on his PC (canvas 2400x1350), frames timed by
  hand with the graphics card's work included: a normal fight frame is 2 to 6 ms. (Claude's built-in browser pane caps
  itself at 30 to 45 fps: never judge the frame rate there, time game.step + a 1 px readPixels.) What hitched, and the fix:
  a body cut in two (the cutting 10-27 ms, now 5-9; two men at once still about 25-30 a frame): SpriteCut.bake only works near the cut, frameMeasure.measurePixels / partsOf
  measure a piece as it is painted (remember(); forget() a canvas you paint on later). Rurik's sheets first read in a fight
  (45-50 ms): FootContact.warm reads the party's own heroes first, and a sheet that is still a plain picture is unpacked with
  img.decode(). Call-outs, dialogue and shouts painted their words again for every setting: fonts.js atOnce(text, change)
  paints once. SeamSmoke's soot was 30,000 rectangles a frame, now three pictures. LyingHalf works on his own rows only.
  Test: tests/cut-speed-test.js.
- 27 December 2026 (cloud, thread "Make the death screen iconic"). TEST BRANCH claude/project-thread-uzxfve,
  not on main, not on itch. Nick: "make the death screen iconic". YOU DIED replaced by OATH BROKEN
  (view/DeathScreen.js, all beat timings in DEATH_BEATS): hit-stop + red flash on the killing blow, the world drains to
  grey (VitalityFX reads arena.deathDrain), the Oathkeepers' sigil (sword through the ring, new ChatGPT art
  assets/ui/death-sigil.png, cut by tools/cut-death-sigil.py from art/death-sigil/) slams down with a clang, then
  snaps in two along a jagged crack cut in code (sparks, glow dies, bell toll), OATH BROKEN lands, one prompt line on
  the bottom bar. About 1.2 s; R / Start still rise at once. +1 itch file.
- 27 December 2026 (cloud, thread "Bring back the split-in-half kill"). TEST BRANCH
  claude/project-thread-sipxce, not on main, not on itch. Nick: "whatever happened to the vertical slice ... i never
  see it". The head-to-groin kill (halfV) still fired on every overhead-chop kill (X X X third hit, heavy, air, sunder)
  and sometimes on slashes/cleaves, but since 6 Dec Gore.chunkKill tore it into 7 chunks, so it never looked like a split.
  Now halfV skips chunkKill (halfH and limbs still chunk) and uses the two-halves SpriteCut.split again, with a TORN line
  (CutGeometry.tornDistance), a wider raw wound with ribs showing (bake), a gut rope off each half, extra blood mist.
  Test: tests/vertical-guts-test.js.
- 27 December 2026 (cloud, thread "Fix how executed bodies fall"). Branch claude/project-thread-o4znwo, not on
  main yet. Nick: "when executing the body is boxy and folds like an acordian". Cause: a beheaded (or skull-crushed)
  kneeling body went limp as view/FlexibleCut.js bands, flat horizontal crops of the kneeling picture bent at joints.
  Now (SpriteCut.split, kneel branch) a body with a painted lying pose gets lower.lie: it kneels as before, leans at
  most KNEEL_LEAN (0.62 rad) stiff, then goDown cross-fades it into his own lying pose (react:5) torn off at the neck
  (NECK_LIE 0.21 of his length, or his own LYING_NECK in data/ragdollGear.js: gladiator 0.37, helmets/hoods run long) or, skull crushed (Gore.js sets lie.crush), kept whole with the head caved in
  (LyingHalf.js crushLyingHead). No lying pose: the old limp fold is still the fallback. Shot:
  /mnt/project-files/execution-fall/before-after.jpg. Test: tests/lying-half-test.js (neck + crush cases).
- 27 December 2026 (cloud, thread "Make the jump + Y slam hit harder"). On main (Nick "push all"), not on itch.
  Nick: jump + Y "needs better effects art, plus higher damage and the higher you jump from the
  higher the damage". All numbers in src/config/slamFeel.js: damage x (1 + 0.007 per px of drop past 30 px), max x3,
  blast 25% wider at x2, BIG landing from x1.8. The drop is measured from the top of the leap to the landing, so a leap
  off a roof or ledge counts. Covers Rurik's Leap Smash + Oryn's Meteor Drop (combat/Skills.js plunge) and Vexa's
  Falling Viper (combat/Rogue.js dive). Base damage up: Leap Smash 26 -> 38, Meteor Drop 22 -> 30. In tests: hop ~27,
  full jump ~41, double jump ~59. New ChatGPT art assets/fx/slam-quake-strip.png (raw art/slam-fx/, cut by
  tools/cut-slam-fx.py): floor heaving, dust and stone wall thrown both ways; played by effects/SlamFX.js, a second
  wider copy on a big drop. Shake, rumble, rocks and dust grow with the drop too. No pale crater slab.
- 27 December 2026 (cloud, thread "Fix the ugly level 1 rooftops"). On main (Nick "push all"),
  not on itch. Nick: "the chimney is floating, the falls are unclear, the roofs look bad" (Burning
  Roofs). Cause: roof_house.png is painted as a trapezoid narrowing to the ridge, so the walkable top's back corners
  and the third chimney stood over the sky. tools/square-roof-house.py widens each row of the slope so the gable edges
  run straight (roof_house.png rewritten in place; run it again after any re-cut with tools/cut-roof-house.py).
  TerrainView: chimney contact shadow + soot now drawn over the roof painting (was hidden behind it), seam down the
  split roof closed (halves overlap 2 px), gap paintings (roof_gap) darkened at the sides and top so their painted
  roofs don't read as more roof, and boards/beams over a cellar no longer hang dark end-shade posts down to the floor
  (shadeEnds frontH). Shots: /mnt/project-files/roofs-dec27/.
- 25 December 2026 (cloud, thread "Clean black outline off Brother Cinder"). Branch claude/project-thread-2ev17h,
  not on main yet. Nick: "brother cinder also has lots of black around his outline". All 31 penitent strips
  (Brother Cinder is a penitent) re-keyed to RGBA by tools/rekey-dark-halo.py: ChatGPT's soft dark glow round the
  figure fades out instead of being cut solid, and the closed-off black pockets (arm/body, chain/leg gaps) are cleared.
  No blur or erosion, so the art is as sharp as before. Throat strip run with --no-pockets (its neck-stump gore is
  painted black). The importer keeps the soft alpha only for kinds in SOFT_EDGE (data/enemyStrips.js). To do the same
  for another enemy: run the tool over his strips, check them on a red background, add him to SOFT_EDGE.
- 25 December 2026 (cloud, thread "Improve enemy looks and animations"). On main (Nick "push all"), not on
  itch. Nick's enemy plan, phases 1 and 2 (doc https://claude.ai/artifact/Unmo2WBovYY5ZFG9r2ombs). CODE (view only,
  online sim untouched): enemies taunt when they first see a hero and now and then while waiting (SpriteEnemyView.taunting),
  flinch and lean away from an execution nearby (shaken / watchExecutions), hit lean overshoots; stalker and ghoul can be
  dyed (red-clothed kinds can't: their blood turns blue). ART: ChatGPT idle/taunt/hurt/knock-down strips listed in
  LIFE_DRAWN (data/enemyStrips.js), built by tools/build-enemy-strip.py (cell 0 = his old stance, new poses scaled to it).
  Raws in /mnt/project-files/enemy-strategy/raw/. All seven first foes done (LIFE_DRAWN); gladiator
  recoil (RECOIL_DRAWN, centres = hip centre per cell); penitent + gladiator 8-pose swings (FULL_SWINGS; gladiator
  atk1 needs --part 1150 1501, new poses --grow 0.8-0.9 to match). PHASE 3 (Nick "go", 25 Dec):
  all 11 newer foes (wagonmaster, overseer, hornblower, woodsman, executioner, siegeguard, stonebreaker, warden5,
  ironclad, bowman, arbalest) now have idle/taunt/hurt/knock (LIFE_DRAWN) + recoil (RECOIL_DRAWN), 55 ChatGPT strips,
  prompts docs/enemy-life-art-prompts.md. Archers painted on magenta: build with --bg magenta, then
  tools/archers/key-magenta.py with their walk as TONE; code sets bg:'magenta' on their life/recoil strips.
- 25 December 2026 (cloud, thread "Fix Rurik's swings and walk"). On main (Nick "push all"), not on itch. Nick: "Ruriks
  sword swing with his default starter sword is atrociously bad, the swing when he gets graveoath is better". The starter
  sword now swings the same ten poses with the same timing (sheet `rurik-ulric-swingV5`, one PHASES table for both swords
  in src/data/rurikCombo.js). ChatGPT painted a plain steel longsword (art/rurik-poses/v5-steel/sword.png), it was laid on
  the blade line of each Graveoath pose (tools/rurik-poses/steel-guides.py) and ChatGPT painted each one over
  (v5-steel/prompt.txt). Rebuild both sheets with tools/rurik-poses/bake-v5.sh. `rurik-ulric-swingV4` is gone.
  His ready stance with the starter sword is repainted to match (`rurik-ulric-idleHD`), so he no longer changes size,
  sword and grip when a swing starts.
- 25 December 2026 (cloud, thread "Fix character select from in-game"). Nick: "the character select doesnt work from
  within game". On a controller, pause > Character Select opened the select screen on the same frame as the (A) that
  chose it, and the new screen took that held A as "pick this hero", dropping you straight back into the level. Fix in
  core/InputManager.js: a pad button already held when an InputManager is made is not a press until let go (padPrev is
  seeded from padState()). Also PauseMenu.show() clears `leaving` (the menu is built once and kept, so the last run's
  Character Select / Quit stayed set). Test: tests/held-button-test.js.
- 25 December 2026 (cloud, thread "Upgrade both archers' art and outlines"). Nick: "both archers need an upgrade to
  their art, and outlines". The Ashen Bowman's 5 fighting strips (walk, react, atk1 kick, atk2 flat shot, heavy sky shot)
  and the Arbalester's 6 (walk, react, atk1 bash, atk2 shot, heavy windlass, special kneeling shot) repainted by ChatGPT
  from the old strips (EDIT mode, same poses), sharper, lit, solid dark outline, on magenta. Raws art/archers/raw/, refs
  art/archers/refs/; cut with tools/archers/key-magenta.py RAW OUT [TONE] (keys magenta, un-blends the pink rim, TONE
  scales colours to the walk so one strip doesn't come back lighter). Strips flagged bg 'magenta' in data/enemyStrips.js;
  both cut at ENEMY_HD 1.25 (BootScene). Fixed on the way: the old "black pockets" pass had punched holes through their
  arms/chests and left a solid black fill inside the bow on the flat shot. Their fear/fly/finisher sets are still the old art.
- 25 December 2026 (cloud, thread "Build quick tutorials for each hero"). Nick: a comprehensive, not overbearing, slick and
  quick tutorial for each hero, on the start menu, including moves not unlocked yet (Rurik's fireball). TRAINING is now on
  the title's main menu (and still under SETTINGS): pick a hero, then THE TRAINING YARD (data/stagePractice.js). Each
  hero's lessons (data/tutorial.js) run in three chapters, THE BASICS / SPECIALS / ADVANCED, each opened by a banner
  across the screen (view/TutorialCard.js). ADVANCED teaches the Firebolt (earned with Graveoath in level 1) and the
  skill tree's moves: a lesson's `skills` nodes are lent for that lesson only (skills.js statsWithNodes, swapped once the
  hero is idle so a lent move never loses its node mid-swing), and after the last lesson free practice keeps them all.
  The card's key caps press themselves in turn (a held cap stays down), shows the chapter count, and an orange tag says
  where an ADVANCED move is earned. D-pad left / X skips a lesson; HELD it skips the chapter. tests/tutorial-test.js
  plays every lesson of every hero, incl. the lent ones.
- 24 December 2026 (cloud, thread "Fix Rurik's swings and walk"). On main (Nick "push"), not on itch. Nick: "take
  over chat gpt codex its on to something with ruriks swing but its messing up the art". Codex's eight-frame greatsword
  motion (art/rurik-poses/v5/codex-swing-*.png) repainted by ChatGPT as Rurik himself with the Graveoath, one picture per
  pose, plus two poses for the side-to-side cuts: sheet `swingV5` (10 poses, 760x640). X sweeps flat across him, X X
  sweeps back, X X X lifts, holds at the top and comes straight down into the floor. Hands never swap (far hand at the
  guard, near hand at the pommel, as in his stance). Rebuild with tools/rurik-poses/bake-v5.sh (its cutter keeps the pale
  steel edge the old one ate). The fire trail lies flat on the side cuts (FLAT_CUTS) and no longer bunches into a seam on
  a held pose (view/PaintedSmear.js). Left: Y and the jump attack are untouched.
- 24 December 2026 (cloud, thread "Deep visual pass for AAA look"). Nick picked items 1, 3 to 10, S9, S10 and S12 from
  the visual review, then "make the game bug check and optimise so it runs smooth as butter". View code only: the
  60-tick simulation is untouched. SMOOTH: core view/SmoothMotion.js draws everyone between two ticks on screens faster
  than 60 Hz (idle at exactly 60). CAMERA: effects/CameraFX.js (weighty shake and punch; keep `shake(px, frames)`). HITS:
  HitFlash.js (light from the blow's side, no solid white, no strobe) and effects/ImpactLayers.js. AIR: LivingFog.js (per-theme
  `clear`). FLOORS: floorDepth.js squeezes the paving with distance; StageView.softGroundEdge melts the wood's mud up
  over the painting. REPEATS: placeNoise.js varies baskets and torches; AscentPlates.js cross-fades scenes. SPEED:
  ViewCull.js draws only what the camera sees (`?nocull`; a Graphics opts in with `span`), FootContact and SpriteCut warm
  up during loading, wideTiles.js stops Phaser sending a full-level picture per tiled strip. RULE: name a piece of a
  picture with texPiece.js, never `tex.add` alone: Phaser makes the first piece the picture's default (it turned the
  hanged dead into a smear on a retry). Hounds' lost black fur: tools/fill-hound-fur.py, coat HOUND_COAT in
  data/levelArt.js. tools/campaign-sweep.js plays again (story button, held scenes, obstacles).
  Ash and embers hang in the world, not on the glass (adrift.js). A TileSprite's `.texture` is its own blank canvas: read
  `.displayTexture`. FULLER SWINGS: a foe listed in FULL_SWINGS (data/enemyStrips.js) wears 8-pose swing1/swing2/smash and
  a 3-pose hurt strip as each is painted (prompts: docs/enemy-full-swing-art-prompts.md); the old strips stay the fallback.
  Painted so far (2026-12-24): grunt, ghoul, butcher, brute (`berserker`) all three swings; stalker swing1/swing2 (his heavy is a leap); the bowman
  is left as is. Built with tools/build-full-swing.py. LEVEL 5 YARD: rack, tent, war banner = stageGates.js `decor` (tools/cut-yard-kit.py).
  Quick flashes of light: effects/lightFlash.js, never a flat `add.circle`.
  ITCH SIZE: a dry run of build-release.py gave 1002 files / 554 MB (limits 1000 / 500). assets/fx is packed now (about 950 files,
  not re-run); the size still has to come down by about 55 MB before the next upload.
- 24 December 2026 (cloud, thread "Lay spilled guts flat on ground"). Nick: cut bodies "still look blocky and standing
  up". A standing picture tipped over is as tall as he was deep, so once a half cut across him (waist, perch, both
  diagonals, legs) is down it now slumps into the same half of his painted LYING pose (effects/LyingHalf.js, torn ragged
  at the cut; SpriteCut.goDown/stepLain do the swap over 9 frames and slide the halves apart). Weapons stay whole with
  the half whose hand held them; the guts hang from the wound at floor level. A new lying pose painted head-RIGHT must be
  listed in LIES_HEAD_RIGHT (data/ragdollGear.js), which also replaces the ragdoll's old thickness guess (it had the
  penitent, arbalest, one-armed grunt and stalker back to front). The headsman's react pose 5 was a standing
  pose (he died on his feet): ChatGPT painted him a proper one (art/headsman-lying/source.png, fitted by fit.py). His
  pose 4 (knocked through the air) is still a crouch. Test: tests/lying-half-test.js.
- 27 December 2026 (cloud, thread "Make damage harder and easier to read"). Nick: "make the game much harder, im about
  to add items that will help, 3 hits and dead". config/damageFeel.js `lethalHits` (on, hits 3, mercy 40 frames):
  every clean enemy blow or arrow on a hero takes maxHealth/3 whatever the move (CombatSystem hero branch), then 40
  frames untouchable (breakGuard) so a flurry can't take all three at once. Off in the practice yard (world.practice,
  set in ArenaScene). Last stand turned off (it made it four). Traps, fire, falls keep their own shares. logic-test
  turns lethalHits off (it measures the older damage); tests/vitality-test.js covers three hits.
- 25 December 2026 (cloud, same thread, "Make damage harder and easier to read"). Nick: "more difficult, still too much
  HP ... clear when you take damage or are low ... looks hurt like the old school doom games". config/damageFeel.js
  `incoming` 1.4 (enemy blows/arrows on heroes, traps unchanged), rally share 0.5, string floor 0.7. HURT PORTRAIT by
  the bars: assets/ui/hud-hurt.webp (ChatGPT chat "Create HUD Portrait Sheet", raw sheets art/hurt-portraits/, cut by
  tools/cut-hurt-portraits.py), 5 faces per hero by health (portrait.stages), a blow shows the next face + red wash.
  Health fill turns gold under 50%, red under 25%, quarter marks. view/VitalityFX.js afterViews: under 40% the hero
  breathes hard, hunches, winces; under 30% blood drops at his feet (floor only, nothing on his body); colour drains
  (postGrade `drain`) and sound goes muffled (low-pass on the master) near death.
- 24 December 2026 (cloud, thread "Make taking damage strategic and fun"). Nick: "improve when main characters take
  hits and damage, as well as the health and magic bar ... challenging, rewarding, fun ... more strategic". New
  combat/Vitality.js, every number in config/damageFeel.js: WIN IT BACK (60% of each blow stays on the health bar as a
  dark red chunk, f.rally; clean hits/kills win it back; drains after 3 s), BREAK FREE (in hitstun/guard break, hold
  BLOCK + press ATTACK: men round him knocked down, half his magic, 0.5 s untouchable; never kills), MAGIC FROM FIGHTING
  (hits 4%, kills 8%, parries 15% of max magic; Oryn x0.4), HIT TIERS (light blows shorter stun, heavy longer + push; a
  string of blows hurts 12% less each, floor 60%), LAST STAND (once per checkpoint a killing blow leaves 1 health;
  reset in Stage.enterSection/restore). HUD: red chunk layer, bars jolt + flash white, magic notches at spell / break
  free cost, fill glows once the spell is affordable. view/VitalityFX.js: low-health red edges + live Web Audio
  heartbeat (no sound file), big-hit edge flash, break-free painted burst. Director fix: the approach timeout no longer
  takes a token the tick a swing starts. logic-test turns mana-from-fighting off (spell-cost sums). Test:
  tests/vitality-test.js.
- 24 December 2026 (cloud, thread "Plant characters' feet on the ground"). Nick: "how can we make the feet feel
  planted in the grounds of the game", then "go on all". view/footPrint.js finds each pose's boots from its pixels;
  view/FootContact.js (tuning in FEET) puts a dark spot under each planted boot, nudges a walk/idle pose's sole onto the
  ground line (at most 5 px, never Rurik), emits scene event 'footfall' {x, z, foot, heavy, surface, floor, man} (the
  boot dust in view/LevelAir.js listens), splashes in water, prints in mud/snow/blood (Gore.splat reports blood via
  gore.onStain), embers near fire, a lip of the real ground colour over boots on mud/water/snow, a settle squash on each
  landing foot, and a thud + tiny shake for big men. Enemy and Vexa walks are now played over the ground covered, one
  cycle per measured stride (walkStride; flee runs x1.4). Rurik's walk untouched. ?nofeet turns it off. Test:
  tests/foot-contact-test.js.
- 23 December 2026 (cloud, thread "Stop fire sound during scenes"). Nick: "the fire sound keeps playing during this
  scene ... the burning sound from the background of the village". The arena keeps updating behind the Black Keep
  cutaway, the epilogue and the father/son painted stills, so core/FireAmbience.js's village bed played on. It now
  fades to silence while `leaving`, `cutawayOn`, `birthrightActive` or the 'Birthright' still scene is up (was 30% under
  the church farewell); LevelAmbience rain/river also go silent under `cutawayOn`. Test in tests/ambience-test.js.
- 23 December 2026 (cloud, thread "Fix line across the sky"). Nick: "theres a line in the sky" (level 1, camera up on the
  roofs). Cause: StageView's per-section darkness (black rectangles, `mood` 0.15, depth floor+3, over sky, smoke and back
  wall) began at world y -40, so its hard top edge showed across the sky whenever the camera climbed (the new sharpen made
  it plainer). Now it starts at y -2000 (DARK_TOP), above anything the camera shows, in every level. Checked in-game in
  the market square and roofs with the camera forced up: no step left in the sky.
- 23 December 2026 (cloud, thread "Clean up menus for real players"). Nick: "ready for real gamers ... hide the test
  mode and all the directors cut stuff behind a cheat code ... a b a x a b b". Players now see SETTINGS with only
  PRACTICE, RESET HERO LEVEL and BACK. On the title's MAIN menu, the gamepad code A B A X A B B (config/testMode.js
  DEV_CODE, core/CheatCode.js, TitleScene.readCode) shows "DEVELOPER MODES UNLOCKED" and brings back TEST MODE and the
  Director's Cut builds in SETTINGS, the F8 TEST SCENES button, SHIFT+F9 and the F2 overlay (DEV.on, remembered on
  that computer; the code again hides them). ?test=1 still unlocks. A pad A / X on the main menu waits 0.26 s in case it
  starts the code; keys and clicks don't wait. Nick ("remove these unhelpful fluff"): the controls hint lines are gone
  from the title, hero select, pause menu and online menu (build time too); pause subtitle now THE OATHKEEPERS.
  New test: tests/dev-code-test.js. Not checked in-game by Claude.
- 23 December 2026 (cloud, thread "Add Mage's hammer to character select"). Nick: "fix the mages art in character select
  to have his weapon, and we need a name for his electric battlehammer". The hammer is named THUNDERMAUL (Nick's pick).
  ChatGPT repainted assets/ui/hero-mage-hd.png (standing figure) and Oryn's bust (original in project files
  select-box-art/originals/portrait-oryn.png, old one kept as portrait-oryn-old-staff.png) with it; bust re-cut by
  tools/cut-select-art.py (mage crop dx -60 so the hammer head shows). Select blurb names the Thundermaul.
  Same day Rurik's select figure + bust repainted with the Graveoath (old bust kept as portrait-rurik-old-sword.png,
  warrior crop dx -60).
- 23 December 2026 (cloud, thread "Improve graphics without new art"). Nick: "go on all" (the other nine ideas). All code:
  - view/LevelLight.js: each level's own light on everyone (AIR numbers per theme), a thin rim, wet sheen in the rain.
    Skin keeps its paint (his face went grey in the first try). ?nolight turns it off.
  - view/LevelAir.js: floor light under braziers and fires, light shafts and dust (mine, keep), dust off boots in the
    floor's own colour (GROUND), far backdrop and front strip a touch soft, a light on heavy blows. ?noair turns it off.
  - view/postGrade.js: heat shimmer over fires and a small ripple out from heavy blows (no pause added).
  - effects/SpriteCut.js, view/Ragdoll.js: tumbling cut pieces are drawn smooth, not jagged (heroes already were).
  - tests/level-air-test.js.
- 22 December 2026 (cloud, thread "Improve graphics without new art"). Nick picked three no-new-art upgrades ("go"):
  (1) cast shadows and (2) reflections, both view/GroundCopies.js: copies of each man's current frame, laid flat away from
  the nearest fire (FireLight.lightAt now also gives dx/dz) or the level's sky (SKY_SHADOW), and mirrored in the painted
  streams, the ford, puddles (cut to their outlines, TerrainView.waterShapes) and faintly on wet ground (WET: wood, keep).
  On a ledge the shadow shortens near the front edge. (3) postGrade.js: contrast-adaptive sharpen (SHARPEN 0.5) + a hair
  of grain against banding. ?noground turns off 1-2, ?nofx the grade and sharpen. Checked in-game in the cloud in levels
  1, 2, 4, 6; not levels 3 and 5, and not frame rate on a real graphics card. New test: tests/ground-copies-test.js.
- 21 December 2026 (cloud, thread "Improve graphics without new art"). Nick: "remove this art its terrible" (the dead
  woman with the spilled turnip basket, third figure of assets/env/bodies.png). NpcView.drawBodies now skips her and her
  dried blood in every level (7 spots); the other five fallen villagers stay. Not checked in-game by Claude.
- 21 December 2026 (cloud, thread "Repaint the Mage's rising rock finisher"). Nick: "the mages X finnisher the rock that
  comes from the ground needs way better art" (IMPALING SPIRES). It used the spiked wall's slab squeezed thin and
  stretched tall, a code-drawn line for the floor crack and flat blood rectangles. New ChatGPT art (art/spire-finisher/,
  cut by tools/cut-spire-art.py, FX_STRIPS magespire/spirechunks/spirefissure/spireblood): 4 black basalt spires with
  ember cracks bursting from a collar of upheaved slabs, 12 basalt pieces for the shatter rubble, 3 torn ember-lit floor
  cracks, 6 painted blood runs. Nick then: "i like it spiky but high quality and resolution": spires repainted bristling
  with thorns, two per 1024x1536 portrait (rs-spiky-a/b, ~1450 px tall each), imported at 900 px. MageFX.spire: the collar pops out of the floor and the shaft drives up out of it (cropped
  from the tip down, never stretched), blood runs uncovered down the stone; spireFissure lays the painted crack from
  the staff to the runner, tearing open; spireShatter throws the painted pieces (MageFX.chip; Gore.spawn takes `frame`).
  Timing unchanged. Not checked in-game by Claude (cloud headless ran out of memory booting).
- 20 December 2026 (cloud, thread "Strengthen the Mage's force push"). Nick: "mages force push basic needs to be
  stronger, also the delay between force pushes needs to be shortened". characters.js mage kit.force: tap push damage
  7 -> 12, reach 190 -> 225, cone 70 -> 80 deg, throw 640/260 -> 840/310, brute shove 260 -> 400 (stagger 34 -> 40),
  cooldown 90 -> 45 frames (1.5 s -> 0.75 s). Full-charge multipliers trimmed a touch (2.2/1.6/1.3 -> 2.0/1.45/1.25)
  so the held push still stands out without going absurd. Brutes (160+ health) still only stagger on a tap.
- 20 December 2026 (cloud, thread "Make the felled pine stump solid"). Nick: "you can walk through the tree" (Gallows Wood
  notched pine's stump). Once chopped, a pine prop was `broken` so Stage.solidAt let everyone through its stump. Now
  Stage.pineFoot gives both notched pines (stream x700, convoy x6980) a solid box standing and chopped: the painted
  trunk's width (53 px on the notch side, 40 behind, 14 deep), stump 118 tall (a jump clears it). Walkers edge round
  it like other props. New logic test; Nick said push without running npm test.
- 20 December 2026 (cloud, thread "Smash in dead enemies' heads"). Nick: "make this guy's head smashed in, more brutal".
  SKULL CRUSHED (headPop) no longer pops the head off whole. On the 15 kinds with a painted kneel + EXECUTION_HEAD
  outline, the blow drives him to his knees (SpriteEnemyView.crushKneel), his own head pixels are squashed into his
  shoulders with a torn crater (meat, brain, skull splinters, blood down the face: effects/HeadCrush.js, code-only on
  his painted pixels, same sharpness), he kneels ~1 s pumping blood then folds over limp and lies with it stove in
  (Gore.crushKill, SpriteCut.crushOnto). Mage sentence headPop crushes the kneeling man the same way. Kinds without a
  kneel: the head bursts into torn lumps of its own picture (Gore.burstHead, SpriteCut.burst). Bone-crack + crunch sfx
  and camera punch. More skull crushes: blunt 4/7/9 (none 0.5), cleave high 2 / else 0.5, slash high+hard 1.5,
  crush 3 (Fatality.js). Overhead chop still always halfV. Not checked in-game by Claude (Nick testing himself).
- 18 December 2026 (cloud, thread "Fix dialogue text overflowing boxes"). Nick: "all the words dont fit the boxes ... KEEP IT SHARP".
  view/DialogueBox.js: one text size per box (full 13, compact 11; only past 5 / 4 rows a size smaller, never under
  12 / 10) and the box grows TALLER to fit instead of shrinking words to 9 px or spilling over the frame. The painted
  frame is cut at run time for that exact height and render scale (frameTexture: corners/gem/band kept whole, plain
  runs tiled, halving downscale) from assets/ui/dialogue/frame-<side>.png (cropped 0.6x of docs/art/dialogue-box/);
  the 4 pre-cut PNGs and tools/build-dialogue-frames.py are gone. Controls hint drops to its own row at the foot when
  a long name (THE HOUNDMASTER, KING VAURATH...) would run into it. Bottom-edge boxes (cutaways, epilogue) grow upward.
  Checked all 303 story lines (561 box views) in Chromium with the real fonts: no overflow, no name/hint overlap.
- 18 December 2026 (cloud, thread "Tailor the story and fix inconsistencies"). BRANCH claude/project-thread-vamgyx, NOT on main yet (ask Nick).
  Code-only fixes from the inconsistency sweep (https://claude.ai/artifact/UjXqDisFFJNVmj4mjP5ggi). Sword is GRAVEOATH
  everywhere (select, skills, callouts); Rurik's card "THE KING'S SON"; settings title "The Oathkeepers"; style SSS
  word OATHKEEPER; every "Oath Keepers" -> "Oathkeepers"; objective "Kill King Vaurath". Convoy outcome remembered:
  level 3 daylight line and king scene II pick their line by saved:convoy (CutawayScene beats take if/unless, ArenaScene
  savedCheck()). Hilde speaks when freed; level 4 opener no longer re-reveals the Keep; Vincent's arrest explained;
  Kings' Root = the murdered royal house. CONTROLS: D-pad left / X is the one story button (tap next, hold 0.6 s skip,
  Story.js SKIP_HOLD_FRAMES), also next in cutaways + epilogue; gamepad padRight unbound so D-pad right is GRAB only;
  N still next on keys. Cell-door hint names E / D-pad up. Heroes tinted to the section's prop light, half way to
  plain (SpriteFighterView.heroLight). Muster Hall shield line on a 58 px slant from spawn. Hanged dead body 165.
  Not done (needs art): box ledges, cart wreck, soft big enemies, greatsword combo poses. Green lantern poles in cloud
  shots were a shot-tool artefact (it blocked env/gates/brazier.png), not a game bug.
- 18 December 2026 (cloud, thread "Overhaul blocking and parrying feel"). BRANCH claude/project-thread-ouipww, NOT on main yet (ask Nick).
- 18 December 2026 (cloud, thread "Overhaul blocking and parrying feel"). ON MAIN (f43fe48 + polish, Nick "do it"). Not on itch.
  Block/parry/riposte/guard-break overhaul. ALL tuning in src/config/guardFeel.js (ms/px, ticks made once at load).
  Sim: parry window 150 ms (9 ticks; Vexa 165), whiff 165 ms; parry hitstop 110 ms, block 45, guard break 100,
  guard kick = the kick's own freeze + 50 ms (guardKickExtraMs); parry knockback 150 -> 70 px/s; riposte window 800 ms + a lunge (entities/fighterStates.js
  riposteLunge) when the parried man stands past reach; crowd: CombatDirector.turnLost() blocks the next man's
  tag-in 700 ms and the other holder's swing 350 ms; block-to-counter: attack/heavy/kick pressed during the jar is
  kept (Controller.keep) and fires as the guard drops; multi-hit safety: a jolt (boss/armoured) jar is capped at
  130 ms and after 90 ms of any jar a roll or fresh tap (parry) gets out; hero block slides 12-18 px.
  View: view/GuardFX.js (canvas-painted streak sparks, dust, clash star, crescent ring, shards, splinters, glints
  at 3x res; camera kicks applied on followupdate; zoom pulses; red wash; stun stars; Mage standing ward with
  cracks; unblockable crimson glint + chime on attackStart), view/GuardPose.js (hero brace/strain/parry rim/reel/
  riposte gold rim via preFX glow; used by StripHeroView AND SpriteFighterView, which is Rurik's), enemy guard
  cool tint + shudder + punish tint in SpriteEnemyView, Recoil.js chest-open leans up. HUD stamina bar throbs when
  guarding under 30%. Sounds: 7 code-made wavs (tools/sfx-gen/guard.js) layered with Nick's recordings; +7 files
  for the itch build (was 976). Test: tests/guard-feel-test.js. ArenaScene.guardClash removed (GuardFX owns it).
  Polish pass: gamepad rumble per moment (GUARD.rumble), riposte kill slow-mo beat, red edge vignette pulse while a
  hero guards under 15% stamina (dangerBelow), Mage ward cracks thicker and kept inside the ward.
  2026-12-19 Nick playtest: a hero's guard now holds 3 blows in a row and breaks on the 4th whatever his stamina
  (GUARD.playerGuardHits, guardLeft()); the riposte after a parry kills outright except bosses / big men
  (riposteKills, GUARD.riposteKill); effects toned down; ChatGPT-painted hit-spark animations (block/parry, 6 frames)
  + steel shards, dust, splinter, stun star in ONE atlas assets/fx/guard-fx-atlas.png (tools/cut-guard-fx.py,
  GUARD_ATLAS in view/GuardFX.js, drawn with normal blend); 5 guard sounds now real CC0 recordings
  (tools/sfx-gen/guard-recorded.py, Still North Media weapon impacts). Branch claude/project-thread-ouipww, awaiting Nick.
- 18 December 2026 (cloud, thread "Save itch build-script fix to main", Nick "push"). ON MAIN. ITCH IS UP TO DATE with
  main 8e259d9 (upload 21565703, 976 files / 461 MB). The PC's release-copy patch to tools/build-release.py
  (Documents\ba-release-8e259d9) is now on main, so the next build fits without re-patching: PACKS 'env' also packs
  assets/env/village, gates, keep, gallows, props2; and strip_webp() saves already see-through character strips
  (the finisher poses: impaled, throat, scruff, fly) as lossy WebP with exact alpha instead of lossless (they were
  125 MB). First try without it was 1148 files / 556 MB. If a build goes over again: add folders to PACKS.
- 18 December 2026 (cloud, thread "Upgrade enemy AI to tactical brawler"). BRANCH claude/project-thread-ej878j, NOT on main yet (ask Nick).
  Enemy AI rebuilt as a group: new src/ai/ (aiProfiles.js = every tuning number, ms, per archetype + DIRECTOR;
  CombatDirector.js = attack tokens, max 2 melee men per hero, 320 ms gap between two men's swing starts, co-op
  aggro split; EnemyFSM.js = explicit brain states SPAWN/IDLE/REPOSITION/FLANK/APPROACH_SLOT/WINDUP/ATTACK/RECOVER/
  STAGGERED/GRABBED/KNOCKED_DOWN/EXECUTABLE, the body states are only READ from the fighter FSM). World.director
  ticks first each tick. Waiting men hold a ring at mid-range, strafe, feint, flank; holders take a left/right slot
  chosen once per token; soft separation steering. Berserker-profile kinds get +150 ms heavy wind-up/+250 ms
  recovery at load (installProfiles). Bowman/Arbalest back away when a hero closes in (kick only when cornered or
  right on them). Hounds bite only with a token (WoodTraps pack turns still apply on top). Houndmaster backs off
  when closed on, then fights. Timers are ticks (fixed 60 Hz lockstep for online); config is ms, converted once.
  Test: tests/combat-director-test.js. logic-test ascent bombardment test now pins the hero (enemies knock him about more).
  tests/npc-talk-test.js was already failing on main 5dbd447 (Hale's road talk removed), not from this work.
- 17 December 2026 (cloud, thread "Remove the blacksmith standing by Rurik", Nick "push"). ON MAIN, not on itch.
  Nick: "this dude's not really needed", picked "off the road only". Hale the smith no longer waits on the road at
  the start of level 1 (his road talk beat 'hale' removed); he starts 'gathered' at the church (new npc field
  startState in Story.js), still helps carry the king in, and his Ilse line moved into his gateTalk lines.
- 16 December 2026 (cloud, same thread). BRANCH claude/project-thread-9rx1ir, NOT on main yet (ask Nick).
  OATHKEEPER BURNS (Nick: "enchanted in fire", "well implemented"; approved preview
  /mnt/project-files/fathers-broadsword/fire/fire-preview-2.gif): normally a shimmer (molten
  knotwork, small wisps, embers), a full blaze for ~1 s after a cast (states cast/wrath/kingsfire).
  view/BladeFire.js draws it on the ulricOath sprite only (the old sword before level 1's handoff
  stays plain). Data: src/data/bladeFire.js + <sheet>-fire.png per ulricOath sheet, both baked by
  tools/greatsword/fire/bake-blade-fire.py (re-run after ANY Rurik ulricOath sheet changes);
  flame strip/ember/light: tools/greatsword/fire/bake-flame-strip.py -> assets/fx/blade-*.png.
  Loaded in BootScene (preloadBladeFire/installBladeFire). Test: tests/blade-fire-test.js.
- 16 December 2026 (cloud, thread "Remake barrels and tables to fit the game", Nick "push all" 12-17). ON MAIN, not on itch.
  Nick: barrels (esp. rolling) and tables "look cheap", then "no roll, just cool satisfying breaks". Barrels no longer tip
  and roll (Stage.knockAbout/updateTumble and StageView.syncTumble removed; a light blow cracks one where it stands).
  All barrels repainted in ChatGPT in the streets' HD-pixel style: assets/env/props2/barrels3.png (8 kinds),
  barrels3_wreck.png (what each leaves), barrel_bits.png (staves, hoops, lids, splinters, rope/tap/charred/mossy/tar
  bits); old barrels.png/barrels2.png deleted; PROP_LOOKS barrel shapes updated. Breaks: painted flash, the barrel's own
  pieces fly in its light (StageView.barrelPieces), hoops clang, a charred barrel smokes and throws embers, painting
  shards lie 7 s.
  Follow-up (12-17, Nick "push", ON MAIN, not on itch): trestle/stall/rack/hand cart repainted to match (props2/furniture2.png, whole +
  smashed `-broken`), PROP_LOOKS shapes updated, square's sacks moved off the wider cart; barrels burst a painted
  ale/water/tar splash and leave a pool that soaks away (props2/liquids.png, PropShatter.gush).
- 15 December 2026 (cloud, thread "Give Rurik his father's giant broadsword", Nick "push all"). ON MAIN, not on itch.
  After the level 1 handoff (campaign flag `oathkeeper`, sprite key `ulricOath`) Rurik carries his father's greatsword,
  design 3 (art/greatsword/master-sword3-full.png; Nick picked it from sword-gothic-designs.png). Every finished move
  repainted with it via ChatGPT edits (tools/greatsword/*: runner, register, detect, finalize/heavy sheets): idle,
  strut (sword on the shoulder, rurik-ulricOath-walk2-strut.png 696x600), sprint, air, block, hurt, new Sparta kick
  (ulricOath kick phases in spriteStrips), cleave/launcher/thrust/leapsmash on 760x700 `-gs` sheets (cleave and
  launcher shrunk 0.8 so he never jumps in size). `?greatsword` URL forces the flag for previews.
  Still old two-hand sword art: combo V3 swings, walkU/D/UD/DD, slash, charge, cast, rolls, finishers; name/lore still
  "Oathkeeper".
- 14 December 2026 (cloud, same thread). ON MAIN (Nick "push" 12-14), not on itch.
  Nick: the spire's lantern and barrel "don't match the lighting of the scene". Keep fire rooms (cells, crucible, mill,
  spire) now have a section `propLight: FIRE_ROOM` (stageKeep.js): crates/barrels/carts tint to it (propGround.propLight
  `own` arg) and lantern posts there take its tint with their halo warmed (LanternView). Spire banners tinted to the fire.
- 18 December 2026 (cloud, thread "Find outdated art across the game", Nick "push all update itch after"). ON MAIN.
  All 11 newer foes now have thrown/grabbed (GRAB_DRAWN) AND impaled + throat-cut (FINISH_DRAWN) strips, ChatGPT
  (chat "Create siege guard sprite strip"), keyed by tools/key-black-strip.py (dark cloaks/hoods at level 3-5), then
  2x AI-upscaled (tools/esrgan-upscale.py) so they are as sharp as the walk art. The old-art sweep list is done.
- 16-17 December 2026 (cloud, thread "Find outdated art across the game", Nick "push all"). ON MAIN, not on itch.
  Level 1 roofs: each big roof is one ChatGPT painting of a burning house (assets/env/village/roof_house.png, cut by
  tools/cut-roof-house.py; TerrainView.paintedRoof: slope = walkable top, eave + timbered wall = front; short roofs show
  the painting's two ends). Newer foes' thrown (`fly`) and grabbed (`scruff`) strips, ChatGPT: siege guard, bowman,
  crossbowman, stonebreaker, ironclad, warden (enemyStrips.js GRAB_DRAWN) + overseer fly; keyed to alpha by
  tools/key-black-strip.py. Still to do: overseer scruff, wagonmaster, hornblower, woodsman, hangman; then
  impaled/throat poses for all of them.
- 15 December 2026 (cloud, same thread, Nick "push all"). ON MAIN, not on itch.
  Boxy ledges, all ChatGPT art: TerrainView.ledgeKit draws a painted kit over raised rock blocks (coping lip,
  broken ends where the ground drops, rubble at the foot) from assets/env/<theme>/surf_ledge_*.png (keep, gates,
  mine) and surf_siege_*.png (the Ascent's battery rampart); cut with tools/cut-ledge-kit.py; `floorTop` in
  levelArt surfaces puts the lip on the front edge (mine, ascent). Level 6: Crucible Line buckets are painted
  crucibles on chains (drawCrucible, surf_crucible/surf_chain), Falling Span drops a painted hole (surf_chasm).
  Still to do: level 1 roofs (need a roof repaint), newer foes' thrown/throat/impaled poses.

- 14 December 2026 (cloud, thread "Find outdated art across the game", Nick "push"). ON MAIN, not on itch.
  Old-art fixes batch 1, all ChatGPT art: break debris painted (assets/env/props2/rubble.png -> deb-stone/iron/clod,
  Gore.paintedBit, StageView ironBits/chips, PropShatter) and tinted to each level (propGround.debrisTint); burst steam
  uses painted fx-smoke; rain rings are painted fx-splash (WoodWeather); challenge bell painted (keep + gallows
  prop_bell.png); Vexa's front kick and jump repainted (vexa-rogue-kick/jump.png, data/vexaArt.js, heroStrips rogue
  kick/jump/jumpStrip). Sweep report /mnt/project-files/old-art-sweep/. Still to do: box-shaped ledges (L1 roofs,
  L3 lift shaft, L4 battery, L5 gatehouse, L6 scaffold/crucible/falling span), newer foes' thrown/throat/impaled poses.

- 13-14 December 2026 (cloud, same thread). Gemini set ON MAIN d4a6703; ChatGPT repaint ON MAIN 12-14 (Nick "push"), not on itch.
  Seven burned-village
  banners hung on the Burning Spire's wall (level 6), ours last and apart for Rurik's "That one's ours" line
  (KeepView.drawBanners, levelArt keep pieces banner_*). First painted in Gemini, then REPAINTED IN CHATGPT 12-14 (Nick
  thought Gemini looked bad). Sheets in art/banners/chatgpt-sheet-*.png, cut by tools/cut-banners.py.

- 13 December 2026 (cloud, thread "Lay out the full story as a storyboard"). ON MAIN 36a715e (Nick "push"), not on itch.
  Nick wrote 41 notes on the storyboard page (https://claude.ai/artifact/Xidh4PgzbJY28mG6FgvZY8, notes saved in its db).
  Built: his rewritten lines in all six levels (data/stage*.js), the five king scenes (CutawayScene) and the epilogue;
  extra lines he called "nothing else" were cut (silent VOICE line where a beat must still play). Mira waits for her
  lines before running (WellRescue). Irvolino cries "AAGH! HELP!" and leaps/runs right toward the church (MillRescue).
  Hale names his daughter Ilse; the elder charge names Graveoath; the Chain Warden hints the Keep's forge makes Ashen.
  Bug fix: CutawayScene init() clears this.malgor (scene V crashed after an earlier king scene). Opening film
  assets/video/opening-cinematic.mp4 recut: road-home card, ends on THE OATHKEEPERS logo pulling back to the title.
  Still to do (art, PC/ChatGPT): forge stadium reveal with captives turned Ashen (level 6), village banners in the spire,
  journey stills fading at the oath ending, rescued-return names + better NPCs, Graveoath church picture, more Ilse payoff.

- 12 December 2026 (cloud, thread "Add crossbowmen and archers to every level"). NOT PUSHED yet (waits for Nick's "push").
  Nick: "add crossbowmen and archers in each level to mix things up". Every level now has both on the ground: level 5's
  Arbalester (`arbalest`, red line, piercing bolt, windlass) added to levels 1-4 and 6, and a NEW Ashen Bowman (`bowman`,
  data/bowmanEnemy.js, entities/Bowman.js) in all six. The bowman keeps his distance and either draws flat down the lane
  (pale glint while at full draw; blockable, parryable arrow, the painted 'arrow-fly') or, when you're off his line or
  now and then, draws up at the sky: Stage.loftArrows puts the painted landing mark down and three arrows fly from his bow
  and land on it (the hidden `bowShots` bombard hazard: no auto volleys, hurts heroes only). Up close he kicks. Art:
  ChatGPT strips walk/react/atk1 (kick)/atk2 (aimed shot)/heavy (sky shot), chat "Sprite Strip Clarification", prompts
  docs/bowman-art-prompts.md, raw copies in project files bowman-art/raw/ (game copies lightly sharpened to the
  Arbalester's level). The kneeling shot strip was refused by ChatGPT's filter, so he has none. Both foes' strips had
  black pockets between bow/crossbow and string; those pockets are now transparent (alpha) in the PNGs. Where they stand:
  tests/bowman-test.js checks every level has both. No fear/kneel/recoil strips for the bowman yet (fallbacks used).
- 8 December 2026 (cloud, thread "Fix Rurik shrinking when he runs"). NOT PUSHED yet (waits for Nick's "push"). Nick:
  "rurik shrinks when he runs too ... check all his potential shrinking moments". His painted swings (swingCrossV2/ReturnV2/
  ChopV2) are drawn bigger than every older HD sheet (all compiled at one scale), so stepping from a swing or his stance into
  a walk/sprint/jump/hit he shrank. data/spriteStrips.js RURIK_SHEET_GROW grows each older sheet from the feet by sheet
  (8%; sprint 12%), view/SpriteFighterView.js sheetGrow(), eased across pose changes; replaces the old idle-only grow.
  Grab/neck/throat cut/hold pairs/impale stay 1 (already swing-sized, and lined up with the man). The HD textures are 2x, so
  the grown sprite is still drawn below 1:1: no softening. Combo V3 sheets measured: same size as V2, left at 1. A NEW Rurik sheet is drawn as-is: measure it
  against swingCrossV2 and add it to the table. Before/after: /mnt/project-files/rurik-run-size/before-after.png.
- 8 December 2026 (cloud, thread "Redo Rurik's heavy broadsword swings", combo v3). NOT PUSHED until Nick says go. Nick: the
  swings "don't look real to physics" and are "out of sequence" (wind-up on one side, the next frame swinging from the
  other). New ChatGPT strips, six poses each, both swords: hit 1 a forehand sweep around his body (blade toward the viewer
  mid-swing), hit 2 the backhand sweep back, hit 3 a finisher down and across. Each strip ends on the next one's start;
  hits 2 and 3 use the previous hit's follow-through as their wind-up (data/rurikComboV3.js), so a chained combo never
  jumps the blade. HD-only sheets rurik-<key>-swingSweepV3/swingBackV3/swingFinishV3 (bake: tools/bake-rurik-swing.py with
  "strip": false). The V2 strips stay as fallback. The painted smear now vanishes the moment the pose leaves the cut.
- 8 December 2026 (cloud, thread "Fix undersized running villagers"). ON MAIN 7d0f5f3 (Nick "push all"). Nick: "small"
  (Joren leaping away from the hanging tree looked tiny). ChatGPT painted run poses smaller than the same person standing:
  Joren's run ~10-15%, the 16 folk sheets' run row (cells 4-9) ~6-25%. view/NpcView.js RUN_GROW grows a sheet's run cells
  from the feet when drawn (no art touched). Villagers, prisoners, Ansel, Nicholas measured fine. If a run sheet is
  repainted at the right size, drop its RUN_GROW entry.
- 7 December 2026 (cloud, thread "Make convoy horses solid for enemies"). ON MAIN (Nick "push all", 8 Dec).
  Nick: "add hit detection to the horses so enemies dont walk through it". Gallows Wood convoy: the wagon's team of horses
  is now its own solid block (WoodTraps team block from the wagon's harness, too tall to climb, gone when they bolt), and the
  smashed wreck stays solid (roof caved to TRAPS.wreck.top 112) instead of going see-through. Both blocks are `soft`:
  walkers edge round them; Enemy.goRound sends men and hounds round one end instead of shoving into them; a body thrown or
  knocked into them bounces back off (Fighter integrate `bounce`). Logic test "the convoy's horses and wagon are solid".
  Before/after: /mnt/project-files/convoy-horses-solid/before-after.jpg.

- 7 December 2026 (cloud, thread "Sharpen blurry props across the game"). ON MAIN 5d3f29e. Nick: lamp
  post, hay cart, stall and the convoy horses blurry; "scan the whole game". Full write-up docs/art-sharpness-audit.md.
  Things were blown up past their pixels (props2 sheets only 1024x683, horses ~160 px tall shown 2x, Black Keep halls
  1.5-1.8x, etc.). Fixed with Real-ESRGAN upscales (tools/esrgan-upscale.py; ONNX model made by tools/esrgan-pth2onnx.py,
  not in git): props2 sheets 2x (propArt `res`/`hd`), horse strip 3x in a 4x2 layout (HORSE.scale 0.36), stable master
  2x (frames 676x480), keep tiles + throne hall, gates inner wall, mine tunnel mouth, ford stream, roof gap, longhall,
  floor decals. Fire grates cut smooth at full size (GRATE_HD). All painted NPC/animal sprite sheets get an unsharp mask
  when cut (levelArt.js sharpenSheet). Still soft: big enemies (fixed 416x480 enemy frames). tools/sharpness-audit.mjs
  re-measures every level. If ChatGPT/Codex re-exports any of these PNGs at the old size, things shrink back to blurry
  (sizes are relative, so nothing breaks).

- 7 December 2026 (cloud, thread "Redo Rurik's heavy broadsword swings", follow-up). ON MAIN (Nick "push all"). Nick: the smear "does not coincide with
  the sword ... supposed to follow the sword but be attached to it". Every Rurik swing (combo, heavy, launcher, air, sunder)
  now drives the painted smear from blade landmarks (hilt/tip per pose in heroHdAssets swords: cleave, launcher, air added).
  After the cut, once the pose changes, the band folds into the blade in 3 frames (BladeTrail.leftAt). Light 1/2 and the
  launcher hold the strike pose into recovery. The faded afterimage sword is off for Rurik's painted swings. Steel-sword air
  slash (old main sheet, no landmarks) still uses the arc.
- 7 December 2026 (cloud, thread "Redo Rurik's heavy broadsword swings"). ON MAIN 85b7159 (Nick "push all") (built on top of
  the idle-size commit). Nick: still not happy with Rurik's swings; he swings a HEAVY BROADSWORD, and the smear art must be
  redone at a higher quality. (1) PAINTED SMEARS: ChatGPT painted two smear bands (assets/fx/smear/smear-gold.png for
  Oathkeeper, smear-steel.png for his old sword; raws in /mnt/project-files/rurik-heavy-swings/chatgpt-raw/, cut by
  tools/cut-smear-art.py). view/PaintedSmear.js bends the band along the blade's real path (a Phaser Rope whose vertices
  are written directly): combo cuts follow the blade landmarks pose to pose (BladeTrail.record keeps the path), every other
  swing (heavy, launcher, sunder, air, spin) follows its `smear` arc. Drawn twice: a dark mass (normal blend) under the
  additive painting. Rurik only (sprite key ulric*); enemies and Oryn keep the code-drawn Smear.js. WebGL only; the canvas
  renderer falls back to the old drawn smear. (2) WEIGHT: longer wind-ups (light1/2 5->8, light3 8->12, heavy 17->22,
  launcher 7->9, air 4->6 frames), more hit-stop and shake, recoveries a touch longer, chain/cancel windows shifted to
  match; damage raised (11/12/21/34) so his kill speed holds (the keep ally test needs it). (3) 2ND COMBO SWING REPAINTED:
  the old "return" cut swung the blade back behind him. New ChatGPT strip: the RISING CLEAVE (blade dragged low behind,
  held through the wind-up, ripped up through the man and over his head into the overhead chop), both swords. Baked by
  tools/bake-rurik-swing.py into assets/sprites/strips/rurik-combo-v2/<key>-2.png and heroes-hd/rurik-<key>-swingReturnV2.png
  (+ landmarks in data/rurikComboArt.js and data/heroHdAssets.js; phases in rurikComboArt.js PHASES). Not sharpened (painted
  at full size). Tests: rurik-combo-test timings + painted-path checks; riposte/blade/style tests re-timed for the slower cuts.
- 7 December 2026 (cloud, thread "Enlarge Rurik's idle to match swing"). ON MAIN 177292e. Nick: Rurik "shrinks a little" in his idle stance next to his swing art. His idle (combo1 pose 0) is now drawn 8% bigger, grown from the feet, eased in/out so stepping into a walk doesn't pop (ANIM_OVERRIDES.ulric.idle.grow in src/data/spriteStrips.js, applied in SpriteFighterView). No art files changed. Note: his walk (walk2) is the same size as the old idle.
- 6 December 2026 (cloud, thread "Shrink Nicholas's dialogue box"). NOT PUSHED until Nick says go. Nick: "Nicholas
  talking box is covering the whole damn screen". The story box (view/DialogueBox.js) is smaller (full 420x96 -> 360x80,
  compact 340x58 -> 320x52; painted frames re-cut with tools/build-dialogue-frames.py) and now hangs ABOVE the
  speaker's head (SpeakerMarker.screenAt gives `head`), notch pointing down, up in the scenery instead of on top of the
  heroes below him. Only when his head is too near the top (HUD: TOP_CLEAR / TOP_LEFT) does it drop under his feet as
  before. The key hint moved to the name's row (it ran over long lines' last words). Applies to every speaker.

- 6 December 2026 (cloud, thread "Fix blurry Rurik art"; ON MAIN (Nick "push")). RURIK LOOKED BLURRY
  (Nick: "again"). Cause: his HD sheets (assets/sprites/heroes-hd/rurik-*.png, both swords + base) were scaled UP from
  small ChatGPT figures by tools/compile-hero-hd.mjs, so they hold about half the fine detail of Vexa's/Oryn's (measured:
  2x round-trip detail 7-14 vs Vexa/Oryn 15-21), and the base/idle sheet had a pink-purple fringe from the magenta key.
  Rendering code is the same for all three heroes (no filter/zoom change). Fix: tools/sharpen-rurik-hd.py (fringe
  recoloured from the paint inside it, then an alpha-weighted unsharp mask, amount 0.8, radius 1.4; alpha untouched) run
  ONCE over all 85 rurik-*.png. Do NOT run it again on the sharpened files. If tools/compile-hero-hd.mjs ever rebuilds
  the sheets, run the sharpen script after it. Before/after: /mnt/project-files/rurik-sharpen/before-after.jpg.
- 6 December 2026 (cloud, thread "Make Mira a hostage with new art"; ON MAIN (Nick "push all")). Level 1 well: MIRA REPAINTED and HELD HOSTAGE. New ChatGPT art (one chat, so she's
  the same woman throughout; prompts + originals docs/well/well-art.md, docs/well/painted/): assets/sprites/npc/mira.png
  (7 poses, young mother in green dress + red shawl), mira_held.png (6 poses: the STALKER behind her, arm across her,
  dagger: held, strain, twist, knife up, yank back, her elbow), mira_family.png (Mira + boy, the mother sheet's order;
  data/stageVillage.js familyArt) and ui/portraits/mira.png. The square's first line-up now has a stalker in the
  grip spot; stage/WellRescue.js hostage: she struggles, a hero within 300 px makes him raise the knife and shout,
  each boy slip he wrenches her back, hit him and she tears loose, boy free = her elbow then he staggers off.
  view/NpcView.js drawHostage draws the pair (stalker's own sprite hidden), view/WellRescueView.js his shouts.
  New tool tools/bake-pose-blobs.py cuts poses by painted shape (arms reaching over a neighbour's column).
  Cloud shots worked with the Canvas renderer (Phaser.CANVAS swapped in via a Playwright route, no http server).

- 6 December 2026 (cloud, thread "Redo character select box art"). NOT PUSHED until Nick says go. Character select
  is fully painted (ChatGPT, one chat in the desktop app): new head-and-shoulders busts for Rurik, Vexa and Oryn with
  the whole face in the frame, an iron-and-gold info plaque (ruby corners, skull crest, portrait recess on the
  left), and a painted THE OATHKEEPERS logo replacing the "BLOOD AXE" type. Files assets/ui/select/ (panel.png,
  logo.png, portrait-<hero>.jpg), cut by `tools/cut-select-art.py <originals>` (originals in project files
  select-box-art/originals/). SelectScene.preloadArt loads them; makePaintedPanel lays out the box (falls back to the
  old drawn box without the art). `tools/select-preview.html?i=0|1|2` opens the screen alone for checking.
- 5 December 2026 (cloud, thread "Fix straight lines in gore effects"; Nick "go"). ON MAIN. Flying blood read as
  ruler-straight rods: Gore.spawn squashed the painted jet frame (blood-ink-sheet ink-1) into a sliver. Drops now use
  new tight frames `ink-drop` (whole painted teardrop) and `ink-bead` (its round head), head leading, re-shaped every
  frame by Gore.shapeDrop (turns with the arc, stretches a little with speed), varied sizes. SpriteCut's attached
  halfV seam is a sagging, tapered flesh strand instead of a straight 4 px bar. Code only.

- 5 December 2026 (cloud, thread "Animate King Vaurath and fix war map"; ON MAIN, Nick "push all one by one").
  WAR MAP repainted in ChatGPT (assets/cinematics/keep-war-map.jpg): Village, Gallows Wood, Hollow Mountain, the
  Ascent, THROUGH the Iron Gates, the Black Keep, on ONE dashed road. ROAD_SRC in scenes/CutawayScene.js is that road
  traced dash by dash (source px); the blood trail and the token run along it, PLACE_SRC are the places on it. If
  the map is ever repainted, retrace ROAD_SRC/PLACE_SRC. KING VAURATH: 6 idle/talking poses
  (assets/enemies/king_vaurath_{idle,listen,speak,point,loom,fury}.png, KING_IDLE) and MALGOR: 6
  (assets/enemies/malgor_{ready,attention,salute,eager,grip,boast}.png, MALGOR_IDLE), ChatGPT sheets cut off magenta.
  Each line takes a pose ('king'/'malgor' on the beat), they cross-fade and breathe (update). WAR TABLE: bigger, in
  front of Malgor, and a new 'table' beat after each first report cuts to the map on it from above: the king's flag
  on the lost place goes over and the Oath Keepers' standard slams down there (tableClose).
- 5 December 2026 (cloud, thread "Soften straight tree edge"; Nick "GO GO GO"). ON MAIN. Gallows Wood's felled
  notched pine: the standing stump ended on a dead straight line (one painting cropped at the notch).
  `tools/split-pine-stump.py` now splits trap_pine.png into trap_pine_stump.png (torn splinters up out of the stump)
  and trap_pine_top.png (matching sockets in the butt), clears the magenta fringe; WoodTrapsView uses them (falls back
  to the old crop without them). Re-run the tool if trap_pine.png is repainted.
- 5 December 2026 (cloud, thread "Make background soldiers stand strict, then scared"; ON MAIN, Nick "push all").
  The king's guard in the Black Keep throne-room cutaways now has its own painted front-view poses (ChatGPT,
  `assets/enemies/strips/<id>_guard.png` for gladiator, butcher, berserker, stalker, penitent, grunt; 3 poses each,
  cut off magenta to clean RGBA, so no dark dotted fringe). Pose 0 strict attention (scene I, after level 1), 1 the
  discipline cracking (scene II), 2 terrified (scene III on). TENSION.guardMood in scenes/CutawayScene.js; the
  strips load as optional `guard` in data/enemyStrips.js (walkD still the fallback).

- 4 December 2026 (cloud, thread "Soften the ground seam in Stables and North Gate"; branch claude/project-thread-cf9lid,
  NOT on main until Nick says push). STABLE GATE BAR ("please make this better"): new `view/GateBarFire.js` brings the
  burning bar to life (its painted flames flicker via PaintedFire, embers and smoke rise off it, a firelight pool on
  the mud and a glow on the gate); the flat yellow outlined oval is replaced by a breathing ring of glowing coals at
  its foot; PROP_FOOT.wreckage 0.9 so the pile sits on the mud instead of floating. Code only.
UPDATE 4 December 2026: ChatGPT/Codex now works in a git checkout on the PC,
`C:\Users\nickr\Documents\Codex\2026-12-02\new-chat-2\work\Blood-Axe` (its own branch, commits never
pushed; objects borrow from Documents\blood-axe via .git/objects/info/alternates). To bring its work in:
grant folder access, stage `.git/HEAD`, `.git/logs/HEAD` and every loose object under `.git/objects/??/`,
copy them into a cloud clone's `.git/objects`, then cherry-pick the commits listed in logs/HEAD.

- 5 December 2026 (cloud, thread "Animate the caged prisoners"; Nick "push all one by one"). GALLOWS WOOD CAGE CARTS
  are alive: both carts now use one ChatGPT cart painted EMPTY (assets/env/wood/cage_empty.webp, made from cage_wenna by
  tools/bake-empty-cage-cart.py) with its bars cut out as a front layer (cage_cart_bars.webp); the prisoners kneel
  between them on their own six-pose ChatGPT sheets (assets/sprites/npc/caged_{man,woman,old,wenna}.png, laid by
  tools/bake-caged-row.py: grip, rattle, beg, cower, look, hope). view/CageCartView.js drives them: they cower and
  look toward the Ashen when foes are near, beg toward a hero and rattle the bars (the cart shakes), clasp hands while
  the lock is picked, look about when it's quiet. Old cage_tanners/cage_wenna kept as fallback. Level 6 Black Keep
  cells still use the older drawn captive figures.

- 5 December 2026 (cloud, thread "Fix straight-line rain pattern"; Nick "go"). ON MAIN, not on itch: Gallows Wood
  rain and mist redone in view/WoodWeather.js. Rain = three depth sheets (far behind the fighters, middle, big soft
  near streaks), each streak its own length/speed/thickness/alpha/lean, random respawn, gusting wind, slides against
  the camera; splashes = ring + thrown droplets at random spots. Mist = 26 ragged feathered patches (3 generated
  textures wood-mist-0..2) at random lane depths, each drifting and breathing, instead of rows (they read as stripes).

- 5 December 2026 (cloud, thread "Push level 6 and level 4 work"; Nick "push all"). ON MAIN, one push each,
  npm test green before every push (no failures, the old 3 ascent failures are gone): first the level 6 fixes
  (23aa5a2: flat cells + low scaffold, planks over drops hold, bosses stop on screen, Ash Mill pins/stone removed,
  saved folk at the back of the throne room), then Vincent's scorpion + level 4 visuals (1307d4c, dd97664,
  entry below). Not on itch yet. Still off main: causeway gorge and Stables seam threads (failed, nothing new).

- 4 December 2026 (cloud, thread "Rework level 4 and animate Vincent's scorpion"; branch
  claude/project-thread-p8nzo7; ON MAIN 5 December 2026 (Nick "push all"), not on itch). VINCENT'S SCORPION (Iron Gates, level 5;
  Nick chose to keep him there): Nick's lore, Vincent made the scorpions for the old royal house; the Ashen
  butchered them, took the castle and turned his engines on the villages. New ChatGPT art: vincent_push.png
  (8 poses: six-beat push walk, heave, haul; tools/bake-push-row.py keeps his hands on one spot) and the
  scorpion kit scorpion_cart.png (loaded / just fired, no near wheels) + scorpion_wheel.png
  (tools/cut-scorpion-kit.py). VincentView.pushedCart: when manned, the cart stands facing the Ashen's way,
  he heaves its trail round (it swings to face the enemy, "THEIR OWN SCORPION!"), pushes it up into place
  with the wheels turning, rolls it up and down the yard to each lane with him pushing, winds/aims/looses
  from his old sheet; the string shows fired until he winds it back. Yard ballista `first: 170` so the turn
  plays before the first shot (scorpion test runs 6 s now). His rescue talk has two new lines (the lore).
  LEVEL 4 VISUALS: scene_pass.png (ChatGPT): the high pass, abandoned Ashen tents, the Iron Gates burning
  below and the Black Keep filling the sky, a new AscentPlates spot at x 8900 (replaces the washed-out
  gates_view at the end); surf_siege_front.png: the battery terrace's front is a timber-revetted earthwork
  with gabions, not a flat grey slab (TerrainView `siege_front`); floor_snow/scree/crack_1..4 decals
  scattered over the road, stair, shelter, camp and pass (section `groundDecals`, now also for painted
  floors). Bridge/gorge untouched (another thread owns it). Raw ChatGPT files: art-incoming/vincent-push,
  scorpion-kit, ascent-dec04.

- 5 December 2026 (cloud, thread "Match shrine lighting to each level"; code only, NOT on main until Nick
  says push). Nick: "the shrines in each level need to reflect the lighting of the level". Every oath shrine
  (14, all six levels) is re-lit per level from the one painting: SHRINE_LOOK (+ SHRINE_SECTION_LOOK for the
  Keep's Crucible Line and Falling Span) in view/TerrainView.js. relightShrine bakes per level: rune colour
  (ember village/gates/crucible, amber mine, violet keep, cold wood/ascent), the magenta fringe in its smoke and
  rags despilled (read as pink smoke), rain-darkened stone in Gallows Wood, snow on its tops in the Ascent. The
  stone takes the level's prop light (darker), the runes are a separate ADD layer so they still burn, a contact
  shadow (groundUnder), and lightShrines() lights its fire side each frame from FireLight.lightAt + roofFires
  (furnace, roofs), flickering, with a warm pool at its foot. emberRunes/'shrine-oath-ember' replaced.
  Shots: /mnt/project-files/shrine-lighting/.
- 4 December 2026 (cloud, thread "Bring in ChatGPT's latest build and push all"). ALL ON MAIN, one push each,
  npm test green before every push: ChatGPT's Mine/Keep fighter lighting (amber mine lamps, violet Keep
  braziers, FireLight `lanternLight`) and Gallows Wood cage rescues (painted carts cage_tanners/cage_wenna.webp,
  view/CageCartView.js, falling lock); then the cloud threads' Longhall fire, Ashen Road ablaze, Longhall/North
  Gate cobble decals, Stables/North Gate seam smoke, Gallows Wood rain + mist, stepping stones, Wood Road floor,
  causeway gorge, oath shrine tints, and the sound credits (Nick made them). Every entry below that says "NOT on
  main until Nick says push" for those threads is now on main. CAGE CARTS: two versions existed; ChatGPT's newer
  painted carts are the ones drawn. From the cloud version (cage_cart_3/1.png, never merged) only the mist clearing
  round a locked cart (WoodTrapsView) came over, and the cart footprints in stageWood.js were refitted to
  ChatGPT's art (x 3605-3825 and 3998-4215). STILL OPEN before itch: LevelAmbience SLIDER = true (waiting on
  Nick's numbers). Nothing on itch yet; next "update itch" builds from this main.

- 2 December 2026 (cloud, thread "Set the Ashen Road village ablaze"; branch claude/project-thread-6vkwiz,
  NOT on main until Nick says push). LEVEL 1 BACK WALL BURNS: the three back-wall rows
  (assets/env/village/wall.png, wall_b.png, wall_c.png) are ChatGPT repaints of the old rows with gables ablaze,
  collapsed burning roofs, flames out of windows, every window lit (raw ChatGPT files in
  /mnt/project-files/ashen-road-ablaze/chatgpt-raw/, fitted to the old rows' ground line by tools/fit-wall-row.py).
  `src/view/VillageBlaze.js` finds the painted fire in the wall texture and adds flickering firelight per window,
  live torch-flame tongues on the burning gables, and the Longhall thread's ChatGPT smoke columns
  (src/view/SmokeColumn.js + assets/fx/smoke-column-strip.png, same files as that thread's commit 9ff6399) behind
  each burning roof. Test: tests/village-blaze-test.js. The PC's release build must re-pack these three rows.
- 2 December 2026 (cloud, thread "Break up the Longhall and North Gate cobbles"; branch claude/project-thread-2k87bj,
  NOT on main until Nick says push). FLOOR DRESSING: the longhall's and north gate's big cobbles read as one tile in a
  grid. New ChatGPT decals `assets/env/village/floor_crack_1..8`, `floor_ash_1..4`, `floor_bits_1..4` (sheets in
  art-incoming/floor-decals/, cut by tools/cut-floor-decals.py, needs scipy) are scattered flat over those two
  floors by `StageView.groundDecals` (section option `groundDecals: { n }` in stageVillage.js; seeded, never
  overlapping, smaller at the back). Any other section can take it. PC: nothing but the next itch build.
- 2 December 2026 (cloud, thread "Soften the ground seam in Stables and North Gate"; branch claude/project-thread-cf9lid,
  NOT on main until Nick says push). GROUND SEAM SMOKE: level 1's Stables and North Gate met the backdrop on a ruled
  straight line. New `view/SeamSmoke.js`: a section's `seamSmoke` option (true or {x0,x1,feather,alpha,tint,rise,dy})
  lays a low band of soft smoke puffs drifting along the paving's top edge plus a still soot shadow, feathered at
  both ends, under the darkness wash and the fighters. On 'stables' and 'gate' (dy 46: the church's groundTopFade
  pushes the cobble line lower). Any level can reuse it. Code only, nothing for the PC but the next itch build.
- 2 December 2026 (cloud, thread "Make the rain and mist visible"; branch claude/project-thread-054b08, NOT on main
  until Nick says push). GALLOWS WOOD RAIN + MIST (`view/WoodWeather.js`, code only, level 2 is the only level with
  rain): a near sheet of 60 heavy rain streaks in front of everything, the far drizzle brighter (170 drops), stronger
  front fog banks, and boot-height mist: 7 rows of drifting wisps across the lane, each drawn just above its own z so
  feet wade in it (alpha 0.15-0.25; any thicker and it blankets the floor). Sound sliders untouched. Nothing for the PC.
- 2 December 2026 (cloud, thread "Dress the Wood Road floor"; branch claude/project-thread-7gjyit, NOT on main
  until Nick says push). WOOD ROAD FLOOR (level 2, section I): ChatGPT painted eight flat floor pieces (raw
  `/mnt/project-files/wood-road-floor/raw/wood_floor_bits.png`, cut by `tools/cut-wood-floor.py` into
  `assets/env/wood/floor_*.png`): roots, a root cluster, two puddles, a pine branch, a dead branch, a broken
  poacher's snare stake, needle litter. Placed by `floorBits` in `stageWood.js`, drawn flat on the mud under
  everyone by `WoodView.drawFloorBits` (view only). The lone barrel moved to the back edge in front of the roots;
  the secret sack sits in a bed of litter with the broken snare beside it. Before/after
  `/mnt/project-files/wood-road-floor/before-after.jpg`. Nothing for the PC but the next itch build.
- 4 December 2026 (cloud, same thread). The bridge deck's two ends met the dirt road on a ruled vertical cut.
  AscentRouteView softBridgeEnds() now breaks the paving up into loose cobbles over its last 60 px on solid
  ground (4940-5000, 5600-5660) with road mud trodden onto the next stretch; coping and piers stay whole. Code only.

- 2 December 2026 (cloud, thread "Finish the level 4 causeway gorge"). The grey rectangle behind the
  level 4 bridge was gorge.png laid as a flat tinted slab from the pit's top (TerrainView drawAscentGorge),
  covering scene_causeway's own painted chasm with a ruled top edge. Now the gorge art starts under the
  painting's foot (pit z0+96) and fades in at its top and sides (featheredKey), so above the bridge you see
  the painted chasm, waterfall and arch ruins, and the gorge only fills the drop under the deck. Code only.

- 2 December 2026 (cloud, thread "Warm the oath shrine glow"; code only). OATH SHRINE TINTS: in the village
  (level 1) the painted shrine's icy blue runes/smoke are repainted ember at load (emberRunes in
  view/TerrainView.js, texture 'shrine-oath-ember'), the stone takes the village prop light and its glow is
  VIL.oathEmber. In Gallows Wood (level 2) the shrine's light tint is now 0.72, the hanging tree's own. Other
  levels unchanged. Shots: /mnt/project-files/oath-shrine-tint/before-after.jpg.
- 29 November 2026 (cloud, thread "Find and fill missing sound effects"; branch claude/project-thread-m93ofv,
  NOT on main until Nick says push). SOUND GAPS, BATCH 1: gap list doc https://claude.ai/artifact/LqVuWUuJf4Zh9RqMFYmtWu.
  New Kenney CC0 takes (tools/sfx-gen/kenney-batch1.sh; REC.woodBreak/woodKnock/potBreak/glassBreak/bellToll/
  bellStrike/coins/jar/dig/grassStep/grabCloth in core/Sfx.js; credits in kenney-LICENSE.txt): wood splinter on
  barrel/crate/stall/cart/fence breaks and knocks, pottery for urns, glass for lamps, the challenge bell tolls and
  rings, jars/coins on pickups, a sting on secrets, miners' picks in Hollow Mountain,
  grass steps in Gallows Wood, a cloth grab on catch, a chime on the execution restore, pause-menu clicks,
  drop-gate crush/slip. Nothing for the PC to do but the next itch build.
- 29 November 2026 (cloud, thread "Polish level 6 platforms and allies"; ON MAIN (Nick "push"), not on itch;
  branch claude/project-thread-3zfn90). LEVEL 6 POLISH: (1) NO WIND (Nick: "remove that wind that's blowing you, it
  is not fun"; the 27 Nov fix only stopped it blowing you off edges): the causeway and Crown Walk gales and the
  hoist's and throne room's tilts are deleted from `stageKeep.js`, with Oryn's "get behind the stones" line and the
  gale hints. The Ash Mill's turning floor is the only drift left (a floor, not wind). (2) ALLIES KEEP UP
  (`entities/Ally.js`): jumps are held to the top (they were taps: a hop that cleared no tier), they jump ledges up
  to 95 and gaps ahead of them, never pick a man off the hero's screen, pick men one ledge up (the drummers), put on
  a little extra pace when far behind, follow to a spot on the hero's own tier, and when off his screen (sideways
  or more than 130 px above/below) for 1.25 s they're brought round onto his ground just past the screen edge
  behind him (`allyCaughtUp`). (3) THE HEADSMAN WAS STRANDED: his entrance walked him into the wall under the roof
  and left him at its foot on the forge floor, out of everyone's reach (the fight could never end). A boss entrance
  onto a raised floor now comes in at that floor's height (`bossEntrance` in fighterStates.js). Tests: no wind in
  the Keep, allies never lost >3 s on a walk with each hero, an ally on a lower tier is brought round.
- 29 November 2026 (cloud, thread "Audit missing character animation art"; branch
  claude/project-thread-wmhjwe, NOT on main until Nick says push). CHARACTER ART AUDIT: doc
  https://claude.ai/artifact/5SrkVuyUMkAQKH4bDMBBVw lists every move with no art. First fixes: painted
  KNEELS (ChatGPT chat "Create sprite strip", Bloody Axe project) for the Headsman, the Forgemaster, the
  Crown Guard twins and Orsk (orsk_kneel.png was the old red-haired Orsk; replaced, old copy in project
  files kneel-art/). Wired in data/enemyStrips.js. 30 Nov (ON MAIN, Nick "push when all are done"): the
  FEAR sets (fleeB/cowerB, fleeF/cowerF, fleeN/cowerN, ChatGPT) for all ten newer foes: Siege Guard,
  Stonebreaker, Gate Warden, Iron Guard, Arbalester, Overseer, Wagonmaster, Hornblower, Woodsman, the Hangman
  (executioner; his fear strips sit in enemies/strips with the rest). Wired by the FEAR loop at the end of
  data/enemyStrips.js. Previews in project files new-foes-art/. Still open from the audit: thrown/scruff/
  throat/impaled/doom strips for these men, throat pair holds, drummers, older Rurik poses, hound-grabbed.
- 29 November 2026 (cloud, thread "Add a skip delay to between-level scenes"; ON MAIN 0fa1929 (Nick "finnish"),
  not on itch yet). SKIP LOCK: the Black Keep scenes, the war map and the epilogue ignore every
  press for their first 5 s (the war map counts its own 5 s), and a held story scene can't be skipped whole
  (D-pad left / X) in its first 5 s; stepping line by line is unchanged. One constant: SKIP_LOCK_MS in
  src/config/settings.js. Nothing for the PC to do but the next itch build.
- 28 November 2026 (cloud, thread "Fix iron guards flickering"; ON MAIN, Nick OK'd the mockup and said push without
  testing). LIGHTNING THROUGH ARMOUR: a shock blow (move.cut 'shock') stamps f.shockedAt; on enemies painted in metal
  (view/ShockArmour.js METAL: ironclad, warden5, crownguard, arbalest, siegeguard, warlord, king, forgemaster) the steel
  in his own frame glows blue-white (mask cut from the frame's grey pixels) and jagged arcs crawl point to point over
  the plates for 48 frames. Not play-tested by Nick yet; tune brightness/arc count in ShockArmour.js if needed.
- 28 November 2026 (cloud, thread "Make the Chain Warden 20% bigger"; ON MAIN, Nick "push all"). LEVEL 3 BOSS,
  THE CHAIN WARDEN: 20% bigger and double health (Nick). New boss field `grow` (data/stageMine.js boss: health 5.2,
  grow 1.2) runs entities/Enemy.js `grow()` from Stage.makeBoss: drawn bigger AND body, every swing's hitbox and the
  AI's reach scale with him (the same code a kind's `tuned` size uses). Hook range unchanged.
- 28 November 2026 (cloud, thread "Paint chains and prisoners in level 3"; ON MAIN 2026-11-28, Nick "push all
  finnished work"; bundle /mnt/project-files/level3-chains/chains.bundle). LEVEL 3 WORKINGS: the chained
  prisoners' code-drawn grey chain is now ChatGPT art (assets/env/mine/chain.png, laid cuff-to-ring by
  NpcView.paintedChain), the post is repainted taller with an iron ring (prop_shackle.png, drawn 3x pr.w), and Tobin,
  Hilde and the three miners each have a 4-pose chained sheet (assets/sprites/npc/chained_*.png: pull, slump, smash,
  beg; CHAINED_CUFF in NpcView.js says where the cuff is), a head bigger than before. New rows:
  tools/bake-chained-row.py (CUFFS=i:x,y fixes a missed cuff by hand).
- 28 November 2026 (cloud, thread "Make the crusher hall furnace blaze"; ON MAIN (Nick "push all finnished work"),
  was branch claude/project-thread-fzbazz). LEVEL 3 CRUSHER HALL FURNACE ON FIRE (view/FurnaceFire.js, wired in
  MineView.drawSetPieces): the painted fire strip (FX.firepit) roaring in the mouth and licking over the arch,
  breathing light on the rock and a firelight pool on the floor, rising embers (mouth + chimney), spark spits, a
  roar every 4-8 s (flames double, spark spray, whoosh, tiny shake when near), heat-haze displacement on the
  painted furnace (WebGL), chimney smoke. Fire crackle swells near it (counts as a roof-fire run). No new art files.
- 28 November 2026 (cloud, thread "Fix iron guards flickering"; ON MAIN (Nick "push all finished work"); was branch
  claude/project-thread-bseu01). SEE-THROUGH ENEMIES FIXED: cutting enemy strips painted on black treated anything darker than 14 and
  joined to the edge as background, which ate holes through dark iron and cloaks (Iron Guards, Crown Guard, arbalesters,
  grunts and most others). Enemy strips now use bgLevel 'auto' (stripImporter blackLevel: just above the sheet's own
  edge black, 3 on a clean sheet). Lightning-through-armour look mocked up for Nick's OK
  (/mnt/project-files/iron-guard-flicker/lightning-armour-mockup.jpg); not built in the game yet.
- 28 November 2026 (cloud, thread "Give catapult their own impact marker"; branch claude/project-thread-8zswfo, NOT on
  main until Nick says push). Catapult stones (levels 3, 4, and the Keep's embers) no longer borrow the arrows' rune
- 28 November 2026 (cloud, thread "Give catapult their own impact marker"; ON MAIN (Nick "push all"); was branch claude/project-thread-8zswfo,
  pushed 28 Nov). Catapult stones (levels 3, 4, and the Keep's embers) no longer borrow the arrows' rune
  circle: a ChatGPT-painted cracked, scorched ember ring (assets/fx/catapult-mark.png, raw in project files
  catapult-marker/) drawn by StageView.drawCatapultMark. It flashes in as the stone is loosed, dims while it flies, and
  burns up and throbs as it falls; it now stays visible the whole warning. Arrows and friendly stones keep volley-mark.
- 28 November 2026 (cloud, thread "Improve the runaway mine cart"; ON MAIN, Nick "push all finnished work"). Level 3: the runaway ore cart now runs ON the rails painted on the Workings' floor (lane z 379; rails z 355/403,
  view/OreCarts.js RAIL_Z), the parked cart at the mine mouth sits on its rails (z 352-396), the code-drawn rails line up
  with the painted ones, and the Crusher Hall's first steam vent moved off the rails (z 485). Cart effects redone with the
  painted fx (fx-streak/fx-flash/fxa-impact/fxa-dust): wheel sparks and glow, hot rail trail, dust wake, ore bouncing off,
  rattle; a big impact + dust + shake when it runs someone down (StageView hazardHit -> oreCartImpact).
- 27 November 2026 (cloud, thread "Fix iron guards flickering"; ON MAIN (Nick "push all"); was branch
  claude/project-thread-bseu01). Level 5 Iron Guards (`ironclad`) no longer strobe solid white each time a light blow glances off
  their plate (CombatSystem sets `glintAt` instead of `flash` on a glance; SpriteEnemyView gives a short cold steel
  tint). Also fixed: levelArt.js had the arbalest's painted bolt (`gates-bolt`) commented out by the lintel line.
- 27 November 2026 (cloud, thread "Review level 2 for polish", round 2; ON MAIN, Nick "push all").
  LEVEL 2 ART: the war hounds' missing poses, ChatGPT from the walk strip as reference: hound_run (gallop),
  hound_idle, hound_bark, hound_howl, hound_flinch, hound_sniff (data/levelArt.js SPRITE_SHEETS; view/HoundView.js
  already picks each up). The HORNBLOWER ('grunt:horn') and the net WOODSMAN ('stalker:net') now wear looks of
  their own: hornblower_* (5 strips, the grunt's poses) and woodsman_* (6, the stalker's), ChatGPT repaints of
  the grunt/stalker strips pose for pose (data/enemyStrips.js, ArenaScene.makeView role map). Raw ChatGPT
  output in project files level2-polish-nov27/raw/ (looks/ for the two men).
- 28 November 2026 (cloud, branch claude/project-thread-67o08j; NOT on main until Nick says push). LEVEL 4 TALLER
  CLIFFS: the five cliff scenes (road, road_b, road_c, refuge, causeway) outpainted upward by ChatGPT so the cliffs end
  in snowy crests under a storm sky instead of fading out at the top. Art only, no code (docs/ascent-art-prompts.md).

- 27 November 2026 (cloud, branch claude/project-thread-o7apvn; NOT on main until Nick says push). THE GAME IS NOW
  CALLED "THE OATHKEEPERS" (Nick). New title screen: Nick's ChatGPT painting (Rurik raising Oathkeeper on fire, Oryn,
  Vexa, King Vaurath's silhouette) framed on a black grid with a hand-set logo, one picture at
  assets/ui/title-oathkeepers.jpg (source + layout in art/title/). The menu now stacks under the logo (TitleScene.js);
  embers, blur sides and push-in are gone. Browser tab title renamed. Itch page name/art not changed yet.

- 27 November 2026 (cloud, branch claude/project-thread-t9nruf; NOT on main until Nick says push). LEVEL 4, THE
  SHATTERED ASCENT, CLAUDE'S POLISH (Nick: "good framework, art style good, execution UGLY"; Claude owns level 4 now).
  One continuous painting (view/AscentPlates.js SPOTS: each spot names the scene it wants and a mirrored stand-in);
  soft horizon (atmosphere.js floorSoft); seamless rock/plank tiles; siege guards no longer pitch black; code boulder and
  battery slivers gone. The wind off the peaks (stage/AscentWind.js, `wind` per section): warned gusts push everyone down
  the road and, on the causeway, toward the gorge (a grounded hero never goes over; Ashen men do). Its own sounds
  (tools/sfx-gen/ascent.js -> assets/audio/sfx/ascent-*.wav; view/AscentAudio.js): wind bed, gust, catapult launch,
  falling-stone whistle. Nicholas has his lines back; Orsk named again. The 3 failing ascent tests fixed.
  STILL TO PAINT (ChatGPT, PC Chrome): docs/ascent-art-prompts.md (road_b, road_c, causeway, camp_b, boulder); they plug in
  by filename. Causeway gap (x 5226-5700) and the battery's front face look plain until then.
- 27 November 2026 (cloud, thread "Review level 1 for polish"; ON MAIN a583511/8a4995d, Nick "push all"). LEVEL 1
  POLISH: a boss on the top bar is no longer repeated in the bottom enemy strip (HUDScene, all levels); street shouts
  step below the section title card while it shows (ShoutPlate); square hint names its fire pits; burning roofs get a
  painted ridge of burning tiles across their width (ChatGPT assets/env/village/surf_ridge_fire.png, levelArt surface
  ridge_fire, TerrainView drawVillageBlock), roof fire depth over it, gable flank shadow 0.55. STILL OPEN: Nick to
  decide swapping level 1's thralls/berserker for Ashen men.
- 27 November 2026 (cloud, thread "Review level 2 for polish"; ON MAIN ad2b265, Nick "push all"). LEVEL 2 POLISH:
  convoy wagon/prisoners/pine moved to z 348 so the Wagonmaster's head stays on screen; no market props in the wood
  (named plain crates, sacks for trestle/urns); oath shrines (TerrainView, gallowsWood only) and the hanging tree tinted
  to PROP_LIGHT.gallowsWood; red "=" blaze retouched off trap_pine.png; signal lantern glow = soft ADD 'glow' images;
  tripwires = dark sagging cords; kennel snare moved to 8310; field shouts hide when the speaker is off screen
  (NpcView); Rurik tells Joren about Mira; one-line hints; rockslide drawn on screen (block from 8900, exit 8860);
  ford footbridge = ChatGPT assets/env/wood/bridge_raft.png (TerrainView.drawLogRaft). STILL OPEN: hound run/idle/bark/
  howl strips and Hornblower/Woodsman looks (need the reference strips attached in ChatGPT; prompts
  docs/hound-art-prompts.md). Raws: /mnt/project-files/level2-polish-nov27/raw/.
- 28 November 2026 (cloud, branch claude/project-thread-gi0nk2; NOT on main until Nick says push). LEVEL 5 GATE RUN
  REDONE (Nick: "a section where you have to time the gates going up and down and get through by running or rolling and
  sometimes pausing between gates"). Winch room: FIVE gates x 3330-3970, 160 apart, each its own beat (I slow teacher,
  II quick slams, III/IV take turns so you wait between them, V long down/short up); fightAt 4130, barrel 4200. A hero
  ROLLING under a landing gate slips out the far side unhurt ('dropgateSlip', callout UNDER IT!). Guides wait for a
  gate to be up (GatesTraps.gateBars used in Story.updateGuide; waiting isn't "stuck"). Only the nearest gate is loud
  and shakes the screen. Tests: gate run + guides.
- 27 November 2026, evening (cloud, branch claude/project-thread-gi0nk2; NOT on main until Nick says push). LEVEL 5
  KEEP ROAD + GATE RUN. Nick: the keep road art was "a patch work"; and "a longer sequence where the gates are dropping
  and you must time getting under them". KEEP ROAD: new ChatGPT strip assets/env/gates/keep_road.png (raw
  /mnt/project-files/level5-art/raw/ba5_keep_road_strip.png; old one keep_road_old.png there): a lower broken wall, the
  road over the moor, the Black Keep on its crag, one painting sized for the section's zoom-2 view (960x232 of backdrop),
  behind the inner wall; the long back wall stops at the keep section; the mid (town roofs) and far layers fade out as
  the camera passes the inner wall (GatesView.update). GATE RUN: the winch room now has four drop gates (x 3330-3870,
  180 apart, period 240, staggered `first` 150/205/260/315), fightAt moved to 4000, barrel to 4060. FIX: "under the
  gate" now follows the gate's slant (GatesTraps.gateX; before it ignored depth, up to 100px off). Test: the gate run.
- 27 November 2026, later (cloud, branch claude/project-thread-gi0nk2; NOT on main until Nick says push). LEVEL 5
  POLISH PASS (ON MAIN, Nick "push all"): gatehouse stair/landing stones at a man's scale and darkened (levelArt gates surfaces px + tint,
  TerrainView.surface honours `tint`); the gatehouse pit is a stone shaft into the dark (TerrainView.gatesShaft), no
  ruled lines; the winch room's main gate uses the painted grille sheared across the lane (drawPortcullis, gates
  branch); caltrops/plates/bolt re-cut as RGBA with soft shadows (no pink); the murder-hole rockfall greyed in the
  gates. Later the same day: the yard and town have their own painted grounds (assets/env/gates/ground_yard.jpg,
  ground_town.jpg; envArt 'g-yard'/'g-town', sections' `ground`), and the drop gate hangs from a painted stone lintel
  (prop_lintel.png) with the grille masked above the beam (GatesFoesView.drawGate).
- 27 November 2026 (cloud, branch claude/project-thread-pftf2b; NOT on main until Nick says push). LEVEL 6, THE
  BLACK KEEP, ROUND 2 (masterplan doc https://claude.ai/artifact/3G7ZmCYYUkpExaqVkDack9). The two heroes nobody plays
  fight beside you (entities/Ally.js; `allies: true`; never in `players`, so story/camera/game over ignore them;
  immortal, they fall back to get their breath). Arriving tops the shared skill pool up to 30 points and the allies get
  a whole-tree build (progression/Veteran.js; `veteran: { points, enemies }`); the Keep's men guard, chain and use
  heavies more (Stage.veteranize). Muster Hall drum formation and the cells' rising fire (stage/KeepSetPieces.js).
  King Vaurath in his own ChatGPT strips (king_*.png, 9 strips, magenta), the blade lock on a parried glide
  (stage/BladeLock.js) and his last swing (`boss.lastSwing`). Keep stone for every ledge (assets/env/keep/surf_*),
  an open causeway parapet, violet braziers, shrines moved off the arrival spots, the epilogue
  (scenes/EpilogueScene.js, assets/scenes/epilogue_*.jpg). Art list and round 3 in docs/keep-art-prompts.md.
- 27 November 2026 (cloud, branch claude/project-thread-gi0nk2; ON MAIN, Nick "push all"). LEVEL 5 NEW FOES,
  TRAPS AND MUSIC (Nick: level 5 already polished, build on it; every hero must use the whole kit). Three garrison foes,
  ChatGPT-painted strips (assets/enemies/strips/warden5_*, ironclad_*, arbalest_*): GATE WARDEN `warden5` (pavise: frontal
  blows ring off; opened by kicks/guard-breakers, launches, attacks from above, Vexa's sweep, or from behind), IRON GUARD
  `ironclad` (3 plates: light hits glance x0.25 no flinch, heavy/launch/crit/fire/shock crack one; plates fly off as painted
  pieces), ARBALESTER `arbalest` (red aim line ~60 frames, one piercing bolt, parryable, windlass reload). Code:
  data/gatesEnemies.js, combat/GatesArmor.js (hooked in CombatSystem.resolve), entities/Arbalest.js (f.script),
  view/GatesFoesView.js. Traps: stage/GatesTraps.js 'dropgate' (spiked portcullis in the winch room, x 3330: rattles and
  shadows, slams, crushes Ashen outright, hurts heroes; painted prop_dropgate.png sheared across the lane) and 'caltrops'
  (yard + town). Placed through field/gatehouse/winch/yard/town/marshal waves with story beats. MUSIC: level 5's own
  war-drum march, procedural and ours (tools/sfx-gen/gates-drums.js -> assets/audio/iron-gates.mp3, Music key 'gates').
  Tests: tests/gates-foes-test.js (in npm test). Art raw + prompts: /mnt/project-files/level5-art/.
- 26 November 2026 (cloud; ON MAIN with Oryn's finish, Nick "push all"). EXECUTIONS RESTORE 20% (Nick's rule): every man a hero executes (Rurik's throat / impale / halve /
  every man a hero executes (Rurik's throat / impale / halve /
  chain, Oryn's and Vexa's finishers, a boss sentence) gives that hero back 20% of MAX health, stamina and mana, capped at
  full; a hero without a bar skips it. One central place: src/combat/Executions.js (installed in core/World.js, listens to
  'kill' events carrying `finisher` or `sentence`), so new finishers count as long as their kill event sets `finisher`.
  Cue: ArenaScene.restoreFX (red/green/blue motes drawn into the hero + a low swell). Test in tests/logic-test.js.
- 26 November 2026 (cloud; ON MAIN 6f67a3f, Nick "push all"; not on itch yet). VORN 30% BIGGER (Nick: "Vorn is
  too small"): berserker gets `tuned: { size: 1.3 }` (body, hitboxes, AI reach grow; same damage and speed). Grab's
  giant check now ignores a kind's own tune (Vorn and Gorrak always grabbable). Stonebreaker (cloned from Vorn) sets
  tuned:null; bosses (Hruk, Forgemaster) unaffected. 3 Ascent tests from ChatGPT's level 4 still fail (not from this).
- 26 November 2026 (cloud; ON MAIN, Nick "push it to main"; not on itch yet). LEVEL 2 CAGE
  CARTS BLEND: ground_carts.jpg has a row of big dark rocks painted along its top, which made a hard dark band behind
  the cage carts; the 'carts' section now has `groundTopFade` {depth 110, hold 0.42} (same tool as the church/hall
  seams), and the painted cage carts get the wood's light (lightProp, k 1.4) and a soft shadow pool (NpcView). No new art.
- 24 November 2026 (cloud, branch claude/project-thread-k5ev14; NOT on main until Nick says push). LEVEL 3 PHASE 2
  (masterplan https://claude.ai/artifact/QWSRL3ruDw6bajP4Zzso8X): Workings horde -> overseer + ghouls (no thralls in the
  mine; test updated), Crusher Hall fire grates -> steam vents (`look: 'steam'`: scald, no burning, hiss), no Crusher in
  section I (Rurik hears it pounding), Hilde's brother line points at the catapults (Bram, level 4), Oryn sees Nicholas's
  lantern at the far side, the collapse wall waits 75 frames at a fresh checkpoint, freed miners spread out at the far
  side, Pip's ledge 35 px lower, mine ledge rims torch-coloured instead of white, mine torches = the gates' painted
  brazier. ART for phase 3: prompts in project files level3-art/prompts.md (floors per area plug in via a section's
  `ground` key + view/envArt.js GROUNDS, baked with tools/bake-floor.py).
- 24 November 2026 (cloud; ON MAIN (Nick: "update itch now"), for the next itch upload).
  BUILD FITS ITCH AGAIN. main d86dd3e built to 1,139 files / 548 MB (itch: 1,000 files, 500 MB). Only
  tools/build-release.py changed (the game code did not), so build as before: `py tools/build-release.py --quality 72`
  (needs Pillow with WebP, which the PC's has). Now 830 files, ~440 MB unpacked, ~430 MB zip. It stops if a build is
  over either limit. What it does now:
  1. PACKS: assets/audio/sfx (219 sounds) and assets/ui/portraits + assets/ui/skilltree/icons (77 pictures) are glued
     into assets/packs/sfx.pack and ui.pack. tools/asset-packs.js (inlined into the build's index.html) fetches them,
     cuts them back into blob: URLs, and wraps Phaser's loader so `this.load.audio('x', 'assets/audio/sfx/x.wav')`
     still works. Only for files loaded through Phaser's loader (not Music.js fetches, not DOM video/img). Add a
     folder to PACKS if the file count climbs again. Credits/licence .txt files stay as files.
  2. DROP: never-loaded files left out of the build (sprites/old, rurik-combo-v3, combo-v2 review sheet,
     enemies/strips/_bandaged, env/options/ground-option4-clean.png, bow-shot-1/2.wav, all .md).
  3. LOSSLESS WEBP: every see-through PNG (after the JPEG pass) is saved as lossless WebP under the same .png name
     (browsers sniff the contents). Same pixel values in the file; Chrome's canvas readback rounds semi-transparent
     edge pixels slightly differently (invisible). `--no-webp` turns it off.
  4. tools/release-media/: web-sized copies that replace originals in the build only. Now: the opening cinematic
     re-encoded 10.6 -> 5.6 Mbit/s (54 -> 29 MB, looks the same). If the film changes, re-make it (command in
     build-release.py) or the build warns and ships the big original.
  Checked in the cloud: all 296 packed files become blobs, sounds are in Phaser's cache and play, portraits/icons
  load, no new load errors (the 9 missing enemy strips and keep surf_rock 404s are old). A full run past the
  loading screen can't finish in the cloud (headless Chrome runs out of memory there, the unchanged repo too), so the
  PC should play the build once before uploading.

- 24 November 2026 (cloud; ON MAIN (Nick: "push"), NOT on itch).
  LEVEL 2 LOG BRIDGES EASIER TO CROSS (Nick: "walking across the tree bridges is difficult you fall in often, hard to
  know the borders with the art"). Bridges' footing reaches their painted logs (terrain block `grip: [back, front]`,
  stage/Terrain.js underFoot: felled pine [6, 8], ford raft [8, 16]); a hero WALKING or rolling can't step off a bridge
  into the water, nor from the ford's shallows into its unseen deep channel (entities/Fighter.js integrate, `railed`);
  hit, thrown or jumping, he still goes in. Test in tests/logic-test.js. No art changed.
- 24 November 2026 (cloud; ON MAIN 01be6ad (Nick: "push"), NOT on itch).
  LEVEL 2 FLOORS REPAINTED (Nick: "the floor look has suffered", picked option 1). The old floor was one 1448x724
  Magnific ground.png stretched and tiled ~9 times. Now six ChatGPT-painted floors, one per area, each 1352x1024:
  assets/env/wood/ground_{road,tree,carts,ford,convoy,kennels}.jpg, wired in envArt.js GROUNDS and on the
  stageWood sections (`ground: 'w-<name>'`, `groundFade: 160`, so each area fades into the next; the pass reuses
  w-road). tools/bake-floor.py crossfades the right 12% of a painting into its left edge so it tiles without a seam
  (`python tools/bake-floor.py painted.png assets/env/wood/ground_<name>.jpg`). The code-drawn wheel ruts are
  skipped when the first section has its own floor. Prompts and ChatGPT originals:
  /mnt/project-files/level2-floors/ (prompts.md, raw/). Also: the opening convoy's code-drawn carts were removed
  (58aefe9, on main).

- 24 November 2026 (cloud; ON MAIN (Nick: "push and resolve all finnished work"), NOT on itch).
  JOREN REPAINTED (Nick, with a shot of the man strung up by his wrists: "i meant heavily uprgade this guy"). His own
  sheet assets/sprites/npc/joren.png (ChatGPT): hanging by his tied wrists, kicking on the rope, dropped to one knee,
  standing with his wrists tied, a four-beat run (he used to run on the captive's crutch limp). The hanging cells are
  cut at his wrists and sit at the cell top; drawTreed draws his rope as the dead's painted hemp (treedRope, the
  hanged_1 strand) down to them, and the cut end left on the bough after. hold 48 -> 16 so his feet stay clear of
  the mud at his new size. Joren and Ansel use a milder WOOD_FOLK_GRADE (their art is warm already). Sheet script
  /mnt/project-files/level2-art-nov24/joren_sheet.py, raws in raw/.

- 24 November 2026 (cloud; ON MAIN bb0dd05 (Nick: "push all"), NOT on itch).
  LEVEL 2 ART: THE HANGED DEAD AND ANSEL REPAINTED (Nick: "i also want the art for the hanging guys redone, bring up
  the quality, the rope and all"; "the guy with the broken leg needs new art bring up the quality"). ChatGPT (Nick's
  Chrome): three new shrouded dead (ChatGPT still refuses bodies; finer sackcloth, rope bindings, a hooded one),
  cut by tools/cut-wood-art.py at HANGED_H 520 (was 720: nearer their size on screen, less shimmer) with depurple;
  HANGED_FIT re-measured. The rope from the bough down to each painting is now the painted hemp itself (a tiled
  twist of it, `strand` in HANGED_FIT) instead of a drawn brown line. Ansel has his own sheet
  assets/sprites/npc/ansel.png (stand, call for help, cower, 4-beat limp on the crutch, splint painted in), keyed on
  transparent; SPRITE_SHEETS takes `bg` now ('magenta'). Raws: /mnt/project-files/level2-art-nov24/raw/, sheet
  script ansel_sheet.py there.

- 24 November 2026 (cloud; ON MAIN 1036fdf (Nick: "continue"), NOT on itch).
  NOTHING STACKED, ANYWHERE (Nick: "dont stack anything up in the game as far as the crates and stuff, it just looks
  horrid"). STANDING RULE: no `stack: true` props in any level, and no goods up on trestles, stalls, hand carts or
  racks. All 16 stacks (level 1 village 13, level 2 wood 3) set on the ground beside what they stood on; the level 1
  stables barrel rack removed (its kegs on the ground). tests/prop-smash-test.js fails if any level has a stacked prop.

- 24 November 2026 (cloud; ON MAIN fdbd2b9 (Nick: "Push to main"), NOT on itch).
  RECORDED VOICES AND SOUNDS (Nick: "source sounds for the game ... sounds for the bad guys, vexa and the mage, and
  general sound effects"). 107 free clips (CC0 / public domain, a few CC-BY) cut by tools/sfx-gen/voices.py into
  assets/audio/sfx/*.mp3, registered as numbered takes in core/Sfx.js (REC.manPain, manDeath, manYell, brute*,
  heroPain, vexa*, hound*, horseWhinny, mage*). NEW core/Voices.js: enemies grunt when hit (about half the time,
  rate-limited), cry out when killed (not beheaded, pit falls or executions), shout now and then as they swing (the
  big ones pitched down); Rurik and the Mage grunt when hit; Vexa's voice on her big moves and when hit; hounds bark,
  growl and yelp (the existing houndBark/houndSniff hooks now have sounds); horses whinny and the herd gallops past in
  the stables stampede, convoy horses whinny when struck; recorded stone / spell / fire layered into the Mage's
  spells; Kenney UI sounds in the skill tree. CREDITS: assets/audio/sfx/CREDITS-recorded.txt has every source; the
  CC-BY ones (Michel Baradari; the horse-whinny papers) MUST be credited on the itch page (paste line in that file).
  Music untouched.

- 24 November 2026 (cloud; ON MAIN 3d8d870 (Nick: "continue"), NOT on itch).
  LEVEL 2: NO BROWN LINE IN THE SKY, SIGNAL LANTERN THAT WORKS (Nick: "theres a brown line in the sky at the convoy
  by the tree where the guys are hanging"; "it says smash the signal lantern but you cant do anything and what even
  does that mean?"). 1) WoodTrapsView.drawDeadfall: a waiting deadfall (set / tripping) draws nothing up in the
  boughs; it was drawn whenever its trunk was above y -80, but the fight camera looks up to -360, so its trunk sat at
  the screen's top and its rope ran across the sky as a long brown line. It fades in as it swings down and out as it's
  hauled up. 2) Signal lantern: struck across the whole painting (data/stage.js signal hitW 150, reach 46; it was the
  pole's 34 px, so a blow at the lantern missed); every blow rocks it, sparks and a clank (it had no feedback, so the
  first of its two blows looked like nothing); it flares when it calls a man out of the mist; the call over it reads
  "SMASH THE RED LANTERN! / WHILE IT BURNS, MORE OF THEM COME"; hint and Rurik's line say the same.
  Level 2 review list (24 points) with shots: project files level2-review-nov24/.

- 24 November 2026 (cloud; ON MAIN (Nick: "push all"), NOT on itch).
  LEVEL 1 STABLES: HORSES QUIET, GATE BAR MARKED (Nick: "the horses that are trapped somehow speak english"; "make a
  visual to get attention to where its needed to break"). stage/Story.js: no help cry for an npc with pose 'horses'
  (the stable master's own shout, view/StableMasterView.js, calls for them). view/VillageView.js updateGateMark: a
  pulsing ground ring, bobbing chevron and SMASH THE GATE BAR over the `stables` wreckage until it breaks. Keg rack
  6252 -> 6030 and hay cart 6570 -> 6830 (data/stageVillage.js) so the gate stands alone.

- 24 November 2026 (cloud, ON MAIN (Nick: "push all"), NOT on itch).
  LEVEL 2 ENDING: ONLY NICHOLAS AND THE OATH KEEPERS (Nick: "maybe just have nicholas and the oathkeepers at the end";
  the freed were a clump of mismatched, repeated villagers there). data/stageWood.js: Joren, the tanner's boys, Wenna
  and the convoy's five have no `gather` any more (freed, they run off and are gone); Ansel waits on the far bank of
  the ford where he says he'll hide (gather 5500,330), so his thank-you can still be heard; Nicholas moved up off the
  bottom edge (8550,470 -> 8560,400) so the talk box no longer covers him. Test in tests/logic-test.js.
- 24 November 2026 (cloud, branch `claude/project-thread-8xssj4`; NOT on main yet, NOT on itch).
  MAGE X FINISHER (IMPALING SPIRES) NO LONGER TIES HIM UP (Nick: "have him run through the animation 40 percent
  faster and be able to move on while the npc is impaled"). combat/Mage.js MAGE_FINISHERS.spires: slam 14 -> 10,
  erupt 30 -> 21, step 7 -> 5; the Mage is free `free` (12) frames after the last spire. The runners hang on their own
  (spireHold, driven from the victim's 'executed' state via v.spireHang) and drop at one shared shatter 78 frames
  after the first spire. MageFX.js untouched.

- 24 November 2026 (cloud, branch `claude/project-thread-32d8m6`; ON MAIN (Nick: "push all"), NOT on itch).
  ORYN'S MAGIC PAINTED (Nick: "need to get art for mages different lighting effects it needs to feel more powerful",
  then "get the mages Y finnisher circle thing Really good artwork"). 10 ChatGPT sheets (made in Chrome on the PC,
  prompts docs/mage-art-prompts.md section 14, originals art/mage-fx/) cut by tools/cut-mage-fx.py into
  assets/fx/mage-*-strip.png (FX_STRIPS magebolts, magezap, magethunder, magemeteor, mageforce, mageblink, magerunes,
  mageward, magespikes, magecharge, magecage). effects/MageFX.js paint()/blastAt()/rune()/chargeOrb()/paintedBolt():
  every lightning bolt is a painted bolt stretched between its ends; flashes are painted zap bursts; sky strikes and
  the Y,Y,X Thunder Staff leave a painted ground blast + blazing rune circle; Meteor Drop a painted fire eruption;
  force blast a painted wave; blink a painted shape-of-light (reversed on arrival); block/parry a painted rune disc;
  storm field, Skyfall call and Tempest a painted floor rune circle; Stone Spikes painted spikes; held Y / held kick a
  charging orb at the lantern / palm; ARCANE RUPTURE (Y finisher) a turning gold prison sphere over a blazing rune
  circle, shrinking as he closes his fist, bursting in a huge zap. All fall back to the old code drawing if a strip is
  missing. Seen only in a small preview page (project files mage-fx/, before-after.jpg), not in a real fight yet: check
  sizes on the PC (bolt thickness, blink height, cage size round big men).

- 23 November 2026 (cloud; ON MAIN (Nick: "finish and push all"), NOT on itch).
  LEVEL 1 WELL SET PIECE (Nick: "The Mira and the boy at the well is serious scene please give those npc the love
  and that set piece too"). stage/WellRescue.js + view/WellRescueView.js + tests/well-rescue-test.js. The square's
  butcher holds Mira's boy out over the well, the man nearest her holds her by the hood. In the fight the boy slips
  lower (WELL_RESCUE.slip) and at `throw` he's thrown down the well (hauled up on the bucket rope once the square is
  won). Hit the butcher and he drops the boy on the stones; the boy runs back, Mira shoves off her man, and they hug
  (mother sheet's cower frame) until the square is won, then run. Barks in WELL_LINES (Claude's; Nick didn't send any).
  ART DONE (ChatGPT, same evening; docs/well/well-art.md): assets/sprites/npc/mira.png (5 poses), boy_held.png and
  butcher_hold.png (3 each; painted apart, ChatGPT refused them together, and joined in view/NpcView.js
  drawWellHold at the measured fist / collar, WELL_ART). Not seen on screen yet: cloud headless Chromium can't boot
  the game, so check the boy's spot at the butcher's fist and the butcher's size on the PC.

- 23 November 2026 (cloud, branch `claude/project-thread-c5elb2`; ON MAIN (Nick: "push and resolve all finished work"), NOT on itch).
  LEVEL 1 KING SCENE IN NICK'S WORDS (Nick: "way too long.. theres a massive savage attack, tighten banter, the king's
  doling out orders. He is fierce."). The `kingParting` beat in src/data/stageVillage.js went from 11 lines to Nick's
  own 6, with shorter hold times. Moments kingLook / kingPoint / kingSwear / kingGo kept (KingHakon.js poses and the
  parting art hang on them). "Not the boy!" from the well is gone: the well set piece (next) carries Mira's cry.

- 23 November 2026 (cloud, ON MAIN). NORTH GATE EXIT (Nick: "the gate to the woods is just fixed there looking
  horrible"). VillageView: the gate piece now spans 9105-9475 (as tall as the houses), bottom 66, warm firelit tint,
  left edge feathered into the church; the gate section's groundTopFade runs on under it so its road meets the street.
  stageVillage exit.gate {x:9290,z:254}: Stage.updateWalkOut walks the heroes up the road into the gateway at the
  level's end, fading them out (fighter.goneOut, read by StripHeroView). logic-test covers it.
  NEW ART (fitted): ChatGPT painted the north gate for this spot (chat "BA · Level 1 · North gate"; prompt in project
  files north-gate/prompt.md). Original on Nick's PC art-incoming\north-gate\gate_v2.png; magenta keyed to RGBA as
  assets/env/village/gate.png. Piece bottom 55, light tint. Fetched with folder access (device_stage_files), not RC.
- 23 November 2026 (cloud, ON MAIN 01d9ab1).
  CHURCH SEAM AT THE NORTH GATE (Nick: "the line between the art layers doesnt blend"). The north gate's paving
  (ground_church.jpg) has a stone wall painted along its top, drawn over the church's lower walls, so the church
  ended on a hard horizontal line. StageView.fadedGround takes a section's new `groundTopFade` { depth, x0, x1,
  feather }: between x0 and x1 the paving's top melts away over `depth` px (feathered at the ends), so the
  church's own walls and steps run down into the street. Set in stageVillage.js on the 'gate' section (44 px,
  the church's width). Code only, no new art. dist/game.js rebuilt.
- 23 November 2026 (cloud, branch `claude/project-thread-vo7ae1` rebased on main 01d9ab1; ON MAIN (Nick: "push"), NOT on itch).
  ARROW MARKS GO WITH THE ARCHER POST (Nick: "red circle arrow marks stay on the ground if you destroy the archer
  tower"). Stage.updateBombard now tags each shell with the post (`silence` prop id) that loosed it and drops a
  wrecked post's shells (and their painted landing marks) at once; a bombard hazard left behind (out of
  updateHazards' range) clears its shells instead of freezing them on the ground. logic-test mill-archers test
  covers both.
- 23 November 2026 (cloud; ON MAIN (Nick: "finnish and push all"), NOT on itch).
  THE BLACK KEEP SCENES, final pass (Nick: "drastically enhanced to their final versions... cohesive... hyping up
  the Oathkeepers and with each scene building tension"). src/scenes/CutawayScene.js rewritten; design and the
  art still to paint: docs/black-keep-scenes.md. All five scenes now share one shape: the painted Keep from
  outside with the chapter (I-V) and more fire on the approach each time; the throne room with a camera that
  cuts to whoever speaks, a hall that remembers (crack, thrown map, captain's ash) and a guard that deserts
  (6/4/3/2/0); the war map insert (the Oath Keepers' token takes the next place, "FOUR ROADS..." to "NO ROADS
  LEFT"); then the oath, one line more each scene, whole in V with "THE OATH WILL BE KEPT". Rewritten lines name
  the Oath Keepers and show the king's men fearing them. The messenger/captain/guards are the painted Ashen
  grunt; the king's theme (showdown) plays under every scene. Headless shots of all five checked frame by frame.
  Round 2 (Nick, same day): the F8 menu plays any of the five (ArenaScene.playKeepScene freezes the fight and its
  sounds behind it, then brings the level's music back); the war map is now its own last part after the oath,
  timed to Nick's track assets/audio/war-map.mp3 ("14 Ending", MUSIC.warmap): accents at 3.9 / 8.15 / 12.2 /
  16.3 s set the token down, land it, ring the next place, push in on the Keep; it fades to black with the music.
  Headless tip: the Title scene crashes headless Chromium; stub Title's create/update before it starts and
  abort unneeded assets with page.route, then start 'Cutaway' directly.
  Round 3: ALL ITS ART PAINTED in ChatGPT on the PC and wired in: the war map (keep-war-map.jpg), the kneeling
  messenger (grunt_kneel.png), King Vaurath's four acts (king_vaurath_rage/hurl/cast/defy.png via kingPose) and
  Malgor's fallen helm (malgor-helm.png). Nothing in these scenes is code-drawn any more except effects.
- 20 November 2026 (cloud, branch `claude/project-thread-snjnrt` rebased on main 1e158b7; ON MAIN (Nick: "push all"), NOT on itch).
  WAR HOUNDS HUNT LIKE DOGS (Nick: "the dogs kind of just shuffle around weirdly, they need animations and
  different things to do"). The cause: hounds used the man's brain (face the hero always, full pace or stop), so
  circling was a sideways slide, and the painted walk strip's 6 cells are nearly the same pose.
  1. entities/HoundHunt.js (data/enemies.js `hound.hunts`): modes stalk, circle, flank (wide arc to his back, in
     from behind), rush (snap / pounce), bark, howl (first sight, or a packmate killed), retreat (after a bite;
     bolts when hurt), sniff (no hero near), plus a skitter back from a swing (30%). Faces where it runs, eases
     in and out of a pace, keeps room from packmates. World dice only (online-safe). `f.hunt.mode` for the view.
     The pack (WoodTraps.packScript): a hound whose turn it isn't hunts with noAttack (circles on its own place
     on the ring, barks, howls); the turn hound tells, then rushes. Joren's tree hounds rush when pulled off.
  2. view/HoundView.js paint(): galloping bound/pitch at speed, low creep stalking/retreating, nose-down sniff,
     bark head-snaps, howl (react cell 0), cringe on a hit (doom cell 0), flat out when knocked down (doom 3),
     thrashing when grabbed, a squeeze on turning, breathing idle (atk1 cell 3). Optional strips used as soon
     as they're listed in SPRITE_SHEETS: hound-run/idle/bark/howl/sniff/flinch/grabbed. Prompts:
     docs/hound-art-prompts.md (= project files hound-art/prompts.md). Barks/sniffs fire events
     (houndBark, houndSniff) that play `houndBark` / `houndSniff` sounds once recordings are added to Sfx.js.
  3. tools/hound-preview/index.html: hounds hunting a standing hero with nothing else loaded (?n=3), for shots
     from the cloud (the full game OOMs headless). Before/after gif: project files hound-art/.
  4. logic-test: new lone-hound test; the Houndmaster chain test puts the hero on whichever side of him has room.
- 20 November 2026 (cloud, branch `claude/project-thread-gp94mg` rebased on main 1e158b7; ON MAIN (Nick: "push all"), NOT on itch).
  THREE LEVEL 2 FIXES from Nick:
  1. CHAIN THROWS ("ashen grunt's chain breaks in pieces visually"): new src/view/chainDraw.js draws one connected
     iron chain (dark spine under overlapping flat/edge-on links). Used by SpriteEnemyView.drawHook (the Butcher's
     meat hook and the Stalker's chain sickle; laid from the hook end so links ride out with it) and WoodTrapsView
     (the Houndmaster's whirl over his head and the chain on a caught hero). Was a dotted row of 4 px squares.
     Before/after: project files chain-throw/before-after.png.
  2. FROG SOUNDS ("wayyyyy overdone"): it was the wading sound. wood-wade.wav was a glug with one ~1.35 kHz tone,
     played for every wader (hounds, men, villagers) every 20 frames at +-160 cents: a frog chorus. Now a soft swish
     cut from the tail of water-splash.mp3 (tools/sfx-gen/wood-recorded.sh), heard only for heroes, every 36 frames,
     volume 0.22, spread 40, minGap 420 ms.
  3. SITTING DOGS ("just sit there you cant hit them"): the kennel pens' hounds were set down a section early,
     invincible behind bars, and sat in view as you came up from the convoy. No hound waits in a pen now
     (WoodTraps.updatePens); when a phase or pensAtStart opens a pen, its hounds run in from off-screen on the pen's
     side (openPen). Slamming a knocked-down hound into an open pen still works. Logic tests updated (and the
     chain-drag test now puts the hero on the roomier side, it was timing-fragile against the right wall).
- 20 November 2026 (cloud, branch `claude/project-thread-i5k685`; ON MAIN (Nick: "push all"), NOT on itch).
  GALLOWS WOOD ART ROUND 4 (Nick: hanged men "look bad, TOtally fix this"; "the signal lantern needs GOOD ART"; the
  cage-cart rock's "flat straight lines"; "the trees cut off in the sky really abrubtly"; "the horns need art"):
  ChatGPT paintings made in Nick's Chrome (raws: project files level2-art-nov20/raw; cut by tools/cut-wood-art.py,
  which now also splits touching halves by box and greys purple smoke).
  1. Hanging tree (data/hangingTree.js, NpcView.drawHanged): three shrouded dead (hanged_1..3; ChatGPT refused
     uncovered hanged bodies), each rope tied under a real bough of hanging_tree.png, in front of the tree, slow
     sway + turn, wood light, shadow on the mud. Joren's rope starts at the bough tip (hold 96 -> 48).
  2. Signal lantern (WoodTrapsView.drawSignals): signal_lantern / signal_lantern_down, red fire glow + sparks.
  3. Cage carts' boulder + shelf (WoodView.drawShelf, terrain tags boulder/shelf): one painted outcrop; blocks now
     3856-4074 (+70) and 4074-4318 (+220); the relic crate on the shelf moved to x 4190.
  4. Treetops (WoodView.canopy): canopy.png band over the back wall's top edge.
  5. War horn (WoodTrapsView drawMarks): painted horn slung at the hip, raised and tipping up while blown, sound
     rings off the bell; when it sounds, rings out through the wood, a shake, rain shaken off the boughs.
  npm test passes. Cloud headless Chromium still runs out of memory booting the game (canvas renderer and
  aborting other levels' art didn't help): after shots need Nick's Chrome on a pushed build.
- 24 November 2026 (cloud, branch `claude/project-thread-boigcz` on main efead59; NOT pushed yet, NOT on itch).
  LOG PILE ROUND 2 (Nick: "breaking the rope is good except there's no way to hit anyone with it, they just go
  into the water and float away"). Why: the ford's second wave came from the far side (x 5560+), so the men stood
  up the bank of the pile, out of the trunks' way, and the trunks stopped dead at the water's edge.
  1. The second wave (bar the net woodsman on the far bank) now comes after Ansel from behind, wading the ford
     (spawns x 4420-4440): right under the trunks.
  2. Trunks plough on through the shallows (drag 0.988 a frame, they used to stop in ~20 px), bowling the men
     wading there, and only stop when they drop into the deep channel (then float off as before).
  3. Each trunk steers out to its own line across the road (TRAPS.logs.steer, PILE_LOGS tz) so the six cover
     the whole road front to back; a man is caught within 48 px either side, 54 behind / 18 in front.
  4. Heroes are never hurt by the trunks (it's their weapon). "CUT THE ROPE!" shows from x 5000 (men in the ford).
  New logic test: men charging across the ford at a hero by the pile; he cuts it, the trunks take them.
- 20 November 2026 (cloud, branch `claude/project-thread-boigcz` on main beecaf1; NOT pushed yet, NOT on itch).
  GALLOWS WOOD LOG PILE (the old ford; Nick: "breaking the log thing is soo bad, make them roll better, make the
  whole thing feel better"). The old version slid four flat painted logs down the screen as one wall.
  1. Sim (stage/WoodTraps.js updateRolls/rollLog, TRAPS.logs): cutting the rope makes the pile groan (22 frames),
     then burst. Its six trunks (WoodTraps.PILE_LOGS, matching the painted stack) come off one after another, each
     its own body: falls off the stack, bounces, hops over ruts, rolls down the bank WEST to the ford gathering
     speed (fanned out across the road), fetches up against blocks, splashes into the shallows, then floats off
     downstream and is gone. Deterministic (world.roll) for online.
  2. Hits: each trunk going fast bowls over whoever is in its way: men are killed and flung (Stage.hurt kind
     'log': big knockdown, 'CRUSHED!'), bosses lose 20%, heroes take 18 (not while the trunk is still spilling off
     the stack, so the one who cut it isn't hit). The trunk rides up over him and slows a little.
  3. Look (WoodTrapsView makeLogArt/paintRoller): each trunk is drawn end-on like the painted pile: the top log's
     cut end (cropped from trap_logpile) turning as it rolls, a sliver of the painted log's bark sliding over its
     top, shaded round; sinks into the water with a dark waterline, ripples. Shadows, mud kicked up behind.
  4. Feel: rope crack + creak on the cut, the pile shudders; the burst = logs thunder, heavy slam, shake 12,
     controller rumble, crows, dust/bark burst; a wood knock per trunk let go; slam + shake + dust on each bounce;
     splash + spray into the ford; body/bone hits, blood and shake on each man struck.
  "CUT THE ROPE!" now shows while men are between the pile and the ford (its lane x 5200-5540).
  No new art needed (it reuses trap_logpile and trap_log).
- 20 November 2026 (cloud, branch `claude/project-thread-ru32ee` on main beecaf1; NOT pushed until Nick says, NOT on itch).
  FREED VILLAGERS + CONVOY WAGON + NICHOLAS (Nick: saved NPCs "run away really crappy", "always the same few
  people"; the convoy wagon "needs to be bigger and feel better"; "you must see Nicholas"):
  1. Cause: every old villager/prisoner sheet's three run cells are one picture (the legs never swap), cycled on a
     timer, so they slid. New pool of 16 people in src/data/folk.js (men, women, elders, kids), each to be painted
     by ChatGPT as a 10-cell sheet (stand, cower, thanks, look back, 6-pose run with the legs swapping). Prompts +
     pose guide: docs/folk/. Bake: python tools/bake-folk-sheet.py painted.png assets/sprites/npc/folk/<name>.png,
     then add the id to FOLK_PAINTED (only listed sheets load). With none painted the old looks stay.
  2. NpcView folkFor deals them to freed crowds (barn groups, townsfolk, miners, convoy, cage groups; `folk` on an
     npc = preferred ids), nobody twice in a level. crowdHead: freed, they flinch then turn to the hero (some raise a
     hand); running, they string out (old ones hobble and fall behind), spread over the road, feet locked to the
     ground they cover, glance back now and then, and fade out near where they run to.
  3. Convoy wagon (data/stage.js PROPS.wagon): w 300 h 165 hp 12 (was 200/110/16), roof top 138, horses/traces
     scaled. StageView wagonHit (rocks on its springs, flash, sparks, splinters, darker each blow; at each third a
     creak, planks and iron off, a cry from inside) and wagonBreak (slam, shake, iron and planks everywhere, dust
     ring). Its prisoners are 5 now (people: 5, freeFor 95) and jump out of the back one by one.
  4. Level 2 end: freed villagers' gather spots moved behind and to either side of Nicholas (8550, 470).
- 19 November 2026 (cloud, branch `claude/project-thread-slyl5t` on main 2208944; ON MAIN (Nick: "push all"), NOT on itch).
  GALLOWS WOOD GROUNDING PASS (Nick: "objects still feel copied and pasted into the world, the trees and snares
  still feel off, the tree trap going over the river"):
  1. Streams and the ford's shallows (TerrainView streamRibbon/streamBend/streamBanks): banks wander instead of
     ruled lines, wet mud either side, stones half over the water's edge, darker water, a 130 px dark fade where
     they come out of the trees (they read as glass panels standing in the road). The shallows get banks too.
  2. Cage-cart mist (WoodTrapsView.drawMist): pooled soft 'glow' puffs instead of a grid of flat grey ellipses.
  3. Painted traps (pine stump/trunk, log pile, snares, deadfall, pen gates) take PROP_LIGHT.gallowsWood like the
     crates, with groundUnder contact pools (the pine's flat shadow ellipse is hidden when painted).
  4. Moved out of the water: lanterns 3080 -> 2990 and 5140 -> 4800; shallows narrowed to x 5000-5350; log pile
     5390 -> 5470 (dry far bank, its block and lane with it; barrel to 5560/492); deadfall 5040 -> 4880 (near
     bank under the pines). Snares moved to the road's edges (z 496 / 306 / 492); the hanging tree's keg off the
     lantern post. logic-test log pile test follows the new x.
  Screens: cloud headless Chromium runs out of memory booting the game; use Nick's Chrome (pump frames with
  game.step(), the tab runs ~1 fps in the background). Before shots: project files level2-grounding/before/.
- 18 November 2026 (cloud, branch `claude/project-thread-ts3chl` on main c3ed4c7; ON MAIN 18 Nov (Nick: "go go go"),
  NOT on itch). GALLOWS WOOD, the gameplay + sound half of "finish level 2" (a PC thread does the art):
  1. WADING: terrain kind 'wade' (stage/Terrain.js wadeAt): the old ford's stream spreads out knee-deep either side of
     the deep channel (x 4980-5420, all lanes). Anyone on foot in it walks at half pace (fighterStates walk: wadeMult;
     a roll through it is short), hounds and men too, and lame Ansel (Story.updateEscort). On the log bridge or a stone
     you walk dry. Drawn by TerrainView.drawWades (painted water, paler, the stone bed through it, ripples);
     WoodTrapsView.drawWading puts a ring of water round each wader's shins, spray at each step, wood-wade.wav.
  2. THE HOUNDMASTER'S HORN (WoodTraps.bossHornScript, TRAPS.bossHorn): from his net phase (half health) he backs off
     to the back of the yard and blows (bar over him, "STOP HIS HORN!"); hit him and it's broken off; let it sound and
     2, then 3 men come running from both ends (max 2 calls a fight, not while 5 are already up). Story beat 'hmHorn'.
  3. THE TREE LINE OPENING (stage/WoodOpening.js, data `openingScene: 'treeLine'`, `ruts`): the three walk in out
     of the dark to the trees, the convoy's wheel ruts, chain drag and bare footprints run ahead in the mud
     (WoodTrapsView.drawRuts), a new line "There. Lanterns, up the road." shows the convoy's lanterns going away
     between the trunks (cue { convoy }), then the howl and the crows. Started past section 0 or with the words
     already played, it ends at once. Same shape as VillageOpening (active/progress), so the HUD hides and the
     companions walk in with them.
  4. SOUNDS are recorded now (tools/sfx-gen/wood-recorded.sh, sources in tools/sfx-gen/recorded-wood/, credits in
     assets/audio/sfx/wood-recorded-SOURCES.txt; all public domain or CC0): howl = Yellowstone wolves (NPS),
     crows = Yellowstone ravens + Kenney wing flutter (the crows are heard again: WoodTrapsView.crowBurst), horn =
     a hunting horn, whistle, whip crack, a seamless rain loop, and the wading slosh (Wikimedia Commons). Got them
     through Nick's Chrome (one download per new tab: Chrome blocks a second download from the same tab) packed into
     one file, then device_stage_files. tools/sfx-gen/wood.js no longer writes any of these.
  Tests: logic-test (horn, shallows, opening); the escort test now holds its grunt beside Ansel.
- 18 November 2026 (PC ChatGPT, branch `claude/project-thread-yllxzx` on main c3ed4c7, ON MAIN 18 Nov with the gameplay
  half, NOT on itch): GALLOWS WOOD ART ROUND 3 (Nick: "both" = the level 2 art half). The Wagonmaster and the Houndmaster now
  have their own painted strips (enemyStrips `wagonmaster`/`houndmaster`, LOOKS -> butcher/stalker; the driver
  role picks it in ArenaScene.makeView; a boss's view is remade on bossSpawn so his `look` actually shows, which
  also fixes Orsk/Twins), hound drag poses (HoundView, `hound-drag`), snared stalker/butcher/hound poses
  (snaredArt.js, per-pose `reach`), two draught horses pulling the convoy wagon (StageView.horses, `horse-pull`),
  three new wood villagers (NpcView WOOD_LOOKS). All view-only. Details and chats: docs/campaign/level2-art-round3.md.
  Checked in Chrome on the PC (convoy, kennels, a forced latch and snare, the cage carts). The PC has no node:
  run npm test and rebuild dist/game.js (npm run bundle) in the cloud before main.
- 16 November 2026 (PC ChatGPT + cloud, branch `claude/project-thread-5hgifd` on 4c5cf60, NOT on main until Nick says push): ORYN'S OWN ART
  for his second set. Nine ChatGPT strips (docs/mage-art-prompts.md section 13: updraft, skyfall, meteor, jab, twirl,
  vault, grab, block, finSpires) baked by tools/bake-oryn-strips.py into assets/sprites/heroes-hd/oryn-mage-<name>.png
  (one scale for all, sized off grab pose 0 = his idle; the red lantern glow turned blue to match his orb), listed in
  src/data/orynArt.js; plain strips in assets/sprites/strips/mage_<name>.png. HERO_ANIMS.mage now uses them for the jab,
  twirl, vault kick, Updraft, Skyfall, Meteor, Stone Spikes, Tempest, grab/throw, block, body/head hits, death and the
  Impaling Spires finisher. Cataclysm medallions (Live Wire, Stone Spikes, The Tempest) painted: noIcon removed.
  Originals: /mnt/project-files/oryn-art/ (the bake script reads them from art-incoming/oryn-second-set/, not in git).
- 16 November 2026 (cloud, branch `claude/project-thread-xchgku` on 4c5cf60; NOT on main until Nick says push,
  NOT on itch). GALLOWS WOOD FIXES (Nick's notes):
  1. The ford's invisible river (trap 'current', almost transparent) is gone, code and test.
  2. LOG PILE never worked: its `roll` field was read as the convoy wagon's `roll` by Stage.updateRolling, which
     set its x to NaN the moment the ford fight began; and it sat on its own solid block's top (y 90, out of
     reach). Now `lane` (data + WoodTraps + WoodTrapsView) and `y: 0`. Test added.
  3. The swinging log (blade hazard) is now the DEADFALL trap (WoodTraps type 'deadfall', TRAPS.deadfall): a
     tripwire across the lane at x 5040 z 360; anyone tripping it hears the rope go, 22 frames later a spiked trunk
     swings in from above the top of the screen (damped pendulum), smashes men (trample: gibbed), 22% of a boss,
     45% of a hero (once a drop), swings itself out, is hauled back up and re-set. View: drawDeadfall; painted log
     with code-drawn stakes until ChatGPT `trap_deadfall` (prompt /mnt/project-files/level2-art-nov16/prompts.md).
  4. Cage carts: blocks widened to the painted wheels and dirt (z1 352 / 462); lock spots carry `h: 0`
     (Story.pickLock uses lock.h) since the prisoners now stand inside the block.
  5. Houndmaster `size: 1.2`; his escort is gone: boss `pensAtStart: [1]` opens the middle kennel (now 2 hounds)
     once he has walked in; the pack phase opens pen 0, the frenzy pen 2.
  6. Felled pines (painted): split into a stump that stays and a trunk hinged at the notch (PINE_HINGE); the fall
     shivers, leans, accelerates (exp curve), then drops off the stump, bounces twice; bigger shake, logs thud,
     splash only over water.
  7. Snares: the man hangs by the boot (SnareHang footOf finds the lowest painted boot), higher (HANG.clear 44).
  8. CHATGPT ART round 2 (made in Nick's Chrome, saved to Downloads, staged to the cloud): trap_deadfall,
     net_fly/net_down (the Houndmaster's net, flying and fallen over a man), snared_grunt_1..3 (a grunt upside
     down by one ankle: swinging, grabbing his leg, limp; data/snaredArt.js gives the knot spot; SnareHang swaps
     the sprite's texture while he hangs). Resized by hand after tools/cut-wood-art.py (deadfall 920 wide, nets
     440): rerunning the cut script would put them back to 720 tall. Other enemy types still hang as their own
     sprite upside down (prompt for stalker/butcher/hound poses: /mnt/project-files/level2-art-nov16/prompts.md).
- 16 November 2026 (PC + cloud, branch `claude/project-thread-xbq83e` rebased onto 4e5fd2a, Nick: "push all"; ON MAIN, NOT on itch): DEADLY KOMBAT SOUNDS
  (Nick: "use them for the game to better the game"). 24 more takes from @danielsoundsgood's free pack,
  trimmed + mono in assets/audio/sfx (list in deadly-kombat-LICENSE.txt; keep the credit line), keys dk* and
  lists `DK` in core/Sfx.js. Tree chop (WoodTrapsView) = wood bat hits pitched down (crow squawk left to the
  Level 2 thread). Mage force blast / blink / wall slam / wall hit and Vexa's swings, kick, knife, fan, star hit,
  dive landing = DK whooshes/impacts (MAGE_SOUNDS, ROGUE_SOUNDS). ArenaScene: a hero being hit now sounds
  (body/face, heavy when crit or >=12% max health), a low body thud under Rurik's cuts, bone crack on crits,
  body-hit under kicks, a finisher thud on every kill. Cloud rebundled dist/game.js and ran npm test before main.
- 15 November 2026 (cloud, branch `claude/project-thread-o88yqk`, Nick: "work on these points" on the level 2
  to-do list; NOT on main until Nick says push, NOT on itch). GALLOWS WOOD, finishing pass:
  1. SOUNDS (Nick: "random bird squawk, hitting the tree sounds horrible"): wood-fall/logs/creak/snare/net
     are recorded Kenney CC0 now (the chop is the Deadly Kombat thread's, xbq83e) (tools/sfx-gen/wood-kenney.sh, sources tools/sfx-gen/kenney-wood/); wood.js no
     longer writes them. The crows go up silent (wood-crows.wav and woodCrows removed). Still code-made: howl,
     horn, whistle, whip, rain.
  2. SOLID: standing pines and the signal lantern are SOLID_PROPS; blocks for the log pile and every lantern post.
     The log pile shows "CUT THE ROPE!" while men are below it (Nick: "trees cut down and tied up for no reason").
  3. KENNELS (stage/WoodTraps.js): a hound knocked down in an open pen's mouth gets the gate slammed on it
     (penSlam; he whistles a slammed pen open once more); his CHAIN from the pack phase (tell 38 frames, drags
     the hero in, a dodge or 3 presses break it); his last hound dead in the frenzy he BREAKS (slower, weaker,
     b.sentence.last overrides his last words: Sentence.js merges b.sentence).
  4. PACK: two hounds or more loose circle the hero and go in one at a time ('!' tell, packTurn); a bite can
     LATCH (30%) and drag him, mash to shake it off (hound field latchOn, hero field latch).
  5. MIST over the cage carts (section `mist`, prop kind 'signal'): while the lantern burns, up to 3 more men
     come (from off screen); smash it and no more. Fog thins round each hero (WoodTrapsView.drawMist).
  6. Opening: a howl far off and crows going up between the lines (line cues { sfx } / { crows }).
  7. Moonlight shafts at the hanging tree and the kennels (stage `moonlight`, view/WoodWeather.js).
  Tests: logic-test kennels / pack / latch / mist. Art still wanted from the PC (ChatGPT): Wagonmaster and
  Houndmaster strips, hound grab/lunge, painted upside-down poses, convoy horses, Joren up the tree, villagers.
- 14 November 2026 (cloud, F8 fix): F8 test menu lists only the six campaign levels as "Level N: NAME"
  (view/TestNavigator.js levelChoices), groups the quick jumps (Level 1 moments, Combat tests) and adds a
  Practice yard button; the Director's Cut's Oath Road and Gallows Ascent are gone from F8 and from
  PAGE UP/DOWN (config/testMode.js campaignLevels). NOT on itch.
- 14 November 2026 (cloud, Nick: "push all"): MAIN 7699b27 = snared men hang upside down by the ankle
  (view/SnareHang.js, all fighter views; WoodTrapsView.drawSprung), Vexa's shuriken fixed (it went down the
  spell path once its painting landed and drew fireball-sized; damage 4 -> 9), new mechanical widow mine
  sounds + rogue-mine-blast.wav (tools/sfx-gen/rogue.js). NOT on itch.
  Gallows Wood trap art round 1 (ChatGPT, PC; raws in project files level2-art-nov14/raw and on the PC in
  assets\incoming\level2) is ON MAIN too: notched pine, log pile (+ loose), rolling log, snare (set + sprung: its
  painted noose is drawn round the hanging man's boots), stake pit (mat + open), kennel pen gates, three front
  ferns, and a new wall.png without the repeating shrine (magenta unmixed so the mist stays grey). Cut with
  `python tools/cut-wood-art.py <raw folder>` (wall: its `unmix`). Code drawings stay as the fallback.
  Still code-drawn in the wood: Wagonmaster and Houndmaster (no own strips), upside-down poses (the hit pose
  turned over). The stake pit at x3470 sits inside the ford's stream picture and is hard to see: check it.
- 14 November 2026 ~21:10 (cloud, Nick: picked recorded sounds): WIDOW MINE SOUNDS are now recorded Kenney CC0
  samples (assets/audio/sfx/mine-set/arm/tick/blast.wav, licence kenney-LICENSE.txt) instead of the code-made
  rogue-mine-*.wav (deleted). tests/shuriken-view-test.js guards the small star (fix itself landed in 7699b27).
- 10 November 2026 ~02:20: ITCH IS LIVE at main 09beb4a, upload 20408658. 871 files, one-file
  dist/game.js bundle; the page works again (it replaces the broken 1097-file upload). The page's
  Credits line for @danielsoundsgood is kept. EVERYTHING BELOW IS NOW ON ITCH, including the entries
  that still say "NOT on itch" (arrow landing mark, Rurik's walk, throat blood, Vexa's new art).
  A stray build copy sits on Nick's PC at C:\Users\nickr\Documents\ba-release-09beb4a: harmless,
  do not upload it. Run only ONE upload thread at a time: Nick's "update itch" can land in the
  wrong thread (two ran at once on 10 November).

- 10 November 2026 (cloud, Nick: "push"): MAIN 363ffe2 replaces the thin code-drawn red ring where
  arrow volleys and catapult stones land with a painted ChatGPT marker (assets/fx/volley-mark.png,
  StageView drawLandingMark; the old ring is only a fallback). NOT on itch.
- 6 November 2026 ~00:45 (cloud): Nick said "push all". MAIN now carries throat finisher round 3
  (lnkhrt 7b7276b: waterfall neck blood, blade_hit_07 for the cut, dyed grunts keep their colour in the
  painted hold) and the REMOVAL of Rurik's blood buildup (Nick scrapped it: view/BloodCoat.js, its test,
  assets/sprites/heroes-hd/blood/, the blood bake tools and tools/blood-source are gone; enemy gore, floor
  blood and hit sprays stay). Vexa art NOT included. dist/game.js rebundled. NOT on itch (on hold).

- 5 November 2026 ~18:00 (cloud, branch `claude/project-thread-sx56s1`, NOT on main yet): MAGE MAKES MEN RUN
  (Nick: "the mage never gets enemies to run"). Men only flee once they lose an arm, and the Mage's lightning
  almost always killed them first (stage 1 could not maim at all), so no runners and his finishers never came up.
  Now: lightning strikes carry a maim chance (marked first zap 30%, 2nd strike 55%, 3rd / overcharge 75%),
  Thunder Staff 60%; a maiming spell that would kill a man above 30% health can instead blow his arm off and
  leave him alive (CombatSystem `blasted`); the rest of that combo's bolts skip him for 1 s (`maimedAt`).

- 5 November 2026 ~13:40 (cloud): Nick said "push all". MAIN now carries the throat finisher (lnkhrt),
  King Hakon smaller + click-through death scene (fxeojg 8b5185e) and the whole level 2 review build
  (bqq5g3: wall removed, Nicholas-only ending, traps/convoy/kennels/weather). dist/game.js rebundled.
  NOT on itch (upload on hold until Nick says "update itch").

- 5 November 2026 evening (cloud, branch `claude/project-thread-lnkhrt`, commits d1757ed + 9492593, NOT on main until Nick
  says push): THROAT FINISHER ROUND 2 after Nick said "looks rough in all aspects". The hold (frames 5-45) now shows ONE
  ChatGPT picture of Rurik and the victim together (seize, blade at neck, cut, shove): 14 strips
  assets/sprites/heroes-hd/rurik-{ulric,ulricOath}-pair-{grunt,stalker,butcher,ghoul,penitent,berserker,gladiator}.png,
  registered in src/data/throatArt.js (PAIR_DRAWN = release distance + neck offset per enemy). Victim sprite hidden while
  pairActive (SpriteEnemyView). Tight neck blood jet, dirt puffs at the knees. Re-bake new pair art with
  tools/bake-throat-pair.py; originals in /mnt/project-files/throat-finisher/pair-refs/.
- 5 November 2026 (cloud, branch `claude/project-thread-lnkhrt`, ON MAIN since 5 Nov push all): RURIK'S
  TAP-X FINISHER (THE THROAT) REBUILT (Nick: "the bad guys just shake and Rurik's animation is not that good").
  1. New timeline (THROAT in combat/Finisher.js): SEIZE at 9 (head wrenched back, short hit-stop), the blade
     ripped across at 28 (long hit-stop, slow motion, camera punch, streak, spray), held while he bucks, SHOVED
     at 54, staggers forward, drops to his knees at 70 (still pumping), pitches onto his face at 94, dead and
     counted at 104. The victim's motion is SpriteEnemyView.throatPhase (no more random shaking).
  2. Art, ChatGPT desktop on the PC (Bloody axe project): Rurik's 8 poses with Oathkeeper and with the old
     sword, baked by tools/bake-grab-strip.py (pose 7, 242 px) into heroes-hd/rurik-{ulric,ulricOath}-finCut.png,
     listed in data/throatArt.js (kept out of heroHdAssets.js), anim fin_throatCut. Every fodder enemy got
     assets/enemies/strips/<id>_throat.png (0-2 seized, 3-5 kneeling; back arm / front arm / both gone),
     THROAT_DRAWN in data/enemyStrips.js. Originals in project files throat-finisher/originals/.
  3. Test scene: F8 > "Throat finisher (tap attack behind a runner)" sends every enemy kind and arm state in turn.
- 5 November 2026 (cloud, branch `claude/project-thread-bqq5g3`, ON MAIN since 5 Nov push all):
  LEVEL 2 "DO ALL OF THIS" (Nick's ranked level 2 review, doc BEGFzgpVxJrRYFxTDwpBQv). Also carries
  the two waiting level 2 changes (wall at x520 removed; only Nicholas talks at the blocked road).
  1. Streams: ribbons that start where the painted mud starts (no more upright water pillars),
     darker water, worn banks, log rafts / rough stepping stones over them (view/TerrainView.js).
  2. Traps and set pieces, all sim in stage/WoodTraps.js (view: view/WoodTrapsView.js), tested:
     notched PINE (chop it: it falls across the stream as the bridge; crushes men under it), LOG PILE
     at the ford (cut it: logs roll down the road), SNARES (mash to cut free), STAKE PIT (impales men,
     a fifth of a hero's health), the ford's CURRENT (pushes you downstream; a man knocked down at
     the edge is swept away), SWINGING LOG hazard (blade look 'log'), readable AMBUSHES (men hang
     in the branches for a tell, crows go up), HORNBLOWER ('grunt:horn': runs to the back and blows;
     a hit breaks it off; unstopped, more men come), WOODSMAN with a net ('stalker:net').
  3. CONVOY: the wagon's roof is a moving floor (Terrain kind 'cart'); the Wagonmaster
     ('butcher:driver') whips from the bench; stop the wagon by wrecking it, knocking him off, or
     felling the second pine across the road ahead (prop.halted, not roll data: it is shared).
  4. KENNELS: hounds wait behind pen gates (penned: not foes, untouchable) and come out at the
     Houndmaster's phases (pack 0.66 = pens 0+1, net 0.5, frenzy 0.33 = pen 2 + a stalker); his
     whistle sends every loose hound in, two pounces each; from the net phase he throws nets.
  5. Weather and light (view/WoodWeather.js): drizzle, splash rings, front ground fog, lantern
     pools, foreground ferns; FireLight lights fighters near the lanterns. Music only while fighting,
     rain loop between (core/WoodMusic.js). New synthesized sfx: tools/sfx-gen/wood.js.
  6. Villager looks per NPC (NpcView WOOD_LOOKS), cage carts use the cagecart art, ground darker.
  ChatGPT art still wanted (code-drawn stand-ins now): notched pine, log pile, rolling logs, snare,
  stake pit, pen gates, Wagonmaster, Houndmaster strips, ferns, wall.png without the baked shrine.

- 5 November 2026 (cloud, branch `claude/project-thread-4ru27l`, NOT on main until Nick says push): MAGE
  FIXES (Nick: he shocks himself, the hold-Y finisher stopped blowing them up, give X a great new
  finisher, his wall art must be much better).
  1. The OVERLOAD backfire from the Nov 4 rework (spam the lightning and his own storm shocked and
     stunned him) is gone entirely (kit.overload, backfire, its FX and sounds). Test: spamming Y never
     costs him health or a stagger.
  2. HOLD Y: the rework had cut a full overcharge into an unmarked man to a 0.45x zap, so it stopped
     killing. A held bolt now hits at full weight marked or not, and a man it would kill is thrown up
     on the current, held crackling, and blows apart in the air 20 frames later (Storms.burst in
     combat/Storm.js, kit.bolt.charge.burst; FX overchargeHold/overchargeBurst in MageFX). The
     runner finisher ARCANE RUPTURE (Y behind a runner) was checked in the browser: it still lifts and
     explodes them.
  3. X behind runners is now IMPALING SPIRES (MAGE_FINISHERS.spires): staff slammed down, the floor
     splits to each runner, a spire of the spiked-wall stone bursts up through him and hoists him
     (his painted <enemy>_impaled pose, twitching, blood running down the spire), then the fist and
     the spires shatter and drop the bodies. Storm Judgment's code is kept but no button starts it.
     Hero pose: finEmbers frames (fin_spires in heroStrips.js); a dedicated ChatGPT strip would be better.
  4. SPIKED WALL ART: ChatGPT (Chrome, chat "Create Stone Wall Sprite") painted 6 spiked slabs and a
     blood-soaked copy: originals in art/mage-wall/, repacked one slab per cell into
     assets/fx/spikedwall-strip.png and spikedwall-red-strip.png (FX_STRIPS spikedwall/spikedwallRed).
     The spiked wall uses them instead of the earthwall slabs + drawn triangle spikes; the red copy fades
     in on slabs men are impaled on. The spires use the same art.

- 4 November 2026 (cloud): ITCH'S 1000-FILE LIMIT. itch refuses to unpack an HTML zip with more than
  1000 files; with Vexa's art the build had 1097 (upload 20285996 broke the page). Fix: the release
  now ships ONE code file, `dist/game.js` (esbuild bundle of src/, made by `npm run bundle` =
  tools/bundle-game.mjs), instead of the ~186 files of src/: 912 files. `dist/game.js` carries a
  hash of src/ on its first line; `npm test` (tests/bundle-fresh-test.js) fails until you re-run
  `npm run bundle` after ANY change in src/, so commit the fresh bundle with every code change.
  tools/build-release.py (python, the PC build) uses the bundle only when its hash matches src/
  (line endings ignored), else warns and ships src/; it STOPS before zipping when the build has more
  than 1000 files. The .ps1 build does not bundle: keep using the python one. If ChatGPT/Codex edits
  src/ on the PC, the bundle goes stale there and the PC can't re-bundle (no npm): send src to the
  cloud to bundle and push.

- 4 November 2026 (PC, branch `claude/vexa-art`, bundled in three parts; cloud fetched them and
  fast-forwarded main to b89a4ae, Nick: "push all merge all update itch"; itch upload started from
  this main): VEXA'S SECOND SET PAINTED (docs/rogue-art-prompts.md jobs 11-20,
  ChatGPT, chat "BA · Rogue · Strips"; originals in art-incoming/vexa-second-set/ on the PC). Strips
  rogue_rush, backstab, cuts, night, grab, moves2, rollUp, rollDown, block baked by the new
  tools/bake-vexa-strip.py into HD sheets vexa-rogue-<name> (listed in src/data/vexaArt.js and
  added by view/heroHd.js, like grabArt.js, because the compile-hero-hd.mjs catalog is not on the
  PC). HERO_ANIMS.rogue now uses them: rush, backstab, cuts, smoke, nightfall, grab (no longer
  `pending`), sweep/knife/mine/fan/vault (moves2), block (+ a blow on the guard while blockstun),
  hitstun, stagger, a new `death` (falling, dead) and dodgeUp/dodgeDown (StripHeroView now plays
  them when she rolls up or down the lane, and frog-marches her neck grip through grab poses 2-5).
  Her blood: ChatGPT repainted run, idle and combo1 bloodied (tools/blood-grid.py lays the clean
  poses out; line-up + soak as Rurik's; sources in tools/blood-source/vexa-*), and
  `tools/bake-blood-layers.py --vexa` baked a layer for all 27 of her sheets (VEXA_BLOODIED lists
  them). Her 12 skill medallions were painted in the skill-icon chat ("Create skill icon sheet")
  and cut by tools/cut-skilltree-art.py (now cuts any sheet whose original is given). All tests pass.

- 4 November 2026 (cloud, `claude/project-thread-xlx2i8`, Nick: "push": ON MAIN, not on itch): LEVEL 2
  POLISH, TIER 1 (Nick: "go" on the plan https://claude.ai/artifact/9CQVtZ7BdfPyfCEcmQuQrj). Gallows
  Wood stops copying the village: JOREN is no longer on a rope (that was Irvolino's beat): he slipped
  his noose and climbed the hangman's rope out of reach, two hounds leaping under him (rescue
  `treed`, stage/Story.js `updateTreed`, TREED; his grip goes while hounds are within reach; at 0
  he falls, lost). The hounds stay at the tree (`worry` on a spawn spot, entities/Enemy.js) until a
  hero comes within 150 px or hurts one: pull them off or kill them. Two dead hang from the tree
  (npc pose `hanged`, view only). THE CONVOY's last wave is the kennel wagon's hounds, not a thrall
  horde (`waveStart` event -> beat `on: 'wave:<section>:<n>'`). Shrines solid at the back of the
  road; props grouped by owner (camp, hangmen's kit, spilled loads, washed-up barrels, kennel feed);
  two secrets (a poacher's charm behind the start, pickup `charm`; a relic on a high rock shelf in the
  cage carts, 150 over its boulder: double jump / Oryn's rise / Wind Step); a word from each of the
  saved at the blocked road. Joren, the hanged and the shelf are code art: ChatGPT jobs are in the
  plan doc's checklist (Joren hanging and dropping, dead on the tree, a stump and a shelf).
- 4 November 2026 (cloud, `claude/project-thread-skkc3r`, Nick: "push all": ON MAIN, not on itch):
- 4 November 2026 (cloud, `claude/project-thread-skkc3r`, Nick: "push all", juggle lesson "push": ON MAIN, not on itch):
  THE PRACTICE YARD, a tutorial in its own space (Nick: "shows the player quickly, not too wordy, lets
  them try all the mechanics for each player, hiding the higher cool stuff that's unlocked"). Title
  menu: PRACTICE, then pick a hero. One small yard (data/stagePractice.js, kept OUT of STAGES: the
  arena loads it through ARENAS in data/stages.js), a card top centre with one move and its buttons
  (view/TutorialCard.js; pad labels once a pad is connected), ticked off when done, D-pad left / X
  skips. Lessons per hero in data/tutorial.js (Rurik 13 incl. the X X Y Y juggle into the Sunder, Oryn 13 with the rework's Thunder Staff, twirl and pole-vault kick, Vexa 16 with Thousand Cuts, Shadow Rush, Backstab and Fade; base kit only, no
  skill-tree moves): when the Mage or Assassin rework changes a kit, change their list there. Logic:
  stage/Tutorial.js (two grunts stand at posts and never fight back, Enemy.js `dummy`; one who does
  for BLOCK and after the end). Hero can't die, full mana/stamina, no skill picks or trophies, earns
  no blood. tests/tutorial-test.js plays every lesson of every hero with its own buttons. No new art
  (grunts as sparring men, the castle ground, the NEW ABILITY plaque style). The headless browser in
  the cloud crashes starting ANY level (Oath Road too), so it was not seen running in a browser here.
- 4 November 2026 (cloud, `claude/project-thread-m3u9qp`, Nick: "do all of this" on the Assassin
  review; Nick: "push all", juggle lesson "push": ON MAIN, not on itch): VEXA'S SECOND SET, one move for each of Rurik's
  slots (combat/RogueMoves.js): SHADOW RUSH (sprint + attack), BACKSTAB (hold attack), THOUSAND CUTS
  (4th hit now launches; heavy follows him up), FADE (jump + away out of any attack). Her mark now
  pays out solo (`markCash` moves, CombatSystem). Her SKILL TREE (data/skills.js SKILL_TREES.rogue):
  Widowmaker (Third Mine, Shrapnel, Chain Reaction: Mine.js), Deathmark (Long Mark, Spreading Mark,
  Executioner's Mark), Skydancer (Fan of Steel, Skull Step, Falling Star), Nightblade (Killing
  Rhythm, SMOKE BOMB on D-pad down, NIGHT FALLS ultimate). Her own sounds made in code
  (tools/sfx-gen/rogue.js -> assets/audio/sfx/rogue-*.wav). The new moves use BORROWED POSES and
  her twelve skills a plain stand-in medallion until ChatGPT paints them: prompts 11-20 in
  docs/rogue-art-prompts.md (PC job). Blood coat ready for her (`VEXA_BLOODIED`, BloodCoat.js) and
  her grab strip (`grab`, pending) once painted.
- 4 November 2026 (cloud, `claude/project-thread-l63s14`, Nick: "push": ON MAIN, not on itch): THE MAGE
  REWORK (Nick: Y Y Y "feels like a cheat code", "even hitting with the staff is boring", spiked wall
  idea). Plan doc: https://claude.ai/artifact/LGbuXXYizuXUVMbWqeHMUh. Code (all in data/characters.js
  mage + combat/Mage.js unless said): STATIC marks from staff blows (`kit.static`, CombatSystem adds
  them); a bolt into an unmarked man is a short zap, marked = full strike, spent by the 3rd strike;
  bolt range 380 -> 250, mana costs up, regen 5 -> 3, staff refills 1.5 per damage; OVERLOAD
  (`kit.overload`) backfires on spam; Y, Y, X = THUNDER STAFF (`moves.thunder`); tap forward + X =
  LANTERN JAB (`moves.jab`, pierce); hold X = STAFF TWIRL (`twirl`/`twirlEnd`, arrows glance off:
  Stage.hurt); sprint + X = POLE-VAULT KICK (his `moves.shoulder`); heavier staff hits, the 3rd
  bowls. Staff arcs in blue-violet (Smear.js palettes 'arcane'/'storm', StripHeroView draws them).
  SPIKED WALL (combat/Barrier.js `spiked`, `cfg.earth.spikes`): a man hitting a face at 300 px/s+
  is impaled, hangs (`f.wallPin`, SpriteEnemyView uses his `_impaled` pose), slides down, drops
  when it falls; slower = grazed; bosses never pinned; style points (Style.js `spiked`). Spikes and
  blood are code-drawn in MageFX EarthWallView, and the new moves borrow poses: ChatGPT jobs listed
  in docs/mage-art-prompts.md section 10.
- 4 November 2026 (cloud, `claude/project-thread-fxeojg`, Nick: "push all" / "push": ON MAIN with all his art, not on itch): KING HAKON,
  THE OATH KING (Rurik's father; not Vaurath). Level 1: he holds the way into the market square
  against six Ashen men (x ~1760, out of sight while you fight the road); a hero reaching x 1440
  after the road is won starts it: letterbox, his name in gold, six real kills each its own
  fatality, slow motion on the last, his roar, the held parting 'kingParting' (Mira's cry; they
  swear to meet at the church), then he runs off up the lane and the square's fight starts
  (square.fightAfter). The church farewell now opens on that promise. Code: stage/KingHakon.js,
  view/KingView.js, HUDScene.kingCard, ArenaScene.setupKing, tests/king-hakon-test.js.
  ART (ChatGPT, prompts docs/king-hakon/king-hakon-art-prompts.md, PC Downloads\\king-hakon\\, chat "Create Hakon Sprite Sheet"): ALL IN (stand, run, strike a/b sheets; portrait assets/ui/portraits/king.png; assets/cinematics/king-parting.png shown on "Swear it"; king-crown.png on the church steps by his hand).
  Re-lay a new sheet with `python3 docs/king-hakon/relay.py in.png assets/sprites/npc/king_<name>.png 4` and set its `height` in data/levelArt.js (crown to boots about 310).
- 4 November 2026 (cloud, `claude/project-thread-jtx8mf`, Nick: "PUSH": ON MAIN, not on itch): Nick's
  second level 1 art review ("YES to ALL"). Code: street shouts on parchment, kept on screen and
  clear of the HUD (view/ShoutPlate.js); darker contact shadows (atmosphere.js softShadow);
  firelight on fighters near fires (view/FireLight.js, stageVillage `firelight`); sooty church with
  smoke (TownChurchView); fainter talk halos; leaner, darker stampede gore (Gore blowApart `lean`).
  ChatGPT art (PC, chat "BA · Level 1 · Review art 2", originals in art-incoming\level1-review-2\):
  roof_gap.png under the roofs' gaps (TerrainView burningCellar), chimney_cap.png for the boy's three
  chimney steps (drawChimney), smaller paving in ground_hall.jpg / ground_church.jpg (replaced),
  fg.png foreground strip along the bottom of the screen (VillageView drawForeground).
- 3 November 2026 (cloud, Nick: "push"): archer posts shoot 40% slower (ARROW_SLOW 1.4 on the
  gap between arrow volleys, src/stage/Stage.js) and their volley sound is 20% louder
  (VOLLEY_GAIN, src/core/BattlefieldAudio.js). ON MAIN, not on itch yet.
- 3 November 2026 (cloud, Nick: "push all"): rank screen (rmac4e 877a20e) and level 1 art review
  fixes (kfk79v 21f7db7) MERGED TO MAIN. NOT on itch yet.
- 3 November 2026 (cloud, `claude/project-thread-rmac4e`, now ON MAIN, not on itch):
  LEVEL RANK S / A / B / C on the victory screen. Grade: src/progression/LevelRank.js (points out
  of 100 for no deaths 25, health kept 25, best style rank 20, executions 10, villagers saved 10,
  secrets 5, time vs par 5; parts a level lacks are left out). S = 85+ AND no deaths, A 70, B 50.
  Stage.js now tracks `stats.damage` and adds peakStyle / bestCombo / maxHealth / par at the win.
  The stamp: src/view/RankStamp.js (S: darken, glint, gold slam, white flash, rays, embers,
  BLOOD AXE second blow; A red + flash + shockwave; B bronze + dust; C plain iron thud). It uses
  painted textures `rank-S`..`rank-C` if they're ever loaded; for now it is MedievalSharp
  lettering. tests/level-rank-test.js in npm test.
- 3 November 2026 (cloud, `claude/project-thread-kfk79v`, Nick: "YES FIX ALL" on the level 1 art
  review): now ON MAIN, not on itch. Code: enemy wind-up is a pulsing red edge
  (preFX glow, removed after the wind-up) instead of a solid red fill; parchment "..." bubbles;
  stampede hoofprints pressed into the mud; enemy health bars only for the man you hit, bosses and
  section champions (`stats.named`); village props a step darker, hay carts in the level light;
  opening mob spread out; dialogue key hints inside the box; gallows wood darkened. New ChatGPT
  art (made on the PC, originals in Documents\blood-axe\art-incoming\level1-review\, chat
  "BA · Level 1 · Review art"): own ground per village section (`assets/env/village/ground_*.jpg`,
  sections' `ground`/`groundFade`), two more house rows (`wall_b/wall_c`, chained into one
  <=4096 px wall texture), roof eave strip (`surf_eave.png`) and gable ends (`roof_gable.png`,
  TerrainView.roofEnds), three more bodies (`assets/env/bodies2.png`).

- 3 November 2026 (cloud, Nick: "push and merge all"): FOUR TEST BRANCHES NOW ON MAIN, NOT on
  itch: executioner floating boots removed (y1ni7o f12d42d), Rurik's grab hand on the held man's
  shoulder (0i504c c151cda), bloody Rurik blood-only layers (3etkgt f30dda0, note below), and more
  room to move (gl7gns 5fbe1fe: lane back edge 250 on every level, front 530, Terrain.js stretches
  ledges/pits laid at the old 282/520 edges). With the wind-up change below, main is ahead of itch
  by five changes. npm test passes. No unmerged test-branch work left.

- 3 November 2026 (cloud, Nick: "the hits come too fast", then "push"): ENEMY WIND-UPS 150 ms
  LONGER, ON MAIN (a5d4136), NOT on itch. `WINDUP_EXTRA = 9` frames is added to every enemy
  move's startup at load (end of `src/data/enemies.js`), combo windows shifted with it;
  `TELEGRAPH` minimums now 30 / 27 / 39 frames (500 / 450 / 650 ms). Damage unchanged.

- 3 November 2026 (cloud, `claude/project-thread-3etkgt`, now ON MAIN, not itch): bloody Rurik
  fixes. The whole-body ChatGPT repaints showed as a second Rurik (limbs/sword not where his own
  are), and every swing was drawn clean. Now every Rurik sheet has a blood-only layer
  (assets/sprites/heroes-hd/blood/, 1.7 MB, half size) baked by tools/bake-blood-layers.py from
  the ChatGPT repaints (kept in tools/blood-source/, out of the build). Re-run it (python3, needs
  opencv-python-headless + scipy) after any Rurik sheet changes, or that pose's blood won't line up.

- 3 November 2026: ITCH IS LIVE at main 5750081, upload 20259644 (replaced 20246803). Zip 463.1 MiB,
  unpacked 472.5 MiB (944 files) at quality 72 with the lossless PNG pass. Everything on main up
  to here is on itch (skill tree art, grab rounds 4-5, more player blood, level 1 props, juggle fix).

- 3 November 2026 (cloud, Nick: "push and merge everything, update itch"): every test branch
  checked against main. The only change still missing was the juggle drift fix from
  `claude/project-thread-8afo8z` (c5cc425): a juggled man's sideways speed bleeds off
  (`JUGGLE.airDrag` 0.9, carry 24 -> 10) so he comes down where he was hit, and Sunder's draw-in
  is a gentle capped nudge (`SUNDER.maxDrift`, `slack`). Now ON MAIN. Everything else on the old
  branches (cinematic end frame, pledge cut, HUD on pause screen, pikes, signpost, Irvolino
  waits) was already on main or replaced by later rounds. npm test passes. This main is the
  build for this itch upload.
  BUILD SIZE: at quality 72 this main was 500.5 MiB unpacked (over itch's limit). The
  `tools/build-release.py` packager now also re-saves every PNG it keeps losslessly
  (Pillow optimize, same pixels): 473.5 MiB unpacked, zip 464 MiB, at quality 72. Build with
  `python tools/build-release.py --quality 72` (the .ps1 has no lossless pass).

- 3 November 2026 (cloud): LEVEL 1 PROP LAYOUT REDONE (Nick: "the clusters of stuff, it's
  arranged stupidly"), ON MAIN (Nick: "push"), not on itch.
  `src/data/stageVillage.js` sections' props: every group now belongs to something you can see
  (a house door, Hale's table, the well, the mill floor, the stables, the hall) and stands
  against the house fronts at the back of the lane, or as a low line along the near edge
  (fence runs, a farmer's crates). The middle of the lane is left for fighting: the islands of
  crates in the road and the mill yard, the same three-barrel triangle in every section, the
  barrels on the mill signpost and the produce in front of the longhall doors are gone. Also:
  the stable master's shout waits for the section title card (it landed on top of it), and his
  barrel rack moved out from behind him. Before/after: project files
  `level1-props-polish/before-after.jpg`. npm test passes.

- 3 November 2026 (cloud, Nick: "push"): ON MAIN, not on itch: the
  SKILL TREE IS PAINTED (Nick: "make the skill tree look very high end", ChatGPT art). Candlelit
  shrine backdrop, a war banner per branch (the cloth is dyed in code, `banner-cloth.png` +
  `banner-trim.png`), iron-and-gold plaques (dormant / awake / major), 21 skill medallions, and a
  nine-sliced carved panel for the description (the trophies page uses it too). Assets
  `assets/ui/skilltree/` (~2.5 MB), cut by `tools/cut-skilltree-art.py` from project files
  `skill-tree-art/originals/`; keys in `src/data/skillTreeArt.js`. A new skill needs its icon
  painted and listed in the cut script.

- 3 November 2026 (cloud, Nick: "push"): ON MAIN now, not on itch: more blood on the player
  (`claude/project-thread-m9afol` e1e14ac). Close kills bloody him about twice as fast, the blood
  stays 40 s, and a new soaked stage (`tools/soak-bloodied.py`) goes past fully bloodied. Adds
  about 1.8 MB of PNGs (4 `heroes-hd/*-soaked.png`): mind the 500 MB itch limit. npm test passes.

- 3 November 2026 (cloud, Nick: "push"): ON MAIN, not on itch: THE OVERHEAD LIFT IS CUT (Nick: "i dont like the overhead lift ... make it
  better or cut it out"). Every grab is now the neck grab (bouncer march), whichever way the
  stick points. The yoke's `*_held.png` strips were removed from the game (originals in project
  files grab-throw/enemy-held/). THROWS (Nick: "make the physics of throwing feel better"): a
  real arc (vh 250, float 0.45), a 4-frame heave hitstop, the slam keeps half his speed and
  bounces him, then he skids (friction 0.9); a whoosh on the throw, a thud, jolt and dust on the
  slam. Thrown men SCREAM with the ledge-fall screams (ArenaScene.fallScream, shared with
  pitDrop so a thrown man who goes over a ledge screams once).

- 3 November 2026 (cloud, Nick: "push"): ON MAIN now, not on itch: grab and throw round 4
  (neck-grabbed enemies react: `*_scruff.png` nabbed / frog-marched strips for 7 enemies, and the
  yoke's shock holds to 70% of the hoist). Merged from `claude/project-thread-98rwfm` 736d1ea.
  npm test passes. Next itch upload should include it.

- 3 November 2026: ITCH IS LIVE at main ccc6dd6, upload 20246803 (replaced 20041047). Zip 485.9 MB,
  unpacked 496.9 MB at JPEG quality 72 (78 was 503.8 MB, over itch's 500 MB limit; the next art
  growth needs a smarter shrink). A first try, 20246541, cached CDN 404s and was replaced.

- 3 November 2026 (cloud, Nick: "push all and update itch"): main fb46c3f adds grab and throw
  round 3 (yoked enemies react: shocked when seized, kicking overhead; `*_held.png` strips for 7
  enemies). No other ready branch was left unmerged (32i4yn, 94qroq, zktpa8 are already on main).
  No ChatGPT build on the PC newer than 2026-10-25. This is the build for the next itch upload.

- 3 November 2026 (cloud, Nick: "push and merge all"): ON MAIN now, not on itch: props rounds 1-4
  (`claude/project-thread-b5hipz` ea6eb64), grab and throw rounds 1-2 (`claude/project-thread-98rwfm`
  7a3e22f), Hale the smith (`claude/project-thread-iyr5y2` 20a34de), bloodied Ulric v3
  (`claude/project-thread-m9afol` f53e514), on top of the boss-body fix and quieter sprint steps.
  The notes below that say "NOT on main" for these branches are out of date. npm test passes.

- 2 November 2026 (cloud, branch `claude/project-thread-98rwfm` on top of the props branch
  `claude/project-thread-b5hipz` + main, NOT on main, not on itch): GRAB AND THROW. D-pad right
  (F on the keys, NUM 9 for keyboard player 2) grabs the man in front (`combat/Grab.js`; no
  bosses or giants), hoists him and yokes him across the shoulders (walk slowly with him), the
  next press of grab / attack / heavy / kick throws him where the stick points. He flies flat
  and low (`GRAB.float`), plows through men (they go down and bowl on), smashes props
  (`Fighter.bump`) and a ledge's drop kills him (his thrower's kill). D-pad right still moves a
  story line on when nobody is in reach. Rurik's 8 painted poses: `assets/sprites/heroes-hd/
  rurik-ulricOath-grab.png`, baked by `tools/bake-grab-strip.py`, listed in `data/grabArt.js`
  (NOT in heroHdAssets.js, which the PC's compile-hero-hd.mjs regenerates). The ChatGPT
  originals are in project files `grab-throw/`. Mage and Rogue borrow poses for now.
  `tests/grab-throw-test.js`. `'grab'` is appended to `core/TickInput.js` ACTIONS (online).
  Round 2 (Nick: missiles mostly, plus a bouncer grip): 3 in 4 throws fly head first like a
  missile (`GRAB.missile`, `thrown.missile`, drawn with the enemy's painted `<id>_fly.png`
  strip when it's in: 0 stance for scale, 1-4 flying flat, head right; SpriteEnemyView
  grabSpin points him along his flight), the rest tumble. Pushing toward the man as you grab
  takes him BY THE NECK instead (`GRAB.neck`, `neckMarch`): held out at arm's length, feet
  barely off the ground, frog-marched where the stick steers, ramming men and props, then
  shoved away on the next press. Rurik's bouncer poses: `rurik-{ulric,ulricOath}-neck.png`
  (bake with `... 6 240`: sized by the upright pose 6; touching figures are split by growing
  each body outward).
  Round 3 (3 Nov, Nick: "when enemies get yoked up they must react ... a shocked look"): each
  enemy's painted `<id>_held.png` (0 stance for scale, 1 seized: shocked and upright, 2-5 flat on
  his back, head right, kicking and screaming; anims `seized` / `struggle`). SpriteEnemyView:
  past half the lift (`GRAB_FLAT`) he's drawn with the struggle loop laid across the shoulders,
  head the way the hero faces. Without the strip the old turned stance stays.
  Round 4 (Nick: "many enemies did not react"; ON MAIN 3 Nov, not on itch): the neck grab (stick toward him as you grab)
  used his plain walk. Now `<id>_scruff.png` for all 7 (0 stance, 1 nabbed from behind, 2-5
  frog-marched on his toes, flailing; anims `nabbed` / `marched`, listed in SCRUFF_DRAWN), and
  the yoke's shock holds to 70% of the hoist (GRAB_FLAT). Hounds (paper doll, no painted
  strips) still have no reaction. Cloud headless test: the full boot needs ~11 GB, block
  unneeded assets with page.route.
- 2 November 2026, round 4 (cloud, same branch, NOT on main): clusters rebuilt (Nick: "a case of
  tomatoes hanging halfway off a barrel"). data/stage.js PROP_LOOKS: each painted look's height,
  width/height, `top` (where a thing stood on it rests), `open`/`round` (nothing stands on it).
  Stage.js fitLooks sizes every prop from its look (seen = hit = stood on), picks flat-topped looks
  for bases and narrower ones for tops, keeps tops on the base. stageVillage.js `group()` lays each
  cluster by look; StageView draws a look to pr.h exactly (PROP_HEIGHT is gone).
- 2 November 2026, round 3 (cloud, same branch, NOT on main): props sized to the fighters (Nick:
  "a lot of them are tiny"): view/StageView.js PROP_HEIGHT fits each painting to a height (barrel 70,
  crate 60, stall 150, lamp post about 185) whatever size it was painted; data/stage.js PROPS w/h to
  match. Level 1 props re-laid in groups (by doors, the well, the market, some out in the street)
  instead of rows along the back and front edges. A tipped barrel rolls clear of the ones it was
  packed against. The test walker keeps to z 415: keep props off that line or it gets stuck.
- 2 November 2026, round 2 (cloud, branch `claude/project-thread-b5hipz`, NOT on main, not on
  itch). Nick: "the barrels and crates feel copy and pasted", knock crates over or off things,
  the lamp onto the cart "looked bad", "make more art", "replace ALL OLD OUTDATED ART", "ROLL
  through breakable objects". ChatGPT painted 12 sheets on the PC (the PC branch `props-v2-art`
  holds the originals in `assets/incoming/props-v2/`); the game loads them, scaled to 1024 wide,
  from `assets/env/props2/` and `view/propArt.js` cuts them (`PROP_SHEETS2`). What changed:
  9 barrel and 9 crate kinds picked per prop (`StageView` VARIANTS) plus size, tilt, flip and
  weathering (`vary`); cracked stages on hit; sacks, kegs, a long crate, a tall crate; fences;
  a market stall, trestle tables, a barrel rack and a hand cart with things standing on them
  (`stack: true` puts a prop on the last base before it); a light blow knocks a stacked prop off
  or tips a barrel over to roll across the lane (`Stage.js` TUMBLE, painted rolling / tar-spill
  barrels); a dodge roll smashes through breakables (`Fighter.bump`); the square's lamp and hay
  cart are drawn as one painting and play ChatGPT's 8-frame fall-and-fire (`makePairs`); the
  old 'px' chips and 'dot' sparks are replaced by painted debris, big chunks, and animated
  impacts, blood spray, splinter bursts and dust (`Gore.fx`, `Gore.fxAnim`). The PC's own
  hand-off notes asking for these (on `props-v2-art`) are covered by this.
- 2 November 2026 (cloud, NOT on main until Nick says push, not on itch): level 1's props
  smash well and there are more of them (Nick: "more barrels next to each other", "if a guy
  gets knocked flying into barrels it all smashes nicely, or a torch lamp post"). Barrels and
  crates stand in clusters, some crates stacked; a man flung into them goes through and they go
  over in a row (`Stage.js` CHAIN: power 1 a light swing, 2 a heavy, 3 a body or a kicked
  crate); a stacked crate comes down when the one under it goes. Four street lamps
  (`lamppost`, the painted `decor_lantern`) are props now: they topple the way they're hit,
  the lantern bursts where it lands and its oil burns for ~4 s (burns anyone in it). Two hay
  carts (`haycart`, the painted `prop_cart.png` whole half): smash to planks and hay; a lamp
  knocked onto the square's cart sets it alight (its painted burning half), ~12 s, then it's
  charred. The stable herd smashes props in its lane. `view/PropShatter.js` cuts each breaking
  prop into pieces of its own painting (staves, boards, shards) that fly, bounce and settle
  flat, plus spilt ale / straw / grain / hay, dust and layered sound. No new art yet; still
  wanted from ChatGPT: fence sections (whole + broken), a smashed lamp post, a smashed hay
  cart, stacked-barrel and sack variants. `tests/prop-smash-test.js`.
- 2 November 2026 (cloud, ON MAIN, not on itch): Varek's body no longer flies toward the
  church when you walk up to the north gate. Gore pieces and corpses were clamped to the
  room's walls every frame, and locking the gate section moved the left wall past the
  longhall. Walls now only stop what was inside them (`SpriteCut insideWalls`, `FleshChain`
  checks the last position, dead fighters aren't clamped). `tests/settle-flat-test.js`.
- 30 October 2026 (cloud): a rigged Rurik side walk (ChatGPT-painted pieces) went to main
  as 470b1bb and was REVERTED the same day: Nick wanted the original walk back. The pieces
  and rig scripts are kept in project files `rurik-walk/`, not in the repo.
- 27 October 2026 (cloud, ON MAIN, not on itch): the mark Kingsfire / the King's Wrath leaves on the floor is now painted:
  `assets/fx/kingswrath-mark.png` (ChatGPT, a burning crown brand in a molten crater,
  magenta keyed out; the other two takes are in project files `kings-wrath-mark/`).
  `WrathFX.cracks` lays it flat, white-hot, then it cools to a charred scar and fades
  (about 4.5 s for the wrath). The old code-drawn cracks stay only as a fallback. The
  wrath's animation, timing and damage are untouched. Not uploaded to itch.
- 27 October 2026 (cloud, ON MAIN, not on itch): level 1's church by the north gate is
  solid across its painted walls (`data/stageVillage.js` CHURCH, `churchFootprint`: a hidden
  block from the back of the lane to z 272, the foot of its walls; the door steps stay walkable).
- 27 October 2026 (cloud, ON MAIN, not on itch): bodies and severed pieces always settle flat. A long rigid piece
  (`effects/Physics.js stepRigid`) left standing on an end or a corner tips over the way
  it leans until it lies along its length (`longAxis`, `FLAT_TILT`); a jointed half
  (`FleshChain`, e.g. legs left on their feet) is pushed over the same way and can't
  fall asleep standing. A top half perched on its legs slides off by itself after ~3 s.
  A man killed by fire goes down and burns lying flat (the death pose ran on `deadAge`,
  which stops while he burns, so he burned standing in the hit pose; it now runs on
  `deadFor`, and one who died lying stays down). `tests/settle-flat-test.js`.
  Follow-up the same day: no more "walking" (a piece that won't tip with one shove is
  eased over in place; a felled half turns on one foot, a quarter turn at most), the
  strip of flesh between a split man's halves (`SplitSeam`) tears once both are down so
  they don't tent up, and flat now means within 14 degrees (`FLAT_TILT` 0.25).
- 26 October 2026 (branch `claude/project-thread-ihhtr6`, not on main until Nick says
  push): every enemy swing has a readable wind-up (`TELEGRAPH` in `data/enemies.js`):
  at least 350 ms for a swing he opens with, 300 ms for a combo's next cut, 500 ms for
  one that breaks a guard or can't be blocked. The Ashen grunt's slash was 167 ms and
  his combo cut in over it with a 150 ms knockdown backslash; now 350 ms, and a combo's
  next cut waits until the last one has struck. Every plain swing also flashes a small
  pale glint as it winds up (`view/dangerCue.js`; the red one stays for big moves).
  Damage, recovery and how often they attack are unchanged.
  `tests/enemy-telegraph-test.js` enforces it. Not uploaded to itch.
- 25 October 2026: main moved from `9681a37` to `dc564a9` with ChatGPT's Oct 24-25
  work (impale repair, Irvolino waits then escapes slower, street clutter), the
  signpost moved off the church door, head pikes at 0.6 size, and the mill-rescue
  test update. The Red-Blood palette (`claude/redblood-palette`) was dropped at
  Nick's request and is not on main. Not uploaded to itch.
- 25 October 2026: HUD cleanup. In play only the health, stamina and magic bars
  show (plus dialogue, hangman clock, barn tally, boss/enemy bars, combo meter);
  location, objective, level, kills, secrets and gore moved to the pause screen
  (`HUDScene.pauseInfo`, `view/PauseMenu.js`). The bottom controls line is gone.
  Not uploaded to itch.
- 25 October 2026 (cloud, on main, not on itch):
  props are solid and sit in the picture. Crates, barrels, chests, urns and bells
  block you until broken (a man flung or charging into one smashes it), and so do
  the village's signposts, lanterns, debris heaps and head pikes (`Stage.solidAt`).
  The shared props take each level's light, with soft contact shadows and grit
  under every prop and painted block (`src/view/propGround.js`).

- 25 October 2026 (branch `claude/project-thread-gzwx2v`, not on main until Nick says
  push): severed pieces bounce better. Heads, gibs and doll bits are rigid bodies on the
  floor (`effects/Physics.js stepRigid`: bounce lower each time, skid, tip onto a side and
  rest at a natural angle); jointed halves (`FleshChain` with `skid`) bounce off a hard
  landing and skid instead of stopping dead, with a thud and a short smear. F8 test scene
  "Severed pieces: bounce & settle" cuts men down six ways in turn.
- 26 October 2026 (cloud, on main, not on itch): impale finisher rebuilt as three beats. Run through the back of a fleeing
  man (18), heaved up on the painted heave pose and held there, legs thrashing then
  dangling while he slides down the blade (30-72), rock back and kick him off (78).
  The overhead and knee-up poses (4, 5) are no longer used; they put him out of the
  boot's reach. Dyed grunts keep their dye on the blade. F8 > "Impale finisher".
  ChatGPT's new art is in (same day): finImpale poses 8 (lift), 9 (knee up, blade still
  in him) and 10 (kick contact) for both swords, keyed and cut onto the HD sheets, and
  hanging-limp strips for the stalker, butcher, ghoul, penitent, berserker and
  gladiator (`assets/enemies/strips/<id>_impaled.png`).
- 26 October 2026 (on main, not on itch): new Deadly Kombat sound effects in
  `assets/audio/sfx` (two blade hits take turns on sword cuts; guts and gore play under a
  vertical split; sprint footsteps 0.42 -> 0.5). Licence: `assets/audio/sfx/deadly-kombat-LICENSE.txt`.
  The itch page must credit @danielsoundsgood for these sounds.

# Hand-off to the cloud session (2 October 2026)

The local machine only collects art now (ChatGPT can't be reached from the cloud).
Everything below is code work for the cloud session.

## Floor craters: dark cracks, no pale slab (25 Dec 2026, ON MAIN, Nick "push all", not on itch)

- Nick: "something is creating these big craters on the floor i dont like how this is done". The light grey ascent crater painting (assets/env/ascent/crater.png) was stamped by Rurik's Y smash on every level (QuakeFX.crack) and by level 4 catapult stones (AscentDestruction, up to 48 kept).
- Both now use floorArt.groundCrack: the black painted floor cracks over a soft dark bruise (new `bruise` and `depth` options), fading out (smash 2.2 s, stones 7 s). crater.png no longer loads (removed from levelArt and levelPacks ANYWHERE). Don't bring the slab back.

## Iron Penitent / Brother Cinder: real ball and chain (25 Dec 2026, ON MAIN 3c326ab, Nick "push all", not on itch)

Nick: "could his chain be completely physics based and not static art?" and "make his ball and chain physics based".
- At boot `src/view/flailCut.js` takes the painted flail off every penitent pose (no black gaps left between links) and notes his fist and the ball spot. Hand fixes for poses it misreads sit in `src/data/flails.js` (`fix`, `[x, y]` or `[x, y, r, fistX, fistY]`).
- `src/view/FlailSim.js` hangs a Verlet chain from his fist and swings the ChatGPT ball (`assets/enemies/penitent_flail_ball.png`) on it: pulled to the painted spot in swings, loose when walking, dropped when he's down; cut bodies keep it (SpriteCut.dropFlail).
- Chain links drawn by `chainDraw.drawChain`, which now takes `dark/iron/light` colours (rusty for him).
- Every pose with a painted flail now uses the real one (guard and the front walk by hand in `fix`). Strips with no flail painted (one-armed flee/cower, throat grab, impaled) are listed in `none`: there the ball drops from his hand, as it does when he dies whole (the doll) or is cut apart.
- 30 Dec 2026 (Nick "push", ON MAIN, not on itch): the painted ball and chain is gone from the art itself. ChatGPT repainted all 31 strips that had one, and only the flail areas were patched into the originals. These strips skip the boot cutter: fist, ball spot, figure boxes and standing height come from `src/data/flailNotes.js`. A new or changed penitent strip needs its entry there updated.

## Rurik's walk, new upper body (25 Dec 2026, ON MAIN, Nick "push all", not on itch)
Nick: the legs are "the best ive seen from the footwork", but "the left arm has a really bad frame and the overall body language is not what im looking for".
- Sheet `walkV5` (12 poses, both swords, in data/rurikCombo.js) replaces walk12. Same legs, boots within 2 px, same stride. The upper body is the broad one from the V5 swings, chest up; the free arm always swings in front of him (it used to come out of his back over the cape).
- Art, guides, prompts: art/rurik-poses/v5-walk/ and v5-walk-steel/. Rebuild: `python3 tools/rurik-poses/walk-guides.py steel` (lays the one starter-sword painting into all 12), then `bash tools/rurik-poses/bake-walk.sh`.

## Rurik's Y smash and jump attack (25 Dec 2026, ON MAIN, Nick "push all done work", not on itch)
Nick: Y "a big overhead downstroke and a boom on impact"; jump "a little knee bend and an over-the-top sword motion".
- 9 new ChatGPT poses per sword, sheet `airV5`: crouch rise peak fall top over low smash wind. Paintings, guides, prompts: art/rurik-poses/v5-air/ and v5-air-steel/. Rebuild: `bash tools/rurik-poses/bake-air.sh` (cuts both sheets, writes data/rurikCombo.js, bakes the fire).
- Y (`heavy`): wind-up, overhead, down, floor. Startup 22 -> 20, active 4 -> 6, recovery 28 unchanged. Boom (thud, rocks, dust, cracks) is effects/QuakeFX.js `smash`, 70 ms after the swing starts so it lands with the blade. The generic white quake sparks are skipped for Rurik.
- Jump: `JUMP` in data/rurikCombo.js (knee bend on take-off and landing); `airAttack` goes overhead and over the top.
- ChatGPT finds uploads by file name in its library: give every guide a unique name or it edits a picture from another chat.

## Rurik's walk, jump and swing from real references (27 Dec 2026, ON MAIN, Nick "push all", not on itch)
- Walk: back to the Dec 22 walk12 legs, upper body swayed by code (tools/rurik-poses/walk12-sway.py: lean, dip, cape trails 2 poses, sword settles), back-swing hand palm out with thumb forward (tools/rurik-poses/walk12-hand.py). walkV5 sheets removed.
- Jump: rise and fall legs repainted by ChatGPT from Blasphemous's jump (art/rurik-poses/jump-v6/, tools/rurik-poses/jump-v6-legs.py keeps the old art above the belt), both swords, rebuilt with bake-air.sh.
- Swing: swingV5 poses 4, 5, 9 (1-based files) got Cloud-style deep lunges (art/rurik-poses/swing-v6/, tools/rurik-poses/swing-v6-legs.py), both swords; hands, arms and swords untouched. Rebuilt with bake-v5.sh.
- ChatGPT uploads no longer need Nick's screen: inputs are pushed to the branch and loaded from raw.githubusercontent.com in the chatgpt.com tab.

## The travelling shop and coins (27-31 Dec 2026, on main 31 Dec, not on itch)
- The iron-masked trader (Nick's pick: hooded pack trader + iron war-mask + raven) stands at the start of levels 2-6 (each level's data `trader`). E / D-pad up by him opens scenes/ShopScene.js; shut while a fight is near. Not online.
- Coins (reworked 31 Dec 2026, on main 1 Jan 2027, not on itch; Nick: "the coins need to be satisfying", "obtainable but you have to save"). ECONOMY: each level pays a fixed total (data/shop.js COINS.level: 300, 360, 420, 480, 540, 600) shared over whatever is in it by COINS.weight, so adding waves or barrels never breaks the prices; men pay once (not again after a death). The whole shelf costs 3870 against 2700 for a full campaign; tests/shop-economy-test.js holds it. Ten new chests in levels 3-6. Purse is banked at checkpoints and level ends; quitting a level halfway gives up what came after (Progress.bankCoins / rewindCoins). Cursed Purse is x1.5.
- Coin look and feel: silver penny 1, gold piece 5, great crown 25 (ChatGPT faces, spun by tools/make-coin-spin.py into assets/ui/shop-coin.png, 12 frames x 3 rows); chests pour them out one after another, they clink as they bounce, fly up to the purse (HUDScene.flyCoin) and ring a rising scale (tools/sfx-gen/coins.py).
- The wares (data/shop.js SHOP_ITEMS): Juggernaut Pauldron (Rurik), Tempest Crown (Oryn), Widow's Hood (Vexa), relics (one worn): Saint's Ward, Bell of the Second Oath, Crown of the Executioner, Raven Familiar, Cursed Purse; potions on THE BELT (starts with 1 slot, Belt Pouches add more to 4; LT / Q uses, right stick / TAB picks the next; LB alone casts now): Blood Tonic, Ironhide Draught, Hellfire Flask, Blackpowder Cask, Phoenix Feather (burns up by itself). Fight rules: combat/ShopGear.js (hooks in CombatSystem.resolve, Stage.hurt, Enemy terror). Looks: view/ShopView.js.
- Art (ChatGPT): assets/npcs/shop-trader.png (6-frame idle), shop-raven.png, assets/ui/shop-icons.png, shop-coin.png, shop-trader-portrait.png; cut by tools/cut-shop-art.py; raw paintings in /mnt/project-files/shop/game-art/. Cursed Purse's thief imp not built yet.

## What changed locally since `bcbf732`

- **Hero names**: Rurik (warrior, was Ulric), Oryn (mage), Vexa (rogue). Only the
  display names in `src/data/characters.js`, the README and `docs/itch-controls.md`
  changed. Ids, file names (`ulric_*.png`) and code comments still say Ulric.
- **New hero designs** (approved by the user): `docs/art-refs/mage_ref.png` (old, long
  white braided beard) and `docs/art-refs/rogue_ref.png` (red-haired woman in violet).
  They also replaced the select-screen portraits `assets/ui/hero-mage.png` and
  `hero-rogue.png`.
- **Painted strips** in `assets/sprites/strips/`: `mage_*.png` (9) and `rogue_*.png` (10).
  Layouts and sizes are in `src/data/heroStrips.js`.
- **`src/view/StripHeroView.js`** draws a hero from those strips. `BootScene.buildHeroStrips`
  cuts them; `ArenaScene.makeView` uses the view once every strip in `needs` has loaded.
  The Mage was checked in the running game. **The Rogue runs on her strips without errors but nobody has looked at her on screen**:
  her strips arrived after the code was written, and the per-strip `ref` / `target` values in `heroStrips.js` are first guesses from looking at the images.
- **Kicked crates and chests** (`Stage.updateKicked`, `KICKED`): Rurik's kick, the
  Rogue's kick or the Mage's force blast sends one skidding; it bursts on the first enemy.
- **Struck pendulum blades** (`Stage.strikeBlade`, `BLADE.driven`): any hero attack or
  the Mage's force blast hurls the blade back; it then only cuts enemies.
- The steel title lettering (Metal Mania) was tried and reverted at the user's request: titles use MedievalSharp again.
- Logic tests: 82 pass (run in a browser: `import('/tests/logic-test.js')`).

## To do in the cloud

1. **Rogue view**: check every `HERO_ANIMS.rogue` entry against her strips (open each
   PNG; pose order is in the comments of `heroStrips.js`). Tune per-strip `ref` /
   `target` so she is the same size in every strip, as was done for the Mage. Her
   finishers only borrow attack poses.
2. **Mage changes the user asked for** (in his words where quoted):
   - Jumping teleports: he can blink while in the air.
   - "remove fire wall just earth wall": the barrier button only raises the Earthen
     Bulwark (no tap/hold split, no Infernal Wall).
   - Chain Lightning "feels like a bee bite, needs to feel like a shark bite", and "needs
     a three hit combo": make the electric strike a three-press combo that hits far
     harder (damage, hit-stop, shake, sound, the victim's reaction).
   - Force push: "press and hold for stronger push upon release" (a charge, like the
     lightning's overcharge).
3. **Rogue changes the user asked for**:
   - Her mark (EXPOSED, `kit.expose`) becomes a mark of death: when ANOTHER player hits
     the marked enemy it is "a super critical hit, heavy carnage" (big damage, the
     heaviest gore).
   - The mark lasts about 15% longer (300 frames now, so about 345).
   - She can dive (Falling Viper) out of a jump or a double jump. Check `kit.dive.minHeight`
     and the double-jump path: the user expects it to work from both.
4. **Mage view polish**: his idle loops the hover strip; finishers borrow cast poses;
   no back/front views, so moving up or down the screen shows the side view.
5. The itch build is behind: none of the above is uploaded. Uploading needs the user's
   go-ahead and has to be done from the local machine.

## Not drawn yet (art, local machine only)

Idle strips, back/front movement views, finisher strips and the Mage's jump strip for
both heroes. Prompts are in `docs/mage-art-prompts.md` and `docs/rogue-art-prompts.md`;
their character descriptions are out of date (use the reference images above instead).

## Done in the cloud (2 October 2026, after the hand-off)

- Mage: blinks out of a jump (once per jump, holds his height through it); the barrier
  button only raises the Earthen Bulwark; Chain Lightning is a three-press combo
  (`kit.bolt.combo`), each strike harder, the third floors him; hold kick to charge the
  force push (`kit.force.charge`).
- Rogue: 25% smaller (strips and hurtbox); higher jump (700, vault 1010); her mark is a
  MARK OF DEATH: another player's hit on it is a super critical (x2.6, gore burst,
  spends the mark; `kit.expose.crit`); the mark lasts 345 frames; she dives out of a
  jump, a double jump or an air slash (`kit.dive.minHeight` 22).
- Checked the Rogue on screen at her new size: consistent across strips.
- Still open: Mage view polish (item 4); the itch upload.

## New requests from the user (local session, 2 October 2026, later)

- **Rogue size**: the 25% shrink went too far ("way too small"). She is "supposed to be a little smaller than grunts": size her strips and hurtbox just under the grunt's (compare on screen next to one).
- Extra strips are being collected locally (idle, back/front views, finishers for both heroes) and committed one by one as `assets/sprites/strips/<hero>_<name>.png`; they are not wired in.

## Extra strips collected locally (2 October 2026) - not wired in

All in `assets/sprites/strips/`, one row on black, facing right unless noted.

| File | Poses | What |
|---|---|---|
| `mage_idle.png` | 6 | hovering idle, subtle |
| `mage_hoverU.png` | 8 | hover-glide seen from behind |
| `mage_hoverD.png` | 8 | hover-glide seen from the front |
| `mage_finStorm.png` | 8 | ready, plant, staff up, sparks, staff down, hold, lower, ready |
| `mage_finRupture.png` | 8 | ready, hand out, curl, hold, closing, near fist, fist, lower |
| `mage_finEmbers.png` | 8 | dissolving, re-forming, staff raised, slam, planted, robe blown up, still, turning away |
| `rogue_idle.png` | 6 | low coiled guard; pose 4 is a dagger flourish |
| `rogue_runU.png` | 8 | run seen from behind |

**Style warning:** the three `mage_fin*` strips drifted: they are duller and less detailed than his other strips (yellow lanterns, flatter robe). Next to the hover and cast strips the change will show. Either leave his finishers on the cast poses or have them redrawn.

Not drawn (the user stopped the batch here): `rogue_runD`, `rogue_finPhantom`, `rogue_finLotus`, `rogue_finScarlet`.

## Local session, 2 October 2026 (evening)

- Merged `main-i16vso` into `main` (parallax system, wired strips, Mage finisher fix) and uploaded that build to itch (upload 19519813).
- Parallax art is in: `assets/env/parallax/plx_sky.png`, `plx_clouds.png` (on black), `plx_far.png`, `plx_mid.png`, `plx_near.png`, `plx_fg.png` (on magenta). Chat: "BA · Env · Parallax" (6abfaca4-730c-83ea-bb11-83e6c8aed56d). All six load and show in the arena. `plx_far` and `plx_mid` came out 2508x627 (4:1), the rest 2172x724. `plx_near` has a fallen knight statue in it.
- Rogue made "a touch bigger" at the user's request (still the smallest fighter): strip targets 84/83/73/72 -> 90/89/78/77 in `heroStrips.js`, body 34x86 -> 36x92 in `characters.js`. 89 logic tests pass.
- Not on itch yet: the parallax art and the Rogue size change.

## Local session, 2 October 2026 (night): fixes the user asked for while testing on itch

- itch has upload 19520221 (parallax art + bigger Rogue). `tools/build-release.ps1` now leaves the magenta parallax layers as PNG (JPEG left a purple fringe).
- Grey vertical bar at section joins: the mood overlay now blends across each join and the soot seam is floor-only (`StageView.buildSections`).
- Fire grates: painted blaze `assets/fx/firepit-strip.png` (`FX_STRIPS.firepit`, drawn in `StageView.drawFire`).
- Rogue double jump: `assets/sprites/strips/rogue_flip.png`, played once over 40 ticks (`f.flipFrom`, `StripHeroView`). The importer takes `holes: [[x, y]]` seeds for pockets of background a figure closes off.
- Air steering: holding a direction in a jump turns the fighter and pulls him that way (`airControl` warrior 0.14, mage 0.2, rogue 0.34); with no direction held he keeps his speed.
- Mage blink distance 210 -> 273.
- Title menu: left/right + confirm work on keys and gamepad (`TitleScene.pick`); the online menu takes left/right, A, B from a pad. Typing a room code still needs the keyboard.
- All of this is on itch as upload 19520444.

## Local session, 3 October 2026: more fixes from the user's itch testing (not on itch yet)

- "Grunts revert to old art": dismembering kills and arm-loss used to show the paper doll's parts. `Gore.cutSprite` now cuts the painted frame instead (effects/SpriteCut.js: neck, waist, steep diagonal, knees, blown in two); `Gore.onMaim` throws meat and blood for painted enemies, not the doll's arm. The doll path is only the fallback when no painted sprite is showing.
- Mage: jump 470 -> 575 (about 130 px, just under the Rogue's: a test requires hers to be the highest). Air blink and air attack already worked; checked in the running game.
- Rogue: Shuriken Fan moved from magic (LB) to kick (RT / O) in the air (`states.airKick`).
- 89 logic tests pass.

## Local session, 3 October 2026 (later): stopped mid-boss because the user ran low on usage

Done and pushed (not on itch): sprint for all heroes (left-stick click / C), Rogue shuriken spam on kick, fire-pit blaze kept inside the grate, online version check (`src/net/Version.js`, shown in the lobby, part of the room name), new hero strips wired (sprints, Mage jump + finishers, Rogue front run + finishers). 91 logic tests pass.

**The boss (unfinished).** Approved design: `docs/art-refs/boss_ref.png` (black cape and banners; the user asked for black instead of red). Chat: "Boss Design Description" 6abfc110-bc60-83e9-968a-1b52efb55443 (Bloody Axe project).
- `ENEMIES.warlord` ("Warlord Malgor": stats, four moves, AI), `ENEMY_STRIPS.warlord` (on magenta), `ENEMY_ANIMS.warlord` and the `cell: 2` outsize-frame support in `BootScene.buildEnemyStrips` are written but **never run**: he has only `warlord_walk.png` and `warlord_react.png`. `warlord_atk1` was requested and is sitting in the chat uncollected; `atk2`, `heavy`, `special` are not requested yet (prompts: same wording as the first three, attach `boss_ref.png` every time, magenta background).
- The stage boss is back on Pitlord Kragg until the six strips are in. Then set the throne section's boss to `{ type: 'warlord', name: 'Warlord Malgor, the Oathbreaker', ... }` in `src/data/stage.js` and check him in the game (size, the 6656-px-wide walk texture, cut-out edges).
- Still to build, in the user's words: boss battle music "comes on as the boss slowly walks onto the screen, pounding his feet as he goes, everything shakes, the main characters are frozen in place for a few seconds as he comes out, give him hella hp, and dont spawn helpers in until halfway through his health he will call for help". (Helpers already only come at half health: `bossRage`.) Plan that was about to be written: a `Fighter.awe` freeze counter beside hitstop, `Stage.spawnBoss` putting him off the right edge and walking him in for ~4 s with `bossStomp` events (shake + thud), `playMusic(this, 'boss')` on `bossSpawn`, stage boss `health` around 6.
- The music file the user gave is `C:\Users\nickr\Downloads\06. Nightmare (Legend of Zelda - Link's Awakening) - Lights Out.mp3`. It is not copied into the repo. It is a cover of Nintendo music: the user should decide whether to ship it on a public itch page.

## Boss art complete (3 October 2026) - the rest is code, for the cloud

All six Warlord strips are in `assets/enemies/strips/` on a magenta background, 2172x724, facing right, pose counts as `ENEMY_STRIPS` expects: `warlord_walk` (8), `warlord_react` (6: ready, breathing, block with the gauntlet raised, hit, flying, lying), `warlord_atk1` (5: gauntlet backhand), `warlord_atk2` (5: glaive sweep; pose 3 reaches far forward, it may need `wide`), `warlord_heavy` (6: overhead slam), `warlord_special` (6: ready, then five charging poses, the last the impact). They were checked by eye on a contact sheet only: never cut by the importer, never seen in the game.

To do, in order:
1. Switch the throne boss to the warlord in `src/data/stage.js` (the line carries a comment) and boot the game: check the magenta cut-out leaves no fringe on his black cape, that `cell: 2` frames hold him (weapon overhead in `heavy`), and his size beside the heroes. The release script must not JPEG these (add `warlord_` to the PNG exceptions in `tools/build-release.ps1`, like the parallax layers).
2. The entrance, music and health the user asked for (quoted in the section above).
3. The music file is still only on the user's PC (see above); it has not been added to the repo.

## Local session, 3 October 2026 (after the boss merge)

- **Bug fixed:** `BootScene.buildHeroStrips` used `cell`, which only exists in `buildEnemyStrips` (my slip when adding the boss's outsize frames). It threw, so no hero sheets were registered and the Mage and Rogue fell back to their stand-ins. Any build made from `36a5e96` has this fault.
- **Added outside this session (by the user with another tool), committed here as found, not reviewed or run:** a studio intro video before the game starts (`assets/video/ufo-technologies-intro.mp4`, `src/core/StartupIntro.js`, changes to `index.html`, `src/main.js`) and two changes to `tools/build-release.ps1` (a path check, and copying `tools/sprite-pipeline/palette.png` into the staged build).
- The user says an itch upload made with that other tool left the game "messed up". Not investigated here. Check the staged build (`release/stage`) boots past the intro video, shows the Mage and Rogue painted, and that `?mute=1` testing still works with the intro in the way.

## Cloud session, 3 October 2026 (late): back to local

On `main` now (all tests pass, 2-tab online test passes through a PeerJS stand-in):
- **Online co-op fix:** input delay is measured from the round trip on the select screen (`delayFor` in `src/net/Session.js`); the old fixed 50 ms made both games crawl over real internet lag (62% speed at 100 ms). Time lost waiting is caught up.
- **Version handshake:** on connecting, both games swap version + build time (`handshake` in `src/net/Link.js`); a mismatch stops the join and says who must refresh. `tools/build-release.ps1` stamps `window.BUILD_TIME` into the staged `index.html` (untested here: no PowerShell in the cloud — check the staged `index.html` has a number, not 0).
- **Relay:** `SETTINGS.net.iceServers` (two STUN servers). If two players still can't connect, add a free TURN relay there (e.g. metered.ca).
- **Mage:** turn left/right while a spell winds up; the stone wall holds everyone 12 px off its face (allies cross by roll/blink/vault/jump), every enemy batters it (hp 300, health bar), and it erupts from a glowing fissure in a wave of overshooting slabs. Painted slabs plug in via `assets/fx/earthwall-strip.png` (prompt: section 12 of `docs/mage-art-prompts.md`); not drawn yet.

To do locally: paint the earth-wall slabs, build + upload to itch, then a real two-computer online test (report the exact message if it fails).

## Local session, 3 October 2026 (night)

- Earth-wall slabs painted: `assets/fx/earthwall-strip.png` (6 slabs on magenta). At the user's request they are raw rock and earth only (no masonry) in slate grey, moss green and **teal** magic seams. The wall's coded effects (the glowing fissure, sparks) may still be orange/gold: recolour them to teal to match.
- **Standing instruction from the user:** new art and effects must stop defaulting to red and gold; give each spell, enemy and place its own colours.
- Release build made from this state, checked locally (build time stamped, intro video skips, Mage and Rogue painted, boss sheet and music load) and uploaded to itch as upload 19525664.

## Local, 2026-10-02 (after itch upload 19525664; NOT yet on itch)
- Rogue: each ground shuriken now costs stamina, the same as her roll (`kit.knife.cost` overrides; default `dodge.cost`). Without the stamina the kick button gives the kick. Sim change: both players need the new build.
- Boss kill: a longer slow moment of victory (slow-mo 0.18 for 4.2 s, shake, VICTORY callout) before the tally screen. Not watched in play yet.
- Rogue mines: U mid-roll leaves a mine without ending the roll; rolling through a man plants it ON him (`Mines.stick`, 34-frame fuse): ordinary soldiers are blown to bits 85% of the time, brutes (160+ hp) and bosses take 1.7x mine damage and live. Mine kills are now legs off or blown to bits (no halves: `Gore.cutSprite` mine branch), never a waist cut. Sim change. Logic tests pass; visuals not watched in play.
- Stuck mine: fuse now 62 frames; for the last 44 the victim stands frozen (`f.awe`) realising, in one of four ways (`f.doom.kind`: rigid and rattling / looking both ways / hopping to shake it off / leaning away) (no words over heads: the user did not want text). Procedural on the existing frames, no new art. Seen working once in a real fight; word size untested after enlarging.
- Stage: the two chests are now crates (same drops) and the cracked secret wall with its shrine is gone (user asked). Chat "BA · Enemy · Mine doom poses" (6ac019ed-6f5c-83e9-83de-5802529ff334) drew `<enemy>_doom.png` for all 7 enemies: 4 poses each (rigid / looking back pleading / hopping pulling at it / leaning away), matching `doom.kind` 0-3, mine with violet light drawn on the chest. Kept in docs/art-refs/doom, NOT wired in: waiting for the user to approve. Penitent has small surprise ticks over his head to clean. New HD barrel/crate/jar sheet requested in the same chat (pending).
- Props: new HD barrel / crate / jar (+ smashed) sheet `assets/env/props-hd.png` (3x2, grey-blue wood, verdigris hoops, teal jar), cut by `buildPropSheet(..., PROP_HD, 3, 2, true)` at 4x and drawn at 0.25 scale, about 15% bigger than before. Seen in game (docs/art-refs/props-hd-ingame.png); jars and smashed states not looked at in play.

## itch upload 19527803 (2026-10-02) = main at ac4b517
Shuriken stamina, boss victory beat, roll/stuck mines with the frozen reactions (procedural, doom art not wired), chests->crates, no cracked wall, HD props. Zip hash checked in-page; public page points at 19527803. Not played on itch.

## Cloud, 3 October 2026: mine-doom poses wired in
- The seven `<enemy>_doom.png` strips moved from `docs/art-refs/doom` to `assets/enemies/strips/` and load as the optional `doom` strip (`data/enemyStrips.js`, 4 poses = `f.doom.kind` 0-3). `SpriteEnemyView` shows the pose while a mine is stuck on him, with gentler procedural motion on top (rattle / turning to look each way / hop / edging back). An enemy without the strip, a one-armed one, or the boss still gets the old hit/idle stand-ins.
- Penitent: the surprise ticks are erased at load (`erase` boxes) and the pockets closed off by his flail chain are cut out (`holes`); same for the Butcher's hook chain. No text or marks over anyone's head.
- Checked: every cut pose in the browser (sizes match the react poses, feet on the baseline), and two grunts posed in a live arena with no errors. Not watched through a real mine fuse yet; not on itch.

## Cloud, 2026-10-03
- Earth wall recoloured to match the painted slabs: the fissure, seam glow, crack glow and health bar are teal (no orange/gold left in `EarthWallView`); rock debris, dust, hit sparks, painted-slab tints and the fallback drawn slabs are slate grey instead of brown. Tests pass; not looked at on screen.

## Cloud, 2026-10-03: Vexa plants mines by hand (not on itch)
- Magic (LT / LB / U) with an enemy in kicking distance ahead (`kit.knife.kickReach`, 90 px, same test as her crescent kick) now sticks the mine ON him (`plantTarget` in `src/combat/Rogue.js`, then `Mines.stick`), so the frozen stuck-mine reaction plays. Nobody in reach: the floor mine as before. No new animation: she plants it without breaking stride. Sim change. New logic test covers it; not watched in play.

## Cloud, 2026-10-03: Malgor walks in (not on itch)
- Boss: Warlord Malgor no longer glides in on his standing pose. His entrance (`bossEntrance` state) now plays his existing walk strip (`warlord_walk.png`), with the lumbering sink and sway, one step per `bossStomp` so each screen shake lands on a planted foot (`SpriteEnemyView.walkFrame`). View-only change, no sim change. Checked in a headless browser frame strip; not watched in a real playthrough.

## Cloud, 2026-10-03: release build made in the cloud (not on itch)
- `tools/build-release.py` is a Linux/macOS twin of `build-release.ps1` (same PNG->JPEG rules and exceptions, BUILD_TIME stamp, palette copy, forward-slash zip). Needs Pillow.
- Merged PRs #1 (teal earth wall) and #2 (doom poses wired) into `main` (only the hand-off notes conflicted). Built from `main` at cd257fb: 298 files, zip 134 MB, all logic tests pass. Booted the staged build headless: title, Rurik, Oryn and Vexa painted, parallax and all seven doom sheets load, no errors beyond the sandbox blocking Google Fonts.
- Not uploaded: the cloud environment cannot reach itch.io and has no butler API key. To upload from the PC: pull `main`, run `tools/build-release.ps1`, upload `release/blood-axe-web.zip`.

## Cloud, 2026-10-03: online join fixed for two different networks (not on itch)
- Why Nick's friend could not join (itch upload 19531276): `SETTINGS.net.iceServers` listed only STUN, and handing PeerJS our own list replaces its built-in one, which carries PeerJS's free TURN relay (`turn:eu-0/us-0.turn.peerjs.com`, user `peerjs`). Without a relay, two homes behind routers or carrier NAT that won't allow a direct line can't connect. Same-machine and same-Wi-Fi tests always worked, which is why it was missed. The relay is back in `src/config/settings.js`; keep it in the list. `net.broker` can point at a self-hosted PeerJS server if 0.peerjs.com ever goes down.
- Every failed join now ends in a message (`src/net/Link.js`): matchmaker unreachable (12 s), no room with that code, or room found but no line (ICE failed or 30 s). The host now sees "Your friend found this room, but could not connect" in red under the code, and the room stays open. Before, the host saw nothing at all. The host also re-registers if the matchmaker drops its socket.
- Tested in the cloud with two separate Chromium instances, a local PeerJS server and a local TURN server, with every direct (non-relay) candidate dropped to stand in for two networks that won't connect directly. With the relay, the two connect and reach hero select through the relay. With the old STUN-only list, both screens show the failure. A wrong code says "No game found". Not tested: the real turn.peerjs.com / 0.peerjs.com (blocked from the cloud) or a real two-house test. Typing the code still needs a keyboard, and in the itch iframe the game must be clicked first so it has focus.
- To do on the PC: build and upload to itch, then a real two-computer test. Both players must refresh to the new build (the version check will say so otherwise).

## Cloud, 2026-10-03: better explosion chunks (not on itch)
- A painted enemy blown up (stuck or floor mine, lotus, rupture, crushing crit) is now torn into 9-15 jagged pieces of his own sprite frame (`SpriteCuts.shatter` / `tear` in `src/effects/SpriteCut.js`): head, boots, hands, weapon, torso chunks, each with raw meat on its torn edges, blood soaked in and soot. Painted meat, organs, gut, bone, skull and an eye fly with them (`Gore.blowApart`). The old flat coloured squares are gone. Non-mine explodes used to split him in two halves; they now shatter too (fewer, bigger pieces, thrown the way the blow went).
- The mine blast (`RogueFX.blast`) is a fireball with a white-hot core, floor glow, shock ring, dust skirt, embers, gravel and rising smoke, replacing the pink flash circles. A small violet flash keeps it reading as the Rogue's.
- Mist uses a new soft round texture (`softTex` in `Gore.js`), so red mist no longer shows as hard discs.
- Visual only, no sim change. Before/after captures: project files `explosion/`. Not watched at full speed in a real fight.

## Cloud, 2026-10-03: earth wall polish (not on itch)
- The Mage's Earthen Bulwark (`EarthWallView` in `src/effects/MageFX.js`) no longer has teal lines drawn over it: the teal zigzag fissure, the seam lines on every slab and the teal health bar are gone. The magic is only the glowing veins already painted into `assets/fx/earthwall-strip.png`.
- Going up: a dark jagged crack runs across the floor with grit kicked up at its tip; each slab throws real rock chips (new `rockchip` texture) and a skirt of brown dust, and flares briefly as it locks in. No more white dot puffs.
- Hit: the wall jolts away from the blow, slabs near the impact flash, a burst of stone chips and dust comes off the struck face, grit trickles off the top, a small camera shake, and a heavier thud (`earthHit`). The stone near each hit gets knocked a little shorter and the whole wall darkens as it loses health. Health bar is bone on red.
- Broken: slabs topple and sink in a dust cloud with rubble and a bigger shake (`earthBreak` sound; `barrierDown`'s `broken` flag is now passed to the view). Timed out: it just sinks back with a little dust.
- View only, no sim change. Before/after captures: project files `earth-wall/polish/`. Not watched at full speed in a real fight.

## Cloud, 2026-10-03: Storm Judgment lightning no longer sticks (not on itch)

- The Mage's STORM JUDGMENT left a cluster of lightning frozen over his staff after the
  finisher. Its gather beat throws a new bolt every few ticks from inside a tick job, and
  the scene's job loop rebuilt its list with `filter`, dropping any job added while it
  ran. Those bolts were drawn once and never cleared. The loop now lives in
  `src/core/TickJobs.js` (`runTickJobs`) and keeps jobs started mid-run. Test added.
- Nick asked for the finisher's lightning to come out of the staff's tip, the source of
  its power. The seize bolts, the gather's crackle and the killing bolt now all start
  at the lantern (they used to fall from the top of the screen). `finStorm` in
  `src/data/heroStrips.js` marks the lantern in each pose (`tips`);
  `StripHeroView.staffTip()` turns that into a screen point and `MageFX.staffTip` uses
  it, falling back to the old fixed offset. Other strips can get `tips` the same way.
  Filmed in the cloud: project files `mage-storm/`.

## Cloud, 2026-10-03: Mage blocks with his staff (not on itch)
- His block (and parry) used `react` pose 0, which holds the staff trailing behind him and reads as a flinch. It now shows `combo2` pose 3: both hands on the staff, raised diagonally across the front of him (`HERO_ANIMS.mage.block` in `src/data/heroStrips.js`). Reuses existing art, no new strip needed. Before/after: project files `mage-block/`.
- If Nick wants a purpose-made guard (staff held level in front, both hands, a little shield glow), that would be one new pose to paint; not requested yet.

## Cloud, 2026-10-03: critical hits for every hero (not on itch)
- Nick asked for critical hits for all good guys. Before this the only crit was Vexa's mark of death (the SUPER CRITICAL a teammate lands on her marked man).
- Now any hero's clean hit (not blocked or parried) has a 12% chance to be a CRITICAL for 1.75x damage: `SETTINGS.feel.critChance` / `critMultiplier`; a hero can override with `stats.critChance`. Enemies never crit. A super critical never also rolls a normal crit.
- Rolled with `world.roll()` in `CombatSystem.resolve`, so online co-op stays in step. The hit event carries `crit`; `ArenaScene.critFX` shows "CRITICAL!" (or "CRITICAL COUNTER!"), a small shake, a thump and an extra spray.
- `tests/logic-test.js` turns crits off by default (they'd make damage comparisons flaky) and has its own crit test for all three heroes.

## Cloud, 2026-10-03: Mage hover upgrade (not on itch)
- Nick asked for a higher-grade hover: "perhaps effects, his cape moving better". New `src/effects/MageHover.js`, hooked into `StripHeroView` for any hero with `stats.hover` (only the Mage). It only runs while he hovers (idle / gliding, not sprinting) and is visual only, no sim change.
- Cloth: a WebGL pipeline (`MageCloth`, a `SinglePipeline` with its own fragment shader) ripples the painted cape and robe from the waist down, most along the trailing back edge, with extra streaming while he glides. Each frame is scanned once for the figure box, the staff column and the lantern, so the staff, boots and lantern stay still. It switches off at once for every other state. On the canvas renderer the shader is skipped.
- Float: the single sine bob is now a slow swell under a quicker bob, with a slight sway; the floor shadow shrinks and grows with the height.
- Magic: a slow-turning rune circle on the floor under him, a glow at his boots, motes rising under the hem, and the lantern breathing light (halo behind him) and shedding sparks.
- Finisher code untouched. Checked in a headless browser (idle, glide, combo, spells, sprint, knockdown): no errors. Before/after GIFs: project files `mage-hover/`. Not watched at full speed on a real GPU.

## Cloud, 2026-10-03: Malgor's Earthbreaker slam (not on itch)
- New boss move `ENEMIES.warlord.moves.special2` (Earthbreaker): a long tell (glaive up, the ground trembles, "JUMP!" banner), then the glaive goes into the floor. It can't be blocked or parried (`unblockable`, checked in `CombatSystem.resolve`), has super armor, and gives the hardest screen shake in the game plus pad rumble.
- The slam splits the floor and sends a shockwave out both ways across the whole depth of the lane (`src/combat/Quake.js`, `world.quakes`). Anyone on the ground when the front reaches him is knocked down (also unblockable); a hero whose feet are more than 26 px up lets it roll under. It rolls 620 px each way at 420 px/s. One blow per man between the glaive and the two waves; the boss's own men are never hurt.
- `cooldown` on a move (frames before it can be used again, via `f.cool`) keeps him to one slam every 7 s at most. His AI rolls it within 380 px.
- Visuals in `src/effects/QuakeFX.js`: dust during the tell, flung floor chunks, a crack decal that fades, and stone and dust thrown up along each wave's front. No new art: it reuses his `heavy` strip with a longer hold at the top. If it should get its own strip, ask for `warlord_slam.png` (6 poses on magenta, same 2172x724 as his others: ready, glaive lifting, glaive high over his head, driving down, blade buried in the floor, pulling it free).
- Sim change: both online players need the new build. Logic tests cover the guard, parry, jump, wave both ways, cooldown and that his AI uses it.

## Cloud, 2026-10-03: enemies always walk on from off-screen (not on itch)
- Nick: "always have the bad guys walk onto the screen, not spawning visibly in". Waves used to spawn about 500 px from the hero but clamped inside the section, so near a wall, or in a room narrower than a screen, they popped into view.
- `offscreenX` in `src/entities/Enemy.js` places each man past the edge of anything a hero's screen can show (centred on the hero, held inside the camera bounds, never narrower than a screen), plus a margin. It reads only sim state, so both online machines agree. `createEnemy(..., { entering: true })` lets him stand outside the bounds (`unbounded`) and his brain only walks him in until he's inside the bounds and within 400 px of a hero; then he fights as normal. Hazards skip him while he's entering. Stage waves, boss adds and the test-arena waves (key 9) all use it; Malgor's own entrance is unchanged; the debug spawn-near key still drops a man beside you.
- Checked in a headless browser: every enemy spawned outside the view and first showed up at the screen edge, walking. Logic test added (hero at the start, at the right wall, mid-room). Sim change: both online players need the new build.

## PC, 2026-10-08: fall and gore sounds (not on itch)
- Nick's clips, copied from Downloads into `assets/audio/sfx/` and listed in `SFX` in `src/core/Sfx.js`:
  - Cliff or pit drop: `fall-scream-1..3`, one at random, never the same twice running. Water pits (theme `wood` and `mine`) play `playSplash` instead: `water-splash`, then `water-air` under it at 0.35 s, then `water-bubble` at 2.3 s, layered at runtime as one sound.
  - Cut in half (`halfH`, `halfV`, the halve finisher's `sever`, the chain finisher's `chainCut`): `blood-splatter`.
  - Head off (`decap`): `head-off` or `limb-off` at random. Arm off (`maim`) and `limbs` fatality: `limb-off`.
  - Impale finisher, booted off the blade (`kick` beat): `blade-out`.
  - A severed piece hitting the floor (`SpriteCut` and `Dismember` landings): `gore-land` via `landThud`, at most one every 110 ms so a man blown apart gives a few thuds.
- Sim: `Stage.updateFalls` emits `pitDrop` once per fall as a living fighter sinks 20 px below the floor over a pit (`f.pitDropping`, reset when he is back at floor height). Views only, no rolls, so online play stays in step. `TerrainView` plays the sounds.
- Checked in the browser by dropping heroes and enemies into a Gallows pit and a Gallows Wood stream and forcing each kill type. Logic tests pass (browser runner).

## Cloud, 2026-10-03: Mage lightning sounds (not on itch)
The Mage's lightning has its own electric sounds now: a rising hum while the bolt charges, a
zap when it leaves the staff, a stuttering shock buzz when it hits, a short snap for each fork,
and a thunderclap on the third chain hit and Storm Judgment. They are five WAVs in
`assets/audio/sfx/elec-*.wav`, made in code by `tools/sfx-gen/electric.js` (no samples, so no
licence question). Wired in through `MAGE_SOUNDS` in `src/effects/MageFX.js`. To tweak one, edit
the generator and run `node tools/sfx-gen/electric.js`.

## Cloud, 2026-10-03: real chain on the pendulum blades (not on itch)
- The swinging blades used to hang from a dotted line of grey squares. `StageView.drawChain` now draws real interlocking links in rusted iron matched to the painted blade's own chain: open oval rings seen face-on alternating with links seen edge-on that cross in front of them, a highlight on the lit side and rust on the shadow side, a slow twist along the chain, and an iron ceiling plate with rivets and an eye at the pivot. Each link has its weld seam, rust patches, pitting, a glint and contact shadows. Sizes and colours are in `CHAIN` at the top of `StageView.js`.
- Chain physics (`src/view/BladeChain.js`), built around the blade being far heavier than the chain (Nick: "more bottom heavy"). The blade's weight pulls the chain tight, so it hangs straight through a normal swing, and a blow makes it shudder and snap straight in a moment rather than flop. The blade hangs from the last link like a short heavy pendulum: it lags a touch at each end of the swing, and when struck it carries on for an instant, swings back past the chain's line and settles. The blow shakes the ceiling mount and knocks grit loose from it.
- Sim change (`Stage.js`): a struck blade used to jump to the bottom of its arc, and jump again when the driven spell ended (its swing halved at once). It now reverses where it is (`strikeBlade` picks the point of the wide arc it's already at), and the extra width and speed bleed away over a few swings (`BLADE.bleed`, `hz.amp`, `hz.rate`). `bladeState` also returns `omega`. Damage, reach and the driven time are unchanged. Logic test: "blade: a struck blade reverses where it is...".
- Fixed: the blade was drawn turned the wrong way relative to its chain (mirrored tilt, about 16 degrees at the ends of the swing). It now lines up with the chain.
- Before/after captures and a GIF of a strike: project files `trap-chain/` (`chain-physics-heavy.gif` is the current one).

## Cloud, 2026-10-04: balance pass, the game was too easy (not on itch)
- **Twice the enemies:** every wave in `src/data/stage.js` is its old line-up written twice (4-6 men a wave), and Malgor calls eight men at half health instead of four.
- **Mage (Oryn) slightly weaker:** health 110 -> 100, mana regen 7 -> 5/s, spell damage x1.4 -> x1.25, blink 14 -> 18 stamina. Chain Lightning casts for 16 mana (was 12) and the 2nd and 3rd strikes now cost 8 and 10 more (`kit.bolt.combo.manaCost`; no mana, no follow-up). Force Blast now costs 12 mana (`moves.kick.manaCost`) and its cooldown is 90 frames (was 75). Earth wall 50 mana (was 40), 9 s cooldown (was 7).
- **Rogue (Vexa) slightly weaker:** Widow Mines now cost 20 mana each, dropped, planted or out of a roll (they were free); mana regen 3 -> 2.5/s. Mine damage 46 -> 40. Viper Strike 14 stamina (was 10). Shuriken Fan costs 20 stamina (`kit.fan.stamina`; was free). Mark of Death super critical x2.6 -> x2.3.
- Rurik is unchanged. Sim change: both online players need the new build. Two new logic tests cover the costs and the wave sizes; a bot played the stage through. Not played by a person yet.

## Cloud, 2026-10-04: platforming, THE GALLOWS ASCENT and progression (not on itch)
- **Terrain** (`src/stage/Terrain.js`): ledges, pits, lifts, rotten planks on the floor lane. A fighter's `h` is now absolute; `floor` is the ground under him and `air` = h - floor (checks that meant "off the ground" use `air`). With no terrain every floor is 0: the Oath Road plays as before (tests + a bot run of it confirm).
- **Feel**: variable jump height (`FEEL.jumpCut`, every stage), ledge forgiveness (`FOOT`), jumps keep momentum against a ledge face, enemies avoid pits, jump gaps and hop ledges (`EnemyBrain.terrainSteer`).
- **THE GALLOWS ASCENT** (`src/data/stageGallows.js`, title menu): 6 sections, design and playtest list in `docs/gallows-ascent.md`. Placeholder art in `src/view/TerrainView.js`; what to paint in `docs/gallows-art-needed.md`.
- **Progression** (`src/progression/Progress.js`, `src/data/skills.js`, `src/combat/Skills.js`, `src/scenes/SkillScene.js`): shared blood/points, per-hero picks, free respec at shrines, Rurik's 9-skill tree. Rules: `docs/progression.md`. Off online.
- Tests: terrain, jump, pits, lifts, planks, blink, skills, shrines, the bell, a route bot that finishes the main route with each hero, and the roost's reachability.

## Cloud, 2026-10-04 (later): platforming with teeth, enemy jumps, skill fixes (not on itch)
- **Higher jumps** for everyone: Rurik 680/1900 (rises 122), Oryn 650/1300 (162), Vexa 800/1900 (168), enemies 560/1700 (92). A tapped jump is a 54-70 px hop.
- **Gallows rebuilt around them**: held-jump steps (85-90), gaps over pits, rising rotten planks (30-frame fuse), a faster cage, roost 150 px up. Pit falls cost 20%. A route bot finishes it with every hero; a fight bot wins it with Oryn and Vexa.
- **Enemies jump properly**: a crouch before a hop up (`f.jumpPrep`, the readable wind-up), rise / top / fall poses, a landing squash, and a deliberate short hop DOWN off ledges (`airKind 'drop'`). Painted strips `<enemy>_jump.png` (4) and `_drop.png` (3) plug in by name; until then the walk frames are squashed and stretched (`SpriteEnemyView.ledgePose`). Prompts: `docs/enemy-jump-art-prompts.md`.
- **D-pad freed**: it no longer moves a hero (left stick only); its buttons are actions `padUp/padDown/padLeft/padRight` (new tick bits). Menus still use it. **D-pad Down / H = Rurik's Whirlwind Cleave.**
- **Skill tree**: Wind Step first, Leap Smash second; Keen Edge = +25% on every sword blow; Executioner's Arc = the Whirlwind Cleave (360: front then behind, a turn and a full-circle smear; also cancels out of the combo). The tree closes on Esc / B / Backspace, pad B / Back / Start, or a click (it trapped players before: Enter didn't close it and B on the keyboard wasn't bound).
- Fixed: landing with the stick pushed and letting go kept the sprint on.

## Cloud, 2026-10-04 (end): handed back to local
- **Triple guts** (`SETTINGS.gore.guts = 3`, `effects/Dismember.js` `rope()` and `bits()`): every gut rope comes with two more beside it (varied length, some spilling the other way) and every loose gut/organ piece brings two more; the live-rope cap scales with it. Tests pass; **not yet seen in the browser** (the check was stopped when the work moved back to local). Look at a waist cut, a split and an explode kill, and watch the frame rate in a big fight. Turn it down in `src/config/settings.js` if it's too much or too slow.
- Everything from this cloud session is on `main`: platforming + THE GALLOWS ASCENT, progression + Rurik's tree, higher jumps, enemy jump/drop poses, the D-pad freed (Down / H = Whirlwind Cleave), the skill-tree exit fix.
- **Not on itch.** To upload: pull `main`, run `tools/build-release.ps1`, upload `release/blood-axe-web.zip`.
- Art waiting to be painted: `docs/gallows-art-needed.md`, `docs/enemy-jump-art-prompts.md`.

## Cloud, 2026-10-04: THE CAMPAIGN, stage 1 — THE BURNING VILLAGE (graybox; branch claude/project-thread-l70xhx, not on main, not on itch)
- Nick's campaign brief is planned in `docs/campaign/plan.md` (six levels, the king's arc, the final battle, Rurik's judgment) with the build checklist in `docs/campaign/checklist.md`.
- Title menu: **CAMPAIGN: THE BURNING VILLAGE** (solo). Level 1 in six sections: the Ashen Road, the Market Square, the Burning Roofs, the Mill Yard (Brother Cinder, the rear guard), the Longhall (Varek, the Ash Captain), the North Gate (the vow). Data: `src/data/stageVillage.js`.
- New systems: story beats and villagers with rescue states (`src/stage/Story.js`: defend / wreckage / reach), fights that wait for you (`fightAt`), a level exit after the last words (`exit`), falling burning beams (hazard `beam`, `when: 'rage'` for the longhall), burning carts (fire `look: 'cart'`), the wreckage prop, the dialogue box (HUD), the other two Oath Keepers drawn at the opening and the gate (`src/view/NpcView.js`), the castle on the horizon (`src/view/castle.js`), the first king cutaway (`src/scenes/CutawayScene.js`), and the campaign save (`Progress.campaign`: levels done, villagers saved).
- The ruler is **King Vaurath, the Ashen Crown** (working name from the final-boss mock-up prompts); Malgor is his champion and stands at the throne in the cutaway. Vaurath is a code-drawn stand-in until his art exists.
- Story lines are timed in game frames and all rescue logic is sim-side, so online co-op should stay in step, but the campaign is only on the solo menu entry for now and has not been tried online.
- Checked: logic tests (every hero walks the level with no upgrades and no falls; story order; skipping; all three rescues; beams; saving) and headless-browser screenshots of every section and the cutaway. Not played through by a person.

### Art requests for THE BURNING VILLAGE (all temporary art now; same rules as before: magenta background, facing right, no text)
1. `village_backdrop_far.png` — parallax: a river valley at night under smoke, the rest of the village burning across it, hills, and on the far right horizon a small black castle against a pale moon (the Black Keep). 2508x627 like `plx_far`.
2. `village_houses.png` — the street's back wall, tiling: timber-and-plaster houses, some burning, some burnt out, doors and windows lit from inside. 2172x724.
3. `village_barn.png`, `village_longhall.png`, `village_gate.png` — the three set-piece fronts (barn with big doors; the longhall with carved dragon gables, roof on fire; the north gate palisade with the gate open).
4. `village_roof_tiles.png` — top-down-ish shingle texture for walkable roofs, and `village_boards.png` for the charred boards (ember cracks).
5. `npc_villager_strip.png` — a peasant (no weapon) in 8 poses: stand, cower, wave for help, run (3), sit wounded, kneel. Then a woman with a child, and a boy. Muted homespun colours.
6. `prop_wreckage.png` — a fallen burning beam across a door (+ broken state), and `prop_cart_burning.png`.
7. `king_vaurath_*` — per `final-boss-mockups/final-boss-chatgpt-prompts.md`; the cutaway uses his throne pose once it exists.

## Cloud, 2026-10-04: THE CAMPAIGN, stage 2 — shared systems and GALLOWS WOOD (graybox; branch claude/project-thread-l70xhx, not on main, not on itch)
- After the village's tally, **Enter** goes on to level 2, **GALLOWS WOOD** (`src/data/stageWood.js`, backdrop `src/view/WoodView.js`). **CONTINUE** on the title starts the campaign at the last section reached (`Progress.campaign.at`). The stage list moved to `src/data/stages.js`.
- New rescue kinds in `src/stage/Story.js`: **cage** (hold INTERACT at the lock once the guards are dead), **execution** (kill the hangmen before the rope runs out, or he's lost), **escort** (he follows; enemies near him wear his nerve down). INTERACT is **E** / **D-pad up** (`padUp`; P2 on the keys: numpad 8). Prompts and meters are drawn over the villagers (`src/view/NpcView.js`).
- **Boss phases** (`boss.phases` in a section; `Stage.updateBossPhases`): the Houndmaster calls his pack at 2/3 and goes into a frenzy at 1/3. Bosses without phases rage at half health as before.
- **The ending framework** for Rurik's judgment (`src/stage/Sequence.js`): tested on a test stage; the real judgment comes with the Black Keep (stage 3).
- **Oryn's skill tree**: THE STORMCALLER (Forked Bolt, Static Charge, Thunderhead: `src/data/skills.js`, `src/combat/Storm.js`); his other two branches show as PLANNED.
- The second king cutaway ('convoy': irritation, he cracks the throne) in `src/scenes/CutawayScene.js`.
- Checked: logic tests (all pass) and headless-browser screenshots. Not played through by a person; not tried online.

### Art requests for GALLOWS WOOD (temporary art now; same rules: magenta background, facing right, no text)
1. `wood_backdrop_far.png` — parallax: wet black pines in mist under a pale moon, a ridge, the Black Keep's silhouette over it (bigger than from the village). 2508x627 like `plx_far`.
2. `wood_trunks.png` — the road's back wall, tiling: tall black pine trunks, ferns, a lantern post. 2172x724.
3. `wood_hanging_tree.png` — a dead oak with a long bough over the road and a rope (empty: the villager is drawn separately).
4. `prop_cage_cart.png` — a broken prisoner cart with an iron cage on it: shut (with a padlock), and open (door swung).
5. `wood_stream.png` — a fast black stream seen from above at an angle; `wood_log.png` a fallen pine to walk across; `wood_stones.png` stepping stones.
6. `wood_rockslide.png` — boulders heaped across a mountain pass.
7. `npc_villager_strip.png` additions: hands bound on the rope (standing, then hanging), cowering in a cage, limping with a crutch, kneeling to pick a lock is the hero's (no new hero art needed).
8. `boss_houndmaster_*` — a kennel master (Stalker build) with a whip and a horn; and `enemy_hound_*` (the pack), for stage 3.

## Cloud, 2026-10-04 (night): polish pass on levels 1 and 2 (branch claude/project-thread-l70xhx, not on main, not on itch)
- Nick asked to polish the first two levels before the rest: painted art, a little longer, more set pieces and fights. Stage 3 waits.
- **Art**: the prompts for every picture are in `docs/campaign/art-levels-1-2.md` (also in project files `campaign/art/`). Save each at the path in its heading; it shows up in the game with no code change (`src/data/levelArt.js`, `src/view/levelArt.js`). Wired since 5 October 2026: villager, mother, boy and elder sheets, hound and Crusher strips (`SPRITE_SHEETS` in `src/data/levelArt.js`; tested with stand-in sheets). The Houndmaster needs none (he is a stalker). Captive sheet (item 16) wired 5 October 2026. Not yet wired: the cage-cart picture.
- **Burning Village**: new section THE BURNING STABLES (the stampede), an ambush on the roofs. 9400 wide.
- **Gallows Wood**: new section THE CONVOY (the rolling prisoner wagon), war hounds with the Houndmaster. 9200 wide.
- The other two heroes now slip away up a lane at the start and stay hidden until the meeting place.
- Fixed Nick's playtest softlock in the mill yard (an enemy spawned inside the roof behind).

## Cloud, 2026-10-04 (night): level 3, HOLLOW MOUNTAIN (branch claude/project-thread-l70xhx, not on main, not on itch)
- Nick asked to keep building level 3 alongside the polish. It's in, with code art: `src/data/stageMine.js`, `src/view/MineView.js`, `src/view/CrusherView.js`. Gallows Wood now leads into it.
- New systems: terrain blocks with a `tag` that a prop's `opens` removes (`Stage.openWay`: the portcullis and the fallen rock), the collapse chase (hazard `collapse`), rock-falls (beam hazards with `look: 'rock'`), war machines (`machine: true`: never flinch), fire grates can now wait on a boss phase (`when`).
- The third king cutaway ('collapse': frustration, the war map hurled).
- Art prompts: items 18-25 in `docs/campaign/art-levels-1-2.md` (the mine and the Ore Crusher). Crusher strips are wired (5 October 2026).
- Checked: logic tests (every hero walks it, the gate, the collapse, both bosses) and headless screenshots. Not played by a person.

## Cloud, 2026-10-05: level 4, THE SHATTERED ASCENT (branch claude/campaign-level-4-guc3fp, off the campaign branch; not on main, not on itch)
- Built in its own thread while the campaign thread paints art; to be merged into `claude/project-thread-l70xhx`. Code art: `src/data/stageAscent.js`, `src/view/AscentView.js`. Hollow Mountain now leads into it; it names THE IRON GATES as next (not built).
- New systems: the bombardment (hazard `bombard`: volleys aimed at the heroes, landing spots shown first, no stone within 170 px of a drop; `silence: '<tag>'` thins it per smashed prop; `when` works as for beams), the catapult prop, `section.needs` (the fight isn't won until every prop with that tag is broken) and the story key `broken:<tag>`.
- The fourth king cutaway ('retreat': unease; horns, the captain burned to ash).
- Art prompts: items 32-38 in `docs/campaign/art-levels-1-2.md` (the ascent's backdrop, four set pieces, the catapult). Orsk wears the Berserker's strips. Screens: project files `campaign/shattered-ascent/`.
- Checked: logic tests (every hero walks it, the bombardment, the shelter, Orsk) and headless screenshots. Not played by a person.

## Cloud, 2026-10-05: level 5, THE IRON GATES (branch claude/campaign-level-5-u65mi8, off the campaign branch; not on main, not on itch)
- Built in its own thread while the campaign thread paints art; to be merged into `claude/project-thread-l70xhx`. Code art: `src/data/stageGates.js`, `src/view/GatesView.js`. The ascent now leads into it; it names THE BLACK KEEP as next (not built).
- Route: the killing ground (thralls the King shut outside, as a horde), the gatehouse (pitch grates, the stair, the rotten floor), the winch room (THE GATE TWINS, Hask and Hrolf; break both winch chains and the gate rises), the gate yard (the counter-attack; the people saved earlier come back), the lower town (the King burning his own people: defend the townsfolk, free the granary), MALGOR, THE IRON MARSHAL (archers on the wall at two thirds, rage at one third), the Keep road.
- New systems: `boss.twin` (two bosses; when one dies the other takes the HUD bar and fights harder, `boss.grief`; story key `twin:<section>`), props with the same `tag` and `opens` (the way opens only when all are broken), hazards with `if` / `unless` (story conditions), `bombard.friendly` (the rescued's slings: only hit the Ashen, never a boss), villagers with `if` (who stands at the Keep road depends on who was saved in levels 1-4), the `winch` prop.
- The fifth king cutaway ('fear': Malgor's helm rolled to the dais, the fire in his hand gutters out, he orders the prison wing burned).
- Art prompts: items 41-47 in `docs/campaign/art-levels-1-2.md`. The twins wear the Gladiator's strips, Malgor his own. Screens: project files `campaign/iron-gates/`.
- Checked: logic tests (every hero walks it, the twins and the gate, the returning slings, Malgor's phases), the sweep bot from every checkpoint with every hero, headless screenshots. Not played by a person.

## Paused, 2026-10-05 00:55 UTC (Nick out of usage until it refreshes)
- Campaign branch `claude/project-thread-l70xhx` is pushed (latest: heads on pikes in the village); it's PR #12 into main, open, waiting on Nick's OK to merge.
- **Art (committed from the PC, 2026-10-05 03:20 UTC)**: everything `levelArt.js` had a slot for before the `surfaces` commit is painted and pushed: items 1-7 and 9 (village backdrop, well, barn, stables, longhall, gate, wreckage, cart, horse gallop), 10-15 for the wood (backdrop, hanging tree, kennels, rockslide, convoy wagon, cage cart) and 18-24 for the mine (backdrop, furnace, shackle, counterweight, rubble). Checked loading in the game (muted). Cut-out pictures had the magenta unmixed into real alpha on the PC (smoke was coming out purple), so they're RGBA PNGs. ChatGPT chats: "BA · Level 1 · Burning Village", "BA · Level 2 · Gallows Wood", "BA · Level 3 · Hollow Mountain".
- **Surface tiles (items 26-31) painted and committed too** (2026-10-05 ~03:50 UTC): all 11 `surf_*.png`, opaque; checked loading in the village (the beams show painted wood).
- **Figures and pikes painted too** (2026-10-05 ~05:15 UTC, ChatGPT chat "BA · Campaign · Figures"): `pikes.png`, villager (8), mother (6), boy (6), elder (4), hound walk/atk1/react/doom and crusher walk/atk1/heavy/doom, at the frame counts in `SPRITE_SHEETS`. ChatGPT spaced figures unevenly, so each strip was re-packed on the PC into equal cells, one figure centred per cell, on black. All 12 `spr-*` textures build at boot (checked, muted). The hound's react poses are drawn rearing and larger than its run; the tallest-pose scaling may make it look smaller in those frames. Not watched in a fight.
- **Art not done yet**: stream/log/stones (item 15, no slot), captive sheet (item 16, not wired). Mute any test load (`?mute=1`).
- **itch**: a campaign build is zipped on the PC (`release\blood-axe-web.zip`); the upload was blocked by the PC's safety check and waits on Nick (upload it himself at itch.io/game/edit/5082289, or approve it on the PC). itch still runs 19540958.
- **Play link**: publishing the web build as a private claude.ai page was blocked pending Nick's yes.
- **Code next**: level 4, Shattered Ascent (the Siege Commander); wire villager, hound, Houndmaster and Crusher strips once their art exists; the king's art is in Nick's ChatGPT folder "Ashen King".

## Cloud, 2026-10-05: hack-and-slash pillars (branch claude/combat-pillars-2znjh7, off the campaign branch)

Code only, not on itch. Logic tests cover all of it.

- **Air juggles** (`src/combat/Juggle.js`): Rurik's J, J, K is the RISING CLEAVE launcher
  (`moves.launcher`, borrows light2's poses until a strip exists). Any hero's hit on a flying
  enemy keeps him up; air attacks chain three a jump while they connect, the third spikes him
  and he bounces once. Bosses and the Crusher are never juggled.
- **Combo counter and style rank** (`src/combat/Style.js`, HUD `src/view/StyleMeter.js`):
  D to SSS, right side of the HUD. The rank multiplies the blood each kill pays.
- **Riposte** (`CombatSystem.js`, `RIPOSTE`): the first melee hit after a parry on that man is
  a sure critical, x1.6 more, long freeze, "RIPOSTE!" call-out.
- **Boss loot: trophies** (`src/data/trophies.js`, saved in `Progress.trophies`): every boss
  drops his own legendary the first time; men with 130+ health drop a common/rare 12% of the
  time. Three worn slots; O / RT on the skill screen opens the TROPHIES page (wear / take off).
  The dropped reliquary is a code-drawn stand-in: prompts 39-40 in
  `/mnt/project-files/campaign/art/art-levels-1-2.md` (icons are not wired in yet).
- **Hordes**: a new fodder enemy, the Ashen Thrall (`ENEMIES.thrall`, 30 health, wears the
  grunt's strips via `strips: 'grunt'`). One horde wave of 10-11 per campaign level (Market
  Square, the Convoy, the Workings), announced "THE HORDE".

## Cloud, 2026-10-05: animation smoothing (branch claude/animation-smoothing-6anlb4, not on itch)
View-only, no sim or input timing changed: eased key-pose timing, squash and stretch on
jumps, landings and hits, lean blended across state changes (src/view/animFeel.js).
Painting notes for strips (key poses, frame counts): docs/animation-poses.md. Before/after
GIFs: project files, animation/.

## FOR THE PC, next time Nick wakes it (written 2026-10-05 13:55 UTC)
Since the PC went offline the cloud merged into `claude/project-thread-l70xhx` (now 5444d91):
level 4 THE SHATTERED ASCENT, the combat round (juggles, style rank, trophies, thralls), the
animation pass, the playtest soft-lock fixes, the captive slot and level 5 THE IRON GATES (art
items 41-47). The 5 October push from the PC never reached GitHub; the PC holds 3 unpushed art commits on the
same branch (villagers, hounds, Crusher, pikes). On Nick's next message, in one go:
1. `git pull --no-rebase origin claude/project-thread-l70xhx` (a merge, keep both sides;
   on a conflict in docs keep both sections).
2. `git push origin claude/project-thread-l70xhx`: the GitHub sign-in window opens and Nick
   only clicks Sign in.
3. Build with `tools/build-release.ps1` and upload to itch like build 19540958 (Nick approves
   the prompt). Test the build muted (`?mute=1`) and close the tabs after.
4. Then the painting queue in `/mnt/project-files/campaign/art/art-levels-1-2.md` (the shared
   copy is newer than the repo's: Gallows Wood 10-17, Hollow Mountain 18-24, the ascent
   32-38, trophies 39-40). Pose rules: `docs/animation-poses.md`.

## PC, 2026-10-08: King Vaurath concept art
- Approved design: `docs/art-refs/finalboss_concept_face.png` (Nick said "thats it"): long pale hair, ember-orange eyes, ember cracks down the cheeks, spiked gold crown, black-and-gold plate with ember seams, fur collar, black and crimson cape, black greatsword with an ember edge, ember fire in the free hand. The closed-helm first try is `finalboss_concept.png`. Chat: "BA · Boss · Ashen King" (6ac2b5ed-1d2c-83ea-bc85-d7474d6caa6f).
- These are design sheets, not game art. **Cloud, 2026-10-08:** the cutaways now show him from the face sheet: its side view, cut out to `assets/enemies/king_vaurath_stand.png` (transparent PNG, facing right, flipped in the scene), standing before a bigger code-drawn throne (`KING_ART` in `src/scenes/CutawayScene.js` holds his size and the eye/hand points). Checked in a headless browser on the first cutaway only. A painted throne pose can still replace it later.
## Local, 2026-10-08: Rurik's floor strike, controller remap, title menu (not on itch yet)

- **Leap Smash / Skyfall cooldown**: `kit.plunge.cooldown` 90 frames (1.5 s) from each
  smash (`f.cool.plunge`, `plungeReady` in `combat/Skills.js`). Skyfall's own bounce may
  still smash once more; nothing else can until it cools. The Skyfall bounce also no
  longer re-arms on the crater it lands in (`Fighter.js`), which was an endless pogo.
- **Leap Smash animation**: a 7-frame hang with the blade raised (cleave poses 1-3), wind
  streaks and a trail on the drop, the chop just before the floor, the blade buried for
  `PLUNGE_LAND` frames then wrenched out (`plungeWrench` event). Impact: flash at the
  point, a radial crack, stone and dust (`ArenaScene` `leapSmash`). Code and tweens only,
  no new strips; a dedicated "sword into the ground" strip would still look better.
- **Gamepad**: RT = block / parry, RB = Sparta kick (they swapped). README, itch controls
  doc and the skill screen footer updated.
- **Title menu**: the campaign is the big featured button (CONTINUE, or BEGIN), then NEW
  CAMPAIGN, 2 PLAYERS (campaign co-op from the same checkpoint) and DIRECTOR'S CUT. The
  Director's Cut holds the Oath Road (1 or 2 players), online co-op, the Gallows Ascent
  and RESET HERO LEVEL (press twice: `Progress.resetLevel` clears blood, every hero's
  picks and the point milestones; keeps the campaign place, villagers and trophies).
- No Node on this PC: `tests/browser.html` runs the logic tests in the browser (with
  `tests/node-fs-shim.js`). All pass.

## PC, 2026-10-08: painted oath shrine
- The kneel-shrine (`rest.kind: 'oath'`, all five campaign levels) is now painted: `assets/env/shrine_oath.png` (500×512 on magenta, cut out at load with `keyLayer`), drawn 170 px tall by `drawRests` in `src/view/TerrainView.js`; the code-drawn stone stays as the fallback. Kept PNG in `tools/build-release.ps1` (JPEG would smear the magenta). Chat "Paint Oath Shrine Prop" (6ac8090f-b6f8-83ea-8290-4b95d56efe8c). The Gallows blood altars are still code-drawn.

## PC, 2026-10-08: painted water, cage, lantern, Black Keep; bigger captives; boss entrances freeze everyone
- New art (chat "Paint Stream Texture", 6ac80b1b-266c-83ea-b386-b64b95a10f5b): `assets/env/water.png` (1024 seamless tile, the wood/mine streams, `drawPits`, scrolling toward the camera), `assets/env/cage.png` (shut | broken open, on magenta; `paintedCage()` in `src/view/NpcView.js` draws it over the prisoners), `assets/env/lantern.png` (post with a cold green lantern, on magenta; `drawLanterns`, not in the village, which keeps its torches), `assets/env/keep_hall.png` (the Black Keep throne room behind the cutaways; the code-drawn room stays as the fallback). cage/lantern are kept PNG in `tools/build-release.ps1`.
- `captive` sheet `height` 150 → 250 (`src/data/levelArt.js`): its tallest pose is the hanging one with the rope, so standing captives came out far smaller than villagers.
- Boss entrance (`Stage.spawnBoss`): with `freeze` on, every other enemy is frozen (`awe`) as long as the heroes are. Boss entry `size` (`makeBoss` → `stats.size`, drawn bigger by SpriteEnemyView, looks only): Brother Cinder 1.3. Cut-in-half splatter at 75% (`TRIM` in `src/core/Sfx.js`).
- Bridges and edges (same day): painted faces (`surface()` tiles) and the painted streams are cut with a worn, chipped geometry mask (`raggedRect` in `src/view/TerrainView.js`) and the ruled rim lines are wobbly (`raggedLine`), so ledges no longer read as ruled rectangles. Log bridges over water get the painted fallen tree `assets/env/bridge_log.png` along their front (`LOG_FIT`); the Shattered Ascent's half-gone bridge uses `assets/env/ascent/surf_plank.png`. Both cut from chat "Paint Bridge Props" (6ac80f07-4060-83e8-bc2e-c0a761b22cdb), raw in `assets/incoming/bridges_raw.png`.
- Fallen villagers (`bodies` in a level's data) are painted: `assets/env/bodies.png` (3 poses, transparent, cut by `cutPieces` in `src/view/envArt.js`, drawn `BODY_W` long by `drawBodies`). The mine's boulder wall (`mat: 'rubble'`) is `assets/env/mine/rubble_wall.png` (magenta, `drawRubble`). Chat "Paint Villager Prop Sheet" (6ac810f2-43f0-83e9-b5ff-a1b31e2a86ed).
- Fixed: the skill tree screen never closed on the second shrine visit (`SkillScene.closing` was never reset; the scene is reused). Skill tree rebalanced: skills cost 2/4/6 by tier (a tree is 36), `levelStep` 300, `startPoints` 2.

## Cloud, 2026-10-09: the cage stays put when its prisoners run
- Fixed: opening a cage (Gallows Wood's tanner's boys and Old Wenna) made the cage run off to the flee point while the prisoners vanished. `drawCaptive` (`src/view/NpcView.js`) drew the cage at the NPC's live `x/z`; it now anchors the cage at `n.home` and draws the prisoners themselves (three for a `group`) standing by the door, running to `flee`, then waiting at `gather`.

## Cloud, 2026-10-09: enemies no longer vanish on screen (not on itch)
- Nick: "bad guys sometimes come in from the left it seems and dissapear". A man walking on stays `entering` until he's within 400 px of a hero (`ENTER.onScreen`), but half a screen is 480, so he can be in view and still entering. Stuck there 3 s (usually behind a stream or ledge the heroes just crossed, so on the left), `Stage.updateLatecomers` teleported him to the other side, and a second time deleted him: he vanished in plain sight.
- Now a stuck latecomer that any hero's screen can show (`inView` in `src/entities/Enemy.js`) simply arrives where he stands (`entering` off, held inside the bounds) and fights as normal. Only men out of sight are brought round or let go. Logic test added. Sim change: both online players need the new build.

## Cloud, 2026-10-10: the Mage's staff blows refill his mana (not on itch)
- Nick: "when the mage hits with his melee he earns mana ... the amount of damage he inflicts with the hit in mana". New stat `manaOnMelee` (`src/data/characters.js`, Mage: 1): on a clean melee hit, `CombatSystem.resolve` gives the attacker mana equal to the health the blow took (so no overkill on a kill), capped at `maxMana`. Spells, blocked hits and parried swings give nothing. Logic test added. Sim change: both online players need the new build.

## Cloud, 2026-10-10: story lines moved to a bottom subtitle strip (not on itch)
- Nick: the conversation lines sat in the middle of the screen over the fight. `HUDScene.makeDialogue` now draws them as a full-width strip along the bottom edge (`DIALOGUE_H` 46 px): the speaker's name in his colour (`SPEAKER`), the line beside it, "SPACE / J — next" bottom-right on held scenes. It sits over the bottom letterbox bar in held scenes.
- While a line is up, the enemy health strip and the co-op "waiting for your partner" text step up by the strip's height (`this.lift`), and the controls hint at the bottom is hidden. Checked in the browser with 2 players in the Burning Village. HUD only, no sim change.
- Same day, Nick's follow-up: a bobbing arrowhead in the speaker's colour now sits over whoever is talking (`src/view/SpeakerMarker.js`, which also holds the `SPEAKER` colours). It matches the line's `who` against heroes, enemies, the walking Oath Keepers and villagers by name word ('VAREK' finds 'Varek, the Ash Captain'); a voice nobody on screen owns (VOICE, MINER) gets none.
- Controller: D-pad right moves any story line on, D-pad left skips the whole conversation, in fights too (`Story.play`; keys N / X, player 2 on keys NUMPAD 9 / NUMPAD +). A and X still move held scenes on. The strip's bottom-right says so. Logic test added. Sim change: both online players need the new build.

## Cloud, 2026-10-10: the Burning Village's hop-over obstacles are painted (not on itch)
- Nick: the obstacles to jump at the start of level 1 "look so bad". They were terrain blocks drawn as plain timber boxes: a cart (x 470) that read as a crate, a beam across the road (x 780) that read as a standing post, and the cart against the first house (x 2900).
- Terrain blocks take an optional `look` (`src/data/stageVillage.js`): `'cart'` draws the painted hay cart (`prop_cart.png`, whole half; two, back to back, on a deep block), `'wreckage'` a low line of charred timbers and rubble heaped right across the road (`prop_wreckage.png`, burnt-out half, smoke cropped). `drawPaintedBlock` in `src/view/TerrainView.js`; collision unchanged, the art is a little wider than the block. No new art needed; a block keeps its old drawing if the picture is missing. Screenshots in project files `campaign/burning-village/obstacles/`.
- Same day, Nick: "the falling stuff on level one ... i cant tell what are why its happening". Those are the falling burning beams (hazard `beam`: the roofs at x 3160, the mill yard, the longhall in Varek's rage). They were a thin code-drawn bar hanging high up that vanished and reappeared on the ground. Now (`drawBeam`/`beamLog` in `src/view/StageView.js`, view only) the beam is a painted charred, iron-strapped log cut from `prop_wreckage.png` with a fire glow, hanging lower (175 px up) and shaking, and in the last fifth of the warning it visibly drops onto the ring, landing on the frame it strikes; the warning ring is red and pulses. The roofs' hint now says "Beams fall where the ground glows red; charred boards give way".
- Same day, Nick on the Burning Roofs: "you cannot tell the edges". In `drawVillageBlock` (`src/view/TerrainView.js`) every village block's edges now read through light and shade, not drawn lines (Nick doesn't want rim lines): a soft dark falloff behind the back edge, a warm firelight cast on the walkable top brightening toward the front lip, and the face under the lip falling into shadow. The village no longer draws the beige rim lines. The boy's high roof was drawn as a beam (narrow blocks were beams); now a narrow block is a beam only over a cellar. Charred boards rest on short burnt joist stubs instead of long stilts. Burning cellars (`drawPits`) are no longer flat black: they warm to red embers at the bottom and the glow breathes. View only.

## Cloud, 2026-10-10: the last missing level art is painted (not on itch)
- Painted in ChatGPT on Nick's PC (desktop app, thread "Paint Stream Texture" in the Bloody Axe project) from the prompts in project files `campaign/art/art-still-missing.md`, and committed as found: `assets/env/ascent/ground.png` and all eleven `assets/env/gates/*.png` (sky, far, mid, wall, ground, gatehouse, winch_room, town, inner_wall, keep_road, prop_winch). They plug in by file name through `src/data/levelArt.js`; no code changed. Not yet looked at in play: check the magenta cut-outs for fringe and the sizes in the Iron Gates.
- Every picture `levelArt.js` loads now exists. Still not loaded by the game (so not painted): the wood's stream/log/stones and the trophy icons.

## Cloud, 2026-10-10: level 2 music, again (not on itch)
- Nick: Gallows Wood's music still didn't start on arriving from level 1. Main (with the Oct 9 fix, `b537a4e`) was run headless: level 1 into level 2 and level 2 started directly both bring Wilderness up to full volume, so a build from before Oct 9 still has the old fault. Rebuild and upload to get the fix.
- Hardened anyway: `fade()` in `src/core/Music.js` now steps on the game's `step` event (every frame, whatever the scenes do) instead of a 16 ms timer that a busy level can starve, and starts from the volume last set rather than the audio thread's lagging reading.

## Cloud, 2026-10-10: TEST MODE for playtesting (not on itch)
- Nick: "a test mode in the game i can skip levels and have infinite health mana". `src/config/testMode.js`. On with `?test=1` on the game's address (e.g. `index.html?test=1`), or SHIFT+F9 in a fight (again to turn it off). Off in normal play and never online. A "TEST MODE" tag in the top-right corner shows while it's on.
- While on: heroes are topped up to full health, mana and stamina every tick, and can't be killed (`f.immortal` floors damage at 1 health in `CombatSystem.resolve` and `Stage.hurt`; pits still knock you back to the checkpoint). Keys in a fight: END next checkpoint (from the last, the next level), PAGE DOWN / PAGE UP next / previous level, in campaign order then the Oath Road and the Gallows Ascent (`levelOrder`). Bound in `ArenaScene.setupTestKeys`.
- Skill points and the campaign save still count in test mode. Logic test added; checked headless in the browser (refill, END, PAGE UP/DOWN, SHIFT+F9 off). Local only, so no sim change for online.
## Cloud, 2026-10-10: art-direction pass, level 1 first (not on itch, NOT SEEN IN GAME)
- Nick asked for a lead-art-director pass (richer maps, cleaner edges, better water, readable combat, no gameplay changes). The standard is written down in `docs/art-direction.md`; ChatGPT prompts and an asset checklist in `docs/art-direction-prompts.md` (results go to `assets/incoming/`, never over live files).
- Code, all view-only: `src/view/atmosphere.js` lays per-theme depth washes over every level (`AIR`: haze over the far layers, a veil + contact shadow on the back wall, occlusion along the street's back edge) and gives every fighter a soft contact shadow (`softShadow`, in place of the flat ellipse). Burning cellars (`TerrainView.burningCellar`): smooth heat gradient, shadowed side walls, sparks, no ruled orange lip lines. Streams (`TerrainView.waterDepth`, wood and mine): deep channel, wet banks, moving foam. Enemy wind-ups (`src/view/dangerCue.js`): the telegraph tint is red instead of orange (orange is the fires' colour) and a red-white glint flashes over everything as a big wind-up starts.
- `tools/blender/pose_reference.py`: blocks an attack as mannequin silhouettes on magenta and saves the .blend, as a pose guide for a ChatGPT strip. Run here with the `bpy` module (renders fine); not run in Nick's Blender.
- **Not checked on screen**: the headless browser in the cloud hung loading the arena this session (before and after the change), so no screenshots were taken. Logic tests pass and every changed module imports. Check in a local build: the haze strength per level (`AIR` numbers), the cellars, the streams in Gallows Wood, the glint on a heavy swing. To back any piece out, set its `AIR` entry to 0 or revert the commit.

## Cloud, 2026-10-11: Rurik, the People's King (not on itch)
- Nick: Rurik's tree and its presentation needed work; his flame power upgraded in the tree, "much more powerful", enemies blow up; his sword needs lore and weight; he should feel like "the true king of the people".
- **His sword is OATHKEEPER, the Hearthfire Blade** (`src/data/oathkeeper.js`): forged from iron every house in the valley gave, quenched in every hearth; it goes to the one the valley chooses. Read on the skill screen's new third page (O / RB: SKILLS → TROPHIES → HIS BLADE), with the painted sword: Nick's pick from the ChatGPT mock-ups (sheet `docs/art-refs/oathkeeper_mockups.png`, crop `oathkeeper_ref.png`, cut-out `assets/ui/oathkeeper.png`, loaded as `oathkeeper-art`; the old code drawing is only a fallback). Select screen: new description, "BLADE: OATHKEEPER". `CHARACTERS.warrior.title` = THE PEOPLE'S KING, `blade` = 'Oathkeeper'.
- **Weight (view only)**: his smears use Oathkeeper's palette (wider dark mass, old gold, gold, white-gold light, white edge, `OATH_LAYERS` in `src/view/Smear.js`); every sword hit knocks white-gold sparks out with a low thud; big cuts (overhand, cleave, thrust, whirlwind) also dip the camera and ring gold (`ArenaScene.oathkeeperBite`). Frame data untouched.
- **Fourth branch, THE KING'S WRATH** (`src/data/skills.js`, logic `src/combat/Wrath.js` + `kingcast`/`kingsfire` states in `src/combat/Skills.js`, look `src/effects/WrathFX.js`): Oathkeeper Wakes (Hearthfire Bolt: bigger, faster, pierces, 34 dmg, 20 mana, 60 max mana, regen 2.5, kills explode), Kingsfire (HOLD U / LB 12 frames: sword into the floor, six fire pillars march out, 44 each, kills explode; 40 mana; a sword kill gives 5 mana), The King's Wrath (50 mana: roar, untouchable, a ring of fire, the road both ways, nine pillars; each man the fire kills blasts the men around him, three deep). Fire never forces a boss to blow apart (`CombatSystem`). A tree is now 48 points. Sim change: both online players need the new build.
- **Skill screen redrawn** for every hero (`src/scenes/SkillScene.js`): the hero's portrait looming behind, each branch a hanging banner, skills as riveted plates with a gem whose shape says the kind, chain between tiers that lights when taken, tier numerals, a reading panel at the foot, drifting embers, a flare when a skill is taken. Handles 3 or 4 branches.
- **Art still needed (Nick's PC)**: `docs/rurik-art-prompts.md` (copy in project files `rurik/`): (the Oathkeeper design is approved and saved) a People's King portrait, repainting all `ulric_*` strips with the new sword (same names and sizes, no code change), and a new `ulric_wrath.png` (Kingsfire borrows the cleave poses until then).
- Logic tests: 5 new (bolt, Kingsfire tap/hold/mana, sword-kill mana, the Wrath's ring and chain blast); all pass. Checked in a headless browser with before/after shots in project files `rurik/`. Not played by a person.

## Cloud, 2026-10-11: TEST MODE switch in the Director's Cut (not on itch)
- Nick couldn't find test mode in itch upload 19680474. It was in that build, but on itch the game runs in a frame, so `?test=1` on the page address never reaches it, and SHIFT+F9 only works in a fight (and needs Fn on many laptops).
- The title screen's DIRECTOR'S CUT now has a TEST MODE: ON / OFF button (`TitleScene.toggleTest`). The choice is remembered on that computer (`localStorage` key `bloodAxe.testMode`, `src/config/testMode.js`), so it stays on across levels and reloads until switched off. `?test=1` and SHIFT+F9 still work. Checked in the browser: toggle, tag, remembered after a reload, hero can't die in the Arena.

## Cloud, 2026-10-11: boss entrances freeze the whole field (not on itch)
- Nick: while a boss walked in and the hero stood frozen, other enemies still hit him. The bosses' escorts (Malgor, Orsk, the Houndmaster's hounds, the Ore Crusher's grunt) were spawned after the freeze was handed out, so they walked in and attacked; knives and arrows in flight, traps and mines also kept going.
- Now `World.holdStill(frames, keep)` (called from `Stage.spawnBoss` for every boss whose entrance doesn't say `freeze: false`) holds every fighter but the boss (and his twin), projectiles, walls, mines, quakes, storms and hit checks until he has arrived; anyone spawned meanwhile is held too. The stage's traps and its stuck-latecomer check wait as well. Dying clears it. Test: "boss: while he walks in, the whole field freezes". Not checked on screen.

## Cloud, 2026-10-11: Rurik's SHOULDER SMASH (not on itch)
- Nick: "give rurik when his sprinting a shoulder smash fully flesh it out and have it animated and put in the game".
- **Sprint (C / left-stick click) + J / X** on the ground: `moves.shoulder` in `src/data/characters.js`, state `shoulder` (`makeAttackState`), started in `tryActions` only from a sprinting walk (`src/entities/fighterStates.js`). 6 startup, 16 active, 20 recovery; 14 stamina; 16 damage; lunges at 480 through the whole run and hits each man in his path once (`pierce`); throws them (860, 380) knocked down and bowling into whoever is behind; breaks guards; smashes props (bowl moves already do); super armour through the run (`ATTACK_STATES` in `CombatSystem`). A slash, cleave, roll or block can come out of the skid (frames 30-42).
- **Look**: no painted strip yet, so it uses his sprint poses for the run (two frames each) and the kick's planted pose for the skid (`ANIM_OVERRIDES.ulric.shoulder` in `src/data/spriteStrips.js`), with a lean, a sink and an impact jolt laid over them in `SpriteFighterView`, plus dust off his boots. Each hit: a deep crunch and a plate clang, camera jolt and zoom punch on the first man, a gold ring, debris flying ahead, and a "SHOULDER SMASH!" / "RAN THROUGH N!" call-out (`ArenaScene.shoulderImpact`). The HUD hint and README list it.
- **Art (Nick's PC)**: prompt 5 in `docs/rurik-art-prompts.md` makes `ulric_shoulder.png` (6 poses); the cloud wires it once it exists.
- Logic test added (the line goes down, stamina, plain slash when not sprinting, guard break, armour). Sim change: online players both need the new build.

## Cloud, 2026-10-12: the impale finisher's victim hangs like a ragdoll (not on itch)
- Nick: in Rurik's back-stab lift "the feet dangling really bad", make the body "more like a ragdoll".
- View only (`src/view/ImpaledRig.js`), no sim change. Once his boots leave the floor his legs are a two-link pendulum (thigh on the hips, shin on the knee) under gravity, thrown about by how the blade moves him; knees only bend backwards. The legs are now the straight, together legs of his lying pose, cut at the knee and hung from the hips (the old code cut the wrong end of the lying pose, so it fell back on the striding hit-pose legs). Which end of the lying pose is the feet is measured (the thinner end). Torso and head also rock with the heave.
- Before/after: project files `rurik/impale-ragdoll-before-after.png`. Logic tests all pass.

## Cloud, 2026-10-12: the Sentence is timed to its own music (not on itch)
- Nick sent the track ("16. Cutscene Black Cell Yes", 22.3 s) for every boss execution: build through the kneel and the crimes, end on the slice. Now `assets/audio/sentence.mp3` (cover art stripped), key `sentence` in `MUSIC` (`src/core/Music.js`, gain 0.85), played once with the new `playCue` (the boss track fades out first with `stopMusic`); when it has played out the stage's track comes back.
- Its swell crests at 16.55 s (measured loudness: peak 15.96-16.65 s, then it falls away into a quiet tail). `Sentence.clock` counts frames on the track's timeline; the blade lands at `SENTENCE.slice` = 993 frames. When the hero stands at the boss's side, the lines share out the time left before the swing (in proportion to their length, at least 60 frames each, `Story` beats can now carry per-line `times`); the swing starts so its first active frame is the crest. The words run at up to 0.6x the story's reading time (`SENTENCE.pace`; a line is about 2-3 s); if that still doesn't fit, the track starts up to 2 s late (`SENTENCE.late`: a silence while he drops). A skipped line moves the clock on, and the arena seeks the music with it (`ArenaScene.syncSentenceMusic`, corrects drift over 0.15 s, stops at the blow so the fall plays out on its own). The slow motion when he's beaten is gone (it would have pulled the scene off the music); the blow's slow motion stays.
- Logic test added (all three heroes' blades land on the crest; watched through the music never jumps; skipped, it jumps and still lands on it). In the headless browser the track starts and follows the clock, but that browser runs the game at about a sixth of real speed, so the real-time sync is not checked by eye: play one boss locally. Sim change: both online players need the new build.

## Cloud, 2026-10-11: THE SENTENCE, every boss executed (not on itch)
- Nick: like Ned Stark, a beaten boss kneels, the hero proclaims his crimes and swings the blade himself, "retribution and revenge"; and the Oath Keepers swear it at the start of the story.
- `src/stage/Sentence.js` (run from `Stage.update`): every section boss is `spare` (health stops at 1). Beaten, the whole field holds still (`World.holdStill`, released with the new `World.release()`), projectiles drop, he kneels (new `kneel` fighter state), the hero who beat him walks to his side (`fighter.scripted`: the scene moves his legs, the pad's presses are dropped except to move the lines on), the charges, the boss's last words and the sentence play as a held story beat (skippable like any held scene), a silence, then the hero's own killing move, swung planted: Rurik's heavy cleave (decap), Vexa's light3 (decap), Oryn's staff light3 (headPop) (`sentence` in `src/data/characters.js`). On its first active frame the boss dies with that fatality through the normal kill path (gore cuts the painted sprite). Then his men break and run off the edge of the room (`EnemyBrain.routed`) and the section clears as before.
- Crimes per boss in each stage file (`boss.sentence: { speaker, crimes, last }`); the Ore Crusher has `sentence: false`. The twins: the first to fall dies fighting, the survivor kneels. The king's level will use `stage/Sequence.js` (the judgment); Sentence stands aside for a section a `sequence` ends.
- Story: the opening of Burning Village now has the pledge ("Each of them kneels, hears his crimes, and pays for them."), and the vow at the north gate a callback line.
- Arena (`ArenaScene.setupSentence`): camera closes in, a thud on the knees; the blow: a long hit-stop, slow motion, white-red flash, zoom punch, the heaviest shake and sounds, a neck fountain, RETRIBUTION; then HIS MEN BREAK AND RUN.
- Art (Nick's PC): `docs/kneel-art-prompts.md`, an optional 3-pose `<enemy>_kneel.png` per boss sheet. Until then his standing pose is sunk to the knee and cropped (`SpriteEnemyView`, and `SpriteCut` cuts him where he kneels).
- Logic tests: 6 new (the whole scene, every hero's blow, skipping, the twins, the machine, crimes for every boss); all pass. Checked in a headless browser for all three heroes. Sim change: both online players need the new build.

## Cloud, 2026-10-11: the Mine's chained prisoners (not on itch)
- Nick: the chained NPCs in the Mine "look so small, low quality"; he wants variety in their looks and all of them improved.
- They were the village's peasant sheet cut at 150 px, so a standing man came out about 71 px against the heroes' ~96, and every one was the same man. Now (`src/view/NpcView.js` `PRISONERS`, `drawChained`, `chain`) they use new cuts of the same paintings at the heroes' height (`SPRITE_SHEETS.miner` = villager.png at 205, `'miner-old'` = elder.png at 192; the captive sheet is already hero-sized), so they are bigger and keep more of the painted detail. Each prisoner has his own look: Old Tobin is the old man (kneeling / calling out), Hilde and Bram (the Ascent) the bound captive, the three chained miners a mix of sheets, each with his own tint (soot, torchlight, pale), size and two poses he moves between on his own beat. A drawn iron chain (links face-on and edge-on, an ankle cuff; taut while he pulls) runs from each ankle to the post. Freed, they stand and run as before (Tobin hobbles: the elder sheet has no run).
- **Art still needed (Nick's PC)**: real variety needs new faces and bodies (Hilde is still drawn as a man). `docs/mine-prisoner-art-prompts.md` has one ChatGPT prompt per prisoner (`assets/sprites/npc/prisoner_tobin.png`, `_hilde`, `_bram`, `_a`, `_b`, `_c`, 7 poses each). Each sheet is already listed in `SPRITE_SHEETS` and is used, untinted, the moment its file is in the folder; until then the stand-ins above (the missing files log a 404 at boot, like the other unpainted strips).
- **Not checked on screen**: the headless browser's renderer crashed every time it loaded the Mine this session, so the before/after in project files `mine-prisoners/before-after.jpg` is a composite drawn from the same sheets at the game's sizes, tints and chain shape, not a game capture. Logic tests pass. Check in a local build: their size next to the heroes, the chain's anchor on the painted post, Tobin's hobble when freed.

## Cloud, 2026-10-11: the mine's spike chase is the level's main event (not on itch)
- Nick: in Hollow Mountain he likes the spike chase (the collapse: the wall of rock spikes after the Ore Crusher) and wants it longer, with perilous jumps and more danger, as the level's main feature.
- **Three stretches, each a checkpoint** (`src/data/stageMine.js`): THE COLLAPSE (the old planks over the chasm, then a spur of rock to climb), THE BROKEN GALLERY (up onto the gallery, then pillar to pillar over the drop, two of them rotten planks that fall away), THE LAST LEAP (a rain of falling rock, then the chasm on planks that climb to the far bank, rock still falling on whoever stops to dig out the passage). The level is 11700 wide (was 9400): the far side and everything on it moved on 2300 px. New story lines at the gallery and the last leap.
- **The wall** (`Stage.updateCollapse`): faster each stretch (95, 105, 118 px/s, was 64), lurches forward in surges (`surge`), and never drops off screen (more than `COLLAPSE.chase` behind the hindmost hero, it runs at 2.2x). The next stretch's wall picks up where the last one was (no jump ahead); a death puts it back at that stretch's start. Caught: hurt and thrown 170 px on, onto firm ground (`collapseLanding`: never into a drop or onto a rotten plank).
- **Look** (`StageView.drawCollapse`, code art): a ragged wall of big faceted rock spikes; during a surge they thrust out with glowing tips, a rumble and a harder shake; the screen's left edge pulses red when it's at a hero's heels; "FASTER!" as each new stretch starts.
- Tuning: a clean run keeps 100-400 px ahead; hesitating at every jump gets caught and can die (that's the point). Speeds are per stretch in `stageMine.js`, catch-up and throw in `COLLAPSE` (`Stage.js`).
- Tests: the collapse test rewritten, one new (the three stretches hand over, catch up, reset on death); every hero still walks the whole level without a fall. Captured in a headless browser (project files `spike-chase/`). Not played by a person. No new art needed.
- **Art hooks for the chase** (2026-10-12): prompts are items 48-50 in `docs/campaign/art-levels-1-2.md` (copy in project files `spike-chase/`). `assets/env/mine/collapse_wall.png` + `collapse_spikes.png` replace the code-drawn wall (`StageView.paintedCollapse`, both needed), `rockfall.png` replaces the code-drawn falling rock everywhere (`StageView.paintedRockfall`). Loaded in `BootScene`; tested with placeholder pictures in a headless browser (then removed).

## Magnific on the level grounds (11 October 2026)

Magnific can't be reached from the cloud, so it runs on the local machine. The guide with
settings and prompts per level is in the project files (`magnific-ground/magnific-ground-guide.md`).
After running a ground through Magnific, `python tools/ground-fit.py <magnific.png> <level>`
shrinks it back to 2172 x 724, matches its colour to the original and writes
`assets/env/<level>/ground.png` (the game shows the ground at about 1:1 at 1080p, so the gain is
crispness, not size). Nothing has been run through Magnific yet; start with the village.

## Cloud, 2026-10-12: the Burning Village street, Magnific pass (not on itch)
- Nick ran the village street through Magnific (Image Editor, Creative mode: crisper mud, stones and straw, clean puddles; it redrew the layout) and approved it for the campaign: `assets/env/village/ground.png` is the new one (1448 x 724, colour-matched to the old one with `tools/ground-fit.py`; the old one is in git history). Before/after in project files `magnific-ground/results/`.
- Also tried: Rurik's walk frame through Magnific (project files `magnific-rurik/`).
- **Magnific grounds for Gallows Wood, Iron Gates, Shattered Ascent and the Mine are now in the game** (2026-10-15, Nick: "get it all in the game"), copied from project files `magnific-ground/results/fitted/<level>-ground.png`. Ascent and Mine are the "photorealistic, not cartoony" redo. Wood and Gates were checked in a headless game screenshot; Ascent and the Mine weren't (the headless browser can't start those two levels), so look at them on the PC.
- **HUD bars (health, stamina, magic)**: `assets/ui/hud-source.png` is now a Magnific pass (Image Editor, Creative, "photorealistic, gritty, weathered, not cartoony"), resized to the old 1672x941. The bars landed in the same place, so `src/view/hudArt.js` BARS needed no change. The three fill strips were then saturation/contrast boosted because Magnific's fills read grey at game size. Raw output and before/after in project files `magnific-hud/`.

## Cloud, 12 October 2026: dialogue boxes with portraits (art to do on the PC)

- Every story line now shows in `src/view/DialogueBox.js`: navy panel, gold frame, the
  speaker's portrait on the left, their name in gold, a pulsing ▸. Quiet ground, held
  scenes and the king's cutaways get the full box; a line said while enemies are alive
  gets a slim strip (380 x 58) on the bottom edge (the full box is 420 x 96, centred) so the fight stays in view. Off-screen
  cries and sounds (`VOICE`) show as italic narration with no portrait.
- Names and portrait files: `src/data/speakers.js`. Nick's names went to the voices that
  only had a trade: Daniel (MINER), Alex (PRISONER), Aldric (REEVE; was Vincent until Vincent became his own character), Mathew (TOWNSMAN),
  Irvolino (MILLER), Nicholas (PILGRIM). The `who` keys in the stage data are unchanged.
- **Portraits**: every speaker has one in `assets/ui/portraits/<file>.png` (256 square): the
  three heroes cut from their select art, the other 31 made in ChatGPT (prompts and how in
  `docs/portrait-art-prompts.md`). A speaker added later without one gets a hooded stand-in.
- The Ashen Road's wreckage is now two heaps at the back of the road (it was the same timbers stamped eight times across the lane; Nick found it fake).

## Cloud, 2026-10-12: level ends blend into the next level (not on itch)
- **The camera no longer looks past a level's end** (`ArenaScene.updateStageCamera`): a last stretch narrower than the screen (Gallows Wood, Hollow Mountain, Shattered Ascent) used to widen the view to the right, into black void and flat placeholder colour. It now widens to the left instead.
- **Fade between levels** (`ArenaScene.goNextLevel`, `LEVEL_FADE_MS`): ENTER on the tally fades the level and tally to black, and the next level fades up out of it, instead of a hard cut. No ticks pass while it fades, so online both machines still leave on the same tick.
- **Gallows Wood's end**: the painted rockslide now fills the end of the road in front of the lane, and the plain rock block under it isn't drawn (`hideArt` on a terrain block, `TerrainView.drawBlock`).
- **Hollow Mountain's end**: the painted mine wall stops at the far side, and the tunnel mouth opens on THE SHATTERED ASCENT's own painted sky and peaks, with the cave's dark fading into the light (`MineView.paintedDaylight`). Before, the mine wall ran to the end and "out into the light" showed no light.
- **Shattered Ascent's end**: the painted view of the Iron Gates runs to the level's end and fades into the cliff wall on its left (`PaintedLevel.piece` takes `feather` now); the flat grey gradient and code-drawn cliff edge are only drawn when the view isn't painted.
- No new art was needed. Before/after captures in project files `level-ends/`. Checked in a headless browser, not played by a person.

## Cloud, 2026-10-12: Nick in the game, Nicholas the mountain guide (not on itch; art to do on the PC)
- Nick asked to be in the game as a good guy who guides the heroes through a quieter, later level, then dies at the end and leaves them some heroic last words. That's **Nicholas** (`NICHOLAS` in `src/data/speakers.js`, portrait `nicholas`). He's the wounded pilgrim at the end of Gallows Wood, who now says who he is and that he'll find them on the far side of the mountain. On **the Shattered Ascent** he's waiting at the start. He leads them up the old road and calls out the loose rock, the broken stair, the catapults and the bridge (those lines used to be Oryn's and Vexa's "from above"). The Keep's stones strike him down in Orsk's camp, and when the camp is won he gives his last words in a held scene, then he's dead. At the high pass Rurik says "For Nicholas".
- **The guide** (`stage/Story.js` `guide`, `GUIDE`): he stays a little ahead of the leading hero, stops short of a fight that isn't won yet, and keeps back behind the heroes during one. He climbs ledges. Where he can't walk (a drop, rotten planks) he goes round and fades back in ahead. He falls on the first of `falls` (the barrage phase, or the camp being won). Rising at the camp checkpoint puts him back on his feet. Starting past the camp, he's gone. View: `NpcView.drawGuide`.
- **His art is in**: `assets/ui/portraits/nicholas.png` and `assets/sprites/npc/nicholas.png` (9 poses: stand, braced, point, walk x3, wounded, kneel, dead). Both were made in ChatGPT from Nick's photo (project files `nick-npc/nick-photo.jpeg`, not in the repo), and the strip was repacked into equal cells. The prompts are in `docs/nicholas-art-prompts.md`.
- Tests: the guide walks every hero up the whole level, he waits at fight lines, he's struck down and stands up again at the checkpoint, and the wood's pilgrim is Nicholas. Checked in a headless browser, not played by a person.

## Cloud, 2026-10-12: Vincent, the Gatewright (Iron Gates; not on itch)
- Nick's friend **Vincent** is a major ally in THE IRON GATES (level 5), the other end of the
  campaign from Nicholas (Gallows Wood and the Ascent). He's the young engineer who built the
  gates, the winch and the Gate Scorpion; the King caged him for unbarring the sally port for
  the men shut outside ("live and let live"). Full write-up: `docs/vincent-art-prompts.md`.
- **Gatehouse:** caged on the guardroom landing; a hero holds INTERACT at the lock. The
  gatehouse isn't won until he's out (`section.frees`, `stage/Stage.js`). A held scene after.
- **Gate yard:** his **Gate Scorpion** (Stage hazard `ballista`, `updateBallista`): it picks the
  lane with the most Ashen, rolls to it while the lane glows, and looses a bolt down the whole
  yard that skewers every Ashen man in that lane (never a hero, never a boss).
- **Marshal's yard:** when Malgor "will not fall", one bolt for him (`bossShot`): knocked flat,
  15% of his health, never the kill.
- **Keep road:** he waits (`npcs[].posts`, `stage/Story.js`) and tells them about a postern
  into the Black Keep, for when that level is built.
- The reeve who was called Vincent is now **Aldric** (`data/speakers.js`, portrait renamed to
  `aldric.png`).
- **Art (made in ChatGPT from his photo, 12 October 2026, in the chat "Create Pixel Portrait"):**
  `assets/ui/portraits/vincent.png` (cut to 256 square), `assets/sprites/npc/vincent.png` (9 poses;
  re-spaced into even cells for the importer) and `assets/sprites/npc/scorpion.png` (the closed-in
  black pockets made transparent). Raw downloads are on the PC in `assets\incoming\vincent`.
  Prompts: `docs/vincent-art-prompts.md`. Nick: all art is made in ChatGPT; the cloud doesn't
  draw art in code (the code-drawn stand-ins are only a fallback if a file is missing).
- Tests: three new "gates: Vincent" tests; the Iron Gates walker now frees him. Checked in a
  headless browser (the cage, the yard, three Ashen on one bolt); nobody has played it yet.
## PC, 2026-10-12: ChatGPT art for the spike chase, prisoners, kneels, jumps and Kingsfire (not on itch)
- **Landed (30 files, no code change; each loads by its file name):** `assets/env/mine/collapse_wall.png`, `collapse_spikes.png`, `rockfall.png` (on magenta, Hollow Mountain chat); `assets/sprites/npc/prisoner_tobin|hilde|bram|a|b|c.png` (7 poses each, new chat "BA · Mine prisoners"); `assets/enemies/strips/<enemy>_kneel.png` for berserker, gladiator, stalker, penitent, ghoul (each enemy's own chat) and warlord (new chat "BA · Enemy · Malgor (warlord)", on magenta); `<enemy>_jump.png` + `_drop.png` for grunt, butcher, berserker, gladiator, stalker, penitent, ghoul; `assets/sprites/strips/ulric_wrath.png` (new chat "BA · Hero · Rurik King", with the Oathkeeper ref).
- **Skipped:** nothing. Some sheets came out 1774 x 887 instead of 2172 x 724; the importer doesn't mind.
- **Checked** in `tools/strip-check.html` for every enemy: every strip splits into the right number of poses. **Not run:** `npm test` (no Node on the PC; only PNGs were added). Not watched in a fight.
- **For the cloud:**
  - `jump` and `kneel` in `src/data/enemyStrips.js` use `ref: 0`, so the whole strip is scaled until pose 0 is a standing man's height. Pose 0 is a crouch (jump) or a half-kneel (kneel), so those strips come out about 1.4-1.6x too big next to the walk. Suggest `ref: 1` for jump (the push-off is near standing height), or a fixed scale taken from the enemy's walk for both.
  - The stalker and penitent `_drop` pose 1 have a small stray dark block at the bottom left (the `erase` spec can paint it out).
  - `ulric_wrath.png` still needs wiring into `src/data/spriteStrips.js` (see `docs/rurik-art-prompts.md` section 4).

## Cloud, 2026-10-12: the new ChatGPT strips wired and sized (not on itch)
- `jump`, `drop` and `kneel` (`src/data/enemyStrips.js`) were sized from pose 0 (a crouch / a half-kneel), so they came out about 1.5x too big. New importer option `refFrac: [pose, share]` (`src/view/stripImporter.js`): that pose is `share` of a standing man. jump `[1, 0.95]`, drop `[1, 1]`, kneel `[1, 0.68]`. Checked in `tools/strip-check.html` for every enemy: now the walk's size.
- The stalker's and penitent's `_drop` pose 0 had the cliff edge he steps off drawn under him; painted out with `erase`.
- `ulric_wrath.png` is wired: strip `wrath` (`src/data/spriteStrips.js`, sized from pose 5, standing) and the `kingsfire` anim (poses 0-2 over the gathering/roar, 3 on the release, 4 buried while the fire runs, 5 wrenched free). `SpriteFighterView` uses it over the borrowed cleave poses. Not watched in a fight.
- Audit of art still not made in ChatGPT: project files `art-audit/non-chatgpt-art.md` (left: Orsk's and the Gate Twins' own strip sets, Rurik's launcher and Oathkeeper repaint, the Gallows Ascent, the Rogue's mine, the cutaway messenger, spell projectiles).

## Cloud, 2026-10-15: the painted prisoners are in (not on itch)
- The six ChatGPT prisoner sheets (`assets/sprites/npc/prisoner_*.png`, landed 12 October) had their seven figures crowded into the left of a wide canvas, so the game's equal-cell cut would have sliced through them. Each file is now re-laid: one figure per equal cell, feet on one line, every raised hand kept with its own figure (each figure is grown from a seed on its body, low in its cell, through its own pixels, so a hand reaching over the next figure stays with its arm).
- `SPRITE_SHEETS` heights retuned so a standing prisoner is about hero height: Tobin 215 (~92 px), Hilde 213 (~90), Bram 250 (~102), miners a/b/c 233/225/205 (~96/95/90). `NpcView` spaces the three chained miners 46 px apart (was 40). The painted sheets replace the stand-ins and their tints automatically.
- Not checked on screen (same headless crash as before); project files `mine-prisoners/before-after-painted.jpg` is a composite at game sizes. Check Hilde and Tobin at the posts and the miners' run when freed.

## Cloud, 2026-10-15: hooks for the last non-ChatGPT art (not on itch)
- **Orsk and the Gate Twins' own looks:** a boss's stage entry can name `look` (`stageAscent.js` Orsk `look: 'orsk'`, `stageGates.js` both twins `look: 'twin'`). `ArenaScene.makeView` uses that sheet when all six main strips are in, else his kind's as before. `ENEMY_STRIPS.orsk` / `.twin` (`bossSet`: the six + optional kneel, jump, drop) and `LOOKS` (look -> kind, for his size and his animations) in `src/data/enemyStrips.js`. Prompts: `docs/boss-look-art-prompts.md`.
- **Rurik's Rising Cleave:** strip `launcher` (`assets/sprites/strips/ulric_launcher.png`, 5 poses) and its anim in `src/data/spriteStrips.js`; until it exists the launcher borrows light2. Prompt in the same doc.
- **The Gallows Ascent:** `LEVEL_ART.gallows` (`assets/env/gallows/`: sky, far, mid, wall, ground, surf_rock_top, surf_rock_front, surf_plank). `TerrainView.drawBackdrop`/`drawFloor` draw each painted piece where it exists, the code art elsewhere (the code sky always stays behind: the camera climbs). Prompts: `docs/gallows-art-prompts.md`. Its set pieces (cage lift, scaffold, bell, roost, altar) still need code before art would show.
- Tests pass. The headless browser couldn't boot the game in time this session, so the Gallows hook isn't checked on screen.

## Cloud, 2026-10-15: story text waits for a button (on itch 19787736)
- Nick: "the text in the game goes way too fast, you must click a button for text to progress." No line moves on by itself any more (`LINE.wait` in `src/stage/Story.js`).
- In a level, any player moves a line on with a mouse click, D-pad right or N. In a held scene SPACE / J (pad A / X) work too. D-pad left or X still skips the whole conversation. During a fight SPACE and J stay jump and attack, so it's click, N or D-pad right there. The click goes through the player's button record (`ArenaScene` pointerdown → `padRight`), so it works online. The box hint now says CLICK.
- The sentence (`src/stage/Sentence.js`): the music plays on through the words' share of the track, then pauses (`Sentence.waiting`, `ArenaScene.syncSentenceMusic`) until the last line is moved on. It never steps back, and the blade still lands on the crest.
- The king's cutaways: lines wait for a click, SPACE, ENTER, J or pad A. His acts (the ember wave, the fist, the horns...) still play out by themselves.
- Tests: the level-walking bots still time lines out (`LINE.wait = false` at the top of `tests/logic-test.js`). Three new tests check the wait. Not tried in the browser.

## Cloud, 2026-10-15: the Sentence gets a spotlight, a slow push-in, and no two deaths alike (on itch 19787736)
- Nick: clean up the execution on Rurik and the enemy, a dramatic spotlight on the two of them when it begins, a little zoom in, "a big moment"; heads come off and bodies fall in different ways.
- **Spotlight** (`src/view/Spotlight.js`, run from `ArenaScene.setupSentence`/`updateSentenceCam`): when the boss is beaten the arena darkens (to 80%) except a soft oval pool around the boss and the hero, a warm shaft of light from above and a glow on the floor at their feet. It follows them while the hero walks up, opens wider on the blow so the head is seen to go, and fades back up when his men run. A RenderTexture that rides with the camera; view only, nothing the sim reads. Strength and size: `LOOK` at the top of the file.
- **Camera**: the camera now centres on the pair (`updateCamFocus`), not on the hero, for the whole scene. It closes in to 1.12x as he kneels, then creeps in to about 1.24x through the words, so the blow falls at its closest; the punch is 1.34x, it rests at 1.2x while he bleeds out, and comes back out when it's over (`SENTENCE_CAM` in `ArenaScene.js`).
- **How he goes** (`HEADS`/`BODIES`, `Sentence.howHeGoes`): each execution rolls one of five heads (flung high; rolled back to the executioner's feet; popped straight up; tipped off in front of his knees; skidded away across the floor) and one of five falls (slumps onto his front; kneels a long moment swaying, then pitches over; falls back; knocked flat by the blow; a shudder and a collapse). Never the same head or fall as the last boss's. Rolled with the world's dice, so both online machines see the same one (sim change: both players need the new build). Thrown in `Gore.sentenceCut`; a rolling head is `SpriteCut` `roll` (it turns with its speed and smears the floor), the sway and shudder are `sway`/`shudder` on the kneeling body. Oryn's staff still always pops the head; only his body's fall varies. Bosses without painted art (the old doll) keep the old decap.
- **Clean-up**: the executioner stands a little further off (`Sentence.place`, at least 104 px and half the boss's body width past the blow's reach) so the two pictures no longer run into each other; the full white screen flash on the blow is now a short red-white flash over the arena, so the blow itself stays visible.
- Logic test added (the kill carries how he goes; same seed, same deaths; never twice running; every variant comes up). All tests pass. Filmed in the headless browser on the Ash Captain (project files `sentence/spotlight-sequence.jpg`, `spotlight-walk-up.jpg`); the camera also comes down to the pair while zoomed so they sit clear of the words box. Not played by a person or tried online.
- **Last words** (Nick: "he usually asks any last words, some have some last words others do not"): after the charges the hero now asks "Any last words?" (`ASK` in `Sentence.js`). A boss with `last` answers; one marked `silent: true` says nothing ("...", head kept down) and the hero says "Nothing. So be it." before the sentence. Silent for now: Hruk the Hangman (Gallows) and the Warden (Mine); their written lines are kept in the data, so remove `silent: true` to give them back. Logic test added.

## PC, 2026-10-15: ChatGPT art for Orsk, the Gate Twins, the Rising Cleave and the Gallows Ascent (on itch 19787736)
- **Landed (23 files, no code change):** `assets/enemies/strips/orsk_walk|react|atk1|atk2|heavy|special|kneel.png` (chat "BA · Boss · Orsk"), `twin_walk|react|atk1|atk2|heavy|special|kneel.png` (chat "BA · Boss · Gate Twins"), `assets/sprites/strips/ulric_launcher.png` ("BA · Hero · Rurik King"), and `assets/env/gallows/sky|far|mid|wall|ground|surf_rock_top|surf_rock_front|surf_plank.png` ("BA · Level · Gallows Ascent"; far, mid and wall on magenta).
- **Checked:** `tools/strip-check.html?id=orsk` and `?id=twin` show every strip split into the right number of poses. The Gallows pictures weren't looked at in the level. `npm test` not run (no Node on the PC). Not watched in a fight.
- **Skipped:** the optional `orsk_`/`twin_` jump and drop strips (not in this pass). The Twins came out dark iron with warm torchlight rather than pure cold grey.
- **For the cloud:** the kneel scale note from 12 October applies to `orsk_kneel` and `twin_kneel` too. `surf_rock_top.png` shows a strip of the ledge's front face along its near edge.

## Cloud, 2026-10-15: second ChatGPT batch checked (on itch 19787736)
- Orsk's and the Gate Twins' strips (76318a4) cut cleanly in `tools/strip-check.html` at their kinds' size; tests pass. `assets/env/gallows/ground.png` had a 170 px pure-black band along its top (ChatGPT's empty "far edge"); cropped off so the floor starts at the slate. The Gallows layers have their magenta skylines; not yet seen inside the level (the headless browser still can't boot the game in time).

## Cloud, 2026-10-15: Irvolino redrawn from his photo (on itch 19787736)
- Nick sent a photo of the real Irvolino (the miller, `MILLER` in `src/data/speakers.js`, Burning Village barn) and asked for his art to look like him.
- **Portrait** `assets/ui/portraits/irvolino.png`: redone in ChatGPT on Nick's PC from the photo (chat "Create Pixel Art Portrait"), cut to 256 square.
- **New sprite** `assets/sprites/npc/irvolino.png`: 8 poses in the villager sheet's order (stand, cower, wave, run x3, sit, kneel), same chat, re-packed one figure per equal cell with the feet on one line. `SPRITE_SHEETS.irvolino` (`src/data/levelArt.js`), `CELLS.irvolino` (`src/view/NpcView.js`). He's now the front man of the three who come out of the barn (the `group` pose for npc `barn`); the other two stay villagers, and without the file he falls back to the villager.
- Raw downloads and the photo are on the PC in `assets\incoming\irvolino` (the photo is also in project files `irvolino-npc/`, not in the repo). Prompts: `docs/irvolino-art-prompts.md`.
- Tests pass; in a headless browser both files load at boot. He hasn't been seen coming out of the barn in play yet.

## Cloud, 2026-10-15: Nicholas moves and looks better (on itch 19787736)
- Nick: Nicholas's "animation is horrible", his art "doesn't match up with the rest", and "he jerks around when you go near him... not in the way but there".
- **The jerk** (`Story.updateGuide`): blocked at a drop he went "round by his own way" to the nearest firm spot, which was where he already stood, so he faded out and in every half second (700+ times in a bot run of the Ascent; now 1). He also flipped between ahead and behind at the edge of a fight's range. Now: a fight starts for him at 520 px and ends only past 640 (`GUIDE.calm`); he sets off only once his spot is 70 px off (`go`), eases in and out of his walk (`accel`), catches up faster when left behind (`catchUp`); where his spot is unreachable he waits (`parked`) instead of flickering; going round, he fades out first, then in. He walks his own lane 60 px up the road from the lead (`lane`, `laneSlack`), so he isn't on top of the heroes. Stopped ahead he looks on up the road and now and then points the way; in a fight he faces the heroes.
- **His walk** (`NpcView.drawGuide`): the frame follows the ground he covers (one beat per 24 px, `GUIDE_STEP`), so his feet don't skate; a soft sink on each footfall, no sway while walking. The sheet's three walk poses are the same stride drawn three times, so a real walk needs art: prompt in `docs/nicholas-art-prompts.md` section 3 (`assets/sprites/npc/nicholas_walk.png`, 8 poses). The code uses it as soon as the file is in (`SPRITE_SHEETS['nicholas-walk']`).
- **His look** (`data/levelArt.js`): as tall as Rurik (height 235, was 210); `centre: true` cuts each pose round its own torso (the pointing pose used to hop ~17 px sideways); `grade` (new `gradeSheet` in `src/view/levelArt.js`): more contrast and colour, a dark ink line and a pale rim light, like the heroes' strips.
- **His walk strip is in** (same day): `assets/sprites/npc/nicholas_walk.png`, 8 poses, made in ChatGPT on Nick's PC (chat "Create Nicholas Sprite Strip", with `ulric_walk2.png` as the style reference; raw download in `assets\incoming\nicholas_walk_raw.png` on the PC). Repacked into equal 300 px cells. It came out crisp and outlined already, so its grade is light (`'nicholas-walk'` in `data/levelArt.js`, height 232 puts his head where it is standing). One frame per 16 px of road (`WALK_STEP`). Checked as a composite at game scale (project files `nick-npc/nicholas-walk-cycle.gif`); not yet watched in a running game.

## Cloud, 2026-10-15: fix, the first execution softlocked (on itch 19787736)
- Nick (itch upload 19781820): "couldn't progress past the first dialogue box" at the first execution. Cause: the boss's taunt from the start of the fight (Varek's 'captain' beat) was often still up when he was beaten, because lines now wait for a press (e38a8b6) and nobody presses N mid-fight. During the sentence the hero's pad belongs to the scene and his presses are dropped except for the sentence's own lines, so that taunt could never be moved on, and the sentence's lines queued behind it forever.
- Fix: `Story.cutShort(keep)` ends the line that's up (as if skipped) and spends any waiting beats; `Sentence` calls it when the boss is beaten and on every tick of the words, so nothing but the sentence is said then. Logic test added (fails without the fix). Sim change: both online players need the new build.

## PC, 2026-10-15: Rurik's Oathkeeper repaint, waiting in assets/incoming/rurik/ (not live)
- 19 repainted strips (`docs/rurik-art-prompts.md` section 3, chat "BA · Hero · Rurik King"), same names, all 2172 x 724, same pose counts as the live ones: `ulric_combo1-3`, `cleave`, `slash`, `thrust`, `charge`, `chargewalk`, `walk2`, `walkU`, `walkD`, `walkUD`, `walkDD`, `sprint`, `kick2`, `roll_up2`, `roll_down2`, `finimpale`, `finthroat`. Force-added (`assets/incoming/` is gitignored); the game doesn't load them. Not moved into `assets/sprites/strips/` until Nick has looked. Skipped as unused: `ulric_kick`, `roll_up`, `roll_down` and the main grid `ulric.png`.

## itch upload 19787736 (2026-10-15) = main at 1ff8e9b
- Live on the page, embedded and checked in the running build (boots, Nicholas's walk sheet loads). 333 MB zip, 37 parts, same chunked Chrome upload as before.
- Includes the first-execution softlock fix and Nicholas's 8-pose walk. Rurik's repaint in `assets/incoming/rurik/` is in the repo but not loaded, so it isn't live.
- Online play: the softlock fix changed the sim, so both players need this build (refresh the page).

## PC, 2026-10-15: Nick's story change, Rurik earns Oathkeeper (for the cloud)
- Nick: "so he starts the game with his same sword he has had, and no fire power until receiving the sword and power. passed down by his family bloodline for eons". Rurik starts with his old sword and none of the Oathkeeper/King's Wrath fire powers. Partway through the story he receives Oathkeeper and its power, an heirloom of his bloodline handed down for ages. That's when the fire powers unlock and his look changes.
- Art: keep the current live `ulric_*` strips (old sword) for before he has it. The repainted set in `assets/incoming/rurik/` becomes his look after he receives it (a second strip set, swapped in at that moment, not a replacement). Where and how he receives it (scene, who hands it over) is still to be decided with Nick.
- Nick: "receiving sword must feel important". Make it a set-piece moment, not a pickup: the fight stops, a cutaway or slow beat, the blade waking with fire, a line or two about the bloodline, his look switching to the Oathkeeper strips on screen, then the first use of the new power. Scene and giver still to be decided with Nick.

## Cloud, 2026-10-15: Rurik's birthright, Oathkeeper given at the end of level 1 (on itch 19788756)
- Nick: Rurik starts with "his same sword", no fire, until he's given Oathkeeper "at the end of the first level, by someone of significance": his father's sword (the father was killed in the attack), passed down his bloodline "for eons", and "receiving sword must feel important".
- **The scene** (`src/data/stageVillage.js`, beat `elder`, now a held scene at the north gate): Elder Brann tells him his father **Hakon** held the gate alone until the last child was out, and dying said "give it to my son"; Brann gives him Oathkeeper, forged in the valley's first fire by the first of his line, only steel in any other hand. On Rurik's line "It is warm..." the line's cue (`['RURIK', '...', { flag: 'oathkeeper' }]`, new in `Story.js`: a line's third item, done when it comes up, and at the beat's end if skipped) sets campaign flag `oathkeeper`. Then Vexa spots the Ashen stragglers; the gate now has two waves (`fightAfter: 'elder'`, new in `Stage.js`) so his first fire is used at once; then the vow.
- **The moment** (`ArenaScene.setupBirthright` / `oathkeeperGiven`): the music falls away, the sentence's spotlight on Brann and Rurik, slow zoom in; on the cue a white-gold flash, two fire pillars round him, embers drawn up, shake and rumble, steel ring, "OATHKEEPER" big, then "THE BLADE OF HIS BLOOD · HIS FIRE IS AWAKE", then (if he's played) the Firebolt button. His sheet swaps on the spot; a glow stays on him to the end of the scene. Works with Rurik as the companion too.
- **Before / after** (`CHARACTERS.warrior.birthright`, `Progress.statsFor`, `Progress.hasFlag`): before the flag he wears `before` (sprite `ulric` = the old strips, `spell: null`, no `blade`); THE KING'S WRATH branch has `needs: 'oathkeeper'` (blocker `'sealed'`, picks dormant; skill screen banner "Sealed: the blade of his blood", blade page says it waits at the north gate). After: sprite `ulricOath` (the repaint, moved to `assets/sprites/strips/oathkeeper/`; `CHARACTER_STRIPS.ulricOath` in `spriteStrips.js`, wrath and launcher strips still the old ones), Firebolt back. Old saves past level 1 count as having it (`FLAG_BY_LEVEL`). Online play has no progress, so Rurik has it from the start there.
- Lore rewritten for the bloodline (`src/data/oathkeeper.js`, title "The Blade of His Blood").
- Tests pass (2 new: before/after stats and sealing; the scene sets the flag once, watched or skipped, and the stragglers come only after). **Not seen in a running game**: the ceremony, the sheet swap and the boot cutting 21 more strips are unchecked on screen.

## itch upload 19788756 (2026-10-15) = main at 413bd51
- Live on the page and embedded. 338 MB zip, 36 parts, same chunked Chrome upload as before; SHA-256 checked in the page before handing it to itch.
- Includes Rurik's birthright (Oathkeeper given at the end of level 1, the repainted strips swapped in), the first-execution softlock fix and Nicholas's walk. Checked in the running build: boots, build stamp matches, all 21 `strip-ulricOath-*` textures load. The ceremony itself is still not watched in play.
- Online play: both players need this build (refresh the page).

## Cloud, 2026-10-16: Vexa's idle steadied (not on itch)
- Nick: "Vexa's idle animation is horrible". Cause: it cycled through all six poses of `rogue_idle.png` at 6 fps (0,1,2,1,0,...). ChatGPT paints every pose afresh and a few px off the last (up to 2.5 game px), so she shivered in place and her hair, cloak and armour crawled like static.
- Fix (`src/data/heroStrips.js`, data only): the idle strip gets a `nudge` per pose that lines its body up on pose 0's, and her idle now holds pose 0 with the same procedural breathing Rurik uses (`breathe: true`), playing the dagger flourish (pose 3) for half a second every ~4 s. Poses 1, 2, 4 and 5 are no longer used.
- Before/after GIF: project files `vexa-idle/vexa-idle-before-after.gif`. Tests pass; checked by cutting the strip with the game's own importer, not yet watched in a running game.
- Art, optional: a real breathing idle needs poses that differ only in what moves. If Nick wants one, ask ChatGPT for poses edited from one image (same pixels, only chest/hair/cloak tips changed) rather than a fresh 6-pose row.

## Cloud, 2026-10-16: R only works on the death screen (not on itch)
- Nick: "r to restart keeps making me and other players replay the same level... only can restart when dead". R (and the pad's Y) now acts only when everyone is down: rise at the last checkpoint. Paused, won or mid-fight it does nothing; Esc goes back to character select (`ArenaScene.systemKeys`).
- The pause menu and the won tally no longer offer R (`HUDScene`: "R — RESTART THE STAGE" and "R — RIDE AGAIN" removed); `docs/itch-controls.md` updated. Online it still rides in the tick records, so one player's R rises both only on the shared death screen. The online "partner not responding, press R to carry on alone" prompt is unchanged (it doesn't replay the level).
- Tests pass. Not seen in a running game.
## Cloud, 2026-10-16: fix, Rurik started level 1 already holding Oathkeeper (itch 19788756)
- Nick: "rurik starts with the damn sword". Cause: `Progress.hasFlag('oathkeeper')` counted any save that had ever finished level 1 (`FLAG_BY_LEVEL`, meant for old saves) as having the sword, and NEW CAMPAIGN keeps the campaign data, so anyone who had played level 1 before (Nick) started it with Oathkeeper. A flag set by the scene once also stuck for every replay.
- Fix: `Progress.play(stageId)` (called by the arena before stats, and by the select screen): playing level 1 clears `oathkeeper`, and the finished-level stand-in doesn't count while level 1 is being played. So level 1 always starts with the old sword until Brann's scene; level 2 on, an old save still has it. Select screen shows the stats he'll start with ("BLADE: HIS OLD SWORD", no spell). Test added (fails without the fix). Not yet checked in a running game.

## Cloud, 2026-10-16: fix, the Mage's floor circle stayed behind (not on itch)
- Nick: "When Mage goes away his little circle magic thing under him stays behind". Cause: the companion Oath Keepers (`NpcView.updateCompanions`) are hidden by switching off only their sprite and shadow, and their view stops updating, so the Mage's hover graphics (`effects/MageHover.js`: rune circle, boot glow, motes, lantern sparks) kept their last frame on the road where he went out of sight. While walking off into the dark the circle also stayed at full strength, because his fade was set after his view drew.
- Fix: `MageHover.hide()` clears all of it at once; `MageHover.update` does that whenever his sprite is hidden; `StripHeroView.hide()` / `MageView.hide()` hide the whole figure; `NpcView` hides companions through `hideView()` and passes the fade in before the update (`view.fade`, multiplied into the strip view's alpha). Death, removal and online drop-out already went through `destroy()` or the fade-out and were fine. View-only: no sim change, online needs no matching build.

## Cloud, 2026-10-16: lines said in passing go by themselves (not on itch)
- Nick: "when someone isnt having a conversation with you they are just telling you something in passing then make the chat box dissapear automatically but otherwise i like to get time to read". `Story.passing(beat)` in `src/stage/Story.js` splits them.
- Conversations still wait for a press (`LINE.wait`): held scenes (the openings, the elder, the sentence), a villager you walk up to or ask (Hale, Nicholas on the wood road), and any beat with two speakers or more where one is a hero (Vincent's postern talk, Rurik and Vexa over the Marshal). Narration (VOICE) doesn't count as a speaker.
- Everything else is in passing and goes by itself: cries for help, boss taunts and phase shouts, remarks, a freed villager's thanks, the calm "the captain is ahead" lines. Time up by length (`LINE.pass`: 1.5 s + 4 frames a letter, 10 s at most; a 60-letter line ~5.5 s, about 1.5x the old timing). A press still moves one on sooner. A beat can set `passing: true / false` to override.
- The execution softlock fix (b7733ff, `Story.cutShort`) is untouched; its test now forces the boss taunt to wait so it still guards it (a passing taunt can't block it anyway: it times out).
- Tests pass (the old "mid-fight lines wait too" test now checks the split). Not tried in the browser.

## Cloud, 2026-10-16: fix, executed bosses kept their heads (not on itch yet)
- Nick (itch upload 19788756): "executions dont seem to lose their heads". Cause: most bosses now kneel in painted kneeling art (`<enemy>_kneel.png`, drawn at about 0.68 of standing height), but `SpriteCut.split` still cut the neck at standing neck height (0.83), which passes over a kneeling man's head, so nothing came off.
- Fix (`src/effects/SpriteCut.js`): on a painted kneel, the cut finds the top of his head in the frame itself (`headTop`, the first row with solid pixels, measured once per frame) and cuts `HEAD` (0.19 of his height) below it; a waist cut on a painted kneel goes halfway between his head and his knees. The sunk-and-cropped standing kneel (no kneel art) is unchanged. View only, no sim change.
- Checked in the headless browser on the Ash Captain: the helmeted head pops off and the body falls back (project files `sentence/head-off-fixed.jpg`). Logic tests pass (they don't load the view).

## Cloud, 2026-10-16: ragdoll deaths and knockdowns (not on itch)
- Nick: "is there a way to give more physics to the sprites so they don't flop over stiff... this guy's ball and chain is standing like it's on a pole... RAGDOLL", "weapons, body parts, limbs, all of it", "for everything, not just one action".
- **Every painted enemy** (all kinds, scared one-armed sets and bosses included) now goes down as a ragdoll: `src/view/Ragdoll.js`. His painted lying pose (react pose 5) is cut into head / torso / thighs / shins, hinged at neck, hips and knees, and simulated (Verlet, joint limits that bend only the way a body bends, floor contact, friction). Thrown by the blow, it lands, slides and settles into exactly the painted lying pose, so the painted get-up takes over without a jump. Corpses fade as before.
- **Gear** (`src/data/ragdollGear.js`, per enemy, frame px of the lying pose): flail balls, the butcher's hook and the stalker's chained blade hang and swing on simulated chains from the hand (the Iron Penitent's ball is the one Nick saw on a pole); swords, axes, maces, cleavers and shields are lifted off the body, held during a knockdown and let go on death, tumbling and landing on their own. If a react strip is redrawn these numbers must be re-measured (a gear whose grip/ball centre isn't on a painted pixel is simply left painted).
- **Cut-up kills** (`Gore.cutSprite`: decap, head pop, halved, legs taken): what's left with joints is a ragdoll too (headless body crumples, legs fold, the top half flops as it flies), via `SpriteEnemyView.ragdollCut` and a `rag` mode in `effects/SpriteCut.js`; the piece keeps bleeding (and holding gut ropes) from the ragdoll's cut end. The Sentence's beheading (`Gore.sentenceCut`), finisher splits (`applyCut`) and the impale rig are untouched.
- View-only and cosmetic: the game still decides where the man is; the doll is pulled along after `x`/`h` every frame. Nothing is synced online and no logic test changed (`npm test` passes). `view/frameMeasure.js` now holds the pixel measuring `ImpaledRig` used.
- Checked in a running game (headless, filmed frame by frame) for knockdown, knockdown + get-up, death on the spot and the cut kills. Nick should play it: the feel (how far bodies flip, how fast they settle) is tunable in `Ragdoll.start` (impulses) and `LIMITS`. A joint held at its limit loses 40% of its speed (else a propped body winds up its fall and jumps), and a cut-off piece left propped upright is tipped over.
- Nick, after playing: "when hitting enemies as they are falling they float slowly at times, can we make them fall faster?" Two causes, both fixed: (1) the doll added a juggle pop to his fall instead of taking the game's new speed, and didn't follow his height in the air; it now does both. (2) Sim change: a flung enemy (knockdown, on the way down) falls with `JUGGLE.fallGravity` (1.8x) gravity (`Fighter.js`, tunable in `combat/Juggle.js`); the rise after a hit is unchanged, so juggles still pop as high. Same sim on both online machines. Filmed a 3-hit juggle: he lands about 6 frames sooner and the doll lands with him.

## Cloud, 2026-10-17: halved men read as cut in two again; cut pieces tumble; loose hands fall (not on itch)
- Nick: "people dont get split in half anymore ?"; then "when npcs are cut into pieces the pieces move and roll around very stiff... add more physics", and "when you slice someone in half midway with rurik his finisher can the severed hands just fall... better than them floating".
- Cause of the first: the kill still picked the halving (the callout showed), but since the ragdoll work both halves were ragdolls that started together, the legs dropped the same way the top was thrown, and the fall-faster change (`JUGGLE.fallGravity`) pulled the thrown top half down 1.8x as hard. The top landed hips to hips with the legs: one whole body on the floor.
- Fix (`view/Ragdoll.js`, `view/SpriteEnemyView.js ragdollCut`): a cut-off ragdoll piece falls with plain gravity (the knocked-down man keeps the heavier fall); the legs stand 14 frames (2 for legs taken) as the top goes (`hold`), then fold back the way the blade came (`lean`), away from the top half. Filmed: before, he lies whole; after, the legs stand, the top flies and lands well clear.
- Stiff pieces (`effects/SpriteCut.js update`, the flying image pieces: heads, diagonal halves, finisher halves, gibs): a little air drag, more and livelier bounces (from 90 px/s, the skid turning slide into spin with a random kick), on the floor they slide and roll by friction and rock down onto their flattest side instead of easing flat; toppling legs go over faster the further they lean and bounce back once off the floor.
- Loose hands (`SpriteCut.bake / loose`): after a waist or diagonal cut, any part of a half not joined to the rest of it (a hand and forearm hanging at the hip, the sword in it) is lifted out into its own piece that drops and tumbles. Not on necks or legs, not on a kneeling man; dropped again when the half becomes a ragdoll (`dropLoose`), since the ragdoll is drawn from the lying pose that has his hands.
- View only, nothing synced online; `npm test` passes. Seen headless (halved grunt and the chain's finishing waist cut on the Burning Gate), not played by hand; the throw, the 14-frame stand and the rocking (`spin += err * 16`, `*= 0.86`) are the numbers to tune.

## Cloud, 2026-10-16: falling wood replaced by arrows and catapults (not on itch)
- Nick: "the random wood falling in the game sucks, we need to change it to enemy arrows and catapults which you finally reach at some point in the level and take them out". Every falling wooden beam is gone (the rock-falls in the mine, the ascent and the gates' stair stay).
- **Burning Village**: from THE BURNING ROOFS on, arrow volleys fall on you (`bombard` with the new `look: 'arrows'` and `upto: 'mill'`). Two archer posts (new prop `archers`, tag `millArchers`) stand either side of the mill in THE MILL YARD; each one wrecked halves the volley, both gone and it stops (Rurik: "That is their archers done."). THE LONGHALL: when Varek rages his archers loose on the hall from a post at the far end (`hallArchers`), until it's wrecked. Hints and lines updated.
- **Iron Gates, THE LOWER TOWN**: the two falling beams are now a catapult up the street (`townCatapult`) throwing burning stones until you wreck it.
- New in `Stage.js`: `bombard.upto: '<sectionId>'` (keeps shooting through later sections), `look: 'arrows'` (lighter: a hit staggers, `hitstun`, instead of knocking flat; only keeps 45 px clear of a drop). New hazard hurt kind `'arrow'` (pierce, callout "PIERCED!"). View (`StageView.js`): arrows drop in a ragged sheaf onto the red ring and stay stuck in the ground a moment; the archer post is drawn in code for now (`prop-archers` / `-broken`).
- **Art, optional (ChatGPT on the PC)**: `assets/env/village/prop_archers.png`, an Ashen archer post (timber hoarding on legs, plank mantlet, three hooded bowmen with bows drawn, a red pennant), magenta background, facing left (they shoot at the heroes coming from the left), two states side by side (standing | wrecked). Then add `props: { archers: { file: 'prop_archers.png', pair: true } }` to the village's entry in `src/data/levelArt.js` (and to the gates' if it should be used there too). The painted catapult already shows in the gates (its texture is shared).
- Tests: 3 new/rewritten (village arrows and posts, the longhall's rage volleys, the gates' catapult); all pass. Headless screenshots in project files `arrows-catapults/`.

## Cloud, 2026-10-16: no enemy ever pops into view, in any level (not on itch)
- Nick: "enemies MUST appear far off screen then jump, or walk their way onto screen" (they appeared out of nowhere on the burning roofs). Cause: a section's `spawns` spots (and `inPlace` men) were used as given, even when the spot was on screen: the roofs' two men appeared on the second roof right in front of you when you reached `fightAt`. An audit found 32 pop-ins: the roofs, the square, the hanging tree, the broken stair, the battery, the gatehouse, the Gallows Ascent's walk and gallery, and two bosses without an entrance (Hruk the Hangman, the Gate Twins), who appeared about 420 px from the hero.
- Fix (`src/stage/Stage.js`, `src/entities/Enemy.js`):
  - Any wave man whose spot is in view when the wave comes now starts off-screen on that side, in the spot's lane, and walks or jumps on (`spawnWave`).
  - A section whose first wave is all `inPlace` (the roofs, square, tree, stair, gatehouse) has those men set down when the way to it opens (`placeWaiting`, from `clearSection`), while nobody can see the spots. They stand and watch (`lurking`: not counted by `livingFoes`, so rests and calm lines still work) until the fight starts (`fightAt` / `fightAfter` / section entry), or a hero gets within 180 px, or they're struck. Starting or rising at that section's checkpoint places them at once (the screen is only coming up).
  - Bosses without an entrance walk on from off-screen like a wave man (the twins from the stair side, since the great gate seals the right). Bosses with an entrance are unchanged.
- Test added: the bot walks all seven levels and fails on any enemy created where a screen can see him (32 before, 0 after). One test changed: the gatehouse Vincent test now clears the guardroom's waiting men. Checked the roofs in a headless browser: both men stand on the second roof as you come over the first, then fight; no errors. Shots: project files `no-pop-ins/`. Sim change: both online players need the new build. Hazards were not touched.

## Cloud, 2026-10-16: the Burning Roofs read clearer; the boy is three jumps up (not on itch)
- Nick: the roofs "still lack clear fidelity... respect the player with clear visuals", and walking up the side of the wall to the boy "is really bad looking... jump up several platforms".
- Cause of the wall: the boy's high roof stood on the second roof, but its timber front was drawn down to the street (`down = b.top`), so it hung over the roof you fight on and anyone at the back of the roof was drawn walking up a house front. `TerrainView.supportTop` now finds what a block stands on and its front comes down only that far (village blocks).
- **The climb** (`src/data/stageVillage.js`): the single +85 hop is now three +45 jumps along the back of the second roof: a chimney stack (`look: 'chimney'`, code-drawn stone, `drawChimney`), a dormer, the ridge where Tam waits (x 3628-3680, top 275; Tam moved to x 3656 z 298). Each is 34 deep against the back of the lane (hold up and you're lined up), so it shows as a lit ledge, not a tall pale wall. Optional, as before; the main route and the fight are unchanged.
- **Readability, light and shade only (still no rim lines)**: a smoke veil dims the backdrop behind the roofs (`veils` in the level data, `TerrainView.drawVeils`), since the backdrop's houses are the same shingles and timber as the roofs you stand on; the roofs' house fronts are darker so the walkable top is always the lighter face; a top's end darkens into a drop past it (`shadeEnds`); the dark band behind a back edge is no longer drawn behind steps or charred boards (it showed as black boxes floating there).
- Tests: the boy's test now climbs all three steps with every hero (3 jumps each). `tools/campaign-sweep.js` learned to climb steps toward a ledge it can't jump to and to land on a narrow step; Rurik and Oryn reach Tam from the roofs checkpoint. The sweep's mill-yard STUCK (Brother Cinder kneeling) and Vexa's viper lunges off the second roof both happen on main too.
- Before/after: project files `campaign/burning-village/roofs-cleanup/`. Seen in the running game (headless Chromium), not played by hand.
- Art, optional (ChatGPT on the PC): the big roof tops still use `surf_roof_top.png`, shingles painted head on, which reads a little like a wall. A tile painted as a walkable roof seen from above at a low angle (ridge boards or a planked walkway over shingles, rows getting smaller toward the top edge, warm firelight from below, opaque, seamless left-right, 1774x887) would replace it with no code change.

## Cloud, 2026-10-16: the stables stampede made a real moment (not on itch)
- Nick: the horses "look like ghosts, you barely see the arrows, they dont even come out of the stable". Causes: the gallop strip was cut with `keyLayer('black')`, which turns everything darker than mid-grey see-through (half of each dark horse vanished), and each 362x724 frame was squashed into 170x120; the lanes started at the section's left edge (x 6200), not the gate (x 6370); the warning was faint orange triangles (the fire's colour).
- Horses (`src/view/envArt.js keyFigure`, `src/data/levelArt.js` strip `key: 'figure', trim, grade`): black cut by flood fill from the edges so coats stay solid, empty rows trimmed so they keep their shape, graded with an ink line and firelit edges. Drawn at their own aspect (140 px tall, bigger than a man).
- Out of the door (`Stage.stampedePath / stampedeAt`, `STABLE_DOOR` in `stageVillage.js`): every run comes out of the gate's threshold, slants down the yard and turns along its lane; lane 1 right, lane 2 left, lane 3 right; 2 runs each (was 3), a 40-frame beat after the bar breaks before the first warning, warning 90 frames (was 80). One trample per run at most (unchanged 50-frame cooldown), jumping still clears them.
- Warning (`StageView.drawStampede`): the whole path lights up as a red band with big red-white chevrons pulsing out of the door the way they'll run (the danger colour from `dangerCue.js`), dust boils from the doorway; the rest of the path stays dimly lit while the herd is on it. A thud, shake and burst of dust when they break out (`stampedeBurst`). Horses come out small and shadowed, growing as they reach the yard.
- Gate (`VillageView.updateStables`): once freed, the painted gate is drawn thrown open, two leaves on their hinges, the dark stable and a flickering fire glow inside.
- Tests pass (stables test updated: horses come out of the door, warned first, both ways). Seen in a headless browser (before/after in project files `stable-stampede/`). `tools/campaign-sweep.js village --section 4` gets through the stables; it then sticks in the longhall fight, same as on main without this change.
- Art, optional: a gallop strip painted at an angle (coming toward the camera) would sell the first steps out of the door better than the side-on one; not needed.

## Cloud, 2026-10-16: the villagers at hero size, and easy to spot (not on itch)
- Nick: "Hale the npc doesnt pop out enough, and way too small, you need to really see the npcs to interact with them"; "mira is also too small same as hale, any npc thats this size needs to be bigger".
- **Bigger** (`SPRITE_SHEETS` in `src/data/levelArt.js`): the village sheets were cut so a standing man was about 70 px, against the heroes' ~115. Now villager, mother and Irvolino are cut at 235 (standing ~110), the elder at 228, the boy at 170 (~80, a ten-year-old). That covers Hale, Mira, Tam, Elder Brann, Irvolino and every generic villager (roofs, barn, cellars, the gathered at the gate). Groups are spaced wider to fit (`NpcView.js`); prompts, meters and the speaker marker sit higher (`SpeakerMarker.js` `NPC_HEAD` 150).
- **Easier to see**: those sheets get the same grade as Nicholas (`NPC_GRADE`: more contrast and colour, a dark ink outline, a pale rim of light) so they separate from the painted street. Hale now stands instead of sitting against the wall.
- **Someone with something to say** (`NpcView.hasWord`: a `talk` not yet heard): a warm pulsing glow behind him and a speech bubble bobbing over his head until a hero comes near (Hale, Nicholas when wounded).
- Not changed: the mine prisoners, captives, Vincent and Nicholas were already cut at about hero height (90-118 px).
- Checked: logic tests pass; headless screenshots of Hale (and Mira, Tam). Not played by a person.

## Cloud, 2026-10-16: fireball impact sound (not on itch)
- Nick's clip (`fireball-impact.mp3`, sent in the project chat) is `assets/audio/sfx/fire-impact.mp3`, key `fireImpact` in `SFX`. Trimmed to the burst (0.17 s of silence off the front, cut at 1.9 s with a fade from 1.37 s, 1.8 s long) and peaked at -1.5 dB like `fire-whoosh`.
- `ProjectileView` plays it when a fire bolt (Firebolt, Hearthfire Bolt) bursts: on each body it hits (the Hearthfire runs through several), on a guard or parry, or on the ground or a wall; not when it just burns out in the air. Enemy fire at half volume, like the cast. The cast whoosh and lava loop are unchanged. View only, no sim change.

## Cloud, 2026-10-16: the crackle of fire under anything burning (not on itch)
- Nick: "this sound plays in the background of the first level along with everything else. its burning fire sound so anytime theres something in the game burning play this dont overpower the other sounds".
- **The file**: Nick's `fire-ambience.mp3`, made into a seamless loop (its last 2 s crossfaded into its start) and re-encoded at 128 kbps without the cover art: `assets/audio/sfx/fire-ambience.mp3` (1.4 MB, 86 s), key `fireAmbience` in `SFX` (`src/core/Sfx.js`).
- **`src/core/FireAmbience.js`**: one looped copy per arena (`ArenaScene.fireAmbience`), never stacked. Its level is the larger of a **bed** and **fire near the screen**:
  - Bed: `fireBed: 1` on a level or a section plays it low the whole time. Set on the Burning Village (all of it), the Iron Gates' Lower Town (the burning town) and the Oath Road's Burning Gate.
  - Near: fire grates and burning carts (louder as they flare), a burning beam pinning a door (`wreckage`), a body or part on fire (`Burn.js`), a wall of fire; each lifts it a little, fading over a screen past the camera's edge.
  - Levels: bed 0.16, fire at its most 0.3, of the effects volume (`SETTINGS.audio.sfx`). The file is about as loud as the battle music, so the bed sits about 10 dB under the music. It eases in and out over 0.6 s and fades while leaving a level. The M key (music mute) doesn't touch it, like every other effect.
  - Not counted: wall torches, braziers and lanterns, so the other levels don't crackle all the way through.
- Checked: logic tests pass; headless Chromium loaded every level with one copy of the loop and no errors. Not heard by a person: tune `BED` / `NEAR` at the top of `FireAmbience.js` if it sits too loud or too quiet.

## Cloud, 2026-10-16: better-looking arrows (not on itch)
- Nick: the arrows over the roofs "need to look much higher quality, and not as straight and rigid". `StageView.js`: a detailed arrow texture drawn in code (`arrow-fly`: iron bodkin with a glint, shaded ash shaft, grey and Ashen-red fletching, horn nock). Each arrow flies a real arc (`arrowPath`) from the nearest standing archer post, or from high over its side when the post is off screen (`ARROWS.seen`), turns nose-down as it falls, flutters, leaves a faint streak; volleys are loosed ragged, not all at once. Landed arrows stick in at the angle they came down (head buried, `setCrop`), quiver on impact, kick up dirt and fade after ~3 s (`plantArrows`).
- View only (the sim and the tests are unchanged). Screens: project files `arrows-catapults/arrows-v2-*.png`.

## Cloud + PC, 2026-10-16: ChatGPT art for the archer posts, the arrow and Rurik's Oathkeeper moves (not on itch)
- Nick: "get art for archer towers, and arrows, as well as any art rurik or his abilities like his fire bolt needs now", then "you do it". Prompts: project files `archer-rurik-art/archer-rurik-art-prompts.md`. Made in ChatGPT on Nick's PC by Claude through his Chrome (chats "BA · Level 1 · Burning Village" and "BA · Hero · Rurik King"), pushed to the work branch, wired in the cloud.
- **Archer post**: `assets/env/village/prop_archers.png` (standing | wrecked, magenta), `props.archers` in the village's `levelArt.js`. Replaces the code drawing.
- **Arrow**: `assets/fx/arrow.png` (cut out, 640 wide), loaded as `arrow-src`; the `arrow-fly` texture in `StageView.js` draws it in place of the code arrow when it's there. The arrows' flight code is untouched.
- **Rurik with Oathkeeper** (`CHARACTER_STRIPS.ulricOath` / `ANIM_OVERRIDES.ulricOath` in `spriteStrips.js`, files in `assets/sprites/strips/oathkeeper/`): the moves that still came off his old sheet now have Oathkeeper poses: `ulric_cast` (Firebolt throw), `ulric_air` (jump + air slash), `ulric_block`, `ulric_hurt` (hit, knockdown, getup); plus `ulric_leapsmash` (the `plunge` state, `SpriteFighterView`) and `ulric_shoulder` (Shoulder Smash; the view's added lean is cut to 40% over it), and the Rising Cleave repainted (`ulric_launcher`, now in `REPAINTED`). Before Brann gives him the sword (level 1) all of these stay on the old sheet / borrowed poses.
- **Fire**: `assets/fx/hearthfire-strip.png` (FX `hearthfire`, the Hearthfire Bolt's own white-gold strip instead of the tinted Firebolt; `ProjectileView`) and `assets/fx/kingsfire-pillar-strip.png` (FX `kingsfire`; `WrathFX.pillar` plays it with an additive glow copy instead of the colour layers; embers, stones, smoke kept).
- Spares in `assets/incoming/`: `rurik/ulric_leapsmash_alt.png`, `hearthfire_strip_try1.png`. Not made: the People's King portrait (optional).
- The pillar strip's smoke came back tinted pink by the magenta; the pink was pulled out of the file itself.
- Checked: logic tests pass; in headless Chromium every new strip cuts at boot and stands the same size as his other strips (contact sheet), the fire strips load, and the Mill Yard shows the painted posts (one wrecked) under painted arrows. The moves themselves (throw, jump, block, hits, Leap Smash, Shoulder Smash, the pillar, the Hearthfire Bolt) were not watched in play.

## Cloud, 2026-10-17: level 1 cleanup: the back of the street, sharper pickups (not on itch)
- Nick: "focus on the first level, there are invisible walls around lots of spots and art, theres items that have very low res art... the chicken, magic potions".
- **Invisible wall**: walked the whole Burning Village with the terrain and the lane drawn over it. The terrain blocks match their art; the wall was the back of the lane: you stopped at z 282 with about 40 px of painted street still between you and the house fronts. A stage can now set `laneTop` (`Stage` sets `world.bounds.minZ`); the village's is 248, at the foot of the houses. Everything built against the back of the lane moved with it (`LANE_TOP`, `FULL`, `BACK(d)` in `stageVillage.js`: the roofs and cellars, the steps up to Tam and Tam himself, the mill's raised floor); blood decals clamp to the stage's lane. Other levels unchanged.
- **Pickups**: the meat, wine, mana and relic were cut from `props.png` at the size they're drawn and blown up blocky. Now cut at 4x and smoothed (`PICKUP_HD`, drawn at 1/4: same size on screen). A repainted sheet `assets/env/pickups-hd.png` (with the trophy) replaces them when it exists.
- **Art still needed** (prompts: `docs/level1-art-prompts.md`, copy in project files `level-one/`): the pickups sheet (A), a torch post `assets/env/village/torch.png` (B, the 5 torches are code), the mill's raised floor `assets/env/village/mill_floor.png` (C, it reads as a house in the yard). All three are wired and picked up when the file lands.
- `tools/campaign-sweep.js`: the bot no longer aims for a step behind the locked camera (it got stuck in the square going for the road's cart). The sweep's boss-kneel stops (mill, hall) were there before this change.
- Checked: logic tests pass; headless screenshots (project files `level-one/`). Not played by a person.

## Cloud + PC, 2026-10-17: health and mana jars, a new trophy, secret treasures (not on itch)
- Nick: "what is that golden box thing that looks horrible, chat gpt it, i want a green magic jar to be for health, a blue one for magic... then some secret items too... remove the chicken and the wine".
- **Gone**: the roast meat and the wine, in every level. Every `drop: 'meat' | 'wine'` is now `drop: 'health'` (the green jar, heals 45%, like the meat did). `PICKUPS` in `data/stage.js`.
- **New art**: `assets/env/pickups-hd.png`, made in ChatGPT on Nick's PC by Claude (chat "Create Item Sheet Image"): green health jar, blue mana jar, the boss trophy (the gold box was a code drawing), and three secret treasures. Cut by `PICKUP_PAINTED` in `view/propSheet.js` (3 x 2 on black, 4x, drawn at 1/4). A copy is in `assets/incoming/` on Nick's PC.
- **Secret treasures**: `relic` (the Oath Chalice), `ring` (Hakon's signet), `rune` (a runestone of the first fire), each a secret worth a skill point like the relic. Level 1 had no secrets; now two: an urn behind the road's burnt timbers (`rune`, reachable now the lane goes back further) and an urn on the chimney, the first step up to Tam (`ring`).
- Checked: logic tests pass; headless screenshot of every pickup in the street (project files `level-one/new-pickups-in-game.png`).
## Cloud, 2026-10-17: boss entrances 35% faster (not on itch)
- Nick: "when a boss comes out the freeze and walk takes a little too long lets speed that whole thing up by 35 percent".
- `ENTRANCE_PACE = 1.35` at the top of `src/stage/Stage.js`, applied in `spawnBoss`: every boss (and twin) walks in 1.35x faster, his stomps come 1.35x more often (the walk cycle keeps time with them, so feet still land on the shakes), and the frozen "awe" after he arrives is cut by the same factor. The field's freeze is worked out from the faster walk, so it ends with him. The level data (`boss.entrance` in each `stage*.js`) is unchanged; set the constant back to 1 to undo.
- The whole sequence now takes 1/1.35 of the time (about 26% less), e.g. a standard entrance goes from about 8.1 s to 6.0 s. If Nick meant 35% less time, use 1.54.
- Checked: logic tests pass. Not watched in play.

## Cloud, 2026-10-17: no two enemies alike (not on itch)
- Nick: "to give more variety can you change colors on bad npcs? especially the grunts? change walking speeds and heights too so theres more varience to gameplay".
- **`variety`** on an enemy kind (`src/data/enemies.js`, guide at the top), rolled once per man as he spawns by `vary()` in `src/entities/Enemy.js`, from the world's dice (`world.roll`), so both machines of an online game see the same men. Each man gets his own copy of the stats; the kind's numbers are untouched. Bosses (`makeBoss`) are rebuilt from the kind as before and wear no dye.
  - Grunts and thralls: walk speed x0.78..1.25, height x0.86..1.16 (`stats.size`, looks only, like a boss's size), health follows height (grunt x1.5 of the height change, thrall x1), and one of eight dyes (two of them "as painted").
  - Butcher, stalker, penitent, berserker, ghoul, gladiator: milder, speed x0.88..1.14, height x0.94..1.06, no dye. Hounds: speed only (their code-drawn view has no size yet).
- **Dyes** (`src/view/dye.js`): a WebGL shader shifts only the olive-green cloth band the Legion's rags are painted in (crimson, frost, violet, ash, rust, moss); armour, steel, leather and blood keep their colour. No new textures. Applied to the sprite, its ragdoll and the pieces it's cut into. On the canvas renderer every man is as painted. No new art needed for the grunts; the other kinds' cloth is painted in other colours, so they'd each need their own band in `dye.js` before they can be dyed.
- Also fixed: a crowd shoved against the room's edge could push a man a few px out through it (`World.separate` now keeps bounded fighters inside).
- Checked: logic tests pass, plus a new `variety:` test (ranges, same seed same men, the kind untouched). In headless Chromium eight painted grunts and thralls stood dyed (crimson, moss, rust...) and kept the dye as ragdolls; no errors. Not watched in real play by a person. Screens: project files `enemy-variety/`.

## Cloud, 2026-10-17: the Ore Crusher a regular enemy, its wheels turning, no shrinking (not on itch)
- Nick: "the ore crush wheels need to spin and instead of a boss treatment it just needs to be a regular bad guy same health, just have him come in 4 or 5 times this map sometime 2 at a time", then "crushers size also when attacking shrinks please fix".
- **Regular enemy**: `crusher` in `src/data/enemies.js` now has a grunt's health (70, was 220); still iron (`machine`: never staggered). Hollow Mountain (`src/data/stageMine.js`) sends it five times: the Mine Mouth's second wave (one), the Workings' first (one) and second (two), the river bank before the Chain Warden (one), and the Crusher Hall's new second wave (two). The Crusher Hall has no boss now: no entrance, phases or sentence; its two furnace vents run from the start and the overdrive rockfall is gone. The overseer's line plays as you reach the hall's fight (`at: 6150`); his furnace/overdrive lines are gone. The Crusher Core trophy can still come from other bosses' drops (`pickTrophy`).
- **Shrinking**: each painted strip is scaled to its own tallest pose, so the slam (hammer up high) drew the machine about a quarter smaller. Each Crusher strip now has its own `height` in `SPRITE_SHEETS` (`src/data/levelArt.js`: walk 380, atk1 395, heavy 495, doom 355), matched by eye on the rear wheel and hull, and the atk1/heavy frames sit down onto their ground line (`FOOT` in `CrusherView.js`) instead of hovering over the sparks/dust.
- **Wheels**: the six painted walk poses all have the wheels at the same angle, so `CrusherView.js` cuts the rear wheel's spokes and the drum's face out of the first walk pose as discs (`wheelTexture`) and turns them over the painting: the rear wheel rolls with the ground covered, the drum grinds all the time (faster on the move). The drum's arm is cut out of the disc and masked off so it stays still. Only over the walk strip (the grind strip's drum is painted turning). Hub positions are in source pixels of `crusher_walk.png` (`WHEEL`, `DRUM`): if that file is repainted, re-measure them.
- Checked: logic tests pass (new: the Crusher is a regular enemy, five times, twice in pairs; still iron). In headless Chromium the painted Crusher walked, slammed and ground with the wheel turning and the slam the walk's size. Not played by a person.

## itch upload 19800511 (2026-10-16) = main at f540b01
- Live on the page and embedded. 338 MB zip, 36 parts, same chunked Chrome upload; SHA-256 checked in the page before handing it to itch.
- Includes the ragdolls, arrow volleys and catapults, execution heads on kneeling bosses, the stables stampede, villagers at hero size, enemy walk-ons and the Burning Roofs cleanup. Tests pass. Nick to check the first execution and Tam on the roofs.
- Online play: both players need this build (refresh the page).

## itch upload 19803627 (2026-10-16) = main at cda2b32
- Live on the page and embedded. 338 MB zip, 36 parts, same chunked Chrome upload; SHA-256 checked in the page before handing it to itch.
- Adds the faster ragdoll falls (heavier fall gravity in a knockdown, juggle hits take the game's speed) on top of 19800511.
- (These two notes were committed on the PC but never pushed; added here with 19814146.)

## itch upload 19814146 (2026-10-16) = main at 8e88bbc
- Live on the page and embedded. 342 MB zip, 38 parts, same chunked Chrome upload; SHA-256 checked in the page before handing it to itch.
- Adds the halved-men fix (legs stand then fold, top half falls clear, pieces bounce and roll, loose hands drop) and the village carts and stable-gate bar. Tests pass; the autoplay bot reached the boss on the staged copy with no errors, and the hosted copy boots into a fight cleanly.
- Still unpainted, so they 404 on itch as expected: `assets/env/village/torch.png` and `mill_floor.png` (the game skips them).
- Online play: both players need this build (refresh the page).

## Cloud, 2026-10-17: level 5 art list; Vincent's and Nicholas's lines rewritten (not on itch)
- Nick: "get the art going for the 5th level", and the dialogue: Vincent's "live and let live" and Nicholas's "the mountain man" were cheesy; "short amazing tight dialogue like a game of thrones novel". Keep the action.
- **Level 5 = THE IRON GATES.** Every backdrop and set piece is painted; what's still code: the gatehouse stair and landing, the rotten floor, the ram on the road, the town's cart, and the lamp posts (the wood's green lanterns). Prompts: `docs/gates-art-prompts.md` (copy in project files `gates-art/`), five pictures. All wired: `surfaces` and `props.ram` in the gates' `levelArt.js` entry, `look: 'ram'` / `'cart'` on the two blocks (`TerrainView.drawPaintedBlock` now runs outside the village), the brazier in `drawLanterns` (`gates-brazier-src`). The town's cart already shows the village's painted burnt cart.
- **Dialogue** (`stageGates.js`: every Vincent line; `stageAscent.js` and `stageWood.js`: every Nicholas line). Same beats, ids, triggers and speakers; only the words. "Live and let live" and "a mountain man sent you" are gone.
- Checked: logic tests pass; headless shots of the gates (the cart in the town). Not played by a person.

## Cloud + PC, 2026-10-17: level 5 art painted (not on itch)
- The five pictures from `docs/gates-art-prompts.md`, made in ChatGPT on Nick's PC by Claude (chat "Create Fortress Landing Tile", the gates' wall, ground and the village cart attached as references): `assets/env/gates/surf_rock_top.png`, `surf_rock_front.png`, `surf_plank.png`, `prop_ram.png`, `brazier.png`. No code change: the slots were wired in the previous commit.
- The brazier's smoke was tinted pink by the magenta; the cloud un-mixed it into grey smoke with real transparency (RGBA). **On the PC**: the five files sit untracked in `assets/env/gates/` (the brazier there is the pink one). Delete them before `git pull`, or the pull refuses.
- Checked in headless Chromium: the gatehouse stair and landing are painted stone, the ram stands on the Killing Ground road, braziers burn along the level. Shots: project files `gates-art/`. Not played by a person.

## Cloud, 2026-10-17: dialogue rewrite (not on itch)
- Nick asked for short, hard dialogue "like a Game of Thrones novel", keeping the action and the NPCs he put in. 170 lines rewritten across all five levels and the King's cutaways (`src/data/stage*.js`, `src/scenes/CutawayScene.js`); beat ids, triggers, cues and who speaks where are unchanged.
- Vincent loses "live and let live" ("I build gates, not graves"; at the postern: "Every door I built for him opens for you now"). Nicholas loses "a mountain man sent you" (last words: "he'll ask who you are. Tell him: the ones he couldn't burn").
- This replaces the Vincent and Nicholas wording from the level 5 art commit (7233cea) with the lines Nick approved here.
- The pledge test follows the new opening line. Full before/after list: project files `dialogue-rewrite/dialogue-rewrite.md`.

## Cloud, 2026-10-17: level 6 THE BLACK KEEP, the finale (not on itch)
- Nick asked for a full design of the final level (project files `final-level/black-keep-final-level.md`, with the story), then "go with it we will tweak it later GO".
- **The level**: `src/data/stageKeep.js` (`blackKeep`, chapter VI, `next: null`, ends on THE OATH IS KEPT). The gates now lead to it. 11 sections, about 17,400 px: the gale on the causeway, the Muster Hall's balcony crossbows, the burning cells (three cages: the village's people, the smith's apprentices, Ilse), the Executioner on the scaffold (defend the kneeling line), the Crucible Line (buckets carry you back toward the furnace), the Ash Mill (break three pins to stop the stone; the Forgemaster), the quiet Kings' Root, the Spire hoist (men drop in from the floors going by), the Crown Walk twin knights, the Falling Span, the Ashen Throne. Those saved on earlier levels come back for the end (Vincent, the miners, Joren) and in the colossus fight (the miners' and convoy's slings).
- **King Vaurath** (`ENEMIES.king`): phase 1 duel (he guards most of a blow, ward 0.3; three parries or guard breaks open him for 160 frames; a blow into his guard burns back: `emberCounter`). 75%: the Keep obeys (four ember conduits ward him to 35% while any stands; floor fire). 50%: the Colossus (he is held in the statue's chest, untouchable, until its three spires break; then he drops into the heart). 25%: the last ground (the room closes in, falling rock). Then the usual sentence (VAURATH lines).
- **New Stage features** (`src/stage/Stage.js`, documented at the top): `boss.duel`, `phases[].ward / hold / release / squeeze`, hazard `drift` (wind/turning floor, warnings, shelter, bands), terrain `carry`, wave spawn `drop`, `until: 'clear'`. Story triggers `fight:<id>`, `counter`, `heart`. CombatSystem multiplies damage by `defender.ward`.
- **Art**: all code-drawn for now (`src/view/KeepView.js` backdrop with the seated-statue Keep, the throne walls that fall and the colossus that wakes; canvas props pin/conduit/spire). Painted art from ChatGPT is still to do.
- Checked: logic tests pass (new: wired in, all three heroes walk it with no fall and save everyone, the duel, the colossus hold/heart/squeeze, the gale; plus the no-pop-in and boss tests). A real-fight bot (SweepBot) beat the whole level with all three heroes. Not played by a person.
- On branch `claude/project-thread-7f2vw8`, not merged to main.

## Cloud, 2026-10-17: archer posts and catapults animated (not on itch)
- Nick: "lets animate them heavily the shooting and the destruction", and "the catapult bullets also need art". New `src/view/SiegeAnim.js`: the painted `prop_archers.png` / `prop_catapult.png` are cut at load into moving parts (the three bowmen; the catapult's arm and the stone in its sling; `CUTS` holds the cut lines in the paintings' pixels, so a repaint needs them re-measured). A volley: each bowman draws (leans back), looses (snaps forward), an arrow leaves his bow; idle they breathe. A throw: the arm winds back over the top, whips past its rest, the stone flies, the frame bucks, dust; a new stone is loaded. Hits: flinch/rattle. Wrecked: the painting bursts into tumbling chunks with gravity and a bounce, the bowmen are thrown off, the arm snaps away, the stone rolls, dust clouds, the catapult's wreck smoulders.
- The stones in the air now use the painted stone from the catapult's sling (`drawStone` in `StageView.js`), spinning, burning, with a fire-and-smoke tail and embers, coming from the catapult's side. Without the painted art the old drawn ones stand in.
- View only; tests pass. Pushed before being watched in a running game (Nick said push); a headless film was running at the time.

## Cloud, 2026-10-17: Nick's flesh-hit sound mixed into sword and Rogue hits (not on itch)
- `assets/audio/sfx/stationary-kill.mp3` (Nick's upload) is SFX key `stationaryKill`. It plays on about half of the player's sword hits (`ArenaScene` hit handler) and half of the Rogue's melee cuts (`ROGUE_SOUNDS.hitFlesh`); `fleshBite()` in `core/Sfx.js` picks, never three in a row the same way.

## Cloud, 2026-10-17: the new opening cinematic, music from 17 s (not on itch)
- Nick: "add in the new cinematic for the games opening ... i want the music to kick in at 17 second mark".
- `assets/video/opening-cinematic.mp4` is the 41 s cut from Nick's ChatGPT "opening cinematic" chat (the Rurik version: story card, the march home, the burning village, Rurik draws, the Blood Axe title card). Re-encoded from ChatGPT's 88 MB file to 50 MB (H.264 CRF 21, 1080p, faststart); its own audio track was dropped since the cinematic always plays muted. The original is on the PC at `assets/incoming/opening-cinematic-new.mp4`.
- `THEME_AT` in `src/core/StartupIntro.js` is 17 (was 7): "The Battle" starts 17 s in, or at once on a skip.
- Checked in headless Chromium (with a VP9 stand-in, since its build lacks H.264): the film plays all 41 s, the theme starts at 17.0 s, it crossfades into the title. Tests pass.

## itch upload 19827076 (2026-10-17) = main at 928c05e
- Live on the page and embedded. 385 MB zip, 39 parts, same chunked Chrome upload; SHA-256 checked in the page before handing it to itch.
- Adds the new 41 s opening cinematic (music from 17 s), Nick's flesh-hit and Mage shock/lightning sounds, and the archer/catapult animations. Checked on the hosted copy with ?mute=1: the cinematic loads and hands over to the title; all 599 files load.
- Gotcha: the first try (19826617) broke because two files were fetched before itch finished unpacking, and itch's CDN cached the 404s for 31 days. After an upload, wait for itch to finish unpacking before loading any game file URL.
- Not in it: the Black Keep (level 6) branch, which isn't merged to main.
- Online play: both players need this build (refresh the page).

## Cloud, 2026-10-17: online co-op plays the campaign
- Nick: "have online play the campaign as normal with all the latest updated" (it used to play only the old Oath Road).
- ONLINE CO-OP is on the main menu now (`TitleScene`); the Director's Cut keeps the Oath Road online as OATH ROAD: ONLINE (`openLobby('oath')`).
- The host decides where it starts (`SelectScene.netStart`): his campaign checkpoint, or the Burning Village; the 'start' message carries the level, section and who he has saved, so both machines build the same level. The host's save follows the game (checkpoints, levels, the saved: `ArenaScene.netSave`), so CONTINUE picks up there. Who was saved carries level to level online (`netCampaign`).
- Level end online: each machine plays the king's scene and its tally in its own time, so a new held bit `ready` (`TickInput` ACTIONS, set through `NetSession.extraHeld`) says when this machine's tally is up. ENTER from a ready player counts; both games go on the same tick once both are ready (`ArenaScene.netWonKeys`), with WAITING FOR YOUR PARTNER meanwhile.
- Still not online: skill trees, shrine spending and trophies' stats (each hero plays with his base sheet; Rurik has Oathkeeper from the start). The fingerprint (`net/Version.js`) now covers the campaign levels too.
- Tests: two machines over a laggy wire play two minutes of the Burning Village alike (villagers and story too); the ready bit crosses the wire.
- Online play: both players need this build (refresh the page).

## itch upload 19830412 (2026-10-17) = main at 785ae7d
- Live on https://knickoftime.itch.io/blood-axe-oath-of-vengeance and embedded. 385 MB zip, 39 parts, same chunked Chrome upload; SHA-256 checked in the page; waited for itch to unpack before loading any file; all 599 files load.
- Adds online co-op on the campaign (ONLINE CO-OP on the main menu).
- Online play: both players need this build (refresh the page).

## Cloud + PC, 2026-10-17: the Black Keep painted, its music, the stage-clear tune (for itch)
- Nick: "continue", then sent "12 Showdown" ("the last level song") and "06 Stage Clear" ("when you beat a level sound"), then "ill test the game just load everything in and update itch".
- **Art**: 13 pictures made in ChatGPT on Nick's PC (chat "Create Fortress Landing Tile"), prompts in `docs/keep-art-prompts.md`: `assets/env/keep/` sky, far (the Keep with the seated king), ground, `tile_causeway/hall/cells/forge/root/spire/battlements` (a wall per part of the Keep: `LEVEL_ART.keep.tiles`, `PaintedLevel.tile`), `prop_pin/conduit/spire` (whole + broken, trimmed to their content). Raw downloads are in the PC's `assets/incoming/keep_*.png` (untracked there). Still code: ledge surfaces, the throne room's walls and the colossus, the forge's buckets and mill stone.
- **Music**: `assets/audio/showdown.mp3` (`MUSIC.showdown`, gain 0.46) is the Black Keep's track (`STAGE_KEEP.music`) and King Vaurath keeps it (`boss.music`, read by ArenaScene's bossSpawn). `assets/audio/stage-clear.mp3` (`MUSIC.clear`) plays once on every `stageWon`.
- Checked: tests pass; headless shots of the causeway, muster hall, cells, crucible, spire, crown walk and throne with the painted art. Not played by a person.

## itch upload 19836140 (2026-10-17) = main at 9b7d110
- Live on https://knickoftime.itch.io/blood-axe-oath-of-vengeance and embedded. 382 MB zip (616 files), 41 parts, same chunked Chrome upload; SHA-256 checked in the page; waited for itch to unpack (checked with cache-busted URLs only) before loading any file; all 616 files load.
- Adds the Black Keep (level 6): its painted art (`assets/env/keep/`), `showdown.mp3` and the stage-clear tune.
- Checked with ?mute=1: the game boots into the opening cinematic with no console errors. The Chrome tab closed before I could watch it reach the title.
- Online play: both players need this build (refresh the page).

## PC, 2026-10-22: ChatGPT (Codex) work from Oct 18-20 is the new base
- Nick worked on the game with Codex while Claude was away, in a separate clone: `C:\Users\nickr\Documents\Codex\2026-10-18\ive\outputs\blood-axe-our-copy` (started from 8c55ec4, all uncommitted). Its playable builds are in `Documents\Codex\Blood Axe Builds` (newest `build-2026-10-20-210732`). Nick: "i want you to be sure our work continues on that new build".
- Copied every changed and new file from that clone into blood-axe (393 files, checked identical) and committed on branch `codex-oct20`. Left out its `art/` working folder (464 MB of prompts, previews and review renders; the game and tests don't read it) and `magnific-ground/`.
- What it adds, mostly level 1: HD painted Rurik/Oryn/Vexa (`src/view/heroHd.js`, `src/data/heroHdAssets.js`, `assets/sprites/heroes-hd/`) and Rurik's new X X X combo; the Irvolino mill rescue with a 25 s timer, killable hangman, hanging on failure and Elsbeth as his replacement (`src/stage/MillRescue.js`, `src/view/MillRescueView.js`, `MillHangingArt.js`); painted gore and new cut/physics code (`src/effects/Physics.js`, `CutGeometry.js`, `SplitSeam.js`, `FleshChain.js`); Varek's gear falling off at his execution; a straight gallows, the town church, the mill, openable chests (E / D-pad Up); Oryn's hover idle; a painted pause menu with Cinzel / Source Sans 3 fonts; sanctuary music and bow, roll, door, gate, chest and sheath sounds; an F8 test navigator.
- Codex's own notes are in `CURRENT-WORK.md`, `WORK-PAUSED-2026-10-20.md` (historical) and `AGENTS.md` at the repo root. `npm test` now runs 24 test scripts. Codex reported all passing; not re-run here (no Node on the PC). Run `npm test` in the cloud before pushing to main.
- Not pushed and not on itch yet.

## Cloud, 2026-10-23: dialogue box rules, the father's scene, no fanfare after level 1 (not on itch)
- Box rules (`MINOR` / `ALWAYS_BOXED` in `src/data/speakers.js`): minor villagers (Hale, Mira, Tam, Elsbeth and the like) never get the dialogue box; in a held scene their line floats over their head (`Story.bark`, `NpcView.fieldWords`) and moves on by itself. Irvolino (MILLER) always speaks in the full box with his portrait, in passing too. Heroes, Hakon, Nicholas, Vincent and the villains keep the box.
- The father's scene (`elder` beat, `stageVillage.js`): Rurik "Father, I'm here. The children in the church... they are safe." / Hakon "Good. Take the sword. I can't hold it." / Rurik "Then I'll hold it for both of us." / Hakon "Let me look at you." (two lines shorter than before).
- `STAGE_VILLAGE.clearTune: false`: no stage-clear fanfare when level 1 is won (ArenaScene's `stageWon`); every other level keeps it.
- npm test passes. On branch `claude/project-thread-o8oxi3`, not on main or itch.

## Cloud, 2026-10-23: Burning Roofs art pass (on main)
- Sky stripes over the roofs: the smoke veil (`TerrainView.drawVeils`) was 8 px strips overlapping by half a pixel; now one gradient image. Same fix for every strip-drawn fade on the roof, beam and chimney blocks (`vFade` / `hFade`: one gradient-filled rect).
- The black box over the burning cellars: their back is now the painted house front in deep shadow (`burningCellar`).
- Roofs: a ridge beam along the back and an eave board along the lip (painted `surf_beam`, running past the ends), more broken shingle edges, corner and foot shading on the house fronts.
- New ChatGPT art in `assets/env/village/` (prompts: project files `burning-roofs-art/prompts.md`): `stables_open.png` (swaps in for `stables.png` when the horses break out, replacing the code-drawn gate leaves), `decor_signpost`, `decor_lantern`, `decor_debris`, `decor_debris2` placed by `STAGE_VILLAGE.decor` (`VillageView.drawDecor`). The five files are also already in the PC's blood-axe folder (untracked there).

## Cloud, 2026-10-23: village shrines and the roof-start wall (not on itch)

- Both oath shrines in the Burning Village (market square, longhall) now stand at the back
  of the lane on a solid, unclimbable footprint (`shrineFootprint` in `src/data/stageVillage.js`;
  rest `solid: true` makes `TerrainView.drawRests` stand the art on the ground in front).
  Kneeling still works from in front of them.
- A heap of burnt timbers, too high to climb, fills the gap behind the cart at the start of
  the Burning Roofs: you can no longer walk up beside the first house and be drawn over its roof.
  The way up is the cart.
- Code only; no new art needed.
## Cloud, 2026-10-23: the hangman's warning and the barn barricades (level 1, mill yard)
- Nick asked for a warning that the executioner is about to kill the hostage unless he's stopped, and breakable barricades on the barn with a "Villagers Saved" tally.
- **Warning** (`src/stage/MillRescue.js`, `src/view/MillRescueView.js`, `HUDScene.updateRescueAlert`): the hangman shouts over his head (no dialogue box) as he takes his place, at the lever, when he's knocked off it, at his last words and just before the drop. A clock at the top centre says STOP THE EXECUTIONER! / KEEP HIM OFF THE LEVER! / HE'S PULLING THE LEVER! / CUT IRVOLINO'S BONDS! with the rope's seconds (drains only while he's at the lever). Steel-drawn and iron-ring sounds on `millWarning` (`BattlefieldAudio`). Timings: `MILL` in MillRescue.js (unchanged 25 s rope).
- **Barn**: the burning beam is gone; one `barricade` prop (`PROPS.barricade`, `lift` draws it up on the painted doorway) on the barn doors (Nick, 2026-10-23: one spot, not three); all three villager groups (`mill-villagers`, `barn-west`, `barn-east`, `people: 3`) share its tag `barn`, so smashing it frees all nine (one shared callout: npc `savedAs`). Painted: `assets/env/village/prop_barricade.png` (intact | smashed on magenta, ChatGPT chat "BA - Level 1 - Burning Village", prompt in project files barn-barricade/; `LEVEL_ART.village.props.barricade`; kept PNG in build-release.ps1). The code-drawn planks stay as the fallback. `section.tally` + `Story.tally` drive "VILLAGERS SAVED n / 9" under the objective, with a figure per person.
- **Art still needed**: the barricades are drawn in code (StageView `prop-barricade`). Paint `assets/env/village/prop_barricade.png` in ChatGPT on the PC: whole on the left half, smashed on the right, magenta background, then add `barricade: { file: 'prop_barricade.png', pair: true }` to `LEVEL_ART.village.props` (left out until the file exists, so nothing fails to load). Prompt: project files `barn-barricade/barricade-art-prompt.md`.
- Tests: new `tests/hangman-warning-barn-test.js`; `npm test` all pass. Headless browser shots checked; not played by a person.

## Cloud, 2026-10-23: painted torch flames everywhere (on main)
- Nick's list: replace legacy torch/fire sprites. Survey of all 7 levels found the Burning Village's 5 torch posts were still code-drawn (a black stick and a gradient blob: `assets/env/village/torch.png` never existed), and every small stand-in fire used the same drawn `'flame'` blob. The Iron Gates braziers were painted but their flame never moved.
- New: `assets/fx/torch-flame-strip.png` (8-frame painted flicker loop, ChatGPT) as `FX_STRIPS.torchflame`, played by `src/view/TorchFlame.js` (each torch on its own frame and speed). Used by the village torch posts, the gates braziers (over the painted fire), VillageView's stand-in roof fires and the cutaway's violet torches (until its painting). New `assets/env/village/torch.png` (ChatGPT): timber post with an empty iron cresset of embers; the living flame sits in it (`TORCH_CUP` in TerrainView).
- Originals from ChatGPT are in `assets/incoming/torch-flame-v1.png`, `torch-post-v1.png` on the PC; prompts in the project files `torch-fire/torch-fire-prompts.md`. Test: `tests/torch-flame-test.js`.

## Cloud, 2026-10-23: the market square's well is solid (not on itch)

- The well painting in the Burning Village square (well, burning stall, crates and barrels:
  `assets/env/village/well.png`) now stands on one solid, unclimbable footprint covering its
  whole width (`wellFootprint` in `src/data/stageVillage.js`, x 2096-2404, from the back of
  the lane to z 290). Heroes stop just in front of it, so they are drawn over its foot, and
  Mira's family (z 300) stands clear. Test: "village: nobody walks through the market well".
## Cloud, 2026-10-23: stray purple line on the Burning Roofs removed (on main)
- Nick saw an "unfinished purple line" over the chimney urn on THE BURNING ROOFS. It was the Gallows Ascent's crow-cage cue (`TerrainView.drawRoostCue`: a grey box on a line, lit violet), which drew beside ANY raised secret, so it hung in mid-air by the village's chimney urn. Now drawn only on the Gallows stage. Code only; no art needed. Shot: project files `purple-line/before-after.png`.


## Cloud, 2026-10-23: a bigger stampede, men thrown into it (not on itch)

- Nick asked for the horses to come out more times and for many more enemies to get smashed. Each of the three lanes now runs 5 times (was 2) with herds of 5, 6 and 5 (was 3, 4, 3): a run every ~110 frames for ~27 s.
- `fodder` on a stampede hazard (`Stage.sendFodder`): each time its run is warned, that roster comes on from off-screen on the side the herd is running to, down its lane, straight into the horses (trampled Ashen men still blow apart). Capped at `STAMPEDE.maxFoes` (12) living foes; only while the stables are the current section and no boss is up, even after its waves are beaten.
- The stables' fight isn't won while a fodder stampede is still running (`Stage.stampedeSending`). Trample damage to heroes 20 (was 26); jumping still clears them.
- Campaign bot from section 4: same result as main (gets through the stables with no deaths, then stops at Varek kneeling, as before); ~20 s longer at the stables.

## Cloud, 2026-10-23: Varek's headless body goes limp (not on itch)

- Nick: after the longhall execution Varek's body stayed stiff. A body beheaded on painted kneeling art now kneels its usual beat (sway/shudder as before), then turns into a jointed body (`SpriteCuts.limpen`, `view/FlexibleCut.js`) pushed the way its sentence says (`limp` in the `sentenceCut` table, `effects/Gore.js`) and folds and flops down under gravity. The head-only cut is unchanged; all of it is view-side, the online sim is untouched.
- Fix in `FlexibleCut.contact`: a band's floor contact is weighted along the band, not the frame's vertical, so a band lying flat (kneeling shins) no longer launches the body into the air.

## Cloud, 2026-10-23: cinematic music on the first footstep, 12.6 s (on main, not on itch)
- Nick: "have the music start on the opening cinematic as soon as the text goes away and the next scene begins".
- Measured in `assets/video/opening-cinematic.mp4`: the story card's text fades out by 11.9 s and the first shot (the boots on the march) cuts in at 12.0 s. Then Nick: "the moment the foot step hits the ground". The boot comes down from 12.1 s and its sole lands with a puff of dust at 12.6 s, so `THEME_AT` in `src/core/StartupIntro.js` is 12.6 (was 17). The track has no lead-in silence. A skip still starts the theme at once.
## Cloud, 2026-10-23: the level 1 opening standoff (not on itch)

- Nick's script for the start of the Burning Village, built on the existing `src/stage/VillageOpening.js` (fixed-tick, so online stays in step): the grunts in formation on the right, Brother Cinder and Varek behind them with a villager kneeling at Varek's feet (npc `captive`, the painted villager sheet's kneel pose). The heroes sprint in from the left and skid to a stop (dust off their boots).
- The held `opening` beat is now Nick's lines: Rurik "Stand down! Your slaughter ends here!", Varek "Oathkeepers... You're too late to save anyone.", a silent line (`moment: 'openingStrike'`) where Varek's overhead mace comes down and the villager pitches forward dead (blood burst + shake: `openingKill` in ArenaScene), then Varek "Cut them down!". Then both commanders turn and run off right, the front rank charges, and the heroes are let go; the rear rank follows a beat later.
- The HUD (bars, counts, style meter, objective, controls hint) stays hidden through the scene and fades in as the fight starts (`HUDScene.chrome` / `updateChrome`). The enemy strip skips cinematic men.
- The old opening lines (Cinder's "let me finish it", Varek's "hold the mill", the pledge) are gone from it; Rurik's pledge ("Every captain... Each pays.") is now a held beat `pledge` said over the dead villager once the formation is cut down. A skipped scene still kills the villager; a checkpoint start past section I finds him dead.
- Code only, no new art. Tests: `tests/village-opening-test.js` (watched-through scene), `npm test` all pass.

## 2026-10-23: King's Fire unlock notice (main 94b24ab)
- When Rurik raises Oathkeeper at the deathbed (line `moment: 'swordRaised'`), a NEW ABILITY plaque fades in to the right of the painted cinematic: KING'S FIRE, "Press [U] or [LB] to hurl Oathkeeper's fire". `src/view/AbilityNotice.js`, shown by `HUDScene.newAbility`, called from `ArenaScene.oathkeeperRaised` / `rurikButtons`.
- The buttons come from the bindings of whoever plays Rurik (`actionButtons` in `config/controls.js`): P2 on the number pad sees NUM 5; nothing is shown when Rurik is only a companion. It is the tap (Firebolt); the hold (Kingsfire skill) still needs the skill tree. Code only, no new art.

## Cloud, 2026-10-23: Character Select no longer drops you on the old Oath Road

Pause menu > Character Select (and Esc on the pause / death / win screen) started the
character select with no stage, so picking a hero loaded the old Oath Road test stage
("some weird old build"). `ArenaScene.selectData()` now sends you back into the run you
were in: a campaign level resumes at the saved checkpoint (like CONTINUE), any other
stage restarts that stage. Not on itch yet. The itch packager (tools/build-release.py)
copies only src/lib/assets fresh each time and the game has no service worker, so no
stale files ship.

## Cloud, 2026-10-23: block and roll cut any move short (not on itch)
- All three heroes: a fresh block press (parry, then guard if held) or a roll / blink
  press instantly cancels any ground action at any frame: swings, the kick, heavy,
  charge and thrust, spells and skill moves. Jumps and air moves are not cancelled.
  Code: `actionCancel` in src/entities/fighterStates.js, called from Fighter.update.
  Replaces the old per-hero `rollCancel` flag (which skipped the kick).
## Cloud, 2026-10-23: the Ashen Road's obstacles moved to the edges (not on itch)
- Nick: "Move the obstacles to the sides not in the middle of the beginning of the game, they are annoying".
- In `src/data/stageVillage.js` terrain, section I: the hay cart (was mid-road at x 470-560, z 390-470) now stands against the back of the road at x 390-480 (clear of the pikes), the rear rubble heap sits a little further back (z 276-292, the secret urn still behind it) and the other heap (was mid-road at z 364-380) is at the front edge (z 478-494). The middle of the road is open from x 300 to 1000.
- Logic test reworked: every hero walks the road both ways at z 338, 400 and 450 without a block; the cart and both heaps are still solid. Checked in a headless screenshot. No new art.


## Cloud, 2026-10-23: the Sunder, X, X, Y, Y (not on itch)

- Nick: "X X then Y hits them into the air for a juggle, if you hit Y again you viciously slash them in half in a downward slash". X, X, Y (keys J, J, K) was already Rurik's Rising Cleave launcher. Pressing Y (K) again while the launcher's recovery runs, and only if it connected, is now the SUNDER (`moves.sunder` in `characters.js`, state `sunder` in `fighterStates.js`, tuning `SUNDER` in `combat/Juggle.js`): he leaps up after the launched man (aimed at where he'll top out; the men he launched float while he rises), hangs a beat with the blade overhead, then comes down in one cut.
- A man still in the air always dies to it, split head to groin with the halves thrown apart (`CombatSystem`: `sunder`, fatality `halfV`, never the attached split), "SUNDERED!" callout. Anyone it catches on the floor takes a 34 chop; a boss (never juggled) just takes the chop. Landing: dust, shake, a 20-frame buried recovery (roll out from frame 10).
- View: borrows the Leap Smash poses (`anims.plunge`, Oathkeeper only) or the cleave's before he has the sword, plus a big downward smear. No new art needed; a dedicated strip would be a nice-to-have.
- Tests: two `sunder:` cases in `tests/logic-test.js`; `npm test` all pass.

## Cloud, 2026-10-24: enemies go down whole, no more cut-out ragdoll (not on itch)

- Nick: "now im seing the art split and cut like southpark characters". Cause: since 2026-10-16 every painted enemy that was knocked down or killed was drawn by `view/Ragdoll.js`, which cut his lying picture into four hinged bands (head, torso, thighs, shins) and folded them at the joints, so a man knocked into the air showed as a paper doll bent into a V.
- `SpriteEnemyView` no longer uses it for knockdowns or deaths. He's drawn whole from his own react strip: knocked flying = pose 4 (the whole body tips back rising, a little forward falling), lying = pose 5. Struck dead on his feet: hit pose for 5 ticks, rocked back, then the knocked-flying pose tipping over for 11 ticks, then lying (`DIE` at the top of the file). A lying corpse that gets cut is still cut as a body on the ground (`prepareCut`).
- The ragdoll is kept only for halves a killing blow has already cut apart (`ragdollCut`). Gear no longer flies loose off ordinary corpses (it stays in the painted lying pose).

## Dyed grunts keep their colour when finished (24 October 2026)

- Dyed grunts and thralls (`view/dye.js`) went back to olive green when finished: the pieces made at death skipped `dyeImage`. Now dyed: the folding halves (`view/FlexibleCut.js` bands), the loose bits (`SpriteCut.split`) and the doll's pieces (`EnemyView.snapshot` carries `dye`, `Dismember` applies it). Checked in the browser with all six fatalities. Any new code that draws a piece of an enemy must call `dyeImage(scene, img, f.dye)`.

## Executioner banner art (2026-10-24)
- The hangman's clock in the mill yard (HUDScene.makeRescueAlert) is now a painted plaque, `assets/ui/executioner-banner.png` (texture `executioner-banner`): iron and bronze like the pause frame, noose-and-axe crest. Painted in ChatGPT on Nick's PC (Bloody axe project chat), raw at `assets/incoming/executioner_banner_raw.png` there, magenta keyed out in the cloud. Title on the plate, countdown in the bottom groove; the old code-drawn box stays as a fallback if the picture is missing.
## Cloud, 2026-10-24: the Sunder stays planted (not on itch)

- Nick: "adjust the X, X, Y combo to keep the character planted during the final swing not that jumping monstrosity". The Sunder no longer leaps. Rurik stays on his feet (`sunder` in `fighterStates.js` zeroes his movement every frame), hauls the blade overhead for `SUNDER.windup` frames while the launched men are drawn down to about chest height `SUNDER.reach` px in front of him, then one cut (`cutFrames`) goes through them into the floor. Hitbox is now floor to 230 px up. Kill, callout, ground slam (`sunderLand`) and the 20-frame buried recovery are unchanged.
- View: always the cleave's poses now (raised, over, down into the floor), no Leap Smash poses and no drop trail.
- Test `sunder: X, X, Y, Y keeps him planted...` asserts his feet never leave the floor; `npm test` all pass.
## Cloud, 2026-10-24: dialogue box overhaul (branch claude/project-thread-yi79ro, not on main or itch)

- Nick's playtest item 2. The box is red for the king's men (`FOES` in `data/speakers.js`) and deep blue for everyone else, using ChatGPT's painted frames (`docs/art/dialogue-box/frame-*.png`, cut by `python tools/build-dialogue-frames.py` into `assets/ui/dialogue/`).
- The box hangs under the speaker's feet (`SpeakerMarker.screenAt` -> `DialogueBox.place`), clamped to the screen; health bars it covers fade. No one on screen: bottom-centre as before.
- New speaker marker: double chevron in the side's colour.
- 13 portraits repainted from the in-game sprites (see `docs/portrait-art-prompts.md`); full-size originals and sprite crops in the project files `dialogue-overhaul/`, and on Nick's PC in `art/dialogue-refs/`. Ilse still has the stand-in portrait.

## Cloud, 2026-10-24: Irvolino's gallows release reworked (not on itch)

- Nick (QA report): from the moment his rope is cut until he's off screen the animations didn't look good. Filmed frame by frame: the painted rescue strip was drawn inside the gallows canvas at a different grade, facing right, then swapped to his sprite (hands-over-head cower, facing left) at 84 frames; the "leap" was a frozen run frame that only dropped down; he stood idle for ~50 frames after landing; then a slow skating run with a talk bubble.
- Now he is one figure from the first frame: the rescue strip re-laid on one floor line as `assets/npcs/mill-rescue/irvolino-freed.png` (`SPRITE_SHEETS['irvolino-freed']`, `CELLS['irvolino-freed']`), graded like his sheet and drawn by `NpcView` (`n.actArt` / `n.act`). Timeline `FREED` + `LEAP` in `src/stage/MillRescue.js`: ropes fall, noose off, knee, thanks, rise, stand; he turns, crouches (squash), hops up and out (tilt), lands with a give at the knees, and sprints off at once (`n.sprint` 190 px/s, legs paced to the ground: `RUN_STEP` in `NpcView`). No talk bubble or halo while he's acting. The gallows canvas keeps a cut rope end swinging (`ropeAge` in `MillHangingArt.js`). `irvolino-rescue.png` is no longer loaded.
- Frames and a GIF: project files `irvolino-release/`.

## Cloud, 2026-10-24: the opening's villager execution reworked (not on itch)

- Nick's QA: "Rework the villager execution animation near the start of the map to improve visual weight, timing, and overall fidelity."
- New painted strip `assets/sprites/npc/villager_death.png` (ChatGPT on Nick's PC, raw at `assets/incoming/villager-death-chatgpt.png` there): begging on his knees, struck, pitching forward, face down. Sheet `villager-death` in `data/levelArt.js`; drawn by `NpcView.drawKneeling` (the old tipping kneel pose stays as the fallback). Each pose sits boots-left in its cell, so the draw is shifted `DEATH_SHIFT` and the blood pool sits at his head `DEATH_HEAD`.
- Timing (`OPENING.apex/hang/freeze` in `stage/VillageOpening.js`): the villager trembles from the start and harder as the mace goes up; Varek's mace hangs 14 frames at the top of the swing, then the hit freezes everything 9 frames (2-frame white flash, the body jolts), he pitches forward and lands with a small bounce. Bigger spray from head height plus mist and a heavier shake (`openingKill` in `ArenaScene`).

## Cloud, 2026-10-24: cinematic music exactly on the boot stomp (branch claude/project-thread-raedb2, not on main yet)

- Nick: the music still did not land on the stomp. Frame by frame, the front boot's sole hits the ground on frame 296 (12.33 s); the dust at 12.6 s comes after. `STOMP_AT` in `src/core/StartupIntro.js` is 12.33 (`THEME_AT` is gone).
- The real lag: the 3 MB title track only began downloading at that moment, and the check rode requestAnimationFrame, which stalls 150-270 ms while Phaser loads during the film. Measured about 0.3 s late.
- Now `prepareTitleTheme` (core/Music.js) fetches and decodes the track when the film starts, and `scheduleTitleTheme` books its start on the Web Audio clock in the last second before the stomp (minus output latency; rebooked if the film stalls or pauses). The title screen adopts it as before. The plain `<audio>` element is the fallback (no Web Audio, decode not done, audio blocked until a click). Measured in Chromium: within 0.03 s of the stomp frame.

## Cloud, 2026-10-24: fire running along the Burning Roofs (branch claude/project-thread-iomfkt, not on main or itch)
- Nick: "add some fire to the rooftops, create fresh fire art to run along the roofs".
- New ChatGPT art: `assets/fx/rooffire-strip.png`, 8 wide, low bands of roof fire (2 across, 4 down), each frame's foot lined up on the same baseline and the magenta already cut to transparency (so the release keeps it a PNG). `FX_STRIPS.rooffire` (columns 2, rows 4). Original sheet on the PC: `assets/incoming/roof-fire-strip.png` (ChatGPT, Bloody axe project chat "Pixel Art Fire Animation Sprite Sheet").
- `src/view/RoofFire.js` lays the bands end to end along a roof's ridge with an overlap, each on its own frame, speed, height and facing (seeded per roof). `TerrainView.drawVillageBlock` calls it for every big village roof (the first roof, the second roof, the last two roofs), behind whoever stands on the roof and in front of the ridge beam; hidden if the block goes. No fallback: without the strip no fire is drawn.
- Test: `tests/roof-fire-test.js`. Checked in headless Chromium shots; not played by a person.
- Sound (Nick, same day: "raise the fire sound when you go near these rooftops"): the village's fire crackle (`assets/audio/sfx/fire-ambience.mp3`, `core/FireAmbience.js`) still plays low through the whole level (`fireBed`), and each roof fire run registers itself on `scene.roofFires`; `FireAmbience.roofPresence` swells the crackle to full (`ROOF = 1`, against the bed's 0.4) as the middle of the screen comes within about half a screen of a burning roof and keeps it there while you're on it.
## Cloud, 2026-10-24: Burning Roofs flattened, painted chimney steps to Tam (branch claude/project-thread-bj40c0, not on main yet)

- Nick: the step up in front of Rurik (beam onto the second roof, +20) was unreadable. The second roof is now level with the beam and the first roof (top 120); the three steps up to Tam are 165 / 210 / 255 (still +45 each) and the two charred boards after it 130.
- All three steps are now painted chimney stacks rising like stairs (ChatGPT on Nick's PC; raw at `assets/incoming/chimney_steps_raw.png` there and in project files `roof-chimneys/`), cut out to `assets/env/village/chimney_1..3.png` (`art: n` on the blocks; `TerrainView.drawChimney` draws the capstone over the walkable top and the brick down to the roof; the code-drawn stack stays as the fallback).


## 2026-10-24: Rurik's opening pledge cut (Nick)
- Nick: "remove the dialogue rurik says in the beginning about killing every captain on their knees, no longer needed". The held `pledge` beat in src/data/stageVillage.js ("Every captain who led them here..." / "Each of them kneels. Each hears his crimes. Each pays.") is gone; after the first fight play just goes on. Boss sentences (stage/Sentence.js) are unchanged. The logic test now checks the beat stays gone.

## Cloud, 2026-10-24: frame-rate pass, no gameplay changes (ON MAIN at cf67e66, not on itch yet)
- Nick: "lots of frame drops, optimise, don't change gameplay". Measured with `tools/perf-profile.mjs` (headless Chromium, the sweep bot plays a level, every frame timed, GL calls counted, CPU profile).
- `view/PaintedFire.js`: the burning buildings' fire masks were repainted and re-uploaded whole (~10 MB) 15 times a second, on screen or not. Now only paintings on screen are repainted (one coming into view is repainted at once). The street wall's tiled overlay never showed repaints (a TileSprite copies its texture once), so it is painted once.
- `scenes/BootScene.js releaseSources`: the source paintings Boot cuts sheets from (estrip-, lvlsrc-, sprsrc-, plxsrc-, fxsrc-, ...) are removed once cut: textures on the graphics card 4.2 GB -> 2.3 GB.
- `effects/Gore.js`: floor blood stamps are queued and painted once a frame per strip (`flushDecals` on the scene's postupdate) instead of one RenderTexture draw (and whole-strip copy) per drop.
- `view/dye.js`: dyed men share a batch until the dye changes (was a flush before and after every one).
- `view/NpcView.js drawPrompt`: the prompt's colour is set only when it changes (a Text colour change re-renders and re-uploads it).
- `main.js`: `render.powerPreference: 'high-performance'` (two-GPU laptops get the strong one).
- Results (headless, software graphics, 600 frames each): Burning Roofs slow frames 222 -> 33; Iron Gates draw calls 139 -> 75 a frame, game-logic time 10 -> 3.6 ms; village road game-logic time 44 -> 6 ms a frame. Texture uploads 5-11 a frame -> under 0.4 on every level tried. npm test passes; `campaign-sweep village --hero warrior` output identical to main (main's own fails there are pre-existing).

## Cloud, 2026-10-24 (later): PRESS ANY KEY before the logo when sound is blocked (branch claude/project-thread-raedb2)

- Nick: the music still was not on the stomp "when the game opens". On a fresh open (no click yet on that site) the browser blocks all sound, so the logo rolled muted and the title theme waited for the first key or click, long after the stomp.
- Now, when the logo's sound is blocked, `StartupIntro.js` holds on a black PRESS ANY KEY screen (`#intro-start` in index.html). The first key or click starts the logo with sound, which also unlocks the Web Audio clock, so the theme is booked on the stomp as before (measured within 0.03 s). Escape or Skip still skip. A controller button does not count as a press for the browser, so it rolls the logo silently with the old Play with sound button. On itch, the Run game click usually unlocks sound already and the screen does not show.

## Cloud, 2026-10-24: the rooftop boy, painted and acted out (on main, not on itch)

- Nick: "improve the art and animation of the kid up on the rooftop". Tam (Burning Roofs, `rescue: 'reach'`) used the shared `boy` sheet's single wave pose.
- New sheet `assets/sprites/npc/boy_roof.png` (ChatGPT on Nick's PC from the boy sheet; raw at `art-work/rooftop-boy/boy-roof-chatgpt.png` there), keyed and re-laid one pose per equal cell, feet on one line: cling, wave A, wave B, call, flinch, reach down, relief, climb down. Sheet `boy-roof` in `data/levelArt.js` (`centre: true`).
- `NpcView.drawStranded` (any `pose: 'child'` with `rescue: 'reach'`, so also Wren and Pip): waiting, he waves, shouts, clings and flinches by turns on his own beat, facing the nearest hero; a hero within 230 px he reaches down; freed, relief then climbing down the back as he fades. Tam has `freeFor: 120` (Story.js now reads a per-NPC `freeFor`) so the relief shows.

## Cloud, 2026-10-26: clearer stampede warning (not on itch)
- Nick asked for a better quality, slightly more visible warning of where the horses will run. `view/StampedeTrail.js` now lays a soft ember-red glow of churned earth under the whole danger width, edges it with two wandering ruts of torn earth (firelit inner lip) instead of dashes, draws bigger hoof prints, and sweeps a warm light along the prints out of the door the way the herd will run (faster as the run nears). Still no UI arrows or white. Code only, no art needed.

## Cloud, 2026-11-10: Rurik's hero strut (ON MAIN since 2026-11-10, not on itch)
- Why the old walk read as "one leg going back and forth": in all 8 poses the front foot sat in the same place and only the rear leg lifted and went back; both legs were painted alike.
- Round 1 (8 poses, torso identical in each) fixed the feet but Nick found it stiff. Round 2 (12 poses, "swagger") came out as a jog: knees too high, and no pose with the leg reaching forward, so the feet looked faster than him. Round 3 is in: ChatGPT on Nick's PC painted a true walk (feet low, cape and hair streaming, 12 poses in 2 rows of 6) plus two "reach" poses, for the old sword and Oathkeeper (the reach poses are shared). Originals on the PC in `Downloads\rurik-strut` (`strut-v3.png`, `strut-v3-oath.png`, `strut-v3-reach.png`) and in project files `rurik-strut/`.
- ChatGPT never paints one clean cycle, so the poses are picked and ordered by hand: `docs/rurik-strut/bake-old-sword.json` / `bake-oathkeeper.json` list them, and `python tools/bake-walk-strip.py <spec.json>` cuts the sheets, lines every pose up on his chest and writes the HD sheet (6 columns, 12 poses) plus the one-row fallback strip.
- `src/data/heroHdAssets.js` was edited by hand for the two walk2 sheets (12 frames, 6 columns): `tools/compile-hero-hd.mjs` on the PC would put 8 back, so update its catalog before re-running it.
- `view/MarchCycle.js`: a march anim may give `stride` (world px per cycle) and `keys` (where each pose sits in the cycle) so the planted foot stays put. The side walk uses stride 120 (the art's own is about 117) and `sink` (a small eased weight drop on each footfall, `SpriteFighterView`).
- Rurik has `walkPace: 0.8` in `data/characters.js`: on foot he walks at 132 px/s, because 165 is jogging speed for his size and no walk can keep its feet planted at it without stepping very fast. Sprint, jumps and air speed still use walkSpeed 165. Nick has not confirmed he wants to keep this.
- Still the old art: walkU / walkD / walkUD / walkDD (up, down and diagonal walks).

### Strut, final (2026-11-10 02:00, Nick: "you cooked", "push")
The two reach poses (sheet poses 5 and 11) popped because they came from a separate painting, so the walk
now plays 10 poses: frames [0,1,2,3,4,6,7,8,9,10]. Merged with main 0febc4f and pushed to main.
Rurik's ground walk is 20% slower (walkPace 0.8). Up/down/diagonal walks are still the old art.

## Cloud, 2026-11-10: Vexa's last code drawings painted (ChatGPT)
- Nick: "continue finnishing vexa", then "push". Her widow mine (`assets/fx/widow-mine-strip.png`: shut | opening | armed | set off), throwing star (`rogue-shuriken.png`), throwing knife (`rogue-knife.png`, also stuck in the floor) and the Mark of Death over an EXPOSED man (`death-mark.png`) are painted (`FX_STRIPS` in `src/data/spriteStrips.js`; `MineView`, `mark`, `stuck` in `src/effects/RogueFX.js`, `ProjectileView`). The old drawings stay only as a fallback if a file is missing.
- Her idle is a new breathing strip (`rogue_breath.png`, HD sheet `vexa-rogue-breath`, steadied with `tools/bake-vexa-strip.py --steady`). Its blood layer was dropped: main removed the blood buildup (BloodCoat.js) before this landed.
- Checked on the PC, muted: idle, mine drop, knife hit, mark all show, no page errors. The shuriken fan wasn't watched. Prompts: `docs/rogue-art-prompts.md` 21-24.

## Cloud, 2026-11-15: Oryn's second set and his whole skill tree; Vexa's Viper stops at roof edges
- Nick: "work on these points" (the Mage and Vexa completion list, doc https://claude.ai/artifact/8bJThnMyvAT2EUTzkSW7Kz).
- **Vexa**: Viper Strike and Shadow Rush stop at the brink of a drop instead of carrying her off a roof (`Fighter.holdBrink()`, called from both lunges). Logic test.
- **Oryn, new moves** (`src/data/characters.js`, `src/combat/Mage.js`):
  - X, X, RT = UPDRAFT (his launcher, 8 mana); Y once it has connected = SKYFALL BOLT (his Sunder, 14 mana): a bolt out of the sky through the man in the air (always kills him, he blows apart), a heavy strike if he's already down, plus a thunderclap under it. Light2's RT now goes to the Updraft, not the Force Blast.
  - Heavy in the air = METEOR DROP: the shared Leap Smash state (`states.airHeavy: 'plunge'`, `kit.plunge`), marks the men it floors with Static (`Skills.smash` passes `K.static`).
- **Oryn's skill tree is whole, four branches** (`src/data/skills.js`): THE EARTHSHAPER (Second Wall: two walls, half the cooldown; Shatter: a falling wall throws its slabs off both faces; Living Rock: the wall walks away from him, shoving men), THE WAYWALKER (Blink Strike: shock + Static on the men blinked through; Long Step: +30%; Phase Walk: a second blink straight out of the first, ground or air), new THE CATACLYSM (Live Wire: Static lasts twice as long, max 4; Stone Spikes: D-pad down, a line of spikes along the floor, `Storms.spikes`; The Tempest: D-pad down with 70 mana, lightning on every man in reach three times, invincible).
- The Cataclysm's three medallions aren't painted: `noIcon: true` on those nodes (skillTreeArt skips them; the tree shows a blank socket).
- **The Infernal Wall (fire barrier) is gone**: Barrier.js, MageFX FireWallView, Enemy.atWall, ArenaScene/FireAmbience fireRegions.
- Stone Spikes are drawn with the painted mine shards (`collapse_spikes.png`) turned point-up. The new moves borrow his other poses; ChatGPT prompts for their own strips (plus grab, block/hurt/death, the Spires finisher, the three medallions): `docs/mage-art-prompts.md` section 13 (section 10's jab/twirl/vault still to paint too).
- Sim changes (both online players need the new build).

## Cloud, 2026-11-19: painted water for every waterway (ChatGPT)
- Nick: "The waterways in the level and in the game need to look better, the art around it and all".
- ChatGPT (Nick's Chrome) painted four pieces from in-game screenshots: a forest stream with banks, the wide ford, the Hollow Mountain underground river, and a sheet of three mossy stepping stones. Raw paintings and prompts: project files `water-art/` (`prompts.md`, `raw/`).
- `python tools/cut-water-art.py <raw dir>` keys out the magenta, crops the sky/back strip, fades the top and outer bank edges, despills pink and writes `assets/env/wood/water_stream.png`, `water_ford.png`, `water_stone_1..3.png` and `assets/env/mine/water_river.png` (registered in `src/data/levelArt.js`).
- `TerrainView.paintedWater(kind)` / `layWater()`: wood pits (streams), the wood wade (ford) and mine pits (river) draw the painting stretched over the hazard (the channel is the middle `frac` of the image, the rest are banks), with a faint additive flow tile masked to the hazard on top. A pit inside a painted wade is skipped (the ford painting has its own channel). `drawStones` uses the painted stones when present. Everything falls back to the old code-drawn water if a file is missing.
- Still code-drawn: the mine's rock pillars and the block top behind the mine log bridge.
- Before/after shots: project files `level2-grounding/water-before/` and `water-art/after/`. Cloud headless shots work if requests for other levels' assets are aborted (otherwise Chromium OOMs).

## Cloud, 2026-11-23: convoy horses bigger (level 2)
- Nick: "the horses look to small on the wagon in the convoy". They stood about as tall as a wagon wheel (the wagon grew 1.5x in 00785fc; the team didn't).
- `HORSE` in `src/view/StageView.js`: scale 0.42 -> 0.72 (a draught horse's back at Rurik's shoulder, head above him), `ahead` 50 -> 84 and the second horse's stagger 22 -> 36 (`step`) so the bigger team still meets the wagon's front with its traces, `dz` 14 -> 16. The bolting gallop (wagon wrecked) uses `HORSE.gallop` 0.62 (was 0.36) so they don't shrink as they break free.
- View only, no sim change. Checked against a to-scale paste-up of the wagon, horse sheet and Rurik; tests pass. Not played by a person.

## Cloud, 2026-11-24: Gallows Wood snare sounds and a longer hold (branch claude/project-thread-okskee, not on main)
Nick: "snare trap needs a sounds, also hold the NPC for longer".
- `wood-snare.wav` remixed (tools/sfx-gen/wood-kenney.sh): long whoosh, the whip crack pitched up as the cord snaps taut, wood knock, sapling groan. New `snare-yelp-1/2.wav` (cut from the game's own fall screams) play for a caught enemy (not hounds, not heroes).
- While he hangs, `WoodTrapsView.creakSnares` creaks the cord at each end of his swing, fading; `snareFree` thuds him into the mud.
- `TRAPS.snare.enemyHold` 130 -> 330 frames, and `holdSnared` keeps a snared enemy strung up through light hits (only a knockdown, launch or kill cuts him down). Test in tests/logic-test.js.
- More traps through the wood (Nick: "i want more tree swinging traps in the woods, i love that"): snares at x 380 (road), 6300 and 6860 (convoy), 7460 and 8160 (kennels); deadfalls at x 2480 (hanging tree) and 6560 (convoy). (A deadfall in the kennels killed the Houndmaster's hounds and broke his phases, and one at 2620 knocked the mage into the ravine: both left out.)

## Cloud, 2026-11-24: convoy wagon hit detection + the convoy pine's job (level 2)
- Nick: "the horse and wagon at the convoy needs serious hit detection work" and "again the tree you can chop down in the convoy has no purpose".
- Cause: the painted wagon (`convoy_wagon.png`) has 18% empty canvas under its wheels and was drawn from the picture's bottom edge, so it floated ~70 px above its real foot line; blows only landed on the empty mud under it. It was also struck only 300 px wide (the painting is 340), and the horses couldn't be hit at all.
- Fix: `PROP_FOOT.wagon = 0.82` in `src/view/StageView.js` (origin y for painted level props; also for the wreck); horses' `HORSE.lift` 0 so they stand on the same line; traces go to the front axle. `PROPS.wagon` gets `hitW: 340, reach: 42, harness: [-10, 230, 150]` (`src/data/stage.js`); `Stage.updateProps` also strikes the harness box (blows on the horses count as hits on the wagon, `pr.teamHit`, and the horses shy/rear). Roof block is now as wide as the painting (`WoodTraps`, `hitW * 0.48`).
- Pine: dropped while the wagon or its team is under the trunk, it smashes the wagon open (`WoodTraps.updateFalls`, event `pineCrush`; prisoners freed, driver thrown). Dropped ahead, the horses (not just the wagon's front) pull up at the log. New hint text and a Rurik line on the convoy's first wave ('That pine up the road is notched to fall. Drop it on the wagon!').
- Tests: logic tests for the crush, the block (horses short of the log) and blows on the painted back end and the horses. Paste-up: project files `convoy-horses/hit-areas-before-after.png`. The cloud browser ran out of memory loading the painted level, so it hasn't been seen in the game.

## Cloud, 2026-11-24: convoy wagon debris in the wagon's own colours
- Nick: "have the debri from hitting the horse and carrage match the color of the carrage".
- `src/view/StageView.js`: `WAGON_BITS` (sampled from convoy_wagon.png: dark weathered boards, grey iron), `WAGON_TINT` (the painted planks/splinters multiplied down from warm brown to the wagon's boards) and `WAGON_SPARK` (pale iron instead of orange). Used by `chips()` for the wagon, `ironBits()`, `wagonHit` and `wagonBreak`. A blow on the horses throws its bits from round the harness (`chips(..., at)`), not off the wagon's boards. Tests pass; not seen in the game (the cloud browser can't load the painted level).

## Nicholas's talk at the end of level 2 (2026-11-24, cloud)
- Nick: "give nicholas better dialogue at end of 2nd level". In the game he only ever said one squashed line (Story.js `short['wood:pilgrim']` replaced the whole beat).
- Now `pilgrim` in `src/data/stageWood.js` is a held conversation (asked with INTERACT, skippable with D-pad left): who beat him and why, the pass brought down, the carts into Hollow Mountain, Rurik/Vexa/Oryn answering, his name and his promise to meet them on the far side (sets up the Shattered Ascent and his last words). The `short` entry is gone.
- The `turn` scene at 8780 has two versions: lines with `{ unless: 'done:pilgrim' }` / `{ if: 'done:pilgrim' }` (Story.js `fire` now honours `unless` on a line, not just `if`).
- Tests: logic tests for the held talk and both turn versions. No art or sound needed.

## Cloud, 2026-11-24: Vexa's kick chains into a SPINNING ROUNDHOUSE
- Nick: "kick then spinning roundhouse when they are close". Kick, and once the crescent kick has landed (so he's close), kick again: `moves.roundhouse` (src/data/characters.js; chain on `moves.kick`, onHit, frames 7-19), state `roundhouse` in combat/Rogue.js. Lunges after him, 12 damage, to the head, knocks him flat. Sound + 3 afterimages in effects/RogueFX.js. Logic test.
- Art: ChatGPT strip in chat "BA · Rogue · Strips" (docs/rogue-art-prompts.md job 25), baked by tools/bake-vexa-strip.py (6 poses, ref 5, 180) into `assets/sprites/heroes-hd/vexa-rogue-roundhouse.png`, listed in data/vexaArt.js. Source strip (60% of ChatGPT's 2172 px original): project files `vexa-roundhouse/rogue_roundhouse.png`. Without the sheet she plays her kick poses.

## Cloud, 2026-11-26: Oryn's moveset finished (Downburst, Falling Bulwark, Comet) and his last borrowed poses painted
- Nick: "i want vexa and mage Fully fleshed out and finnished, whatever needs to be done". Built on the PC's ChatGPT build merged into git (6c3fea7, level 3 thread).
- **New moves** (`src/data/characters.js` mage `states` / `moves.comet` / `kit.downburst|wardDrop|comet`, `src/combat/Mage.js`):
  - Kick (RB / O) in the air = **DOWNBURST**: the Force Blast driven down under him; men below and just ahead slammed flat (a man in the air is spiked and bounces), marked with Static, crates smashed; the blast kicks him back up into a short hang. 8 mana, once per jump.
  - Magic (LB / U) in the air = **FALLING BULWARK**: the Earthen Bulwark dropped out of the sky 120 px ahead; whoever is under it is crushed (24, Static x2) and thrown aside, then it stands as a normal wall (barrier mana + cooldown, once per jump). `Barriers.place(..., { dropped: true })`; `EarthWallView` drops the slabs in (`DROP_FRAMES`).
  - Sprint + heavy (Y) = **COMET**: he goes to lightning and streaks 360 px down the lane, untouchable; every man on the line is shocked, knocked down and marked (Static x2), and he re-forms past them. 16 mana, short cooldown.
  - Routing: `fighterStates.js` (air kick/magic gates, sprint + heavy before the plain heavy). Effects: `MageFX` `downburst`, `wallDrop`, `comet` + events `cometCall/Go/Hit/Arrive`. Logic tests for all three.
- **Art (ChatGPT, chat "BA · Mage · Strips", prompts `docs/mage-art-prompts.md` section 15)**: `oryn-mage-air` (air chop, Downburst, Falling Bulwark), `oryn-mage-thunder` (Thunder Staff), `oryn-mage-spikes` (Stone Spikes). Baked by `python tools/bake-oryn-nov26.py`, originals in `art-incoming/oryn-nov26/`, listed in `src/data/orynArt.js`. The air chop, Thunder Staff and Stone Spikes no longer borrow other poses. The Comet uses his blink poses (he's only lightning in between).
- Sim change: both online players need the new build. npm test: only the 3 level 4 (ascent) failures that came with ChatGPT's level 4 rework. Not played by a person (the cloud's browser can't boot the full game); the new effects were drawn in the FX preview harness without errors.
## Cloud, 2026-11-26: Vexa's last shared poses are her own (not on itch)
- Nick: "i want vexa and mage fully fleshed out and finished". She already had Rurik's move count (16 kit moves vs his 13). Her jump attack, dive, Fade and knife throw borrowed other strips; now each has its own ChatGPT strip (`rogue_airattack`, `rogue_dive`, `rogue_fade`, `rogue_knifethrow`, HD sheets in `src/data/vexaArt.js`, anims in `HERO_ANIMS.rogue`). Still shared: her plain jump (air 0-1), the launch off a teammate's shoulder (air 3) and the kick (moves strip).
- Not checked: Fade by real input (attack + jump with the stick held away), knife throw timing in a fight, the fan. The PC checked jump attack and dive by input and Fade by forcing the state, muted. No blood layers (main dropped BloodCoat).

## Between-level scenes polish (27 Nov, on main 144a16b)
Black Keep cutaways (CutawayScene.js): war map end zoom stays on the painting, readable road count, crown kept clear of the
letterbox, scene V line fixed and retitled "NO ONE LEFT TO SEND", painted war table / toppled table / thrown map / captain's ash
(assets/cinematics/keep-*.png). HUD: each level's first card shows "CHAPTER II · GALLOWS WOOD". Not on itch yet.

## Cloud, 2026-11-27: level 3 polish (on main 07b6faf, not on itch)
- Planks laid as duckboards on a pit prop (TerrainView.drawMinePlanks), falling rock warned by shadow and grit (StageView.rockfallWarning), Pip's ledge at top 200, wall cross-fade `wallFade: 0.16`, river bridge close-laid.
- Drops in the mine that aren't the river use painted chasms (assets/env/mine/chasm.png tall, chasm_wide.png wide; TerrainView.mineChasm).
- Last passage: rubble `dug: { from, every }`, the miners dig from inside (Stage.updateDiggers, callout).
- New ChatGPT art: chasm, chasm_wide, keep_far (the Black Keep on the far side, MineView.paintedDaylight), browner rubble_wall, torch-lit surf_rock_top.

## Cloud, 2026-11-27 late: level 6 polish pass ("hit it hard")
- New ChatGPT art (chat "Generate Black Keep Tile Art", raws in project files level6-art/raw/):
  - The King's Headsman: `assets/enemies/strips/headsman_*.png` (six strips, LOOKS headsman -> butcher: Bull Charge = his Rush, Earthbreaker = his Fall). Scaffold boss is now `look: 'headsman'`, speaker HEADSMAN.
  - `assets/env/keep/tile_scaffold.png` (magenta sky): parapet, gibbets, crown banner, turret, bell. New tile option `lift` (view/levelArt.js tile()) stands it up on the scaffold's raised floor; the code tower/bell only draw without it.
  - `assets/env/keep/prop_archers.png` pair, texture `prop-keep-archers`. StageView.propKey now prefers a level's own `prop-<theme>-<kind>`; SiegeAnim only cuts the painting its CUTS were measured on (the gates' one).
  - `assets/env/keep/tomb.png`, `sarcophagus.png`: `look: 'tomb'` blocks (tall one when top > 150). The front-lane tombs in the Kings' Root are now top 70 (they hid the fight).
- Code: keep crumble planks use the mine's painted duckboards; mill `crusher` fires use the smooth scorch, not the stretched grate; the drum formation's shield line stands on a slant (`formation.slant`, default 26); a boss's twin also gets his own painted look on spawn (Ser Berric was in Gladiator strips).

- Level 4 placement (2026-11-28): torches (`lanterns`) stand at z 322 on open floor, not z 290 (the painted wall foot: they drew inside rock, timbers, tents and the bridge parapet). Keep props inside the causeway band (x 4940-5660, z 350-465) or off it; nothing hanging over the gorge.

## Cloud, 2026-11-28: level 3 last leap blended (branch claude/project-thread-t3o1bz, not on main until Nick says push)
- Nick: the end of level 3 "is a patchwork". The tiled mine wall, the next level's sky strips in a box, the Keep cut-out and a tall brown rubble column all met on hard edges.
- Now ONE ChatGPT painting, `assets/env/mine/tunnel_mouth.png` (2172x724): the mine wall cracking open into a tunnel mouth, grey mountains, the Black Keep. Drawn by `MineView.paintedMouth` from x 10350 to 11700 over the floor's back edge (depth floor+2.4, feathered left and bottom); the tiled wall stops under its left fade; the ascent strips/keep_far are not drawn when it exists. The far side's ground fade is wider (360).
- `rubble_wall.png` replaced by a ChatGPT rockfall heap on magenta (the passage block keeps its collision; `TerrainView.drawRubble` draws it at its own aspect, 290 wider than the block).
- Raw paintings, prompt and before/after: project files `leap-blend/`.

## Cloud, 2026-11-28: Ore Crusher size + sounds (thread "Fix ore crusher shrinking and sounds")
- The wreck strip (`crusher-doom`) was cut ~20% small, so the machine shrank the instant it died; the slam ~3% small.
  Measured on the rear wheel, the hull and the smoke-free area; heights now walk 380 / atk1 395 / heavy 510 / doom 410
  (data/levelArt.js SPRITE_SHEETS). atk1 measured within ~4% of the walk, left alone.
- Sounds: the Crusher no longer grunts and screams with a man's voice. Struck: `crusherClank` (4 takes, every blow,
  130ms per machine); killed: `crusherWreck` (2 takes, crash + clatter + steam, plays even on a finisher). Made by
  tools/sfx-gen/crusher-kenney.sh from Kenney CC0 metal impacts (tools/sfx-gen/kenney-metal/); credits in
  kenney-LICENSE.txt and CREDITS-recorded.txt. Flesh-bite and body-thud hit sounds skip `machine` defenders.

## Cloud, 2026-11-28: Vincent and his cage repainted; the Keep road's crowd (branch claude/project-thread-vx8xo7)
- Nick: Vincent looked down-rezzed. Not the build (build-release.py is lossless): his sheet was pixel-art styled, ~330 px figures cut to 205 px, then stretched by the 1.5x render zoom. Repainted in ChatGPT (chat "Repaint Sprite Sheet", via Chrome): `assets/sprites/npc/vincent.png` is now a clean transparent 9-frame HD strip (same poses), imported at 420 px (`bg: 'magenta'`), drawn at VINCENT_DRAW.
- His own iron cage: `assets/env/gates/vincent_cage_shut.png` / `_open.png` (cut clean, same size, cage middle at VCAGE_OX). Drawn in front of him while he's locked in (no code bars), his shout sits above it ("GET ME OUT OF HERE!").
- Freed he no longer fades: npc `stay: 105` (Story.free/updateNpcs) keeps him stood by the open cage, waving then at ease facing the hero, until the heroes are ~880 px away, then he goes ahead as before.
- Keep road (Nick: empty text boxes): only Vincent (postern) and the reeve (`speaker: 'REEVE'` on the granary family) talk; the miner and Bram lines are gone. Everyone saved stands at the foot of the road to the Keep (x 9800-10300, back of the lane), `weary: true` = cowering pose, watching the heroes go.

## 2026-11-30: Nick's sound batch (on main, not on itch yet)
- Rain bed (Gallows Wood), cave bed (Hollow Mountain), river near water: src/core/LevelAmbience.js. TUNING SLIDERS are ON (SLIDER = true, top right of those levels). Before an itch upload: set Nick's chosen numbers as each level's `ambience.volume` (and WATER_VOLUME) and set SLIDER = false.
- Torch loop for background fires, Hearthfire Bolt cast, Mage rock wall, sword swings/blocks/flesh/stab hits, parries, chest, cage unlock, wood steps, deepened enemy cries, split stabs. Credits in assets/audio/sfx/CREDITS-recorded.txt (all made by Nick himself, confirmed 2026-11-30).

## 2026-11-30: black rims on characters (itch build)
The 30 Nov itch build (--quality 72) JPEG'd the black-backed character strips; JPEG noise
around outlines sat just above the game's cut-off (enemies: blackLevel, as low as 3), so
every figure kept a black rim and black gaps between legs/arms. Not a code bug: main via
githack is clean. Fix in tools/build-release.py: strips in assets/enemies/strips,
assets/sprites/strips, assets/sprites/npc are cut out on the original pixels (same flood
rule as the game, plus closed-in pure-black pockets) and saved as lossy WebP with exact
alpha. Also folded in the PC's scratch patch (env pack + assets/env WebP q93). Rebuild
with python tools/build-release.py and re-upload.

## Cloud, 2026-11-28: level 3 chase with real stakes (branch claude/project-thread-pf42qf, not on main, not on itch)
- Nick: "the wall chasing you should have real stakes, constant speed, if it hits you you explode; the platforms over the drops are a little dark".
- The mine's collapse wall (stageMine.js `WALL`): one constant speed, 150 px/s, the whole chase (no surges, no rubber-band catch-up; hazard flags `steady` + `lethal`). Touching it kills: Stage.crushUnder (enemies blown apart; a hero hidden and burst into meat by StageView 'collapseCrush', `f.crushed` until restore()). Rise at the stretch's checkpoint as usual. Test mode's immortal hero is still thrown on ahead. Each stretch's x0 moved back 60-80 px so you get a moment to run.
- Tension: new code-made sounds `tools/sfx-gen/collapse.js` -> `collapse-rumble.wav` (loop, louder the closer it is), `collapse-start.wav`, `collapse-crush.wav`; constant ground shake and pad rumble rising with proximity; grit and stones dropping from the roof ahead of the wall; red screen edge from further out; CRUSHED! flash.
- Brighter rotten planks over the mine's drops (TerrainView.drawMinePlanks: warm full-bright tint + torchlit front lip; their pit posts lighter).

## Cloud, 2026-12-05: enemies recoil off a block or parry (main)
- Nick: "when you block guys the animation they make is so low quality, they just shake frozen".
- Blocked (combat/CombatSystem.js REBOUND): a regular enemy is thrown out of his swing into a short `stagger` with `f.recoil.kind = 'block'`: a step back, guard back up. Never free sooner than his own swing would have let him (+8 frames), no counter bonus (that stays the parry's). Bosses and super-armoured swings only jolt (view) and carry on.
- Parried: the usual stagger, now `recoil.kind = 'parry'`: jolt, weapon knocked wide, two stumbling steps back, dazed with his guard down (slow warm pulse = hit him now), guard back up.
- view/Recoil.js holds the beats and the body motion; ArenaScene.guardClash adds hot-steel sparks, a white ring and zoom punch on a parry, a knock and a heel-back thud, a camera shove, his grunt.
- Painted recoil strips (ChatGPT, 6 poses, `<id>_recoil.png`): grunt, stalker, butcher, ghoul, penitent, berserker. Still to paint: gladiator and the ten newer foes and the boss looks (prompt in docs/enemy-recoil-art-prompts.md; after adding one, list it in RECOIL_DRAWN and measure its RECOIL_CENTERS with tools/recoil-centers.html). Without a strip a man uses his hit pose, his walk backwards and his stance.
- tools/recoil-preview.html?id=grunt&kind=parry plays it outside a level.

## 2026-12-07 — Vexa and Oryn sharpened (cloud)
Nick: "vexa and oryn ... dont seem as sharp". Their files never degraded (no change since Nov 26, render code unchanged). Cause: the poses painted in Nov (Vexa's breathing idle, rush, cuts, finishers...; Oryn's finishers, bolt, hoverU/D...) were softer than their October sheets, and Rurik's sharpen (a0e96b0) made the gap obvious. tools/sharpen-vexa-oryn-hd.py raises each soft vexa-*/oryn-* sheet to the October sheets' edge detail (score 90); sheets already >= 80 are skipped, so re-running is harmless. Re-run after re-baking any Vexa/Oryn strip.

## 2026-12-07 — Straight lines: felled pine, sky line, edge stripes (cloud)
Nick: "fix the straight lines on both sides of tree" + "there's a line going through the sky".
- Felled pine (Gallows Wood): tools/split-pine-stump.py now also paints out the smeared pale blaze (it lay across the stream as a pale box) and tears the painting's top edge into a snapped, splintered trunk end with the bough's needles thinning out raggedly (it was the log's far end, cut on a ruled line). Re-run it after editing trap_pine.png.
- Sky line: atmosphere.js veils were 2x256 gradients; power-of-two textures draw wrapping round, so each veil's top row picked up its dark foot: a ruled dark line across the sky/moon whenever the camera climbed. Gradients are now 3x255, and the wall veil's top fades in over 60 px.
- levelArt.js layer()/wall()/tile(): strips drawn repeating get 4 clear rows above and below (paddedKey) so their top edge can't pick up their own foot.
- tools/clear-edge-stripes.py --write: cleared the faint lavender 1-3 px stripe left round 26 scenery paintings in assets/env (far hills, well, stables, carts, kennels, hanging tree, catapult...). Run it on any new cut-out scenery.

## 2026-12-07 — Red lantern is scenery; lantern posts per level (cloud)
Nick: "remove the concept of smashing the lantern to reduce attacks but keep the lantern, the art and placement is sick ... add a few more throughout the map ... for each map".
- Gone: the `signal` prop kind, the mist's men-calling (WoodTraps updateMist), SMASH THE RED LANTERN text, the hint and Rurik's line. The mist banks stay (visual only).
- New: a stage's `lanternPosts: [{ look, x, z, flip }]` (looks in src/data/lanternPosts.js, drawn by view/LanternView.js with the signal lantern's halos; solid post via Stage.solidDecor; lights passers-by via FireLight). Separate from the older `lanterns` (torch/brazier route markers).
- Gallows Wood: 5 red lanterns (x 560, 2540, 3880, 7050, 8280).
- 2026-12-08: all 12 painted (ChatGPT, one chat, raws in project files lantern-scenery/raw/), cut by tools/cut-lantern-art.py
  into assets/env/<theme>/lantern_*.png, placed in every level's `lanternPosts` (village 5, wood 7, mine 5, ascent 5, gates 6, keep 6).
  Each look's `foot` and `fires` were measured off its cut-out. Sharpness at drawn size is at or above the original red lantern's.

## 2026-12-10 — Rurik no longer changes look when his light combo starts (cloud, ON MAIN 5954470 2026-12-10, Nick "push all", not on itch)
Nick: ChatGPT made a fix on his PC for "Rurik changing appearance when his light combo starts" (on 4b40c8a, files rurikComboArt.js, heroHdAssets.js, SpriteFighterView.js). That fix never reached the PC's disk (the playtest launcher was never run; Downloads only holds the untouched GitHub ZIP of 4b40c8a), so it was redone on main instead.
- Cause on main: the combo V3 sheets (rurik-*-swing{Sweep,Back,Finish}V3.png) were ~30% brighter, more contrasty and redder than his ready stance (combo1 = idle) and every other sheet, with a pale rim round hair and cape (25% of outline px near-white vs ~5%).
- tools/match-rurik-combo-v3.py (run once on 072fdae's sheets): recolours the pale rim from the paint inside it, maps each channel's mean/spread to combo1-3 of the same sword set, then keeps edge detail at or above the ready stance (it stays above: 75 vs 65). Alpha untouched, so size, outline and blade landmarks are unchanged. Don't re-run on already-matched sheets.
- Size left as 072fdae baked it (Nick asked for them as big as the old swings). The blade still differs by art: the idle sword is bloodied, the V3 blade is clean gold.

## 2026-12-11 — Fidelity pass: smooth enemy outlines + enemy sharpen (cloud, branch claude/project-thread-u37ve1, NOT on main yet)
Nick: "game needs better fidelity what can we do".
- Audit: canvas already renders 1920x1080 (renderScale 2), textures LINEAR, build WebP/JPEG at q93 (469 MB of itch's 500, no room to raise). Heroes/props/backdrops had their pass 12-07.
- view/stripImporter.js: painted (non-palette) strips keep their soft anti-aliased alpha edge; the old 0/255 cut-off at alpha 128 made every enemy outline and blade a stair-step. Palette (pixel-art) sheets keep the hard edge.
- New `sharpen` strip option (unsharp mask on the cut sheet, cached with it). BootScene.buildEnemyStrips passes ENEMY_SHARPEN 0.7 for all enemies (grunts measured ~25% less edge detail than Rurik).
- IMPORT_SIG changes, so every player's strip cache re-cuts once on first load after this (a few seconds longer boot, once).

## 2026-12-11 (later) — Fidelity options 1-4 (cloud, branch claude/project-thread-u37ve1, NOT on main yet)
Nick picked all four follow-ups.
1. **Real screen size**: config/settings.js autoRenderScale(): canvas = renderScale x 960x540, 2 on 1080p, up to 3 on 1440p/4K (rounded down to quarters, never past the screen). `?rs=2` forces one.
2. **Big enemies cut finer**: BootScene ENEMY_HD (butcher family, Vorn's kin, Varek 1.5, houndmaster, warden, king...) multiplies the cut res; sheet.res/ax/ay follow, data/ragdollGear.js scaleGearCoords scales gear/head outlines. `?nohd` to compare. More graphics memory (~+0.5 GB): first thing to cap if a weak PC stutters.
3. **view/postGrade.js**: one Arena camera pass: glow only on bright pixels (fire, lanterns, magic), subtle per-level grade (GRADES table), soft vignette. `?nofx` to compare. Keep it subtle (red palette filter was rejected before).
4. **Villagers repainted** (ChatGPT, Nick's PC): folk apprentice, mother, weaver, oneeye. Raws in project files fidelity-dec11/folk-raw/*-v2.png; AI-upscaled 1.6x (tools/esrgan-upscale.py, anime6b) so the cells stay the old pixel size, then tools/bake-folk-sheet.py. Detail scores up 10-45%, brighter.

## Overlapping art blended (2026-12-11, main c294f61, not on itch)
Nick: "overlapping art that doesn't seam" (level 1 mill yard).
- view/envArt.js keyLayer: the 3px band along every magenta cut is un-mixed (no violet rim round props); art whose own palette is purple (Black Keep colossus etc.) keeps the old cut.
- view/levelArt.js piece(): with no `bottom` given, a set piece stands on its painted foot (footMargin), not on the picture's empty margin (mill, stables, barn, kennels, gates town no longer float over the back wall's painted street).
- Mill archers 4560->4390, longhall archers 8250->8320; mill foot faded into the yard.
- TerrainView generic rock blocks: chipped outline (ROCK_CHIP) + shaded ends. Levels 4/6 raised blocks still read boxy: needs painted edge art.

## Blade kills slice straight through (2026-12-18, not on itch)
Nick: exploding a man with Rurik's sword paused for a split second; wants "a hot knife through butter".
- combat/CombatSystem.js: a melee kill with a slash/chop/cleave/pierce cut sets event.bladeKill; swing catches 1 tick, victim 3 (config/settings.js feel.bladeKillSwingHitstop / bladeKillHitstop). Other kills: feel.killHitstop 16 -> 8.
- scenes/ArenaScene.js killBeat: no slow-mo on blade kills; other kills a light 0.6x/80 ms beat (was 0.35x/140 ms). Riposte-kill slow-mo (config/guardFeel.js) unchanged.
- effects/SpriteCut.js tear(): leaner (squared distances, one-pass cell boxes) so chunk kills don't hitch.

## Ashen grunts no longer shrink as they run away (2026-12-18, not on itch)
Nick: "the ashen grunts shrink when they run away". The one-armed grunt's flee strips had stride poses painted as a deep lunge/slide (fleeB pose 5 ~78% of his height, fleeN poses 5-6 ~76-82%), so once per stride the runner dropped and popped back up.
- data/enemyStrips.js FLEE_SKIP: per-enemy flee poses left out of the run cycle (grunt B [5], N [5,6]; thralls share the grunt strips); fps scaled so the stride speed is unchanged. scaredAnims(side, id) now takes the enemy id (scenes/BootScene.js).
- Checked live: running heights now 105-115 vs 116 standing (were dipping to 90).

## Burnt enemies look charred, not dim (2026-12-18, not on itch)
Nick: "when someone's burnt they just look DIM, it's a horrible feature".
- effects/Burn.js: on WebGL a burning body/piece/chunk is drawn through its own shader (pipeline 'CharBurn', a SinglePipeline). Burn state rides in the vertex tint (red = heat, green = glow while lit / embers, blue = per-body seed), so the low-side-first spread still works.
- Look: scorched skin + soot, then ragged black char eating across the body (dark creases first) with a glowing burning edge; charred = charcoal (black shadows, grey-ash lit edges, the art still readable) with cracked-crust seams that glow while alight and fade to cold.
- applyBurn/unBurn: unBurn puts the normal pipeline back (hit flash on a burning man, Ragdoll tint-fill). Canvas renderer: old tint, darker stops.
- Comparison: /mnt/project-files/burnt-look/burnt-before-after.jpg.
- Follow-up (2026-12-19, Nick "when they die they don't stay burnt", a burnt grunt's body turned back green): burnt remains now keep the burn. Burning.inherit copies a man's burn onto his left-behind corpse (SpriteCut.addCorpse), every half/piece a kill cuts him into (SpriteCut split/shatter/chunk -> add) and his doll chunks (Dismember.run -> add); jointed ragdoll halves draw charred too. Burnt bodies no longer fade out early: they linger like any corpse.
- Lying pose drawn 15% bigger (SpriteEnemyView LYING_GROW, eased in), Nick 2026-12-19 "increase the size a bit" (dead bodies looked small). Corpse copies keep it.
- No arm sticking up on dead halves (Nick 2026-12-19): SpriteEnemyView.prepareCut swaps the hit / knocked-flying frame (arm flung up) for his stance frame before a kill cuts him, so the half that lands on its back lies flat.
- Fleeing/cowering (hurt runner) poses drawn 12% bigger (SpriteEnemyView FEAR_GROW; one eased growK for lying + fear), Nick 2026-12-19 screenshot of a one-armed grunt running: "increase size a bit in this state".

## Oryn's storm hammer (2026-12-20, ON MAIN, not on itch)
Nick: "i want the Mage to get a badass Lightning staff hammer a magical blunt weapon". He picked design 1 of four (iron hammer head round a caged blue storm crystal, violet arcs; /mnt/project-files/mage-staff-hammer/).
- Art: all 188 Oryn poses (29 heroes-hd/oryn-mage-*.png sheets) repainted by ChatGPT, 4 poses per image (tools/staff-hammer/make-grids.py -> art/staff-hammer/grid-in/, runner tools/staff-hammer-runner.js, prompt art/staff-hammer/prompt.txt). tools/staff-hammer/finalize.py keys + aligns each pose and keeps his ORIGINAL painted body: only the hammer and the hands on it come from ChatGPT (blend.py: changed pixels near a RANSAC-fitted haft line). Old sheets in art/staff-hammer/old/. Same 416x480 cells, so heroHdAssets needs nothing.
- tools/staff-hammer/tips.py -> src/data/orynHammerTips.js: the crystal's spot in every pose; StripHeroView.staffTip uses it, so chain lightning, charge orbs and hit cracks come out of the hammer head.
- Feel (data/characters.js mage moves): staff blows hit a little harder with longer hitstop/shake; the lantern jab is now the HAMMER RAM (cut blunt, so skull crushes). effects/MageFX.js: hammerImpact/hammerBig sounds (thud + thunder), hammerCrack (bolt from the head into the man, flash, sparks, shake), hammerIdle (small arcs licking off the head). Tutorial: HAMMER COMBO / THUNDER HAMMER / HAMMER TWIRL.
- Lightning FX (Nick "lighting effects needs to be improved use gpt"): 4 ChatGPT sheets (art/hammer-fx/raw, prompts.json) cut by tools/hammer-fx/cut-glow.py + cut-bolts.py into FX strips hammerzap (hit burst), hammerslam (heavy blows, floor), hammercrackle (idle arcs round the crystal), hammerbolts (blue-violet bolts; MageFX.bolt takes a sheet key). All drawn additively.
- Crackle pinned to the hammer head every frame, random wild flicker (Nick 2026-12-21: no trail, no repeating pattern): MageFX.hammerIdle.
- WARHAMMER SWINGS (Nick 2026-12-21): 3-hit combo repainted by ChatGPT as sledgehammer swings (GRIP RULE: both hands at the foot of the haft, head at the far end; never mid-haft). New sheets oryn-mage-smash1-3 (696x480 cells, boots 348/458; data/orynArt.js), anims light1Smash.. take over light1-3 + twirlEnd (view/heroHd.js), staff combo stays as fallback. Inputs/prompts art/hammer-swings/, tools/hammer-swings/fit.py (key, scale, feet, sharpen to old detail) + build.py (sheets + crystal tips). Heavier timing: light1 startup 9, light2 8, light3 15.

## Rurik's greatsword idle repainted (2026-12-20, ON MAIN f3c8168)
- Nick: "he's tiny ... his swing balloons his size". The old ulricOath idle (combo1 pose 0, upscaled 416x480 art) was ~24% smaller than the V3 swings. ChatGPT repainted the same pose at full detail on the swings' 696x600 canvas (feet 348,462): assets/sprites/heroes-hd/rurik-ulricOath-idleHD.png, registered in src/data/rurikIdle.js, used by ANIM_OVERRIDES.ulricOath.idle, no grow factor. Inputs + raw: art/idle/. Old-sword (ulric) idle unchanged.
- bake-blade-fire.py now also reads rurikIdle.js; re-run it after any ulricOath sheet change.

## Street shouts are comic-book words, no parchment boxes (2026-12-20, not on itch)
Nick (well screenshot, "MAMA!" / "LAST CHANCE!" plates): "the text boxes ... really block the action ... comic book style words not text box ... emote what's happening ... ........ HHEEEELP!!! being animated and starting with the H then going through the words".
- view/ShoutPlate.js rewritten (same API, so every caller changed at once: NpcView field shouts/help cries, WellRescueView, MillRescueView, StableMasterView). No plate: each letter is its own Text in the Bangers comic font (assets/fonts/Bangers.woff2, OFL, @font-face in index.html, preloaded in fonts.js), thick ink outline + hard drop shadow + gradient fill, drawn at 2x render resolution so the pop stays sharp.
- Letters pop in one at a time, big to small with overshoot, each cocked at its own angle. Mood read from the words (shoutMood): panic (help/mama/please... : "....." lead-in dots, cry word stretched + 1.4x bigger "HHEEEELP!!!", pale yellow, trembling), threat (red-ink callers: fire-to-blood, slams in, leans, shakes), alarm (other '!' lines: hot yellow, bobbing), talk (no '!': smaller cream words easing in word by word).
- HUD avoidance / two-shouts-don't-overlap placement kept from the old plate.
- Preview shots: /mnt/project-files/comic-shouts/ (harness over the well scene; full game boot OOMs in the cloud).

- 20 December 2026 (cloud, thread "Tailor the story and fix inconsistencies"): greatsword combo V3 (ulricOath) repainted by ChatGPT with full-size Graveoath (tools/greatsword/combo-inputs.py + combo-finish.py, frames in art/greatsword/combo-out), new blade landmarks in src/data/rurikComboV3.js, blade fire re-baked (incl. idleHD). Mine plank platforms draw one painted duckboard deck (assets/env/mine/duckboard_1/3, tools/cut-duckboards.py). Soft big enemies still need a ChatGPT repaint (ESRGAN gave no gain).

## Rurik one size + 8-pose walks + Graveoath swoosh (2026-12-20, branch claude/project-thread-wukbb4)
- Sizes: every Rurik sheet measured against swingSweepV3 pose 0 from the feet; RURIK_SHEET_GROW
  (src/data/spriteStrips.js) now 1.30 for the older sheets, 1.15 for the V2 swings + grab/neck,
  1 for V3 and the idle repaint. The swing squash/stretch is off for Rurik (read as ballooning).
- Walks: new 8-pose walk per sword (contact/down/passing/up x2, far leg darker), ChatGPT
  per-frame repaints of the strut: art/walk8/ (inputs, prompts, raw results in out/),
  tools/walk8/bake-walk8.py -> rurik-ulricOath-walk8.png / rurik-ulric-walk8.png (listed in
  src/data/rurikIdle.js). Re-run tools/greatsword/fire/bake-blade-fire.py after changing them.
- Sound: tools/sfx/make-graveoath-swoosh.py -> assets/audio/sfx/graveoath-swoosh-1..3.wav,
  played on Rurik's swings while he holds Graveoath (ArenaScene attackStart).
- Still the old gold sword on Graveoath sheets: cast, charge, chargeWalk, walkU/D/UD/DD, rolls,
  slash, wrath, finThroat, finImpale, shoulder.

## Street shouts: small medieval lettering, comic font dropped (2026-12-21, not on itch)
Nick: "the comic book font is Fugly, and badly implemented, its big and covers the action". view/ShoutPlate.js now uses the game's own MedievalSharp (Bangers font removed), sizes roughly halved (talk 13, alarm 15, panic 16, threat 17; cry word 1.25x), thinner ink edge + soft shadow, gentler pop/tilt/tremble, "..." lead-in and a shorter stretch (HHEEELP!!!). Shots: /mnt/project-files/comic-shouts/v2-*.jpg.

## Well: only Mira's "SOMEONE HELP!!", plain shout words (2026-12-21, not on itch)
Nick on the letter-by-letter shouts: "horrible, just have the mother say Someone HELP!! nothing else". stage/WellRescue.js cry() now says WELL_LINES.mira once, when the well fight starts; the butcher's and stalker's barks still run (timing, tests) but view/WellRescueView.js draws none of them. view/ShoutPlate.js: no letter animation, no "..." or stretched words, just small MedievalSharp words with an ink edge and a quick fade in (all other street shouts too).

## No kill words on screen (2026-12-21, cloud)
- Nick: "i dont like the game displays the words like critical and skull crushed ect, pointless."
  src/combat/killWords.js lists the hit/kill words (CRITICAL!, SKULL CRUSHED!, DECAPITATED!,
  RIPOSTE!, PARRY!, THROAT CUT!, EXECUTION xN, BURNED!/CRUSHED! ...); ArenaScene.callout drops
  them, so every caller is covered. Shake/sound/gore unchanged. Info words (GO, RUN!, boss
  names, SAVED, super-move names, hints) still show. tests/kill-words-test.js. Don't re-add.
- Remaining call-outs restyled (Nick "improve the look and quality of the remaining words"):
  src/view/CalloutBanner.js. Cinzel 700 in a metal gradient (gold/steel/ember/blood/shadow/ash
  by colour), dark stroke, soft smoked band, gold rule + diamond each side, rise-in, hold by
  length, lift-out; long lines shrink to fit. Not Bangers (that's the villager shouts' face).

## Rurik's size: a big 6'5" man, not a giant (2026-12-22, cloud, not on itch)
Nick: "rurik is a giant now ... a big hero say 6 foot 5". The 12-20 one-size pass matched every
pose to the V3 combo, the biggest art he has. src/data/spriteStrips.js RURIK_SIZE (0.82) now brings
all his poses down together (mid-walk about 155 -> 127 world px; grunt 103, gladiator 126). To
resize him change that one number, not RURIK_SHEET_GROW (that only matches sheets to each other).
Art files untouched, still paint new poses at the V3 / idleHD size. The throat and impale
finishers (RURIK_SIZE_SKIP) stay as they were, lined up with the victim. Walk stride kept at 120.

## Rurik's combo and walk, repainted (22 Dec 2026)
- X X X is one unbroken blade path in the plane of the screen (src/data/rurikCombo.js, swingV4): down in front, ripped back up, then lifted overhead and straight down, north to south. Eight poses per sword, replacing the three V3 strips.
- Grip: Nick's note to ChatGPT was "look up on the internet how a guy holds a sword". Both hands are repainted from longsword photos and old fencing plates: near hand behind the crossguard, far hand by the pommel, handle in line with the blade. Tell ChatGPT to look up real references in every animation prompt.
- Walk: 12 even poses (walk12) on a computed gait, checked against walking plates; he sinks a few pixels onto the landing foot. The stride (WALK_STRIDE in spriteStrips.js) matches the painted step, so boots do not slide.
- Tools: tools/rurik-poses/ (guide.js draws the pose guides, bake-grid.py cuts ChatGPT's 2x2 grids, match-blade.py and glove-hand.py tidy the walk, build-combo-data.py writes the blade lines). Re-run tools/greatsword/fire/bake-blade-fire.py after any ulricOath sheet change.

## Vexa's Bloodtether: chain daggers (23 Dec 2026, cloud)
Nick: "scorpion GET OVER HERE vibes", "not magic an upgraded hero weapon"; name and design (barbed harpoon) are his picks.
- Heavy with nobody in Viper Strike reach but a man 200-460 px ahead throws the hook (src/combat/Bloodtether.js, tuning
  `kit.tether` in characters.js). Once it's in him: attack or nothing drags him onto her other blade, heavy reels her in to
  stab, jump flips her over him (cut from above, lands behind). Bosses, machines and big men (160+ health) can't be
  dragged; she flies to them. Up close heavy is still the Viper Strike. No words on screen for it (Nick's no-kill-words rule).
- Practice yard has a BLOODTETHER lesson (the lesson cap in tutorial-test.js went from 16 to 17 for it).
- Art, all ChatGPT: her poses repainted 9 to a grid (tools/bloodtether/: make-grids.py, process.py, review.py; prompts and
  inputs in art/bloodtether/, her old sheets in art/bloodtether/old/). Painted chain and blade: assets/fx/bloodtether-*.png.
  Select figure and bust: tools/bloodtether/bake-select.py.
- On main 23 Dec 2026; the last 18 poses (grab, rolls, smoke bomb) followed on 24 Dec, so every pose now has the new daggers.

## Pictures load level by level (25 Dec 2026, cloud)
- Boot loads only what the title, select and menus show. ArenaScene.create asks view/packs.js goLoad first; when something
  the level needs isn't in, scenes/LoadingScene.js (BootScene with another list: same painting, logo, bar) lets go of what
  the next level doesn't use, loads and cuts the rest, and starts the arena again with the same data. No caller changed.
- data/levelPacks.js sorts every file into a group by its key and works a level's pack out from its own data. New art still goes
  in BootScene.queueArt. A key nothing there knows loads at boot: safe, but give shared art its prefix in SHARED.
- A foe sent by code, not by the level's data: add him to CODE_FOES. A level's painting drawn on any level: ANYWHERE.
  tests/level-packs-test.js fails if either is forgotten.
- Always kept once loaded ("shared"): effects, gore, common props, people, portraits, castle scenes' art, all sounds, and
  whatever the game bakes at runtime. Test modes on = the castle's art and the first roster are in every pack too.
- Online both machines pass the loading screen at every start and wait for each other there (net/Session.js sayLoaded).
- Foes load two at a time (levelPacks.js loadOrder), each painting let go once cut. view/leanCanvases.js stops Phaser keeping a
  second copy of every canvas texture: don't use texture.getPixel / .data, read the canvas's context.
- Decoded pictures in the rig (full detail): title 21 MB; levels 1-6: 3.4, 3.3, 2.6, 2.7, 2.9, 4.3 GB; training 1.3 GB.

## Round 2: feel and looks (25 Dec 2026, cloud)
Nick picked 1-7, 9, 10, 12, 13, 15, 16, 18 from the round 2 list ("swarm them").
- Feel (`src/config/moveFeel.js`, `src/entities/heroFeel.js`): a chained swing never starts before the last one's active
  frames are done, so fast tapping lands every cut (Rurik does ~90% more damage mashing; enemy health untouched). Push-off,
  slide and planted turn per hero; a small step onto the man in front; a heavy that doesn't kill holds the hero 6 ticks and
  the enemy 18; attack in a roll comes out as `rollSlash`.
- Pad and sound: `config/rumbleFeel.js`, `config/soundFeel.js`, `core/SoundPlace.js` (pan by screen place), `core/MusicFlow.js`
  (calmer between fights, full in them, dips under executions). No licensed drum loop, so no drums layer.
- Loading (`data/levelPacks.js`, `view/packs.js`, `scenes/LoadingScene.js`): boot loads the menus only; each level loads its own.
  Still list new art in BootScene.queueArt; `level-packs-test` says when a level would miss a picture.
- Hit light: `effects/ImpactLayers.js` (thin spark along the cut), `effects/Afterimages.js`, `effects/floorArt.js`.
- Bars: `view/BossBar.js`, `FoeBar.js`, `StyleMeter.js`, `ironBars.js`, all cut from the painted hero bars.
- Level 4's backdrop is one strip baked by `tools/bake-ascent-strip.py` from the painted scenes: change a scene, bake again.
- Climbs: `view/ClimbRelief.js`. Paintings still wanted (the L5 gatehouse first): `docs/art-prompts-round2-levels.md`, `-fx.md`.

## Level 5 gatehouse climb painted (25 Dec 2026, cloud)

- The steps either side of the murder pit are one ChatGPT painting now: `assets/env/gates/climb_gatehouse.png`, cut and laid on the ledges by `tools/cut-gatehouse-climb.py <left> <right>` (raws in project files, `visuals-feel-round2/gatehouse/`). The pit and the planks are drawn by the game as before.
- To paint another climb: put the outline and the style sheet on magenta in front of ChatGPT, ask for each side as its own enlarged picture (twice the sharpness), and no iron rings, which made the steps look like treasure chests.
- Test links on githack now take everything but the page itself from GitHub's raw host, and run `dist/game.js`: run `npm run bundle` before committing, and use the full 40-character commit.

## Level complete screen redone (27 Dec 2026, cloud)

- Nick: the tally "feels much lower quality than the rest of the game ... too much info". It is now one painted board, `src/view/VictoryBoard.js` (HUDScene.showVictory just builds it), on the pause menu's ChatGPT frame (`pause-frame`, already loaded at boot).
- Shows only: title, then TIME / KILLS / EXECUTIONS / SECRETS / SAVED as a count (red if anyone was lost) / DEATHS only if you died, the grade stamp on the right, and one button line (ENTER or MENU on a pad, ESC or VIEW). No name list, no separate NEXT line.
- RankStamp takes `scale` (0.78 on the board); its flat glow disc is gone, cracks are shorter. The S word is OATHKEEPER (was BLOOD AXE).

## Loading screen off the heroes (27 Dec 2026, cloud)

- Nick: the big centred logo "cuts through the center of art". `BootScene.loadingScreen` (Boot and every LoadingScene) now puts the logo where the title does (LOGO_X, 118, 282 wide) and the bar low in the same dark left column.
- Bar is three canvas pictures made at render scale (`loadBarArt`: gold-rimmed trough, molten-gold fill cropped by progress, glowing tip). Text is Cinzel caps with a shadow (LOADING / SHARPENING THE BLADES). Boot sets its camera zoom in loadingScreen now, since it draws in preload.

## The mine's Overseer fixed (27 Dec 2026, cloud, branch claude/project-thread-a0yag4)

- Nick: "he turned into another character, and then when he died he became HUGE". The Overseer is `butcher:overseer` (the Butcher's moves, his own `overseer_*` strips).
- Turning into another man: Rurik's painted throat hold (`data/throatArt.js` PAIR_DRAWN) was picked by `stats.art`, so the Overseer showed the Butcher. Now `pairArtOf` picks it by the sheet the man wears; a look with no painted hold plays the two figures apart. The Overseer has his own hold now (`rurik-ulric(-Oath)-pair-overseer.png`, ChatGPT repaint of the Butcher's with Rurik kept, mapped back cell for cell).
- HUGE when dead: the 9 newer foes' cower strips open on a deep crouch and were sized as if it were him standing (`ref: 0`), so cowering and the dead pose it ends in were ~1.3x too big (x1.15 lying). `COWER_SHARE` in `data/enemyStrips.js` now has all nine (body area matched to the flee cycle).

## Gallows Wood pine: old pale "arrow" wedge removed (1 Jan 2027, cloud, branch claude/project-thread-twhc3c)

- Nick: "this arrow is old art fix" (shot of a flat beige triangle by the felled pine's roots).
- It was the code-drawn notch wedge in `WoodTrapsView.drawNotch`, drawn over the painted pine on every axe blow; once the tree fell it rotated with the trunk and lay on the road pointing up.
- The painted pine (`trap_pine_stump`/`trap_pine_top`) already has its notch and chips painted, so the painted path now draws nothing. Each blow still shakes the tree, throws chips and plays the chop. The code wedge only remains as the fallback when the pine art is missing.
## King's Wrath floor brand repainted + cut to the ground (1 Jan 2027, cloud, branch claude/project-thread-o1e77f)

- Nick: the ground art from Rurik's special "looks stretched and low quality and around ledges it just covers the air and floats".
- Art: `assets/fx/kingswrath-mark.png` is now a ChatGPT painting made wide and low for the side view (1519x373, dark char + glowing cracks + crown, no pale slabs). WrathFX.cracks lays it unsquashed (a round top-down one would still be squashed 0.36).
- Ledges: new `floorStamp` / `floorCover` in `effects/floorArt.js` cut a floor mark to the ground it lies on (Terrain.groundAt within 6 px of the impact's floor, inside the lane), soft edge, as a one-off canvas texture released when the mark fades. Test: tests/floor-stamp-test.js. Other floor marks can use it too.

## Vincent's cage and the winches planted (1 Jan 2027, cloud)

- Nick: Vincent "just floats there, you can walk through his cage"; then the winch room's winches "need to be better PLANTED".
- Cage: solid now (`Stage.solidAt`, `VCAGE_FOOT`: 46 px either side, 12 deep, too tall to jump) while it's shown (Vincent trapped or just freed). The lock is picked from in front of it (the gates test stands there now). Drawn in the Iron Gates' prop light (`lightProp` ironGates 1.12) on a `groundUnder` pool and grit (`NpcView.drawGatewright`, `v.cageGround`).
- Winches: in the level's prop light (`LIT_PROPS`), deeper ground pool that stays full when smashed, and the gate chain runs on up from the painted one to past the view's top (`StageView.winchChain`, links tiled from the painting's own chain, `WINCH_CHAIN`). Smashed, the painting's snapped end now hangs from that chain instead of floating.
## The Reckoning: Vaurath dragged out before the people, then judged (1-2 Jan 2027, cloud; on main 2 Jan, not on itch)

- Nick: "have rurik drag the king out in front of the NPC all gathered around, HIGH quality, then he tells the crimes and a final powerful execution. Hes made an example of".
- Logic: `stage/Sentence.js` RECKON (boss data `sentence.reckon` in stageKeep.js). Beaten, the king is taken to a spot before the throne (at least 260 px): Rurik takes him by the collar, `seize` -> `drag` (backwards, on his knees) -> `fling` (let go with a shove) -> the usual walk/speak/raise/swing. Vexa or Oryn alone: `march` (the king walks ahead of the blade). The music waits until he kneels at the spot.
- Crowd: `Story.gatherAudience` on `reckonStart`: every gathered NPC in the throne room comes in from both ends to a ring slot (AUDIENCE.slots, off the colossus's hands), faces the king, and raises arms when the blow lands (+ layered yells, ArenaScene). `n.showNow` is set so a crowd hidden until the end can be shown from here.
- No coins fly off the King when he dies (Nick 2 Jan): `purse: false` on his boss block, read by stage/Coins.js. His share goes to the level's other coins.
- Light: `Spotlight.crowd(spot)`: the room only goes to 0.6 dark and a wide soft light takes in the ring.
- Art (2 Jan): NO new paintings. Nick rejected the ChatGPT pair pictures ("characters look different and they have weird poses"), so they are gone from the repo. The scene plays shipped poses only: Rurik's neck grip (`neck` strip) stepping backwards with the king's own painted kneel in his fist, then the X X X chop from `swingV5` (SpriteFighterView.reckonFrame). `tools/neck-graveoath.py` put Graveoath in the neck strip in place of the old gold sword, so his normal neck grab shows it too.
- Check: logic-test "keep: THE RECKONING"; headless shots /mnt/project-files/reckoning/shots/.
