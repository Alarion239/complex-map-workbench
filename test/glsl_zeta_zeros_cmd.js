// ζ and ζ′ in float32 at small distances from ζ's trivial zeros (#4148): at s = −n + δ e^(ia), n in ZEROS, δ in DISTS, a
// in ANGLES (each side of the zero on the real axis, and off it), the GPU's cx_zeta and cx_zetad (programs of GLChain.LIB
// on the test page's own WebGL2 context, test/lib/gpu_eval.js, a ζ step's chain, CX_KEEP undefined) against CX.zeta and
// CX.zetaDeriv in double at the same float32 point; at each distance the largest relative error |w/ref − 1| over its
// points is under REL_TOL, ζ's and ζ′'s. For Re s < 0 both take sin(πs/2) (and its cosine and tangent) of the
// functional equation from π/2 (s − 2n), n the integer nearest Re s/2 (cx_halfpimod), which float32 holds to the
// offset's own bits. The row's guard: a reduction that adds a multiple of 4 to Re s before the offset is taken
// (x − 4 floor(x/4)) rounds δ to that multiple's ulp, a relative error of ζ of about 1e-7 / δ. CX's double values lie
// within 1e-9 of mpmath's at these points. Page: dist/glsl-inverse-test.html (test/make_glsl_inverse_test.py), for its
// sources and WebGL2 context. A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard
// ci/browser_shards.js names. Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const ZEROS = [2, 4, 6];                                           // the zeros −n
const DISTS = [1e-3, 1e-4, 1e-6];
const ANGLES = [0, Math.PI, 0.25, Math.PI - 0.25, -0.25, Math.PI + 0.25];
// relative, at every distance: 2 L, rounded up (a deterministic reading, SD 0), L the largest reading over the
// distances, the same in 6 runs on llvmpipe (Vulkan 1.4.318), 26 Dec 2026, #4148. The bars are llvmpipe's: on any other
// renderer the six bar rows go to noCheck (bar measured on llvmpipe only) and the readings stay in info.
// ζ at 1e-3 / 1e-4 / 1e-6: 2.30e-6 / 1.86e-6 / 1.57e-6; ζ′: 8.41e-7 / 1.22e-6 / 5.76e-7. (The guard's reduction reads ζ 9.9e-5 / 2.15e-3 / 0.162, ζ′ 9.1e-7 / 1.22e-6 / 6.4e-7: ζ′ = χ′ ζ(1 − s) + …, whose cosine term
// leads near a zero, takes no bits from the offset.)
const REL_TOL = { 'ζ': 5e-6, 'ζ′': 2.5e-6 };
const GE = (() => { const module = { exports: {} }; eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'gpu_eval.js'), 'utf8')); return module.exports; })();
const { rendererSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'gpu_probe.js'));
await nav(`http://localhost:${PORT}/glsl-inverse-test.html`);
await ev(GE.GPU_EVAL);
// the bars are llvmpipe's: on another renderer the readings go to info and the bar rows to noCheck
const renderer = info.renderer = String(((await ev(rendererSource)) || {}).renderer);
const bars = /llvmpipe/i.test(renderer), noCheck = [];
const barOk = (name, pass, detail) => {
  if (bars) return ok(name, pass, detail);
  noCheck.push(`${name} (bar measured on llvmpipe only; this renderer: ${renderer})`);
  return pass;
};
const got = await GE.nearPoints({ ev, step: 'zeta', rows: ['cx_zeta(z)', 'cx_zetad(z)'], refs: ['CX.zeta', 'CX.zetaDeriv'], names: ['ζ', 'ζ′'], kind: 'zeros', centres: ZEROS, dists: DISTS, angles: ANGLES, tol: REL_TOL });
if (ok('the GPU values were read', !got.err, got.err)) {
  for (const r of got.rows) { info[r.key] = r.worst; barOk(r.name, r.pass, r.worst); }
}
return { pass: fails.length === 0, fails, info, noCheck };
