// The render-ahead cost probe (#2738): after a glide of a chain whose frame cost is not known, svAheadProbe draws AHEAD_PROBE
// of its frames off-screen in idle moments and times them. Each frame is a whole frame waited on to the GPU's finish, so a probe
// that starts again after every glide puts that work between the user's glides. Two cases:
// - inexact: regions of planes 1-3 pulled back to z (the perf suite's stages3), its glides forced onto the carried meshes
//   (__cmwForceForward(['__svGlide']): Everywhere the inverse pass draws them, by the far cover of the whole plane through
//   z², #2823), so its frames between two planes are not the inverse pass's ('mesh: forced forward'): the first probe draws at most AHEAD_PROBE − 1 frames it
//   times and AHEAD_TRIES it rejects, gives up as not exact and marks its glide (the chain and the steps it crosses); the glides after it draw no probe frame (the probes' frame count stays put, and no
//   motion is held for frames ahead: each pressed once all else the gate counts is ready (svReady without a motion: the
//   idle jobs, the preimage grids the last glide's frames asked for among them), it starts in the press's own task), and with no cost pinned the view says why they play
//   live ("… a frame could not be prepared exactly."), once. Control: the first probe drew frames;
// - by glide: a chain with a d/dz step (z^-2, then d/dz), whose glides into the d/dz plane are never the inverse pass's while
//   its other glides are: a probe after 1 -> 2 gives up and marks that glide; 2 -> 1, across the same step, is not probed
//   again; 1 -> 0 is, and its probe ends with the chain's cost;
// - stopped: z^-2 with a disc (steps_ahead_cmd's chain), whose frames are exact: a glide pressed while the probe has timed 1 or 2
//   frames, its clock held (1e-6 ms a frame) so that it is still under way at the probe's next step, stops it, and the frames it timed are kept for the chain; after that glide the probe goes on from them (kept) and ends
//   with a cost, drawing only the AHEAD_PROBE − kept frames it lacks.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const WAIT_MS = 120000, AHEAD_PROBE = 3, AHEAD_TRIES = 3;
const BASE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], pattern: 'checker', lines: true, unit: true, snap: true, alpha: 0.85, outline: true, sheets: false };
const INEXACT = Object.assign({}, BASE, {
  shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 }, { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 }, { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }],
  srcView: { cx: 0, cy: 0, s: 110 } });
// the probe's idle moments passed: two idle callbacks in a row, each within the probe's own idle timeout (AHEAD_IDLE_TIMEOUT_MS),
// run after any probe step queued before them
const IDLE = 'new Promise((r) => requestIdleCallback(() => requestIdleCallback(() => r(1), { timeout: 2000 }), { timeout: 2000 }))';
const EXACT = Object.assign({}, BASE, { srcView: { cx: 0, cy: 0, s: 90 }, shapes: [{ id: 'd1', kind: 'disc', c: [0, 0], r: 0.5, ci: 0, visible: true }], steps: [{ type: 'pown', params: { n: -2 }, on: true }] });
const openState = async (tag, state) => {
  const ns = `${tag}${Date.now()}`;
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const r = await settled({ only: true, max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  if (!r.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(r));
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1`);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
};
const probe = () => ev('__cmwSteps().aheadProbe');
// a glide to plane i, to its landing
const glide = async (i) => {
  const now = await ev(`(() => { const s = __cmwSteps({ go: ${i} }); return { anim: !!s.anim, moving: s.moving }; })()`);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
  return now;
};
// a glide to plane i pressed once all else the gate counts is ready (svReady without a motion), in the same task, to its
// landing: the gate can hold it then for its frames ahead alone
const glideReady = async (i) => {
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
  const now = await ev(`(() => { const ready = __cmwSteps().ready.ready, s = __cmwSteps({ go: ${i} }); return { ready, anim: !!s.anim, moving: s.moving }; })()`);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
  return now;
};
// the probe after the last glide has ended (drawn, given up or stopped), or none started within its idle moments
const probeEnds = () => settled({ only: true, max: WAIT_MS, until: '(() => { const p = __cmwSteps().aheadProbe; return !p || (p.state !== "waiting" && p.state !== "drawing"); })()' });

await view(1200, 800, false, false);

// ---- inexact: the chain's frames are not exact; its probe gives up once, and later glides draw no probe frame ----
{
  await openState('probeinx', INEXACT);
  await ev(`__cmwForceForward(['__svGlide']); 1`);
  const last = await ev('__cmwSteps().planes.length - 1');
  await glide(last);
  await probeEnds();
  const p1 = await probe();
  info.inexact = { first: p1 };
  ok('inexact (control): the first probe drew frames', !!p1 && p1.drawn > 0, p1);
  ok('inexact: the first probe gives up as not exact, and marks its glide', !!p1 && p1.state === 'gave up' && p1.why === 'not exact' && p1.inexact === true, p1);
  ok(`inexact: it drew at most AHEAD_PROBE − 1 + AHEAD_TRIES (${AHEAD_PROBE - 1 + AHEAD_TRIES}) frames`, !!p1 && p1.drawn <= AHEAD_PROBE - 1 + AHEAD_TRIES, p1 && p1.drawn);
  // (every text the steps view's live region says from here on, in window.__live)
  await ev(`(() => { window.__live = []; const el = document.querySelector('#stage > .sr-only[aria-live]'); new MutationObserver(() => __live.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); return 1; })()`);
  const starts = [];
  for (const to of [0, last, 0]) {
    starts.push(await glideReady(to));
    // (the idle moments after the glide, where a probe would draw)
    await ev(IDLE);
    await probeEnds();
  }
  const p2 = await probe();
  Object.assign(info.inexact, { after: p2, starts });
  ok('inexact: three more glides draw no probe frame', !!p2 && !!p1 && p2.drawn === p1.drawn, { before: p1 && p1.drawn, after: p2 && p2.drawn });
  ok('inexact (control): each was pressed with all else ready', starts.every((s) => s.ready), starts);
  ok('inexact: each of them starts in the press\'s own task (no wait for frames ahead)', starts.every((s) => s.anim), starts);
  ok('inexact: the chain\'s cost stays unknown', (await ev('__cmwSteps().aheadCost')) === null, await ev('__cmwSteps().aheadCost'));
  // (no cost pinned: the glide marked by the probe says why it plays live, once for the chain's steps, after its arrival words)
  const said = await ev('__live.slice()'), NOTE = 'The glide draws as it goes: a frame could not be prepared exactly.';
  info.inexact.said = said;
  ok('inexact: with its cost unknown, the marked glide says why it plays live, after the words it says on arrival', said.some((x) => x.endsWith('. ' + NOTE) && x !== NOTE), said);
  ok('inexact: it says so once over the three glides', said.filter((x) => x.includes(NOTE)).length === 1, said);
}

// ---- by glide: the mark is the glide's, so a chain's exact glides are still probed ----
{
  const DDZ = Object.assign({}, EXACT, { steps: [...EXACT.steps, { type: 'deriv', params: {}, on: true }] });
  await openState('probeddz', DDZ);
  await ev('__cmwSteps({ go: 1, now: true }), 1');
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
  await glide(2);
  await probeEnds();
  const a = await probe();
  await glide(1);
  await ev(IDLE);
  await probeEnds();
  const b = await probe();
  await glide(0);
  await ev(IDLE);
  await probeEnds();
  const c = await probe(), cost = await ev('__cmwSteps().aheadCost');
  info.byGlide = { a, b, c, cost };
  ok('by glide: the probe after 1 -> 2 (into the d/dz plane) gives up as not exact and marks that glide', !!a && a.state === 'gave up' && a.why === 'not exact' && a.inexact === true, a);
  ok('by glide: 2 -> 1, across the same step, draws no probe frame', !!a && !!b && b.drawn === a.drawn, { a: a && a.drawn, b: b && b.drawn });
  ok('by glide: 1 -> 0 is probed, and its probe ends with the chain\'s cost', !!c && c.state === 'done' && cost > 0, { c, cost });
}

// ---- stopped: a glide pressed while the probe has timed a frame keeps that frame for the chain's next probe ----
{
  await openState('probestop', EXACT);
  await glide(1);
  // (in the page: the first poll after the probe has timed 1 or 2 frames presses the glide back, in the same task)
  const hit = await ev(`new Promise((res) => {
    const t0 = performance.now();
    const poll = () => {
      const p = __cmwSteps().aheadProbe;
      if (p && p.state === 'drawing' && p.frames >= 1 && p.frames < ${AHEAD_PROBE}) { __cmwSteps({ clock: 1e-6 }); __cmwSteps({ go: 0 }); res({ frames: p.frames, drawn: p.drawn }); return; }
      if (p && p.state !== 'waiting' && p.state !== 'drawing') { res({ missed: p }); return; }
      if (performance.now() - t0 > ${WAIT_MS}) { res({ missed: 'timeout', p }); return; }
      setTimeout(poll, 0);
    };
    poll();
  })`);
  info.stopped = { hit };
  ok('stopped (control): the glide was pressed while the probe had timed 1 or 2 frames', !hit.missed, hit);
  if (!hit.missed) {
    // (the probe's next step sees the motion and stops)
    await settled({ only: true, max: WAIT_MS, until: '(() => { const p = __cmwSteps().aheadProbe; return !!p && p.state === "stopped"; })()' });
    const s = await probe();
    info.stopped.at = s;
    ok('stopped: the probe stops, and keeps the frames it timed for the chain', !!s && s.state === 'stopped' && s.timed === hit.frames, { s, hit });
    // (the glide's clock runs again, and it lands)
    await ev('__cmwSteps({ clock: 0 }), 1');
    await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
    await settled({ only: true, max: WAIT_MS, until: '(() => { const p = __cmwSteps().aheadProbe; return !!p && p.state !== "stopped" && p.state !== "waiting" && p.state !== "drawing"; })()' });
    const e = await probe(), cost = await ev('__cmwSteps().aheadCost');
    Object.assign(info.stopped, { end: e, cost });
    ok('stopped: the next probe goes on from the kept frames', !!e && e.kept === hit.frames, { e, hit });
    ok('stopped: it ends with the chain\'s cost', !!e && e.state === 'done' && cost > 0, { e, cost });
    // (a frame the GPU was still finishing when the glide was pressed is not timed: the glide's frames are in its time)
    ok(`stopped: the next probe draws only the frames it lacks, AHEAD_PROBE (${AHEAD_PROBE}) less the kept ones`, !!e && !!s && e.rejects.length === 0 && e.drawn - s.drawn === AHEAD_PROBE - e.kept, { e, at: s });
  }
}
await ev('__cmwSteps({ clock: 0 }), 1');
return { pass: fails.length === 0, fails, info };
