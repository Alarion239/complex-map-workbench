// A Repeat chain's forced cuts drawn as cuts (#4118): where the colour of a Repeat chain's plane jumps because the
// solver's root order does (the first covering member's rule, InvRept's REPT section), the page marks the jump as a cut,
// the dashed bank of a carried cut with the dot at its branch point (drawReptCuts), only where the cuts are exact
// (Inverse.reptCuts: straight rays out from the branch points that the step maps into themselves). The scene is the
// gallery's Newton's map for z³ − 1 (test/lib/parked_kit.js) repeated ×3 and ×5, parked on plane 1, Inside regions,
// with the colour plane at the source (T 0), so the seams show. The cuts' pixels are the pixels of the left canvas
// (read through its lossless PNG) that differ from the same frame with the cuts hidden (__cmwCutsHidden); the region's
// edge image is the pixels that differ between the frame with the shapes' strokes (its outline) and without
// (__cmwHideStrokes). Pixels are counted inside the canvas less a margin of MARGIN of its shorter side (the rulers).
// - at rest, ×3 and ×5:
//   (a) the cut pixels lie on the two rays out from ω and ω² (at 120° and 240°) or on their dots: none farther than
//       RAY_PX CSS px from both rays and DOT_PX from both branch points; nothing on the ray from 1 (the order's second and
//       third roots swap there, the first, the colour's, does not);
//   (b) none of them lies on the region's edge image farther than RAY_PX from the rays and DOT_PX from the branch points;
//       control: the edge image has pixels there;
//   (c) their count is fixed: the same in two drawings, and within the bounds the rays' geometry gives: each ray's
//       visible length L (device px) under a halo HALO_PX CSS px wide (k device px each), dashed [6, 4] with round caps
//       (so a halo dash covers HALO_DUTY of each 10 px), at least (L − DASH_PERIOD k) HALO_DUTY (HALO_PX k − 2) and at
//       most (L + HALO_PX k) (HALO_PX k + 2) + the two dots, π (DOT_R k + 1)² each (one device px of anti-aliasing
//       either side). The counts are in info: 1441 at ×3 and 1442 at ×5 in a bound of [424, 1962] at dpr 1 (6 runs,
//       llvmpipe, Vulkan 1.4.318, 2026-12-26).
// - no cut where there is no exact one: Newton's map for z³ − i ×3 (its seams are not all on forced cuts, InvRept's
//   head) and the gallery's step not repeated (×1: no REPT op) draw no cut pixel and list no forced cut
//   (__cmwCutCurves().rept); control: the gallery ×3 lists two;
// - in the glide, ×3 and ×5 (GLIDE_NS), at rail positions GLIDE_FIRST (in the first copy: the head alone) and
//   GLIDE_US (later copies), each a REPT frame with a head (the record's ops): the frames draw cut pixels and list
//   their forced cuts, in the first copy the head's two rays (CUTS_FIRST), later the head's two and the step's two
//   carried by the head (CUTS_LATER); the cuts lie on the frame's seams: of the profiles across the listed cuts on the
//   bare frame (__cmwSteps({ bare }): the colour layer alone; seamProfiles), at least SEAM_SHARE_MIN cross one (the rest
//   are where the region's edge image or the other cut runs close beside, a junction), in the first copy at least
//   SEAM_SHARE_FIRST (there the head's first root jumps across its ray at 240° as across its ray at 120°, but the
//   member shown, the first that covers, is the same on both sides of it: its profiles cross no seam); each listed cut
//   lies on a seam of its own frame: of its own profiles at least SEAM_SHARE_MIN cross one (a cut with none, its
//   line within PROFILE_SKIP of its start or outside the margin, is not read); across the frames at u − GLIDE_DU, u
//   and u + GLIDE_DU no cut flickers (a pixel FLICK_TOL inside a cut's line at u and outside it at both neighbours, or
//   the reverse), and the cuts move with the plane: the lines at u − GLIDE_DU and u + GLIDE_DU differ (control). The
//   frames are read once the canvas holds still (grab).
// Must-fail: on the base (no forced cuts drawn) (c), the two listed and the glide's presence and seam rows fail (and the
// flicker row's control). By hand (once each, 2026-12-26): reptCuts keeping the rays across which any root jumps (the
// ray from 1 at 0° too) fails (a) (785 and 787 pixels off the rays at ×3 and ×5); drawReptCuts with the image of the
// square's edge Re z = 2 (the ray from 2 at 90° carried by the step's map) added fails (b) (246 and 183 on the edge
// image); a frame's step rays drawn in its plane uncarried fails the seam row (SEAM_SHARE_MIN's must-fail); reptCuts
// keeping rays that are not exact (the completeness and the step's map left unchecked) draws a cut for z³ − i (530
// pixels). The ×1 row's guard rests on how the code is built: a step that is not repeated plans no REPT op. The first
// copy's rows: at e9a38a1bd its frames are the plain ops AFF RAT3 AFF, which list and draw no forced cut (the presence
// and seam rows fail, and the flicker row's control). The per-cut seam row at b205adc90 (every head ray listed, 1 run,
// llvmpipe, Vulkan 1.4.318, 2026-12-28): the first copy's 240° ray reads 0 (×3, u 0.15), 0.12 to 0.15 (×3 at 0.25,
// ×5 at 0.15) and 0.37 to 0.43 (×3 at 0.33) of its profiles on a seam, its 120° ray 1; every later copy's cut 0.94
// to 1.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the steps view (ci/suite_views.js). Prints
// {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const VIEW_W = 1440, VIEW_H = 900;     // px: the page
const SETTLE = 60000;                  // ms: the waits for the page and for the plane
const MARGIN = 0.14;                   // share of the canvas's shorter side left out on every side (the rulers)
const NS = [3, 5];                     // the rest rows' repeat counts
const BRANCH = [[-0.5, Math.sqrt(3) / 2, 120], [-0.5, -Math.sqrt(3) / 2, 240]];   // ω and ω² and their rays' angles (deg)
// CSS px: a cut's halo is HALO_PX wide (strokeCurves), so its pixels lie within HALO_PX / 2 of the ray, one px more for
// the anti-aliasing: RAY_PX; the dot (branchDot) has radius DOT_R and a 1.5 px ring, DOT_PX with the anti-aliasing
const HALO_PX = 3.5, RAY_PX = HALO_PX / 2 + 1, DOT_R = 4.25, DOT_PX = DOT_R + 1;
const DASH_PERIOD = 10, HALO_DUTY = (6 + HALO_PX) / DASH_PERIOD;   // the dash pattern [6, 4], round caps
const STEP_I = 'z-(z^3-i)/(3*z^2)';   // Newton's map for z³ − i: a REPT op whose cuts are not exact
const SQUARE = { a: [-2, -2], b: [2, 2] };   // the gallery example's region
const VIEW_SCALE = 140;                // px per unit of the z³ − i scene
// (GLIDE_FIRST: by repeat count; at ×3 also where the head's 240° ray nears its seam, 0.33)
const GLIDE_NS = [3, 5], GLIDE_FIRST = { 3: [0.15, 0.25, 0.33], 5: [0.15] }, GLIDE_US = [0.45, 0.55, 0.7, 0.85];
const GLIDE_DU = 0.0005, CUTS_FIRST = 2, CUTS_LATER = 4;
// CSS px: the dash pattern's gap, by which the flicker row widens the cut pixels; FLICK_TOL: how far inside or outside
// the line a pixel that flickers lies (a bank's chords lie within CUT_FLAT, 0.75 px, of its curve, and their samples
// slide along it from frame to frame, so its edge may move back by that much, with a px of anti-aliasing)
const DASH_GAP = 4, FLICK_TOL = 1;
const PROFILE_STEP = 4, PROFILE_SKIP = 30, PROFILE_W = 6, PROFILE_IN = 2, JUMP_K = 3, JUMP_MIN = 4;   // seamProfiles'
// SEAM_SHARE_MIN: the least share of a REPT frame's profiles that cross a seam, the smallest over its three frames.
// Readings at u 0.45, 0.55, 0.7, 0.85: ×3 0.9623, 0.9904, 1, 1, the same in 6 runs (llvmpipe, Vulkan 1.4.318,
// 2026-12-26, #4118; a deterministic frame, SD 0); ×5 1, 1, 1, 0.9912, the same in 6 runs (2026-12-26 and -27,
// #4140; SD 0), so "more is good", min(L − 2SD, L / 2) = 0.48. The must-fail (by hand: the step's rays drawn in the
// frame's plane uncarried) reads 0.1364, 0.4259, 0.129, 0.38; the halfway check puts the bar at least halfway from
// each u's reading to the mutant's, the largest of them (0.9904 + 0.4259) / 2 = 0.708, rounded up: 0.71
const SEAM_SHARE_MIN = 0.71;
// SEAM_SHARE_FIRST: the same in the first copy (GLIDE_FIRST, the head alone), where one of its two rays crosses no seam.
// Readings at u 0.15: ×3 0.5, ×5 0.5577, the same in 3 runs (llvmpipe, Vulkan 1.4.318, 2026-12-27, #4199; a
// deterministic frame, SD 0), so min(L − 2SD, L / 2) = 0.25; the must-fail (e9a38a1bd: no cut listed) reads 0, and
// halfway from 0.5 to it is 0.25
const SEAM_SHARE_FIRST = 0.25;
const { PARKED_DRAWN, loadGallery, parkInside } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'parked_kit.js'), 'utf8'))({ ev, settled, exampleNames });
const ready = () => settled({ max: SETTLE, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && typeof __cmwCutsHidden === "function" && !!window.GLR' });
const parked = async (what) => { const st = await settled({ max: SETTLE, until: PARKED_DRAWN }); ok(`${what}: the parked plane is drawn`, st.ok, st.busy); };
const fresh = async () => {
  await view(VIEW_W, VIEW_H, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=rc${Date.now()}&lang=en`);
  await ready();
};
// the gallery repeated n times, parked on plane 1 Inside regions, the colour plane at the source
const gallery = async (n) => {
  await fresh(); await loadGallery(SETTLE);
  await ev(`__cmwRepeat(1, ${n}); 1`); await settled({ max: SETTLE, panes: false });
  await parkInside(SETTLE);
  await ev('__cmwSteps({ T: 0 }); 1');
  await parked(`the gallery ×${n}`);
};
// the left canvas's pixels kept in the page under key (its lossless PNG), once the pane is drawn and two readings a
// settle apart are the same PNG (at most STABLE_READS readings: a frame parked mid-glide is redrawn once it is still)
const STABLE_READS = 10;
const grab = async (key, until = PARKED_DRAWN) => {
  let last = null, same = false;
  for (let i = 0; i < STABLE_READS && !same; i++) {
    await settled({ max: SETTLE, until });
    const png = await ev("document.getElementById('canvasL').toDataURL('image/png')");
    same = png === last; last = png;
  }
  ok(`the canvas under ${key} holds still within ${STABLE_READS} readings`, same, key);
  return ev(`(async () => {
    const c = document.getElementById('canvasL'), r = c.getBoundingClientRect();
    const im = new Image(); im.src = ${JSON.stringify(last)}; await im.decode();
    const o = new OffscreenCanvas(c.width, c.height), x = o.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    window.__rcPx = window.__rcPx || {};
    window.__rcPx[${JSON.stringify(key)}] = { d: x.getImageData(0, 0, c.width, c.height).data, W: c.width, H: c.height, k: c.width / r.width, r: [r.left, r.top] };
    return 1;
  })()`);
};
const toggle = (hook, on) => ev(`${hook}(${on}); 1`);
// the frame under key on and off a switch (cuts: __cmwCutsHidden; strokes: __cmwHideStrokes), each grabbed
const both = async (key, hook, until = PARKED_DRAWN) => { await grab(key + ':on', until); await toggle(hook, true); await grab(key + ':off', until); await toggle(hook, false); await settled({ max: SETTLE, until }); };
// the pixels inside the margin where frames a and b differ, as a list of [x, y] (device px) in the page (__rcMask[name])
const mask = (name, a, b) => ev(`(() => {
  const A = __rcPx[${JSON.stringify(a)}], B = __rcPx[${JSON.stringify(b)}], { W, H } = A, m = Math.round(Math.min(W, H) * ${MARGIN}), out = [];
  for (let y = m; y < H - m; y++) for (let x = m; x < W - m; x++) { const i = 4 * (y * W + x); if (A.d[i] !== B.d[i] || A.d[i + 1] !== B.d[i + 1] || A.d[i + 2] !== B.d[i + 2]) out.push(x, y); }
  (window.__rcMask = window.__rcMask || {})[${JSON.stringify(name)}] = out;
  return out.length / 2;
})()`);
// (a), (b), (c) on the masks 'cut' and 'edge' of the frame under key: the rays out from the BRANCH points
const restRows = (key) => ev(`(() => {
  const F = __rcPx[${JSON.stringify(key + ':on')}], { W, H, k } = F, m = Math.round(Math.min(W, H) * ${MARGIN});
  const dev = (re, im) => { const p = __cmwW2S('L', re, im); return [(p[0] - F.r[0]) * k, (p[1] - F.r[1]) * k]; };
  const rays = ${JSON.stringify(BRANCH)}.map(([re, im, a]) => { const t = a * Math.PI / 180; return { b: dev(re, im), d: [Math.cos(t), -Math.sin(t)] }; });
  const rayDist = (x, y) => Math.min(...rays.map(({ b, d }) => { const px = x - b[0], py = y - b[1], s = px * d[0] + py * d[1]; return s >= 0 ? Math.abs(px * d[1] - py * d[0]) : Math.hypot(px, py); }));
  const dotDist = (x, y) => Math.min(...rays.map(({ b }) => Math.hypot(x - b[0], y - b[1])));
  const near = (x, y) => rayDist(x, y) <= ${RAY_PX} * k || dotDist(x, y) <= ${DOT_PX} * k;
  const cut = __rcMask.cut, edge = new Set();
  for (let i = 0; i < __rcMask.edge.length; i += 2) edge.add(__rcMask.edge[i] + ',' + __rcMask.edge[i + 1]);
  let off = 0, onEdge = 0, edgeFar = 0; const offAt = [];
  for (let i = 0; i < cut.length; i += 2) {
    const x = cut[i] + 0.5, y = cut[i + 1] + 0.5;
    if (!near(x, y)) { off++; if (offAt.length < 8) offAt.push([cut[i], cut[i + 1]]); if (edge.has(cut[i] + ',' + cut[i + 1])) onEdge++; }
  }
  for (const id of edge) { const [x, y] = id.split(',').map(Number); if (!near(x + 0.5, y + 0.5)) edgeFar++; }
  // (each ray's length inside the margin, device px, by slabs)
  const L = rays.map(({ b, d }) => {
    let lo = 0, hi = Infinity;
    for (const [p, dd, a0, a1] of [[b[0], d[0], m, W - m], [b[1], d[1], m, H - m]]) {
      if (dd === 0) { if (p < a0 || p > a1) hi = -1; continue; }
      const t0 = (a0 - p) / dd, t1 = (a1 - p) / dd; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
    }
    return Math.max(0, hi - lo);
  });
  const h = ${HALO_PX} * k, lo = L.reduce((t, l) => t + Math.max(0, l - ${DASH_PERIOD} * k) * ${HALO_DUTY} * (h - 2), 0);
  const hi = L.reduce((t, l) => t + (l + h) * (h + 2), 0) + 2 * Math.PI * (${DOT_R} * k + 1) ** 2;
  return { bs: rays.map((r) => r.b.map((v) => +v.toFixed(2))), count: cut.length / 2, off, offAt, onEdge, edgeFar, L: L.map((l) => +l.toFixed(1)), lo: Math.floor(lo), hi: Math.ceil(hi), k };
})()`);
for (const n of NS) {
  const tag = `rest, ×${n}`;
  await gallery(n);
  await both('g', '__cmwCutsHidden');
  await both('s', '__cmwHideStrokes');
  const count = await mask('cut', 'g:on', 'g:off'); await mask('edge', 's:on', 's:off');
  const r = await restRows('g');
  await grab('again'); const again = await mask('same', 'g:on', 'again');
  const listed = await ev('__cmwCutCurves().filter((c) => c.rept).length');
  info[tag] = Object.assign({ listed, redrawn: again }, r);
  ok(`${tag}: (a) the cut pixels lie on the rays out from ω and ω² or on their dots`, count > 0 && r.off === 0, r);
  ok(`${tag}: (b) no cut pixel lies on the region's edge image off the rays`, r.onEdge === 0, r);
  ok(`control: ${tag}: (b) the region's edge image has pixels off the rays`, r.edgeFar > 0, r);
  ok(`${tag}: (c) the cut pixels' count is within the rays' geometry`, r.count >= r.lo && r.count <= r.hi, r);
  ok(`${tag}: (c) a second drawing is the same`, again === 0, again);
  ok(`${tag}: two forced cuts are listed`, listed === 2, listed);
}
// no cut where there is no exact one
{
  await fresh(); await loadGallery(SETTLE);
  await ev('__cmwRepeat(1, 1); 1'); await settled({ max: SETTLE, panes: false });
  await parkInside(SETTLE); await ev('__cmwSteps({ T: 0 }); 1');
  await both('one', '__cmwCutsHidden', '!__cmwSteps().moving');
  const px = await mask('one', 'one:on', 'one:off'), listed = await ev('__cmwCutCurves().filter((c) => c.rept).length');
  info['the step not repeated'] = { px, listed };
  ok('the gallery\'s step not repeated (no REPT op) draws no forced cut', px === 0 && listed === 0, info['the step not repeated']);
}
{
  const ns = 'ri' + Date.now();
  await view(VIEW_W, VIEW_H, false, false);
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  const state = { v3: true, v4: true, v5: true, v6: true, exactImages: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: VIEW_SCALE },
    shapes: [{ id: 's1', kind: 'rect', a: SQUARE.a, b: SQUARE.b, ci: 0, visible: true }],
    steps: [{ type: 'custom', params: { expr: STEP_I, cut: 180 }, on: true, repeat: { n: 3, len: 1 } }] };
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}&lang=en`);
  await ready();
  await parkInside(SETTLE); await ev('__cmwSteps({ T: 0 }); 1');
  await parked('Newton z³ − i ×3');
  await both('ni', '__cmwCutsHidden');
  const px = await mask('ni', 'ni:on', 'ni:off'), listed = await ev('__cmwCutCurves().filter((c) => c.rept).length');
  const rept = await ev('(() => { const r = __cmwRept({ ws: [[0.3, 0.2]] }); return !!(r && r.length); })()');
  info['Newton z³ − i'] = { px, listed, rept };
  ok('control: Newton z³ − i ×3 is drawn by a REPT op', rept === true, rept);
  ok('Newton z³ − i ×3 (no exact cuts) draws no forced cut', px === 0 && listed === 0, info['Newton z³ − i']);
}
// The profiles across the curves cs (screen polylines, CSS px, null where broken) on the frame under key: one every
// PROFILE_STEP px of arc length, PROFILE_W px inside the margin and PROFILE_SKIP px or more from every curve's start (a
// branch point: the seam's jump goes to 0 there); each reads the colour differences of neighbouring pixels along the
// normal from −PROFILE_W to PROFILE_W px, and crosses a seam when the largest within PROFILE_IN px of the curve exceeds
// JUMP_K times the median of those farther out plus JUMP_MIN (the colour's own gradient; another edge in the profile,
// as where the region's edge image meets the cut, moves the median little): { n, off, offAt, per } (per: each curve's
// { n, off })
const seamProfiles = (key, cs) => ev(`(() => {
  const B = __rcPx[${JSON.stringify(key)}], { W, H, k } = B, m = Math.round(Math.min(W, H) * ${MARGIN}) + ${PROFILE_W} * k;
  const px = (X, Y) => { const i = 4 * (Math.round(Y) * W + Math.round(X)); return [B.d[i], B.d[i + 1], B.d[i + 2]]; };
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const cs = ${JSON.stringify(cs)}, starts = cs.map((s) => s.find(Boolean)).filter(Boolean);
  let n = 0, off = 0; const offAt = [], per = [];
  for (const s of cs) {
    const own = { n: 0, off: 0 };
    per.push(own);
    let run = 0, next = 0;
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i];
      if (!a || !b) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; next <= run + L; next += ${PROFILE_STEP}) {
        const f = (next - run) / L, x = a[0] + f * (b[0] - a[0]), y = a[1] + f * (b[1] - a[1]), X = x * k, Y = y * k, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
        if (X < m || Y < m || X > W - m || Y > H - m || starts.some((q) => Math.hypot(x - q[0], y - q[1]) < ${PROFILE_SKIP})) continue;
        let inner = 0; const outer = [];
        for (let j = -${PROFILE_W}; j < ${PROFILE_W}; j++) {
          const d = dist(px(X + j * nx * k, Y + j * ny * k), px(X + (j + 1) * nx * k, Y + (j + 1) * ny * k));
          if (Math.abs(j + 0.5) <= ${PROFILE_IN}) inner = Math.max(inner, d); else outer.push(d);
        }
        outer.sort((p, q) => p - q);
        const med = outer[outer.length >> 1];
        n++; own.n++;
        if (inner > ${JUMP_K} * med + ${JUMP_MIN}) continue;
        off++; own.off++;
        if (offAt.length < 8) offAt.push([+x.toFixed(1), +y.toFixed(1), +inner.toFixed(1), +med.toFixed(1)]);
      }
      run += L;
    }
  }
  return { n, off, offAt, per };
})()`);
// the glide
for (const GLIDE_N of GLIDE_NS) {
  await gallery(GLIDE_N);
  const at = async (x) => {
    await ev(`__cmwSteps({ x: ${x} }); 1`);
    const until = `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${x}) < 1e-6 && !(__cmwPaneStatus('L') || { pending: true }).pending; })()`;
    await settled({ max: SETTLE, until });
    return until;
  };
  const frame = async (x) => {
    const until = await at(x);
    await both('f' + x, '__cmwCutsHidden', until);
    const px = await mask('f' + x, 'f' + x + ':on', 'f' + x + ':off');
    const rec = await ev('(() => { const g = __cmwSteps().glide; return { ops: g && g.ops, cuts: __cmwCutCurves().filter((c) => c.rept).map((c) => c.s) }; })()');
    await ev('__cmwSteps({ bare: true }); 1'); await grab('b' + x, until); await ev('__cmwSteps({ bare: false }); 1'); await settled({ max: SETTLE, until });
    const seam = await seamProfiles('b' + x, rec.cuts);
    return { px, ops: rec.ops, listed: rec.cuts.length, seam };

  };
  const G = info[`glide ×${GLIDE_N}`] = {};
  for (const u of [...GLIDE_FIRST[GLIDE_N], ...GLIDE_US]) {
    const cuts = u < 1 / GLIDE_N ? CUTS_FIRST : CUTS_LATER;
    const xs = [u - GLIDE_DU, u, u + GLIDE_DU].map((v) => +v.toFixed(6)), fr = [];
    for (const x of xs) fr.push(await frame(x));
    // (each frame's cut pixels widened by DASH_GAP px, so a dash's gap is part of its line: a pixel FLICK_TOL px or more
    // inside the line at u and outside it at both neighbours, or the other way, flickers; the line moves when the
    // neighbours differ at some pixel)
    const flick = await ev(`(() => {
      const keys = ${JSON.stringify(xs.map((x) => 'f' + x))}, { W, k } = __rcPx[keys[0] + ':on'], R = Math.ceil(${DASH_GAP} * k), T = Math.ceil(${FLICK_TOL} * k);
      const disc = (r) => { const o = []; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) o.push(dy * W + dx); return o; };
      const wide = (key) => { const M = __rcMask[key], out = new Set(), D = disc(R); for (let i = 0; i < M.length; i += 2) for (const o of D) out.add(M[i + 1] * W + M[i] + o); return out; };
      const [A, B, C] = keys.map(wide), Dt = disc(T);
      const deep = (S, id, inside) => Dt.every((o) => S.has(id + o) === inside);
      let flicker = 0, moved = 0; const at = [];
      for (const id of new Set([...A, ...B, ...C])) {
        const a = A.has(id), b = B.has(id), c = C.has(id);
        if (a === c && b !== a && deep(B, id, b)) { flicker++; if (at.length < 8) at.push([id % W, Math.floor(id / W)]); }
        if (a !== c) moved++;
      }
      return { flicker, moved, at };
    })()`);
    G[u] = { frames: fr, flick };
    ok(`glide ×${GLIDE_N}, u ${u}: each frame is one REPT op that draws its ${cuts} forced cuts`, fr.every((f) => JSON.stringify(f.ops) === '["REPT"]' && f.px > 0 && f.listed === cuts), fr);
    const share = Math.min(...fr.map((f) => (f.seam.n ? 1 - f.seam.off / f.seam.n : 0))), least = u < 1 / GLIDE_N ? SEAM_SHARE_FIRST : SEAM_SHARE_MIN;
    G[u].seamShare = +share.toFixed(4);
    ok(`glide ×${GLIDE_N}, u ${u}: at least ${least} of the profiles across the forced cuts cross a seam of the bare frame`, share >= least, fr.map((f) => f.seam));
    const ownShare = (p) => (p.n ? +(1 - p.off / p.n).toFixed(4) : null);
    const each = G[u].cutShares = fr.map((f) => f.seam.per.map(ownShare));
    const onSeam = each.every((e) => e.every((v) => v === null || v >= SEAM_SHARE_MIN));
    ok(`glide ×${GLIDE_N}, u ${u}: each listed forced cut lies on a seam of its frame `
      + `(at least ${SEAM_SHARE_MIN} of its own profiles cross one)`, onSeam, each);
    ok(`glide ×${GLIDE_N}, u ${u}: no cut pixel flickers across u ± ${GLIDE_DU}`, flick.flicker === 0, flick);
    ok(`control: glide ×${GLIDE_N}, u ${u}: the cuts move with the plane (u − ${GLIDE_DU} and u + ${GLIDE_DU} differ)`, flick.moved > 0, flick);
  }
}
await ev('delete window.__rcPx; delete window.__rcMask; 1');
return { pass: fails.length === 0, fails, info };
