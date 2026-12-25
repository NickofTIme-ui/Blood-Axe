# THE TRAINING YARD: painted backdrop (ChatGPT)

Nick, 2026-12-25: "the art for the tutorial level hurts my eyes". The yard borrowed the
Oath Road's red hell sky and blood-tiled floor; a stopgap drains and dims it
(stagePractice.js `calm`). This picture replaces it.

Where it goes: `assets/env/yard/backdrop.png`, loaded in BootScene as `yard-backdrop`
(add the `this.load.image` line when the file lands). ArenaScene.drawOwnBackdrop draws it,
opaque, from the top of the screen to the floor's far edge, sliding at 0.3 of the camera
and tiling sideways. The floor stays the Iron Gates' plain yard paving (`g-yard`).

Check before shipping: as sharp and detailed as the level paintings (Nick's sharpness
rule), edges tile, nothing red-hot or busy, the bottom fifth plain and dark.

## Prompt

Create an image: a wide panoramic 3:1 side-view background for a 2D side-scrolling
medieval beat 'em up, in a detailed hand-painted dark-fantasy pixel-art style (crisp,
sharp, like a high-end 16-bit arcade backdrop). Look up how real medieval castle training
yards (tiltyards, pell posts, quintains, weapon racks) looked before painting. Scene: a
calm castle TRAINING YARD in soft late-afternoon light. Muted, gentle, easy-on-the-eyes
palette: warm greys, soft browns, dusty greens, pale blue-grey sky with soft light clouds.
NO red sky, NO fire, NO blood, low contrast, nothing busy or flashing. Seen straight from
the side: a low weathered stone curtain wall with a wooden walkway, a few wooden weapon
racks with practice swords and shields, two straw training dummies on posts, a couple of
hanging cloth banners in muted deep blue, an archery target, a barrel, a leafy tree, and
castle towers further back. The bottom 20% is the foot of the wall meeting packed dirt,
kept plain and dark so a separate floor can sit in front. Evenly spaced, nothing stacked
on anything else, no characters, no text. Left and right edges must match so it tiles.
