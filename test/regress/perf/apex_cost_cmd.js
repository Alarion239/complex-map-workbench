// The apex grids' cost on a glide (#3219): the steps view's frame interval with the preimage grids on (the apex grids
// drawn) and off, in the same scenes and holds, Everywhere, colour from z, the strokes, paths and lines off. Each scene
// of SCENES opens its chain at the source window's scale s, parks the thread at u, and for each opacity of ALPHAS runs
// ROUNDS rounds of the two settings in a new order each round; each run steps the thread through FRAMES frames from u,
// DU apart (ASIN's branch points move with t, so its grids move each frame), one per animation frame, and records the
// intervals between them. Prints, per scene, scale, opacity and setting, the intervals' p50, p95 and max (ms, n =
// ROUNDS (FRAMES - 1)), the apex grids drawn (pre.lp.apex) and their cells, and the renderer string.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, env, rows}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const ROOT = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'joukowski', params: {}, on: true }, { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
const ASIN = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'arcsin', params: {}, on: true }];
const SCENES = [{ name: 'root', steps: ROOT, u: 2.7, ss: [44, 176] }, { name: 'arcsin', steps: ASIN, u: 1.7, ss: [44, 176] }];
const ALPHAS = [1, 0.85], ROUNDS = 10, FRAMES = 11, DU = 0.002;
await view(1440, 900, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const park = async (u) => {
  await ev(`__cmwSteps({ park: ${u} }); 1`);
  await settled({ max: 90000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${u}) < 1e-9 && ${UNHELD} && !!__cmwSteps().glide && __cmwSteps().ready.ready && __cmwSvFixed()` });
  await settled({ max: 20000 });
};
// (the intervals between FRAMES frames stepped from u, one per animation frame)
const run = (u) => ev(`new Promise((res) => { const T = []; let k = 0; const step = (t) => { T.push(t); if (k >= ${FRAMES - 1}) { res(T.slice(1).map((x, i) => x - T[i])); return; } __cmwSteps({ x: ${u} + ${DU} * ++k }); requestAnimationFrame(step); }; requestAnimationFrame(step); })`);
const q = (d, f) => d[Math.min(d.length - 1, Math.floor(f * d.length))];
const rows = [];
for (const S of SCENES) for (const s of S.ss) {
  await openSteps(PORT, S.steps, { shapes: [], srcView: { cx: 0, cy: 0, s } });
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); __cmwForceForward(['__svGlide']); 1");
  for (const a of ALPHAS) {
    await ev(`__cmwSet('alpha', ${a}); 1`);
    const got = { on: [], off: [] }, grids = {};
    for (let k = 0; k < ROUNDS; k++) {
      for (const pre of (k % 2 ? [false, true] : [true, false])) {
        await ev(`__cmwSteps({ preGrids: ${pre} }); 1`);
        await park(S.u);
        const lp = await ev('__cmwSteps().pre.lp');
        grids[pre ? 'on' : 'off'] = { apex: lp ? lp.apex : 0, cells: lp && lp.apexes ? lp.apexes.reduce((n, A) => n + A.NR * A.NT, 0) : 0 };
        got[pre ? 'on' : 'off'].push(...(await run(S.u)));
      }
    }
    for (const k of ['on', 'off']) {
      const d = got[k].slice().sort((x, y) => x - y);
      rows.push({ scene: S.name, s, alpha: a, grids: k, n: d.length, p50: +q(d, 0.5).toFixed(1), p95: +q(d, 0.95).toFixed(1), max: +d[d.length - 1].toFixed(1), apex: grids[k].apex, cells: grids[k].cells });
    }
  }
}
await ev("__cmwForceForward([]); __cmwSteps({ preGrids: true }); __cmwSet('alpha', 1); 1");
const env = await ev("(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'); return { gl: g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : null, dpr: devicePixelRatio }; })()");
return { pass: true, env, rows };
