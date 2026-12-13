// A copy drawn alone's member range in the steps view's frames (Inverse.secRange, #3514; GLR.drawInverse sets it for each
// colour draw of a copy of a root's sector drawn alone, from its own pixels): ∛z then exp, a disc of plane 2 (the first of
// steps_glide_sector_alone's scenes with a range), Inside regions, the colour alone (bare), paths off, each draw's range
// kept with the thread's place (GLR.setKRangeLog):
// - in use: held at x = 1.5, the frame's colour draws of the root's copies: copy 0's with a range, copies 1 and 2's
//   without (their cones hold the member line's direction);
// - an ahead frame's range is the live frame's: the render-ahead probe after a glide to plane 2 draws frames off-screen
//   at its own places, each colour draw's range kept with its place; held live at each such place on the glide's second
//   step (1 < x < 2), the frame's draws have the same ranges, draw for draw.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const S = (type, params = {}) => ({ type, params, on: true });
const WAIT = 60000, PROBE_WAIT = 180000;
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
// (a draw's range as a string, its place's draws sorted)
const rangesAt = (log, x) => log.filter((e) => e.tag === x).map((e) => `${e.half ? 'h' : 'f'}${e.op}:${e.lo}..${e.hi}`).sort();

await openSteps(PORT, [S('root', { n: 3, cut: 180, k: 0 }), S('exp')], { shapes: [{ id: 's2', kind: 'disc', c: [1, 0.5], r: 0.4, stage: 2 }], srcView: { cx: 0, cy: 0, s: 240 } });
await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: 2, bare: true }); 1`);
await settled({ max: 180000, until: `!__cmwSteps().moving && __cmwSvX() === 0` });
try {
  // in use
  await ev('window.__kl = GLR.setKRangeLog(() => __cmwSvX()), 1');
  await hold(1.5);
  const live = await ev('window.__kl.filter((e) => e.tag === 1.5)');
  info.heldAt15 = live;
  ok('held at x 1.5: a colour draw of a copy alone with a range (copy 0)', live.some((e) => e.op >= 0 && e.lo <= e.hi), live);
  ok('held at x 1.5: colour draws of a copy alone without one (copies 1 and 2)', live.filter((e) => e.op < 0).length >= 2, live);
  // an ahead frame's range is the live frame's
  await ev('__cmwSteps({ x: 0 }); 1');
  await settled({ max: WAIT, until: `__cmwSteps().x === 0 && ${DRAWN}` });
  await ev('window.__kl = GLR.setKRangeLog(() => __cmwSvX()), 1');
  await ev('__cmwSteps({ go: 2 }), 1');
  await settled({ max: PROBE_WAIT, until: '!__cmwSteps().moving && __cmwSvX() === 2' });
  const mark = await ev('window.__kl.length');
  await settled({ only: true, max: PROBE_WAIT, until: '(() => { const p = __cmwSteps().aheadProbe; return !!p && p.state !== "waiting" && p.state !== "drawing"; })()' });
  const probe = await ev('__cmwSteps().aheadProbe'), ahead = await ev(`window.__kl.slice(${mark})`);
  const xs = [...new Set(ahead.map((e) => e.tag))].filter((x) => x > 1 && x < 2);
  info.probe = probe && { state: probe.state, why: probe.why, frames: probe.frames };
  info.aheadPlaces = xs;
  ok('the probe drew frames on the glide\'s second step, their colour draws kept', xs.length > 0 && ahead.length > 0, { probe: info.probe, places: [...new Set(ahead.map((e) => e.tag))] });
  const pairs = [];
  for (const x of xs) {
    await ev('window.__kl = GLR.setKRangeLog(() => __cmwSvX()), 1');
    await hold(x);
    const lv = await ev('window.__kl.slice()');
    pairs.push({ x, ahead: rangesAt(ahead, x), live: rangesAt(lv, x) });
  }
  info.pairs = pairs;
  ok('each ahead frame\'s draws have the live frame\'s ranges at its place, draw for draw',
    pairs.length > 0 && pairs.every((p) => p.ahead.length > 0 && JSON.stringify(p.ahead) === JSON.stringify(p.live)), pairs);
  ok('the ranges compared include one (copy 0)', pairs.some((p) => p.ahead.some((r) => !/-1:/.test(r))), pairs);
} finally { await ev('GLR.setKRangeLog(null), 1'); }
return { pass: fails.length === 0, fails, info };
