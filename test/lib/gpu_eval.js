// A chain's GPU values at given points, in programs of GLChain.LIB on a WebGL2 context of the test page's own (what
// steps_keep_band_cmd.js and steps_glide_pow_flat_cmd.js read). GPU_EVAL, a page script for ev, defines
// window.__gpuEval(steps, pts, o) -> rows[r][i] = [x, y, finite], row r's value at point i:
// - steps: [[type, params], ...], the chain (each step's params over Funcs.defaults(type));
// - pts: [[x, y], ...], the points z, read as float32 from an RGBA32F texture;
// - o.keep: CX_KEEP defined, as in a colour program's fragment stage; o.rows: GLSL expressions in z, one row of values
//   each, written in one draw (default ['chainStep(1, z)'], the chain's first step); o.edit: [[from, to], ...], a
//   mutant of the program: each text from (which must occur) replaced by to in the fragment stage's source;
// finite: cfin of the value. A program is linked once per chain key, rows, keep and edit; a context without float targets
// (EXT_color_buffer_float), a compile error or a link error throws.
// Loaded as test/lib/keep_twin.js is: (() => { const module = { exports: {} }; eval(source); return module.exports; })()
const GPU_EVAL = `(() => {
  if (window.__gpuEval) return 1;
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2');
  const floats = !!gl && !!gl.getExtension('EXT_color_buffer_float'), vao = gl && gl.createVertexArray();
  const VS = '#version 300 es\\nvoid main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }';
  const progs = new Map();
  const mk = (type, s) => { const sh = gl.createShader(type); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); return sh; };
  const St = (type, params) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
  window.__gpuEval = (steps, pts, o = {}) => {
    if (!floats) throw new Error('no float target (WebGL2 with EXT_color_buffer_float)');
    const rows = o.rows || ['chainStep(1, z)'], ss = steps.map(([t, p]) => St(t, p)), gc = GLChain.build(ss, ss.map((s) => Funcs.build(s)));
    const edit = o.edit || [], key = gc.key + '|' + rows.join(';') + '|' + !!o.keep + '|' + JSON.stringify(edit);
    let p = progs.get(key);
    if (!p) {
      const body = rows.map((e, r) => 'if (r == ' + r + ') w = ' + e + ';').join('\\n  ');
      let FS = '#version 300 es\\nprecision highp float;\\n' + (o.keep ? '#define CX_KEEP\\n' : '') + GLChain.LIB + '\\n' + gc.source + '\\nuniform highp sampler2D uP;\\nout vec4 o;\\nvoid main() {\\n  int r = int(gl_FragCoord.y);\\n  vec2 z = texelFetch(uP, ivec2(int(gl_FragCoord.x), 0), 0).xy, w = vec2(0.0);\\n  ' + body + '\\n  o = vec4(w, cfin(w) ? 1.0 : 0.0, 1.0);\\n}';
      for (const [from, to] of edit) { if (!FS.includes(from)) throw new Error('gpu_eval: the edit finds no ' + from); FS = FS.split(from).join(to); }
      p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      progs.set(key, p);
    }
    gl.useProgram(p);
    const u = new Float32Array(4 * Math.max(1, gc.slots)); gc.fill(u);
    const uc = gl.getUniformLocation(p, 'uChain'); if (uc) gl.uniform4fv(uc, u);
    const W = pts.length, H = rows.length, src = new Float32Array(4 * W);
    pts.forEach((q, i) => { src[4 * i] = q[0]; src[4 * i + 1] = q[1]; });
    const tin = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tin);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, 1, 0, gl.RGBA, gl.FLOAT, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform1i(gl.getUniformLocation(p, 'uP'), 0);
    const tout = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tout);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tout, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tin);
    gl.viewport(0, 0, W, H); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const out = new Float32Array(4 * W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, out);
    gl.deleteTexture(tin); gl.deleteTexture(tout); gl.deleteFramebuffer(fb);
    return rows.map((e, r) => Array.from({ length: W }, (_, i) => { const k = 4 * (r * W + i); return [out[k], out[k + 1], out[k + 2]]; }));
  };
  return 1;
})()`;

// The near-point reading of Γ's and ζ's suites (glsl_gamma_poles_cmd.js, glsl_zeta_zeros_cmd.js), run in the command file
// (ev: its page call; GPU_EVAL already loaded by it). At z = −n + δ e^(ia), n in o.centres, δ in o.dists, a in o.angles,
// float32 points: the GPU's rows o.rows of the chain [[o.step, {}]] against o.refs (CX function names, double values at
// the same point); per function (o.names) and distance, the largest relative error |w/ref − 1| over the points, against
// o.tol[name]. Returns { err } (the page's error, if any) or { rows: [{ name, pass, worst }] }, a row's name as the suites
// state it ('<fn> at distance d from the <o.kind> …: relative error under tol'), worst { rel, z, w, ref }.
async function nearPoints(o) {
  const pts = [];
  for (const d of o.dists) {
    for (const n of o.centres) {
      for (const a of o.angles) pts.push([Math.fround(-n + d * Math.cos(a)), Math.fround(d * Math.sin(a)), d]);
    }
  }
  const got = JSON.parse(await o.ev(`(() => {
  const pts = ${JSON.stringify(pts)};
  try {
    const gpu = __gpuEval([['${o.step}', {}]], pts.map((p) => [p[0], p[1]]), { rows: ${JSON.stringify(o.rows)} });
    const ref = pts.map(([x, y]) => [${o.refs.map((f) => `${f}(CX.C(x, y))`).join(', ')}].map((c) => [c.re, c.im]));
    return JSON.stringify({ gpu, ref });
  } catch (e) { return JSON.stringify({ err: String(e && e.message).slice(0, 400) }); }
})()`));
  if (!got || got.err) return { err: got && got.err };
  const rows = [];
  o.names.forEach((fn, r) => {
    for (const d of o.dists) {
      let worst = { rel: -1 };
      pts.forEach(([x, y, pd], i) => {
        if (pd !== d) return;
        const [wx, wy, fin] = got.gpu[r][i], [rx, ry] = got.ref[i][r];
        const rel = fin ? Math.hypot(wx - rx, wy - ry) / Math.hypot(rx, ry) : Infinity;
        if (!(rel <= worst.rel)) worst = { rel, z: [x, y], w: [wx, wy], ref: [rx, ry] };
      });
      const name = `${fn} at distance ${d} from the ${o.kind} ${o.centres.map((n) => -n).join(', ')}: relative error under ${o.tol[fn]}`;
      rows.push({ name, key: `${fn} ${d}`, pass: worst.rel < o.tol[fn], worst });
    }
  });
  return { rows };
}
module.exports = { GPU_EVAL, nearPoints };
