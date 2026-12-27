// flailCut.js — Takes a painted flail (a spiked ball on a chain) OUT of a strip's poses at
// boot, so the game can swing a real one instead (view/FlailSim.js).
//
// Nick 2026-12-25 (the Iron Penitent): "the chain guy has black between his chain, could
// his chain be completely physics based and not static art?" The painted chain left black
// background shut in between its links and his body (the cut-out only clears black it can
// reach from the sheet's edges), and it never moved.
//
// How a pose's flail is found, with no hand marking: the chain is the only long THIN run of
// him, and the ball the only round lump on the end of one.
//   1. open his shape: keep only what a disc `r` wide fits inside (the body, the ball),
//   2. the ball: a round piece left on its own, the right size for a ball,
//   3. the chain: everything thin joined to the ball, followed up to his fist,
//   4. both come off the picture, with any black the chain shut in against him,
//   5. noted for the pose: his fist (where the chain went into it) and the ball (centre,
//      radius), so the real one can hang from that fist and swing to where it was painted.
// A pose where the ball touches him (no round piece on its own) keeps its painted flail.

const SQ2 = Math.SQRT2;

// The ball as painted on its own (the flail's sprite: data/flails.js), to look for it by: set
// at boot before the strips are cut. { data (RGBA), w, h, cx, cy, r: the sphere's centre and
// radius, spikes not counted }
const TEMPLATES = {};
export function setFlailTemplate(key, t) { TEMPLATES[key] = t; }

// The template shrunk to a sphere radius of `R` px, as grey (0 where it's clear), and its
// own mean and spread, for matching on a grid `q` px apart.
function shrinkTemplate(t, R, q) {
  const k = R / t.r / q; // (template px -> grid px)
  const half = Math.ceil(t.r * 1.6 * k);
  const n = half * 2 + 1;
  const g = new Float32Array(n * n);
  for (let v = 0; v < n; v++) {
    for (let u = 0; u < n; u++) {
      // box-sample the template over this grid cell
      let sum = 0; let cnt = 0;
      const x0 = t.cx + (u - half - 0.5) / k; const y0 = t.cy + (v - half - 0.5) / k;
      const st = Math.max(1, Math.floor(1 / k / 3));
      for (let y = y0; y < y0 + 1 / k; y += st) {
        for (let x = x0; x < x0 + 1 / k; x += st) {
          const xi = Math.round(x); const yi = Math.round(y);
          cnt++;
          if (xi < 0 || yi < 0 || xi >= t.w || yi >= t.h) continue;
          const o = (yi * t.w + xi) * 4;
          sum += (t.data[o] * 0.3 + t.data[o + 1] * 0.59 + t.data[o + 2] * 0.11) * t.data[o + 3] / 255;
        }
      }
      g[v * n + u] = cnt ? sum / cnt : 0;
    }
  }
  let m = 0; for (const x of g) m += x; m /= g.length;
  let sd = 0; for (let i = 0; i < g.length; i++) { g[i] -= m; sd += g[i] * g[i]; }
  return { g, n, half, sd: Math.sqrt(sd) };
}


// distance (chamfer, ~px) from every pixel to the nearest pixel where `seed` is false
function distanceIn(seed, w, h) {
  const D = new Float32Array(w * h);
  const BIG = 1e6;
  for (let i = 0; i < w * h; i++) D[i] = seed[i] ? BIG : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!D[i]) continue;
      let v = D[i];
      v = Math.min(v, x > 0 ? D[i - 1] + 1 : 1, y > 0 ? D[i - w] + 1 : 1);
      v = Math.min(v, x > 0 && y > 0 ? D[i - w - 1] + SQ2 : SQ2, x < w - 1 && y > 0 ? D[i - w + 1] + SQ2 : SQ2);
      D[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!D[i]) continue;
      let v = D[i];
      v = Math.min(v, x < w - 1 ? D[i + 1] + 1 : 1, y < h - 1 ? D[i + w] + 1 : 1);
      v = Math.min(v, x < w - 1 && y < h - 1 ? D[i + w + 1] + SQ2 : SQ2, x > 0 && y < h - 1 ? D[i + w - 1] + SQ2 : SQ2);
      D[i] = v;
    }
  }
  return D;
}

// 4-connected pieces of `m`: [label array, sizes]
function pieces(m, w, h) {
  const id = new Int32Array(w * h);
  const sizes = [0];
  const stack = [];
  for (let i = 0; i < w * h; i++) {
    if (!m[i] || id[i]) continue;
    const n = sizes.length; sizes.push(0);
    id[i] = n; stack.push(i);
    while (stack.length) {
      const q = stack.pop(); const x = q % w; sizes[n]++;
      if (x > 0 && m[q - 1] && !id[q - 1]) { id[q - 1] = n; stack.push(q - 1); }
      if (x < w - 1 && m[q + 1] && !id[q + 1]) { id[q + 1] = n; stack.push(q + 1); }
      if (q >= w && m[q - w] && !id[q - w]) { id[q - w] = n; stack.push(q - w); }
      if (q < w * (h - 1) && m[q + w] && !id[q + w]) { id[q + w] = n; stack.push(q + w); }
    }
  }
  return [id, sizes];
}

// owner: figure number per sheet pixel (stripImporter.splitFigures); d: the sheet's RGBA;
// figs: [{ i, x0, x1, y0, y1 }]; stand: a standing man's height on this sheet (px);
// level: how dark counts as background. Pixels of a flail are set to owner 0.
// Returns, per figure, null or { hand: [x, y] | null, ball: [x, y, r], len, img: { canvas,
// x, y } } in sheet px.
export function cutFlails(owner, d, W, H, figs, stand, level = 14, opt = {}) {
  const r = opt.thin ?? Math.max(4, stand * 0.03);       // half the widest a chain is painted
  const ballMin = opt.ballMin ?? stand * 0.08;           // a ball's solid middle, radius
  const ballMax = opt.ballMax ?? stand * 0.12;
  // (strips already painted without it, by ChatGPT: where his fist and the ball were is written
  //  down, data/flailNotes.js; nothing to cut)
  if (opt.notes) return figs.map((f, k) => {
    const n = opt.notes[k];
    return n ? { hand: n[2] != null ? [n[2], n[3]] : null, ball: [n[0], n[1], n[4]], len: n[5] } : null;
  });
  const out = [];
  // 1. every pose's ball (kept, with what was measured to find it)
  const found = [];
  for (const f of figs) {
    const pad = Math.ceil(r) + 2;
    const X0 = Math.max(0, f.x0 - pad); const Y0 = Math.max(0, f.y0 - pad);
    const w = Math.min(W, f.x1 + pad + 1) - X0; const h = Math.min(H, f.y1 + pad + 1) - Y0;
    const M = new Uint8Array(w * h);
    // (pockets of black background shut in between the chain and him don't count: they'd
    //  join them up. A pocket: near-black at least `pocket` px thick, and the black run on
    //  from it. Thin dark lines of shading inside him stay.)
    const blackAt = (sp) => d[sp * 4] + d[sp * 4 + 1] + d[sp * 4 + 2] <= level * 3 + 6;
    const K = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) { const sp = (Y0 + y) * W + X0 + x; M[y * w + x] = owner[sp] === f.i ? 1 : 0; K[y * w + x] = M[y * w + x] && blackAt(sp) ? 1 : 0; }
    }
    const DK = distanceIn(K, w, h);
    const pocketOf = (thick) => {
      const seen = new Uint8Array(w * h); const P = [];
      for (let i = 0; i < w * h; i++) if (DK[i] >= thick) { seen[i] = 1; P.push(i); }
      for (let k = 0; k < P.length; k++) {
        const i = P[k]; const x = i % w;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && K[j] && !seen[j]) { seen[j] = 1; P.push(j); }
      }
      return seen;
    };
    { const P = pocketOf(opt.pocket ?? 3); for (let i = 0; i < w * h; i++) if (P[i]) M[i] = 0; }
    const D = distanceIn(M, w, h);
    // the ball: the solid middles of him (at least `tB` deep) fall into pieces where only
    // something thin joins them (spikes, a chain); the ball's middle is the round one
    const tB = opt.tB ?? stand * 0.06;
    const coreBig = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) coreBig[i] = D[i] >= tB ? 1 : 0;
    const [cid, csz] = pieces(coreBig, w, h);
    const deep = new Float32Array(csz.length); const sx = new Float64Array(csz.length); const sy = new Float64Array(csz.length);
    for (let i = 0; i < w * h; i++) {
      const n = cid[i]; if (!n) continue;
      if (D[i] > deep[n]) { deep[n] = D[i]; sx[n] = i % w; sy[n] = (i / w) | 0; }
    }
    let biggest = 0;
    for (let n = 1; n < csz.length; n++) if (!biggest || csz[n] > csz[biggest]) biggest = n;
    let ball = 0; let best = Infinity; let bx = 0; let by = 0; let br = 0;
    for (let n = 1; n < csz.length; n++) {
      if (n === biggest || deep[n] < ballMin || deep[n] > ballMax) continue;
      const t = deep[n] - tB; // (a disc R deep leaves a disc R - tB across)
      const round = csz[n] / (Math.PI * Math.max(1, t) * Math.max(1, t));
      if (opt.debug) {
        let cr = 0; let cg = 0; let cb = 0; let cn = 0;
        for (let i = 0; i < w * h; i++) if (cid[i] === n) { const sp = ((Y0 + ((i / w) | 0)) * W + X0 + (i % w)) * 4; cr += d[sp]; cg += d[sp + 1]; cb += d[sp + 2]; cn++; }
        console.log('  cand', n, csz[n], deep[n].toFixed(1), round.toFixed(2), sx[n] + X0, sy[n] + Y0, 'rgb', Math.round(cr / cn), Math.round(cg / cn), Math.round(cb / cn), 'relY', ((sy[n] + Y0 - f.y0) / (f.y1 - f.y0)).toFixed(2), 'relX', ((sx[n] + X0 - f.x0) / (f.x1 - f.x0)).toFixed(2));
      }
      if (round < 0.55 || round > 1.9) continue;
      // (the deepest round piece: his helmet is round too, but smaller than the ball)
      const score = -deep[n] + Math.abs(round - 1.1) * 4;
      if (score < best) { best = score; ball = n; bx = sx[n]; by = sy[n]; br = deep[n]; }
    }
    // (and by its looks, where there's a painting of it: round things that aren't the ball
    //  are dropped, and a ball painted against his leg is still found)
    const T0 = TEMPLATES[opt.template];
    const told = opt.fix?.[found.length];
    let guide = null;
    if (told !== undefined) { // (where the ball is was written down by hand: data/flails.js)
      if (told) { ball = -1; bx = told[0] - X0; by = told[1] - Y0; br = (told[2] ?? opt.ballR ?? stand * 0.092) * 1.12; } else ball = 0;
      // (and, if written down too, his fist: the chain is only followed along the way between)
      if (told && told.length >= 5) guide = [told[3] - X0, told[4] - Y0];
    } else if (T0) {
      const R = opt.ballR ?? stand * 0.092; // (the sphere, spikes not counted)
      const q = opt.grid ?? 3;
      const tp = shrinkTemplate(T0, R, q);
      const gw = Math.ceil(w / q); const gh = Math.ceil(h / q);
      const G = new Float32Array(gw * gh);
      for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
          let sum = 0; let cnt = 0;
          for (let y = gy * q; y < Math.min(h, gy * q + q); y++) {
            for (let x = gx * q; x < Math.min(w, gx * q + q); x++) {
              cnt++;
              const i = y * w + x; if (!M[i]) continue;
              const sp = ((Y0 + y) * W + X0 + x) * 4;
              sum += (d[sp] * 0.3 + d[sp + 1] * 0.59 + d[sp + 2] * 0.11) * (d[sp + 3] / 255);
            }
          }
          G[gy * gw + gx] = cnt ? sum / cnt : 0;
        }
      }
      let bestC = -1; let px = 0; let py = 0;
      const nccAt = (gx, gy) => {
        const { g, n, half } = tp;
        let sa = 0; let sb = 0; let sab = 0; let saa = 0;
        for (let v = 0; v < n; v++) {
          const yy = gy + v - half;
          for (let u = 0; u < n; u++) {
            const xx = gx + u - half;
            const a = xx < 0 || yy < 0 || xx >= gw || yy >= gh ? 0 : G[yy * gw + xx];
            const b = g[v * n + u];
            sa += a; sab += a * b; saa += a * a; sb += b;
          }
        }
        const N = n * n; const va = saa - (sa * sa) / N;
        return va > 1e-6 ? sab / (Math.sqrt(va) * tp.sd) : 0;
      };
      for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
          const x = Math.min(w - 1, gx * q + (q >> 1)); const y = Math.min(h - 1, gy * q + (q >> 1));
          if (D[y * w + x] < R * 0.55) continue; // (a ball's middle is deep inside its shape)
          const c = nccAt(gx, gy);
          if (c > bestC) { bestC = c; px = x; py = y; }
        }
      }
      const like = opt.like ?? 0.55;
      if (opt.debug) console.log('  ncc', bestC.toFixed(2), px + X0, py + Y0, 'core', ball ? [Math.round(bx + X0), Math.round(by + Y0)] : '-');
      if (bestC < like) ball = 0;
      else if (!ball || Math.hypot(bx - px, by - py) > R * 0.6) { ball = -1; bx = px; by = py; br = R * 1.12; }
    }
    if (opt.debug) console.log('fig', f.i, 'level', level, 'r', r.toFixed(1), 'ball', ball ? [Math.round(bx + X0), Math.round(by + Y0), br.toFixed(1)] : 'none');
    found.push({ f, X0, Y0, w, h, M, K, DK, pocketOf, D, cid, ball, bx, by, br, guide });
  }
  // 2. the ball is one size all through a strip: a round thing much smaller is his helmet
  const sizes0 = found.filter((o) => o.ball > 0).map((o) => o.br).sort((p, q) => p - q);
  const usual = sizes0.length ? sizes0[sizes0.length >> 1] : 0;
  for (const o of found) {
    const { f, X0, Y0, w, h, M, K, DK, pocketOf, D, cid, bx, by, br, guide } = o;
    // near the way from the ball to his fist (when that was written down)
    const onWay = !guide ? () => true : (() => {
      const vx = guide[0] - bx; const vy = guide[1] - by; const vv = vx * vx + vy * vy || 1;
      const wide = Math.max(br * 0.7, stand * 0.03);
      return (i) => {
        const px = (i % w) - bx; const py = ((i / w) | 0) - by;
        const t = Math.max(0, Math.min(1, (px * vx + py * vy) / vv));
        return Math.hypot(px - t * vx, py - t * vy) <= wide;
      };
    })();
    let { ball } = o;
    if (!TEMPLATES[opt.template] && !opt.fix && ball > 0 && br < usual * (opt.sameSize ?? 0.88)) ball = 0;
    if (!ball) { out.push(null); continue; }
    // what's ball and what's him, near the ball: whichever middle reaches it first
    const side = new Uint8Array(w * h); // 1 ball, 2 him
    {
      const Q = [];
      const seedBall = (i) => (ball > 0 ? cid[i] === ball : Math.hypot((i % w) - bx, ((i / w) | 0) - by) <= br * 0.6);
      for (let i = 0; i < w * h; i++) {
        if (M[i] && seedBall(i)) { side[i] = 1; Q.push(i); } else if (cid[i] && Math.hypot((i % w) - bx, ((i / w) | 0) - by) > br * 1.05) { side[i] = 2; Q.push(i); }
      }
      for (let k = 0; k < Q.length; k++) {
        const i = Q[k]; const x = i % w;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && M[j] && !side[j]) { side[j] = side[i]; Q.push(j); }
      }
    }
    const inBall = (i) => side[i] === 1 && Math.hypot((i % w) - bx, ((i / w) | 0) - by) <= br * 1.9;
    // Follow the chain from the ball. sliver: how thick a dark sliver must be to be left out
    // of his shape (a noisy painting needs it off: its specks of black break him up)
    const trace = (sliver) => {
      // him: what a disc r across fits inside (the chain is thinner), less the ball
      const notCore = new Uint8Array(w * h);
      // (measured on his lit pixels only: dark slivers between the chain and his kilt would
      //  make the chain look thick; his body may fall into a few big pieces that way, and
      //  every big piece is him)
      const Ml = new Uint8Array(w * h);
      { const P = pocketOf(sliver); for (let i = 0; i < w * h; i++) Ml[i] = M[i] && !P[i] ? 1 : 0; }
      const Dl = distanceIn(Ml, w, h);
      for (let i = 0; i < w * h; i++) notCore[i] = Dl[i] >= r ? 0 : 1;
      const toCore = distanceIn(notCore, w, h);
      const O = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) O[i] = Ml[i] && toCore[i] <= r + 0.5 && !inBall(i) ? 1 : 0;
      const [oid, sizes] = pieces(O, w, h);
      const bigPiece = Math.PI * r * r * (opt.bodyPiece ?? 3);
      if (opt.debug) console.log('  O pieces', JSON.stringify([...sizes].sort((a, b) => b - a).slice(0, 8)), 'Ml', Ml.reduce((a, b) => a + b, 0), 'M', M.reduce((a, b) => a + b, 0));
      const body = 1;
      const id = new Int32Array(w * h);
      for (let i = 0; i < w * h; i++) id[i] = oid[i] && sizes[oid[i]] >= bigPiece ? body : 0;
      // how near the body every pixel is (the chain is followed up to, not into, his fist)
      const notBody = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) notBody[i] = id[i] === body ? 0 : 1;
      const toBody = distanceIn(notBody, w, h);
      const stop = opt.stop ?? Math.max(2, r * 0.5);
      // the flail: the ball, and the run joined to it that isn't him (breadth first: the order
      // gives the distance along the chain)
      const F = new Int32Array(w * h).fill(-1);
      const q = [];
      for (let i = 0; i < w * h; i++) if (M[i] && inBall(i)) { F[i] = 0; q.push(i); }
      const free = (i) => onWay(i) && (M[i] && F[i] < 0 && id[i] !== body && side[i] !== 2 || (M[i] && F[i] < 0 && side[i] === 2 && id[i] !== body && toBody[i] > stop && !cid[i]));
      for (let k = 0; k < q.length; k++) {
        const i = q[k]; const x = i % w;
        for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w, x > 0 ? i - w - 1 : -1, x < w - 1 ? i - w + 1 : -1, x > 0 ? i + w - 1 : -1, x < w - 1 ? i + w + 1 : -1]) {
          if (j < 0 || j >= w * h || !free(j) || toBody[j] <= stop) continue;
          F[j] = F[i] + 1; q.push(j);
        }
      }
      if (opt.debugDraw) {
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const im = x.createImageData(w, h);
        for (let i = 0; i < w * h; i++) {
          const o = i * 4; im.data[o + 3] = 255;
          if (F[i] >= 0) { im.data[o] = 255; im.data[o + 1] = 255; } else if (id[i] === body) { im.data[o + 2] = 200; } else if (id[i]) { im.data[o + 1] = 200; } else if (M[i]) { im.data[o] = side[i] === 1 ? 200 : 120; im.data[o + 1] = 120; im.data[o + 2] = cid[i] ? 0 : 120; }
          if (toBody[i] <= stop && M[i] && id[i] !== body) { im.data[o] = 255; im.data[o+1] = 0; im.data[o+2] = 255; }
        }
        x.putImageData(im, 0, 0); opt.debugDraw.push(c.toDataURL());
      }
      // where it meets him: the flail's pixels at the edge of the body, furthest along the chain
      let far = 0;
      for (const i of q) if (toBody[i] <= stop + 1.5 && F[i] > far) far = F[i];
      let hx = 0; let hy = 0; let hn = 0;
      if (far > br * 0.5) {
        for (const i of q) if (toBody[i] <= stop + 1.5 && F[i] >= far - r * 2) { hx += i % w; hy += (i / w) | 0; hn++; }
      }
      return { q, far, hand: hn ? [hx / hn, hy / hn] : null };
    };
    // a flail is a ball and a chain: if what was followed is far more than that, it ran on
    // into him (his shape broke up): try the other way, else leave this pose painted
    const most = Math.PI * br * br * 2.4 + stand * 0.9 * r * 3;
    const chainMost = stand * 0.65 * r * 2.2; // (the most a chain can cover: as long as it's painted, two links wide)
    let T = null;
    for (const sl of [opt.sliver ?? 1.4, Infinity]) {
      const t = trace(sl);
      const outside = t.q.filter((i) => Math.hypot((i % w) - bx, ((i / w) | 0) - by) > br * 1.9).length;
      t.wide = outside / Math.max(1, t.far - br * 0.9);
      if (opt.debug) console.log('  trace', sl, t.q.length, Math.round(most), t.far, 'outside', outside, 'wide', t.wide.toFixed(1));
      if (t.q.length <= most && outside <= chainMost && (!T || t.far > T.far)) T = t;
    }
    if (!T) { out.push(null); continue; }
    const { q, far } = T;
    // the ball's picture (ball and spikes: the flail within reach of the centre)
    const R = Math.ceil(br * 1.9);
    const ic = document.createElement('canvas'); ic.width = ic.height = R * 2;
    const ictx = ic.getContext('2d');
    const im = ictx.createImageData(R * 2, R * 2);
    for (const i of q) {
      const x = i % w; const y = (i / w) | 0;
      const ux = Math.round(x - bx + R); const uy = Math.round(y - by + R);
      if (ux < 0 || uy < 0 || ux >= R * 2 || uy >= R * 2 || Math.hypot(x - bx, y - by) > br * 1.85) continue;
      const s = ((Y0 + y) * W + X0 + x) * 4; const o = (uy * R * 2 + ux) * 4;
      im.data[o] = d[s]; im.data[o + 1] = d[s + 1]; im.data[o + 2] = d[s + 2]; im.data[o + 3] = 255;
    }
    ictx.putImageData(im, 0, 0);
    // off the picture: the flail, then any black it shut in against him (flood from it
    // through his near-black pixels)
    const gone = new Uint8Array(w * h);
    const dark = (i) => { const s = ((Y0 + ((i / w) | 0)) * W + X0 + (i % w)) * 4; return d[s] + d[s + 1] + d[s + 2] <= level * 3 + 6; };
    const q2 = [];
    for (const i of q) { gone[i] = 1; q2.push(i); }
    // (only black near the chain: past that it's the shading of him)
    const notF = new Uint8Array(w * h).fill(1);
    for (const i of q) notF[i] = 0;
    const toF = distanceIn(notF, w, h);
    const near = opt.pocketReach ?? stand * 0.1;
    for (let k = 0; k < q2.length; k++) {
      const i = q2[k]; const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= w * h || gone[j] || toF[j] > near || owner[(Y0 + ((j / w) | 0)) * W + X0 + (j % w)] !== f.i || !dark(j)) continue;
        gone[j] = 1; q2.push(j);
      }
    }
    for (let i = 0; i < w * h; i++) if (gone[i]) owner[(Y0 + ((i / w) | 0)) * W + X0 + (i % w)] = 0;
    out.push({
      hand: guide ? [X0 + guide[0], Y0 + guide[1]] : T.hand ? [X0 + T.hand[0], Y0 + T.hand[1]] : null,
      ball: [X0 + bx, Y0 + by, br],
      len: far,
      img: { canvas: ic, x: X0 + bx - R, y: Y0 + by - R },
    });
  }
  return out;
}
