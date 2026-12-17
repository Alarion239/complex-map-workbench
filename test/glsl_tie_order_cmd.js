// The inverse pass's buffer order on the GPU is the CPU's: ixTieOrder (GLR._src.IX_TIE_ORDER, compiled alone in a small
// shader) puts a buffer of up to 8 entries front to back, and Inverse.order does the same for the same keys and tie
// points. One buffer a row, read back as the entries' places: pairs of equal keys on either side of a step of ORDER_D
// (the pair a rounded key orders by noise; a step is the band's width, 2^-17 of 1 + D), a chain of three keys spaced 0.7 ORDER_D, and random sets whose keys cluster
// at multiples of 0.3 of the band. Keys and tie points are float32 values, so both sides order the same numbers. The bands are
// the pass's own (GLR._src.IX_TIE_BAND, its IX_ORDER_D and IX_TIE_D Inverse's ORDER_D and TIE_D): every buffer is ordered with no keep band (TIE_D's) and with those of a glide's
// frames toward a plane whose map has a rotation the glide's lacks (the steps view's svGlideTie: keep band 0.05 s(u),
// order 6 about 0, tolerance min(0.1 s(u), 0.5 sqrt(1 - u)), at u = 0.9, 0.99 and 0.999, #2883), against
// Inverse.order(list, w, rot). Those buffers add the pairs such a glide ties: the keys (log2(1 + |z| / R), R = 5) of z
// and its partner z' over one w of cos's homotopy after z³, u' = -u - pi (1 - t) / t with u = z³, z' the cube root of u'
// nearest -z, for |z| from 0.02 (where the pair's keys lie furthest apart) to 2; and the pairs it must not tie: z and a
// point of the next layer at a multiple of pi / 3 from it, |z'| = rho |z| (rho 1.03 to 1.13, keys within the keep band:
// near cos's critical value -1, where z³ = a and -(2 pi - a) meet), none at u = 0.999 and none 13 % further out at any u.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, results}.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await go(`http://localhost:${PORT}/test.html?view=steps&ns=tieorder${Date.now()}`);
await settled({ max: 60000, until: `typeof Inverse === 'object' && !!window.GLR && !!GLR._src && !!GLR._src.IX_TIE_ORDER` });
R.out = await ev(`(() => {
  const N = 8, TIE = Inverse.ORDER_D, f32 = Math.fround;
  const trials = [];   // each: a buffer, entries {D, z: [re, im]}
  for (const k of [0, 1, 17, 1000]) for (const s of [1, -1]) {
    const edge = Math.exp((k + 0.5) * TIE) - 1;
    trials.push([{ D: edge - 1e-6, z: [0.5, s] }, { D: edge + 1e-6, z: [0.5, -s] }]);
  }
  trials.push([{ D: 0, z: [0, 0] }, { D: 0.7 * TIE, z: [0, 1] }, { D: 1.4 * TIE, z: [0, 2] }]);   // (the band at D = 0 is TIE)
  trials.push([{ D: 1, z: [1, 1] }, { D: 1, z: [2, 1] }]);
  let seed = 4242;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  while (trials.length < 600) {
    const n = 1 + Math.floor(rnd() * N), base = rnd() * 4, t = [];
    for (let i = 0; i < n; i++) t.push({ D: base + Math.floor(rnd() * 8) * 0.3 * Inverse.tieBand(base), z: [Math.floor(rnd() * 3), Math.floor(rnd() * 3) + (rnd() < 0.5 ? 0 : rnd())] });
    // (the walk's buffer stands in key steps, entries of one step in the tie rule's order: any listing is a buffer)
    for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; }
    trials.push(t);
  }
  // (the glide's ties, svGlideTie's: keep band 0.05 s(u), rotation [centre, order, tolerance min(0.1 s(u), 0.5 sqrt(1 -
  // u))], s the smoothstep from u = 1/2 to 1)
  const tie = (u) => { const x = 2 * u - 1, s = x * x * (3 - 2 * x); return { w: 0.05 * s, rot: [0, 0, 6, Math.min(0.1 * s, 0.5 * Math.sqrt(1 - u))] }; };
  const W = [{ w: 0, rot: [0, 0, 0, 0] }, tie(0.9), tie(0.99), tie(0.999)];
  const pairs = [];   // (the pairs' trials: { y, r, layer })
  for (const u of [0.9, 0.99, 0.999]) for (const r of [0.02, 0.1, 0.3, 0.6, 1, 1.5, 2]) for (const th of [0.3, 1.1, 2.5]) {
    const z = CX.C(r * Math.cos(th), r * Math.sin(th)), u2 = CX.sub(CX.neg(CX.mul(z, CX.mul(z, z))), CX.C(Math.PI * (1 - u) / u, 0));
    const a = Math.atan2(u2.im, u2.re) / 3, m = Math.cbrt(CX.abs(u2));
    let z2 = null;
    for (let k = 0; k < 3; k++) { const c = CX.C(m * Math.cos(a + 2 * Math.PI * k / 3), m * Math.sin(a + 2 * Math.PI * k / 3)); if (!z2 || CX.abs(CX.add(c, z)) < CX.abs(CX.add(z2, z))) z2 = c; }
    const key = (p) => Math.log2(1 + CX.abs(p) / 5);
    pairs.push({ y: trials.length, r, u, layer: false });
    trials.push([{ D: key(z), z: [z.re, z.im] }, { D: key(z2), z: [z2.re, z2.im] }]);
  }
  for (const rho of [1.03, 1.08, 1.13]) for (const th of [0.3, 1.1, 2.5]) for (const k of [1, 3]) {
    const z = CX.C(1.37 * Math.cos(th), 1.37 * Math.sin(th)), z2 = CX.C(rho * 1.37 * Math.cos(th + k * Math.PI / 3), rho * 1.37 * Math.sin(th + k * Math.PI / 3)), key = (p) => Math.log2(1 + CX.abs(p) / 5);
    pairs.push({ y: trials.length, r: 1.37, rho, layer: true });
    trials.push([{ D: key(z), z: [z.re, z.im] }, { D: key(z2), z: [z2.re, z2.im] }]);
  }
  const H = trials.length, tex = new Float32Array(H * N * 4);
  for (let i = 0; i < H * N; i++) tex[4 * i] = -1;   // (an unused slot: D = -1)
  trials.forEach((t, y) => t.forEach((e, i) => { e.D = f32(e.D); e.z = [f32(e.z[0]), f32(e.z[1])]; e.i = i; tex.set([e.D, e.z[0], e.z[1], i], 4 * (y * N + i)); }));
  const cv = document.createElement('canvas'); cv.width = 2; cv.height = H;
  const gl = cv.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return { error: 'no webgl2' };
  const vs = '#version 300 es\\nvoid main() { vec2 p = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 4.0 - 1.0; gl_Position = vec4(p, 0.0, 1.0); }';
  // (the entry's colour slot holds its index in the buffer; the pixel x = 0 holds the places 0..3, x = 1 the places 4..7, as index + 1.
  // The pass's entry also has its front value q (bQ) and its cover's direction g (bG), which the order moves with the entry
  // but does not read: each entry here is a full cover (bC 1), so its q is its key and its g a full cover's, 100)
  const fs = '#version 300 es\\nprecision highp float; precision highp int; precision highp sampler2D;\\nuniform sampler2D uT; out vec4 o;\\n'
    + 'const int IX_B = ' + N + ';\\n' + GLR._src.IX_TIE_BAND + 'int nb; float bD[IX_B]; float bQ[IX_B]; vec2 bZ[IX_B]; float bC[IX_B]; float bG[IX_B]; highp uint bCol[IX_B];\\n'
    + GLR._src.IX_TIE_ORDER
    + 'void main() {\\n  int y = int(gl_FragCoord.y), x = int(gl_FragCoord.x);\\n  nb = 0;\\n'
    + '  for (int i = 0; i < IX_B; i++) { vec4 t = texelFetch(uT, ivec2(i, y), 0); bD[i] = t.x; bQ[i] = t.x; bZ[i] = t.yz; bC[i] = 1.0; bG[i] = 100.0; bCol[i] = uint(t.w); if (t.x >= 0.0) nb = i + 1; }\\n'
    + '  ixTieOrder();\\n  vec4 r = vec4(0.0);\\n'
    + '  for (int i = 0; i < IX_B; i++) { if (i >= nb) break; float v = float(bCol[i] + 1u) / 255.0; if (x == 0) { if (i == 0) r.x = v; if (i == 1) r.y = v; if (i == 2) r.z = v; if (i == 3) r.w = v; } else { if (i == 4) r.x = v; if (i == 5) r.y = v; if (i == 6) r.z = v; if (i == 7) r.w = v; } }\\n'
    + '  o = r;\\n}\\n';
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  try {
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { return { error: String(e).slice(0, 600) }; }
  gl.useProgram(prog);
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, H, 0, gl.RGBA, gl.FLOAT, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.uniform1i(gl.getUniformLocation(prog, 'uT'), 0);
  const byW = [];
  for (const { w, rot } of W) {
    const wf = Math.fround(w), rf = rot.map(Math.fround);
    gl.uniform1f(gl.getUniformLocation(prog, 'uIxTieW'), wf);
    gl.uniform4f(gl.getUniformLocation(prog, 'uIxRot'), rf[0], rf[1], rf[2], rf[3]);
    gl.viewport(0, 0, 2, H); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(2 * H * 4); gl.readPixels(0, 0, 2, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let bad = 0, first = null;
    const tied = [];   // (the pairs' trials the glide ties: their y)
    trials.forEach((tr, y) => {
      const cpu = Inverse.order(tr.map((e) => ({ D: e.D, z: CX.C(e.z[0], e.z[1]), i: e.i })), wf, rf).map((e) => e.i);
      if (pairs.some((q) => q.y === y) && Math.abs(tr[0].D - tr[1].D) <= Inverse.keepBand(Math.min(tr[0].D, tr[1].D), wf) && Inverse.orbit(CX.C(tr[0].z[0], tr[0].z[1]), CX.C(tr[1].z[0], tr[1].z[1]), rf)) tied.push(y);
      const gpu = [];
      for (let k = 0; k < tr.length; k++) gpu.push(px[4 * (y * 2 + (k < 4 ? 0 : 1)) + (k % 4)] - 1);
      // (entries equal in key and tie point are one entry to the order: compared by value)
      const val = (list) => list.map((i) => tr[i].D + '|' + tr[i].z.join(',')).join(' ');
      if (val(cpu) !== val(gpu)) { bad++; if (!first) first = { y, tr: tr.map((e) => [e.D, e.z[0], e.z[1]]), cpu, gpu }; }
    });
    const of = (f) => pairs.filter(f).map((q) => q.y), n = (ys) => ys.filter((y) => tied.includes(y)).length;
    byW.push({ w: wf, tau: rf[3], bad, first, tied: tied.length, layerIn: of((q) => q.layer && Math.abs(trials[q.y][0].D - trials[q.y][1].D) <= Inverse.keepBand(Math.min(trials[q.y][0].D, trials[q.y][1].D), wf)).length, layerTied: n(of((q) => q.layer)), layerFar: n(of((q) => q.layer && q.rho === 1.13)),
      near999: n(of((q) => !q.layer && q.u === 0.999 && q.r >= 0.6)), small999: n(of((q) => !q.layer && q.u === 0.999 && q.r <= 0.3)) });
  }
  return { H, byW };
})()`);
ok('the tie-order shader compiles and runs', R.out && !R.out.error, R.out);
R.bands = await ev(`(() => { const t = GLR._src.IX_TIE_BAND, num = (n) => { const m = new RegExp(n + ' = ([0-9.]+)').exec(t); return m ? +m[1] : null; }; return { order: num('IX_ORDER_D'), keep: num('IX_TIE_D'), ORDER_D: Inverse.ORDER_D, TIE_D: Inverse.TIE_D }; })()`);
ok('the pass\'s bands are Inverse\'s: IX_ORDER_D is ORDER_D, IX_TIE_D is TIE_D', R.bands.order === R.bands.ORDER_D && R.bands.keep === R.bands.TIE_D, R.bands);
for (const r of (R.out && R.out.byW) || []) ok(`all ${R.out.H} buffers are ordered as Inverse.order orders them, with the keep band ${r.w.toPrecision(3)}`, r.bad === 0, r.first);
ok('the buffers are ordered with no keep band and with the glide\'s at u = 0.9, 0.99 and 0.999 (four orders)', !!R.out && !!R.out.byW && R.out.byW.length === 4, R.out);
const BW = (R.out && R.out.byW) || [];
ok('at u = 0.999 the glide\'s keep band and rotation tie cos(z³)\'s partner pairs with |z| from 0.6 (12 of them), and none with |z| up to 0.3 (what stays untied lies about z³\'s 0)', BW.length === 4 && BW[3].near999 === 12 && BW[3].small999 === 0, BW.map((r) => [r.near999, r.small999]));
ok('the next layer\'s points at the partners\' angles, keys within the keep band, tie with none at u = 0.999 (the tolerance 0.5 sqrt(1 - u) under their distances\' log ratio 0.03), nor at any u 13 % further out', BW.length === 4 && BW.slice(1).every((r) => r.layerIn > 0 && r.layerFar === 0) && BW[3].layerTied === 0, BW.map((r) => [r.layerIn, r.layerTied, r.layerFar]));
return { pass: fails.length === 0, fails, results: { H: R.out && R.out.H, byW: BW.map((r) => ({ w: r.w, tau: r.tau, bad: r.bad, tied: r.tied, layerIn: r.layerIn, layerTied: r.layerTied, layerFar: r.layerFar, near999: r.near999, small999: r.small999 })) } };
