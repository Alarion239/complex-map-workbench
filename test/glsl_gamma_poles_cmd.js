// Γ and ψ in float32 at small distances from their poles (#4067): at z = −n + δ e^(ia), n in POLES, δ in DISTS, a in
// ANGLES (each side of the pole on the real axis, and off it), the GPU's cx_gamma and cx_digamma (programs of
// GLChain.LIB on the test page's own WebGL2 context, test/lib/gpu_eval.js, a Γ step's chain, CX_KEEP undefined) against
// CX.gamma and CX.digamma in double at the same float32 point; at each distance the largest relative error |w/ref − 1|
// over its points is under REL_TOL, Γ's and ψ's. Both take sin(πz) and cot(πz) of the reflection from π(z − n), n
// the integer nearest Re z (cx_pimod), which float32 holds to the offset's own bits. The row's guard: a reduction that
// adds an integer to Re z before the offset is taken (x − 2 floor(x/2)) rounds δ to that integer's ulp, a relative error
// of about 1e-7 / δ (0.17 at δ = 1e-6, 8.1e-4 at 1e-4). CX's double values lie within 1e-9 of mpmath's at these points.
// Page: dist/glsl-inverse-test.html (test/make_glsl_inverse_test.py), for its sources and WebGL2 context.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const POLES = [0, 1, 2, 7];                                        // the poles −n
const DISTS = [1e-3, 1e-4, 1e-6];
const ANGLES = [0, Math.PI, 0.25, Math.PI - 0.25, -0.25, Math.PI + 0.25];
// relative, at every distance: 2 L, rounded up (a deterministic reading, SD 0), L the largest reading over the distances,
// the same in 6 runs on llvmpipe (Vulkan 1.4.318), 25 Dec 2026, #4067. Γ at 1e-3 / 1e-4 / 1e-6: 1.46e-6 / 1.34e-6 /
// 2.28e-6; ψ: 8.5e-8 / 1.86e-7 / 1.05e-7. (The guard's reduction reads 6.1e-5 / 8.1e-4 / 0.17 for each.)
const REL_TOL = { 'Γ': 5e-6, 'ψ': 4e-7 };
const GE = (() => { const module = { exports: {} }; eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'gpu_eval.js'), 'utf8')); return module.exports; })();
const pts = [];
for (const d of DISTS) for (const n of POLES) for (const a of ANGLES) pts.push([Math.fround(-n + d * Math.cos(a)), Math.fround(d * Math.sin(a)), d]);
await nav(`http://localhost:${PORT}/glsl-inverse-test.html`);
await ev(GE.GPU_EVAL);
const got = JSON.parse(await ev(`(() => {
  const pts = ${JSON.stringify(pts)};
  try {
    const gpu = __gpuEval([['gamma', {}]], pts.map((p) => [p[0], p[1]]), { rows: ['cx_gamma(z)', 'cx_digamma(z)'] });
    const ref = pts.map(([x, y]) => [CX.gamma(CX.C(x, y)), CX.digamma(CX.C(x, y))].map((c) => [c.re, c.im]));
    return JSON.stringify({ gpu, ref });
  } catch (e) { return JSON.stringify({ err: String(e && e.message).slice(0, 400) }); }
})()`));
if (ok('the GPU values were read', got && !got.err, got && got.err)) {
  ['Γ', 'ψ'].forEach((fn, r) => {
    for (const d of DISTS) {
      let worst = { rel: -1 };
      pts.forEach(([x, y, pd], i) => {
        if (pd !== d) return;
        const [wx, wy, fin] = got.gpu[r][i], [rx, ry] = got.ref[i][r];
        const rel = fin ? Math.hypot(wx - rx, wy - ry) / Math.hypot(rx, ry) : Infinity;
        if (!(rel <= worst.rel)) worst = { rel, z: [x, y], w: [wx, wy], ref: [rx, ry] };
      });
      info[`${fn} ${d}`] = worst;
      ok(`${fn} at distance ${d} from the poles ${POLES.map((n) => -n).join(', ')}: relative error under ${REL_TOL[fn]}`, worst.rel < REL_TOL[fn], worst);
    }
  });
}
return { pass: fails.length === 0, fails, info };
