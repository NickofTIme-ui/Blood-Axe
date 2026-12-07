// sharpness-audit.mjs - how blown up and how detailed every picture the game draws is, per level
// (docs/art-sharpness-audit.md). Run from the repo root, one level at a time (headless Chromium
// can run out of memory booting; nothing else heavy at the same time):
//   node tools/sharpness-audit.mjs <stage> <sections> <envDir>   e.g. village 7 village
// Writes art/sharpness-audit/<stage>.json: per section, every Image/Sprite/TileSprite with its
// texture, frame size, `mag` (screen px per texture px: 1 = drawn at its own size, 2 = blown up
// twice, blurry) and `score` (mean |laplacian| of its opaque pixels: the heroes are ~85-95).
// No local server: Playwright answers every request from disk (fake host game.local).
import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const root = process.cwd(); const outDir = path.join(root, 'art/sharpness-audit');
const [stage, nsec, theme] = [process.argv[2], +process.argv[3], process.argv[4]];
const ENV = ['village', 'wood', 'mine', 'ascent', 'gates', 'keep', 'gallows'];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.wav': 'audio/wav', '.css': 'text/css', '.woff2': 'font/woff2' };
const browser = await chromium.launch({ args: ['--disable-dev-shm-usage', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname !== 'game.local') return route.abort();
  let name = decodeURIComponent(u.pathname); if (name === '/') name = '/index.html';
  const m = name.match(/^\/assets\/env\/([^/]+)\//);
  if (m && ENV.includes(m[1]) && m[1] !== theme) return route.fulfill({ status: 404, body: '' });
  if (/\.(mp3|ogg|mp4|webm)$/.test(name)) return route.fulfill({ status: 404, body: '' });
  const file = path.join(root, name);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return route.fulfill({ status: 404, body: '' });
  route.fulfill({ status: 200, contentType: types[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file) });
});
await page.addInitScript(() => { const get = document.getElementById.bind(document); document.getElementById = (id) => (id === 'studio-intro' ? null : get(id)); document.addEventListener('DOMContentLoaded', () => document.querySelector('#studio-intro')?.remove()); });
await page.goto('http://game.local/?mute=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.game?.scene?.isActive('Title'), null, { timeout: 400000 });
console.log('booted');
const out = {};
fs.mkdirSync(`${outDir}/shots`, { recursive: true });
for (let s = 0; s < nsec; s++) {
  await page.evaluate(([st, s]) => { const g = window.game; const sc = g.scene.isActive('Arena') ? g.scene.getScene('Arena') : g.scene.getScene('Title'); sc.scene.start('Arena', { mode: 'solo', characterId: 'warrior', stage: st, section: s, testPreview: true }); }, [stage, s]);
  await page.waitForTimeout(9000);
  const rows = await page.evaluate(() => {
    const a = window.game.scene.getScene('Arena'); const res = [];
    const zoom = a.cameras.main.zoom;
    const walk = (list, ps) => { for (const o of list) {
      if (o.list) { walk(o.list, ps * Math.abs(o.scaleX ?? 1)); continue; }
      if (!o.texture || !o.frame || o.texture.key === '__DEFAULT' || o.texture.key === '__MISSING') continue;
      if (o.visible === false || o.alpha === 0) continue;
      let mag = Math.abs(o.scaleX) * ps * zoom;
      if (o.type === 'TileSprite') mag *= Math.abs(o.tileScaleX ?? 1);
      const src = o.texture.source?.[0]; const img = src?.image;
      res.push({ key: o.texture.key, frame: String(o.frame.name), fw: o.frame.cutWidth, fh: o.frame.cutHeight, mag: +mag.toFixed(3), type: o.type, url: img?.src ? img.src.replace('http://game.local/', '') : (img?.tagName ?? ''), dispH: +(o.frame.cutHeight * mag).toFixed(0) });
    } };
    walk(a.children.list, 1);
    // detail score per unique texture frame (mean |laplacian| of grey over fully opaque px, native res)
    window.__scores = window.__scores || {};
    const c = document.createElement('canvas'); const ctx = c.getContext('2d', { willReadFrequently: true });
    for (const r of res) {
      const id = r.key + '|' + r.frame; if (id in window.__scores || r.dispH < 50 || r.type === 'Text') continue;
      try {
        const fr = a.textures.getFrame(r.key, r.frame === '__BASE' ? undefined : r.frame); const img = fr.source.image;
        let w = fr.cutWidth, h = fr.cutHeight, sx = fr.cutX, sy = fr.cutY;
        if (w * h > 1200 * 1200) { sx += Math.max(0, (w - 1200) >> 1); sy += Math.max(0, (h - 1200) >> 1); w = Math.min(w, 1200); h = Math.min(h, 1200); }
        c.width = w; c.height = h; ctx.clearRect(0, 0, w, h); ctx.drawImage(img, sx, sy, w, h, 0, 0, w, h);
        const d = ctx.getImageData(0, 0, w, h).data; let sum = 0, n = 0;
        const g = (i) => (d[i] + d[i + 1] + d[i + 2]) / 3;
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4; if (d[i + 3] < 251 || d[i - 1] < 251 || d[i + 7] < 251 || d[i - w * 4 + 3] < 251 || d[i + w * 4 + 3] < 251) continue;
          sum += Math.abs(4 * g(i) - g(i - 4) - g(i + 4) - g(i - w * 4) - g(i + w * 4)); n++;
        }
        window.__scores[id] = n > 200 ? +(sum / n).toFixed(1) : null;
      } catch (e) { window.__scores[id] = 'err'; }
    }
    for (const r of res) r.score = window.__scores[r.key + '|' + r.frame] ?? null;
    return res;
  });
  out[s] = rows; console.log('section', s, rows.length);
  await page.screenshot({ path: `${outDir}/shots/${stage}-${s}.png` });
}
fs.writeFileSync(`${outDir}/${stage}.json`, JSON.stringify(out));
await browser.close();
