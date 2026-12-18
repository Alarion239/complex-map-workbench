// A linking stand-in is asked for when its wait is due, on a page that draws nothing else (#3808): the steps view's
// carried colour of a still map with no inverse plan waits SM_LINKING_MS (250 ms) from the frame that found nothing to
// draw (svCarryBareAt) for its programs to link (smCarryLinking), and asks its pane for a frame when the wait is due (the
// wait's clock, smLinkDue), so its SphereMeshes' jobs are asked then, not on the next frame something else happens to
// draw (the steps view's bare frames are quiet: no waitNotes frame comes for them). The page is kept quiet (the steps
// view's jobs and warm-ups held, its fix-ups off), the links held, in two scenes:
// - [z^5 + z, then Cayley] on the desk at scale 90 (steps_standin_bare's), from its first plane to its last;
// - pending first: [z^5 + z, Cayley, z^2 + 0.3], its carried colour's own programs alone held (regionKCN: the area rule's,
//   region and tfRegion, link), plane 2 gone to and plane 3 from the task after plane 2's frame, so the pane is pending
//   before plane 3's wait starts and plane 2's own wait never comes due: plane 3's SphereMeshes' jobs.
// Each is asked within its bar of the wait's start, from at least 6 runs: the largest + 75 ms, rounded down to 5 ms
// (the runs on llvmpipe, 4 cores, with the 1-min load average under the cores: quietLoad). Then, at rest once the links
// land, no frame is asked for REST_MS but by a program landing (GLR.onReady): no wait's timer is left.
// info: per scene the wait's start and the ask (ms from the scene's start), the load, and the frames asked (the asker ring).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const os = process.mainModule.require('os'), CORES = os.cpus().length, QUIET_MS = 60000, REST_MS = 3000;
// (the bars, ms from the wait's start to the ask: each from its runs, the largest + 75 ms rounded down to 5 ms; 6 runs on
// llvmpipe, 4 cores, the 1-min load 1.0-1.5)
const BAR = {
  carry: 445,   // 348-375 ms
  first: 390,   // 308-318 ms
};
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const QUIET = "__cmwSteps({ holdJobs: true, holdWarm: true, fix: false })";
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
// (the 1-min load average, after waiting up to QUIET_MS for it to fall below the cores)
async function quietLoad() {
  const t0 = Date.now();
  while (os.loadavg()[0] >= CORES && Date.now() - t0 < QUIET_MS) await sleep(1000);
  return +os.loadavg()[0].toFixed(2);
}
// (in the page: each animation frame after the wait's start (start: the go, which the scene stamps), the first that has
// asked (asked(): a page expression))
const SAMPLER = (asked) => `(() => { const W = window.__clk = { t0: performance.now(), start: null, ask: null };
  const tick = () => {
    try {
      if (W.start !== null && W.ask === null && (${asked})) W.ask = performance.now() - W.t0;
    } catch (e) { /* (before the app is up) */ }
    if (W.ask === null && performance.now() - W.t0 < 30000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick); return 1; })()`;
const JOBS = "__cmwSphere().jobs.some((j) => j.why === 'linking') || __cmwSphere().entries.some((e) => e.why === 'linking')";
// (plane k's own: a job or an entry of the steps view's meshes under the map from plane 0 to k, stamped in its content)
const JOBS_AT = (k) => `[...__cmwSphere().jobs, ...__cmwSphere().entries].some((j) => j.why === 'linking' && String(j.key).includes('|SV|flat|0|0|${k}|'))`;
const judge = async (key, name, load) => {
  const W = info[key] = Object.assign(await ev('window.__clk'), { load, asks: ((await ev('__cmwAskRing(false)')) || []).slice(0, 12).map((e) => e.tag) });
  const ms = W.ask !== null && W.start !== null ? +(W.ask - W.start).toFixed(1) : null;
  W.ms = ms;
  ok(`${name}: the stand-in is asked within ${BAR[key]} ms of the wait's start, the page kept quiet`, ms !== null && ms <= BAR[key], W);
};

// the carried colour: the suite's scene of steps_standin_bare, at rest on its first plane, then its last with the links held
await view(1200, 800, false, false);
await loadView('steps', 'clock' + Date.now(), { alpha: 1, shapes: [], steps: [P5, CAYLEY], srcView: { cx: 0, cy: 0, s: 90 }, homAll: true }, { lang: 'en' });
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
await settled({ max: 180000, until: `!__cmwSteps().moving && ${drawn}` });
let ld = await quietLoad();
await ev(`(${QUIET}, GLR.holdLinks(true), __cmwAskRing(true), 1)`);
await ev(SAMPLER(JOBS));
await ev('(window.__clk.start = 0, __cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1)');
await settled({ max: 40000, until: 'window.__clk.ask !== null || performance.now() - window.__clk.t0 > 30000', only: true });
await judge('carry', 'the carried colour of a still map with no inverse plan', ld);
// pending first: plane 2, then plane 3 from the task after plane 2's frame, the carried colour's own programs alone held
await loadView('steps', 'clockf' + Date.now(), { alpha: 1, shapes: [], steps: [P5, CAYLEY, { type: 'custom', params: { expr: 'z^2+0.3', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 90 }, homAll: true }, { lang: 'en' });
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true, go: 0, now: true }), 1`);
await settled({ max: 120000, until: `!__cmwSteps().moving && ${drawn}` });
await ev(`(${QUIET}, 1)`);
await settled({ max: 60000, until: `!__cmwSphere().running && !__cmwSphere().jobs.length && ${drawn}` }); await settled({});
ld = await quietLoad();
await ev("(GLR.holdLinks(true, ['regionKCN', 'regionKCNZ']), __cmwAskRing(true), 1)");
await ev(SAMPLER(JOBS_AT(3)));
await ev(`(__cmwSteps({ go: 2, now: true }), setTimeout(() => { __cmwSteps({ go: 3, now: true }); window.__clk.start = performance.now() - window.__clk.t0; }, 0), 1)`);
await settled({ max: 40000, until: 'window.__clk.ask !== null || performance.now() - window.__clk.t0 > 30000', only: true });
await judge('first', "pending first, plane 3's carried colour after plane 2's", ld);
// (at rest: the links land, then the pane settles; no frame drawn in the REST_MS after)
await ev(`(GLR.holdLinks(false), __cmwSteps({ holdJobs: false, holdWarm: false, fix: true }), 1)`);
await settled({ max: 120000, until: `${drawn} && !__cmwSphere().running && !__cmwSphere().jobs.length && !__cmwSvIdle({ watch: true }).busy` });
await settled({});
await ev('(__cmwAskRing(true), 1)');
await sleep(REST_MS);
info.rest = ((await ev('__cmwAskRing(false)')) || []).map((e) => e.tag + (e.ms != null ? ' ' + e.ms : ''));
ok(`at rest once the links land, in ${REST_MS} ms no frame is asked but by a program landing (GLR.onReady): no wait's timer left`,
  info.rest.filter((t) => !/^draw/.test(t) && !/^GLR\.onReady/.test(t)).length === 0, info.rest);

return { pass: fails.length === 0, fails, info };
