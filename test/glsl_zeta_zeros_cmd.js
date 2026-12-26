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
// relative, at every distance: 2 L, rounded up, L the largest reading over the distances, on llvmpipe (Vulkan 1.4.318),
// 26 Dec 2026, #4148. ζ at 1e-3 / 1e-4 / 1e-6: 2.30e-6 / 1.86e-6 / 1.57e-6; ζ′: 8.41e-7 / 1.22e-6 / 5.76e-7. (The guard's
// reduction reads ζ 9.9e-5 / 2.15e-3 / 0.162, ζ′ 9.1e-7 / 1.22e-6 / 6.4e-7: ζ′ = χ′ ζ(1 − s) + …, whose cosine term
// leads near a zero, takes no bits from the offset.)
const REL_TOL = { 'ζ': 5e-6, 'ζ′': 2.5e-6 };
const GE = (() => { const module = { exports: {} }; eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'gpu_eval.js'), 'utf8')); return module.exports; })();
const pts = [];
for (const d of DISTS) for (const n of ZEROS) for (const a of ANGLES) pts.push([Math.fround(-n + d * Math.cos(a)), Math.fround(d * Math.sin(a)), d]);
await nav(`http://localhost:${PORT}/glsl-inverse-test.html`);
await ev(GE.GPU_EVAL);
const got = JSON.parse(await ev(`(() => {
  const pts = ${JSON.stringify(pts)};
  try {
    const gpu = __gpuEval([['zeta', {}]], pts.map((p) => [p[0], p[1]]), { rows: ['cx_zeta(z)', 'cx_zetad(z)'] });
    const ref = pts.map(([x, y]) => [CX.zeta(CX.C(x, y)), CX.zetaDeriv(CX.C(x, y))].map((c) => [c.re, c.im]));
    return JSON.stringify({ gpu, ref });
  } catch (e) { return JSON.stringify({ err: String(e && e.message).slice(0, 400) }); }
})()`));
if (ok('the GPU values were read', got && !got.err, got && got.err)) {
  ['ζ', 'ζ′'].forEach((fn, r) => {
    for (const d of DISTS) {
      let worst = { rel: -1 };
      pts.forEach(([x, y, pd], i) => {
        if (pd !== d) return;
        const [wx, wy, fin] = got.gpu[r][i], [rx, ry] = got.ref[i][r];
        const rel = fin ? Math.hypot(wx - rx, wy - ry) / Math.hypot(rx, ry) : Infinity;
        if (!(rel <= worst.rel)) worst = { rel, z: [x, y], w: [wx, wy], ref: [rx, ry] };
      });
      info[`${fn} ${d}`] = worst;
      ok(`${fn} at distance ${d} from the zeros ${ZEROS.map((n) => -n).join(', ')}: relative error under ${REL_TOL[fn]}`, worst.rel < REL_TOL[fn], worst);
    }
  });
}
return { pass: fails.length === 0, fails, info };
