// A glide frame at the end of one of its parts draws with an inverse program the warm-up at rest made ready (the jobs make
// each glide ready at the middle of each part, svGlideParts), so it links none on the spot (#3008). Every page of the suite
// has its links land LINK_MS late (test/lib/late_links_kit.js, as on a GPU machine), and a page script records each program
// linked: whether it is an inverse program and whether the render-ahead probe's frames asked for it (svAheadDraw on the
// stack). The legs:
// - the default example (strip, exp, Möbius) on the globe, then on the plane, Inside regions, its warm-up done: the thread
//   put at U0 (a glide's first frame there, past the rest's SV_REST_U, where exp's homotopy is the identity) makes no
//   inverse program, and the frame there is the inverse pass's (control);
// - exp(sin z) with a disc, on the plane, Inside regions, and the same with a disc staged on plane 1: the glide to plane 1,
//   then the render-ahead probe after the landing (its frame N >> 1 at the end of sin's part, where exp starts; its frames
//   drawn whatever svAheadExact says, the test hook's ahead: { pre: false }): its frames link no inverse program, and the
//   probe timed that frame (control);
// - sin(log z) with a disc off log's branch point, on the plane, Inside regions: the same probe, its frame N >> 1 a few ulps
//   past the end of log's part (whose end form, log's own op, is a program none of its frames has): no inverse program
//   linked, and the probe timed its frames and ended done (control);
// - 1/z (two phases: its power path, the identity, then its Möbius path) at the slower speed (4500 ms a plane: 270 frames,
//   N >> 1 at 0.5 exactly, its phase switch; at the normal speed it falls a few ulps past it) and exp(z^(-1.5)) (whose
//   first sub-step has two phases, switching at its middle), with that disc: the same probe, whose frames fall on 1/z's
//   phase switch and in both phases of z^(-1.5)'s sub-step;
// - sin(log z) and 1/z with that disc, the thread put at 0.5: the end of log's part (log's own op there, a part of its
//   own in the warm-up) and 1/z's phase switch, each frame making no inverse program the warm-up did not, and drawn by the
//   inverse pass (control);
// - the chain exp(sin z), sin(log z) with that disc, at rest on plane 1: the warm-up's glides hold the glide back's first
//   places (exp(sin z)'s at 0.25 and 0.75) though the glide on, sin(log z), has an extra place (log's end), and the glide
//   back's frame at 0.9, in exp's part, the first it draws, makes no inverse program the warm-up did not;
// - the chain log, sin(log z) with that disc, at rest on plane 1: log's glide back has one program at 0.25 and 0.75 and
//   takes one job, so the slot left goes to sin(log z)'s extra place (log's end), and its frame at 1.5 makes no inverse
//   program the warm-up did not;
// - log with that disc, the thread put 5e-7 below plane 1 (in the last 1e-6 of its glide, where log's homotopy is log's
//   own op, a program the warm-up does not make): with plane 1 the colour plane (the last, by default) the place draws no
//   glide frame, and with plane 0 the colour plane it draws plane 1 at rest by the inverse pass (its frame at rest one of
//   the warm-up's jobs); either way it makes no inverse program the warm-up did not;
// - the edges of that stretch (svPlaneAt: a place draws its landing plane at rest only where the homotopy's ops there draw
//   other programs than 1e-5 before the plane): log 2e-6 below plane 1 (before its last 1e-6), and z^2 1e-6 and 5e-7
//   below it (a homotopy with no end form of its own), draw a glide frame; log(z^2), a formula whose second and last part
//   is log, has that stretch in its last 1e-6 / 2: 4e-7 below plane 1 (above the rest's SV_REST_U, 3e-7) it draws no glide
//   frame, where a snap that read the step's own kind (log) alone would draw one, and 6e-7 and 1e-6 below it a glide frame;
// - the chain (z^3 + 0.3) × 3, log with that disc, at rest on plane 1: log's glide has one program at 0.25 and 0.75, but
//   only 0.75's frame has inverse paths (the plan of a glide into log after that Repeat prepares only where 1/(1 - t) is
//   a whole number), so 0.75 keeps its job, and its frame at 1.75 makes no inverse program the warm-up did not.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
// ms a link reads not complete; the waits (ms) for a page, for the warm-up at rest and for a frame or a probe
const LINK_MS = 2500, LOAD_MS = 60000, WARM_MS = 180000, WAIT_MS = 120000;
// the glide's place of the first frame (its u): past SV_REST_U (3e-7, a frame at rest below it), under exp's 1e-6
const U0 = 5e-7;
const DEF_EX = 'Strip to disc', names = exampleNames();
const UP = 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().on';
// (the full twins link after the queue empties, one at a time, so a warm-up is done only when each wanted twin is handed over)
const WARMED = '!__cmwSteps().moving && __cmwSteps().ready.ready && __cmwSteps().invWarm && GLR.pendingLinks === 0 && (s => s.twins.handed >= s.twins.wanted)(GLR.leanStats())';
const INV = "GLR.landProgs().map((p) => p.split(' ')[0]).filter((p) => /^invS?\\|/.test(p))";
// (each linkProgram: { inv: an inverse program (its fragment stage declares uIxStopOp), ahead: asked for under svAheadDraw })
const RECORD = `(() => {
  const P = WebGL2RenderingContext.prototype, src = P.shaderSource, attach = P.attachShader, link = P.linkProgram;
  const text = new WeakMap(), stages = new WeakMap(), R = window.__peLinks = [];
  P.shaderSource = function (s, t) { text.set(s, t); return src.call(this, s, t); };
  P.attachShader = function (p, s) { if (!stages.has(p)) stages.set(p, []); stages.get(p).push(s); return attach.call(this, p, s); };
  P.linkProgram = function (p) {
    const lim = Error.stackTraceLimit; Error.stackTraceLimit = 100; const st = String(new Error().stack); Error.stackTraceLimit = lim;
    R.push({ inv: (stages.get(p) || []).some((s) => /\\buIxStopOp\\b/.test(text.get(s) || '')), ahead: /\\bsvAheadDraw\\b/.test(st) });
    return link.call(this, p);
  };
})();`;
const SHAPES = [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }];
const EXPSIN = (staged) => ({ v3: true, v4: true, nextId: 50, focus: 0, sheets: false, steps: [{ type: 'custom', params: { expr: 'exp(sin(z))', cut: 180 }, on: true }],
  shapes: SHAPES.concat(staged ? [{ id: 's2', kind: 'disc', c: [0.5, 0.5], r: 0.3, ci: 1, visible: true, stage: 1 }] : []) });
const SINLOG = { v3: true, v4: true, nextId: 50, focus: 0, sheets: false, steps: [{ type: 'custom', params: { expr: 'sin(log(z))', cut: 180 }, on: true }],
  shapes: [{ id: 's1', kind: 'disc', c: [1.5, 0.5], r: 0.4, ci: 0, visible: true }] };
const STEPS = (...steps) => ({ v3: true, v4: true, nextId: 50, focus: 0, sheets: false, steps: steps.map((s) => Object.assign({ on: true }, s)), shapes: SINLOG.shapes });
const CUSTOM = (expr) => ({ type: 'custom', params: { expr, cut: 180 } });
const RECIP = STEPS({ type: 'pown', params: { n: -1 } }), POW15 = STEPS(CUSTOM('exp(z^(-1.5))')), CHAIN = STEPS(CUSTOM('exp(sin(z))'), CUSTOM('sin(log(z))'));
const LOG = STEPS({ type: 'log', params: {} }), LOGSIN = STEPS({ type: 'log', params: {} }, CUSTOM('sin(log(z))'));
const SQ = STEPS({ type: 'pown', params: { n: 2 } }), LOGSQ = STEPS(CUSTOM('log(z^2)'));
const CUBE3LOG = STEPS(Object.assign(CUSTOM('z^3+0.3'), { repeat: { n: 3, len: 1 } }), { type: 'log', params: {} });
// [the leg's name, its saved state, whether its probe must end done]
const PROBES = [['exp(sin z)', EXPSIN(false), true], ['exp(sin z) with a disc staged on plane 1', EXPSIN(true), false], ['sin(log z)', SINLOG, true],
  ['1/z at the slower speed', Object.assign({ sv: { speed: 'slower' } }, RECIP), true], ['exp(z^(-1.5))', POW15, true]];
// [the leg's name, its saved state, the plane at rest, the place of the thread, the warm-up's glides there ([b, u] each, in
// order; null: not checked), what the place must draw (LOOK's: a glide frame, plane 1 at rest past the colour plane 0,
// or plane 1 as the colour plane, no glide frame), a glide [b, u] that must be one of the warm-up's (or none)]: a frame at
// a part's end put there, as a probe's N >> 1 lands, the glide back's first frames, a place in the last 1e-6 of a glide
// and places either side of where that stretch begins, and a place whose program an earlier place's frame does not draw
const FRAMES = [['sin(log z) at the end of log\'s part', SINLOG, 0, 0.5, null, 'glide'], ['1/z at its phase switch', RECIP, 0, 0.5, null, 'glide'],
  ['exp(sin z), sin(log z): the glide back, in exp\'s part', CHAIN, 1, 0.9, [[2, 0.25], [2, 0.75], [1, 0.25], [1, 0.75]], 'glide'],
  ['log, sin(log z): the glide on, at the end of log\'s part', LOGSIN, 1, 1.5, [[2, 0.25], [2, 0.75], [1, 0.25], [2, 0.5]], 'glide'],
  ['log, 5e-7 below plane 1, the colour plane', LOG, 0, 1 - 5e-7, null, 'colour'], ['log, 5e-7 below plane 1, past the colour plane 0', LOG, 0, 1 - 5e-7, null, 'rest'],
  ['log, 2e-6 below plane 1', LOG, 0, 1 - 2e-6, null, 'glide'], ['z^2, 1e-6 below plane 1', SQ, 0, 1 - 1e-6, null, 'glide'],
  ['z^2, 5e-7 below plane 1', SQ, 0, 1 - 5e-7, null, 'glide'], ['log(z^2), 4e-7 below plane 1 (its last part\'s own end form)', LOGSQ, 0, 1 - 4e-7, null, 'colour'],
  ['log(z^2), 6e-7 below plane 1', LOGSQ, 0, 1 - 6e-7, null, 'glide'], ['log(z^2), 1e-6 below plane 1', LOGSQ, 0, 1 - 1e-6, null, 'glide'],
  ['(z^3 + 0.3) × 3, log: the glide on, at 0.75', CUBE3LOG, 1, 1.75, null, 'glide', [2, 0.75]]];
const GLIDE = '(() => { const g = __cmwSteps().glide; return g && { u: g.u, path: g.path, ops: g.ops }; })()';
const GLOBE = '(() => { const g = __cmwSvGlobe(0, 0); return { u: g.u, path: g.path }; })()';
const frac = (x) => x - Math.floor(x);
// what a place x must draw: at, the record read (the glide frame's {u, path}, or the plane at rest's {a, path}); there,
// the page's test of it (g) once drawn, or null to wait for the panes to settle (no program compiling); drawn, the same
// test here; what, the row's words
const LOOK = {
  glide: { at: GLIDE, there: (x) => `Math.abs(g.u - ${frac(x)}) < 1e-12 && g.path === 'inverse'`, drawn: (g, x) => !!g && Math.abs(g.u - frac(x)) < 1e-12 && g.path === 'inverse', what: (x) => `the frame at x = ${x} is the inverse pass's (control)` },
  rest: { at: '__cmwSteps().rest', there: (x) => `g.a === ${Math.ceil(x)} && g.path === 'inverse'`, drawn: (g, x) => !!g && g.a === Math.ceil(x) && g.path === 'inverse', what: (x) => `the place x = ${x} is drawn as plane ${Math.ceil(x)} at rest, by the inverse pass` },
  colour: { at: GLIDE, there: null, drawn: (g, x) => !g || Math.abs(g.u - frac(x)) > 1e-12, what: (x) => `the place x = ${x} draws no glide frame (plane ${Math.ceil(x)} at rest)` },
};
// the warm-up at rest done, the thread put at x: the place draws what look says (LOOK's) and makes no inverse program
// the warm-up did not. Its result: the warm-up's glides, [b, u] each
const frameLeg = async (tag, x, look) => {
  const warm = await settled({ only: true, max: WARM_MS, until: WARMED });
  const jobs = await ev('__cmwSteps().invGlides'), before = await ev(INV);
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  const drawn = await settled(look.there ? { only: true, max: WAIT_MS, until: `(() => { const g = ${look.at}; return !!g && ${look.there(x)} && GLR.pendingLinks === 0; })()` } : { max: WAIT_MS, until: 'GLR.pendingLinks === 0' });
  const g = await ev(look.at), made = (await ev(INV)).filter((p) => !before.includes(p));
  info[tag] = { warm, jobs, drawn, g, before: before.length, made };
  ok(`${tag}: warmed up, and ${look.what(x)}`, warm.ok && drawn.ok && look.drawn(g, x), { warm, drawn, g });
  ok(`${tag}: the place x = ${x} makes no inverse program the warm-up did not`, before.length > 0 && made.length === 0, { before: before.length, made });
  return jobs;
};
const { lateLinksSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
const inj = await send('Page.addScriptToEvaluateOnNewDocument', { source: lateLinksSource(LINK_MS) + '\n' + RECORD });
try {
  await view(1200, 800, false, false);
  ok(`${DEF_EX}: the example is found`, names.indexOf(DEF_EX) >= 0, names.length);
  await go(`${BASE}/test.html?ns=pe${Date.now()}&lang=en&view=steps`);
  await settled({ only: true, max: LOAD_MS, until: UP });
  await ev(`__cmwExample(${names.indexOf(DEF_EX)}), 1`);
  await adopted();
  for (const surf of ['sphere', 'plane']) {
    const tag = `${DEF_EX}, ${surf === 'sphere' ? 'the globe' : 'the plane'}, Inside regions`;
    await ev(`__cmwSteps({ surf: '${surf}', scope: 'in', gate: false, go: 0, now: true }), 1`);
    await frameLeg(tag, U0, surf === 'sphere' ? Object.assign({}, LOOK.glide, { at: GLOBE }) : LOOK.glide);
    await ev('__cmwSteps({ go: 0, now: true }), 1');
  }
  for (const [name, state, plane, x, want, look, has] of FRAMES) {
    const tag = `${name}, the plane, Inside regions`;
    await loadView('steps', `pf${FRAMES.findIndex((f) => f[0] === name)}${Date.now()}`, state);
    await settled({ only: true, max: LOAD_MS, until: UP });
    await ev(`__cmwSteps({ surf: 'plane', scope: 'in', gate: false, ${look === 'rest' ? 'T: 0, ' : ''}go: ${plane}, now: true }), 1`);
    const jobs = await frameLeg(tag, x, LOOK[look]);
    if (want) ok(`${tag}: the warm-up's glides at rest on plane ${plane} are ${JSON.stringify(want)}`, !!jobs && jobs.length === want.length && want.every(([b, u], i) => jobs[i][0] === b && Math.abs(jobs[i][1] - u) < 1e-12), jobs);
    if (has) ok(`${tag}: ${JSON.stringify(has)} is one of the warm-up's glides at rest on plane ${plane}`, !!jobs && jobs.some(([b, u]) => b === has[0] && Math.abs(u - has[1]) < 1e-12), jobs);
  }
  for (const [name, state, done] of PROBES) {
    const tag = `${name}, the plane, Inside regions`;
    await loadView('steps', `pe${PROBES.findIndex((x) => x[0] === name)}${Date.now()}`, state);
    await settled({ only: true, max: LOAD_MS, until: UP });
    await ev(`__cmwSteps({ surf: 'plane', scope: 'in', gate: false, go: 0, now: true }), 1`);
    const warm = await settled({ only: true, max: WARM_MS, until: WARMED });
    await ev('__cmwSteps({ ahead: { pre: false }, go: 1 }), 1');
    const landed = await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().x === 1' });
    const probed = await settled({ only: true, max: WARM_MS, until: '(() => { const p = __cmwSteps().aheadProbe; return !!p && p.state !== "waiting" && p.state !== "drawing"; })()' });
    const p = await ev('__cmwSteps().aheadProbe'), links = await ev('window.__peLinks.filter((l) => l.ahead)');
    info[tag] = { warm, landed, probed, probe: p, aheadLinks: links.length, aheadInverse: links.filter((l) => l.inv).length };
    // (the probe times its frames N >> 1, N >> 2 and 3N >> 2 in turn: N >> 1, at the end of the first part, is the first.
    // With the staged disc the frames of exp's part are not exact, so that probe gives up at its third, unless its first
    // frame alone takes longer than aheadWaitMs, which ends it there)
    ok(`${tag}: warmed up, landed on plane 1, and the render-ahead probe timed its frame at the end of the first part (control)`,
      warm.ok && landed.ok && probed.ok && !!p && p.frames >= 1 && (!done || p.state === 'done'), { warm, landed, probed, p });
    ok(`${tag}: the render-ahead probe's frames link no inverse program`, links.filter((l) => l.inv).length === 0, links);
  }
  const late = await ev('window.__lateLinks || null');
  ok('control: the links were late (links made, and status polls that found one not complete)', !!late && late.links > 0 && late.early > 0, late);
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
}
return { pass: fails.length === 0, fails, info };
