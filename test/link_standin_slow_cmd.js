// The colour plot's stand-in on a slow machine (#3391): while the colour plot's program links (?glhold keeps every
// chain program's link pending, GLR.holdLinks), plane z of (z²−1)/(z²+1) with a disc, in the steps view, is drawn
// from the CPU stand-in (colourStandIn). The job costs its evaluations in wall-clock time and projects its whole
// work from them, so on a slow or loaded machine the first evaluations project it over its budget: the budget does
// not end the job before its first level is done, so the pane is never left empty. With the CPU slowed by
// CDP's Emulation.setCPUThrottlingRate, for each rate:
// - the stand-in's first level completes (nodes > 0): the budget applies from the second level on, so 'budget' may
//   end it there, never before;
// - the pane is in colour, the frame pending; the time to the first colour at each rate (×5 included, a rate between the
//   unthrottled and the slow ones) is in info (firstMs, from the page's load).
// The first level is the finest cell whose nodes over the pane are at most STANDIN_FIRST_NODES (700), so its work is bounded
// on any pane and a small pane starts finer: on the desk's 1200 x 800 viewport cell 32, on a phone's 360 x 640 cell 16, and
// on 2560 x 1440 no more than 700 nodes. With the CPU slowed ×16 no level drawn is coarser than that one (a frame
// that comes late draws a finer one first). With the job stopped after its first level (__cmwStandInStopAfter(0)) at CPU x1, that level's frame
// against the finished frame, once the links are released: at most 2.5 % (desk) and 2 % (phone) of the pixels over 24
// levels apart, and 0.6 % and 0.75 % of the pixels with a false edge (a step of over 30 levels to a neighbour where the
// finished frame has under 12).
// On a pane of 2800 x 900 CSS px at dpr 1 (a 3392 x 1080 viewport), past the 2,688 px over which cell 64 has more than 700 nodes, the
// first level is cell 128 (207 nodes): the job stopped after it has drawn the colour plot from cell 128 (GLR.drawColorPlot's stand-in),
// and its frame against the finished one is within WIDE.apart of the pixels over 24 levels apart and WIDE.edges with a false edge,
// judged on llvmpipe or a renderer name that cannot be read (elsewhere returned in noCheck with the name).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const RATES = [1, 5, 16, 32, 64];
const loaded = "typeof __cmwSteps === 'function' && !!window.GLR";
// (the wait for the first level: a level (STANDIN_LEVEL), or the job ended with none, which its row then fails at once)
const { STANDIN_LEVEL, STANDIN_ENDED } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'standin_kit.js'), 'utf8'));
const first = `${STANDIN_LEVEL} || ${STANDIN_ENDED()}`;
await view(1200, 800, false, false);
try {
  for (const rate of RATES) {
    const ns = `lss${rate}x${Date.now()}`;
    await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await seed(ns, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
    await send('Emulation.setCPUThrottlingRate', { rate });
    await go(`http://localhost:${PORT}/test.html?ns=${ns}&glhold`);
    await settled({ max: 120000, panes: false, until: loaded });
    const t0 = Date.now();
    const w = await settled({ only: true, max: 120000, panes: false, until: first });
    const firstMs = Date.now() - t0;
    await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const rect = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; })()`);
    const p = await img(rect); let n = 0, t = 0;
    for (let i = 0; i < p.data.length; i += 4 * p.ch) { t++; if (Math.max(p.data[i], p.data[i + 1], p.data[i + 2]) - Math.min(p.data[i], p.data[i + 1], p.data[i + 2]) > 40) n++; }
    const si = await ev("typeof __cmwStandIn === 'function' ? __cmwStandIn() : null");
    const r = info['x' + rate] = { firstMs, wait: w, standIn: si, hue: +(n / t).toFixed(3), pending: await ev('GLR.frameStatus().pending') };
    ok(`CPU slowed ×${rate}: the stand-in's first level completes (nodes > 0)`, !!si && si.nodes > 0 && w.ok, r);
    ok(`CPU slowed ×${rate}: the pane is in colour, the frame pending`, r.hue > 0.6 && r.pending === true, r);
  }

  // (the cells GLR.drawColorPlot is given as the stand-in, in order, in window.__drawn: wrapped as soon as GLR exists)
  const DRAWN = `(() => {
    const t = setInterval(() => {
      const G = window.GLR;
      if (!G || !G.drawColorPlot || G.__drawn) return;
      G.__drawn = true;
      const f = G.drawColorPlot;
      window.__drawn = [];
      G.drawColorPlot = function (st) { if (st && st.standIn) window.__drawn.push(st.standIn.cell); return f.apply(this, arguments); };
      clearInterval(t);
    }, 0);
  })();`;
  // (the share rule's bars over six head runs on llvmpipe, the wide pane's first level against the finished frame: twice the head's)
  const WIDE = { apart: 0.0808, edges: 0.0069 };
  const FIRST_NODES = 700, VIEWS = [['desk', 1200, 800, false, 32, { apart: 0.025, edges: 0.006 }], ['phone', 360, 640, true, 16, { apart: 0.02, edges: 0.0075 }], ['large', 2560, 1440, false, null, null], ['wide', 3392, 1080, false, 128, WIDE]];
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
    // (the job stops after its first level: the hook, when the page installs it, is called with 0 before any job exists)
    const inj = await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, '__cmwStandInStopAfter', { configurable: true, set(f) { Object.defineProperty(window, '__cmwStandInStopAfter', { value: f, writable: true, configurable: true }); f(0); } });` });
    // (the wide pane: the stand-in's cells drawn, from the page's start)
    const injD = tag === 'wide' ? await send('Page.addScriptToEvaluateOnNewDocument', { source: DRAWN }) : null;
    let w, si, drawn = null, pane = null;
    try {
      await go(`http://localhost:${PORT}/test.html?ns=${ns}&glhold`);
      await settled({ max: 60000, panes: false, until: loaded });
      const stopped = STANDIN_ENDED();
      w = await settled({ only: true, max: 60000, panes: false, until: stopped });
      await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
      si = await ev('__cmwStandIn()');
      if (injD) { drawn = await ev('(window.__drawn || []).slice()'); pane = await ev("(() => { const c = document.getElementById('canvasL'); return { w: c.clientWidth, h: c.clientHeight, dpr: c.width / c.clientWidth }; })()"); }
      await ev(`(() => { const cv = document.getElementById('canvasL'); window.__st = new Uint8ClampedArray(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data); return 1; })()`);
      await ev('__cmwStandInStopAfter(null), GLR.holdLinks(false), 1');
      await settled({ max: 60000 });
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
      if (injD) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: injD.identifier });
    }
    const m = await evJson(`JSON.stringify(${METR})`);
    const r = info['first_' + tag] = { standIn: si, m, wait: w, drawn, pane };
    ok(`${tag}: the first level has at most ${FIRST_NODES} nodes (a stand-in job stopped after it: end 'stopped')`, !!si && !!si.first && si.first.nodes <= FIRST_NODES && si.end === 'stopped', r);
    if (tag === 'wide') {
      ok('wide: the pane is 2800 x 900 CSS px at dpr 1, past the 2,688 px over which cell 64 has more than 700 nodes', !!pane && pane.w === 2800 && pane.h === 900 && pane.dpr === 1, r);
      ok('wide: the first level is cell 128', !!si && !!si.first && si.first.cell === 128, r);
      ok('wide: the colour plot was drawn from cell 128 (GLR.drawColorPlot\'s stand-in)', !!drawn && drawn.includes(128), r);
      const renderer = String(await ev(`(() => { try { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; } catch (err) { return ''; } })()`));
      r.renderer = renderer;
      if (!renderer || /llvmpipe/.test(renderer)) ok(`wide: the first level's frame is within ${bound.apart * 100} % of the pixels over 24 levels from the finished one, and ${bound.edges * 100} % false-edge pixels`, !!m && m.apart <= bound.apart && m.edges <= bound.edges, r);
      else noCheck.push(`wide: the first level's frame against the finished one, ${JSON.stringify(m)}, not judged (${renderer})`);
    } else if (cell) {
      ok(`${tag}: the first level is cell ${cell}`, !!si && !!si.first && si.first.cell === cell, r);
      ok(`${tag}: the first level's frame is within ${bound.apart * 100} % of the pixels over 24 levels from the finished one, and ${bound.edges * 100} % false-edge pixels`, !!m && m.apart <= bound.apart && m.edges <= bound.edges, r);
    }
  }

  // The first level drawn on a slowed CPU: the cells GLR.drawColorPlot is given as the stand-in (wrapped as soon as GLR
  // exists), in order, with the CPU slowed ×16 until the first is drawn. None is coarser than the level the job starts at
  // (the desk's and the phone's cell above): no coarse level is drawn in its place while the first is computed.
  for (const [tag, vw, vh, touch, cell] of VIEWS.slice(0, 2)) {
    await view(vw, vh, false, touch);
    const ns = `lsd${tag}x${Date.now()}`;
    await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await seed(ns, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
    const inj = await send('Page.addScriptToEvaluateOnNewDocument', { source: DRAWN });
    await send('Emulation.setCPUThrottlingRate', { rate: 16 });
    let drawn;
    try {
      await go(`http://localhost:${PORT}/test.html?ns=${ns}&glhold`);
      await settled({ max: 120000, panes: false, until: loaded });
      await settled({ only: true, max: 120000, panes: false, until: '!!window.__drawn && window.__drawn.length > 0' });
      await send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
      drawn = await ev('window.__drawn');
    } finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier }); }
    const r = info['drawn16_' + tag] = { drawn, standIn: await ev('__cmwStandIn()') };
    ok(`${tag}, CPU slowed ×16: no stand-in level drawn is coarser than the first level, cell ${cell} (a frame late under load draws a finer one first)`, !!drawn && drawn.length > 0 && Math.max(...drawn) <= cell, r);
  }
} finally { await send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
return { pass: fails.length === 0, fails, noCheck, info };
