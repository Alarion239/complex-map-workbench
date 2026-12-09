// The carried meshes' sheet key on the GPU is the CPU's: preKeyS (GLR._src.PRE_KEY_DECL, compiled alone in a small
// shader) gives s = KEY_STEPS ln(1 + min(D, KEY_DMAX)) for D = Inverse.sheetKey(prep, z), each of the key's points
// weighted by its w (Inverse.keyW, uKSing's third component), its disc's radius rs scaled by its radius factor r
// (Inverse.keyR, the fourth). One key a row, its points z read back as float32:
// - keys of two and four points, with weights 1, 0.3 and 0 (a plan's points weighed by their step's time) and radius
//   factors 1, 0.3 and 0 (a glide's poles fading, 1 − smoothstep(0, 1, t), #3267), with and without a period, z on
//   rings about the points (from 10⁻⁴ to 2 times rs from them) and across the window: within REL of the CPU's s
//   (relative to 1 + s);
// - a point of weight 0, or of radius factor 0, adds exactly nothing: each key with such a point gives, bit for bit,
//   the s of the same key without that point, so a faded pole drops out of the key as t -> 1 with no step;
// - control: the weights and radius factors read as 1 (the third and fourth components left at 1) is not the CPU's
//   key where one is under 1.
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
  const P = (re, im, w, r) => Object.assign(C(f32(re), f32(im)), w === undefined ? {} : { w: f32(w) }, r === undefined ? {} : { r: f32(r) });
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
    ['two, r 0.3', [P(1, 0, undefined, 0.3), P(-0.5, 0.8)], null],
    ['two, r 0', [P(1, 0, undefined, 0), P(-0.5, 0.8)], null],
    ['four, r 1 0.3 0 1, w 0.3 on the second', [P(1, 0), P(-1.2, -0.4, 0.3, 0.3), P(0.3, 1.1, undefined, 0), P(-0.2, -1.3)], null],
    ['four, without the r 0', [P(1, 0), P(-1.2, -0.4, 0.3, 0.3), P(-0.2, -1.3)], null],
    ['periodic, r 0.3', [P(0.4, 0.2, undefined, 0.3), P(-0.7, -0.6)], C(f32(1.7), 0)],
    ['periodic, r 0', [P(0.4, 0.2, undefined, 0), P(-0.7, -0.6)], C(f32(1.7), 0)],
  ];
  // (the points z read: rings about each key's points and a grid over the window, the same for every key)
  const all = [P(1, 0), P(-0.5, 0.8), P(-1.2, -0.4), P(0.3, 1.1), P(-0.2, -1.3), P(0.4, 0.2), P(-0.7, -0.6)], zs = [];
  for (const p of all) for (const r of [1e-4, 1e-3, 1e-2, 0.1, 0.5, 1, 2]) for (let k = 0; k < 6; k++) {
    const a = (k + 0.3) * Math.PI / 3; zs.push(C(f32(p.re + r * rs * Math.cos(a)), f32(p.im + r * rs * Math.sin(a))));
  }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 12; j++) zs.push(C(f32(-3 + 6 * (i + 0.5) / 16), f32(-2.2 + 4.4 * (j + 0.5) / 12)));
  const W = zs.length, H = keys.length;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const gl = cv.getContext('webgl2', { antialias: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return { error: 'no float targets' };
  const vs = '#version 300 es\\nvoid main() { vec2 p = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 4.0 - 1.0; gl_Position = vec4(p, 0.0, 1.0); }';
  const fs = '#version 300 es\\nprecision highp float; precision highp int; precision highp sampler2D;\\n' + GLR._src.PRE_KEY_DECL
    + 'uniform highp sampler2D uZ; out vec4 o;\\nvoid main() { vec2 z = texelFetch(uZ, ivec2(gl_FragCoord.xy), 0).xy; float tie; o = vec4(preKeyS(z, tie), tie, 0.0, 1.0); }';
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
  // (one key drawn and read: s per z; ones: every weight and radius factor read as 1, the control)
  const run = (sing, per, ones) => {
    const sv = new Float32Array(16);
    sing.forEach((p, i) => { sv[4 * i] = p.re; sv[4 * i + 1] = p.im; sv[4 * i + 2] = ones ? 1 : Inverse.keyW(p); sv[4 * i + 3] = ones ? 1 : Inverse.keyR(p); });
    gl.uniform4fv(L('uKSing'), sv); gl.uniform1i(L('uKSingN'), sing.length); gl.uniform4f(L('uKSingT'), per ? per.re : 0, per ? per.im : 0, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Float32Array(4 * W); gl.readPixels(0, 0, W, 1, gl.RGBA, gl.FLOAT, px);
    return Array.from({ length: W }, (_, i) => px[4 * i]);
  };
  const KEY_STEPS = 16384, KEY_DMAX = 63;
  const cpu = (sing, per) => zs.map((z) => KEY_STEPS * Math.log(1 + Math.min(Inverse.sheetKey({ win, R: R0, rs, sing, per }, z), KEY_DMAX)));
  const out = { n: W, keys: {} }, gpu = {};
  for (const [name, sing, per] of keys) {
    const g = gpu[name] = run(sing, per, false), c = cpu(sing, per);
    let worst = 0, at = -1;
    g.forEach((s, i) => { const d = Math.abs(s - c[i]) / (1 + c[i]); if (d > worst) { worst = d; at = i; } });
    const anyW = sing.some((p) => Inverse.keyW(p) < 1 || Inverse.keyR(p) < 1);
    const ctl = anyW ? run(sing, per, true) : null;
    out.keys[name] = { worst, at: at >= 0 ? [zs[at].re, zs[at].im, g[at], c[at]] : null, control: ctl ? Math.max(...ctl.map((s, i) => Math.abs(s - c[i]))) : null };
  }
  const exact = (a, b) => gpu[a].every((s, i) => Object.is(s, gpu[b][i]));
  out.zero = { two: exact('two, w 0', 'two, w 0, without it'), periodic: exact('periodic, w 0', 'periodic, without the w 0') };
  out.zeroFour = exact('four, w 1 0.3 0 1', 'four, without the w 0');
  out.zeroR = { two: exact('two, r 0', 'two, w 0, without it'), four: exact('four, r 1 0.3 0 1, w 0.3 on the second', 'four, without the r 0'), periodic: exact('periodic, r 0', 'periodic, without the w 0') };
  return out;
})()`);
const o = R.out;
ok('the key shader compiles and runs', o && !o.error, o);
if (o && !o.error) {
  for (const [name, k] of Object.entries(o.keys)) {
    ok(`${name}: the GPU's s is the CPU's, within ${REL} of 1 + s`, k.worst <= REL, k);
    if (k.control !== null) ok(`control: ${name}: every weight and radius factor read as 1 is not the CPU's key (at least ${CONTROL} apart)`, k.control >= CONTROL, k);
  }
  ok('a point of weight 0 adds nothing, bit for bit: two points', o.zero.two === true, o.zero);
  ok('a point of weight 0 adds nothing, bit for bit: four points (with one of 0.3)', o.zeroFour === true, o.zeroFour);
  ok('a point of weight 0 adds nothing, bit for bit: with a period', o.zero.periodic === true, o.zero);
  ok('a point of radius factor 0 adds nothing, bit for bit: two points, four (with one of 0.3), and with a period', o.zeroR.two === true && o.zeroR.four === true && o.zeroR.periodic === true, o.zeroR);
}
return { pass: fails.length === 0, fails, results: R };
