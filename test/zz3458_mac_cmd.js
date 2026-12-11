// probe (#3458, not for merge; a Mac row): carried Landscape frame ms with the sea-width branch off (the base's cost),
// (modes: off, 3a, p (3a with the triangle's d place / d z from the VS, one chain evaluation), full)
// the sea band's gate (3a) and the full gate, interleaved frame by frame in one page (GLR._lw.zzMode), at the glide's
// end and mid-glide. Prints the medians, their ratios to off, and the renderer.
const { UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const info = {}, WAIT = 240000, ROUNDS = +(process.env.ZZ_ROUNDS || 10);
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const still = `!__cmwSteps().moving && ${UNHELD} && ${DRAWN} && !__cmwLandRf().pending`;
const ST = (type, params) => ({ type, params: params || {}, on: true });
const SC = { gamma: [ST('gamma')], zeta: [ST('zeta')], expmob: [ST('exp'), ST('mobius', { a: '1', b: '-1', c: '1', d: '1' })] };
const VARS = JSON.parse(process.env.ZZ_VARS || '[["zeta",60],["zeta",15],["gamma",15],["expmob",13]]');
const MODES = ['off', '3a', 'p', 'full'];
await view(1440, 900, false, false);
info.drawnBy = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`);
info.dpr = await ev('window.devicePixelRatio');
for (const [sc, s] of VARS) {
  await loadView('steps', 'p3458mac' + Date.now(), { shapes: [], steps: SC[sc], srcView: { cx: 0, cy: 0, s } }, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: still });
  for (const x of [0.5, 0.99997]) {
    await ev(`GLR._lw = { noCarryRf: true }, __cmwSteps({ x: ${x} }), 1`);
    await settled({ max: WAIT, until: `Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && ${DRAWN}` });
    const r = await ev(`(async () => { const raf = () => new Promise((r) => requestAnimationFrame(() => r())); const M = ${JSON.stringify(MODES)}, T = {};
      for (const m of M) T[m] = [];
      // (warm: each mode's program state drawn once)
      for (const m of M) { GLR._lw = { noCarryRf: true, zzMode: m }; __cmwHideStrokes(true); await raf(); await raf(); }
      for (let k = 0; k < ${ROUNDS * MODES.length}; k++) { const m = M[k % M.length]; GLR._lw = { noCarryRf: true, zzMode: m }; await raf(); const t0 = performance.now(); __cmwHideStrokes(Math.floor(k / M.length) % 2 === 0); await raf(); await raf(); T[m].push(+(performance.now() - t0).toFixed(1)); }
      const med = (a) => a.slice().sort((u, v) => u - v)[a.length >> 1]; const o = {}; for (const m of M) o[m] = med(T[m]);
      o.ratio3a = +(o['3a'] / o.off).toFixed(3); o.ratioP = +(o.p / o.off).toFixed(3); o.ratioFull = +(o.full / o.off).toFixed(3); o.T = T; return o; })()`, 900000);
    info[`${sc} s${s} x${x}`] = r;
  }
  await ev('GLR._lw = {}, 1');
}
return { pass: true, fails: [], info };
