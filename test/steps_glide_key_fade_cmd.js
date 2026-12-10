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
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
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
const clean = (rows) => rows.every((r) => r.ok && r.stub === 0 && r.px <= r.off + STRAY_SLACK);
await view(1200, 800, false, false);
{
  await open(DOWN, 90, false);
  await toPlane(2);
  const rows = await places(FADE_X);
  info.step3 = rows;
  ok(`[Joukowski, Cayley, z⁵ − 2z + 1], step 3: no stub, and at most ${STRAY_SLACK} stray pixels more than plane 3's key alone at ${FADE_X.join(', ')}`, clean(rows), rows);
  const end = await frame(END_X, true, true);
  await toPlane(3);
  const rest = await ev(`document.getElementById('canvasL').toDataURL('image/png')`), R = decode(rest);
  let diff = 0;
  for (let i = 0; i < R.data.length; i += R.ch) if (Math.max(Math.abs(R.data[i] - end.img.data[i]), Math.abs(R.data[i + 1] - end.img.data[i + 1]), Math.abs(R.data[i + 2] - end.img.data[i + 2])) > STRAY_T) diff++;
  info.end = { x: END_X, u: end.u, frac: diff / (R.w * R.h) };
  ok(`step 3 at u ${END_X - 2} is w₃ at rest (at most ${END_MAX * 100} % of the pane apart)`, end.ok && info.end.frac <= END_MAX, info.end);
  await toPlane(2);
  const coarse = [];
  for (let k = FRONT_STRIDE; k < 54; k += FRONT_STRIDE) coarse.push(await regionAt(3, k * DU));
  const strides = coarse.slice(1).map((r, i) => ({ i, d: Math.abs(r.share - coarse[i].share) })).sort((a, c) => c.d - a.d).slice(0, FRONT_PEAKS);
  const pairs = [];
  for (const { i } of strides) {
    let a = coarse[i];
    for (let k = 1; k <= FRONT_STRIDE; k++) {
      const c = k === FRONT_STRIDE ? coarse[i + 1] : await regionAt(3, a.u + DU);
      pairs.push({ u: +a.u.toFixed(4), shares: [+a.share.toFixed(4), +c.share.toFixed(4)], px: +moved(a.front, c.front).toFixed(1), ok: a.ok && c.ok });
      a = c;
    }
  }
  info.front = { shares: coarse.map((r) => [+r.u.toFixed(4), +r.share.toFixed(4)]), pairs, most: Math.max(0, ...pairs.map((p) => p.px)), bar: FRONT_BAR, issue: 3415 };
  ok('step 3: each frame of the front\'s strides settles', pairs.length > 0 && pairs.every((p) => p.ok), info.front);
}
info.endDrop = [];
for (const s of END_S) {
  await open(DOWN, s, false);
  await toPlane(2);
  const r = await regionAt(3, END_U);
  info.endDrop.push({ s, u: +END_U.toFixed(4), n: r.n, ok: r.ok });
  ok(`step 3 at u ${END_U.toFixed(4)} at view scale ${s}: no pixel apart from the frame without its fading points`, r.ok && r.n === 0, info.endDrop[info.endDrop.length - 1]);
}
{
  await open([{ type: 'pown', params: { n: -2 }, on: true }, P5], 90, false);
  await toPlane(1);
  const rows = await places(POLE_X);
  info.double = rows;
  ok(`[z⁻², z⁵ − 2z + 1], step 2 (a double pole): no stub, and at most ${STRAY_SLACK} stray pixels more than plane 2's key alone`, clean(rows), rows);
}
{
  await open(DOWN, 90, true);
  await toPlane(1);
  await ev(`__cmwSteps({ span: [1, 3] }), 1`);
  const rows = await places(SPAN_X);
  info.span = rows;
  ok(`[Joukowski, Cayley, z⁵ − 2z + 1] All at once, w₁ -> w₃: no stub, and at most ${STRAY_SLACK} stray pixels more than w₃'s key alone`, clean(rows) && rows.every((r) => r.path === 'inverse'), rows);
}
return { pass: fails.length === 0, fails, info };
