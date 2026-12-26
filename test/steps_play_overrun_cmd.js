// A Play whose frame overruns shows every step's glide (#3831). The Mountain King, Everywhere, Play pressed once the chain
// is prepared, on the wall clock (no test clock). The page's own frame loop logs the thread's place each frame, and the
// first frame after the play has moved off its start is made BURN_MS long (a busy wait in a frame callback, as a cold
// program link or a first draw that compiles is), longer than a whole step's glide at the speed set:
// - every step's glide of the play is drawn: for each plane pair (k, k + 1) the play crosses, some frame is at a place
//   strictly between them;
// - no frame moves the thread more than MAX_STEP planes past the frame before it.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (the long frame: past normal speed's 900 ms a plane, so a clock that runs through it passes a whole step)
const BURN_MS = 2000;
// (the most a frame may move the thread, in planes)
const MAX_STEP = 0.5;
// (a place within this of a plane is at the plane, not between)
const AT = 1e-3;
await view(1200, 800, false, false);
const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
const names = exampleNames();
const ex = names.indexOf('In the Hall of the Mountain King');
ok('the Mountain King example is found', ex >= 0, names.length);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=po${Date.now()}`);
await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && typeof __cmwSvX === "function"' });
await ev(`__cmwExample(${ex}); 1`);
await settled({ max: 30000, panes: false });
await ev(`__cmwSteps(${JSON.stringify({ scope: 'all', surf: 'plane', go: 0, now: true, clock: 0 })}); 1`);
await kit.prepared('true', 120000, { only: true });
const end = await ev('__cmwSteps().planes.length - 1');
info.end = end;
await ev(`window.__po = { s: [], burned: -1, done: false }; (() => {
  const w = window.__po, t0 = performance.now();
  const tick = () => {
    const x = __cmwSvX();
    w.s.push([Math.round(performance.now() - t0), x]);
    if (w.burned < 0 && x > ${AT}) { w.burned = w.s.length; const b = performance.now(); while (performance.now() - b < ${BURN_MS}); }
    if (x >= ${end} - ${AT} || performance.now() - t0 > 90000) { w.done = true; return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  __cmwSteps({ play: true });
})(); 1`);
let po = null;
for (let i = 0; i < 1000; i++) { await sleep(100); po = await ev('window.__po'); if (po && po.done) break; }
info.frames = po.s.length; info.burned = po.burned; info.log = po.s.slice(0, 40);
ok('the long frame was made inside the play', po.burned > 0, po.burned);
for (let k = 0; k < end; k++) {
  const inside = po.s.filter(([, x]) => x > k + AT && x < k + 1 - AT);
  ok(`a frame is drawn inside the glide from plane ${k} to plane ${k + 1}`, inside.length > 0, po.s);
}
let big = null;
for (let j = 1; j < po.s.length; j++) { const d = po.s[j][1] - po.s[j - 1][1]; if (d > MAX_STEP && (!big || d > big.d)) big = { d, at: po.s[j - 1], to: po.s[j] }; }
ok(`no frame moves the thread more than ${MAX_STEP} planes`, !big, big);
return { pass: fails.length === 0, fails, info };
