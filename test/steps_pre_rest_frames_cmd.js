// The steps view at rest asks for no left frame for the preimage grids it makes ahead (#3196): the idle job makes the
// grids of the glides near the thread (svPreAhead), and a grid of a glide the frame shown does not draw needs no frame
// until that glide is reached. On each of EXAMPLES (glides the carried meshes draw: a glide the inverse pass draws makes
// no grids), in the steps view, Everywhere, the thread on plane 0:
// - once the tiling's fix-up has landed (__cmwSvFixed), the gauge reads ready (svReady waits for the grids the frames
//   asked for, svPreLeft(true)) and the left pane's frame is drawn (carry_kit's DRAWN), until the idle job has ended
//   (__cmwSvIdle().busy false), at most IDLE_MS:
//   - the idle job ends with nothing left to make (__cmwSvIdle().left false, read in the same task that finds it ended: a
//     warm-up draw of a glide (glideRevWarmJob's svMeshWarm) may ask for a twentieth a moment later and start it again;
//     every carried glide's grids made, svPreNext), having made since the page opened (GLR.carryReserve with svPreAhead
//     on the stack, at each grid's mesh built, watched from the page's opening, as the idle job may make them before the
//     gauge reads ready) exactly the grids the window holds (__cmwSteps().pre.res): each of which could ask for a frame;
//   - no left frame (an animation frame for the app's frame loop, a callback named frame) is asked for with svPreAhead
//     on the stack while the gauge reads ready. When it does not, a grid the frame shown asked for (svPreWant) is still
//     being made, and asks for its frame when done.
// - the thread parked at PARK_X on a page just opened, before its grids are made: the grids that frame asked for (its
//   svPreWant) still ask for a frame when they are done (a left frame with svPreAhead on the stack; control).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const EXAMPLES = ['In the Hall of the Mountain King'];
const READY_MS = 120000, IDLE_MS = 300000, PARK_X = 0.5, PARK_MS = 60000;
await view(1200, 800, false, false);
const names = exampleNames();
const { DRAWN } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
// (in the page: the left frames asked for with svPreAhead on the stack while the gauge reads ready (window.__preRaf) and
// in all (window.__preRafAll), and GLR.carryReserve's calls with it on the stack (window.__preBuilt))
const WATCH = `(() => {
  const raf = window.requestAnimationFrame, res = GLR.carryReserve;
  window.__preRaf = 0; window.__preRafAll = 0; window.__preBuilt = 0;
  const pre = () => (new Error().stack || '').includes('svPreAhead');
  window.requestAnimationFrame = function (f) {
    if (f && f.name === 'frame' && pre()) {
      window.__preRafAll++;
      if (__cmwSteps().ready.ready) window.__preRaf++;
    }
    return raf.call(window, f);
  };
  if (res) GLR.carryReserve = function (...a) { if (pre()) window.__preBuilt++; return res.apply(this, a); };
  return 1;
})()`;
// example name on a page just opened in the steps view, Everywhere, on the plane surface, the thread on plane 0
const open = async (name, tag) => {
  const ex = names.indexOf(name);
  ok(`${name}: the example is found`, ex >= 0, names.length);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${tag}${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwExample(${ex}); 1`);
  await adopted();
  await ev(`__cmwSteps(${JSON.stringify({ scope: 'all', surf: 'plane', go: 0, now: true })}); 1`);
};
for (const name of EXAMPLES) {
  await open(name, 'prerest');
  await ev(WATCH);
  const rest = await settled({ max: READY_MS, until: `__cmwSvFixed() && __cmwSteps().ready.ready && ${DRAWN}` });
  const idle = await settled({ max: IDLE_MS, panes: false, until: '(() => { const i = __cmwSvIdle(); if (i.busy) return false; window.__idleLeft = i.left; return true; })()' });
  const r = info[name] = { rest: rest.ok, idle: idle.ok, idleMs: idle.ms, raf: await ev('window.__preRaf') };
  r.all = await ev('window.__preRafAll');
  r.built = await ev('window.__preBuilt');
  r.left = await ev('window.__idleLeft');
  r.pre = await ev('__cmwSteps().pre');
  ok(`${name}: the plane rests with its fix-up landed, its gauge ready and its frame drawn`, rest.ok, r);
  const made = idle.ok && !r.left && r.pre.res > 0 && r.built === r.pre.res;
  const madeRow = 'the idle job ends with nothing left, having made every grid the window holds since the page opened';
  // (a failing control also says why: the twentieths made and deferred, the jobs svPreAhead ran with their evaluations and times, the job
  // under way, the grids that failed to build, the idle job's state)
  if (!made) Object.assign(r, { why: await ev('__cmwSvPre()'), idleNow: await ev('__cmwSvIdle()') });
  ok(`${name}: ${madeRow}`, made, r);
  ok(`${name}: at rest, the grids made ahead ask for no left frame`, r.raf === 0, r);
  // (info: a press of Play at rest, and the grids its first frame on the move asked for against those it drew)
  await ev(`(() => {
    window.__pf = null;
    const t = performance.now();
    const look = () => {
      const s = __cmwSteps();
      if (s.x > 0.001 && !s.gating) { window.__pf = s.pre; return; }
      if (performance.now() - t < ${READY_MS}) setTimeout(look, 2);
    };
    __cmwSteps({ play: true });
    look();
    return 1;
  })()`);
  await settled({ max: READY_MS, panes: false, until: 'window.__pf != null' });
  r.press = await ev('window.__pf');
  await ev('__cmwSteps({ play: false }); 1');
}
// ---- parked on a page just opened: the grids its frame asked for still ask for a frame ----
{
  const name = EXAMPLES[0];
  await open(name, 'prepark');
  await ev(WATCH);
  await ev(`__cmwSteps(${JSON.stringify({ park: PARK_X })}); 1`);
  const asked = await settled({ max: PARK_MS, panes: false, until: 'window.__preRafAll > 0' });
  const p = info['parked'] = { name, x: PARK_X, asked: asked.ok, all: await ev('window.__preRafAll') };
  p.built = await ev('window.__preBuilt');
  ok(`${name} parked at ${PARK_X}: the grids its frame asked for ask for a frame when done (control)`, asked.ok, p);
}
return { pass: fails.length === 0, fails, info };
