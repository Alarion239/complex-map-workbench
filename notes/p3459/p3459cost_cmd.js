// The moving frames' time of a played glide on the carried Landscape, its box's sides by cover (alpha to coverage, with
// the covered samples' alpha set to 1 through the stencil by one full-frame pass, #3459/#3465) and without
// (_lw.noClipCov): the default page's glide z -> w₁ and back on the fixed clock
// (1000/60 ms a frame), ×1, ×1/4 and ×4, at 1440 x 900; each glide's frames from the first moving one to the plane;
// by cover and without in turns of two glides (there and back), REPS turns each after a warm turn. Prints each scale's
// frame ms (median, p95, mean, n) both ways, and the renderer. A command file for the CDP daemon (ci/browser.js --only).
const out = { drawnBy: null, rows: {} };
const REPS = 3, WAIT = 180000;
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
await view(1440, 900, false, false);
out.drawnBy = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`);
const REC = `(() => { window.__ct = []; let last = null; const tick = (t) => { const q = __cmwSteps(); if (q.moving && last != null) window.__ct.push(t - last); last = t; if (q.moving || window.__ct.length === 0) requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`;
for (const [tag, s] of [['x1', 52], ['xq', 13], ['x4', 208]]) {
  await loadView('steps', 'pc' + Date.now(), { v5: true, v6: true, alpha: 0.85, shapes: SHAPES, steps: STEPS, srcView: { cx: 0, cy: 0, s } }, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  const by = { cover: [], plain: [] };
  for (let k = 0; k < 4 * REPS + 4; k++) {
    const mode = ['cover', 'plain'][Math.floor(k / 2) % 2];
    await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noClipCov: ${mode === 'plain'} }), 1`);
    const to = k % 2 === 0 ? 1 : 0;
    await ev(REC);
    await ev(`__cmwSteps({ clock: 1000 / 60 }), __cmwSteps({ go: ${to} }), 1`);
    await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
    await ev('__cmwSteps({ clock: 0 }), 1');
    if (k >= 4) by[mode].push(...(await ev('window.__ct')));
  }
  const st = (a) => { const b = a.slice().sort((x, y) => x - y); const q = (f) => +b[Math.min(b.length - 1, Math.floor(f * b.length))].toFixed(1); return { n: b.length, median: q(0.5), p95: q(0.95), mean: +(b.reduce((x, y) => x + y, 0) / b.length).toFixed(1) }; };
  out.rows[tag] = { cover: st(by.cover), plain: st(by.plain) };
}
return { pass: true, fails: [], info: out };
