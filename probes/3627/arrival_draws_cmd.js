// Scratch probe for #3627 (not for CI): the cold first glide's arrival task, traced with the V8 sampling profiler.
// lm_probe's scene (steps_opacity: z³, a disc r 1 about 0 and a disc r 0.3 about 1.4; scope from CMW_TRACE_SCOPE or the
// page's default), the colour plane clicked, plane w₁ clicked at once, before ready (the press waits behind the Play gate).
// Each rAF tick recorded as in lm_probe (anim, lastMove, arrive); markers __cmwMarkA (first anim tick) and __cmwMarkB (arrive)
// spin 3 ms so their samples tie the profile's clock to performance.now(). The profile (200 µs) runs from just before the
// press to 6 s after arrival; written whole to CMW_TRACE_OUT.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const OUT = process.env.CMW_TRACE_OUT || '/tmp/claude-0/arr/3627/trace.json';
const SCOPE = process.env.CMW_TRACE_SCOPE || '';
const info = {};
await view(1200, 800, false, false);
const ns = 'tr' + Date.now();
const st = { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 } };
if (SCOPE) st.svScope = SCOPE;
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR` });
await ev(`(() => {
  const R = window.__tr = { long: [], g: null };
  window.__cmwMarkA = function __cmwMarkA() { const t = performance.now(); while (performance.now() - t < 3); return t; };
  window.__cmwMarkB = function __cmwMarkB() { const t = performance.now(); while (performance.now() - t < 3); return t; };
  R.press = (i) => { R.g = { to: i, press: performance.now(), anim: null, arrive: null, lastMove: null, ticks: [], scopePress: __cmwSteps().scope, scopeAnim: null }; };
  const tick = () => {
    const s = __cmwSteps(), g = R.g, now = performance.now();
    if (g && g.anim == null && s.anim && s.stage !== g.to) { g.anim = now; g.scopeAnim = s.scope; g.markA = __cmwMarkA(); }
    if (g && g.anim != null && g.arrive == null && s.stage !== g.to) { g.lastMove = now; g.ticks.push(Math.round(now)); }
    if (g && g.anim != null && g.arrive == null && s.stage === g.to) { g.arrive = now; g.markB = __cmwMarkB(); R.timing = ${process.env.CMW_SYNC ? 'now' : 'null'}; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const gl = GLR.gl; R.draws = []; R.drawsN = 0; R.timing = null;
  const lbl = new Map();
  const label = (p) => {
    if (!p) return 'none';
    if (lbl.has(p)) return lbl.get(p);
    let u = [];
    try { const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) u.push(gl.getActiveUniform(p, i).name); } catch (e) { u = ['?']; }
    let fsLen = 0, h = 0;
    try { for (const s of gl.getAttachedShaders(p)) { const src = gl.getShaderSource(s); if (gl.getShaderParameter(s, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER) { fsLen = src.length; for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0; } } } catch (e) {}
    const l = 'fs' + fsLen + '#' + (h >>> 0).toString(16) + ' u[' + u.sort().join(',') + ']';
    lbl.set(p, l); return l;
  };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'clear', 'blitFramebuffer']) {
    const f = gl[k];
    gl[k] = function () {
      if (R.timing == null || performance.now() - R.timing > 6000) return f.apply(this, arguments);
      const px = new Uint8Array(16), pxf = new Float32Array(4), pxu = new Uint32Array(4), pxi = new Int32Array(4);
      const sync = () => { const t = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE), f = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT);
        const a = t === gl.FLOAT ? pxf : t === gl.UNSIGNED_INT ? pxu : t === gl.INT ? pxi : t === gl.UNSIGNED_BYTE ? px : null;
        if (a) gl.readPixels(0, 0, 1, 1, f, t, a); else R.noSync = (R.noSync || 0) + 1; gl.getError(); };
      sync(); const t0 = performance.now();
      const r = f.apply(this, arguments);
      sync(); const ms = performance.now() - t0;
      R.drawsN++;
      if (ms > 40) {
        const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), cm = gl.getParameter(gl.COLOR_WRITEMASK);
        R.draws.push({ k, at: Math.round(t0), ms: Math.round(ms), prog: label(gl.getParameter(gl.CURRENT_PROGRAM)), fbo: !!fb,
          blend: gl.isEnabled(gl.BLEND), bf: [gl.getParameter(gl.BLEND_SRC_RGB), gl.getParameter(gl.BLEND_DST_RGB), gl.getParameter(gl.BLEND_SRC_ALPHA), gl.getParameter(gl.BLEND_DST_ALPHA), gl.getParameter(gl.BLEND_EQUATION_RGB)],
          cm: Array.from(cm), sc: gl.isEnabled(gl.SCISSOR_TEST), st: gl.isEnabled(gl.STENCIL_TEST), dt: gl.isEnabled(gl.DEPTH_TEST),
          stack: (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 12).map((x) => x.trim().split('?')[0] + ':' + x.trim().split(':').slice(-2).join(':')).join(' < ') });
      }
      return r;
    };
  }
  R.di = []; const sigs = new Map(); R.ops = new Map();
  const P2 = CanvasRenderingContext2D.prototype;
  for (const k of ['fillText', 'strokeText', 'fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'putImageData', 'clip']) {
    const f = P2[k];
    P2[k] = function () {
      let m = R.ops.get(this); if (!m) R.ops.set(this, m = {});
      const fs = this.fillStyle, ss = this.strokeStyle;
      const kind = (x) => typeof x === 'string' ? 'c' : x instanceof CanvasGradient ? 'grad' : x instanceof CanvasPattern ? 'pat' : '?';
      const key = k + (/[Ff]ill/.test(k) ? ':' + kind(fs) : /[Ss]troke/.test(k) ? ':' + kind(ss) + (this.getLineDash().length ? ':dash' : '') + ':w' + (+this.lineWidth).toFixed(1) : '')
        + (this.globalCompositeOperation !== 'source-over' ? ':' + this.globalCompositeOperation : '') + (this.globalAlpha < 1 ? ':a<1' : '') + (this.shadowBlur ? ':shadow' : '') + (this.filter && this.filter !== 'none' ? ':filter' : '')
        + (/Text/.test(k) ? ':' + this.font : '');
      m[key] = (m[key] || 0) + 1;
      return f.apply(this, arguments);
    };
  }
  const D = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (src) {
    const gls = src && src.getContext && src === GLR.canvas;
    let fl = null, ops = null;
    if (gls) { const f0 = performance.now(); this.getImageData(0, 0, 1, 1); fl = Math.round(performance.now() - f0); ops = R.ops.get(this) || {}; R.ops.set(this, {}); }
    const t0 = performance.now(); const r = D.apply(this, arguments); const ms = performance.now() - t0;
    const ca = this.getContextAttributes ? this.getContextAttributes() : {};
    const sig = [gls ? 'GL' : (src && src.tagName) || typeof src, this.globalCompositeOperation, this.globalAlpha < 1 ? 'a<1' : 'a1', this.canvas.width + 'x' + this.canvas.height, src && src.width + 'x' + src.height, 'ca' + JSON.stringify(ca), arguments.length].join(' ');
    const n = (sigs.get(sig) || 0) + 1; sigs.set(sig, n);
    if (ms > 15 || fl > 15 || n <= 2) R.di.push({ at: Math.round(t0), ms: Math.round(ms), fl, ops: fl > 15 ? ops : null, sig, n, stack: (new Error().stack || '').split(String.fromCharCode(10)).slice(2, 9).map((x) => x.trim().split(' (')[0]).join(' < ') });
    return r;
  };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push({ start: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ type: 'longtask' });
  return 1;
})()`);
await settled({ max: 30000, until: `!!document.querySelector('#svStrip .sv-wholemap')` });
if (SCOPE) info.scopeSet = await ev(`(__cmwSteps({ scope: ${JSON.stringify(SCOPE)} }), __cmwSteps().scope)`);
await ev(`document.querySelector('.sv-cp').click(); 1`);
await settled({});
info.press = await ev(`(() => { const r = __cmwSteps().ready; __tr.press(1); document.querySelector('#svStrip .sv-plane[data-i="1"]').click(); return { ready: r.ready, gating: __cmwSteps().gating, scope: __cmwSteps().scope, surf: __cmwSteps().surf }; })()`);
await settled({ max: 120000, panes: false, until: `!!(__tr.g && __tr.g.arrive != null)` });
await ev(`window.__t6 = performance.now(), 1`);
await settled({ max: 20000, panes: false, until: `performance.now() - window.__t6 > 6000` });
info.draws = await ev(`__tr.draws.slice()`); info.di = await ev(`__tr.di.slice()`); info.glAttr = await ev(`GLR.gl.getContextAttributes()`); info.drawsN = await ev(`__tr.drawsN`); info.noSync = await ev(`__tr.noSync || 0`);
info.g = await ev(`(() => { const g = __tr.g; return Object.assign({}, g, { long: __tr.long.slice(), stage: __cmwSteps().stage, scope: __cmwSteps().scope }); })()`);
info.out = OUT;
const TF = process.env.CMW_TRACE_FILE;
if (TF) { for (let i = 0; i < 200 && !fs.existsSync(TF); i++) await sleep(500); await sleep(3000); info.traceFile = fs.existsSync(TF) ? fs.statSync(TF).size : null; }
return { pass: true, fails: [], info };
