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
// Control: Γ's step has the series (rN > 0) and its points' e are on the sides claimed (in double).
// The GPU evaluates GLChain's chainHom(1, z, t) of the step, as the line and colour programs do, into a float texture.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const PX_S = 1800, SEAM_PX = 0.1, DELTA = 0.01, ANGLES = 32, SEAM_TS = [0.2, 0.3, 0.5], FAR_T = 0.1, T0_TS = [0.0005, 0.001, 0.002, 0.005, 0.01];
await go(`http://localhost:${PORT}/test.html`);
const r = await ev(`(() => {
  const b = Funcs.build({ type: 'gamma', params: Funcs.defaults('gamma'), on: true }), d = Funcs.natData(b);
  const steps = [{ type: 'gamma', params: Funcs.defaults('gamma'), on: true }], gc = GLChain.build(steps, [b]);
  const f32 = Math.fround, N = ${ANGLES}, ang = (k) => (2 * Math.PI * (k + 0.37)) / N;
  // rows: [t, points]; the seam's points of angle k at 2k (inside) and 2k + 1 (outside)
  const rows = [];
  for (const t of ${JSON.stringify([...SEAM_TS, FAR_T])}) {
    const pts = [];
    for (let k = 0; k < N; k++) for (const s of [1 - ${DELTA}, 1 + ${DELTA}]) { const r = (s * d.rN) / t; pts.push([f32(d.p.re + r * Math.cos(ang(k))), f32(d.p.im + r * Math.sin(ang(k)))]); }
    rows.push({ kind: 'seam', t, pts });
  }
  for (const t of ${JSON.stringify(T0_TS)}) rows.push({ kind: 't0', t, pts: Array.from({ length: 2 * N }, (_, k) => [f32(0.9 * Math.cos(ang(k / 2))), f32(0.9 * Math.sin(ang(k / 2)))]) });
  const W = 2 * N, H = rows.length, cv = document.createElement('canvas'), gl = cv.getContext('webgl2');
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return { err: 'no float target' };
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const P = gl.createProgram();
  gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\\nvoid main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }'));
  gl.attachShader(P, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float;\\n' + GLChain.LIB + '\\n' + gc.source + '\\nuniform highp sampler2D uPts;\\nout vec4 o;\\nvoid main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 q = texelFetch(uPts, c, 0); vec2 w = chainHom(1, q.xy, q.z); o = vec4(w, 0.0, 1.0); }'));
  gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return { err: gl.getProgramInfoLog(P) };
  gl.useProgram(P);
  const u = new Float32Array(4 * gc.slots); gc.fill(u); gl.uniform4fv(gl.getUniformLocation(P, 'uChain'), u);
  const tex = (data) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, data); return x; };
  const inp = new Float32Array(4 * W * H);
  rows.forEach((row, j) => row.pts.forEach((z, i) => inp.set([z[0], z[1], row.t, 0], 4 * (j * W + i))));
  const tin = tex(inp), tout = tex(null), fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tout, 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tin); gl.uniform1i(gl.getUniformLocation(P, 'uPts'), 0);
  gl.viewport(0, 0, W, H); gl.bindVertexArray(gl.createVertexArray()); gl.drawArrays(gl.TRIANGLES, 0, 3);
  const out = new Float32Array(4 * W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, out);
  const px = (a, b) => Math.hypot(a.re - b.re, a.im - b.im) * ${PX_S};
  const res = rows.map((row, j) => {
    const Ht = b.hom(row.t), gpu = row.pts.map((z, i) => CX.C(out[4 * (j * W + i)], out[4 * (j * W + i) + 1])), cpu = row.pts.map((z) => Ht(CX.C(z[0], z[1])));
    const err = gpu.map((g, i) => px(g, cpu[i]));
    const o = { kind: row.kind, t: row.t, worstPx: +Math.max(...err).toFixed(4) };
    if (row.kind === 'seam') {
      const e = (i) => CX.abs(CX.sub(CX.C(row.pts[i][0], row.pts[i][1]), d.p)) * row.t;
      o.sides = row.pts.every((z, i) => (i % 2 ? e(i) > d.rN : e(i) < d.rN));
      let step = 0;
      for (let k = 0; k < ${ANGLES}; k++) step = Math.max(step, px(CX.sub(gpu[2 * k + 1], gpu[2 * k]), CX.sub(cpu[2 * k + 1], cpu[2 * k])));
      o.stepPx = +step.toFixed(4);
      o.inPx = +Math.max(...err.filter((x, i) => i % 2 === 0)).toFixed(4); o.outPx = +Math.max(...err.filter((x, i) => i % 2 === 1)).toFixed(4);
    }
    return o;
  });
  return { rN: d.rN, p: [d.p.re, d.p.im], res };
})()`);
info.r = r;
if (ok('the GPU ran Γ\'s path', r && !r.err && Array.isArray(r.res), r)) {
  ok('control: Γ\'s step has the series about p (rN > 0)', r.rN > 0, r.rN);
  for (const o of r.res) {
    if (o.kind === 'seam' && o.t === FAR_T) info.far = o;
    else if (o.kind === 'seam') {
      ok(`control: t = ${o.t}: the points are inside and outside |e| = rN as claimed`, o.sides, o);
      ok(`t = ${o.t}: on both sides of the seam the GPU is the CPU's within ${SEAM_PX} px at s = ${PX_S}`, o.worstPx <= SEAM_PX, o);
      ok(`t = ${o.t}: the step across the seam is the CPU's within ${SEAM_PX} px at s = ${PX_S}`, o.stepPx <= SEAM_PX, o);
    } else ok(`t = ${o.t}: on the disc's edge the GPU is the CPU's within ${SEAM_PX} px at s = ${PX_S}`, o.worstPx <= SEAM_PX, o);
  }
}
return { pass: fails.length === 0, fails, info };
