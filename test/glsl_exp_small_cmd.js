// GLSL parity of exp's glide frames below NatPaths.EXP_T0 (1e-6): there exp's inverse ops are the zoom's three at
// s = 1e-20 (AFF, EXPM1, AFF; Inverse.homOps), the program a first glide frame draws when the view's u lies between
// SV_REST_U (3e-7) and EXP_T0. At u = U_SMALL the inverse program's walk (test/glsl_inverse_test.js, `single` with
// `hom` and `closed`, since the ops are closed forms between affine maps: the first 8 visited leaves of each point, and
// the visited count) is compared with Inverse.enumerate's at the points of a grid over the window, the shape a square
// of side 2 R about 0:
// - both sides visit as many leaves, each GPU leaf within Z_TOL (1 + |z|) of the CPU's: two at every point, the leaf
//   inside the shape (coverage above 0) and the next branch of the log, 2π/s away and visited with coverage 0, which is
//   no miss; the leaf inside the shape is w, as exp's homotopy is z there, and so is the GPU's first;
// - the plan's ops are the three kinds at every u of U_SMALL, as at u = U_REF.
// Control: at u = U_REF (0.25), the same walk on the same points, where the leaf is log(1 + u (w − u)) / u, not w, so
// the comparison with w fails there and the comparison with the CPU holds.
// Page: dist/glsl-inverse-test.html (test/make_glsl_inverse_test.py).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const evp = new Function('ev', 'sleep', fs.readFileSync(path.join(DIR, '../inv_bench_evp.js'), 'utf8'))(ev, sleep);
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
// the glide's u below EXP_T0 (SV_REST_U, one between, and one just under EXP_T0), and the control's
const U_SMALL = [3e-7, 5e-7, 9.9e-7], U_REF = 0.25;
// a GPU leaf is the CPU's (and w, below EXP_T0) within this, relative to 1 + |z|
const Z_TOL = 2e-3;
// the points: an N x N grid over [-2, 2]², inside the shape's square of half-side R
const N = 6, R = 3;
const pts = [];
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) pts.push([-2 + 4 * (i + 0.5) / N, -2 + 4 * (j + 0.5) / N]);
const shape = { id: 's1', kind: 'rect', a: [-R, -R], b: [R, R] }, win = { x0: -R, x1: R, y0: -R, y1: R };
await nav(`http://localhost:${PORT}/glsl-inverse-test.html`);
const kinds = await ev(`(() => {
  const St = (type, params) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
  const b = Funcs.build(St('exp', {}));
  return ${JSON.stringify([...U_SMALL, U_REF])}.map((u) => Inverse.homOps(b, u).ops.map((q) => q.kind).join(','));
})()`);
ok('below EXP_T0 the inverse ops are the three kinds of u = 0.25 (AFF, EXPM1, AFF)', kinds.length === U_SMALL.length + 1 && kinds.every((k) => k === kinds[U_SMALL.length]) && kinds[0].split(',').length === 3, kinds);
info.kinds = kinds;
for (const u of [...U_SMALL, U_REF]) {
  const run = await evp(`__invTestRun(${JSON.stringify({ single: { steps: [['exp', {}]], shape, win, pts, pix: 0.03, alpha: 1, hom: u, closed: true } })})`, 1800000);
  if (!ok(`u = ${u}: the walk ran`, Array.isArray(run), run)) continue;
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= Z_TOL * (1 + Math.hypot(b[0], b[1]));
  const r = { n: run.length, one: 0, sameCpu: 0, isW: 0, first: null };
  // (the CPU's leaves inside the shape: coverage above 0)
  const inside = (p) => p.cpu.filter((c) => c.cv > 0);
  run.forEach((p, i) => {
    const gv = p.gpu[8][0], cv = p.cpu.length;
    if (inside(p).length === 1) r.one++;
    if (gv === cv && p.cpu.every((c, k) => near(p.gpu[k], c.z))) r.sameCpu++;
    if (gv >= 1 && near(p.gpu[0], pts[i])) r.isW++;
    if (!r.first && !(gv === cv && inside(p).length === 1 && near(p.gpu[0], p.cpu[0].z))) r.first = { w: pts[i], gpu: p.gpu.slice(0, Math.max(1, Math.min(8, gv))).map((q) => q.slice(0, 2)), cpu: p.cpu.map((c) => [c.z, c.lvl, c.s, c.cv]), gv, cv };
  });
  info[u] = r;
  ok(`u = ${u}: one CPU leaf lies inside the shape at every point`, r.one === pts.length, r);
  ok(`u = ${u}: both sides visit as many leaves, the GPU's the CPU's (within ${Z_TOL} (1 + |z|)), at every point`, r.sameCpu === pts.length, r);
  if (u < 1e-6) ok(`u = ${u}: the first leaf is w itself at every point`, r.isW === pts.length, r);
  else ok(`control: at u = ${u} the leaf is not w at most points`, r.isW < pts.length / 2, r);
}
ok('every u was compared', [...U_SMALL, U_REF].every((u) => !!info[u]), Object.keys(info));
return { pass: fails.length === 0, fails, info };
