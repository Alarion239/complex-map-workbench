// The carried colour pass under Inside regions culled by a coarse draw (#3892, GLR.drawInverse's walk cull,
// src/gl/06-inverse-coarse.js): a coarse draw of the same walk marks where a candidate may cover a pixel, and the pass
// walks only the pixels it reaches. The judge is identity: every culled pass is drawn twice more into a target of its
// own, culled and whole, with blending off, and the two compared byte for byte (diff), with the pixels the whole pass
// covers and the culled one leaves empty counted apart (miss); and the frame with the cull on is the frame with it off
// (GLR.setWalkCull), byte for byte. A case counts only when its frame drew culled passes (n) that cover pixels (cov):
//  - the default example under Inside regions at u 0.15, 0.5 and 0.85 of its first step (glide_perf's defin);
//  - a strip and a disc narrower than one coarse texel (4 device px), under 1.2 z;
//  - a disc at the branch point of z², and one about that of z⁹, whose sheets there are narrower than a texel;
//  - a disc by the pole of (z − 1)/(z + 1), where |f″| is largest.
// CMW_WALK_CULL_M (the daemon's environment): the cull's margin in coarse px, for a red-first run (0 leaves covered
// pixels empty at the default example's u 0.15 and on the strip); unset, the page's own.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const ENV = typeof process !== 'undefined' ? process.env : {};
const PORT = ENV.CMW_PORT || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const M = ENV.CMW_WALK_CULL_M != null ? +ENV.CMW_WALK_CULL_M : null;
const fails = [], info = {};
const ok = (name, pass, detail) => {
  if (!pass) fails.push({ name, got: detail });
};
const { grab, keep, compareKept } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const POW = (n) => ({ type: 'pown', params: { n }, on: true });
const MUL = (c) => ({ type: 'mul', params: { c }, on: true });
const MOB_STRIP = { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true };
const DISC = (id, c, r) => ({ id, kind: 'disc', c, r, stage: 0, ci: 1, visible: true });
const STRIP = { id: 'k', kind: 'rect', a: [-1.2, -0.01], b: [1.2, 0.01], stage: 0, ci: 1, visible: true };
const CASES = [
  { name: 'a strip 1.6 px wide', steps: [MUL('1.2')], s: 80, shapes: [STRIP], u: [0.5] },
  { name: 'a disc 1.9 px across', steps: [MUL('1.2')], s: 80, shapes: [DISC('t', [0.31, 0.17], 0.012)], u: [0.5] },
  { name: 'a disc at the branch point of z²', steps: [POW(2)], s: 160, shapes: [DISC('b', [0.04, 0.03], 0.06)] },
  { name: 'a disc about the branch point of z⁹', steps: [POW(9)], s: 160, shapes: [DISC('n', [0.45, 0.3], 0.5)] },
  { name: 'a disc by the pole of (z − 1)/(z + 1)', steps: [MOB_STRIP], s: 60, shapes: [DISC('p', [-0.86, 0.1], 0.12)] },
];
const CASE_U = [0.3, 0.7], DEF_U = [0.15, 0.5, 0.85];
const START_WAIT = 30000, DRAWN_WAIT = 120000;   // ms
// (the check of every culled pass, its program's uCoarse 6: the page's draws wrapped; window.__wcChk { n, diff, miss,
// cov }. The pass is drawn into the check's own target culled (A) and whole (B, uCoarse 0), then as the app drew it)
const CHECK = `(() => {
  if (window.__wcChk) return 1;
  const P2 = WebGL2RenderingContext.prototype, dA = P2.drawArrays;
  const W = window.__wcChk = { n: 0, diff: 0, miss: 0, cov: 0 };
  let fbo = null, tex = null, tw = 0, th = 0;
  const target = (gl, w, h) => {
    gl.activeTexture(gl.TEXTURE14);
    if (tex) gl.deleteTexture(tex);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (!fbo) fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    tw = w;
    th = h;
  };
  P2.drawArrays = function (...a) {
    const gl = this, pr = gl.getParameter(gl.CURRENT_PROGRAM);
    const lc = pr && gl.getUniformLocation(pr, 'uWalkCut') && gl.getUniformLocation(pr, 'uCoarse');
    if (!lc || gl.getUniform(pr, lc) !== 6) return dA.apply(gl, a);
    const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT);
    const bl = gl.isEnabled(gl.BLEND), cm = gl.getParameter(gl.COLOR_WRITEMASK), sc = gl.isEnabled(gl.SCISSOR_TEST);
    const at = gl.getParameter(gl.ACTIVE_TEXTURE), w = vp[0] + vp[2], h = vp[1] + vp[3];
    if (!fbo || tw !== w || th !== h) target(gl, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    const out = () => {
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (sc) gl.enable(gl.SCISSOR_TEST);
      dA.apply(gl, a);
      const px = new Uint8Array(vp[2] * vp[3] * 4);
      gl.readPixels(vp[0], vp[1], vp[2], vp[3], gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    const A = out();
    gl.uniform1i(lc, 0);
    const B = out();
    gl.uniform1i(lc, 6);
    W.n++;
    for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) W.diff++;
    for (let i = 3; i < A.length; i += 4) {
      if (B[i] > 0) W.cov++;
      if (B[i] > 0 && A[i] === 0) W.miss++;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    if (bl) gl.enable(gl.BLEND);
    gl.colorMask(cm[0], cm[1], cm[2], cm[3]);
    gl.activeTexture(at);
    return dA.apply(gl, a);
  };
  return 1;
})()`;
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const cullOn = `GLR.setWalkCull(true${M != null ? ', ' + M : ''})`;
// the figure seeded with steps and shapes (none: the page's default figure) at s px per unit, Inside regions, at rest
// on plane 0
const open = async (steps, s, shapes) => {
  const ns = 'svwc' + Date.now();
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  await settled({ panes: false });
  if (steps) {
    const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes, steps, nextId: 50, focus: 0 };
    st.srcView = { cx: 0, cy: 0, s };
    await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  }
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  const up = `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')`;
  await settled({ max: START_WAIT, until: up });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
  await ev(`__cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true })`);
  await settled({});
  await ev(CHECK);
  await ev(`${cullOn}, 1`);
};
// the frame at u of the first step with the cull on, its programs' half-size pipelines built (it draws whole without
// them), and with it off -> { on, off: the frames settled, cull: the passes' check over the first, d: the difference }
const frame = async (u, tag) => {
  const at = `__cmwSteps({ x: ${u} })`;
  await ev(`__cmwSteps({ clock: 0 }), ${at}, 1`);
  await settled({ max: DRAWN_WAIT, until: `Math.abs(__cmwSteps().x - ${u}) < 1e-12 && ${drawn}` });
  await ev(`GLR.warmInverse(true), Object.assign(window.__wcChk, { n: 0, diff: 0, miss: 0, cov: 0 }), ${at}, 1`);
  await settled({ max: DRAWN_WAIT, until: drawn });
  const on = await grab(tag + 'A');
  const cull = await ev('Object.assign({}, window.__wcChk)');
  await keep(tag + 'A');
  await ev(`GLR.setWalkCull(false), ${at}, 1`);
  await settled({ max: DRAWN_WAIT, until: drawn });
  const off = await grab(tag + 'B');
  await keep(tag + 'B');
  await ev(`${cullOn}, 1`);
  return { on, off, cull, d: compareKept(tag + 'A', tag + 'B') };
};
const judge = (name, r) => {
  info[name] = { cull: r.cull, d: r.d && { apart: r.d.apart, max: r.d.max, shown: r.d.shown } };
  ok(`${name}: the frames settle`, r.on && r.off, r);
  ok(`${name}: the frame drew culled passes that cover pixels`, r.cull.n > 0 && r.cull.cov > 0, r.cull);
  const same = r.cull.diff === 0 && r.cull.miss === 0;
  ok(`${name}: each culled pass is the whole pass, byte for byte, no covered pixel empty`, same, r.cull);
  const frames = !!r.d && r.d.apart === 0 && r.d.shown[0];
  ok(`${name}: the frame with the cull is the frame without it, byte for byte`, frames, r.d);
};
await view(1200, 800, false, false);
await open(null);
for (const u of DEF_U) judge(`the default example, Inside regions, u ${u}`, await frame(u, 'D' + u));
for (const c of CASES) {
  await open(c.steps, c.s, c.shapes);
  for (const u of c.u || CASE_U) judge(`${c.name}, u ${u}`, await frame(u, c.name.slice(0, 8) + u));
}
const quiet = (x) => !/Failed to load resource|favicon/.test(x.m || '');
const errs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && quiet(x));
ok('no errors in the console', errs.length === 0, errs.slice(0, 5));
return { pass: fails.length === 0, fails, info };
