# Climb paintings (level 3 and level 5): ChatGPT prompts

Status: optional. The ledges are drawn today from the levels' own floors and rock (src/view/ClimbRelief.js).
One painting per climb would still beat that: a drawn ledge can't have its stones run on from top to face.
The game picks each file up by itself when it is saved; without it nothing changes.

Attach to every prompt, in this order:
1. the outline: `/mnt/project-files/visuals-feel-round2/climb-guides/<art>-guide.png`
2. how it looks now: `/mnt/project-files/visuals-feel-round2/climb-guides/<art>-now.jpg`
3. the style: the file named in the prompt

The outline's edges are where the player's feet land and fall, so they must not move. The painting is laid over
an exact rectangle of the level; ask for the outline's own size and shape, and do not crop or pad the result.
Outlines are redrawn from the level data with `node tools/climb-guides.mjs <folder>`.

| save as | size asked for | world rectangle (x, y) | must line up with |
|---|---|---|---|
| assets/env/mine/climb_shaft.png | 1536x768 (2:1) | 2880-3960, 40-580 | tops +70 at x 3000-3200, +140 at 3200-3420 and 3620-3760, +200 at 3540-3650 (back only), +70 at 3760-3840; drop 3420-3620 |
| assets/env/mine/climb_spur.png | 1024x1024 (1:1) | 7980-8520, 40-580 | tops +60 at 8100-8180 and 8330-8400, +130 at 8180-8330 |
| assets/env/mine/climb_gallery.png | 1536x658 (7:3) | 8640-9900, 40-580 | tops +70 at 8780-8870, +140 at 8870-9000, pillars +140 at 9050-9110 and 9275-9335, +140 at 9500-9640, +70 at 9640-9740; drop 9000-9520 |
| assets/env/gates/climb_gatehouse.png | 1536x619 (about 5:2) | 1630-2970, 40-580 | tops +70 at 1750-1950, +140 at 1950-2150 and 2360-2700, +70 at 2700-2850; drop 2150-2360 |

If the tool only gives 1536x1024, ask for the outline centred in it with plain magenta above and below, then crop
back to the outline's shape before saving.

## 1. climb_shaft.png (style: assets/env/mine/surf_rock_front.png and ground_shaft.jpg)

> Paint over the first image. It is an outline for one piece of scenery in a dark medieval 2D side-scrolling fighting game, seen from the front and a little above. Keep every edge in it exactly where it is, to the pixel: same size, same framing. Replace the flat colours with painting in the style of the third image (detailed, gritty, realistic dark-fantasy game art, crisp ink-dark shadows, warm torchlight from above left). The second image shows how the place looks now.
> TAN areas marked TOP are flat ground men walk on, seen from slightly above: worn mine planking and trodden dirt over rock, planks running left to right, lying down flat and getting smaller toward the back. They must read as floor, not as a wall. GREY areas marked FACE are the vertical rock faces below each floor's front edge: black rock in broken layers with real depth, ledges and cracks, shored with squared pit props, a crossbeam, iron bands and one coil of rope; deep shadow just under each lip. The front lip of every floor is one ragged line of broken stone and split plank ends catching the torchlight, and the stones run on unbroken from the floor over the lip into the face. Where a floor ends beside a lower one, show a short broken rock edge and the shadow it throws on the lower floor. The BLACK area is a mine shaft: its back wall shows faintly near the top (rock, old ladder, chain) and goes to pure black by half way down.
> Leave out the dashed blue boxes (planks and a lift that move, added by the game) and all lettering. No people, no loose barrels or crates, no lamps, no text. Everything that is magenta stays flat pure #FF00FF with a clean, irregular rock edge against it, no glow and no soft halo. Loose rubble may spill a little into the magenta at the foot, left and right only.

## 2. climb_spur.png (style: assets/env/mine/surf_rock_front.png and ground_collapse.jpg)

> Paint over the first image. It is an outline for one piece of scenery in a dark medieval 2D side-scrolling fighting game, seen from the front and a little above. Keep every edge in it exactly where it is, to the pixel: same size, same framing. Replace the flat colours with painting in the style of the third image (detailed, gritty, realistic dark-fantasy game art, warm torchlight from above left). The second image shows how the place looks now.
> This is a spur of rock left standing across a collapsed mine tunnel: one mass, a high middle with a lower shoulder on each side. TAN areas marked TOP are ground men walk on, seen from slightly above: trodden dirt, broken stone and splintered timber lying flat, smaller toward the back; floor, not wall. GREY areas marked FACE are the drop at the front of each: black layered rock, cracks glinting faintly blue with ore, one snapped pit prop wedged under the middle. One ragged stone lip runs along each front edge and the same stones carry on down the face. Shadow under every lip, and where the high middle stands over a shoulder it throws its shadow on it.
> No lettering, no people, no lamps. Everything magenta stays flat pure #FF00FF with a clean irregular rock edge, no halo. A little rubble may spill into the magenta at the foot, left and right.

## 3. climb_gallery.png (style: assets/env/mine/pillar.png and chasm_wide.png)

> Paint over the first image. It is an outline for one long piece of scenery in a dark medieval 2D side-scrolling fighting game, seen from the front and a little above. Keep every edge in it exactly where it is, to the pixel: same size, same framing. Replace the flat colours with painting in the style of the third image (detailed, gritty, realistic dark-fantasy game art, warm orange torchlight from above, cold black below). The second image shows how the place looks now.
> It is an old mine gallery whose floor has fallen in. Left and right, steps of rock lead up to the gallery; in the black gap two thin pillars of rock still stand. TAN areas marked TOP are ground men walk on, seen from slightly above: broken stone and dirt with a few old boards, lying flat. The two pillar tops are small and must be bright and easy to see. GREY areas marked FACE are the rock below: black, layered, timber-braced and banded with iron; the pillars taper a little as they go down and vanish into black. The BLACK area is the drop: torn floor edges, hanging root and snapped beams along its back rim, then pure black. Nothing in the black may look like something you could stand on.
> Leave out the dashed blue boxes (planks added by the game) and all lettering. No people, no lamps, no text. Everything magenta stays flat pure #FF00FF, clean irregular edge, no halo.

## 4. climb_gatehouse.png (DONE 25 Dec 2026) (style: assets/env/gates/surf_rock_front.png and ground.png)

> Paint over the first image. It is an outline for one piece of scenery in a dark medieval 2D side-scrolling fighting game, seen from the front and a little above. Keep every edge in it exactly where it is, to the pixel: same size, same framing. Replace the flat colours with painting in the style of the third image (detailed, gritty, realistic dark-fantasy game art, soot-stained stone, dull orange firelight from the left). The second image shows how the place looks now.
> These are the raised platforms inside a castle gatehouse, broken open by a siege, with a murder pit between them. TAN areas marked TOP are paved stone floors men walk on, seen from slightly above: big worn flagstones with dirt in the joints, lying flat and getting smaller toward the back; they must read as floor, not wall. GREY areas marked FACE are the masonry below each floor's front edge: heavy dressed blocks in stepped courses, a projecting stone course half way down, two worn buttresses, an iron ring with a short hanging chain, soot and rust streaks. A broken coping of real stones runs along every front edge, lit on top and dark beneath, and turns the corner where a floor ends beside a lower one. The BLACK area is the pit: a stone shaft, its first few courses just visible, then pure black.
> Leave out the dashed blue boxes (planks added by the game) and all lettering. No people, no torches, no banners. Everything magenta stays flat pure #FF00FF, clean irregular stone edge, no halo. A little fallen stone may spill into the magenta at the foot, left and right.
