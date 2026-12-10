// A glide into a plane whose sheet key has no points (its step has no inverse plan: a polynomial of degree 5 or more)
// keys its frames by the glide's own poles, fading out by t = 1 (svKeyFade). They fade by their radius, not their weight
// (Inverse.keyR, #3267): a weight lowers a point's term over its whole disc at once, so the boundary between two sheets
// crosses the pane, and where it runs along a cut's image it leaves slivers there; a shrinking disc changes a sheet only
// behind the image of a circle about the pole, which grows out of the pane. Each frame is read on #canvasL, parked, its
// stray pixels counted about the image of the real axis (the cuts' image here): in each column x < STRAY_COLS, the pixels
// within STRAY_R rows of the axis row more than STRAY_T levels (any channel) from both the pixel STRAY_D rows above and
// the one STRAY_D rows below (rvA's measure on #3267). The stub is the run of such columns from x = 0.
//  - [Joukowski, Cayley, z⁵ − 2z + 1], step 3 alone (w₂ -> w₃), parked at each of FADE_X: no stub, and at most
//    STRAY_SLACK stray pixels more than the same frame keyed without its fading points (plane 3's key alone,
//    __cmwSteps({ glidePoles: false }); its stray pixels are the cut's own row, #3350). With their weight faded the frame
//    at 2.734 had a stub of 37 columns and 513 stray pixels against 162, at 2.798 60 and 1456 against 367;
//  - its frame at END_X (u 0.999) is plane 3 at rest, at most END_MAX of the pane apart;
//  - its front, the edge of the region where a frame differs from the same frame without its fading points: its
//    largest move between two frames 1/54 of u apart (60 fps at speed normal), read every FRONT_STRIDE-th frame, then
//    each frame of the FRONT_PEAKS strides where the region's share of the pane changes most. Info, not asserted:
//    #3415's bar is FRONT_BAR px, which a fade of the disc's rim cannot meet, since the visible front lies at the key's
//    flip between two sheets, 2^(gap·m) past the rim's image (245 px at u 0.463 with 1 − smoothstep(0, 1, u));
//  - at each of END_S (×¼, ×1, ×4), its frame at END_U, the last before the fading points are gone, has no pixel apart
//    from the same frame without them: the drop at u = 1 is off the pane;
//  - [z⁻², z⁵ − 2z + 1], step 2 alone (z⁻²'s double pole at 0), and the All-at-once span from w₁ to w₃ of the first chain
//    (the span's own poles fade too, svSheetKeySpanAt), each parked at its places: no stub, and at most STRAY_SLACK
//    stray pixels more than the frame without its fading points.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = '8793';
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const STRAY_COLS = 420, STRAY_R = 12, STRAY_D = 14, STRAY_T = 60;   // px, px, px, levels (rvA's measure)
const STRAY_SLACK = 20;            // px: stray pixels a frame may have more than the frame without its fading points
const FADE_X = [2.7336, 2.798];    // step 3's places (u 0.734, 0.798), where the weight's fade left a stub
const END_X = 2.999, END_MAX = 0.02;   // u 0.999, and the share of the pane it may differ from w₃ at rest in (as steps_all_newt's DOWN_MAX)
const POLE_X = [1.5, 1.75, 1.85];  // [z⁻², z⁵ − 2z + 1]'s places in step 2's glide
const SPAN_X = [2.5, 2.7];         // the span's places (u 0.75, 0.85 of w₁ -> w₃)
const FRONT_BAR = 40;              // px a frame (#3415's bar, info here)
const FRONT_STRIDE = 3, FRONT_PEAKS = 2, DU = 1 / 54;
const END_S = [22.5, 90, 360], END_U = 1 - DU;   // the views' scales (×¼, ×1, ×4), and the last frame before u = 1
const WAIT = 120000;               // ms
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (dataUrl) => PNG(Buffer.from(dataUrl.split(',')[1], 'base64'));
const open = async (steps, s, homAll) => {
  const ns = 'svkf' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, homAll };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
  // (colour from z, plane 0, as #3267's frames: coloured by the last plane's phase, its jump along the negative real
  // axis would be stray pixels in every column)
  await ev('__cmwSteps({ T: 0 })'); await settled({});
};
const toPlane = async (i) => {
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ go: ${i}, now: true }), 1`);
  return settled({ max: WAIT, until: `!__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
};
// the frame parked at x (held there, hold: a park within 1/8 of a plane settles on it), with or without the fading
// points: its pixels and the pane's view ([cx, cy, s])
const frame = async (x, poles, hold = false) => {
  await ev(`__cmwSteps({ glidePoles: ${poles} }), __cmwSteps({ clock: 0 }), __cmwSteps({ ${hold ? 'x' : 'park'}: ${x} }), 1`);
  // (a frame off a plane counts as moving: the wait is for the place, __cmwSvX())
  const w = await settled({ max: WAIT, until: `__cmwSvX() === ${x} && __cmwSvFixed() && ${DRAWN}` });
  const s = await ev(`(() => { const q = __cmwSteps(), g = q.glide || {}; return { x: q.x, win: q.win, b: g.b, u: g.u, path: g.path || null, png: document.getElementById('canvasL').toDataURL('image/png') }; })()`);
  return { ok: w.ok, x: s.x, b: s.b, u: s.u, path: s.path, win: s.win, img: decode(s.png) };
};
// rvA's stray pixels of a frame: per column, then the stub (the run of columns from x = 0 that have any) and the sum
const stray = (f) => {
  const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]);
  const px = (x, y) => { const i = ch * (y * W + x); return [b[i], b[i + 1], b[i + 2]]; };
  const far = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])) > STRAY_T;
  const cols = [];
  for (let x = 0; x < Math.min(W, STRAY_COLS); x++) {
    let n = 0;
    for (let y = Math.max(STRAY_D, ay - STRAY_R); y <= Math.min(H - 1 - STRAY_D, ay + STRAY_R); y++) { const p = px(x, y); if (far(p, px(x, y - STRAY_D)) && far(p, px(x, y + STRAY_D))) n++; }
    cols.push(n);
  }
  let stub = 0;
  while (stub < cols.length && cols[stub] > 0) stub++;
  return { stub, px: cols.reduce((a, n) => a + n, 0), axisRow: ay };
};
// each place's frame with and without its fading points -> rows of { x, u, stub, px, off }
const places = async (xs) => {
  const rows = [];
  for (const x of xs) {
    const on = await frame(x, true), off = await frame(x, false), a = stray(on), z = stray(off);
    rows.push({ x, u: on.u, b: on.b, path: on.path, ok: on.ok && off.ok, stub: a.stub, px: a.px, off: z.px, offStub: z.stub, axisRow: a.axisRow });
  }
  await ev(`__cmwSteps({ glidePoles: true }), 1`);
  return rows;
};
// the region of a frame where it differs from the same frame without its fading points (more than STRAY_T levels),
// and its front: the region's pixels with a 4-neighbour outside it
const region = (on, off) => {
  const { w: W, h: H, ch } = on.img, a = on.img.data, b = off.img.data, m = new Uint8Array(W * H);
  let n = 0;
  for (let i = 0, j = 0; j < W * H; i += ch, j++) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > STRAY_T) { m[j] = 1; n++; }
  const front = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (m[k] && (!m[k - 1] || !m[k + 1] || !m[k - W] || !m[k + W])) front.push([x, y]); }
  return { share: n / (W * H), n, front };
};
// the largest distance from a pixel of front B to the nearest of front A (a grid of cells for the search)
const moved = (A, B) => {
  if (!A.length || !B.length) return 0;
  const C = 16, grid = new Map(), cell = (x, y) => (Math.floor(x / C) << 16) | Math.floor(y / C);
  for (const p of A) { const k = cell(p[0], p[1]); (grid.get(k) || grid.set(k, []).get(k)).push(p); }
  let most = 0;
  for (const [x, y] of B) {
    const gx0 = Math.floor(x / C), gy0 = Math.floor(y / C);
    let best = Infinity;
    for (let r = 0; best > (r - 1) * C; r++) for (let gx = gx0 - r; gx <= gx0 + r; gx++) for (let gy = gy0 - r; gy <= gy0 + r; gy++) {
      if (Math.max(Math.abs(gx - gx0), Math.abs(gy - gy0)) !== r) continue;
      for (const q of grid.get((gx << 16) | gy) || []) best = Math.min(best, Math.hypot(q[0] - x, q[1] - y));
    }
    most = Math.max(most, best);
  }
  return most;
};
// step b's region at u (held there)
const regionAt = async (b, u) => {
  const x = +(b - 1 + u).toFixed(6), on = await frame(x, true, true), off = await frame(x, false, true);
  await ev(`__cmwSteps({ glidePoles: true }), 1`);
  return Object.assign(region(on, off), { u, ok: on.ok && off.ok });
};







// #2985 case 1: the default page (z, exp, Möbius) on the Landscape, Everywhere, 1440 x 900, srcView s 52 f
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const openLand = async (f) => {
  const ns = 'lm' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 0.85, shapes: SHAPES, steps: STEPS, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 52 * f } };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 120000, until: `!__cmwSteps().moving && ${DRAWN}` });
};
const cmp = (A, B) => { let sum = 0, n8 = 0, mx = 0; const N = A.length / 4; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); sum += d; if (d > 8) n8++; if (d > mx) mx = d; } return { mean: +(sum / N).toFixed(3), over8: n8, max: mx }; };
const grabPx = async () => { const im = decode(await ev(`document.getElementById('canvasL').toDataURL('image/png')`)); const out = new Uint8Array(im.w * im.h * 4); for (let i = 0, j = 0; j < im.w * im.h; i += im.ch, j++) { out[4 * j] = im.data[i]; out[4 * j + 1] = im.data[i + 1]; out[4 * j + 2] = im.data[i + 2]; out[4 * j + 3] = 255; } return { w: im.w, h: im.h, d: out }; };
const out = { arrival: [], facets: [] };
await view(1440, 900, false, false);
for (const [tag, f, hold] of [['x4-state', 4, false]]) {
  await openLand(f);
  await ev(`__cmwSteps({ holdWarm: ${hold} }), 1`);
  // (the arrival: the glide z -> w1 played on the fixed clock, 1000/60 ms a frame; in the page a ring of the last
  // moving frames and the first frames at rest, each with its x)
  await ev(`(() => { window.__ring = []; window.__after = []; window.__recOn = true; const cv = document.getElementById('canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g2 = c2.getContext('2d', { willReadFrequently: true }); let last = null; const tick = () => { if (!window.__recOn) return; const x = __cmwSteps().x; if (x !== last || (window.__after.length && window.__after.length < 12)) { g2.drawImage(cv, 0, 0); const d = new Uint8Array(g2.getImageData(0, 0, c2.width, c2.height).data); if (x < 1) { window.__ring.push({ x, d }); if (window.__ring.length > 3) window.__ring.shift(); } else if (window.__after.length < 12) window.__after.push({ x, d, moving: __cmwSteps().moving, st: (() => { const q = __cmwSteps(), g = q.glide, c = __cmwLandCarry(); return { glide: g ? { b: g.b, u: g.u, path: g.path || null } : null, stage: q.stage, i: q.i, anim: !!q.anim, rest: q.rest ? Object.keys(q.rest) : null, carry: c ? { u: c.u, cells: c.cells, stride: c.stride, refined: c.refined } : null }; })() }); last = x; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`);
  await ev(`__cmwSteps({ clock: 1000 / 60 }), __cmwSteps({ go: 1 }), 1`);
  await settled({ max: 300000, until: `!__cmwSteps().moving && ${DRAWN}` });
  await settled({ max: 60000, until: `window.__after.length >= 12` });
  const arr = await ev(`(() => { window.__recOn = false; const R = window.__ring, A = window.__after; return { ring: R.map((r) => r.x), after: A.map((a) => [a.x, a.moving, a.st]) }; })()`);
  // (comparisons in the page: the last moving frame, the first at rest and each after it, against the settled rest)
  const res = await ev(`(() => { const cv = document.getElementById('canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g2 = c2.getContext('2d'); g2.drawImage(cv, 0, 0); const rest = new Uint8Array(g2.getImageData(0, 0, c2.width, c2.height).data); const cmp = ${cmp.toString()}; const R = window.__ring, A = window.__after, lastMove = R[R.length - 1]; return { lastMoveX: lastMove.x, lastMoveVsRest: cmp(lastMove.d, rest), firstRestVsRest: A.length ? cmp(A[0].d, rest) : null, lastMoveVsFirstRest: A.length ? cmp(lastMove.d, A[0].d) : null, afterVsRest: A.map((a) => cmp(a.d, rest).mean), prevMoveVsLastMove: R.length > 1 ? cmp(R[R.length - 2].d, lastMove.d) : null }; })()`);
  // (the strip: the last moving frame and the first at rest, side by side)
  const png = await ev(`(() => { const R = window.__ring, A = window.__after, cv = document.getElementById('canvasL'), W = cv.width, H = cv.height, o = document.createElement('canvas'); o.width = 2 * W; o.height = H + 24; const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); [R[R.length - 1], A[0]].forEach((fr, i) => { if (!fr) return; g.putImageData(new ImageData(new Uint8ClampedArray(fr.d.buffer.slice(0)), W, H), i * W, 24); g.fillStyle = '#000'; g.font = '14px sans-serif'; g.fillText((i ? 'first frame at rest' : 'last moving frame') + ' x ' + fr.x.toFixed(5), i * W + 4, 17); }); return o.toDataURL('image/png'); })()`);
  fs.writeFileSync(`/home/user/cmw-3415/notes/p2985/warm_${tag}.png`, Buffer.from(png.split(',')[1], 'base64'));
  await ev('window.__ring = null, window.__after = null, __cmwSteps({ clock: 0 }), 1');
  out.arrival.push({ tag, s: 52 * f, rec: arr, res });
  // (facets on the move: parked at x, the frame unrefined (GLR._lw.noCarryRf, as a moving frame is drawn) against the
  // same frame refined once it has stood still)
  for (const x of []) {
    await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true }), __cmwSteps({ x: ${x} }), 1`);
    await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
    const un = await grabPx();
    await ev(`GLR._lw.noCarryRf = false, __cmwSteps({ x: ${x + 1e-7} }), 1`);
    await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x + 1e-7}) < 1e-12 && ${DRAWN}` });
    await sleep(800);
    await settled({ max: 120000, until: `${DRAWN}` });
    const rf = await grabPx();
    const c = cmp(un.d, rf.d);
    const lc = await ev('(() => { const c = __cmwLandCarry(); return c ? { cells: c.cells, stride: c.stride, refined: c.refined } : null; })()');
    out.facets.push({ tag, x, unrefinedVsRefined: c, carry: lc });
  }
  await ev('GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: false }), 1');
}
return { pass: true, info: out };
