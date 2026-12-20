// A log family's finite branch window (ixRangeLog's mode 1: a ROOTPOW op whose exponent's inverse is not an
// integer, as a glide's z^n, root, z^a and log steps are between their ends) walks the members within dl of the window
// (#3402), not the member past each end: ixApply rejects a member whose range level is under -IX_RAMP footprints, and
// in a flat view that level reaches -IX_RAMP only within dl members of the window. Per case of CASES, the glide held
// at each x (the device pixel ratio 1 and 2, the kit's CMW_DPR: ci/browser_suites.js):
//   - the same pixels: the held frame drawn again (__cmwSteps({ frameStill })), each draw of a program that walks a
//     mode-1 range (its source computes ixRangeLog's dl) is drawn once more by that program and once by its base
//     (BASE: the same source with the member past each end of the window), each into a target of the check's own,
//     cleared, with blending off: the bytes are the same (largest channel difference 0), over at least one draw;
//   - the members walked past the window (the pull-back scene, its three xs, the carried exact pass: IX_WHOLE, whose
//     walk the pixel's whole count is): a copy of the program that counts the members ixApply rejects by their range
//     level (REJ) reads at most REJ_MAX per pixel; control: the base's copy reads at least REJ_BASE_MIN (the member
//     past each end of the window, 2 per pixel, every one rejected).
// The cases: the perf suite's pull-back scene (z² -> +1 -> exp, the shapes of stages3) at ×1, at ×8 and at ×1/8 (the
// footprint at its extremes: dl smallest and largest), z² then z + 0.2 z̄ and (z² - 1)/(z² + 1)
// (tools/glide_perf.js's poly and rat), and √z then exp (the root's own step mid-glide, a mode-1 range in a program
// that holds the sector copies' code, IX_SEC, and draws no copy), each at Opacity ALPHA (the perf scenes'). The base
// is put together and drawn in the page from the source the page compiled (PROBE keeps each shader's source: the app
// deletes its shaders once linked). Each page is opened in the steps view (carry_kit's openSteps:
// test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const ALPHA = 0.85, XS = [0.15, 0.5, 0.85], REJ_MAX = 0.005, REJ_BASE_MIN = 1.9;
const PULL = sceneState('stages3');
const CASES = [
  { name: 'pull-back', xs: XS, k: 1, steps: PULL.steps, shapes: PULL.shapes, s: 110, rej: true },
  { name: 'pull-back ×8', xs: [0.5], k: 8, steps: PULL.steps, shapes: PULL.shapes, s: 110 },
  { name: 'pull-back ×1/8', xs: [0.5], k: 1 / 8, steps: PULL.steps, shapes: PULL.shapes, s: 110 },
  {
    name: 'z², then z + 0.2 z̄', xs: XS, k: 1, s: 110, shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }],
    steps: [
      { type: 'pown', params: { n: 2 }, on: true },
      { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true },
    ],
  },
  // (√z then exp at x 0.5: the root mid-glide, z^(3/4), a mode-1 range; its program holds IX_SEC, and its draw's
  // uIxSecOp is -1)
  {
    name: '√z then exp', xs: [0.5], k: 1, s: 60, shapes: [],
    steps: [{ type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }, { type: 'exp', params: {}, on: true }],
  },
  {
    name: '(z² - 1)/(z² + 1)', xs: XS, k: 1, s: 110, shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.8 }],
    steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 }, on: true }],
  },
];
// (installed before the page's scripts: each shader keeps its source, each program its shaders)
const PROBE = `(() => {
  const P = WebGL2RenderingContext.prototype, ss = P.shaderSource, at = P.attachShader;
  P.shaderSource = function (s, src) { s.__src = src; return ss.call(this, s, src); };
  P.attachShader = function (p, s) { (p.__sh = p.__sh || []).push(s); return at.call(this, p, s); };
})();`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
await view(1440, 900, false, false);
// The check in the page: window.__em { on, rej, recs }. While on, each draw of a program whose fragment source holds
// the mode-1 dl (with rej, the IX_WHOLE one's) is drawn once more by it and once by its base (with rej, by their REJ
// copies), each into the check's target (an RGBA8 texture on the last texture unit, past every unit a program
// samples), and read back; then it draws as the app drew it, with the GL state it had. Each record names its
// program's IX_ defines (defs) and its uIxSecOp (sec: null in a program without sector copies).
const TAP = String.raw`(() => {
  if (window.__em) return 1;
  const gl = GLR.gl, dA = gl.drawArrays.bind(gl), E = window.__em = { on: false, rej: false, recs: [], err: null };
  // (MODE1: ixRangeLog's mode-1 block from its window's ends to its close; HEAD: the block computes dl)
  const MODE1 = new RegExp('(float xa = \\(P\\.z - L0\\.y\\) \\/ S\\.y, xb = \\(P\\.w - L0\\.y\\) \\/ S\\.y)[^;]*;'
    + '[\\s\\S]*?(\\n  \\}\\n  int rk = uIxRK\\[j\\];)');
  const HEAD = /xb = \(P\.w - L0\.y\) \/ S\.y, dl = 1\.0;/;
  const BASE = (s) => s.replace(MODE1, '$1;\n    lo = ceil(min(xa, xb)) - 1.0; hi = floor(max(xa, xb)) + 1.0;$2');
  const REJ = (s) => s.replace(/(struct Lf \{[^\n]*\};)/, '$1\nint emRej = 0;')
    .replace('if (!(lv >= -IX_RAMP)) return false;', 'if (!(lv >= -IX_RAMP)) { emRej++; return false; }')
    .replace(/(\n  o = uStraight == 1 \? [^\n]*)/, '$1\n  o = vec4(float(min(emRej, 255)) / 255.0, 0.0, 0.0, 1.0);');
  // (a uniform's type -> its setter's kind and size)
  const T = { 0x1406: ['f', 1], 0x8B50: ['f', 2], 0x8B51: ['f', 3], 0x8B52: ['f', 4], 0x1404: ['i', 1],
    0x8B53: ['i', 2], 0x8B54: ['i', 3], 0x8B55: ['i', 4], 0x8B56: ['i', 1], 0x8B57: ['i', 2], 0x8B58: ['i', 3],
    0x8B59: ['i', 4], 0x1405: ['u', 1], 0x8DC6: ['u', 2], 0x8DC7: ['u', 3], 0x8DC8: ['u', 4], 0x8B5A: ['m', 2],
    0x8B5B: ['m', 3], 0x8B5C: ['m', 4] };
  const srcOf = (p, t) => {
    const s = (p.__sh || []).find((x) => gl.getShaderParameter(x, gl.SHADER_TYPE) === t);
    return s && s.__src;
  };
  // (program p's copy with its fragment source made by f, the attribute locations and uniforms of p's)
  const build = (p, f) => {
    const mk = (t, s) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x).slice(0, 300));
      return x;
    };
    const fs0 = srcOf(p, gl.FRAGMENT_SHADER), q = gl.createProgram();
    gl.attachShader(q, mk(gl.VERTEX_SHADER, srcOf(p, gl.VERTEX_SHADER)));
    gl.attachShader(q, mk(gl.FRAGMENT_SHADER, f(fs0)));
    const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < na; i++) {
      const a = gl.getActiveAttrib(p, i);
      gl.bindAttribLocation(q, gl.getAttribLocation(p, a.name), a.name);
    }
    gl.linkProgram(q);
    if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(q).slice(0, 300));
    const us = [], nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < nu; i++) {
      const u = gl.getActiveUniform(p, i), base = u.name.replace(/\[0\]$/, ''), t = T[u.type] || ['i', 1];
      for (let k = 0; k < u.size; k++) {
        const nm = u.size > 1 ? base + '[' + k + ']' : u.name;
        const lp = gl.getUniformLocation(p, nm), lq = gl.getUniformLocation(q, nm);
        if (lp && lq) us.push({ lp, lq, t });
      }
    }
    return { q, us };
  };
  const copy = (p, V) => {
    gl.useProgram(V.q);
    for (const { lp, lq, t } of V.us) {
      let v = gl.getUniform(p, lp);
      v = typeof v === 'boolean' || typeof v === 'number' ? [Number(v)] : Array.from(v, Number);
      const [k, n] = t;
      if (k === 'f') gl['uniform' + n + 'fv'](lq, v);
      else if (k === 'i') gl['uniform' + n + 'iv'](lq, v);
      else if (k === 'u') gl['uniform' + n + 'uiv'](lq, v);
      else gl['uniformMatrix' + n + 'fv'](lq, false, v);
    }
  };
  const UNIT = gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 1;
  E.unit = UNIT;
  let fbo = null, tex = null, tw = 0, th = 0;
  // (program V's copy of p's draw a, into the check's target cleared, read back over the viewport vp)
  const read = (p, V, a, vp) => {
    const w = vp[0] + vp[2], h = vp[1] + vp[3];
    if (!fbo || tw !== w || th !== h) {
      const at = gl.getParameter(gl.ACTIVE_TEXTURE);
      gl.activeTexture(gl.TEXTURE0 + UNIT);
      if (tex) gl.deleteTexture(tex);
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      if (!fbo) fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.activeTexture(at);
      tw = w;
      th = h;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    const sc = gl.isEnabled(gl.SCISSOR_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (sc) gl.enable(gl.SCISSOR_TEST);
    copy(p, V);
    dA(...a);
    const px = new Uint8Array(vp[2] * vp[3] * 4);
    gl.readPixels(vp[0], vp[1], vp[2], vp[3], gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  };
  gl.drawArrays = function (...a) {
    const p = E.on && gl.getParameter(gl.CURRENT_PROGRAM), fs0 = p && srcOf(p, gl.FRAGMENT_SHADER);
    const mine = fs0 && HEAD.test(fs0) && MODE1.test(fs0) && (!E.rej || /#define IX_WHOLE 1/.test(fs0));
    if (!mine) return dA(...a);
    const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = Array.from(gl.getParameter(gl.VIEWPORT));
    const bl = gl.isEnabled(gl.BLEND), cm = gl.getParameter(gl.COLOR_WRITEMASK);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    try {
      const key = E.rej ? '__emRej' : '__emBase';
      if (!p[key]) {
        p[key] = E.rej ? [build(p, REJ), build(p, (s) => REJ(BASE(s)))] : [{ q: p, us: [] }, build(p, BASE)];
      }
      const [A, B] = p[key].map((V) => read(p, V, a, vp));
      const defs = (fs0.match(/#define IX_[A-Z0-9_]+ 1/g) || []).map((d) => d.slice(8, -2)).join(' ');
      const so = gl.getUniformLocation(p, 'uIxSecOp'), sec = so ? gl.getUniform(p, so) : null;
      if (E.rej) {
        let ra = 0, rb = 0;
        for (let i = 0; i < A.length; i += 4) {
          ra += A[i];
          rb += B[i];
        }
        E.recs.push({ head: ra / (A.length / 4), base: rb / (B.length / 4), px: A.length / 4, defs, sec });
      } else {
        let max = 0, apart = 0;
        for (let i = 0; i < A.length; i++) {
          const d = Math.abs(A[i] - B[i]);
          if (d) apart++;
          if (d > max) max = d;
        }
        E.recs.push({ max, apart, px: A.length / 4, defs, sec });
      }
    } catch (e) { E.err = String(e).slice(0, 300); }
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    if (bl) gl.enable(gl.BLEND);
    gl.colorMask(cm[0], cm[1], cm[2], cm[3]);
    return dA(...a);
  };
  return 1;
})()`;
// the frame held at x drawn again with the check on (rej: the REJ copies) -> its records
const check = async (x, rej) => {
  await ev(`Object.assign(window.__em, { recs: [], err: null, rej: ${rej}, on: true }); 1`);
  await ev('__cmwSteps({ frameStill: true }); 1');
  const read = `(window.__em.recs.length > 0 || !!window.__em.err) && Math.abs(__cmwSteps().x - ${x}) < 1e-9`;
  await settled({ max: 120000, until: `${read} && ${DRAWN}` });
  return ev('(() => { const E = window.__em; E.on = false; return { recs: E.recs, err: E.err }; })()');
};
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  const at = `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && !!__cmwSteps().glide`;
  return (await settled({ max: 60000, until: `${at} && ${DRAWN}` })).ok;
};
info.dpr = +(process.env.CMW_DPR || 1);
for (const cs of CASES) {
  await openSteps(PORT, cs.steps, { shapes: cs.shapes, srcView: { cx: 0, cy: 0, s: cs.s * cs.k }, alpha: ALPHA });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', T: 0 }); 1`);
  await ev(TAP);
  for (const x of cs.xs) {
    const at = `${cs.name}, x ${x}, dpr ${info.dpr}`, r = info[at] = {};
    r.held = await hold(x);
    r.same = await check(x, false);
    const recs = r.same.recs || [];
    ok(`${at}: each draw of a program with a mode-1 range draws its base's bytes (largest channel difference 0)`,
      r.held && !r.same.err && recs.length > 0 && recs.every((q) => q.max === 0), r.same);
    if (!cs.rej) continue;
    r.rej = await check(x, true);
    const rr = r.rej.recs || [];
    ok(`${at}: the walk takes no member past the window that ixApply rejects (at most ${REJ_MAX} per pixel)`,
      !r.rej.err && rr.length > 0 && rr.every((q) => q.head <= REJ_MAX), r.rej);
    ok(`${at}: control: the base rejects the member past each end of the window (at least ${REJ_BASE_MIN} per pixel)`,
      !r.rej.err && rr.length > 0 && rr.every((q) => q.base >= REJ_BASE_MIN), r.rej);
  }
}
// (the check's texture unit, past every unit SAMPLER_UNITS names)
info.unit = await ev('[window.__em.unit, Math.max(...Object.values(GLR._src.SAMPLER_UNITS))]');
ok('control: the check\'s texture unit is one no program samples', info.unit[0] > info.unit[1], info.unit);
const bad = (x) => ['EXC', 'error', 'log-error'].includes(x.t) && !/Failed to load resource/.test(x.m || '');
const exc = (await logs()).filter(bad);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
