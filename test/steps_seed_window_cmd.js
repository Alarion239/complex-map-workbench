// The seed check of a step's glide after a change of the window (#3702): the check (#3478) is keyed by the window, which
// svInvKey does not name, so a zoom or a pan makes a new check that no glide job is queued for; svReady's inverse part
// counts it, and a seed job steps it (svSeedJob). [Cayley, Γ] with a disc on z, Inside regions, desk 1440 × 900, at rest
// on z (Γ's glide, step 2's, is by a Newton op with neither seeds nor every root):
//  - zoom: from ×1 (s 90) to ×¼ (s 22.5), a seed job is queued at once, and ready comes within READY_MS of the zoom,
//    Γ's check done;
//  - back to ×1: that window's check is done, so no seed job is queued, and ready comes within READY_MS;
//  - pan: the centre moved by PAN at ×¼, ready within READY_MS, the check done;
//  - parked: the thread parked between z and w₁ (x PARK_X), zoomed there, ready while parked (svReady's inverse part
//    counts only at rest), then at rest on z ready within READY_MS, the check done.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, GAMMA = { type: 'gamma', params: {}, on: true };
const Z_DISC = { id: 'd0', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true };
// the bound on ready after a change of the window: 0.2 to 0.8 s on llvmpipe at 36eb50fc9 (no seed check) and with the
// seed job; at 6d7317f49 (the check, no seed job) never after a zoom or a pan (#3702: inverse 2 of 3 for 180 s)
const READY_MS = 10000;
const S1 = 90, S4 = 22.5, PAN = 1.5, PARK_X = 0.5;
const START_WAIT = 30000, DRAWN_WAIT = 120000, POLL_MS = 50;
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const seedJobs = '__cmwSteps().invJobs.filter((j) => j.seed).length';
const gammaCheck = () => ev('__cmwSteps().seedOf(2)');
// ms from now until __cmwSteps().ready is ready, at most READY_MS (null past it), with svReady's parts then
async function readyIn() {
  const t0 = Date.now();
  for (;;) {
    const r = await ev('(() => { const q = __cmwSteps().ready; return { ready: q.ready, done: q.done, total: q.total, inverse: q.parts.inverse || null }; })()');
    if (r.ready) return { ms: Date.now() - t0, r };
    if (Date.now() - t0 > READY_MS) return { ms: null, r };
    await sleep(POLL_MS);
  }
}
const setWin = (cx, cy, s) => ev(`__cmwSet('srcView', { cx: ${cx}, cy: ${cy}, s: ${s} }), 1`);

await view(1440, 900, false, false);
const ns = 'svsw' + Date.now();
const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [Z_DISC], steps: [CAYLEY, GAMMA], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: S1 }, homAll: false };
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: START_WAIT, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
await ev(`__cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true })`); await settled({});
await settled({ max: DRAWN_WAIT, until: `!__cmwSteps().moving && __cmwSteps().ready.ready && ${drawn}` });
info.x1 = await gammaCheck();
ok('×1: Γ\'s seed check is made and done before the zoom', !!info.x1 && info.x1.done, info.x1);

// ---- zoom ×1 -> ×¼ ----
await setWin(0, 0, S4);
const jobs4 = await ev(`(__cmwSteps().ready, ${seedJobs})`);
const z4 = await readyIn();
info.zoom = { jobs: jobs4, ms: z4.ms, r: z4.r, seed: await gammaCheck() };
ok('zoom to ×¼: a seed job is queued for the new window\'s check', jobs4 > 0, info.zoom);
ok(`zoom to ×¼: ready within ${READY_MS} ms`, z4.ms != null, info.zoom);
ok('zoom to ×¼: Γ\'s check for the new window is done', !!info.zoom.seed && info.zoom.seed.done && info.zoom.seed.n > 0, info.zoom);

// ---- back to ×1: its check is done, nothing queued ----
await setWin(0, 0, S1);
const jobs1 = await ev(`(__cmwSteps().ready, ${seedJobs})`);
const z1 = await readyIn();
info.back = { jobs: jobs1, ms: z1.ms, r: z1.r, seed: await gammaCheck() };
ok('back to ×1: no seed job is queued (that window\'s check is done)', jobs1 === 0 && !!info.back.seed && info.back.seed.done, info.back);
ok(`back to ×1: ready within ${READY_MS} ms`, z1.ms != null, info.back);

// ---- pan at ×¼ ----
await setWin(0, 0, S4);
await readyIn();
await setWin(PAN, 0, S4);
const p = await readyIn();
info.pan = { ms: p.ms, r: p.r, seed: await gammaCheck() };
ok(`pan at ×¼: ready within ${READY_MS} ms`, p.ms != null, info.pan);
ok('pan at ×¼: Γ\'s check for the panned window is done', !!info.pan.seed && info.pan.seed.done, info.pan);

// ---- parked between z and w₁, zoomed there ----
await ev(`__cmwSteps({ park: ${PARK_X} }), 1`);
await settled({ max: DRAWN_WAIT, until: `Math.abs(__cmwSteps().x - ${PARK_X}) < 1e-9 && ${drawn}` });
await setWin(-PAN, 0.5, S4);
const pk = await readyIn();
info.parked = { ms: pk.ms, r: pk.r };
ok(`parked, zoomed: ready within ${READY_MS} ms`, pk.ms != null, info.parked);
await ev('__cmwSteps({ go: 0, now: true }), 1');
await settled({ max: DRAWN_WAIT, until: `!__cmwSteps().moving && __cmwSteps().x === 0 && ${drawn}` });
const pr = await readyIn();
info.parkedRest = { ms: pr.ms, r: pr.r, seed: await gammaCheck() };
ok(`parked, zoomed, then at rest on z: ready within ${READY_MS} ms`, pr.ms != null, info.parkedRest);
ok('parked, zoomed, then at rest on z: Γ\'s check for that window is done', !!info.parkedRest.seed && info.parkedRest.seed.done, info.parkedRest);

return { pass: fails.length === 0, fails, info };
