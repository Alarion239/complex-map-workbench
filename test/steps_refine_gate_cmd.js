// The refinement gate (#3774, src/app/02-refine-gate.js): where the left plane's redraw at rest is slow (REFINE_SLOW_MS or
// more, svDrawPlane through GLR.blit), a redraw asked for only by refinement (a fix-up install, a SphereMesh that replaces a
// complete mesh of the same content drawn for its view) waits until REFINE_GRACE_MS after the pane comes to rest, those
// held drawn in one redraw at its end. #3704's scene (sin ∘ sin at the desk, its glide 1.95 -> 2 ending in a
// hand-over fade), on a page just opened each time, the fix-ups dropped and made again at the fade's end (__cmwSteps({
// fixDepth }): a fix-up job that installs while the pane is at rest, whatever the jobs before it left done):
// - R1, with the grace made R1_GRACE_MS long (__cmwRefine({ graceMs })), so that the fix-up's installs (1.4-2.5 s after
//   rest, measured) all fall within it: the plane's redraw timed slow (control), every refinement redraw is asked for
//   once the grace is over (none at once, the held ones released at or past its end; control: one was held), and those
//   held are drawn in one redraw;
// - R3: one frame after the job's end and the grace, whichever is later, the pane is the plane drawn afresh then, every
//   pixel (the fix-up's picture is delayed, not lost), the job ended and nothing held;
// - R2: a press made PRESS_AT ms after the fade's end (the glide back to plane 1, by a timer set at the fade's end) waits
//   from when it was due to its first frame shown no more than R2_OFF_MS longer than one made REST_AT ms after it, the
//   deformation paths off (the bar: the largest difference of the 4 rounds at the gate's head + 75 ms, rounded toward 0
//   to 5 ms, 530 + 75; the 509 of a round on the build before is kept and lies below it; target 0, not met; the ceiling,
//   REFINE_SLOW_MS read from the hook, not met: the rest of the tail is a partial SphereMesh's frame drawn at once,
//   #3774's, and the press's own glide frame, #3402's; base 692aa907e fails it). With the paths on (the default), whose
//   new set still asks for the whole plane at the fade's end (#3775), the same difference is reported against R2_ON_MS,
//   a timing check (not gated: the largest of 12 rounds + 75, which flaked twice at tighter bounds), until #3775 makes it
//   a bar with R2_OFF_MS as its target;
// - a press while a refinement redraw is held (the cost forced slow, the grace forced on: __cmwRefine({ ms, inGrace })):
//   once the thread has moved, nothing is held for the plane it left (control: the left pane held at the press);
// - the guard: with the redraw's cost forced below REFINE_SLOW_MS (__cmwRefine({ ms })), the gate does nothing: a
//   refinement asks for its redraw at once, as before the gate (none held, drawn late or dropped);
// and the linking stand-in (link_standin's zero scene: w₁ = z − 1, w₂ = w₁ + 0.2 conj(w₁), the carried colour past w₁, the
// links held, ?glhold, its points job paced, ?glpace), every refinement forced to wait (__cmwRefine({ ms, inGrace })): its
// finer mesh ('|link+|' in its key), which replaces the coarse one, is no refinement (no SphereMesh taken as one from the
// frame before its publishing to STANDIN_FRAMES after) and is drawn within STANDIN_FRAMES animation frames of publishing.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const { SCRIPT } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pixel_diff.js'), 'utf8'));
const WAIT_MS = 120000, AFTER_MS = 500, PRESS_AT = [0, 1000], REST_AT = 15000, STANDIN_FRAMES = 2, R1_GRACE_MS = 6000;
const R2_OFF_MS = 605, R2_ON_MS = { 0: 4595, 1000: 3545 }, PATHS_ISSUE = 3775;
const SIN2 = [{ type: 'sin', params: {}, on: true }, { type: 'sin', params: {}, on: true }];
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
const PROBED = "(p => !p || (p.state !== 'waiting' && p.state !== 'drawing'))(__cmwSteps().aheadProbe)";
const HELD = '__cmwSteps().ready.ready && Math.abs(__cmwSteps().x - 1.95) < 1e-6';
// the scene on a page just opened, the thread held at 1.95 after a glide 0 -> 2 and its probe (paths: the deformation
// paths on, the default)
const openScene = async (paths = true) => {
  await K.openChain({ ns: 'svrg' + Date.now(), steps: SIN2, shapes: [], srcView: { cx: 0, cy: 3, s: 120 }, w: 1200, h: 800,
    max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); ${paths ? '' : "__cmwSet('paths', false); "}__cmwSteps({ T: 0, go: 0, now: true }); 1`);
  await settled({ max: WAIT_MS, until: READY });
  await ev('__cmwSteps({ go: 2 }); 1');
  await settled({ max: WAIT_MS, until: `${READY} && ${PROBED}` });
  await ev('__cmwSteps({ x: 1.95 }); 1');
  await settled({ max: WAIT_MS, until: HELD });
};
// the glide 1.95 -> 2, read after each animation frame: the fade's end; then (press: ms after it) the glide back to 1
// pressed by a timer and its first frame shown (the second animation frame after the thread moved), or (no press) the
// gate's state each frame until the fix-up job has ended, nothing is held and AFTER_MS more have passed after the grace;
// with a press, the asker ring (__cmwAskRing: each ask for the left pane and each full draw of it) and the held asks
// pending when the press is made
const GLIDE = (press, refix) => `(() => {
  const P = window.__rg = { on: true, end: null, due: null, at: null, moved: 0, first: null, rel: [], last: null };
  __cmwRefine({ reset: true });
  if (${press} != null) __cmwAskRing(true);
  let was = false;
  const tick = () => {
    const now = performance.now(), fading = !!(__cmwPaneStatus('L') || {}).fading, s = __cmwSteps();
    if (was && !fading && P.end == null) {
      P.end = now;
      if (${!!refix}) __cmwSteps({ fixDepth: 0 });
      if (${press} != null) {
        P.due = now + ${press};
        setTimeout(() => { const g = __cmwRefine(); P.at = { t: performance.now(), held: g.held, pending: g.pending };
          __cmwSteps({ go: 1 }); }, ${press});
      }
    }
    was = was || fading;
    if (P.due != null && P.first == null && s.x < 2 - 1e-9 && ++P.moved >= 2) P.first = now;
    const g = __cmwRefine();
    if (P.end != null && ${press} == null) {
      P.last = g;
      if (!g.fix.running && g.fix.done && !g.held && now > Math.max(P.end, g.movedAt) + g.graceMs + ${AFTER_MS}) P.on = false;
    }
    if (${press} != null && P.first != null) P.on = false;
    if (P.end != null && now - P.end > 60000) P.on = false;
    if (P.on) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  __cmwSteps({ go: 2 });
  return 1;
})()`;
const run = async (press, refix, paths, graceMs = null) => {
  await openScene(paths);
  if (graceMs != null) await ev(`__cmwRefine({ graceMs: ${graceMs} }), 1`);
  await ev(GLIDE(press, refix));
  await settled({ max: WAIT_MS, only: true, panes: false, until: '!window.__rg.on' });
  return ev(`(() => { const P = __rg, g = P.last || __cmwRefine(), ring = __cmwAskRing(false), e = P.end;
    const rel = (t) => (t == null || e == null ? null : Math.round(t - e));
    return { end: P.end != null, wait: P.first != null && P.due != null ? Math.round(P.first - P.due) : null,
      press: P.at && { late: Math.round(P.at.t - P.due), held: P.at.held, pending: P.at.pending },
      asks: ring && e != null ? ring.filter((a) => a.t > e - 500 && (P.first == null || a.t <= P.first))
        .map((a) => [rel(a.t), a.tag, a.ms]) : null,
      restMs: g.restMs, cost: g.ms && Math.round(g.ms), slow: g.slow, stats: g.stats, held: g.held, fix: g.fix,
      firstAfterGrace: g.stats.firstAt == null ? null : Math.round(g.stats.firstAt - (g.movedAt + g.graceMs)),
      endToRest: Math.round(g.movedAt - P.end) }; })()`);
};

await view(1200, 800, false, false);
// R1 and R3
{
  const r = info.gate = await run(null, true, true, R1_GRACE_MS);
  await ev('__cmwRefine({ graceMs: null }), 1');
  ok('R1 (control): the plane\'s redraw at rest is timed slow (at least REFINE_SLOW_MS)', r.end && r.slow === true, r);
  ok('R1: no refinement redraw is asked for before the grace after rest is over (none, or the first at or past its end; '
    + 'control: one was held)', r.stats.held >= 1 && (r.stats.firstAt == null || r.firstAfterGrace >= -20), r);
  ok('R1: the refinement redraws held within the grace are drawn in one redraw at its end, or by a draw at rest before it '
    + '(control: one was held)', r.stats.held >= 1 && r.stats.drawn <= 1 && r.stats.drawn + r.stats.covered >= 1, r);
  // (one frame on, the pane against a redraw asked for then, drawn and settled)
  await ev(SCRIPT);
  await ev(`(() => { requestAnimationFrame(() => {
    const c = document.getElementById('canvasL');
    window.__rgA = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    __cmwSteps({ bare: false }); }); return 1; })()`);
  await settled({ max: WAIT_MS, until: `!!window.__rgA && ${READY}` });
  const r3 = info.fresh = await ev(`(() => { const c = document.getElementById('canvasL');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, g = __cmwRefine();
    const x = __pxDiff(__rgA, d, { W: c.width, H: c.height });
    return { apart: x.apart, max: x.max, fix: g.fix, held: g.held }; })()`);
  ok('R3: after the job\'s end and the grace, the pane is the plane drawn afresh, every pixel (the job ended, nothing held)',
    r3.fix.done && !r3.fix.running && !r3.held && r3.apart === 0, r3);
}
// R2: presses after the fade against one at rest, the paths off (the bar) and on (a timing check)
const ceiling = await ev('__cmwRefine().slowMs');
for (const paths of [false, true]) {
  const bound = (k) => (paths ? R2_ON_MS[k] : R2_OFF_MS);
  const rest = await run(REST_AT, false, paths), at = [];
  for (const k of PRESS_AT) at.push(Object.assign({ k }, await run(k, false, paths)));
  const over = at.filter((p) => p.wait == null || rest.wait == null || p.wait - rest.wait > bound(p.k));
  const got = info[paths ? 'r2On' : 'r2Off'] = { rest: rest.wait, ceiling,
    waits: at.map((p) => [p.k, p.wait, p.wait - rest.wait, bound(p.k)]), over: over.map((p) => p.k),
    runs: [Object.assign({ k: REST_AT }, rest), ...at].map((p) => ({ k: p.k, wait: p.wait, press: p.press, asks: p.asks })) };
  ok(paths
    ? `timing: R2 with the paths on (#${PATHS_ISSUE}'s redraw; target ${R2_OFF_MS} ms): a press ${PRESS_AT.join(' and ')} ms `
      + `after the fade's end waits at most ${PRESS_AT.map((k) => R2_ON_MS[k]).join(' and ')} ms more than one ${REST_AT} ms `
      + 'after it'
    : `R2: the paths off, a press ${PRESS_AT.join(' and ')} ms after the fade's end waits at most ${R2_OFF_MS} ms more than one `
      + `${REST_AT} ms after it (ceiling ${ceiling} ms, not met: #3774)`, rest.wait != null && over.length === 0, got);
}
// a press while a refinement redraw is held: motion drops it
{
  await openScene(false);
  await ev(`(() => {
    const P = window.__rd = { on: true, end: null, at: null, after: null, moved: 0 };
    __cmwRefine({ reset: true, ms: 1000 });
    let was = false;
    const tick = () => {
      const now = performance.now(), fading = !!(__cmwPaneStatus('L') || {}).fading, s = __cmwSteps(), g = __cmwRefine();
      if (was && !fading && P.end == null) { P.end = now; __cmwRefine({ inGrace: true }); __cmwSteps({ fixDepth: 0 }); }
      was = was || fading;
      if (P.end != null && P.at == null && g.held) {
        P.at = { t: Math.round(now - P.end), pending: g.pending };
        __cmwSteps({ go: 1 });
      } else if (P.at != null && s.x < 2 - 1e-9 && ++P.moved >= 2) {
        P.after = { pending: g.pending, held: g.held, stats: g.stats };
        P.on = false;
      }
      if (P.end != null && now - P.end > 60000) P.on = false;
      if (P.on) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    __cmwSteps({ go: 2 });
    return 1; })()`);
  await settled({ max: WAIT_MS, only: true, panes: false, until: '!window.__rd.on' });
  const d = info.drop = await ev('(() => { const P = __rd; __cmwRefine({ ms: null }); return { at: P.at, after: P.after }; })()');
  await settled({ max: WAIT_MS, until: READY });
  ok('a press while a refinement redraw is held: once the thread has moved, nothing is held for the plane it left '
    + '(control: the left pane held at the press)', !!d.at && d.at.pending.includes('L') && !!d.after
    && d.after.pending.length === 0 && !d.after.held && d.after.stats.dropped >= 1, d);
}
// the guard: the cost forced below REFINE_SLOW_MS
{
  await openScene();
  await ev('__cmwRefine({ ms: 1 }); 1');
  await ev(GLIDE(null, true));
  await settled({ max: WAIT_MS, only: true, panes: false, until: '!window.__rg.on' });
  const g = info.fast = await ev('(() => { const g = __rg.last || __cmwRefine(); __cmwRefine({ ms: null }); return g; })()');
  const st = g.stats;
  ok('the guard: where a redraw is fast (the cost forced below REFINE_SLOW_MS), the gate does nothing: every refinement asks '
    + 'for its redraw at once (none held, drawn late or dropped)',
    g.slow === false && st.now >= 1 && st.held === 0 && st.drawn === 0 && st.dropped === 0 && !g.held, g);
}
// the linking stand-in's finer mesh, every refinement forced to wait
{
  const ns = 'svrs' + Date.now(), base = await ev('location.origin');
  await seed(ns, { steps: [{ type: 'custom', params: { expr: 'z-1', cut: 180 } },
    { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 } }], sv: { at: 2, T: 1, scope: 'all', surf: 'plane' } });
  await go(`${base}/test.html?ns=${ns}&glhold&glpace=150`);
  await settled({ only: true, max: 60000, panes: false, until: 'typeof __cmwRefine === "function" && !!window.GLR' });
  // (from here on: each frame, whether a finer stand-in mesh is published, and the left pane's GL frames)
  await ev(`(() => {
    __cmwRefine({ ms: 1000, inGrace: true, reset: true });
    const W = window.__rs = { on: true, pub: null, frames: 0, after: null, early: null, t: performance.now(), m: [] };
    const b = GLR.begin;
    W.early = __cmwSphere().entries.some((e) => e.key.includes('|link+|'));
    GLR.begin = function () {
      if (W.pub != null && W.after == null && (new Error().stack || '').includes('renderLeft')) W.after = W.frames;
      return b.apply(this, arguments); };
    const tick = () => {
      W.frames++;
      W.m.push(__cmwRefine().stats.meshes);
      if (W.pub == null && __cmwSphere().entries.some((e) => e.key.includes('|link+|'))) W.pub = W.frames;
      if ((W.pub != null && W.frames - W.pub > ${STANDIN_FRAMES} + 2) || performance.now() - W.t > 60000) {
        W.on = false; GLR.begin = b; return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return 1; })()`);
  await settled({ only: true, max: 90000, panes: false, until: '!window.__rs.on' });
  const s = info.standin = await ev(`(() => { const W = __rs, g = __cmwRefine({ ms: null });
    const at = (k) => (k >= 1 && k <= W.m.length ? W.m[k - 1] : null);
    return { early: W.early, pub: W.pub, after: W.after, frames: W.after == null || W.pub == null ? null : W.after - W.pub,
      meshes: W.pub == null ? null : [at(W.pub - 1), at(W.pub + ${STANDIN_FRAMES})], stats: g.stats }; })()`);
  await ev('GLR.holdLinks(false), 1');
  ok(`the linking stand-in's finer mesh is no refinement (none taken as one about its publishing), and the pane is drawn `
    + `within ${STANDIN_FRAMES} frames of it, every refinement forced to wait`,
    !s.early && s.pub != null && s.frames != null && s.frames <= STANDIN_FRAMES
    && !!s.meshes && s.meshes[0] != null && s.meshes[0] === s.meshes[1], s);
}
return { pass: fails.length === 0, fails, info };
