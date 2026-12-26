// The render-ahead probe's check before its first frame is sound (#3718, #3704): svAheadProbe gives a glide up with no
// frame drawn when svAheadExact finds its places without the inverse pass's paths. That is right only if every glide the
// probe would accept (time its frames, its cost kept: 'done') passes svAheadExact. Each glide below is made on a page just
// opened (the chain's cost not known, so the glide is probed after it ends), with the check's answer kept but not acted
// on (__cmwSteps({ ahead: { pre: false } }): the probe draws its frames whatever it says), and:
// - wherever the probe accepts, svAheadExact said exact (the probe's log: state 'done', exact true);
// - the count of glides checked, of those the probe accepted, and of those both turned down, is reported (info.counts),
//   with each glide's state, svAheadExact's answer, frames, rejects and the reason a probe ended on one frame (slow).
// Glides: the render-ahead suites' scenes (steps_ahead_probe's, steps_ahead_plan's and steps_ahead's chains: z^-2 over a
// disc; z^2 + 1 -> e^z over regions of planes 1-3, with and without the glides forced onto the carried meshes; z^-2 then
// d/dz), Γ at the desk, and one glide 0 -> 1 for each example of the catalog with a step (a steps view of two planes or
// more), each over the flat plane, Everywhere, at 1200 x 800.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = { glides: [] };
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (go waits 15 s for the load event, which also waits on the page's CDN script and font sheet: a throw names the document's
// state and its navigation timings, so a slow CDN answer shows as readyState 'interactive' with loadEventEnd 0)
const goOk = async (url) => {
  const t0 = Date.now();
  if (await go(url)) return;
  const now = await ev(`(() => { const n = performance.getEntriesByType('navigation')[0]; return { readyState: document.readyState, href: location.href, nav: n ? { responseEnd: Math.round(n.responseEnd), domContentLoadedEventEnd: Math.round(n.domContentLoadedEventEnd), loadEventEnd: Math.round(n.loadEventEnd) } : null, resourcesDone: performance.getEntriesByType('resource').length }; })()`).catch((e) => ({ exc: String((e && e.message) || e) }));
  throw new Error(`no load event for ${url} after ${Date.now() - t0} ms; page ${JSON.stringify(now)}`);
};
const WAIT_MS = 120000;
const BASE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], pattern: 'checker', lines: true,
  unit: true, snap: true, alpha: 0.85, outline: true, sheets: false };
const DISC = [{ id: 'd1', kind: 'disc', c: [0, 0], r: 0.5, ci: 0, visible: true }];
const EXACT = Object.assign({}, BASE, { srcView: { cx: 0, cy: 0, s: 90 }, shapes: DISC,
  steps: [{ type: 'pown', params: { n: -2 }, on: true }] });
const STAGES = Object.assign({}, BASE, {
  shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
    { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 },
    { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true },
    { type: 'exp', params: {}, on: true }],
  srcView: { cx: 0, cy: 0, s: 110 } });
const DDZ = Object.assign({}, EXACT, { steps: [...EXACT.steps, { type: 'deriv', params: {}, on: true }] });
const GAMMA = Object.assign({}, BASE, { shapes: [], srcView: { cx: 0, cy: 3, s: 120 },
  steps: [{ type: 'gamma', params: {}, on: true }] });
// [name, state, forced onto the carried meshes, from, to]
const SCENES = [
  ['z^-2', EXACT, false, 0, 1], ['z^-2 back', EXACT, false, 1, 0],
  ['stages', STAGES, false, 0, 1], ['stages 1-2', STAGES, false, 1, 2], ['stages 2-3', STAGES, false, 2, 3],
  ['stages forced', STAGES, true, 0, 1], ['stages forced 1-2', STAGES, true, 1, 2],
  ['z^-2, d/dz', DDZ, false, 0, 1], ['z^-2, d/dz 1-2', DDZ, false, 1, 2],
  ['Γ', GAMMA, false, 0, 1], ['Γ forced', GAMMA, true, 0, 1],
];
const READY = '!__cmwSteps().moving && __cmwSteps().ready.ready';
// the probe after the glide has ended (drawn, given up or stopped), or none started
const ENDED = '(() => { const p = __cmwSteps().aheadProbe; '
  + 'return !p || (p.state !== "waiting" && p.state !== "drawing"); })()';
// the glide from -> to on the page open now, its probe's frames drawn whatever svAheadExact says, read once it ends
const probeGlide = async (name, from, to, forced) => {
  await ev(`__cmwSet('paths', false), ${forced ? "__cmwForceForward(['__svGlide']), " : ''}`
    + `__cmwSteps({ scope: 'all', surf: 'plane', go: ${from}, now: true }), 1`);
  const r0 = await settled({ only: true, max: WAIT_MS, until: READY });
  const d0 = await ev('(__cmwSteps().aheadProbe || { drawn: 0 }).drawn');
  await ev(`__cmwSteps({ ahead: { pre: false }, go: ${to} }), 1`);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
  const r1 = await settled({ only: true, max: WAIT_MS, until: ENDED });
  const p = await ev('__cmwSteps().aheadProbe');
  // (a page just opened: the probe's log, if any, is this glide's)
  const g = { name, from, to, ready: r0.ok, ended: r1.ok, state: p ? p.state : null, why: p ? p.why : null,
    exact: p ? p.exact : null, frames: p ? p.frames : 0, drawn: p ? p.drawn - d0 : 0, rejects: p ? p.rejects : [],
    slow: p ? p.slow : null };
  info.glides.push(g);
  return g;
};
const openState = async (tag, state) => {
  const ns = `${tag}${Date.now()}`;
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const r = await settled({ only: true, max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  if (!r.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(r));
};

await view(1200, 800, false, false);
for (const [name, state, forced, from, to] of SCENES) {
  await openState('snd', state);
  await probeGlide(name, from, to, forced);
}
// (the catalog: each example opened on a page just opened, kept when its steps view has two planes or more)
const names = exampleNames();
info.examples = names.length;
for (let i = 0; i < names.length; i++) {
  await openState('sndex', EXACT);
  const opened = await ev(`__cmwExample(${i})`);
  await settled({ only: true, max: 60000, until: 'typeof __cmwSteps === "function" && !!__cmwSteps().on' });
  const planes = await ev('__cmwSteps().planes.length');
  if (!opened || !(planes >= 2)) {
    info.glides.push({ name: names[i], skipped: !opened ? 'not opened' : `${planes} plane(s)` });
    continue;
  }
  await probeGlide(names[i], 0, 1, false);
}
const checked = info.glides.filter((g) => !g.skipped), accepted = checked.filter((g) => g.state === 'done');
info.counts = {
  checked: checked.length, accepted: accepted.length,
  bothNo: checked.filter((g) => g.exact === false && g.state === 'gave up').length,
  exactProbeNo: checked.filter((g) => g.exact === true && g.state === 'gave up').length,
  notProbed: checked.filter((g) => g.state == null).length,
};
const wrong = accepted.filter((g) => g.exact !== true);
ok('wherever the probe accepts a glide (its cost kept), svAheadExact said exact '
  + `(${accepted.length} accepted of ${checked.length} glides checked)`, wrong.length === 0 && accepted.length > 0,
  { wrong, counts: info.counts });
return { pass: fails.length === 0, fails, info };
