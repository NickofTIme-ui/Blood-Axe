// ViewCull.js — Only what the camera can see goes to the graphics card. View only.
//
// The engine draws every picture in the scene on every frame, wherever it is. A level is nine
// screens long, so most of that work was for things far off to one side: with the lane dressed
// as thickly as it is now (1,500 pictures in Gallows Wood) it was the biggest cost of a frame.
// Pictures, sprites, text and repeating strips are left out when no part of them can reach the
// screen, however they're turned or scaled. Everything else (drawn shapes, containers, emitters)
// has no size to go by and is always drawn, unless it carries a `span` [left, right] of its own. ?nocull in the address turns it off (to compare).

const SIZED = new Set(['Image', 'Sprite', 'Text', 'TileSprite']);

// Can any part of `o` be inside the camera's view, `mx, my` its middle, `hw, hh` half its size?
// (turned any way round, its far corner is never further off than its two sides laid end to end)
export function inView(o, sx, sy, mx, my, hw, hh) {
  const ox = Math.abs(o.displayOriginX); const oy = Math.abs(o.displayOriginY);
  const reach = (ox + o.width) * Math.abs(o.scaleX) + (oy + o.height) * Math.abs(o.scaleY) + 8;
  // (a layer that scrolls at its own pace sits that much away from where it says it is)
  const x = o.x + sx * (1 - o.scrollFactorX) - mx;
  const y = o.y + sy * (1 - o.scrollFactorY) - my;
  return x < hw + reach && x > -hw - reach && y < hh + reach && y > -hh - reach;
}

export function cullToView(scene) {
  if (new URLSearchParams(location.search).has('nocull')) return;
  const cams = scene.cameras;
  const out = [];
  cams.getVisibleChildren = (children, cam) => {
    out.length = 0;
    const sx = cam.scrollX; const sy = cam.scrollY;
    const hw = cam.width / 2 / cam.zoomX; const hh = cam.height / 2 / cam.zoomY;
    // (the view turns and grows about the camera's origin: its middle unless someone moved it)
    const plain = cam.originX === 0.5 && cam.originY === 0.5 && !cam.rotation;
    const mx = sx + cam.width / 2; const my = sy + cam.height / 2;
    for (const o of children) {
      if (!o.willRender(cam)) continue;
      if (plain && SIZED.has(o.type) && !inView(o, sx, sy, mx, my, hw + 24, hh + 24)) continue;
      if (plain && o.span && (o.span[0] > mx + hw + 24 || o.span[1] < mx - hw - 24)) continue; // (a shape that says where it is)
      out.push(o);
    }
    return out;
  };
}
