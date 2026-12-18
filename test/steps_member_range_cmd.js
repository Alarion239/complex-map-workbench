// A copy drawn alone's member range in the steps view's frames (Inverse.secRange, #3514; GLR.drawInverse sets it for each
// colour draw of a copy of a root's sector drawn alone, from its own pixels): ∛z then exp, a disc of plane 2 (the first of
// steps_glide_sector_alone's scenes with a range), Inside regions, the colour alone (bare), paths off, each draw's range
// kept with the thread's place (GLR.setKRangeLog):
// - in use: held at x = 1.5, a colour draw of a copy of the root drawn alone has a range (copy 0's; copies 1 and 2 have none
//   at any u, test/t_member_range.js (c));
// - a draw's range is its place's: the colour draws of a glide to plane 2 and of the render-ahead probe after it (frames
//   drawn off-screen at the probe's own places), each kept with its place; held live at each such place on the glide's
//   second step (1 < x < 2), the frame's draws have the same ranges. The probe is told to draw all its frames (its frame
//   wait and its fence wait at PROBE_LIMIT_MS, where a loaded host's one slow frame or late fence would end it after its
//   first, at the glide's middle, a plane: no draw in (1, 2)); it still times them as the app does.
// The page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const S = (type, params = {}) => ({ type, params, on: true });
const WAIT = 60000, PROBE_WAIT = 180000;
const PROBE_LIMIT_MS = 60000;   // the probe's frame wait and fence wait (the test hook's waitMs, fenceMs): finite, so a fence that never signals ends it, slow named
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
// (the ranges of a place's draws, each once (a hold may draw its frame more than once), as strings, sorted)
const rangesAt = (log, x) => [...new Set(log.filter((e) => e.tag === x).map((e) => `${e.half ? 'h' : 'f'}${e.op}:${e.lo}..${e.hi}`))].sort();

await openSteps(PORT, [S('root', { n: 3, cut: 180, k: 0 }), S('exp')], { shapes: [{ id: 's2', kind: 'disc', c: [1, 0.5], r: 0.4, stage: 2 }], srcView: { cx: 0, cy: 0, s: 240 } });
await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: 2, bare: true, ahead: { waitMs: ${PROBE_LIMIT_MS}, fenceMs: ${PROBE_LIMIT_MS} } }); 1`);
await settled({ max: 180000, until: `!__cmwSteps().moving && __cmwSvX() === 0` });
try {
  // in use
  await ev('window.__kl = GLR.setKRangeLog(() => __cmwSvX()), 1');
  await hold(1.5);
  const live = await ev('window.__kl.filter((e) => e.tag === 1.5)');
  info.heldAt15 = live;
  ok('held at x 1.5: a colour draw of a copy alone has a range', live.some((e) => e.op >= 0 && e.lo <= e.hi), live);
  // an ahead frame's range is the live frame's
  await ev('__cmwSteps({ x: 0 }); 1');
  await settled({ max: WAIT, until: `__cmwSteps().x === 0 && ${DRAWN}` });
  await ev('window.__kl = GLR.setKRangeLog(() => __cmwSvX()), 1');
  await ev('__cmwSteps({ go: 2 }), 1');
  await settled({ max: PROBE_WAIT, until: '!__cmwSteps().moving && __cmwSvX() === 2' });
  // (the probe's end: its three frames drawn, or another end, named in the row with its log)
  const probeEnd = await settled({ only: true, max: PROBE_WAIT, until: '(() => { const p = __cmwSteps().aheadProbe; return !!p && ((p.state === "done" && (p.frames === 3 || !!p.slow)) || p.state === "gave up" || p.state === "stopped"); })()' });
  const probe = await ev('__cmwSteps().aheadProbe'), ahead = await ev('window.__kl.slice()');
  const xs = [...new Set(ahead.map((e) => e.tag))].filter((x) => x > 1 && x < 2);
  info.probe = probe && { ended: probeEnd.ok, state: probe.state, why: probe.why, frames: probe.frames, slow: probe.slow, drawn: probe.drawn, rejects: probe.rejects };
  info.aheadPlaces = xs;
  ok('the glide and its probe drew colour draws on the glide\'s second step, kept', xs.length > 0 && ahead.length > 0, { probe: info.probe, places: [...new Set(ahead.map((e) => e.tag))] });
  const pairs = [];
  for (const x of xs) {
    await ev('window.__kl = GLR.setKRangeLog(() => __cmwSvX()), 1');
    await hold(x);
    const lv = await ev('window.__kl.slice()');
    pairs.push({ x, ahead: rangesAt(ahead, x), live: rangesAt(lv, x) });
  }
  info.pairs = pairs;
  ok('each place\'s draws have the ranges a live hold there draws',
    pairs.length > 0 && pairs.every((p) => p.ahead.length > 0 && JSON.stringify(p.ahead) === JSON.stringify(p.live)), pairs);
  ok('the ranges compared include one (copy 0)', pairs.some((p) => p.ahead.some((r) => !/-1:/.test(r))), pairs);
} finally { await ev('GLR.setKRangeLog(null), 1'); }
return { pass: fails.length === 0, fails, info };
