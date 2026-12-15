// The carried meshes' sheet key on the GPU is the CPU's: preKeyS (GLR._src.PRE_KEY_DECL, compiled alone in a small
// shader) gives s = KEY_STEPS ln(1 + min(D, KEY_DMAX)) for D = Inverse.sheetKey(prep, z), each of the key's points
// weighted by its w (Inverse.keyW, uKSing's third component). One key a row, its points z read back as float32:
// - keys of two and four points, with weights 1, 0.3 and 0 (a glide's poles fading, 1 − smoothstep(0, 1, t)),
//   with and without a period, z on rings about the points (from 10⁻⁴ to 2 times rs from them, inside, on and outside the
//   pole term's ramp, rs 2^±h, Inverse.KEY_RAMP_H) and across the
//   window: within REL of the CPU's s (relative to 1 + s);
// - a point of weight 0 adds exactly nothing: each key with a point at w = 0 gives, bit for bit, the s of the same key
//   without that point, so a faded pole drops out of the key as t -> 1 with no step;
// - control: the weights read as 1 (the third component left at 1) is not the CPU's key where a weight is under 1;
// - the pass's KEY_STEPS is 1 / Inverse.ORDER_D (the CPU's key above is that many steps a unit of ln(1 + D)), and its
//   KEY_RAMP_H (the pole term's C¹ ramp, keyRamp) Inverse.KEY_RAMP_H;
// - the stepped depth (preKeyDepth(z, true), with no singular point) puts in front the nearer of two keys 2^-16 of
//   ln(1 + D) apart, in one step of 2^-14 but two of ORDER_D, whose farther one the tie rule (larger Im z) favours
//   (PAIRS: D from 0.06 to 6), as Inverse.order does past its band; and of two equal keys (z and its conjugate) the
//   one with the larger Im z, as the tie rule does.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, results}.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const REL = 1e-5;     // s apart, relative to 1 + s (float32 against float64)
const CONTROL = 0.5;  // a control's worst s apart at least this (key steps)
await go(`http://localhost:${PORT}/test.html?view=steps&ns=prekey${Date.now()}`);
await settled({ max: 60000, until: "typeof Inverse === 'object' && !!window.GLR && !!GLR._src && typeof GLR._src.PRE_KEY_DECL === 'string'" });
R.out = await ev(`(() => {
  const C = (re, im) => ({ re, im }), f32 = Math.fround;
  const win = { x0: -2, x1: 2, y0: -1.5, y1: 1.5 }, R0 = Math.hypot(4, 3) / 2, rs = R0 / 8;
  const P = (re, im, w) => (w === undefined ? C(f32(re), f32(im)) : Object.assign(C(f32(re), f32(im)), { w: f32(w) }));
  // (keys: [name, points, period or null])
  const keys = [
    ['two, w 1', [P(1, 0), P(-0.5, 0.8)], null],
    ['two, w 0.3', [P(1, 0, 0.3), P(-0.5, 0.8)], null],
    ['two, w 0', [P(1, 0, 0), P(-0.5, 0.8)], null],
    ['two, w 0, without it', [P(-0.5, 0.8)], null],
    ['four, w 1 0.3 0 1', [P(1, 0), P(-1.2, -0.4, 0.3), P(0.3, 1.1, 0), P(-0.2, -1.3)], null],
    ['four, without the w 0', [P(1, 0), P(-1.2, -0.4, 0.3), P(-0.2, -1.3)], null],
    ['periodic, w 0.3', [P(0.4, 0.2, 0.3), P(-0.7, -0.6)], C(f32(1.7), 0)],
    ['periodic, w 0', [P(0.4, 0.2, 0), P(-0.7, -0.6)], C(f32(1.7), 0)],
    ['periodic, without the w 0', [P(-0.7, -0.6)], C(f32(1.7), 0)],
  ];
  // (the points z read: rings about each key's points and a grid over the window, the same for every key)
  const all = [P(1, 0), P(-0.5, 0.8), P(-1.2, -0.4), P(0.3, 1.1), P(-0.2, -1.3), P(0.4, 0.2), P(-0.7, -0.6)], zs = [];
  // (and on and about the rims of the pole term's ramp, rs 2^-h and rs 2^h, Inverse.KEY_RAMP_H: inside, on and outside)
  const hr = Inverse.KEY_RAMP_H;
  for (const p of all) for (const r of [1e-4, 1e-3, 1e-2, 0.1, 0.5, 2 ** (-1.5 * hr), 2 ** -hr, 2 ** (-hr / 2), 1, 2 ** (hr / 2), 2 ** hr, 2 ** (1.5 * hr), 2]) for (let k = 0; k < 6; k++) {
    const a = (k + 0.3) * Math.PI / 3; zs.push(C(f32(p.re + r * rs * Math.cos(a)), f32(p.im + r * rs * Math.sin(a))));
  }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 12; j++) zs.push(C(f32(-3 + 6 * (i + 0.5) / 16), f32(-2.2 + 4.4 * (j + 0.5) / 12)));
  // (the pairs: in the step k of 2^-14 of ln(1 + D), keys at k + 0.2 and k + 0.45 of it, the nearer below the axis and the
  // farther above it; then z and its conjugate at the step's middle. |z| = R (2^D - 1), the key's centre the window's)
  const pairs = [], at = (lnD, a) => { const r = R0 * (Math.pow(2, Math.exp(lnD) - 1) - 1); return C(f32(r * Math.cos(a)), f32(r * Math.sin(a))); };
  for (const k of [1000, 4000, 12000, 30000]) {
    const i = zs.length;
    zs.push(at((k + 0.2) / 16384, -0.7), at((k + 0.45) / 16384, 0.7), at((k + 0.5) / 16384, 0.9), at((k + 0.5) / 16384, -0.9));
    pairs.push({ k, near: i, far: i + 1, up: i + 2, down: i + 3 });
  }
  const W = zs.length, H = keys.length;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const gl = cv.getContext('webgl2', { antialias: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return { error: 'no float targets' };
  const vs = '#version 300 es\\nvoid main() { vec2 p = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 4.0 - 1.0; gl_Position = vec4(p, 0.0, 1.0); }';
  const fs = '#version 300 es\\nprecision highp float; precision highp int; precision highp sampler2D;\\n' + GLR._src.PRE_KEY_DECL
    + 'uniform highp sampler2D uZ; out vec4 o;\\nvoid main() { vec2 z = texelFetch(uZ, ivec2(gl_FragCoord.xy), 0).xy; float tie; o = vec4(preKeyS(z, tie), tie, preKeyDepth(z, true), 1.0); }';
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return { error: gl.getProgramInfoLog(pr) };
  gl.useProgram(pr);
  const zt = new Float32Array(4 * W);
  zs.forEach((z, i) => { zt[4 * i] = z.re; zt[4 * i + 1] = z.im; });
  const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, 1, 0, gl.RGBA, gl.FLOAT, zt);
  const rt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, rt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, 1, 0, gl.RGBA, gl.FLOAT, null);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  const L = (n) => gl.getUniformLocation(pr, n);
  gl.uniform1i(L('uZ'), 0); gl.uniform1i(L('uKeyOn'), 1);
  gl.uniform4f(L('uKWin'), win.x0, win.y0, win.x1, win.y1); gl.uniform4f(L('uKR'), R0, rs, 0, 0);
  gl.viewport(0, 0, W, 1);
  // (one key drawn and read: s per z; ones: every weight read as 1, the control)
  const run = (sing, per, ones) => {
    const sv = new Float32Array(12);
    sing.forEach((p, i) => { sv[3 * i] = p.re; sv[3 * i + 1] = p.im; sv[3 * i + 2] = ones ? 1 : Inverse.keyW(p); });
    gl.uniform3fv(L('uKSing'), sv); gl.uniform1i(L('uKSingN'), sing.length); gl.uniform4f(L('uKSingT'), per ? per.re : 0, per ? per.im : 0, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Float32Array(4 * W); gl.readPixels(0, 0, W, 1, gl.RGBA, gl.FLOAT, px);
    return Array.from({ length: W }, (_, i) => [px[4 * i], px[4 * i + 2]]);
  };
  const KEY_STEPS = 1 / Inverse.ORDER_D, KEY_DMAX = 63;
  const cpu = (sing, per) => zs.map((z) => KEY_STEPS * Math.log(1 + Math.min(Inverse.sheetKey({ win, R: R0, rs, sing, per }, z), KEY_DMAX)));
  const out = { n: W, keys: {} }, gpu = {};
  for (const [name, sing, per] of keys) {
    const g = gpu[name] = run(sing, per, false).map((v) => v[0]), c = cpu(sing, per);
    let worst = 0, at = -1;
    g.forEach((s, i) => { const d = Math.abs(s - c[i]) / (1 + c[i]); if (d > worst) { worst = d; at = i; } });
    const anyW = sing.some((p) => Inverse.keyW(p) < 1);
    const ctl = anyW ? run(sing, per, true).map((v) => v[0]) : null;
    out.keys[name] = { worst, at: at >= 0 ? [zs[at].re, zs[at].im, g[at], c[at]] : null, control: ctl ? Math.max(...ctl.map((s, i) => Math.abs(s - c[i]))) : null };
  }
  const exact = (a, b) => gpu[a].every((s, i) => Object.is(s, gpu[b][i]));
  out.zero = { two: exact('two, w 0', 'two, w 0, without it'), periodic: exact('periodic, w 0', 'periodic, without the w 0') };
  out.zeroFour = exact('four, w 1 0.3 0 1', 'four, without the w 0');
  // (the pairs' stepped depths, under a key of no singular point; the pass's KEY_STEPS read from its text)
  const dep = run([], null, false).map((v) => v[1]), m = /KEY_STEPS = ([0-9.]+)/.exec(GLR._src.PRE_KEY_DECL);
  out.keySteps = { pass: m ? +m[1] : null, inverse: KEY_STEPS };
  const mh = /KEY_RAMP_H = ([0-9.]+)/.exec(GLR._src.PRE_KEY_DECL);
  out.ramp = { pass: mh ? +mh[1] : null, inverse: Inverse.KEY_RAMP_H };
  out.pairs = pairs.map((q) => ({ k: q.k, near: dep[q.near], far: dep[q.far], up: dep[q.up], down: dep[q.down], nearFront: dep[q.near] < dep[q.far], upFront: dep[q.up] < dep[q.down] }));
  return out;
})()`);
const o = R.out;
ok('the key shader compiles and runs', o && !o.error, o);
if (o && !o.error) {
  for (const [name, k] of Object.entries(o.keys)) {
    ok(`${name}: the GPU's s is the CPU's, within ${REL} of 1 + s`, k.worst <= REL, k);
    if (k.control !== null) ok(`control: ${name}: every weight read as 1 is not the CPU's key (at least ${CONTROL} apart)`, k.control >= CONTROL, k);
  }
  ok('a point of weight 0 adds nothing, bit for bit: two points', o.zero.two === true, o.zero);
  ok('a point of weight 0 adds nothing, bit for bit: four points (with one of 0.3)', o.zeroFour === true, o.zeroFour);
  ok('a point of weight 0 adds nothing, bit for bit: with a period', o.zero.periodic === true, o.zero);
  ok('the pass\'s KEY_STEPS is 1 / Inverse.ORDER_D', o.keySteps.pass === o.keySteps.inverse, o.keySteps);
  ok('the pass\'s pole-term ramp is the CPU\'s: KEY_RAMP_H is Inverse.KEY_RAMP_H', o.ramp.pass === o.ramp.inverse, o.ramp);
  ok('the stepped depth puts the nearer of two keys 2^-16 of ln(1 + D) apart in front, though the tie rule favours the farther (one step of 2^-14, two of ORDER_D)', o.pairs.every((q) => q.nearFront), o.pairs);
  ok('of two equal keys (z and its conjugate) the stepped depth puts the larger Im z in front (the tie rule)', o.pairs.every((q) => q.upFront), o.pairs);
}
return { pass: fails.length === 0, fails, results: R };
