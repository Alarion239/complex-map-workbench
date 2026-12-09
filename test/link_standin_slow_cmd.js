// The colour plot's stand-in on a slow machine (#3391): while the colour plot's program links (?glhold keeps every
// chain program's link pending, GLR.holdLinks), plane z of (z²−1)/(z²+1) with a disc, in the steps view, is drawn
// from the CPU stand-in (colourStandIn). The job costs its evaluations in wall-clock time and projects its whole
// work from them, so on a slow or loaded machine the first evaluations project it over its budget: the budget does
// not end the job before its first, coarsest level is done, so the pane is never left empty. With the CPU slowed by
// CDP's Emulation.setCPUThrottlingRate, for each rate:
// - the stand-in's first level completes (nodes > 0): the budget applies from the second level on, so 'budget' may
//   end it there, never before;
// - the pane is in colour, the frame pending.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const RATES = [1, 16, 32, 64];
const loaded = "typeof __cmwSteps === 'function' && !!window.GLR";
const first = "(() => { if (typeof __cmwStandIn !== 'function') return false; const s = __cmwStandIn(); return !!s && (s.nodes > 0 || s.end === 'budget' || s.end === 'error'); })()";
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
    const r = info['x' + rate] = { wait: w, standIn: si, hue: +(n / t).toFixed(3), pending: await ev('GLR.frameStatus().pending') };
    ok(`CPU slowed ×${rate}: the stand-in's first level completes (nodes > 0)`, !!si && si.nodes > 0 && w.ok, r);
    ok(`CPU slowed ×${rate}: the pane is in colour, the frame pending`, r.hue > 0.6 && r.pending === true, r);
  }
} finally { await send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
return { pass: fails.length === 0, fails, info };
