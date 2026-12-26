// The Landscape's patches chosen again at rest after a glide (#3899, the decision on #3688): the carried grid's pole patches a
// glide arrives with are the ones its first held frames picked (the following of the last frame's poles keeps their slots, svLandNearest),
// so the picture at rest depended on the path the glide took, and the first camera change after it, a new key at rest that chooses the
// nearest poles, swapped them in one frame. Now the arrival keeps the glide's patches, the search a new key at rest makes runs in idle
// slices (svLandFresh), the poles are chosen from it as a new key's are (svLandRepick), and where that choice differs the new frame fades
// in over SV_LAND_FADE_MS (svLandFade), which an input or a Play press ends at once.
// Scene: the gallery's example 24 (Newton's method for z^3 - 1) at 1200 x 800, Landscape, scope 'all', surf 'land', T 0, plane 1,
// a fresh page for each path (the memo a page keeps would carry one path's patches into the next). Arrival paths:
// - A: the rail scrub held at x 0.95 and 0.99, let go, then plane 1 (`go: 1, now: true`);
// - B: held at 0.85, 0.9, 0.93, 0.95, 0.97 and 0.99, then plane 1;
// - C: held at 0.3, 0.6 and 0.9 (the usual glide's frames), then plane 1;
// - D: plane 1 at once from plane 0 (`go: 1, now: true`): a new key at rest, the picture a reload or a shared link draws.
// Each is read once its search at rest and its fade have ended (__cmwLandPoleState: pending, fading).
// Rows (at the device pixel ratio the run sets, the kit's CMW_DPR: 1 and 3, ci/browser_suites.js):
// - rest: the patches of A, B and C (the first SV_PATCHES of __cmwLandCarry's polar, in their order, the order they are drawn in) are
//   D's, within MATCH (red on the base: A, B and C keep the glide's), and their pictures are D's but for at most REST_PX[dpr] pixels
//   more than DIFF_TOL apart (the AA tolerance; red on the base: hundreds to thousands of px, see the PR);
// - camera: the first camera change after the arrival (the source view zoomed by ZOOM about its centre, a new key at rest, which
//   chooses the nearest poles) has no step of its own: the patches on either side of it are D's on either side of the same change (red
//   on the base: the glide's patches before it, D's after), and the frame after it is D's but for at most REST_PX[dpr] pixels;
// - fade: where the choice at rest differs from the glide's (A, B, C) one fade ran: its first step shows the kept frame whole (alpha 1), the
//   alpha falls in steps of at most FADE_STEP (SV_REST_FADE_STEP_MS of SV_LAND_FADE_MS) to 0, and it ended, not cut;
// - agree: where they agree (F: two poles 2.2 apart, 1 / ((z + 1.1) (z - 1.1)), path C: every frame of the glide finds both, nearest
//   first) the search at rest ended (picks 1) with no fade, the arrival asked for no more frames than with the repick held off
//   (`landRepick: false`, F0: no extra draw), and F's picture is F0's pixel for pixel; the control: F0 made no search at rest;
// - press: path C, plane 0 again and path C again on one page (E: warm, and the second glide's choice differs again), a Play press (K, a
//   real key) while that fade is under way ends it (its record's cut, not end, read on the first frame off plane 1) and the glide
//   starts; the same page with the second arrival's repick held off (E0), pressed as long after its arrival, is the pair's other half.
//   Timing (reported, ci/browser_suites.js TIMING; a new row, #3899): the ms from the press to the first frame off plane 1, the fade's no
//   more than PRESS_MS over E0's.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold, grab, keep, compareKept, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const SV_PATCHES = 4, MATCH = 1e-3, ZOOM = 0.9, FADE_STEP = 33 / 200 + 1e-3, PRESS_MS = 75, FADE_MS_MAX = 400;
// (pixels more than DIFF_TOL apart between two paths' rest frames: llvmpipe 1.4.318, #3899's runs at the head: see the PR)
const REST_PX = { 1: 40, 3: 160 };
const PATHS = { A: [0.95, 0.99], B: [0.85, 0.9, 0.93, 0.95, 0.97, 0.99], C: [0.3, 0.6, 0.9], D: null };
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= MATCH * (1 + Math.hypot(b[0], b[1]));
const sameSeq = (a, b) => a.length === b.length && a.every((p, i) => near(p, b[i]));
const polar = async () => (await evJson('JSON.stringify(((__cmwLandCarry() || {}).polar || []).slice(0, 4).map((p) => [p[0], p[1]]))'));
const state = async () => { const s = await evJson('JSON.stringify(__cmwLandPoleState())'); delete s.pool; return s; };
const QUIET = `!__cmwSteps().moving && __cmwSvX() === 1 && ${UNHELD} && !__cmwLandPoleState().pending && !__cmwLandPoleState().fading`;
// (steps: a chain of the page's own, in place of example 24)
const open = async (tag, repick = true, steps = null) => {
  const ns = `repick${tag}${Date.now()}`;
  await view(1200, 800, false, false);
  if (steps) await loadView('steps', ns, { shapes: [], steps, sheets: false, height: 'im' });
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  if (!steps) await ev('__cmwExample(24), 1');
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0' });
  await wordsOff();
  if (!repick) await ev('__cmwSteps({ landRepick: false }), 1');
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 0, now: true, clock: 0 }); 1`);
  await settled({ max: 60000 });
  await ev(rAF2);
};
// the arrival by path xs (null: D) once its search at rest has ended; o.during: a function run as soon as the fade has begun
const arrive = async (xs, o = {}) => {
  for (const x of xs || []) await hold(x);
  if (xs) await ev('window.__svScrubUp(), 1');
  await ev('window.__goT = performance.now(), __cmwSteps({ go: 1, now: true }), 1');
  if (o.during) return o.during();
  await settled({ max: 120000, until: QUIET });
  await ev(rAF2);
  return null;
};
const asks = async () => (await evJson('JSON.stringify(__cmwRenderQueued())')).asks;
const dpr = await ev('devicePixelRatio');
info.dpr = dpr;
info.drawnBy = await ev('(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g && g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ""; })()');
const bar = REST_PX[dpr];
ok(`the run's device pixel ratio has a bar (REST_PX: 1 and 3; got ${dpr})`, bar != null, dpr);
const runs = {};
// each path on its own page: its rest frame and patches, its search at rest and fade, then the first camera change
const run = async (tag, xs, repick = true, steps = null) => {
  await open(tag, repick, steps);
  const r = runs[tag] = {};
  const a0 = await asks();
  await arrive(xs);
  r.asks = (await asks()) - a0;
  r.polar = await polar();
  r.state = await state();
  r.grab = await grab(tag + '-rest');
  await keep(tag + '-rest');
  if (!repick) return r;
  const v = await evJson('JSON.stringify(__cmwFigureState().srcView)');
  await ev(`__cmwSet('srcView', { cx: ${v.cx}, cy: ${v.cy}, s: ${v.s * ZOOM} }), 1`);
  await settled({ max: 120000, until: QUIET });
  await ev(rAF2);
  r.zoomPolar = await polar();
  await grab(tag + '-zoom');
  await keep(tag + '-zoom');
  return r;
};
for (const tag of ['D', 'A', 'B', 'C']) await run(tag, PATHS[tag]);
// a Play press (K, a real key): the ms from it to the first frame off plane 1, and whether a fade was under way then
const pressAt = async (during) => {
  await ev(`(() => { window.__pressRec = null; const rec = { t0: 0, t1: 0, fade: null, trace: [] }; window.addEventListener('keydown', (e) => { if (rec.t0 || e.key.toLowerCase() !== 'k') return; rec.t0 = performance.now(); rec.fade = __cmwLandPoleState().fading; const tick = (t) => { const s = __cmwSteps(); if (rec.trace.length < 40) rec.trace.push([Math.round(performance.now() - rec.t0), s.gating, s.play, s.ready.ready]); if (Math.abs(s.x - 1) > 1e-6) { rec.t1 = performance.now(); rec.fadeAt = __cmwLandPoleState().fade; window.__pressRec = rec; return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }, { capture: true }); return 1; })()`);
  await key('k');
  await settled({ max: 60000, panes: false, until: '!!window.__pressRec' });
  const p = await evJson('JSON.stringify(window.__pressRec)');
  p.during = during;
  p.ms = p.t1 && p.t0 ? +(p.t1 - p.t0).toFixed(1) : null;
  await ev('__cmwSteps({ play: false }), 1');
  return p;
};
// a glide whose choice at rest is its own: two poles 2.2 apart, 1 / ((z + 1.1) (z - 1.1)), path C, with the repick (F) and held off (F0)
const TWIN = [{ type: 'custom', params: { expr: '\\frac{1}{(z+1.1)(z-1.1)}' }, on: true }];
await run('F', PATHS.C, true, TWIN);
await run('F0', PATHS.C, false, TWIN);
// the press pair, each on its own page, warm: path C, back to plane 0, then path C again (its glide's first held frame follows plane 1's
// patches, so the choice at rest differs from the glide's again); E pressed as soon as that fade has begun, E0 (the second arrival's
// repick held off) pressed as long after its arrival
const pressPage = async (tag, repick) => {
  await open(tag);
  await arrive(PATHS.C);
  await ev(`__cmwSteps({ go: 0, now: true }); 1`);
  await settled({ max: 120000, until: `!__cmwSteps().moving && ${UNHELD} && !__cmwLandPoleState().pending && !__cmwLandPoleState().fading` });
  if (!repick) await ev('__cmwSteps({ landRepick: false }), 1');
  const picks = (await state()).picks;
  return arrive(PATHS.C, {
    during: async () => {
      if (repick) {
        const r = await settled({ max: 120000, panes: false, until: `!!(__cmwLandPoleState().fading && __cmwLandPoleState().fade && __cmwLandPoleState().fade.t0) || (!__cmwSteps().moving && !__cmwLandPoleState().pending && __cmwLandPoleState().picks > ${picks})` });
        const s = await state();
        if (!s.fading) return { fadeSeen: false, wait: r, state: s };
      } else await ev(`new Promise((r) => setTimeout(r, Math.max(0, ${runs.E.press.after || 0} - (performance.now() - window.__goT))))`);
      const after = await ev('performance.now() - window.__goT');
      const p = await pressAt(repick);
      p.state = await state();
      p.fadeSeen = repick;
      p.after = after;
      return p;
    },
  });
};
runs.E = { press: await pressPage('E', true) };
runs.E0 = { press: await pressPage('E0', false) };
info.runs = runs;
const D = runs.D;
for (const tag of ['A', 'B', 'C']) {
  const r = runs[tag], rest = compareKept(tag + '-rest', 'D-rest'), zoom = compareKept(tag + '-zoom', 'D-zoom');
  r.rest = rest && { over: rest.over, apart: rest.apart, max: rest.max, shown: rest.shown };
  r.zoom = zoom && { over: zoom.over, apart: zoom.apart, max: zoom.max, shown: zoom.shown };
  ok(`rest ${tag}: the patches at rest are the ones plane 1 at once (D) has, in its order`, r.polar.length === SV_PATCHES && sameSeq(r.polar, D.polar), { got: r.polar, D: D.polar });
  ok(`rest ${tag}: the picture at rest is D's but for at most ${bar} px more than DIFF_TOL apart (dpr ${dpr})`, !!rest && rest.shown.every(Boolean) && rest.over <= bar, r.rest);
  ok(`camera ${tag}: the patches on either side of the first camera change after the arrival are D's on either side of it (no step of its own)`, r.zoomPolar.length === SV_PATCHES && sameSeq(r.polar, D.polar) && sameSeq(r.zoomPolar, D.zoomPolar), { rest: r.polar, zoom: r.zoomPolar, D: D.polar, Dzoom: D.zoomPolar });
  ok(`camera ${tag}: the frame after it is D's after the same change but for at most ${bar} px (dpr ${dpr})`, !!zoom && zoom.shown.every(Boolean) && zoom.over <= bar, r.zoom);
}
for (const tag of ['A', 'B', 'C']) {
  const s = runs[tag].state, f = s.fade, old = (f && f.old) || [];
  ok(`fade ${tag}: the choice at rest differs from the glide's, and one fade ran and ended (not cut)`, s.picks === 1 && s.fades === 1 && !!f && !!f.end && !f.cut, s);
  const ms = f && f.end ? +(f.end - f.t0 - (f.wait || 0)).toFixed(1) : null;
  ok(`fade ${tag}: its first step shows the kept frame whole, the alpha falls by at most ${FADE_STEP.toFixed(3)} a step, to 0`, old.length >= 2 && old[0] === 1 && old[old.length - 1] === 0 && old.every((a, i) => i === 0 || (a <= old[i - 1] && old[i - 1] - a <= FADE_STEP)), { old, at: f && f.at, ms, wait: f && f.wait });
  ok(`timing: fade ${tag}: its steps, from the first that is not the kept frame whole, take at most ${FADE_MS_MAX} ms`, ms != null && ms <= FADE_MS_MAX, { ms, wait: f && f.wait, at: f && f.at });
}
{
  const s = runs.F.state, same = compareKept('F-rest', 'F0-rest');
  runs.F.today = same && { over: same.over, apart: same.apart, max: same.max };
  ok('agree F: the choice at rest is the glide\'s: the search at rest ended with no fade', s.picks === 1 && s.fades === 0 && !s.fading, s);
  ok('agree F: and the arrival asked for no more frames than with the repick held off (no extra draw)', runs.F.asks <= runs.F0.asks, { asks: runs.F.asks, held: runs.F0.asks });
  ok('agree F: its picture is the one with the repick held off, pixel for pixel', !!same && same.shown.every(Boolean) && same.apart === 0, runs.F.today);
  ok('agree F: the control: with the repick held off no search at rest ran', runs.F0.state.picks === 0, runs.F0.state);
}
{
  const p = runs.E.press, rest = runs.E0.press, f = p.fadeAt;
  ok('press: path C\'s fade was under way at the press', !!p.fadeSeen && p.fade === true, p);
  ok('press: the Play press ended the fade (cut at or after the press, not ended), and the glide started', !!p.fadeSeen && !!f && f.cut >= p.t0 && !f.end && !!p.t1, p);
  ok('press: the control: the same press as long after the arrival with the repick held off started the glide, with no fade under way', !!rest.t1 && rest.fade === false, rest);
  ok(`timing: the press during the fade starts the glide no more than ${PRESS_MS} ms after the same press with no fade does`, p.ms != null && rest.ms != null && p.ms - rest.ms <= PRESS_MS, { fade: p.ms, rest: rest.ms, after: [p.after, rest.after] });
}
return { pass: fails.length === 0, fails, info };
