# Art sharpness audit (7 December 2026)

Nick: "this art has become very blurry, the lamp post, the cart ... as we move forward some
things get blurry. Scan the whole game: anything blurry or less detailed needs to be brought up
to the same quality as the main characters are now." Then: "blurry horses" (the convoy team).

## How it was measured

`tools/sharpness-audit.mjs` boots the real game in headless Chromium (no server: Playwright
answers every request from disk), opens every section of all six levels, and records every
Image / Sprite / TileSprite on screen:

- **mag**: screen pixels per texture pixel (canvas is 1920x1080, the camera zooms 2x). 1.0 = drawn
  at its own size. Above ~1.15 the picture is being blown up and goes soft. The heroes are 1.03-1.07.
- **score**: mean |laplacian| over the picture's opaque pixels (the edge-detail score of
  `tools/sharpen-vexa-oryn-hd.py`). The heroes measure 85-95. Smoke, fog, water and snow are
  low by nature, so the score only means something next to mag and a look at the thing.

Headless Chromium needs ~14 GB to boot the game; with 16 GB it crashes now and then. An 8 GB
swap file fixed it (`fallocate -l 8G f; mkswap f; swapon f`). Run one level at a time.

## What made things blurry

1. **Painted small, drawn big.** The ChatGPT prop sheets (`assets/env/props2/*.png`) are only
   1024x683 for 8-12 objects. The lamp-post-and-hay-cart frames were 256x340 and drawn 580 px
   tall (mag 1.71); the market stall 276 px drawn 300.
2. **Cut down, then blown up.** The convoy horses' strip had them only ~160 px tall; the cut
   (`height: 300`) and `HORSE.scale 0.72` put them on screen at ~2x.
3. **Backdrops stretched past their pixels**: Black Keep halls (1024 px tall drawn 1520 = 1.48x;
   root/spire 1.72x), the throne room (1.83x), Iron Gates inner wall (1.38x), the mine's tunnel
   mouth (1.24x), the ford stream (1.51x), the village roof gap (1.17x) and longhall (1.13x), floor
   cracks/ash (1.2-1.75x), the stable master (1.97x).
4. **Pixel-art cuts blown up**: the fire grates were cut 60 px tall with NEAREST filtering and
   drawn ~155 (mag 2.6), so blocky.
5. **Soft paint.** The painted villagers, prisoners, folk, hounds score 20-55 against the heroes'
   85-95 even at mag 1.0.

## What was done

- **AI upscale (Real-ESRGAN anime 6B, run on CPU with onnxruntime)**: `tools/esrgan-pth2onnx.py`
  makes the ONNX model from the published .pth (torch can't be installed in the cloud box);
  `tools/esrgan-upscale.py in out --scale N` upscales 4x and resizes to N. No new art painted:
  the same pictures with real edges instead of interpolation blur.
- Props: all eight props2 object sheets 2x (`res: 2` in `view/propArt.js`, so every cut keeps its
  old size, only sharper); the stall, rack, trestle, handcart and the lamp/cart frames are also cut
  bigger (`hd`), safe because they are drawn to a fitted size, not a fixed scale.
- Horses: strip upscaled 3x, laid out 4x2 (under 4096 px wide), cut at 600 (`columns/rows` and the
  new `outCols` in `view/stripImporter.js importFxStrip`), `HORSE.scale` 0.72 -> 0.36.
- Backdrops (drawn by size, so just bigger files): keep `tile_hall/cells/forge` 1.5x,
  `tile_root/spire` 1.75x, `throne_hall` 1.85x; gates `inner_wall` 1.4x; mine `tunnel_mouth`
  1.25x; wood `water_stream` 1.5x; village `roof_gap`, `longhall` 1.2x; village floor ash/bits
  1.75x, cracks 1.5x; ascent floor snow/scree/cracks 1.75x.
- Stable master: 2x, frames 676x480 in a 4x2 sheet, drawn at half (`StableMasterView SHEET_RES`).
- Fire grates: cut smooth at 170 px from `props.png` (`GRATE_HD` in `view/propSheet.js`).
- Every painted NPC / animal sheet (`SPRITE_SHEETS` in `data/levelArt.js`) gets an alpha-weighted
  unsharp mask when it's cut (`sharpenSheet` in `view/levelArt.js`, amount 0.9, radius 1.2), the
  same treatment the heroes got. Bolts and the shock wave are left alone; `sharpen: 0` opts out.

Before/after shots: project files `art-sharpness/`.

## Still soft (next pass)

| what | where | mag / score | why not now |
|---|---|---|---|
| Gladiator react pose, butcher react/special, wagonmaster | levels 1, 2, 6 | 1.3-1.76 | enemy strips are cut into fixed 416x480 frames (`FRAME` in stripImporter) for every enemy, so big men are blown up. Needs a per-enemy frame size in the strip pipeline |
| Other enemies (grunt, stalker, penitent) | all | 1.15-1.26 | same |
| Iron Gates drop-gate / lintel sheared pieces | level 5 | 2.0 | cut from their painting at world size; cut at 2x |
| Level 4 scene paintings (road, refuge, camp, pass, battery) | level 4 | 1.0 / 14-28 | drawn 1:1 but painted soft; a 1x AI-enhance (upscale 4x, back down) would add crispness |
| Mine chasm paintings, ascent gorge | levels 3, 4 | 0.8-1.1 / 6-11 | mostly dark/misty, low priority |
| Hanged men far off (14x35 px) | level 2 | 4.8 | tiny dark silhouettes, intentional |
| Mist, fog, smoke columns | everywhere | 2-8 | soft on purpose |

Re-run the audit after any new art: `node tools/sharpness-audit.mjs village 7 village` (repo root),
then sort the JSON by `mag`.
