// climb-guides.mjs: draws the outline each climb's painting must keep to (the stages' `climbs`),
// from the live level data: node tools/climb-guides.mjs <folder>. Needs playwright (PLAYWRIGHT_FROM: a folder to find it from). One PNG per
// climb, the size the painting is asked for, magenta where the backdrop must show through.
import { createRequire } from 'node:module';
import path from 'node:path';
import { STAGE_MINE } from '../src/data/stageMine.js';
import { STAGE_GATES } from '../src/data/stageGates.js';

const out = path.resolve(process.argv[2] ?? '.');
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');
const BACK = 250; const FRONT = 530; // (the lane's real edges: stage/Stage.js LANE_TOP, SETTINGS.world.floorBottom)
const browser = await chromium.launch();
for (const stage of [STAGE_MINE, STAGE_GATES]) for (const c of stage.climbs) {
  const k = 1536 / (c.x1 - c.x0) * (c.x1 - c.x0 < 700 ? 2 / 3 : 1); // (px of guide to one of the world)
  const W = Math.round((c.x1 - c.x0) * k); const H = Math.round((c.y1 - c.y0) * k);
  const X = (x) => (x - c.x0) * k; const Y = (y) => (y - c.y0) * k;
  const rect = (x0, y0, x1, y1, fill, more = '') => `<rect x="${X(x0)}" y="${Y(y0)}" width="${(x1 - x0) * k}" height="${(y1 - y0) * k}" fill="${fill}" ${more}/>`;
  const text = (x, y, t, s = 15) => `<text x="${X(x)}" y="${Y(y)}" font-size="${s}" font-family="sans-serif" font-weight="700" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" text-anchor="middle">${t}</text>`;
  const z = (d) => [d.z0 === 282 ? BACK : d.z0, d.z1 === 520 ? FRONT : d.z1];
  let g = '';
  const inside = stage.terrain.filter((d) => d.x0 >= c.x0 && d.x1 <= c.x1);
  for (const d of inside.filter((q) => q.kind === 'pit')) g += rect(d.x0, 232, d.x1, c.y1, '#060608') + text((d.x0 + d.x1) / 2, 560, 'DROP: BLACK');
  for (const d of inside.filter((q) => (q.kind ?? 'block') === 'block' && !q.tag).sort((a, b) => z(a)[1] - z(b)[1] || a.x0 - b.x0)) {
    const [z0, z1] = z(d); const mid = (d.x0 + d.x1) / 2;
    g += rect(d.x0, z0 - d.top, d.x1, z1 - d.top, '#c9a26a', 'stroke="#fff" stroke-width="2"') + rect(d.x0, z1 - d.top, d.x1, Math.min(c.y1, z1 + 14), '#4a4f5c', 'stroke="#fff" stroke-width="2"');
    g += text(mid, (z0 + z1) / 2 - d.top, d.x1 - d.x0 < 70 ? 'TOP' : `TOP +${d.top}`, 14) + text(mid, (z1 - d.top + z1) / 2 + 8, 'FACE', 14);
  }
  for (const d of inside.filter((q) => q.kind === 'crumble' || q.kind === 'lift')) g += rect(d.x0, d.z0 - d.top, d.x1, d.z1 - d.top, 'none', 'stroke="#40e0ff" stroke-width="3" stroke-dasharray="9 7"') + text((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2 - d.top, d.kind === 'lift' ? 'lift' : 'plank', 13);
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(`<body style="margin:0;background:#ff00ff"><svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${g}</svg>`);
  await page.screenshot({ path: path.join(out, `${c.art}-guide.png`) }); await page.close();
  console.log(c.art, `${W}x${H}`, `world ${c.x1 - c.x0}x${c.y1 - c.y0}`);
}
await browser.close();
