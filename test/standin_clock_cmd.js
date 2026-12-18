// A linking stand-in is asked for when its wait is due, on a page that draws nothing else (#3808): each wait for a
// chain's programs to link (SM_LINKING_MS, 250 ms) asks its pane for a frame when it is due (the waits' clock,
// smLinkDue), so the stand-in's job is asked then, not on the next frame something else happens to draw. The page is kept
// quiet (the steps view's jobs and warm-ups held, its fix-ups off), one case a wait, the links held:
// - the steps view's carried colour of a still map with no inverse plan ([z^5 + z, then Cayley], desk at scale 90, its
//   last plane; smCarryLinking, from the frame that found nothing to draw, svCarryBareAt): its SphereMeshes' jobs;
// - the area programs of a shape ("The derivative in the chain", its last plane, the links and its inverse programs held,
//   GLR.holdInverse, so the shape draws on the pending path; smNeed's area rule, from the programs' birth, GLR.bareMs):
//   the steps view's SphereMesh job;
// - the colour plot ((z^2 - 1)/(z^2 + 1), plane z, a cold load with the links held; colourStandIn, from its program's
//   birth): its stand-in.
// Each is asked within its bar of the wait's start, from at least 6 runs: the largest + 75 ms, rounded down to 5 ms
// (the runs on llvmpipe, 4 cores, with the 1-min load average under the cores: quietLoad). Then, at rest once the links
// land, no frame is asked for REST_MS but by a program landing (GLR.onReady): no wait's timer is left.
// info: per case the wait's start and the ask (ms from the case's start), the load, and the frames asked (the asker ring).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const os = process.mainModule.require('os'), CORES = os.cpus().length, QUIET_MS = 60000, REST_MS = 3000;
// (the bars, ms from the wait's start to the ask: each from its runs, the largest + 75 ms rounded down to 5 ms; 6 runs on
// llvmpipe, 4 cores, the 1-min load 0.8-2.0)
const BAR = {
  carry: 465,   // 355-393 ms
  area: 605,    // 390-532 ms
  plot: 250,    // 148-180 ms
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
// (in the page, from its first script: each animation frame, the first that is pending (start: GLR's frame status, or for
// the carried colour the go, which the case stamps) and the first that has asked (asked(): a page expression); the quiet
// holds set, and boot run, as soon as the steps view is up)
const SAMPLER = (asked, quiet, boot = '') => `(() => { const W = window.__clk = { t0: performance.now(), start: null, ask: null, quiet: false };
  const tick = () => {
    try {
      if (${quiet} && !W.quiet && typeof __cmwSteps === 'function') { ${QUIET}; ${boot}; W.quiet = true; }
      if (W.start === null && typeof GLR === 'object' && GLR.ok && GLR.frameStatus().pending) W.start = performance.now() - W.t0;
      if (W.start !== null && W.ask === null && (${asked})) W.ask = performance.now() - W.t0;
    } catch (e) { /* (before the app is up) */ }
    if (W.ask === null && performance.now() - W.t0 < 30000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick); return 1; })()`;
const JOBS = "__cmwSphere().jobs.some((j) => j.why === 'linking') || __cmwSphere().entries.some((e) => e.why === 'linking')";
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
await ev(SAMPLER(JOBS, false));
await ev('(window.__clk.start = 0, __cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1)');
await settled({ max: 40000, until: 'window.__clk.ask !== null || performance.now() - window.__clk.t0 > 30000', only: true });
await judge('carry', 'the carried colour of a still map with no inverse plan', ld);
// (at rest: the links land, then the pane settles; no frame drawn in the REST_MS after)
await ev(`(GLR.holdLinks(false), __cmwSteps({ holdJobs: false, holdWarm: false, fix: true }), 1)`);
await settled({ max: 120000, until: `${drawn} && !__cmwSphere().running && !__cmwSphere().jobs.length && !__cmwSvIdle({ watch: true }).busy` });
await settled({});
await ev('(__cmwAskRing(true), 1)');
await sleep(REST_MS);
info.rest = ((await ev('__cmwAskRing(false)')) || []).map((e) => e.tag + (e.ms != null ? ' ' + e.ms : ''));
ok(`at rest once the links land, in ${REST_MS} ms no frame is asked but by a program landing (GLR.onReady): no wait's timer left`,
  info.rest.filter((t) => !/^draw/.test(t) && !/^GLR\.onReady/.test(t)).length === 0, info.rest);

// the area programs: "The derivative in the chain" at rest on its first plane, then its last with the links and its inverse
// programs held (GLR.holdInverse), so its shape draws on the pending path that asks smNeed (its area rule)
const base = await ev('location.origin');
const ns = 'clocka' + Date.now();
await load(ns, {});
await ev(`(__cmwExample(${exampleNames().indexOf('The derivative in the chain')}), 1)`);
await adopted();
await ev('(__cmwSteps({ T: 0, go: 0, now: true }), 1)');
await settled({ max: 120000, until: `!__cmwSteps().moving && ${drawn}` });
await ev(`(${QUIET}, 1)`);
await settled({ max: 60000, until: `!__cmwSphere().running && !__cmwSphere().jobs.length && ${drawn}` }); await settled({});
ld = await quietLoad();
await ev('(GLR.holdLinks(true), GLR.holdInverse(true), __cmwAskRing(true), 1)');
await ev(SAMPLER(JOBS, false));
await ev('(window.__clk.start = 0, __cmwSteps({ go: 99, now: true }), 1)');
await settled({ max: 40000, until: 'window.__clk.ask !== null || performance.now() - window.__clk.t0 > 30000', only: true });
await judge('area', 'the area programs of a shape drawn on the pending path', ld);
await ev('(GLR.holdLinks(false), GLR.holdInverse(false), 1)');

// the colour plot: a cold load with the links held, plane z
const ns2 = 'clockp' + Date.now();
await seed(ns2, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
ld = await quietLoad();
let rec = await send('Page.addScriptToEvaluateOnNewDocument', { source: SAMPLER("typeof __cmwStandIn === 'function' && !!__cmwStandIn()", true) });
await go(`${base}/test.html?ns=${ns2}&glhold`);
await settled({ max: 40000, panes: false, until: 'window.__clk && (window.__clk.ask !== null || performance.now() - window.__clk.t0 > 30000)', only: true });
await judge('plot', 'the colour plot', ld);
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: rec.identifier });
await ev('(GLR.holdLinks(false), 1)');
return { pass: fails.length === 0, fails, info };
