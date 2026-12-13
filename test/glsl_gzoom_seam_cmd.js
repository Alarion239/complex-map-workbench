// Γ's glide path on the GPU (GLChain's gzoom, GLSLRev.gzoomPlan) is the CPU's in double to a tenth of a pixel at ×20
// (s = PX_S), on both sides of the place where it hands over from f's series at p (|t(z − p)| < rN) to the quotient
// (f(p + t(z − p)) − f(p)) / t, and near t₀ = 10⁻³, where the quotient alone cancels in float32 (#2981).
// - The seam: at each t of SEAM_TS, ANGLES points just inside (|e| = (1 − DELTA) rN) and just outside ((1 + DELTA) rN)
//   it, e = t(z − p). Each point's GPU value is within SEAM_PX px of the CPU's, and so is the step across the seam: the
//   GPU's difference between the two points of an angle, against the CPU's. Outside, the path is the quotient as before
//   this series, whose float32 error grows as |z − p| (about 2·10⁻⁵ |z − p| here, 0.035 |z − p| px): SEAM_TS puts the seam
//   at |z − p| = rN / t <= 2.7, the scene's reach (its disc's points are within 2.9 of p = 2). FAR_T's seam, at
//   |z − p| = 5.5, is read into info only (about 0.2 px).
// - Near t₀: at each t of T0_TS, ANGLES points on the scene's disc edge |z| = 0.9 (steps_glide_speck_cmd.js), each
//   within SEAM_PX px. Red at 9c889905e (the quotient alone): 4.5 px at t = 0.001, 0.43 px at t = 0.01.
// - Over the cap (#2991): a chain of LONG Γ steps built at the spec minimum's cap (MIN_VECS vectors) has the series for as
//   many steps as fit (GLChain.build), links and runs on the GPU: its first step (with the series) is within SEAM_PX px
//   near t₀, its last (the quotient, as with no series) is finite and within QUOT_PX px. Control: the steps view opens the
//   chain and draws it with no refusal (at the page's own cap, which on most GPUs holds the chain with every series; its
//   programs linked and its frame drawn: the poles of an 18-fold Γ composite, a CPU job, are not waited for).
// Control: Γ's step has the series (rN > 0) and its points' e are on the sides claimed (in double).
// The GPU evaluates GLChain's chainHom(k, z, t) of step k, as the line and colour programs do, into a float texture.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const PX_S = 1800, SEAM_PX = 0.1, DELTA = 0.01, ANGLES = 32, SEAM_TS = [0.2, 0.3, 0.5], FAR_T = 0.1, T0_TS = [0.0005, 0.001, 0.002, 0.005, 0.01];
const LONG = 18, MIN_VECS = 224, QUOT_PX = 10;
await go(`http://localhost:${PORT}/test.html`);
// (window.__gzRun(n, vecs, rows): n Γ steps built at vecs (0: the page's default), rows {step, t, pts} run through
// chainHom(step, z, t) on the GPU and the step's b.hom(t) on the CPU: {slots, series, gpu, cpu} or {err})
await ev(`(window.__gzRun = (n, vecs, rows) => {
  const steps = Array.from({ length: n }, () => ({ type: 'gamma', params: Funcs.defaults('gamma'), on: true })), built = steps.map((x) => Funcs.build(x));
  let gc;
  try { gc = vecs ? GLChain.build(steps, built, vecs) : GLChain.build(steps, built); } catch (e) { return { err: String(e.message) }; }
  const W = Math.max(...rows.map((r) => r.pts.length)), H = rows.length, gl = document.createElement('canvas').getContext('webgl2');
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return { err: 'no float target' };
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }'));
  gl.attachShader(P, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float;\\n' + GLChain.LIB + '\\n' + gc.source + '\\nuniform highp sampler2D uPts;\\nout vec4 o;\\nvoid main() { vec4 q = texelFetch(uPts, ivec2(gl_FragCoord.xy), 0); o = vec4(chainHom(int(q.w + 0.5), q.xy, q.z), 0.0, 1.0); }'));
  gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return { err: gl.getProgramInfoLog(P) };
  gl.useProgram(P);
  const u = new Float32Array(4 * gc.slots); gc.fill(u); gl.uniform4fv(gl.getUniformLocation(P, 'uChain'), u);
  const tex = (data) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, data); return x; };
  const inp = new Float32Array(4 * W * H);
  rows.forEach((row, j) => row.pts.forEach((z, i) => inp.set([z[0], z[1], row.t, row.step], 4 * (j * W + i))));
  const tin = tex(inp), tout = tex(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tout, 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tin); gl.uniform1i(gl.getUniformLocation(P, 'uPts'), 0);
  gl.viewport(0, 0, W, H); gl.bindVertexArray(gl.createVertexArray()); gl.drawArrays(gl.TRIANGLES, 0, 3);
  const out = new Float32Array(4 * W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, out);
  return {
    slots: gc.slots, series: (gc.source.match(/cx_abs\\(e\\) </g) || []).length,
    gpu: rows.map((row, j) => row.pts.map((z, i) => [out[4 * (j * W + i)], out[4 * (j * W + i) + 1]])),
    cpu: rows.map((row) => { const Ht = built[row.step - 1].hom(row.t); return row.pts.map((z) => { const w = Ht(CX.C(z[0], z[1])); return [w.re, w.im]; }); }),
  };
}, 1)`);
const px = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * PX_S;
const d = await ev("(() => { const d = Funcs.natData(Funcs.build({ type: 'gamma', params: Funcs.defaults('gamma'), on: true })); return { p: [d.p.re, d.p.im], rN: d.rN }; })()");
const f32 = Math.fround, ang = (k) => (2 * Math.PI * (k + 0.37)) / ANGLES;
const edge = Array.from({ length: ANGLES }, (_, k) => [f32(0.9 * Math.cos(ang(k))), f32(0.9 * Math.sin(ang(k)))]);
info.rN = d.rN;
ok("control: Γ's step has the series about p (rN > 0)", d.rN > 0, d);
// the seam (the points of angle k at 2k, inside, and 2k + 1, outside) and the disc's edge near t₀, one Γ step
const rows = [];
for (const t of [...SEAM_TS, FAR_T]) {
  const pts = [];
  for (let k = 0; k < ANGLES; k++) for (const s of [1 - DELTA, 1 + DELTA]) { const r = (s * d.rN) / t; pts.push([f32(d.p[0] + r * Math.cos(ang(k))), f32(d.p[1] + r * Math.sin(ang(k)))]); }
  rows.push({ kind: 'seam', step: 1, t, pts });
}
for (const t of T0_TS) rows.push({ kind: 't0', step: 1, t, pts: edge });
const one = await ev(`__gzRun(1, 0, ${JSON.stringify(rows)})`);
if (ok("the GPU ran Γ's path", one && !one.err && Array.isArray(one.gpu), one && one.err)) {
  rows.forEach((row, j) => {
    const g = one.gpu[j], c = one.cpu[j], err = g.map((w, i) => px(w, c[i]));
    const o = { t: row.t, worstPx: +Math.max(...err).toFixed(4) };
    if (row.kind === 't0') { info[`t0 ${row.t}`] = o; ok(`t = ${row.t}: on the disc's edge the GPU is the CPU's within ${SEAM_PX} px at s = ${PX_S}`, o.worstPx <= SEAM_PX, o); return; }
    const e = (i) => Math.hypot(row.pts[i][0] - d.p[0], row.pts[i][1] - d.p[1]) * row.t;
    o.sides = row.pts.every((z, i) => (i % 2 ? e(i) > d.rN : e(i) < d.rN));
    let step = 0;
    for (let k = 0; k < ANGLES; k++) step = Math.max(step, px([g[2 * k + 1][0] - g[2 * k][0], g[2 * k + 1][1] - g[2 * k][1]], [c[2 * k + 1][0] - c[2 * k][0], c[2 * k + 1][1] - c[2 * k][1]]));
    Object.assign(o, { stepPx: +step.toFixed(4), inPx: +Math.max(...err.filter((x, i) => i % 2 === 0)).toFixed(4), outPx: +Math.max(...err.filter((x, i) => i % 2 === 1)).toFixed(4) });
    info[`seam ${row.t}`] = o;
    if (row.t === FAR_T) return;
    ok(`control: t = ${row.t}: the points are inside and outside |e| = rN as claimed`, o.sides, o);
    ok(`t = ${row.t}: on both sides of the seam the GPU is the CPU's within ${SEAM_PX} px at s = ${PX_S}`, o.worstPx <= SEAM_PX, o);
    ok(`t = ${row.t}: the step across the seam is the CPU's within ${SEAM_PX} px at s = ${PX_S}`, o.stepPx <= SEAM_PX, o);
  });
}
// over the cap: LONG Γ steps at the spec minimum's cap
{
  const lr = T0_TS.flatMap((t) => [{ step: 1, t, pts: edge }, { step: LONG, t, pts: edge }]);
  const long = await ev(`__gzRun(${LONG}, ${MIN_VECS}, ${JSON.stringify(lr)})`), cap = await ev(`GLChain.maxChainSlots(${MIN_VECS})`);
  info.long = long && { slots: long.slots, series: long.series, cap, err: long.err };
  if (ok(`${LONG} Γ steps at the cap of ${MIN_VECS} vectors: built, linked and run on the GPU`, long && !long.err && Array.isArray(long.gpu), info.long)) {
    ok(`${LONG} Γ steps: within the cap (${cap} slots), with the series for some steps but not all`, long.slots <= cap && long.series > 0 && long.series < LONG, info.long);
    lr.forEach((row, j) => {
      const err = long.gpu[j].map((w, i) => px(w, long.cpu[j][i])), worst = Math.max(...err), fin = long.gpu[j].every((w) => Number.isFinite(w[0] + w[1]));
      info[`long step ${row.step} t ${row.t}`] = +worst.toFixed(4);
      if (row.step === 1) ok(`${LONG} Γ steps: step 1 (the series) at t = ${row.t} within ${SEAM_PX} px`, fin && worst <= SEAM_PX, worst);
      else ok(`${LONG} Γ steps: step ${LONG} (the quotient) at t = ${row.t} finite and within ${QUOT_PX} px`, fin && worst <= QUOT_PX, worst);
    });
  }
  const ns = 'gzlong' + Date.now();
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, rightMode: 'image', shapes: [], steps: Array.from({ length: LONG }, () => ({ type: 'gamma', params: {}, on: true })) });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!window.GLR" });
  await settled({ max: 120000, until: '(() => { const p = __cmwSteps().ready.parts.programs; return p.done === p.total; })() && GLR.pendingLinks === 0 && !GLR.frameStatus().pending' });
  const st = await ev('JSON.stringify({ frame: GLR.frameStatus().error, steps: __cmwSteps().planes })');
  info.longPane = st;
  ok(`${LONG} Γ steps: control: the steps view draws the chain with no refusal`, JSON.parse(st).frame === '', st);
}
return { pass: fails.length === 0, fails, info };
