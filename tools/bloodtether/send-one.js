// One grid to ChatGPT (paste into a fresh chatgpt.com tab in Chrome, after setting K).
// The prompt is read from localStorage '__btP' (art/bloodtether/prompt.txt). When the picture is
// there, run window.__dl(K): it lands in Downloads as bt-<K>.png.
const K = window.__k || 'v20';
const sl = ms => new Promise(r => setTimeout(r, ms));
const base = 'https://raw.githubusercontent.com/NickofTIme-ui/Blood-Axe/claude/project-thread-moko33/art/bloodtether/';
const load = async (u, n) => { const i = await new Promise((r, j) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => r(im); im.onerror = j; im.src = u; }); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return new File([await new Promise(r => c.toBlob(r, 'image/png'))], n, { type: 'image/png' }); };
const dt = new DataTransfer();
dt.items.add(await load(base + 'grid-in/' + K + '.png?v=3', 'frame.png'));
dt.items.add(await load(base + 'reference.png?v=1', 'bloodtether.png'));
const t = [...document.querySelectorAll('input[type=file]')].filter(x => (x.accept || '').includes('image') && x.multiple).pop();
t.files = dt.files; t.dispatchEvent(new Event('change', { bubbles: true }));
await sl(9000);
const ed = [...document.querySelectorAll('[contenteditable="true"]')].find(e => e.offsetWidth > 0);
ed.focus(); document.execCommand('insertText', false, localStorage.getItem('__btP'));
await sl(2000);
window.__dl = async k => { const im = [...document.querySelectorAll('main img')].filter(x => (x.alt || '').startsWith('Generated image') && x.naturalWidth > 900).pop(); if (!im) return 'none'; const a = document.createElement('a'); a.href = URL.createObjectURL(await (await fetch(im.src)).blob()); a.download = 'bt-' + k + '.png'; document.body.appendChild(a); a.click(); a.remove(); return 'ok'; };
const imgs = [...document.querySelectorAll('form img')].filter(x => x.offsetWidth > 0).length;
const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Send' && x.offsetWidth > 0 && !x.disabled);
if (b) b.click();
await sl(5000);
JSON.stringify([K, imgs, !!b, location.pathname])
