// The carried colour's composite (GLR._src's carryLayers program, CARRY_LAYERS_FS, compiled alone): three layers of a
// pixel, front to back, each with its cover as alpha (#2916), composited at opacity 0.85. A moving frame peels uM = 2
// of them (#2982); the frames at rest after it fade the third in by uSettle. Checked on synthetic layers, three pixels:
// - x 0: layer 1 covers the pixel, layer 2 at cover 0.5 (a strip across a cut's image), layer 3 covers it;
// - x 1: all three cover it;
// - x 2: layer 1 at cover 0.5, layers 2 and 3 cover it.
// At uSettle 0 the three-layer composite is the two-layer one (the moving frame's: uN = uM = 2), colour and alpha, so
// the first frame at rest is the moving frame's picture; at uSettle 1 it is the three layers' composite with no fade
// (uM = uN = 3); and at uSettle 0.5 it lies between the two. Read back as 8-bit RGBA, within a level.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await go(`http://localhost:${PORT}/test.html?view=steps&ns=carrylayers${Date.now()}`);
await settled({ max: 60000, until: `!!window.GLR && !!GLR._src && typeof GLR._src.programSources === 'function'` });
info.out = await ev(`(() => {
  const cv = document.createElement('canvas'); cv.width = 3; cv.height = 1;
  const gl = cv.getContext('webgl2');
  if (!gl) return { err: 'no webgl2' };
  const [vsSrc, fsSrc] = GLR._src.programSources('carryLayers');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, vsSrc)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, fsSrc)); gl.linkProgram(P);
  if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return { err: gl.getProgramInfoLog(P) };
  // (the layers: straight colour, alpha the cover, as the layers' fragments write them; colours apart in every channel)
  const A = [200, 40, 40], B = [40, 200, 40], Cc = [40, 40, 200];
  const px = (c, a) => [c[0], c[1], c[2], a];
  const layers = [
    [px(A, 255), px(A, 255), px(A, 128)],
    [px(B, 128), px(B, 255), px(B, 255)],
    [px(Cc, 255), px(Cc, 255), px(Cc, 255)],
  ];
  const L = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, L);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 3, 1, 3);
  layers.forEach((row, j) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, j, 3, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(row.flat())));
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const T = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 3, 1);
  const F = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T, 0);
  gl.viewport(0, 0, 3, 1); gl.useProgram(P);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, L);
  const loc = (n) => gl.getUniformLocation(P, n);
  const draw = (N, M, W) => {
    gl.uniform1i(loc('uL'), 0); gl.uniform1i(loc('uN'), N); gl.uniform1i(loc('uM'), M); gl.uniform1f(loc('uA'), 0.85); gl.uniform1f(loc('uSettle'), W);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const b = new Uint8Array(12); gl.readPixels(0, 0, 3, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return Array.from(b);
  };
  return { moving: draw(2, 2, 1), w0: draw(3, 2, 0), w5: draw(3, 2, 0.5), w1: draw(3, 2, 1), rest: draw(3, 3, 1), err: gl.getError() };
})()`);
const o = info.out;
if (!ok('the composite program compiles and draws', o && !o.err, o)) return { pass: false, fails, info };
const apart = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
const at = (v, x) => v.slice(4 * x, 4 * x + 4);
for (const x of [0, 1, 2]) {
  const name = ['layer 2 at cover 0.5', 'every layer covering', 'layer 1 at cover 0.5'][x];
  ok(`${name}: at uSettle 0 the three layers' composite is the moving frame's two (colour and alpha, within a level)`, apart(at(o.w0, x), at(o.moving, x)) <= 1, { w0: at(o.w0, x), moving: at(o.moving, x) });
  ok(`${name}: at uSettle 1 it is the three layers' composite with no fade`, apart(at(o.w1, x), at(o.rest, x)) <= 1, { w1: at(o.w1, x), rest: at(o.rest, x) });
  const mid = at(o.w5, x), lo = at(o.moving, x), hi = at(o.rest, x);
  ok(`${name}: at uSettle 0.5 it lies between them`, mid.every((v, i) => v >= Math.min(lo[i], hi[i]) - 1 && v <= Math.max(lo[i], hi[i]) + 1), { w5: mid, moving: lo, rest: hi });
}
// (control: where layer 2 covers in part, the moving frame and the frame at rest differ, so the rows above can fail)
ok('control: with layer 2 at cover 0.5, the moving frame and the frame at rest differ', apart(at(o.moving, 0), at(o.rest, 0)) > 1, { moving: at(o.moving, 0), rest: at(o.rest, 0) });
return { pass: fails.length === 0, fails, info };
