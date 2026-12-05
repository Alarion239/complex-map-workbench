// Γ's carried picture at x1 (#3124): the steps view, Γ alone, Plane, Everywhere, colour from z (T 0), the Contours style
// (Modulus: ink lines where ln |z| is a multiple of q = 2 pi / SECTORS), the strokes, paths and lines off. The ink lines'
// places against the exact ones: each circle |z| = e^(k q) (K0 <= k <= K1) mapped to the canvas by the frame's map on the
// CPU (__cmwEval, N samples a circle), the line's centre found across it within REACH px (the darkest point of the
// lightness profile, where it is one clear dip), and the samples whose centre lies more than OFF px off counted. Within
// a mesh cell the source point is interpolated from its corners, so a contour bends at the cell's edges; the steps view's
// fix-up splits a cell's edges and centroid whose images stray more than SV_FIX_PX px inside the view (02-gpu-regions.js,
// svFixTol, fixGen's tolCell):
// - at rest on plane 1 (the glide's end, a no-plan chain's): at most REST_MAX (818; with the fix-up's midpoint test
//   alone, __cmwSteps({ fixPx: 0 }), 3,068);
// - the glide held at x 0.5: at most GLIDE_MAX (511; 532 with the midpoint test alone);
// - controls: at least MIN_N samples found in each frame, read with the fix-up in (__cmwSvFixed), and at rest with the
//   midpoint test alone the frame is more than REST_MAX off (the row tells the two apart). The fix-up's ms to a settled
//   frame go in info.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SECTORS = 12, K0 = -6, K1 = 4, N = 6000, REACH = 5, OFF = 1, MIN_N = 8000, REST_MAX = 1200, GLIDE_MAX = 700;
await view(1440, 900, false, false);
const RDY = '__cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0';
const keep = async (tag) => { await settled({ max: 120000, until: RDY }); await settled({ max: 60000, until: RDY }); return grab(tag); };
// (the ink lines' offsets in the kept frame tag, its map spec (null: the chain's))
const offsets = (tag, spec) => ev(`(() => {
  const P = window.__heldPx[${JSON.stringify(tag)}], cv = document.getElementById('canvasL'), W = cv.width, H = cv.height;
  const m = __cmwCards().main, v = m.view, k = v.s * m.dpr, q = 2 * Math.PI / ${SECTORS}, REACH = ${REACH}, N = ${N};
  const lum = (x1, y1) => { const x = x1 - 0.5, y = y1 - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) return null; const at = (X, Y) => { const i = 4 * (Y * W + X); return P[i] + P[i + 1] + P[i + 2]; }; return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy; };
  const ds = [];
  for (let kk = ${K0}; kk <= ${K1}; kk++) {
    const r = Math.exp(kk * q), pts = [];
    for (let j = 0; j <= N; j++) { const a = 2 * Math.PI * j / N; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
    const img = ${spec ? `__cmwEval('cpuMap', ${JSON.stringify(spec)}, pts)` : `__cmwEval('F', null, pts)`}.map((w) => w && [W / 2 + (w[0] - v.cx) * k, H / 2 - (w[1] - v.cy) * k]);
    for (let j = 1; j < N; j++) {
      const p = img[j], a = img[j - 1], b = img[j + 1];
      if (!p || !a || !b || p[0] < 8 || p[1] < 8 || p[0] > W - 8 || p[1] > H - 8) continue;
      const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty);
      if (!(tl > 0.2 && tl < 6)) continue;
      const nx = -ty / tl, ny = tx / tl, prof = [];
      for (let d = -REACH; d <= REACH + 1e-9; d += 0.25) prof.push([d, lum(p[0] + nx * d, p[1] + ny * d)]);
      if (prof.some((x) => x[1] == null)) continue;
      let bi = 0; for (let i = 1; i < prof.length; i++) if (prof[i][1] < prof[bi][1]) bi = i;
      const lo = prof[bi][1], hi = Math.max(...prof.map((x) => x[1]));
      if (hi - lo < 60) continue;
      // (one clear dip: no other sample within 25% of the dip's depth more than 1.5 px away)
      if (prof.some((x, i) => Math.abs(x[0] - prof[bi][0]) > 1.5 && x[1] < lo + 0.25 * (hi - lo))) continue;
      if (Math.abs(prof[bi][0]) > REACH - 0.75) continue;
      ds.push(Math.abs(prof[bi][0]));
    }
  }
  const ab = ds.sort((x, y) => x - y);
  return { n: ab.length, over: ab.filter((x) => x > ${OFF}).length, p95: ab.length ? ab[Math.floor(0.95 * ab.length)] : null };
})()`);
// (Γ opened, the frame at x 0.5 then at rest on plane 1, with the fix-up's pixel tolerance px (null: the page's own))
const scene = async (tag, px) => {
  await openSteps(PORT, [{ type: 'gamma', params: {}, on: true }], { shapes: [] });
  await ev(`__cmwSet('dc', 'modulus'); __cmwSet('sectors', ${SECTORS}); __cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true${px == null ? '' : ', fixPx: ' + px} }); 1`);
  const r = {};
  if (px == null) {
    await ev('__cmwSteps({ x: 0.5 }); 1');
    ok(`${tag}: the glide at x 0.5 is still`, await keep(tag + 'g'), null);
    r.glide = await offsets(tag + 'g', { mode: 1, base: 0, hi: 1, t: 0.5 });
    r.glideFixed = await ev('__cmwSvFixed()');
  }
  const t0 = Date.now();
  await ev('__cmwSteps({ go: 1, now: true }); 1');
  ok(`${tag}: plane 1 at rest is still`, await keep(tag + 'r'), null);
  r.restMs = Date.now() - t0;
  r.rest = await offsets(tag + 'r', null);
  r.restFixed = await ev('__cmwSvFixed()');
  return r;
};
const a = info.page = await scene('page', null);
ok(`control: at least ${MIN_N} contour samples found in each frame, read with the fix-up in`, a.glide.n >= MIN_N && a.rest.n >= MIN_N && a.glideFixed === true && a.restFixed === true, a);
ok(`at rest on plane 1, at most ${REST_MAX} samples more than ${OFF} px off the exact contours`, a.rest.over <= REST_MAX, a.rest);
ok(`the glide at x 0.5, at most ${GLIDE_MAX} samples more than ${OFF} px off the exact contours`, a.glide.over <= GLIDE_MAX, a.glide);
const b = info.midpointAlone = await scene('mid', 0);
ok(`control: with the fix-up's midpoint test alone, at rest more than ${REST_MAX} samples off (the row tells them apart)`, b.rest.n >= MIN_N && b.rest.over > REST_MAX, b.rest);
return { pass: fails.length === 0, fails, info };
