// A colour evaluation keeps the argument of a power or an exponential near float32's floor (#3367, #3347): where the
// value lies below CX_KEEP_BAND (1e-33) it is the stand-in of its exact log-modulus and argument (GLSLRoots.KEEP_FNS,
// CX_KEEP defined), its modulus floored at 1e-35. GPU values, in programs of GLChain.LIB on the test page's own WebGL2
// context (CX_KEEP defined unless said), against CX's double values; a value's argument is judged within its bound,
// ARG_TOL or the least normal / max(|w|, 1e-35) (the most any float32 value of that modulus holds it to), plus the
// float32 error of the argument the stand-in is given (GTOL for Γ's log, ETOL for a large Im of an exponent):
// - z^5 (a power step) at DEC_N bases in each decade of |w| from 1e-30 to 1e-38: within its bound; without CX_KEEP
//   (control) the product's own argument in the decades from 1e-30 to 1e-33 within BAND_TOL, the band's premise on
//   this GPU, and the table beside the float32 emulation's (test/lib/keep_twin.js), in info.decades;
// - rays: Γ(z)^5, Γ(z)^6 (|w| from 1e-30 past the floor) and Γ(z)^-5 (from 1e30 past float32's top) along Re z = 1/2,
//   within the bound and Γ's GTOL times |n|;
// - arcs: z^5 at |w| = 1e-38 with arg w through 0 and through pi/2 (ARC_N points each), and Γ(z)^5 near |w| = 1e-38
//   with arg w sweeping across its turns (Re z from 0.3 to 0.7): within the bound, and the argument monotone along the
//   arc, each step under twice the arc's mean step (no flat wedge about an axis, no jump);
// - e^(-z^2) along arg z = 0.3, |z| from 9.6 to 13 (Re of the exponent from -76 to -140): within the bound and ETOL;
// - Γ(z) along Re z = 1/2, Im z from 55 to 80 (|Γ| from 1e-37 to 1e-55): within the bound and GTOL;
// - ζ′(s) at Re s 105 and 110 within ZD_NEAR, and at 115, 120, 124, 128 and 140 within ZD_TOL, Im s from 0 to 60,
//   against its Dirichlet series in double, and never 0. A series' terms take e^z without a kept argument (cx_exp0):
//   stand-ins floored at 1e-35 would weigh alike, about N of them past the true leading term ln 2 2^-s, and draw false
//   zeros past Re s 110. ζ′ sums 2^σ ζ′ and takes it back by a kept 2^-σ, so that its argument holds past Re s 125,
//   where ln 2 2^-s flushes, and from 121, where one of its components flushes first, it snaps to no axis;
// - information: the steps view's glide of Γ(z)^5, Γ(z)^6 and Γ(z)^-5 (#3341's scene: srcView cx -1, cy 0, s 90,
//   1200 x 800, T 1) held at u = 0.06 and 0.15, the left pane's specks (a pixel more than SPECK_D levels from the mean of
//   its 8 neighbours, where those span under SPECK_FLAT levels) beside Γ(z)^2's frame, whose values never come near the
//   floor. Not judged: the kink of #3367 lies inside dense fringes, which no flat neighbourhood finds (0 to 2 specks
//   before the change too); the frames are an eyes read.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const KT = (() => { const module = { exports: {} }; eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'keep_twin.js'), 'utf8')); return module.exports; })();
const ARG_TOL = 2e-5;              // rad: a float32 argument's own error, at a normal modulus
const BAND_TOL = 3e-6;             // rad: the product's argument above the band, 99th percentile
const GTOL = 2e-4;                 // rad: Γ's argument (Im log Γ) in float32, per unit of |n|
const ETOL = 1e-4;                 // rad: cos and sin of an exponent's Im up to about 100 in float32
const FLOOR = 1e-35, LEAST_NORMAL = KT.LEAST_NORMAL;
const ZD_NEAR = 1e-4;              // rad: ζ′'s argument while its leading term is a normal float32 (Re s <= 110)
const ZD_TOL = 0.01;               // rad: ζ′'s argument, the floor's least normal / (ln 2 1e-35) and float32's
const DEC_N = 200, ARC_N = 61;
const SPECK_D = 12, SPECK_FLAT = 14;
const bound = (mod) => Math.max(ARG_TOL, 1.01 * LEAST_NORMAL / Math.max(mod, FLOOR));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let rs = 20261209;
const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
await view(1200, 800, false, false);
await loadView('steps', 'keepband' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, steps: [{ type: 'pown', params: { n: 5 }, on: true }] });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
// the page's GPU runner: __kb(steps, pts, keep) -> [[x, y, finite], ...], chainStep(1, z) of the chain of steps at each
// point, in a program of GLChain.LIB (CX_KEEP defined when keep), points and values through float textures
await ev(`(() => {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2');
  gl.getExtension('EXT_color_buffer_float');
  const VS = '#version 300 es\\nvoid main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }';
  const progs = new Map();
  const mk = (type, s) => { const sh = gl.createShader(type); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const St = (type, params) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
  window.__kb = (steps, pts, keep) => {
    const ss = steps.map(([t, p]) => St(t, p)), gc = GLChain.build(ss, ss.map((s) => Funcs.build(s))), key = gc.key + '|' + keep;
    let P = progs.get(key);
    if (!P) {
      const FS = '#version 300 es\\nprecision highp float;\\n' + (keep ? '#define CX_KEEP\\n' : '') + GLChain.LIB + '\\n' + gc.source + '\\nuniform highp sampler2D uP;\\nout vec4 o;\\nvoid main() {\\n  vec2 z = texelFetch(uP, ivec2(gl_FragCoord.xy), 0).xy;\\n  vec2 w = chainStep(1, z);\\n  o = vec4(w, cfin(w) ? 1.0 : 0.0, 1.0);\\n}';
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      P = { p }; progs.set(key, P);
    }
    gl.useProgram(P.p);
    const u = new Float32Array(4 * Math.max(1, gc.slots)); gc.fill(u);
    const uc = gl.getUniformLocation(P.p, 'uChain'); if (uc) gl.uniform4fv(uc, u);
    const W = pts.length, src = new Float32Array(4 * W);
    pts.forEach((q, i) => { src[4 * i] = q[0]; src[4 * i + 1] = q[1]; });
    const tin = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tin);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, 1, 0, gl.RGBA, gl.FLOAT, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform1i(gl.getUniformLocation(P.p, 'uP'), 0);
    const tout = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tout);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, 1, 0, gl.RGBA, gl.FLOAT, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tout, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tin);
    gl.viewport(0, 0, W, 1); gl.bindVertexArray(gl.createVertexArray()); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const out = new Float32Array(4 * W); gl.readPixels(0, 0, W, 1, gl.RGBA, gl.FLOAT, out);
    gl.deleteTexture(tin); gl.deleteTexture(tout); gl.deleteFramebuffer(fb);
    return Array.from({ length: W }, (_, i) => [out[4 * i], out[4 * i + 1], out[4 * i + 2]]);
  };
  return 1;
})()`);
const gpu = (steps, pts, keep = true) => ev(`JSON.stringify(__kb(${JSON.stringify(steps)}, ${JSON.stringify(pts)}, ${keep}))`).then(JSON.parse);
// CX's log Γ at points, for the exact argument and log-modulus of Γ(z)^n
const lgam = (pts) => ev(`JSON.stringify(${JSON.stringify(pts)}.map(([x, y]) => { const l = CX.lgamma(CX.C(x, y)); return [l.re, l.im]; }))`).then(JSON.parse);
// a row's worst error over its points against [L, t] (log-modulus, argument), with its own extra tolerance
const judge = (vals, exact, extra) => {
  let worst = { r: 0 }, bad = 0;
  vals.forEach((w, i) => {
    const [L, t] = exact[i], mod = Math.exp(L), tol = bound(mod) + extra;
    const err = w[0] === 0 && w[1] === 0 ? Math.PI : Math.abs(wrap(Math.atan2(w[1], w[0]) - t));
    if (!(err <= tol)) bad++;
    if (err / tol > worst.r) worst = { r: +(err / tol).toFixed(3), err: +err.toExponential(2), tol: +tol.toExponential(2), lg10: +(L / Math.LN10).toFixed(2), w: w.slice(0, 2) };
  });
  return { n: vals.length, bad, worst };
};

// ---- z^5 by decade: on the GPU with and without CX_KEEP, and the emulation ----
{
  const rows = {}, pts = [], meta = [];
  for (let dec = -30; dec >= -38; dec--) for (let i = 0; i < DEC_N; i++) {
    const mw = Math.pow(10, dec + rnd()), r = Math.pow(mw, 1 / 5), a = (rnd() * 2 - 1) * Math.PI;
    pts.push([Math.fround(r * Math.cos(a)), Math.fround(r * Math.sin(a))]);
    meta.push({ dec, mw });
  }
  const keep = await gpu([['pown', { n: 5 }]], pts, true), plain = await gpu([['pown', { n: 5 }]], pts, false);
  const exact = pts.map(([x, y]) => [5 * Math.log(Math.hypot(x, y)), 5 * Math.atan2(y, x)]);
  const q = (a, p) => { const s = a.slice().sort((u, v) => u - v); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  for (let dec = -30; dec >= -38; dec--) {
    const idx = meta.map((m, i) => (m.dec === dec ? i : -1)).filter((i) => i >= 0);
    const err = (w, i) => (w[0] === 0 && w[1] === 0 ? Math.PI : Math.abs(wrap(Math.atan2(w[1], w[0]) - exact[i][1])));
    const emu = idx.map((i) => err((({ x, y }) => [x, y])(KT.ipow32({ x: pts[i][0], y: pts[i][1] }, 5)), i));
    const pl = idx.map((i) => err(plain[i], i)), kp = idx.map((i) => err(keep[i], i) / bound(meta[i].mw));
    rows[`1e${dec}`] = { gpuPlain: [q(pl, 0.99), q(pl, 1)].map((v) => +v.toExponential(1)), emulated: [q(emu, 0.99), q(emu, 1)].map((v) => +v.toExponential(1)), keepOverBound: [q(kp, 0.99), q(kp, 1)].map((v) => +v.toFixed(2)) };
    ok(`z^5, |w| 1e${dec}, CX_KEEP: every argument within its bound`, q(kp, 1) <= 1, rows[`1e${dec}`]);
    if (dec >= -33) ok(`control: z^5, |w| 1e${dec}, without CX_KEEP: the product's argument within ${BAND_TOL} rad (99th percentile; the band's premise on this GPU)`, q(pl, 0.99) <= BAND_TOL, rows[`1e${dec}`]);
  }
  info.decades = rows;
}

// ---- rays: Γ(z)^n along Re z = 1/2 ----
{
  for (const n of [5, 6, -5]) {
    // ln |Γ(1/2 + iy)| is about ln sqrt(2 pi) - pi y / 2, so |w| = |Γ|^|n| (or its inverse) runs from 1e-30 to 1e-40
    // for y from y0 to y1
    const yAt = (lw) => (Math.log(Math.sqrt(2 * Math.PI)) - lw / Math.abs(n)) / (Math.PI / 2);
    const y0 = yAt(Math.log(1e-30)), y1 = yAt(Math.log(1e-40));
    const pts = Array.from({ length: 120 }, (_, i) => [0.5, y0 + (y1 - y0) * i / 119]);
    const lg = await lgam(pts), vals = await gpu([['custom', { expr: `\\Gamma(z)^{${n}}` }]], pts);
    const exact = lg.map(([lr, li]) => [n * lr, n * li]);
    const r = judge(vals, exact, GTOL * Math.abs(n));
    info[`ray Γ^${n}`] = Object.assign(r, { lg10: [exact[0][0], exact[exact.length - 1][0]].map((L) => +(L / Math.LN10).toFixed(1)) });
    ok(`ray: Γ(z)^${n} along Re z = 1/2, |w| from 1e${info[`ray Γ^${n}`].lg10[0]} to 1e${info[`ray Γ^${n}`].lg10[1]}: every argument within its bound and ${GTOL * Math.abs(n)} rad`, r.bad === 0, r);
  }
}

// ---- arcs: z^5 at |w| = 1e-38 through arg 0 and pi/2; Γ(z)^5 near 1e-38 across its turns ----
{
  const arc = async (name, steps, pts, exact, extra) => {
    const vals = await gpu(steps, pts), r = judge(vals, exact, extra);
    const args = vals.map((w) => Math.atan2(w[1], w[0])), d = args.slice(1).map((a, i) => wrap(a - args[i]));
    const mean = d.reduce((s, x) => s + x, 0) / d.length, sign = Math.sign(mean);
    const mono = d.every((x) => Math.sign(x) === sign && Math.abs(x) < 2 * Math.abs(mean));
    info[`arc ${name}`] = Object.assign(r, { mono, step: [Math.min(...d.map(Math.abs)), Math.max(...d.map(Math.abs))].map((v) => +v.toExponential(2)), mean: +mean.toExponential(2) });
    ok(`arc: ${name}: every argument within its bound, and monotone with each step under twice the mean`, r.bad === 0 && mono, info[`arc ${name}`]);
  };
  const r5 = Math.pow(1e-38, 1 / 5);
  for (const [name, c] of [['z^5 through arg 0', 0], ['z^5 through arg pi/2', Math.PI / 2]]) {
    const th = Array.from({ length: ARC_N }, (_, i) => (c - 0.15 + 0.3 * i / (ARC_N - 1)) / 5);
    const pts = th.map((a) => [Math.fround(r5 * Math.cos(a)), Math.fround(r5 * Math.sin(a))]);
    await arc(name, [['pown', { n: 5 }]], pts, pts.map(([x, y]) => [5 * Math.log(Math.hypot(x, y)), 5 * Math.atan2(y, x)]), 0);
  }
  // Γ(z)^5: |Γ(1/2 + iy)|^5 = 1e-38 at y about 11.66; Re z from 0.3 to 0.7 there
  const pts = Array.from({ length: ARC_N }, (_, i) => [0.3 + 0.4 * i / (ARC_N - 1), 11.66]);
  const lg = await lgam(pts);
  await arc('Γ(z)^5 near |w| 1e-38', [['custom', { expr: '\\Gamma(z)^{5}' }]], pts, lg.map(([lr, li]) => [5 * lr, 5 * li]), 5 * GTOL);
}

// ---- e^(-z^2) far out, and Γ at large Im z ----
{
  const pts = Array.from({ length: 80 }, (_, i) => { const r = 9.6 + 3.4 * i / 79; return [r * Math.cos(0.3), r * Math.sin(0.3)]; });
  const vals = await gpu([['custom', { expr: 'e^{-z^{2}}' }]], pts);
  const exact = pts.map(([x, y]) => [-(x * x - y * y), -2 * x * y]);
  const r = info['e^(-z^2)'] = judge(vals, exact, ETOL);
  ok(`e^(-z^2) along arg z = 0.3, Re of the exponent from ${exact[0][0].toFixed(0)} to ${exact[exact.length - 1][0].toFixed(0)}: every argument within its bound and ${ETOL} rad`, r.bad === 0, r);
}
{
  const pts = Array.from({ length: 80 }, (_, i) => [0.5, 55 + 25 * i / 79]);
  const lg = await lgam(pts), vals = await gpu([['gamma', {}]], pts);
  const r = info['Γ at Im z 55-80'] = judge(vals, lg, GTOL);
  ok(`Γ(z) along Re z = 1/2, Im z from 55 to 80: every argument within its bound and ${GTOL} rad`, r.bad === 0, r);
}
{
  // ζ′(s) = -Σ_{k>=2} ln k k^-s in double: at Re s >= 105 the terms past k = 2 are under (2/3)^105 of the first, and
  // the series converges long before the Euler–Maclaurin N = |Im s| + 10
  const zd = (x, y) => { let re = 0, im = 0; for (let k = 2; k <= 40; k++) { const m = -Math.log(k) * Math.exp(-x * Math.log(k)), a = -y * Math.log(k); re += m * Math.cos(a); im += m * Math.sin(a); } return [Math.log(Math.hypot(re, im)), Math.atan2(im, re)]; };
  for (const sg of [105, 110, 115, 120, 124, 128, 140]) {
    const tol = sg <= 110 ? ZD_NEAR : ZD_TOL;
    const pts = Array.from({ length: 121 }, (_, i) => [sg, 60 * i / 120]), exact = pts.map(([x, y]) => zd(x, y));
    const vals = await gpu([['custom', { expr: "\\zeta'(z)" }]], pts);
    let bad = 0, worst = 0, n = 0;
    vals.forEach((w, i) => {
      n++;
      const err = w[0] === 0 && w[1] === 0 ? Math.PI : Math.abs(wrap(Math.atan2(w[1], w[0]) - exact[i][1]));
      if (!(err <= tol)) bad++;
      worst = Math.max(worst, err);
    });
    const r = info[`ζ′ at Re s ${sg}`] = { n, bad, worst: +worst.toExponential(2), lg10: +(exact[0][0] / Math.LN10).toFixed(1) };
    ok(`ζ′(s) at Re s = ${sg}, Im s from 0 to 60 (|ζ′| about 1e${r.lg10}): every argument within ${tol} rad, none 0`, n > 0 && bad === 0, r);
  }
}

// ---- the glide's frames: specks ----
{
  const sceneOf = (expr) => ({ v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: { cx: -1, cy: 0, s: 90 }, steps: [{ type: 'custom', params: { expr }, on: true }], sv: { at: 0, T: 1 } });
  const specks = () => ev(`(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data; let n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { let far = 0, flat = true;
      for (let ch = 0; ch < 3; ch++) { let lo = 255, hi = 0, s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const v = d[4 * ((y + dy) * W + x + dx) + ch]; lo = Math.min(lo, v); hi = Math.max(hi, v); s += v; }
        if (hi - lo >= ${SPECK_FLAT}) flat = false; far = Math.max(far, Math.abs(d[4 * (y * W + x) + ch] - s / 8)); }
      if (flat && far > ${SPECK_D}) n++; }
    return n; })()`);
  const hold = async (u) => {
    await ev(`__cmwSteps({ x: ${u} }), 1`);
    await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-9; })()` });
    await settled({ max: 120000, until: '__cmwSteps().ready.ready' });
    return specks();
  };
  const sp = {};
  for (const expr of ['\\Gamma(z)^{2}', '\\Gamma(z)^{5}', '\\Gamma(z)^{6}', '\\Gamma(z)^{-5}']) {
    await loadView('steps', 'keepbandg' + Date.now(), sceneOf(expr));
    await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
    for (const u of [0.06, 0.15]) sp[`${expr} u ${u}`] = await hold(u);
  }
  info.specks = sp;
}
return { pass: fails.length === 0, fails, info };
