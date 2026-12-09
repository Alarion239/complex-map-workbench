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
//  - its frame at END_X (u 0.999, the radius factor 3e-6 there) is plane 3 at rest, at most END_MAX of the pane apart;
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
  info.end = { x: END_X, u: end.u, f: 1 - (3 * end.u * end.u - 2 * end.u ** 3), frac: diff / (R.w * R.h) };
  ok(`step 3 at u ${END_X - 2} is w₃ at rest (at most ${END_MAX * 100} % of the pane apart)`, end.ok && info.end.frac <= END_MAX, info.end);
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
