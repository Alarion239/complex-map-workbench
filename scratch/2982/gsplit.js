#!/usr/bin/env node
'use strict';
// Γ's carryLayers split (#2982 follow-up): the gamma scene (Γ alone, Everywhere), opacity 0.85, half off, render-ahead held off.
// mode time: a glide 0 -> 1 -> 0 (after a warm pair); per layered frame, each layer's draw() timed alone (1-px readPixels
//   fences) and the rest of carryLayers (the composite and its set-up); the moving frames' and the parked frame's.
// mode count: the same frames drawn again per layer into a count target (additive 1/255 a fragment, no depth test):
//   raster, every fragment of every mesh (counted at the shader's start); passed, those PRE_KEY keeps (counted after its
//   discards, before the colour: they are shaded); kept, the layer's own pixels (its alpha > 0).
//   node gsplit.js ROOT --dist D --dpr 1 --mode time|stub|count|mesh [--setup EXPR] [--json OUT]
// (--setup: a page expression after the scene's own, e.g. __cmwSteps({ deferredColour: true }) on a build with #2936)
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(process.argv[2]);
const argv = process.argv.slice(3);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require(path.join(ROOT, 'tools', 'glide_perf.js'));
const INIT = `(() => {
  window.__cnt = 0;
  const G = WebGL2RenderingContext.prototype; window.__bf0 = G.blendFunc; const src0 = G.shaderSource, use0 = G.useProgram, en0 = G.enable, dis0 = G.disable, bf0 = G.blendFunc, dm0 = G.depthMask;
  G.shaderSource = function (sh, s) {
    if (/uPeelOn/.test(s) && /gl_FragDepth = kd;/.test(s) && /out vec4 o;\\nvoid main\\(\\) \\{\\n/.test(s)) {
      s = s.replace('out vec4 o;\\nvoid main() {\\n', 'out vec4 o;\\nuniform int uCnt;\\nvoid main() {\\n  if (uCnt == 1) { o = vec4(1.0 / 255.0); return; }\\n');
      s = s.replace(/gl_FragDepth = kd;\\n/g, 'gl_FragDepth = kd;\\n  if (uCnt == 2) { o = vec4(1.0 / 255.0); return; }\\n  if (uCnt == 3) { o = vec4(0.5, 0.5, 0.5, 1.0); return; }\\n');
      window.__cntProgs = (window.__cntProgs || 0) + 1;
    }
    return src0.call(this, sh, s);
  };
  G.useProgram = function (p) { const r = use0.call(this, p); if (p) { const l = this.getUniformLocation(p, 'uCnt'); if (l) this.uniform1i(l, window.__cnt); } return r; };
  G.enable = function (c) { if ((window.__cnt === 1 || window.__cnt === 2) && c === this.DEPTH_TEST) return; return en0.call(this, c); };
  G.disable = function (c) { if ((window.__cnt === 1 || window.__cnt === 2) && c === this.BLEND) return; return dis0.call(this, c); };
  G.blendFunc = function (a, b) { if ((window.__cnt === 1 || window.__cnt === 2)) return; return bf0.call(this, a, b); };
  G.depthMask = function (f) { if ((window.__cnt === 1 || window.__cnt === 2)) return; return dm0.call(this, f); };
})()`;
const WRAP = (count, stub = 0) => `(() => {
  const gl = (__perf.gls || []).find((g) => !g.isContextLost());
  const px = new Uint8Array(4), fence = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  window.__gs = { frames: [], on: true };
  let cfb = null, ctex = null, cw = 0, ch = 0;
  const target = (w, h) => {
    if (cfb && cw === w && ch === h) return;
    if (cfb) { gl.deleteFramebuffer(cfb); gl.deleteTexture(ctex); }
    ctex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ctex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    cfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, cfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ctex, 0);
    cw = w; ch = h;
  };
  const sum = (w, h, alphaOnly) => { const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); let s = 0; if (alphaOnly) { for (let i = 3; i < b.length; i += 4) if (b[i]) s++; } else for (let i = 0; i < b.length; i += 4) s += b[i]; return s; };
  const L = GLR.carryLayers;
  GLR.carryLayers = function (alpha, draw, ...rest) {
    if (!__gs.on) return L.call(this, alpha, draw, ...rest);
    const f = { moving: !!__cmwSteps().moving, x: +__cmwSteps().x.toFixed(4), layers: [], total: 0 };
    let j = 0;
    const d2 = () => {
      fence(); const t0 = performance.now();
      const r = draw();
      fence(); const e = { ms: +(performance.now() - t0).toFixed(2) };
      if (${count}) {
        const vp = gl.getParameter(gl.VIEWPORT), w = vp[2], h = vp[3], fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), rfb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); e.kept = sum(w, h, true);
        const sc = gl.isEnabled(gl.SCISSOR_TEST);
        target(w, h);
        for (const m of [1, 2]) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, cfb); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (sc) gl.enable(gl.SCISSOR_TEST);
          window.__cnt = m; gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); window.__bf0.call(gl, gl.ONE, gl.ONE);
          const per = [], wraps = [];
          if (m === 1 && ${count} === 2) for (const k of ['drawRegion', 'drawPreMapped']) { const f0 = GLR[k]; wraps.push([k, f0]); GLR[k] = function (res, st) { const before = sum(w, h, false); const r = f0.apply(this, arguments); per.push({ k, n: res && res.n, pre: !!(res && res.pre) || k === 'drawPreMapped', depth: st && st.depth, own: st && st.own ? st.own.side : 0, frag: sum(w, h, false) - before }); return r; }; }
          try { draw(); } finally { window.__cnt = 0; for (const [k, f0] of wraps) GLR[k] = f0; }
          if (per.length) e.meshes = per;
          gl.bindFramebuffer(gl.FRAMEBUFFER, cfb); e[m === 1 ? 'raster' : 'passed'] = sum(w, h, false);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rfb); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
        e.px = w * h;
      }
      f.layers.push(e); j++;
      return r;
    };
    fence(); const t0 = performance.now();
    if (${stub}) window.__cnt = 3;
    let r;
    try { r = L.call(this, alpha, d2, ...rest); } finally { if (${stub}) window.__cnt = 0; }
    fence(); f.total = +(performance.now() - t0).toFixed(2);
    f.rest = +(f.total - f.layers.reduce((a, e) => a + e.ms, 0)).toFixed(2);
    f.n = GLR.carryLayerState ? GLR.carryLayerState().n : null;
    __gs.frames.push(f);
    return r;
  };
  return 1;
})()`;
const q = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };
(async () => {
  const DPR = +opt('dpr', '1'), MODE = opt('mode', 'time'), PARK = +opt('park', '0.5'), OUT = opt('json', null);
  const { base, close } = await P.pageBase({ dist: opt('dist', null), url: null });
  const B = await launch({ inject: fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8'), dpr: DPR });
  await B.addInit(INIT);
  try {
    console.log('renderer:', await B.ev('(() => { const g = document.createElement("canvas").getContext("webgl2"); const e = g && g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; })()'));
    await P.openRun(B, base, 'gamma');
    await B.ev("(__perf.sync = false, __cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true }), 1)");
    await B.until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', 90000, 250).catch(() => {});
    await B.ev("(__cmwSet('alpha', 0.85), __cmwSteps({ ahead: { cost: 1 }, half: false }), 1)");
    const SETUP = opt('setup', '');
    if (SETUP) await B.ev(SETUP);
    await P.settle(B);
    const glide = async (to) => { await B.ev(`__cmwSteps({ go: ${to} }), 1`); await B.until('!__cmwSteps().moving', 300000, 50); await P.settle(B); };
    await glide(1); await glide(0);
    console.log('rewritten programs so far:', await B.ev('window.__cntProgs || 0'));
    await B.ev(WRAP(MODE === 'count' ? 1 : MODE === 'mesh' ? 2 : 0, MODE === 'stub' ? 1 : 0));
    await glide(1); await glide(0);
    const moving = (await B.ev('__gs.frames')).filter((f) => f.moving);
    await B.ev(`(__gs.frames = [], __cmwForceForward(['__svGlide']), __cmwSteps({ park: ${PARK} }), 1)`); await P.settle(B, 15000);
    await B.ev(`(__gs.frames = [], __cmwSteps({ x: ${PARK} }), 1)`); await P.settle(B, 15000);
    const parked = (await B.ev('__gs.frames')).filter((f) => !f.moving);
    console.log('rewritten programs:', await B.ev('window.__cntProgs || 0'));
    const out = { DPR, MODE, moving, parked };
    const rep = (name, fr) => {
      if (!fr.length) { console.log(`${name}: none`); return; }
      const nL = Math.max(...fr.map((f) => f.layers.length));
      const lay = []; for (let j = 0; j < nL; j++) { const es = fr.map((f) => f.layers[j]).filter(Boolean); lay.push({ n: es.length, ms: q(es.map((e) => e.ms), 0.5), raster: es[0] && es[0].raster != null ? q(es.map((e) => e.raster), 0.5) : null, passed: es[0] && es[0].passed != null ? q(es.map((e) => e.passed), 0.5) : null, kept: es[0] && es[0].kept != null ? q(es.map((e) => e.kept), 0.5) : null, px: es[0] && es[0].px }); }
      console.log(`${name}: ${fr.length} frames, layers ${[...new Set(fr.map((f) => f.layers.length))].join('/')}, carryLayers ${q(fr.map((f) => f.total), 0.5)} ms (median), composite and the rest ${q(fr.map((f) => f.rest), 0.5)} ms`);
      lay.forEach((l, j) => console.log(`  draw ${j + 1}: ${l.ms} ms` + (l.raster != null ? `; fragments raster ${l.raster} (${(l.raster / l.px).toFixed(2)}/px), passed PRE_KEY ${l.passed} (${(100 * l.passed / l.raster).toFixed(1)}%), kept px ${l.kept} (${(100 * l.kept / l.px).toFixed(1)}% of ${l.px})` : '')));
      out[name + 'Sum'] = lay;
    };
    rep('moving', moving); rep('parked', parked);
    if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { await B.close(); close(); }
})().catch((e) => { console.error(e); process.exit(1); });
