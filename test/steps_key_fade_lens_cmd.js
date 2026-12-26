// A glide into a plane whose sheet key has no points (its step has no inverse plan: a polynomial of degree 5 or more)
// keys its frames by the glide's own poles, their weight fading out by t = 1 (svKeyFade). Where the fading points' term
// splits two preimages that an earlier step's cut separates, the boundary between the start key's sheet and the end
// key's runs along the cut's image, and the start sheet stays in front in a band there (#3267's lens). Each frame is
// read on #canvasL, held at its u, and its stray pixels counted about the image of the real axis (the cuts' image
// here): in each column x < STRAY_COLS, the pixels within STRAY_R rows of the axis row more than STRAY_T levels (any
// channel) from both the pixel STRAY_D rows above and the one STRAY_D rows below (rvA's measure on #3267).
//  - [Joukowski, Cayley, z⁵ − 2z + 1], colour from z, step 3's glide (w₂ -> w₃) at s 90 (×1), held at each of LENS_U:
//    at most LENS_MAX stray pixels each, the frame keyed without its fading points' readings (rvC's ruling 7886195696);
//  - from u 0.25 on, where the start share is 0 (the consultant's decision 7886802119), each frame of BYTE_U, x 2.999's
//    among them, at s 90 and 22.5 is byte-identical to the frame keyed without the fading poles (__cmwSteps({ keyPoles:
//    false })), and takes no start share (__cmwSteps().glide.start);
//  - the frame at u 1/54: the start key's front alone (__cmwSteps({ keyPoles: 'start' })) against plane w₂ at rest is
//    at most FIRST_MAX pixels more than STRAY_T levels apart (today's), and the frame is that front within the end
//    layer's part of 255 levels, 255 (1 - share), + 1 for the rounding: the mix moves no pixel further (a count at a
//    threshold would read the pixels the 1.6 % mix moves across it, 59 or 60 levels from rest, as a change);
//  - the frames at u k/54 below u 0.25: at most min(today's, the frame without the fading poles') edges, neighbouring
//    pixels more than STRAY_T levels apart, off the cut's image (CUT_R rows about the axis row; rvC's 7886628000);
//  - the start front's steps (#3936): the frames at u k/54 below u 0.25 against the frames without the fading poles,
//    drawn in the same order: one-pixel steps, neighbours more than max(STEP_T0, STRAY_T · share) levels apart (share:
//    the start share the frame drew with) with the pixel beyond each side moving at most STEP_SIDE of that jump, off
//    CUT_R rows about the axis row, counted where the no-fade frame has none within 1 px: at most STEP_MAX[k - 1] each
//    for k up to STEP_GATED, the rest info. Those within STEP_DISC_R px of STEP_DISC are left out, and reported: the
//    rim of the disc where the walk drops a NEWT op's members between neighbouring pixels (#4101), which no blend of
//    the front can smooth;
//  - straightness (#3939; the consultant's 7890815781, row 6): the frame keyed without the fading poles at each u of
//    STRAIGHT_U, at s 90 and 22.5, down every STRAIGHT_DX-th column: each sheet boundary it draws (neighbouring rows
//    more than STRAY_T levels apart) lies within 1.5 px of one of the CPU twin's (its front member's path changes,
//    __cmwSvTwinCols), off STRAY_R rows about the axis row (the cut's image, where #3935's wedges lie): no tooth pixel.
//    Red on llvmpipe, the reference renderer; elsewhere its count and the renderer are info;
//  - control: each frame is held at its u.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const STRAY_COLS = 420, STRAY_R = 12, STRAY_D = 14, STRAY_T = 60;   // px, px, px, levels (rvA's measure)
// (step 3's u that Play lands on at ×1 where the lens shows, and the stray pixels the frame has without its fading
// points there, the bar: 2f0585d67 on llvmpipe, Vulkan 1.4.318, read 2,040 / 2,010 / 1,052 with them)
const LENS_U = [0.2778, 0.2963, 0.3148], LENS_MAX = [1242, 0, 0];
const BYTE_U = [0.2778, 0.2963, 0.3148, 0.5, 0.999];
// (today's readings, f7178f337 (89bc09365's integration with #3948) on llvmpipe, Vulkan 1.4.318: the frame at u 1/54
// against plane w₂ at rest, and each frame k/54's edges)
const FIRST_MAX = 20202, EDGE_TODAY = [645, 651, 623, 722, 1626, 1262, 822, 576, 486, 444, 410, 369, 410], CUT_R = 3;
// (the bars: max(2L, L + 2SD) of the readings, a deterministic frame's, 2L: 6 runs of the blended front (4 at f1bbe918,
// 2 at its merge with 2d2868914) on llvmpipe, Vulkan 1.4.318, read 3 / 17 / 6 / 7 / 55 / 36 / 6 / 25 / 16 / 12 / 5
// each;
// with the jump guard (steps_key_fade_dots) the frame reads 3 / 17 / 6 / 7 / 59 / 46 / 8 / 25 / 16 / 14 / 5 (3 runs),
// within those bars; and 75 / 80 / 64 / 47 at k 4-7 in the disc, of which 74 / 79 / 64 / 45 are steps where one side's start
// front is none of the other side's covering candidates (Inverse.enumerate's leaves), #4101's drop; f4754564a, the
// front's switch drawn unblended, read 315 / 337 / 343 / 275 / 959 / 921 / 511 / 374 / 285 / 171 / 30 / 10 / 1. At k 12
// and 13, start share 3 % and under, the frame's steps are f4754564a's (10 and 1): no bar there sits halfway to it, so
// those two are info)
const STEP_T0 = 8, STEP_SIDE = 0.1, STEP_MAX = [6, 34, 12, 14, 110, 72, 12, 50, 32, 24, 10], STEP_GATED = 11;
// (px: #4101's disc in #canvasL (848 × 620), its centre and its rim's reach at k 4-11)
const STEP_DISC = [503, 311], STEP_DISC_R = 64;
const STRAIGHT_U = [0.002, 0.004, 0.007, 0.01, 0.012, 0.016, 0.02, 0.025, 0.03, 0.04], STRAIGHT_DX = 16, STRAIGHT_JUMP = 8;
const WAIT = 120000;               // ms
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (dataUrl) => PNG(Buffer.from(dataUrl.split(',')[1], 'base64'));
// (the scene at s, at rest on plane w₂ with step 3's pole tracks whole, colour from z)
const open = async (s, more = {}) => {
  const ns = 'svkl' + Date.now();
  const st = Object.assign({ v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps: DOWN, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, homAll: false }, more);
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
  await ev('__cmwSteps({ T: 0 })'); await settled({});
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ go: 2, now: true }), 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
  await settled({ max: 60000, until: `(() => { const k = __cmwSvKey(3, 0.5); return !!k.tracks && k.tracks.k >= k.tracks.of; })()` });
};
// the frame held at x: its pixels, its u and the pane's view ([cx, cy, s])
const frame = async (x) => {
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ x: ${x} }), 1`);
  const w = await settled({ max: WAIT, until: `__cmwSvX() === ${x} && __cmwSvFixed() && ${DRAWN}` });
  const s = await ev(`(() => { const q = __cmwSteps(), g = q.glide || {}; return { win: q.win, u: g.u, png: document.getElementById('canvasL').toDataURL('image/png') }; })()`);
  return { ok: w.ok, u: s.u, win: s.win, img: decode(s.png) };
};
// rvA's stray pixels of a frame
const stray = (f) => {
  const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]);
  const px = (x, y) => { const i = ch * (y * W + x); return [b[i], b[i + 1], b[i + 2]]; };
  const far = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])) > STRAY_T;
  let n = 0;
  for (let x = 0; x < Math.min(W, STRAY_COLS); x++) {
    for (let y = Math.max(STRAY_D, ay - STRAY_R); y <= Math.min(H - 1 - STRAY_D, ay + STRAY_R); y++) { const p = px(x, y); if (far(p, px(x, y - STRAY_D)) && far(p, px(x, y + STRAY_D))) n++; }
  }
  return n;
};

// a frame's edges: neighbouring pixels (across, down) more than STRAY_T levels apart, off CUT_R rows about the axis row
const edges = (f) => {
  const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]);
  const far = (i, j) => Math.max(Math.abs(b[i] - b[j]), Math.abs(b[i + 1] - b[j + 1]), Math.abs(b[i + 2] - b[j + 2])) > STRAY_T;
  let n = 0;
  for (let y = 0; y < H; y++) {
    if (Math.abs(y - ay) <= CUT_R) continue;
    for (let x = 0; x < W; x++) {
      const i = ch * (y * W + x);
      if (x + 1 < W && far(i, i + ch)) n++;
      if (y + 1 < H && Math.abs(y + 1 - ay) > CUT_R && far(i, i + ch * W)) n++;
    }
  }
  return n;
};
// the edges of a frame at share k of its contrast: neighbouring pixels more than STRAY_T levels apart, scaled by k
const edgesAt = (f, k) => {
  const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]);
  const far = (i, j) => k * Math.max(Math.abs(b[i] - b[j]), Math.abs(b[i + 1] - b[j + 1]), Math.abs(b[i + 2] - b[j + 2])) > STRAY_T;
  let n = 0;
  for (let y = 0; y < H; y++) {
    if (Math.abs(y - ay) <= CUT_R) continue;
    for (let x = 0; x < W; x++) {
      const i = ch * (y * W + x);
      if (x + 1 < W && far(i, i + ch)) n++;
      if (y + 1 < H && Math.abs(y + 1 - ay) > CUT_R && far(i, i + ch * W)) n++;
    }
  }
  return n;
};
// a frame's one-pixel steps at threshold T: a mask over the pairs (i, i + 1) across (bit 1) and down (bit 2), set where
// the pair is more than T levels apart and the pixel beyond each side of it moves at most STEP_SIDE of that, off CUT_R
// rows about the axis row
const steps1 = (f, T) => {
  const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]), m = new Uint8Array(W * H);
  const d = (i, j) => Math.max(Math.abs(b[i] - b[j]), Math.abs(b[i + 1] - b[j + 1]), Math.abs(b[i + 2] - b[j + 2]));
  const off = (y) => Math.abs(y - ay) > CUT_R;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = ch * (y * W + x);
      if (off(y) && x >= 1 && x + 2 < W) {
        const J = d(i, i + ch);
        if (J > T && d(i - ch, i) <= STEP_SIDE * J && d(i + ch, i + 2 * ch) <= STEP_SIDE * J) m[y * W + x] |= 1;
      }
      if (off(y) && off(y + 1) && y >= 1 && y + 2 < H) {
        const J = d(i, i + ch * W);
        if (J > T && d(i - ch * W, i) <= STEP_SIDE * J && d(i + ch * W, i + 2 * ch * W) <= STEP_SIDE * J) m[y * W + x] |= 2;
      }
    }
  }
  return { m, W, H };
};
// the steps of mask a that mask b has none of (the same direction) within 1 px: {out, disc}, those beyond and within
// STEP_DISC_R px of STEP_DISC
const newSteps = (a, b) => {
  const { m, W, H } = a, n = b.m, c = { out: 0, disc: 0 };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x, v = m[k];
      if (!v) continue;
      const near = n[k] | (x > 0 ? n[k - 1] : 0) | (x + 1 < W ? n[k + 1] : 0) | (y > 0 ? n[k - W] : 0) | (y + 1 < H ? n[k + W] : 0);
      const at = Math.hypot(x + 0.5 - STEP_DISC[0], y + 0.5 - STEP_DISC[1]) <= STEP_DISC_R ? 'disc' : 'out';
      if (v & 1 && !(near & 1)) c[at]++;
      if (v & 2 && !(near & 2)) c[at]++;
    }
  }
  return c;
};
const apart = (f, g) => { let n = 0; for (let i = 0; i < f.img.data.length; i += f.img.ch) if (Math.max(Math.abs(f.img.data[i] - g.img.data[i]), Math.abs(f.img.data[i + 1] - g.img.data[i + 1]), Math.abs(f.img.data[i + 2] - g.img.data[i + 2])) > STRAY_T) n++; return n; };
const same = (f, g) => f.img.data.length === g.img.data.length && f.img.data.every((v, i) => v === g.img.data[i]);
const EDGE_K = Array.from({ length: 13 }, (_, i) => i + 1);
const xOf = (u) => +(2 + u).toFixed(6);
const start = () => ev('(() => { const g = __cmwSteps().glide; return g ? g.start : null; })()');

try {
  await view(1200, 800, false, false);
  const held = [];
  // (a fresh page at s, keyed as keyPoles says (true: as the app keys it), more: the state's other settings), each
  // frame of xs held in turn: a frame's last bits depend on the frames drawn before it, so the frames compared are
  // drawn in the same order
  const run = async (s, keyPoles, xs, more = {}, each = null) => {
    await open(s, more);
    if (keyPoles !== true) await ev(`__cmwSteps({ keyPoles: ${JSON.stringify(keyPoles)} }), 1`);
    const out = [];
    for (const x of xs) {
      const f = await frame(x);
      held.push(f.ok);
      f.start = await start();
      out.push(each ? await each(f, x) : f);
    }
    return out;
  };
  await open(90);
  const rows = info.lens = [];
  const rest = await frame(2), first = await frame(xOf(1 / 54));
  first.start = await start();
  for (const u of LENS_U) {
    const f = await frame(xOf(u));
    held.push(f.ok && Math.abs(f.u - u) < 1e-9);
    rows.push({ u, stray: stray(f) });
  }
  ok(`×1: the frames at u ${LENS_U.join(' / ')} have at most ${LENS_MAX.join(' / ')} stray pixels about the cut's image (the frames' own without the fading points)`,
    rows.every((r, i) => r.stray <= LENS_MAX[i]), rows);
  // (the start key's front alone, on a fresh page drawn in the same order)
  const [restS, firstS] = await run(90, 'start', [2, xOf(1 / 54)]);
  const near = Math.ceil(255 * (1 - first.start)) + 1;
  let most = 0;
  for (let i = 0; i < first.img.data.length; i += first.img.ch) {
    for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(first.img.data[i + c] - firstS.img.data[i + c]));
  }
  info.first = { front: apart(firstS, restS), frame: apart(first, rest), share: first.start, most, near, restSame: same(rest, restS) };
  ok(`×1: the start key's front at u 1/54 is at most ${FIRST_MAX} pixels from plane w₂ at rest (today's)`, info.first.front <= FIRST_MAX && info.first.restSame, info.first);
  ok('×1: the frame at u 1/54 is the start key\'s front within 255 (1 - share) + 1 levels', first.start > 0 && most <= near, info.first);
  for (const s of [90, 22.5]) {
    const xs = BYTE_U.map(xOf), own = await run(s, true, xs), nf = await run(s, false, xs);
    const byte = info['byte ' + s] = BYTE_U.map((u, i) => ({ u, same: same(own[i], nf[i]), start: own[i].start }));
    ok(`×${s === 90 ? 1 : '¼'}: from u 0.25 on each frame is byte-identical to the frame without the fading poles, with no start share`, byte.every((r) => r.same && !(r.start > 0)), byte);
  }
  // (the edge row: each frame's own edges, the frame without the fading poles', and the start key's front alone at the
  // share the frame drew it with; the step row: the frame's and the no-fade frame's one-pixel steps at the frame's
  // share's threshold)
  const stepT = (share) => Math.max(STEP_T0, STRAY_T * (share || 0));
  const ek = EDGE_K.map((k) => xOf(k / 54)), own = await run(90, true, ek, {}, (f) => ({ e: edges(f), share: f.start, st: steps1(f, stepT(f.start)) }));
  const nfS = [], nfE = await run(90, false, ek, {}, (f, x) => { nfS.push(steps1(f, stepT(own[ek.indexOf(x)].share))); return edges(f); });
  const stE = await run(90, 'start', ek, {}, (f, x) => edgesAt(f, own[ek.indexOf(x)].share || 0));
  info.edges = EDGE_K.map((k, i) => ({ k, own: own[i].e, share: own[i].share, nofade: nfE[i], start: stE[i], today: EDGE_TODAY[i] }));
  ok('×1: each frame at u k/54 below u 0.25 has at most min(today\'s, the no-fade frame\'s and the start key\'s at its drawn share) edges off the cut',
    info.edges.every((r) => r.own <= Math.min(r.today ?? Infinity, r.nofade + r.start)), info.edges);
  info.steps = EDGE_K.map((k, i) => ({ k, share: own[i].share, steps: newSteps(own[i].st, nfS[i]) }));
  ok(`×1: each frame at u k/54, k ≤ ${STEP_GATED}, has at most ${STEP_MAX.join(' / ')} one-pixel steps the frame without the fading poles has none of within 1 px, off #4101's disc`,
    info.steps.length === EDGE_K.length && info.steps.every((r, i) => i >= STEP_GATED || r.steps.out <= STEP_MAX[i]), info.steps.map((r) => r.k + ': ' + r.steps.out + ' (disc ' + r.steps.disc + ')').join(', '));
  // (the straightness row: the frames without the fading poles in the plain phase colouring, whose hard edges are sheet
  // changes alone, each column's boundaries against the twin's, where its front point jumps)
  const renderer = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), d = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : ''; })()`);
  const straight = info.straight = { renderer, rows: [] };
  for (const s of [90, 22.5]) {
    await run(s, false, STRAIGHT_U.map(xOf), { dc: 'phase' }, async (f, x) => {
      const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]);
      const xs = Array.from({ length: Math.ceil(W / STRAIGHT_DX) }, (_, i) => i * STRAIGHT_DX), cols = await ev(`__cmwSvTwinCols(3, ${f.u}, ${JSON.stringify(xs)})`);
      let teeth = 0;
      xs.forEach((cx, i) => {
        const z = cols[i], d = z.map((p, y) => (y + 1 < H && p && z[y + 1] ? Math.hypot(z[y + 1][0] - p[0], z[y + 1][1] - p[1]) : Infinity));
        // (a jump: a step more than JUMP times the larger of its neighbours', or to or from no point)
        const jump = (y) => y >= 0 && y + 1 < H && (!(d[y] < Infinity) || d[y] > STRAIGHT_JUMP * Math.max(d[y - 1] || 0, d[y + 1] || 0, 1e-12));
        for (let y = 0; y + 1 < H; y++) {
          if (Math.abs(y - ay) <= STRAY_R || Math.abs(y + 1 - ay) <= STRAY_R) continue;
          const p = ch * (y * W + cx), q = p + ch * W;
          if (!(Math.max(Math.abs(b[p] - b[q]), Math.abs(b[p + 1] - b[q + 1]), Math.abs(b[p + 2] - b[q + 2])) > STRAY_T)) continue;
          if (![y - 1, y, y + 1].some(jump)) teeth++;
        }
      });
      straight.rows.push({ s, u: +(x - 2).toFixed(6), teeth });
    });
  }
  const ref = /llvmpipe/.test(renderer);
  ok(`straightness: no frame without the fading poles at u ${STRAIGHT_U[0]}-${STRAIGHT_U[STRAIGHT_U.length - 1]} draws a sheet boundary 1.5 px or more from the CPU twin's (${ref ? 'gated' : 'info'} on ${renderer})`,
    !ref || straight.rows.every((r) => r.teeth === 0), straight);
  ok('control: each frame is held at its u', held.every(Boolean), held);
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}

return { pass: fails.length === 0, fails, info };
