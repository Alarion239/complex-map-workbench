// scratch (#3415 step 0, rvC's condition 3, the front's per-frame normal displacement): the front's largest move a 60 fps frame at speed normal (900 ms a plane,
// du = 1/54) over u 0.3–0.8 of [Joukowski, Cayley, z⁵ − 2z + 1]'s step 3: per pair (u, u + du), the share of the pane's
// pixels more than 60 levels apart (any channel), and the same with the fading points off (the glide's own motion).
// Also the rest frames' hashes of planes 1, 2, 3 (condition 2: byte-identical to the base) and of [z⁻², z⁵ − 2z + 1]'s.
const PORT = '8793';
const crypto = process.mainModule.require('crypto');
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (u) => PNG(Buffer.from(u.split(',')[1], 'base64'));
const open = async (steps, s, homAll) => {
  const ns = 'svfr' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, homAll };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
  await ev('__cmwSteps({ T: 0 })'); await settled({});
};
const toPlane = async (i) => { await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ go: ${i}, now: true }), 1`); await settled({ max: 120000, until: `!__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` }); };
const png = () => ev(`document.getElementById('canvasL').toDataURL('image/png')`);
const park = async (x, poles) => {
  await ev(`__cmwSteps({ glidePoles: ${poles} }), __cmwSteps({ clock: 0 }), __cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `__cmwSvX() === ${x} && __cmwSvFixed() && ${DRAWN}` });
  return decode(await png());
};
const share = (A, B) => { let n = 0; for (let i = 0; i < A.data.length; i += A.ch) if (Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2])) > 60) n++; return n / (A.w * A.h); };
const hash = (u) => crypto.createHash('sha256').update(Buffer.from(u.split(',')[1], 'base64')).digest('hex').slice(0, 16);
// the swapped region at x: pixels where the frame with its fading points differs from the frame without (> 60 levels);
// its front: region pixels with a 4-neighbour outside it
const region = (on, off) => { const W = on.w, H = on.h, m = new Uint8Array(W * H); for (let i = 0, j = 0; j < W * H; i += on.ch, j++) m[j] = Math.max(Math.abs(on.data[i] - off.data[i]), Math.abs(on.data[i + 1] - off.data[i + 1]), Math.abs(on.data[i + 2] - off.data[i + 2])) > 60 ? 1 : 0; return { m, W, H }; };
const front = ({ m, W, H }) => { const pts = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (m[k] && (!m[k - 1] || !m[k + 1] || !m[k - W] || !m[k + W])) pts.push([x, y]); } return pts; };
// each front pixel of B's distance to A's front (a grid of cells for the nearest search)
const disp = (A, B) => {
  const C = 16, grid = new Map(), key = (x, y) => (Math.floor(x / C) << 16) | Math.floor(y / C);
  for (const p of A) { const k = key(p[0], p[1]); (grid.get(k) || grid.set(k, []).get(k)).push(p); }
  const d = [];
  for (const [x, y] of B) {
    let best = Infinity;
    for (let r = 0; r < 200 && best > (r - 1) * C; r++) for (let gx = Math.floor(x / C) - r; gx <= Math.floor(x / C) + r; gx++) for (let gy = Math.floor(y / C) - r; gy <= Math.floor(y / C) + r; gy++) {
      if (Math.max(Math.abs(gx - Math.floor(x / C)), Math.abs(gy - Math.floor(y / C))) !== r) continue;
      for (const q of grid.get((gx << 16) | gy) || []) best = Math.min(best, Math.hypot(q[0] - x, q[1] - y));
    }
    if (best < Infinity) d.push(best);
  }
  d.sort((a, b) => a - b);
  return { n: d.length, median: d.length ? +d[d.length >> 1].toFixed(1) : null, p90: d.length ? +d[Math.floor(d.length * 0.9)].toFixed(1) : null, max: d.length ? +d[d.length - 1].toFixed(1) : null };
};

// the model's predicted swapped share (pixels outside the winner's front circle) against the measured table
const FS = [0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0.15, 0.1, 0.05];
const info = { zooms: [] };
await view(1200, 800, false, false);
for (const s of [90, 22.5]) {
  await open(DOWN, s, false);
  await toPlane(2);
  const z = { s, rows: [] };
  for (const x of [2.2, 2.5, 2.8]) {
    await park(x, true);
    const u = +(x - 2).toFixed(4), row = { x, pred: [] };
    for (const f of FS) {
      const t0 = Date.now(), m = await ev(`__cmwSvFront(3, ${u}, ${f})`); row.ms = (row.ms || []).concat(Date.now() - t0);
      if (!m.fits || !m.fits.length) { row.pred.push([f, m.fits ? "no points" : "no fit"]); continue; }
      const win = m.fits.slice().sort((a, b) => a.D0 - b.D0)[0];
      if (win.L == null) { row.pred.push([f, 'L null', m.fits]); continue; }
      const R = 2 ** win.L, bx = win.b[0], by = win.b[1];
      let n = 0, N = 0;
      for (let py = 0; py < 800; py += 4) for (let px = 0; px < 1200; px += 4) { const wx = (px - 600) / s, wy = -(py - 400) / s; N++; if (Math.hypot(wx - bx, wy - by) > R) n++; }
      row.pred.push([f, +(n / N).toFixed(4), win.m.toFixed(2), +(+win.L).toFixed(2), win.q.map((v) => +v.toFixed(3))]);
      if (f === FS[0]) row.fits = m.fits.map((j) => ({ q: j.q.map((v) => +v.toFixed(3)), D0: +j.D0.toFixed(3), a: +j.a.toPrecision(3), m: +j.m.toFixed(2), b: j.b.map((v) => +v.toFixed(3)), L: j.L == null ? String(j.L) : +j.L.toFixed(2) }));
    }
    z.rows.push(row);
  }
  info.zooms.push(z);
}
return { pass: true, info };
