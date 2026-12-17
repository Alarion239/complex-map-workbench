// What route 2 (#3478: Γ's glide on the carried meshes where the seed check finds misses) costs a press of Play,
// paired in one page against the forced-inverse arm (__cmwSteps({ seedOff }): no seed check, the glide on the inverse
// pass, as before the check). [Cayley, Γ] with the disc 0.3 + 0.2i, r 0.6, Inside regions, desk 1440 × 900, at rest on
// w₁ at ×1 with ready; then the press (svPlay, w₁ -> w₂, Γ's step), timed from the call to the first frame whose x is past
// the press's x by 0.001 and not gating:
//  - still: the press on the same window;
//  - zoom: the window set to a ×¼ one not seen before (a new seed check, pole tracks and meshes) and the press at once.
// Each case: PAIRS + 1 pairs, route 2 and the forced-inverse arm in turn (their order alternating), the first pair
// discarded (both arms' programs linked). Route 2's median is at most BOUND (a ratchet, not the target: base + 100 ms,
// #3630's bar, owned by #3682/#3698), judged only on the renderer it was measured on (RENDERER, the page's WebGL
// renderer string; elsewhere reported, not judged). The forced-inverse arm and route 2 − forced-inverse are reported:
// the forced arm's level moves by up to 300 ms from run to run, route 2's by under 15. Zoom is judged only while the
// 1-min load average is below the cores at its pairs' start (after waiting up to QUIET_MS for it) and end; else
// "not judged here", listed in info.notJudged. The colour layer is held at full resolution (half: false, not the frame
// governor's choice), so a slow press does not change the next one's; each press logs its level, and the run its load
// average. Each glide is stopped once it moves, and the thread taken back to w₁.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, GAMMA = { type: 'gamma', params: {}, on: true };
const Z_DISC = { id: 'd0', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true };
const S1 = 90, S4 = 22.5, PAIRS = { still: 12, zoom: 24 }, SHIFT = 0.05, MARGIN = 75;
// (ms, route 2's median: the largest of 4 runs' medians on RENDERER + MARGIN, rounded to 5 ms toward 0: still 152,
// 158, 163, 166; zoom 352, 368, 368, 363)
const BOUND = { still: 240, zoom: 440 };
const RENDERER = /llvmpipe/, RENDERER_VK = /Vulkan 1\.4\.318/;
const START_WAIT = 30000, DRAWN_WAIT = 120000, MOVE_WAIT = 60000;
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const mad = (a) => { const m = median(a); return median(a.map((x) => Math.abs(x - m))); };
const se = (a) => Math.round(1.858 * mad(a) / Math.sqrt(a.length));

await view(1440, 900, false, false);
const ns = 'svpr' + Date.now();
const st = {
  v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [Z_DISC], steps: [CAYLEY, GAMMA], nextId: 50, focus: 0,
  srcView: { cx: 0, cy: 0, s: S1 }, homAll: false,
};
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
await settled({ max: START_WAIT, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSteps({ scope: 'in', surf: 'plane', half: false }), 1`);
const renderer = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info');
  return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })()`);
const judged = RENDERER.test(renderer || '') && RENDERER_VK.test(renderer || '');
info.renderer = renderer;
info.judged = judged;
info.load = [process.mainModule.require('os').loadavg()];

// (one press: the arm set, at rest on w₁ at ×1 with ready, then the window win and the press in one call; ms to the move,
// and the glide's path. A press that has not moved by MOVE_WAIT gives where it waits, stall: the gate on, ready, the gate's
// inverse part (done of total) and the warm-up queue's length)
let fresh = 0;
async function press(off, zoom) {
  await ev(`(__cmwSteps({ seedOff: ${off} }), __cmwSet('srcView', { cx: 0, cy: 0, s: ${S1} }), __cmwSteps({ go: 1, now: true }), 1)`);
  await settled({ max: DRAWN_WAIT, until: `!__cmwSteps().moving && __cmwSteps().x === 1 && __cmwSteps().ready.ready && __cmwSvFixed() && ${drawn}` });
  const win = zoom ? `{ cx: ${(++fresh * SHIFT).toFixed(3)}, cy: 0, s: ${S4} }` : `{ cx: 0, cy: 0, s: ${S1} }`;
  const r = await ev(`new Promise((done) => {
    const x0 = __cmwSteps().x, t0 = performance.now();
    __cmwSet('srcView', ${win});
    __cmwSteps({ play: true });
    const tick = () => {
      const q = __cmwSteps();
      if (q.x > x0 + 0.001 && !q.gating) {
        done({ ms: Math.round(performance.now() - t0), path: q.glide && q.glide.path, half: q.half.force, size: q.half.size });
        return;
      }
      if (performance.now() - t0 > ${MOVE_WAIT}) {
        const r = q.ready || {}, inv = (r.parts || {}).inverse;
        done({ ms: null, stall: { gating: !!q.gating, ready: !!r.ready, inverse: inv ? { done: inv.done, total: inv.total } : null, jobs: (q.invJobs || []).length } });
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })`);
  await ev('__cmwSteps({ play: false }), 1');
  return r;
}
// (the 1-min load average, after waiting up to QUIET_MS for it to fall below the cores)
const os = process.mainModule.require('os'), CORES = os.cpus().length, QUIET_MS = 60000;
async function quietLoad() {
  const t0 = Date.now();
  while (os.loadavg()[0] >= CORES && Date.now() - t0 < QUIET_MS) await sleep(1000);
  return +os.loadavg()[0].toFixed(2);
}
info.notJudged = [];
for (const cs of ['still', 'zoom']) {
  const load0 = cs === 'zoom' ? await quietLoad() : null;
  const rows = [];
  for (let i = 0; i <= PAIRS[cs]; i++) {
    const first = i % 2 === 0;
    const a = await press(!first, cs === 'zoom'), b = await press(first, cs === 'zoom');
    const route = first ? a : b, forced = first ? b : a;
    const stall = route.stall || forced.stall ? { route: route.stall || null, forced: forced.stall || null } : undefined;
    rows.push({ route: route.ms, forced: forced.ms, stall, paths: [route.path, forced.path], half: [route.half, forced.half], size: [route.size, forced.size] });
  }
  const kept = rows.slice(1).filter((r) => r.route != null && r.forced != null);
  const d = kept.map((r) => r.route - r.forced), m = median(d);
  const route = median(kept.map((r) => r.route));
  info[cs] = { route, bound: BOUND[cs], forced: median(kept.map((r) => r.forced)), delta: m, mad: mad(d), se: se(d), d, rows };
  info.load.push(process.mainModule.require('os').loadavg());
  ok(`${cs}: route 2 on the carried meshes and the forced-inverse arm on the inverse pass`,
    kept.every((r) => r.paths[0] === 'mesh' && r.paths[1] === 'inverse'), rows);
  ok(`${cs}: every press moves within ${MOVE_WAIT} ms`, kept.length === PAIRS[cs], rows);
  ok(`${cs}: every press at full resolution (half: false)`, rows.every((r) => r.half[0] === false && r.half[1] === false), rows);
  // (zoom, whose first carried-mesh frame stretches with the machine's load, is judged only below the cores' load at
  // its pairs' start and end; still always)
  const load1 = cs === 'zoom' ? +os.loadavg()[0].toFixed(2) : null, quiet = cs !== 'zoom' || (load0 < CORES && load1 < CORES);
  if (cs === 'zoom') info[cs].load = [load0, load1, CORES];
  if (judged && quiet) ok(`${cs}: route 2's press, median of ${PAIRS[cs]} ${route} ms, at most ${BOUND[cs]} ms`, route != null && route <= BOUND[cs], info[cs]);
  else {
    info[cs].note = judged ? `not judged here (load ${load0} / ${load1}, cores ${CORES})` : `not judged here: ${renderer}`;
    info.notJudged.push(`${cs}: ${info[cs].note}`);
  }
}
await ev('__cmwSteps({ seedOff: false, half: null }), 1');
return { pass: fails.length === 0, fails, info };
