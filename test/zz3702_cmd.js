// Scratch (#3702, not committed): [Cayley, Gamma], disc 0.3+0.2i r 0.6, Inside regions, opened at s 90 (x1), ready, then
// zoomed to s 22.5 (x1/4) as tools/glide_perf.js's zoomRun does (__cmwSet('srcView', ...)); ready within 180 s, and svReady's parts
const info = {};
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1440, 900, false, false);
const ns = 'zz3702' + Date.now();
const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, homAll: true, srcView: { cx: 0, cy: 0, s: 90 },
  shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }],
  steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }] };
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true }), 1`);
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
const READ = 'JSON.stringify({ ready: __cmwSteps().ready, invWarm: __cmwSteps().invWarm, invGlides: __cmwSteps().invGlides, invJobs: __cmwSteps().invJobs.length, links: GLR.pendingLinks })';
let t0 = Date.now(); const r1 = await settled({ max: 180000, until: READY }); info.x1 = { ok: r1.ok, ms: Date.now() - t0, st: JSON.parse(await ev(READ)) };
await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: 22.5 }), 1)`);
await sleep(500);
t0 = Date.now(); const r2 = await settled({ max: 180000, until: READY }); info.q = { ok: r2.ok, ms: Date.now() - t0, st: JSON.parse(await ev(READ)) };
return { pass: true, fails: [], info };
