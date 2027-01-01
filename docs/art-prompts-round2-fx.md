# Hits and effects (round 2, "fx"): ALL FIVE PAINTED 2027-01-01

Painted by ChatGPT (raws art/hit-fx/), cut by tools/cut-hit-fx.py, all in the game. The rest of this
note is the brief they were painted from.

What was swapped already uses painted pictures that were in the game. These are the shapes still
drawn by code because nothing painted fits. Save each file under the name given: the first two are
wired and take over by themselves as soon as the file is there.

For every prompt: painted, high-detail dark fantasy pixel-art look of the style reference, no
text, no border, nothing else in the picture. Flat pure magenta background (#FF00FF) with hard
clean edges, unless the prompt says pure black (light effects: black becomes see-through). After
cutting, the file in assets/fx/ must be a see-through PNG.

## 1. Aim line (WIRED: view/GatesFoesView.js `beam`)
- Now: two flat red lines while the arbalest man aims, one pale line for the bowman.
- Save as `assets/fx/aim-line.png`, 1536 x 96, see-through. Style reference: `assets/fx/blade-flame-strip.png`.
- Prompt: "A long, perfectly straight, thin beam of light seen exactly side on, running the whole
  width of a 1536 x 96 picture, on a pure black background. White and pale grey only (it is tinted
  red in the game). It starts at the left edge as a bright, slightly ragged glint about 40 px tall,
  narrows within the first tenth to an even bright core about 10 px thick with a soft glow round it
  and a few tiny drifting sparks, and tapers to nothing at the right edge. The core is unbroken and
  even: it is a warning the player must read at a glance. No arrowhead, no smoke, no lens flare."

## 2. Blade point out of a man's back (WIRED: scenes/ArenaScene.js `impaleFX`)
- Now: a few flat grey and red triangles, 30 px long, when Rurik's power thrust runs a man through.
- Save as `assets/fx/impale-tip.png`, 384 x 96, see-through, the point at the right edge, the cut
  end at the left edge, the blade's middle line at half height. Style reference:
  `assets/sprites/heroes-hd/rurik-ulricOath-swingV5.png` (his sword).
- Prompt: "The last third of a broad medieval longsword blade seen exactly side on, pointing right,
  standing out of a wound that is itself not shown. Heavy grey steel, shallow fuller, nicked edges,
  a sharp point at the right edge of the picture. The first half at the left is thick with fresh dark red
  blood running along the fuller and hanging in two or three drips below, thinning to streaks and
  clean steel near the point. The left end is cut off straight. Painted in the style of the reference
  sword. No hand, no handle, no body. 384 x 96, flat pure magenta background."

## 3. Dust ring off the floor (not wired; painted puffs from the guard sheet stand in)
- Now: single painted puffs driven outward (effects/floorArt.js `dustRing`). It reads, but a strip
  would be fuller.
- Save as `assets/fx/dust-ring-strip.png`, six frames in one row, 512 x 160 each. Style reference:
  `assets/env/props2/fx_strips.png` (bottom row).
- Prompt: "Six frames in one row of a ring of dust blown out flat along stone ground by a heavy
  blow, seen from the side and slightly above, so the ring is a wide low oval. Frame 1: small, thick
  and bright in the middle. Frames 2 to 4: the ring races outward, its middle empty, thick billowing
  tan dust at the rim with small stone chips. Frames 5 and 6: thin and torn, almost gone. Same
  centre and same ground line in every frame. Empty middle, never a filled cloud. 3072 x 160,
  flat pure magenta background."

## 4. Shock ring in the air (not wired)
- Now: `gfx-ring` in view/GuardFX.js, a brushed crescent made in code (boot, shoulder smash, big cuts).
- Save as `assets/fx/shock-crescent.png`, 480 x 480. Style reference: `assets/fx/mage-force-strip.png`.
- Prompt: "One thin crescent of torn air thrown off a heavy blow travelling right, seen side on, on
  a pure black background. White and very pale warm grey only. Thickest at the right, feathering
  into broken brush strokes as it curls back over the top and bottom, open at the left. The middle
  is completely empty. No glow in the centre, no sparks, no star. 480 x 480."

## 5. Hakon's burning sword arc (not wired)
- Now: three curved lines, orange, gold and white (view/KingView.js `arcs`).
- Save as `assets/fx/hakon-arc.png`, 1024 x 512. Style reference: `assets/fx/smear/smear-gold.png`.
- Prompt: "The trail of fire left by a great sword swung overhead from behind to low in front, seen
  side on: one half-circle sweep from upper left, over the top, down to lower right. White-gold along
  the outer edge, orange body, torn red-orange tongues trailing inward, a few embers. Bright and
  thick at the lower right end, fading to nothing at the upper left. The inside of the arc is empty.
  No sword, no man. 1024 x 512, flat pure magenta background."
