// GLSL parity of a polynomial zoom glide of degree 2 to 4 (#2797): its ops are AFF, a closed form (QUAD, RAT3, RAT4) and
// AFF, and the closed form holds the zoom's certificate in its own coordinates (InvOps.zoomClosed's zc, two uInv cells
// more). For z² + z, z³ + z, z³ − 3z (p = √3, a zero of f that is not 0; λ 6) and z⁴ + (2 + i) z (λ 2 + i) at the glide's u = U, the inverse program's walk
// (test/glsl_inverse_test.js, `single` with `hom` and `closed`: the first 8 visited leaves of each point, and the visited count) is
// compared with Inverse.enumerate's at NIN points inside the certificate's disc |w − p| < Rw (Inverse.zoomCert, radii up to
// IN_R Rw) and NOUT outside it (OUT_R0 to OUT_R1 Rw), the shape a rectangle that holds every root:
// - inside, both sides visit one leaf, the root that continues from z = w; outside, both visit every root (the degree);
// - the leaves are the same points, each GPU leaf within Z_TOL (1 + |z|) of the CPU's.
// Every case is compared (the suite cannot pass on none). Control: the CPU with the certificate off (Inverse.setCertOn(false)) visits every root inside the disc, so the GPU's
// count differs from it there.
// Page: dist/glsl-inverse-test.html (test/make_glsl_inverse_test.py).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const evp = new Function('ev', 'sleep', fs.readFileSync(path.join(DIR, '../inv_bench_evp.js'), 'utf8'))(ev, sleep);
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
// the glide's u; the points inside and outside the disc, and their radii in Rw
const U = 0.05, NIN = 24, NOUT = 24, IN_R = 0.9, OUT_R0 = 1.2, OUT_R1 = 3;
// a GPU leaf is the CPU's within this, relative to 1 + |z|
const Z_TOL = 2e-3;
// [formula, its degree]
const CASES = [['z^2+z', 2], ['z^3+z', 3], ['z^3-3z', 3], ['z^4+(2+i)*z', 4]];
await nav(`http://localhost:${PORT}/glsl-inverse-test.html`);
for (const [expr, deg] of CASES) {
  // the certificate's disc of the ratzoom step (the formula itself, or the recognised chain's sub-step that is it), and
  // the points: inside it, outside it, and the window that holds them
  const disc = await ev(`(() => {
    const St = (type, params) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
    const whole = Funcs.build(St('custom', { expr: ${JSON.stringify(expr)}, cut: 180 }));
    const b = whole.rec ? whole.rec.built.find((q) => q.nat && q.nat.kind === 'ratzoom') : whole, c = b && Inverse.zoomCert(b, ${U});
    const own = whole.rec ? whole.rec.built.length : 1;
    return c && { p: [c.p.re, c.p.im], Rw: c.Rw, own };
  })()`);
  if (!ok(`${expr}: a certificate at u = ${U} (control)`, !!disc && disc.Rw > 0, disc)) continue;
  // (a sub-step's w is the whole step's only when the formula is that sub-step alone)
  if (!ok(`${expr}: the ratzoom step is the whole formula (control)`, disc.own === 1, disc)) continue;
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const at = (r0, r1) => { const a = 2 * Math.PI * rnd(), r = disc.Rw * (r0 + (r1 - r0) * rnd()); return [disc.p[0] + r * Math.cos(a), disc.p[1] + r * Math.sin(a)]; };
  const pts = [...Array.from({ length: NIN }, () => at(0.05, IN_R)), ...Array.from({ length: NOUT }, () => at(OUT_R0, OUT_R1))];
  const R = 1e3, shape = { id: 's1', kind: 'rect', a: [-R, -R], b: [R, R] };
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const win = { x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, y0: Math.min(...ys) - 1, y1: Math.max(...ys) + 1 };
  const run = await evp(`__invTestRun(${JSON.stringify({ single: { steps: [['custom', { expr, cut: 180 }]], shape, win, pts, pix: 0.03, alpha: 1, hom: U, closed: true } })})`, 1800000);
  if (!ok(`${expr}: the walk ran`, Array.isArray(run), run)) continue;
  const off = await ev(`(() => {
    const St = (type, params) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
    const steps = [St('custom', { expr: ${JSON.stringify(expr)}, cut: 180 })], built = steps.map(Funcs.build);
    Inverse.setCertOn(false);
    try {
      const plan = Inverse.planChain(steps, built.map((b) => Inverse.homBuilt(b, Inverse.homOps(b, ${U}))));
      const prep = Inverse.prepare(plan, { win: ${JSON.stringify(win)}, shape: ${JSON.stringify(shape)} });
      return ${JSON.stringify(pts)}.map((w) => Inverse.enumerate(plan, prep, CX.C(w[0], w[1]), Math.fround(0.03), { K: 8, B: 8 }).visited);
    } finally { Inverse.setCertOn(true); }
  })()`);
  const r = { inOne: 0, outAll: 0, sameCount: 0, sameLeaves: 0, controlDiffers: 0, first: null };
  run.forEach((p, i) => {
    const inside = i < NIN, gv = p.gpu[8][0], cv = p.cpu.length;
    if (inside ? gv === 1 && cv === 1 : gv === deg && cv === deg) inside ? r.inOne++ : r.outAll++;
    if (gv === cv) r.sameCount++;
    const same = p.cpu.slice(0, 8).every((c, k) => Math.hypot(p.gpu[k][0] - c.z[0], p.gpu[k][1] - c.z[1]) <= Z_TOL * (1 + Math.hypot(c.z[0], c.z[1])));
    if (same) r.sameLeaves++;
    if (inside && off[i] !== gv) r.controlDiffers++;
    if (!r.first && !(gv === cv && same)) r.first = { w: pts[i], inside, gpu: p.gpu.slice(0, Math.max(1, Math.min(8, gv))).map((q) => q.slice(0, 2)), cpu: p.cpu.slice(0, 8).map((c) => c.z), gv, cv };
  });
  info[expr] = r;
  ok(`${expr} at u = ${U}: inside the certificate both sides visit one leaf, outside it every root (${deg})`, r.inOne === NIN && r.outAll === NOUT, r);
  ok(`${expr} at u = ${U}: the GPU's leaves are the CPU's (within ${Z_TOL} (1 + |z|)) at every point`, r.sameCount === NIN + NOUT && r.sameLeaves === NIN + NOUT, r);
  ok(`${expr}: control: with the certificate off the CPU visits every root inside the disc, unlike the GPU`, r.controlDiffers === NIN && off.slice(0, NIN).every((v) => v === deg), { controlDiffers: r.controlDiffers, off: off.slice(0, 4) });
}
ok('every case was compared', CASES.every(([expr]) => !!info[expr]), Object.keys(info));
return { pass: fails.length === 0, fails, info };
