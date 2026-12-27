// The steps view's warm-up queues its jobs again once the thread rests on a plane whose key they were not made under,
// whatever svReady's inverse part counts there (#3525). z² then z + 0.5 with a disc, Everywhere on the Landscape, where
// that part counts no glides on plane 0 (its jobs are the mask's and the planes' a press lands on, svPrestartInv):
// - control: the thread parked between planes 0 and 1 (u 0.5), the colour's plane set to 1 and back to 0, whose
//   prestart queues the warm-up under the parked place's key (plane 1's, svInvKey's Math.round), and those jobs run to
//   their end (__cmwSteps().invWarm) within 120 s;
// - then the thread set on plane 0: its frames at rest queue the warm-up under plane 0's key (svInvRequeue, from
//   glideRevRest), and those jobs run to their end within 60 s. info keeps the jobs seen queued there;
// - then, at rest there, the warm-up queued twice on one key in one task (svPrestartInv, as a frame's requeue and a
//   prestart can): control, its steps run; every one of its steps is the second queue's (svInvGen: the first one's chain
//   ends at its next step), so two queues of one key never both go on.
// The scope not shown's jobs wait for the page's first glide to land (#4115): no glide lands here, so they are held, and a
// queue that holds nothing else ends at its idle step with them set aside (info's held).
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const ns = 'warmrest' + Date.now();
await loadView('steps', ns, { shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }],
  steps: [{ on: true, type: 'pown', params: { n: 2 } }, { on: true, type: 'add', params: { c: '0.5' } }] });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
const ready = await settled({ max: 120000, panes: false, until: '!!__cmwSteps().ready && __cmwSteps().ready.ready && __cmwSteps().invWarm' });
info.start = { ok: ready.ok, inverse: await ev('__cmwSteps().ready.parts.inverse || null') };
ok('the chain reads prepared on plane 0, its warm-up done (control)', ready.ok, info.start);
const state = () => ev('(() => { const s = __cmwSteps(), r = s.ready; return { x: s.x, moving: s.moving, invWarm: s.invWarm, jobs: s.invJobs.length, inverse: r.parts.inverse || null }; })()');
// (the jobs queued, as svPrestartInv builds them, each time the queue goes from empty to some; held: the scope jobs that
// wait for the first landing (__cmwSteps().scopeHeld), which leave the queue at its idle step once they are all it holds)
const kindOf = 'const kind = (q) => [q.b, q.u, q.land ? "land" : q.mask ? "mask" : q.scope ? "scope" : ""];';
await ev(`(() => { ${kindOf} window.__wrq = []; let was = 0; const look = () => { const s = __cmwSteps(), j = s.invJobs; if (j.length && !was) window.__wrq.push({ x: s.x, jobs: j.map(kind), held: (s.scopeHeld || []).map(kind) }); was = j.length; requestAnimationFrame(look); }; requestAnimationFrame(look); return 1; })()`);
await ev('__cmwSteps({ x: 0.5 }); 1');
// (parked with nothing queued, so the record starts empty and its next entry is the colour's plane's prestart)
const atHalf = await settled({ max: 60000, panes: false, until: '__cmwSteps().x === 0.5 && !__cmwSteps().invJobs.length' });
ok('parked at u 0.5 with no warm-up job queued (control)', atHalf.ok, await state());
await ev('(window.__wrq.length = 0, __cmwSteps({ T: 1 }), 1)');
const t1 = await settled({ max: 30000, panes: false, until: 'window.__wrq.length > 0' });
info.t1 = { ok: t1.ok, queued: await ev('window.__wrq') };
ok('the colour\'s plane set to 1: the warm-up is queued (control)', t1.ok, info.t1);
await ev('__cmwSteps({ T: 0 }); 1');
const parked = await settled({ max: 120000, panes: false, until: '__cmwSteps().invWarm' });
info.parked = Object.assign({ ok: parked.ok }, await state());
ok('parked at u 0.5: the warm-up queued there runs to its end (control)', parked.ok && info.parked.x === 0.5, info.parked);
await ev('(window.__wrq.length = 0, __cmwSteps({ x: 0 }), 1)');
const t0 = Date.now();
const back = await settled({ max: 60000, panes: false, until: '__cmwSteps().invWarm' });
info.plane0 = Object.assign({ ok: back.ok, ms: Date.now() - t0, queued: await ev('window.__wrq') }, await state());
ok('set on plane 0: the warm-up is queued under plane 0\'s key and runs to its end within 60 s', back.ok && info.plane0.x === 0, info.plane0);
ok('set on plane 0: the queue goes from empty to some jobs there, at x 0', info.plane0.queued.some((q) => q.x === 0), info.plane0.queued);
const g0 = await ev('(__cmwSteps().invGens || { gen: 0 }).gen');
await ev('__cmwSteps({ prestartInv: 2 }); 1');
const twice = await settled({ max: 60000, panes: false, until: '__cmwSteps().invWarm' });
const gens = (await ev('(__cmwSteps().invGens || { steps: [] }).steps')).filter((x) => x > g0);
info.twice = { ok: twice.ok, g0, gens };
ok('queued twice on one key: its steps run (control)', twice.ok && gens.length > 0, info.twice);
ok('queued twice on one key: every step is the second queue\'s', gens.length > 0 && gens.every((x) => x === g0 + 2), info.twice);
return { pass: fails.length === 0, fails, info };
