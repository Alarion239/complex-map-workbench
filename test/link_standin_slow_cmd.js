// The colour plot's stand-in on a slow machine (#3391, #3395): while the colour plot's program links (?glhold keeps every
// chain program's link pending, GLR.holdLinks), plane z of (z²−1)/(z²+1) with a disc, in the steps view, is drawn
// from the CPU stand-in (colourStandIn). The job costs its evaluations in wall-clock time and projects its whole
// work from them, so on a slow or loaded machine the first evaluations project it over its budget: the budget does
// not end the job before its first drawn level is done, so the pane is never left empty. With the CPU slowed by
// CDP's Emulation.setCPUThrottlingRate, for each rate:
// - the first level is drawn (first, the hook's: its cell, its nodes, ms since the job began and ms of evaluation, cpu), the
//   pane is in colour and the frame pending; the budget applies from the level after it on, so 'budget' may end the job there,
//   never before;
// - the first level is the finest cell whose nodes over the pane are at most STANDIN_FIRST_NODES (700), so its work is bounded on
//   any pane and a small pane starts finer: on the desk's 1200 x 800 viewport cell 32, on a phone's 360 x 640 cell 16, and on
//   2560 x 1440 no more than 700 nodes. A coarser level stays off the screen until STANDIN_SHOW_MS (300 ms) after the job began:
//   a first level drawn sooner than that is cell 32 or finer, and a slower one's first colour is the coarsest level's, drawn
//   as soon as it is done (the first colour comes no later than that level's time, plus the frame that draws it: info's
//   coarseMs, firstMs and cpu give wall time against the time spent evaluating);
// - with the job stopped after its first drawn level (__cmwStandInStopAfter(0)) at CPU x1, that level's frame against the
//   finished frame, once the links are released: at most DESK_* / PHONE_* of the pixels over 24 levels apart, and of the
//   pixels with a false edge (a step of over 30 levels to a neighbour where the finished frame has under 12).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const RATES = [1, 16, 32, 64];
const loaded = "typeof __cmwSteps === 'function' && !!window.GLR";
const first = "(() => { if (typeof __cmwStandIn !== 'function') return false; const s = __cmwStandIn(); return !!s && (!!s.first || s.end === 'budget' || s.end === 'error'); })()";
const SHOW_MS = 300, FRAME_MS = 100;
await view(1200, 800, false, false);
try {
  for (const rate of RATES) {
    const ns = `lss${rate}x${Date.now()}`;
    await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await seed(ns, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
    await send('Emulation.setCPUThrottlingRate', { rate });
    await go(`http://localhost:${PORT}/test.html?ns=${ns}&glhold`);
    await settled({ max: 120000, panes: false, until: loaded });
    const w = await settled({ only: true, max: 120000, panes: false, until: first });
    await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const rect = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; })()`);
    const p = await img(rect); let n = 0, t = 0;
    for (let i = 0; i < p.data.length; i += 4 * p.ch) { t++; if (Math.max(p.data[i], p.data[i + 1], p.data[i + 2]) - Math.min(p.data[i], p.data[i + 1], p.data[i + 2]) > 40) n++; }
    const si = await ev("typeof __cmwStandIn === 'function' ? __cmwStandIn() : null");
    const r = info['x' + rate] = { firstMs: w.ms, wait: w, standIn: si, hue: +(n / t).toFixed(3), pending: await ev('GLR.frameStatus().pending') };
    const f = si && si.first;
    r.cpuShare = f && f.ms ? +(f.cpu / f.ms).toFixed(3) : null;
    ok(`CPU slowed ×${rate}: the stand-in's first level is drawn (nodes > 0)`, !!f && f.nodes > 0 && si.nodes > 0 && w.ok, r);
    ok(`CPU slowed ×${rate}: the pane is in colour, the frame pending`, r.hue > 0.6 && r.pending === true, r);
    ok(`CPU slowed ×${rate}: a first level drawn within ${SHOW_MS} ms is cell 32 or finer (a coarser level stays off the screen until then)`, !!f && (f.ms >= SHOW_MS || f.cell <= 32), r);
    ok(`CPU slowed ×${rate}: the first colour is drawn within 10 % and ${FRAME_MS} ms of the coarsest level's time done (or of the ${SHOW_MS} ms hold)`, !!f && !!si.coarseMs && f.ms <= Math.max(SHOW_MS, 1.1 * si.coarseMs) + FRAME_MS, r);
  }

  const FIRST_NODES = 700, VIEWS = [['desk', 1200, 800, false, 32, { apart: 0.025, edges: 0.006 }], ['phone', 360, 640, true, 16, { apart: 0.02, edges: 0.0075 }], ['large', 2560, 1440, false, null, null]];
  const METR = `(() => { const cv = document.getElementById('canvasL'), W = cv.width, H = cv.height, A = window.__st, B = cv.getContext('2d').getImageData(0, 0, W, H).data;
    const g = (D, i, j) => Math.max(Math.abs(D[i] - D[j]), Math.abs(D[i + 1] - D[j + 1]), Math.abs(D[i + 2] - D[j + 2]));
    let apart = 0, fe = 0, n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = 4 * (y * W + x); n++;
      if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 24) apart++;
      if (Math.max(g(A, i, i + 4), g(A, i, i + 4 * W)) > 30 && Math.max(g(B, i, i + 4), g(B, i, i + 4 * W)) < 12) fe++;
    }
    return { n, apart: +(apart / n).toFixed(4), edges: +(fe / n).toFixed(5), W, H };
  })()`;
  for (const [tag, vw, vh, touch, cell, bound] of VIEWS) {
    await view(vw, vh, false, touch);
    const ns = `lsf${tag}x${Date.now()}`;
    await seed(ns, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
    // (the job stops after its first drawn level: the hook, when the page installs it, is called with 0 before any job exists)
    const inj = await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, '__cmwStandInStopAfter', { configurable: true, set(f) { Object.defineProperty(window, '__cmwStandInStopAfter', { value: f, writable: true, configurable: true }); f(0); } });` });
    await go(`http://localhost:${PORT}/test.html?ns=${ns}&glhold`);
    await settled({ max: 60000, panes: false, until: loaded });
    const w = await settled({ only: true, max: 60000, panes: false, until: "typeof __cmwStandIn === 'function' && !!__cmwStandIn() && !!__cmwStandIn().end" });
    await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const si = await ev('__cmwStandIn()');
    await ev(`(() => { const cv = document.getElementById('canvasL'); window.__st = new Uint8ClampedArray(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data); return 1; })()`);
    await ev('__cmwStandInStopAfter(null), GLR.holdLinks(false), 1');
    await settled({ max: 60000 });
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
    const m = await evJson(`JSON.stringify(${METR})`);
    const r = info['first_' + tag] = { standIn: si, m, wait: w };
    ok(`${tag}: the first level drawn has at most ${FIRST_NODES} nodes, as the one the job stopped after (end 'stopped')`, !!si && !!si.first && si.first.nodes <= FIRST_NODES && si.nodes <= FIRST_NODES && si.end === 'stopped', r);
    if (cell) {
      ok(`${tag}: the first level is cell ${cell}, the one the job stopped after, and drawn: a coarser level is off the screen within ${SHOW_MS} ms`, !!si && !!si.first && si.cell === cell && (si.first.ms >= SHOW_MS || si.first.cell <= cell), r);
      ok(`${tag}: the first level's frame is within ${bound.apart * 100} % of the pixels over 24 levels from the finished one, and ${bound.edges * 100} % false-edge pixels`, !!m && m.apart <= bound.apart && m.edges <= bound.edges, r);
    }
  }
} finally { await send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
return { pass: fails.length === 0, fails, info };
