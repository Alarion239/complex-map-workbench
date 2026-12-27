// sin(z)/(z+1)'s own glide and its plane at rest cover the strip's image next to the map's pole, with no paper and no
// wrong colour there (#3988, the epic #3986). The scene: sin(z)/(z+1) typed as the only step, on the default page's
// strip |Im z| < π/2 (srcView s 52, 1200 x 800), its colour plane w₁, the regions at the page's opacity, drawn bare,
// grid lines and strokes off. The step's glide is its zoom path H_u(z) = f(u z)/u (natpaths.js's genericZoomNat about 0,
// where f(0) = 0 and f'(0) = 1), so its pole moves from -1/u to f's own pole -1 as u -> 1, and the strip's points next to
// that pole carry to the pane's edges and past them: a frame shows the strip's picture there only if it covers them.
// The reference, a float64 one in the page (REF): at each device pixel w of a grid every STEP CSS px, H_u's points over
// w in the strip, found by Newton's method on H_u from the strip's own points carried forward (H_u of a grid DZ apart
// over |Re z| <= X_MAX, and of a polar grid about the pole, -1/u, from POLE_R0 out), each seed kept in the block of
// BLOCK device px its image falls in and tried at the pixels of the 5 x 5 blocks about it. The points are put front to
// back by the glide's sheet key (__cmwSvKey(1, u); at rest __cmwSvKey(1)) through Inverse.order, composited at the
// regions' opacity (the farthest opaque), each coloured as plane w₁ at rest Everywhere colours its image f(z) (Q: the
// colour plane's own picture, read bilinear). A pixel left out: within 1.5 px of the image of the strip's edge (the
// level's sign about one of its points changes over 1.5 px of w), one whose composite needs a point whose f(z) is off Q
// or by a colour line of Q (unknown), and, for the colour row, one by a colour line of the frame (__giRange over 12).
// Rows, Inside regions, at rest on w₁ (x 1, H = f) and held at x of XS with the fix-up landed:
// - paper: of the pixels the strip's image covers, at most PAPER_MAX show the paper (within 8 levels of it);
// - colour: of the pixels compared, at most COLOUR_MAX are more than COLOUR_TOL levels off the reference in a channel;
// - flicker, held at each pair of FLICKER_PAIRS (0.01 apart): of the pixels whose two references are known, by no colour
//   line of either frame, at most FLICKER_MAX change from one frame to the next by more than FLICKER_TOL beyond the
//   reference's own change in a channel (a pixel whose frames are both the reference's colour within 16 levels counts
//   at most 32);
// - Everywhere, held at x of XS: no pixel shows the paper (the whole plane covers the pane).
// Controls:
// - the truth check: at x 0.999 the reference with the grid twice as dense and the polar grid twice as fine changes the
//   covered set (the pixels with a point in the strip) on at most TRUTH_MAX of the pixels;
// - the colour row sees a wrong picture: the frame held at x 0.75, graded against the reference at x 0.97, is more than
//   COLOUR_TOL off on more than CONTROL_MIN of the pixels compared;
// - the flicker row passes a frame drawn from the right points: over the pixels each pair's frames draw (neither shows
//   the paper), at most FLICKER_MAX flicker.
// Each frame's path (__cmwSteps().glide: 'inverse' or 'mesh'), its reason and the reference's counts are in info.
// Must-fail at 46722caa5 (llvmpipe, Vulkan 1.4.318, dpr 1; the same in 3 runs): Inside regions takes the inverse pass
// at every x (its NEWT op, seeded about the regions' anchors, reaches no point within about 1 of the pole -1/u), and
// its frames leave the right part of the pane as paper: of the covered pixels 40.75 % at x 0.75, 40.88 % at 0.97 and
// 40.91 % at 0.999; there the frame stands still while the picture moves, so the flicker reads 3.33 % (0.96 to 0.97) and
// 4.57 % (0.989 to 0.999) (0.08 % from 0.74 to 0.75, not a must-fail). Plane w₁ at rest (the carried mesh) leaves
// 1.65 % as paper in two straight-edged wedges at the pane's bottom edge. Where the frames draw they are the reference's
// colour (0 pixels past 43 at every frame), and the drawn pixels' flicker is 0: the colour rows and the Everywhere rows
// pass today. The controls read: the truth check 0 pixels, the wrong frame 8,258 of 9,716 pixels off.
// With the glide forced onto the carried mesh (__cmwForceForward(['__svGlide']), the path #3671's seed check gave it;
// a scratch probe, not this suite) the frames leave paper in straight-edged wedges at the pane's edges, 0 to 13.7 % from
// x 0.81 (2.75 % at 0.97, 13.72 % at 0.999), and colour more than 16 levels off on up to 8.8 % (14.4 % without the
// fix-up): every such pixel's points lie 0.03 to 0.3 from the pole.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the steps view (ci/suite_views.js). Prints
// {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PD = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pixel_diff.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const VIEW_W = 1200, VIEW_H = 800;     // px: the page
const WAIT = 180000;                   // ms: the waits for the page, a frame and the warm-up
const XS = [0.75, 0.97, 0.999];        // the glide's places held (rvF's frames on #3671)
const STEP = 4;                        // CSS px between the reference's pixels
const BLOCK = 6;                       // device px: the blocks the seeds are kept in
const DZ = 0.02, X_MAX = 40;           // the forward grid of the strip: its spacing and half-length (a point past it lies over |w| < 0.07)
// the polar grid about the pole: radii POLE_R0 to POLE_R1 on POLE_RINGS rings, log-spaced, and POLE_RAYS rays. H_u's image
// of a ring of radius r lies about |w| = |res| / r, so a ring step is 0.8 % of |w| and a ray step 1.2 % of it: about 5 and
// 7 device px at the pane's corners (|w| about 10), inside the 5 x 5 blocks a seed is tried in
const POLE_R0 = 1e-4, POLE_R1 = 0.6, POLE_RINGS = 1100, POLE_RAYS = 512;
const PAPER_TOL = 8;                   // levels: a pixel this close to the paper in every channel shows the paper
// PAPER_MAX, COLOUR_MAX: the epic's (#3986) bars, 0.2 % of the covered pixels; COLOUR_TOL its colour tolerance at dpr 1
// (58 at dpr 2): a pixel of a frame drawn from the right points is off by its interpolation alone, under 16 levels on
// the inverse pass's frames (0.18 % over 16 at worst at x 0.7 to 0.999)
const PAPER_MAX = 0.002, COLOUR_MAX = 0.002;
// FLICKER_TOL: levels a pixel's change over 0.01 of x may differ from the reference's (rvF's flip threshold, 40);
// FLICKER_MAX: the share of the pixels that may: the frame's own change against the picture's, as a flat share of the pane
// counts the picture's own motion (this map's reference changes on 1.4 to 7.6 % of the pixels per 0.01 of x from 0.70)
const FLICKER_TOL = 40, FLICKER_MAX = 0.005;
// the pairs of places 0.01 apart whose flicker is read (the second of each is one of XS)
const FLICKER_PAIRS = [[0.74, 0.75], [0.96, 0.97], [0.989, 0.999]];
const TRUTH_MAX = 0.001;               // the share of pixels whose cover changes with the reference twice as dense
const CONTROL_MIN = 0.1;               // the share of the pixels the wrong frame's grading sees off
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'custom', params: { expr: 'sin(z)/(z+1)', cut: 180 }, on: true }];
// the page's reference: __pwRef(Q, F, g, o) of the frame F (RGBA bytes) whose map is g.H in the camera g.view (CSS
// g.w x g.h), against the colour plane's frame Q; o: { u (null at rest), scope, paper, tol, dense (the truth check's
// grids), tag (its covered set kept under it) } -> { n, edge, covered, paper, cmp, over, unknown, ms }
const REF = `${PD.SCRIPT}
window.__pwRef = (Q, F, g, o) => {
  const c = document.getElementById('canvasL'), W = c.width, Ht = c.height, dpr = W / g.w, v = g.view, H = g.H, C = (re, im) => ({ re, im });
  const t0 = performance.now(), step = Math.round(${STEP} * dpr), B = ${BLOCK}, k = o.u == null ? __cmwSvKey(1) : __cmwSvKey(1, o.u);
  const prep = { win: k.win, R: k.R, rs: k.rs, sing: k.sing.map((p) => CX.C(p[0], p[1])), per: k.per && CX.C(k.per[0], k.per[1]) };
  const key = (z) => Inverse.sheetKey(prep, z, null);
  const L = o.scope === 'in' ? Region.levelOf((__cmwShapes().shapes || []).find((q) => q.id === 's1')) : null;
  const steps = __cmwP().steps, f = Funcs.stageFunctions(steps, steps.map((st) => Funcs.build(st)))[1];
  const A = g.alpha, pole = C(-1 / (o.u == null ? 1 : o.u), 0), d = o.dense ? 2 : 1;
  const w2p = (w) => [((w.re - v.cx) * v.s + g.w / 2) * dpr - 0.5, (g.h / 2 - (w.im - v.cy) * v.s) * dpr - 0.5];
  const s2w = (x, y) => C(v.cx + (x / dpr - g.w / 2) / v.s, v.cy - (y / dpr - g.h / 2) / v.s);
  const BW = Math.ceil(W / B), BH = Math.ceil(Ht / B), blocks = new Array(BW * BH);
  const put = (z) => {
    if (L && !(L(z) > 0)) return;
    const w = H(z); if (!w || !isFinite(w.re) || !isFinite(w.im)) return;
    const [x, y] = w2p(w), bx = Math.floor(x / B), by = Math.floor(y / B);
    if (bx < -1 || by < -1 || bx > BW || by > BH) return;
    const i = Math.max(0, Math.min(BH - 1, by)) * BW + Math.max(0, Math.min(BW - 1, bx)), q = blocks[i] || (blocks[i] = []);
    if (q.length >= 40 * d) return;
    for (const s of q) if (Math.abs(s.re - z.re) + Math.abs(s.im - z.im) < 0.03 / d) return;
    q.push(z);
  };
  const dz = ${DZ} / d, Y = L ? Math.PI / 2 : 12, X = L ? ${X_MAX} : 18;
  for (let re = -X; re <= X; re += dz) for (let im = -Y + dz / 2; im < Y; im += dz) put(C(re, im));
  const NR = ${POLE_RINGS} * d, NA = ${POLE_RAYS} * d;
  for (let i = 0; i < NR; i++) { const r = ${POLE_R0} * Math.pow(${POLE_R1 / POLE_R0}, i / (NR - 1)); for (let j = 0; j < NA; j++) { const a = (j + 0.5) * 2 * Math.PI / NA; put(C(pole.re + r * Math.cos(a), pole.im + r * Math.sin(a))); } }
  // (Newton's method on H from s toward w, its step bounded; the point when |H(z) - w| <= 1e-9 (1 + |w|))
  const solve = (z, w) => {
    for (let it = 0; it < 50; it++) {
      const a = H(z), h = 1e-7 * (1 + Math.hypot(z.re, z.im)), b = H(C(z.re + h, z.im));
      if (!a || !b) return null;
      const dd = C((b.re - a.re) / h, (b.im - a.im) / h), n2 = dd.re * dd.re + dd.im * dd.im, r = C(a.re - w.re, a.im - w.im);
      if (!(n2 > 0) || !isFinite(n2)) return null;
      let st = C((r.re * dd.re + r.im * dd.im) / n2, (r.im * dd.re - r.re * dd.im) / n2);
      const sl = Math.hypot(st.re, st.im), mx = 0.5 + 0.25 * Math.hypot(z.re, z.im);
      if (sl > mx) st = C(st.re * mx / sl, st.im * mx / sl);
      z = C(z.re - st.re, z.im - st.im);
      if (!isFinite(z.re) || !isFinite(z.im)) return null;
      if (sl < 1e-13 * (1 + Math.hypot(z.re, z.im))) break;
    }
    const a = H(z);
    return a && Math.hypot(a.re - w.re, a.im - w.im) <= 1e-9 * (1 + Math.hypot(w.re, w.im)) ? z : null;
  };
  // (|H'(z)| in device px a unit of z)
  const dpx = (z) => { const h = 1e-6 * (1 + Math.hypot(z.re, z.im)), a = H(z), b = H(C(z.re + h, z.im)); return Math.hypot(b.re - a.re, b.im - a.im) / h * v.s * dpr; };
  const inQ = (z) => { const fz = f(z); if (!fz || !isFinite(fz.re) || !isFinite(fz.im)) return null; const [x, y] = w2p(fz); return x >= 2 && y >= 2 && x < W - 3 && y < Ht - 3 ? [x, y] : null; };
  const colAt = (x, y) => { const qx = Math.floor(x), qy = Math.floor(y), ax = x - qx, ay = y - qy, at = (xx, yy, ch) => Q[4 * (yy * W + xx) + ch]; return [0, 1, 2].map((ch) => (1 - ay) * ((1 - ax) * at(qx, qy, ch) + ax * at(qx + 1, qy, ch)) + ay * ((1 - ax) * at(qx, qy + 1, ch) + ax * at(qx + 1, qy + 1, ch))); };
  const P = o.paper, isPaper = (i) => !!P && [0, 1, 2].every((ch) => Math.abs(F[i + ch] - P[ch]) <= ${PAPER_TOL});
  const res = { n: 0, edge: 0, covered: 0, paper: 0, cmp: 0, over: 0, unknown: 0 }, cov = [], ws = [], kp = [], kc = [];
  for (let py = step >> 1; py < Ht; py += step) for (let px = step >> 1; px < W; px += step) {
    const w = s2w(px + 0.5, py + 0.5), bx = Math.floor(px / B), by = Math.floor(py / B), pts = [];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      if (by + b < 0 || by + b >= BH || bx + a < 0 || bx + a >= BW) continue;
      for (const s of blocks[(by + b) * BW + bx + a] || []) { const z = solve(s, w); if (z && !pts.some((q) => Math.hypot(q.re - z.re, q.im - z.im) < 1e-6 * (1 + Math.hypot(z.re, z.im)))) pts.push(z); }
    }
    let edge = false; const inside = [];
    for (const z of pts) {
      if (L) {
        const e = 1.5 / Math.max(1e-9, dpx(z)), in0 = L(z) > 0;
        for (let j = 0; j < 8 && !edge; j++) { const a = j * Math.PI / 4; if ((L(C(z.re + e * Math.cos(a), z.im + e * Math.sin(a))) > 0) !== in0) edge = true; }
        if (!in0) continue;
      }
      inside.push({ z, D: key(z), lam: null });
    }
    cov.push(edge ? 2 : inside.length ? 1 : 0); if (o.tag) ws.push([+w.re.toFixed(3), +w.im.toFixed(3), inside.map((q) => [+q.z.re.toFixed(4), +q.z.im.toFixed(4)])]);
    const i = 4 * (py * W + px);
    if (o.keep) { kp.push(i); kc.push(edge ? -1 : P ? P[0] : -1, P ? P[1] : -1, P ? P[2] : -1); }
    if (edge) { res.edge++; continue; }
    res.n++;
    if (!inside.length) continue;
    res.covered++;
    const lay = Inverse.order(inside), col = [0, 0, 0];
    let T = 1, unknown = false;
    for (let j = 0; j < lay.length && T >= 1 / 255 && !unknown; j++) {
      const a = j === lay.length - 1 ? 1 : A, wt = T * a, q = inQ(lay[j].z);
      if (!q) { if (wt * 255 > o.tol / 2) unknown = true; }
      else {
        const rg = __giRange(Q, W, Math.floor(q[0]), Math.floor(q[1]));
        if (rg > 12 && wt * rg > o.tol / 2) unknown = true;
        else { const cq = colAt(q[0], q[1]); for (let ch = 0; ch < 3; ch++) col[ch] += wt * cq[ch]; }
      }
      T *= 1 - a;
    }
    if (o.keep) for (let ch = 0; ch < 3; ch++) kc[kc.length - 3 + ch] = unknown ? -1 : Math.round(col[ch]);
    if (isPaper(i)) { res.paper++; continue; }
    if (unknown) { res.unknown++; continue; }
    if (__giRange(F, W, px, py) > 12) continue;
    res.cmp++;
    if (Math.max(...[0, 1, 2].map((ch) => Math.abs(F[i + ch] - col[ch]))) > o.tol) res.over++;
  }
  if (o.tag) { (window.__pwCov || (window.__pwCov = {}))[o.tag] = cov; (window.__pwWs || (window.__pwWs = {}))[o.tag] = ws; }
  if (o.keep) (window.__pwRefs || (window.__pwRefs = {}))[o.keep] = { px: kp, c: kc };
  res.ms = Math.round(performance.now() - t0);
  return res;
};
// the share of the pixels whose cover differs between two references kept under a and b
window.__pwCovDiff = (a, b) => { const A = __pwCov[a], B = __pwCov[b], ex = []; let n = 0; for (let i = 0; i < A.length; i++) if (A[i] !== B[i] && A[i] !== 2 && B[i] !== 2) { n++; if (ex.length < 12) ex.push({ a: A[i], b: B[i], w: __pwWs[a][i].slice(0, 2), za: __pwWs[a][i][2], zb: __pwWs[b][i][2] }); } return { share: n / A.length, n, ex }; };
// the flicker between the kept frames a and b (their references kept under the same tags): of the sampled pixels where
// both references are known, the share where the frame's change from a to b differs from the reference's by more than
// FLICKER_TOL in a channel, |(F_b - R_b) - (F_a - R_a)|; and the shares where each changes by more than FLICKER_TOL
window.__pwFlicker = (a, b) => {
  const FA = window.__heldPx[a], FB = window.__heldPx[b], RA = __pwRefs[a], RB = __pwRefs[b];
  const c = document.getElementById('canvasL'), W = c.width, P = window.__pwPaper, paper = (F, i) => [0, 1, 2].every((ch) => Math.abs(F[i + ch] - P[ch]) <= ${PAPER_TOL});
  let n = 0, fl = 0, ff = 0, rf = 0, nd = 0, fd = 0;
  for (let k = 0; k < RA.px.length; k++) {
    const i = RA.px[k], x = (i / 4) % W, y = Math.floor(i / 4 / W);
    if (RA.c[3 * k] < 0 || RB.c[3 * k] < 0 || __giRange(FA, W, x, y) > 12 || __giRange(FB, W, x, y) > 12) continue;
    n++;
    let e = 0, df = 0, dr = 0;
    for (let ch = 0; ch < 3; ch++) {
      const fa = FA[i + ch], fb = FB[i + ch], ra = RA.c[3 * k + ch], rb = RB.c[3 * k + ch];
      e = Math.max(e, Math.abs((fb - rb) - (fa - ra))); df = Math.max(df, Math.abs(fb - fa)); dr = Math.max(dr, Math.abs(rb - ra));
    }
    if (e > ${FLICKER_TOL}) fl++; if (df > ${FLICKER_TOL}) ff++; if (dr > ${FLICKER_TOL}) rf++;
    if (!paper(FA, i) && !paper(FB, i)) { nd++; if (e > ${FLICKER_TOL}) fd++; }
  }
  const r = (v, m = n) => +(v / Math.max(1, m)).toFixed(5);
  return { n, flicker: r(fl), frame: r(ff), ref: r(rf), drawn: nd, flickerDrawn: r(fd, nd) };
};
1`;
// the pixels of a kept frame that show the paper
const PAPER_PX = (tag) => `(() => { const F = window.__heldPx[${JSON.stringify(tag)}], P = window.__pwPaper; let n = 0; for (let i = 0; i < F.length; i += 4) if ([0, 1, 2].every((ch) => Math.abs(F[i + ch] - P[ch]) <= ${PAPER_TOL})) n++; return n; })()`;
// the glide's record of the frame on the pane, for the reference (its map, camera and opacity) and for info
const REC = '(() => { const g = __cmwSteps().glide; return g && Object.assign({}, g, { alpha: __cmwLook("s1").alpha }); })()';
const recInfo = () => ev('(() => { const g = __cmwSteps().glide; return g ? { u: g.u, path: g.path, reason: g.reason } : null; })()');
// (the reference of a kept frame, in the page: tag's pixels, the record rec (an expression), at u)
const refOf = (tag, rec, u, scope, o = {}) => ev(`(() => { const g = ${rec}; return __pwRef(window.__heldPx.Q, window.__heldPx[${JSON.stringify(tag)}], g, Object.assign({ u: ${u == null ? 'null' : u}, scope: '${scope}', paper: window.__pwPaper, tol: window.__pwTol }, ${JSON.stringify(o)})); })()`, 600000);
await view(VIEW_W, VIEW_H, false, false);
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
const ns = 'spw' + Date.now();
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify({ v3: true, v4: true, v5: true, v6: true, shapes: SHAPES, steps: STEPS, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 52 } }))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: WAIT, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane') && !!window.GLR` });
await ev(REF);
await ev(`__cmwSet('lines', false); __cmwHideStrokes(true); __cmwSteps({ bare: true }); 1`);
await ev(`(() => { const h = __cmwLook('s1').plane, d = __cmwLook('s1').dpr; window.__pwPaper = /^#[0-9a-f]{6}$/i.test(h) ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : null; window.__pwTol = d > 1.5 ? 58 : 43; return 1; })()`);
info.paper = await ev('window.__pwPaper'); info.tol = await ev('window.__pwTol');
ok('the page names its paper', Array.isArray(info.paper), info.paper);
// (Q: plane w₁ at rest Everywhere, the colour plane's own picture)
const rest = async (scope) => {
  await ev(`__cmwSteps({ scope: '${scope}', go: 1, now: true }); 1`);
  return settled({ max: WAIT, until: `__cmwSteps().x === 1 && !__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
};
ok('plane w₁ at rest Everywhere is drawn (the colour source)', (await rest('all')).ok && await grab('Q'), null);
// (a frame held at x: the thread placed there, the frame of that place drawn and its fix-up landed)
const held = async (x, tag) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  const s = await settled({ max: WAIT, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${x}) < 1e-9; })() && __cmwSvFixed() && ${DRAWN}` });
  return s.ok && await grab(tag);
};
for (const scope of ['in', 'all']) {
  const S = info[scope] = {};
  await ev(`__cmwSteps({ scope: '${scope}', go: 0, now: true }); 1`);
  const warm = await settled({ max: WAIT, until: `__cmwSteps().x === 0 && __cmwSteps().ready.ready && __cmwSteps().invWarm && ${DRAWN}` });
  ok(`${scope}: plane z is drawn and its glides warm`, warm.ok, warm.busy);
  for (const x of XS) {
    const tag = `${scope}:${x}`, still = await held(x, tag), rec = await recInfo();
    const r = S[x] = Object.assign({ still, rec }, !still ? {} : scope === 'in' ? await refOf(tag, REC, x, scope, { keep: tag }) : { paper: await ev(PAPER_PX(tag)) });
    ok(`${scope}, held at x ${x}: the frame is drawn and held still`, still && !!rec && Math.abs(rec.u - x) < 1e-9, r);
    if (scope === 'in') {
      ok(`Inside regions, held at x ${x}: at most ${PAPER_MAX * 100} % of the strip's image shows the paper`, r.covered > 1000 && r.paper <= PAPER_MAX * r.covered, r);
      ok(`Inside regions, held at x ${x}: at most ${COLOUR_MAX * 100} % of the pixels compared are off the reference's colour`, r.cmp > 1000 && r.over <= COLOUR_MAX * r.cmp, r);
    } else ok(`Everywhere, held at x ${x}: no pixel shows the paper`, r.paper === 0, r);
    await ev('window.__svScrubUp && window.__svScrubUp(), 1');
  }
  if (scope === 'in') {
    // the flicker over 0.01 of x, each pair's first frame held and read as its second was
    info.flicker = {};
    for (const [x0, x1] of FLICKER_PAIRS) {
      const t0 = `in:${x0}`, still = await held(x0, t0), r0 = still ? await refOf(t0, REC, x0, 'in', { keep: t0 }) : null;
      const f = info.flicker[`${x0}-${x1}`] = Object.assign({ still, ref0: r0 && { covered: r0.covered, paper: r0.paper } }, still ? await ev(`__pwFlicker('${t0}', 'in:${x1}')`) : {});
      ok(`Inside regions, x ${x0} to ${x1}: at most ${FLICKER_MAX * 100} % of the pixels change by more than ${FLICKER_TOL} levels beyond the reference's change`, still && f.n > 1000 && f.flicker <= FLICKER_MAX, f);
      ok(`control: Inside regions, x ${x0} to ${x1}, the pixels the frames draw (neither shows the paper): at most ${FLICKER_MAX * 100} % flicker`, still && f.drawn > 1000 && f.flickerDrawn <= FLICKER_MAX, f);
      await ev('window.__svScrubUp && window.__svScrubUp(), 1');
    }
    // the truth check, at x 0.999, and the control of the colour row (x 0.75's frame graded at x 0.97)
    await held(0.999, 'tc');
    const a = await refOf('tc', REC, 0.999, 'in', { tag: 'one' }), b = await refOf('tc', REC, 0.999, 'in', { tag: 'two', dense: true });
    const diff = await ev("__pwCovDiff('one', 'two')");
    info.truth = { one: a, two: b, diff };
    ok(`the reference at x 0.999, twice as dense, changes the strip's cover on at most ${TRUTH_MAX * 100} % of the pixels`, diff.share <= TRUTH_MAX && a.covered > 1000, info.truth);
    await held(0.97, 'c97');
    const c = info.control = await refOf('in:0.75', REC, 0.97, 'in');
    ok(`control: x 0.75's frame graded against the reference at x 0.97 is off on more than ${CONTROL_MIN * 100} % of the pixels compared`, c.cmp > 1000 && c.over > CONTROL_MIN * c.cmp, c);
    // plane w₁ at rest Inside regions: H = f, the plane's own key
    const st = (await rest('in')).ok && await grab('rest');
    const rr = info.rest = Object.assign({ still: st, path: await ev('(() => { const r = __cmwSteps().rest; return r && r.path; })()') },
      st ? await refOf('rest', `(() => { const m = __cmwLook('s1'), steps = __cmwP().steps; return { H: Funcs.stageFunctions(steps, steps.map((q) => Funcs.build(q)))[1], view: m.view, w: m.W / m.dpr, h: m.H / m.dpr, alpha: m.alpha }; })()`, null, 'in') : {});
    ok('Inside regions, plane w₁ at rest: the frame is drawn and still', st, rr);
    ok(`Inside regions, plane w₁ at rest: at most ${PAPER_MAX * 100} % of the strip's image shows the paper`, rr.covered > 1000 && rr.paper <= PAPER_MAX * rr.covered, rr);
    ok(`Inside regions, plane w₁ at rest: at most ${COLOUR_MAX * 100} % of the pixels compared are off the reference's colour`, rr.cmp > 1000 && rr.over <= COLOUR_MAX * rr.cmp, rr);
  }
}
return { pass: fails.length === 0, fails, info };
