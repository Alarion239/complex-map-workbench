// Where copies k and -k of a glide meet along the real axis, the pixel the axis crosses is shaded by its cover (#3089). The
// Logarithm of an annulus, glide 0 -> 1 held at GLIDE_U in the Phase style, opacity 1, lines, paths and strokes off, the frame
// drawn twice, by the inverse pass (the exact frame) and by the carried meshes (__cmwForceForward(['__svGlide'])). The source
// view is shifted by cy so that the axis (Im w = 0 of the plane drawn, where svTieHalves splits the pane) lies at y = k + f
// device px from the pane's top, for f in OFFSETS (a pixel's edge and three quarter steps), k about the pane's middle. Each
// frame's pixel row k (the one the axis crosses) holds the share of the lower side's colour: per channel, (p - above) /
// (below - above), over the columns where the sides' colours differ by at least SIDE_DIFF levels, p the row's pixel and
// above, below the rows two px above and below it (whole sides: the checks below grade the rows between), the median of
// the columns:
// - the sides differ (control: a graded column count of at least COLS_MIN) and the frames agree off the split (control: the
//   rows two px away are the same in both frames);
// - the carried meshes' crossing row share is its true cover, 1 - f of the lower side (1 at the pixel's edge, 0.75, 0.5, 0.25),
//   within SHARE_TOL;
// - the rows either side of it are whole in the meshes' frame (the share of row k - 1 is 0 and of row k + 1 is 1 within
//   SHARE_TOL, so a frame that smears the axis over three rows fails it).
// The exact frame's rows are in info: the inverse pass gives the pixel the axis crosses a flat share of its own (the copies'
// SRC_ALPHA_SATURATE blend, its cut edge's antialiasing), which this suite does not grade.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const GLIDE_U = 0.4;
const OFFSETS = [0, 0.25, 0.5, 0.75];
const SIDE_DIFF = 60;         // levels of 255: the sides' colours apart at a graded column
const COLS_MIN = 100;         // graded columns at least
const SHARE_TOL = 0.13;       // of the share (a quarter step is 0.25)
await view(1200, 800, false, false);
const names = exampleNames();
const ex = names.indexOf('Logarithm of an annulus');
ok('the example is listed', ex >= 0, names.length);
const READY = '(() => { const q = __cmwSteps(); return GLR.pendingLinks === 0 && q.ready && q.ready.ready && __cmwSvFixed(); })()';
const keep = async (tag) => { await settled({ max: 120000, until: READY }); await settled({ max: 30000 }); return grab(tag); };
if (ex >= 0) {
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=axc${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function"' });
  await ev(`(() => { const p = CanvasRenderingContext2D.prototype; for (const k of ['stroke', 'strokeRect', 'fillText', 'strokeText']) { const g = p[k]; p[k] = function (...a) { if (this.canvas.id !== 'canvasL') return g.apply(this, a); }; } return 1; })()`);
  await ev(`__cmwExample(${ex}); 1`);
  await settled({ max: 20000 });
  await ev(`__cmwSet('alpha', 1); __cmwSet('lines', false); __cmwSet('paths', false); __cmwSet('dc', 'phase'); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); 1`);
  await settled({ max: 60000 });
  const geo = await ev(`(() => { const c = document.getElementById('canvasL'), v = __cmwClipWin().srcView; return { H: c.height, h: c.getBoundingClientRect().height, s: v.s, cx: v.cx }; })()`);
  info.geo = geo;
  const K = Math.round(geo.H / 2);
  for (const f of OFFSETS) {
    const at = `axis at ${K}+${f}`;
    // (cy: the axis at y = K + f device px from the top, y = (h / 2 + cy s) H / h)
    const cy = ((K + f) * geo.h / geo.H - geo.h / 2) / geo.s;
    await ev(`__cmwForceForward([]); __cmwSet('srcView', Object.assign({}, __cmwClipWin().srcView, { cy: ${cy} })); __cmwSteps({ park: ${GLIDE_U} }); 1`);
    await keep(at + ' exact');
    const g0 = await ev('(g => g && { path: g.path, row: g.tie && g.tie.row })(__cmwSteps().glide)');
    await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${GLIDE_U} }); 1`);
    await keep(at + ' mesh');
    const g1 = await ev('(g => g && { path: g.path, row: g.tie && g.tie.row })(__cmwSteps().glide)');
    const r = info[at] = await ev(`(() => {
      const W = document.getElementById('canvasL').width, H = ${geo.H}, k = ${K}, E = __heldPx[${JSON.stringify(at + ' exact')}], M = __heldPx[${JSON.stringify(at + ' mesh')}];
      const med = (a) => { const b = a.slice().sort((p, q) => p - q); return b.length ? b[b.length >> 1] : null; };
      // (the share of the lower side's colour in row y of frame F: the sides read two px above and below the crossing row)
      const share = (F, y) => { const out = []; for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
        const a = F[4 * ((k - 2) * W + x) + c], b = F[4 * ((k + 2) * W + x) + c], p = F[4 * (y * W + x) + c];
        if (Math.abs(b - a) >= ${SIDE_DIFF}) out.push((p - a) / (b - a)); }
        return { n: out.length, share: med(out) }; };
      let apart = 0; for (const y of [k - 2, k + 2]) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) if (Math.abs(E[4 * (y * W + x) + c] - M[4 * (y * W + x) + c]) > 6) apart++;
      const out = { apart };
      for (const [name, F] of [['exact', E], ['mesh', M]]) out[name] = { above: share(F, k - 1), cross: share(F, k), below: share(F, k + 1) };
      return out; })()`);
    r.glide = [g0, g1];
    ok(`${at}: the exact frame by the inverse pass and the other by the meshes`, !!g0 && !!g1 && g0.path === 'inverse' && g1.path === 'mesh', r.glide);
    ok(`${at}: the sides differ at the graded columns (control)`, r.exact.cross.n >= COLS_MIN && r.mesh.cross.n >= COLS_MIN, r);
    ok(`${at}: control: the frames agree two px off the axis`, r.apart <= 2 * 3 * 10, r);
    for (const name of ['mesh']) {
      const s = r[name];
      ok(`${at}: the ${name} frame's crossing row is ${1 - f} of the lower side (its cover)`, s.cross.share != null && Math.abs(s.cross.share - (1 - f)) <= SHARE_TOL, s);
      ok(`${at}: the ${name} frame's rows either side are whole sides (control: no smear)`, s.above.share != null && s.below.share != null && Math.abs(s.above.share) <= SHARE_TOL && Math.abs(s.below.share - 1) <= SHARE_TOL, s);
    }
  }
}
return { pass: fails.length === 0, fails, info };
