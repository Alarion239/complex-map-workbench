// The inverse pass's GPU time in a suite: WATCH, an expression for ev that wraps GLR.drawInverse so that each call is fenced
// by a 1-px read of its context before and after (the GPU's time included) and adds its ms to window.__fs (a suite sets
// __fs = 0 before the frame it reads). An expression for eval in a suite:
// `const { WATCH } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'inverse_watch.js'), 'utf8'))`.
(() => {
  const WATCH = `(() => {
  const P = WebGL2RenderingContext.prototype, d = P.drawArrays, px = new Uint8Array(4);
  P.drawArrays = function () { if (!window.__fsGL) window.__fsGL = this; return d.apply(this, arguments); };
  const sync = () => { const g = window.__fsGL; if (g) { const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); } };
  const f = GLR.drawInverse;
  window.__fs = 0;
  GLR.drawInverse = function () { sync(); const t0 = performance.now(), r = f.apply(this, arguments); sync(); __fs += performance.now() - t0; return r; };
  return 1;
})()`;
  return { WATCH };
})()
