// The steps view's deformation paths when a glide ends (#3775): the steps view draws paths only in motion or parked
// between two planes (svPathsSource is null on a plane at rest), so a selection that lands where no frame draws it asks
// for no frame (06-deformation.js: src.current(), the source the next frame draws, and its key); it is kept, and a later
// glide or park over the same planes draws from it. #3704's scene (sin ∘ sin at the desk, its glide 1.95 -> 2 ending in
// a hand-over fade), Paths on, on a page just opened:
// - R-a: from the fade's first frame on, no selection asks for a frame (__cmwSteps().paths.asked unchanged; how many
//   land then, quiet, goes in info: it depends on when the glide's own lands);
// - R-c: the glide back to plane 1 (the same run of planes, [1, 2]) draws its paths from the kept selection: in its
//   frames in motion the paths' source is set and the selection on hand is that source's (__cmwSteps().paths: src,
//   ready), and no choice lands from the press until it is at rest;
// - R-a2: parked between planes 0 and 1 (x = PARK_X, a run with no selection kept) and placed on plane 0 in the task in
//   which its choice is first pending: the selection lands quiet, asking for no frame (control: it lands);
// - R-d: parked at PARK_X again, the paths are drawn from the selection kept then: the source is set, the selection on
//   hand is its, and no choice lands;
// - R-b (control): parked between planes 1 and 2 (x = OTHER_X), another run, where the paths are drawn, a selection that
//   lands asks for one frame (asked up by one per selection, none quiet).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const WAIT_MS = 120000, AFTER_MS = 2000, PARK_X = 0.5, OTHER_X = 1.5;
const SIN2 = [{ type: 'sin', params: {}, on: true }, { type: 'sin', params: {}, on: true }];
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
const PROBED = "(p => !p || (p.state !== 'waiting' && p.state !== 'drawing'))(__cmwSteps().aheadProbe)";
// (a held place: moving stays true, so the wait is for its frame's readiness)
const AT = (x) => `__cmwSteps().ready.ready && Math.abs(__cmwSteps().x - ${x}) < 1e-6`;
const HELD = AT(1.95);
const PATHS = '(({ on, chosen, asked, quiet, pending, ready, src }) => ({ on, chosen, asked, quiet, pending, ready, '
  + 'src: !!src }))(__cmwSteps().paths)';

await view(1200, 800, false, false);
await K.openChain({ ns: 'svpr' + Date.now(), steps: SIN2, shapes: [], srcView: { cx: 0, cy: 3, s: 120 }, w: 1200, h: 800,
  max: 60000 });
await ev(`__cmwSet('alpha', 0.85); __cmwSteps({ T: 0, go: 0, now: true }); 1`);
await settled({ max: WAIT_MS, until: READY });
await ev('__cmwSteps({ go: 2 }); 1');
await settled({ max: WAIT_MS, until: `${READY} && ${PROBED}` });
await ev('__cmwSteps({ x: 1.95 }); 1');
await settled({ max: WAIT_MS, until: HELD });
// R-a: the glide 1.95 -> 2, its paths' counts read each frame: at the fade's first frame and AFTER_MS after its end, with
// no paths job pending
{
  await ev(`(() => {
    const P = window.__pr = { on: true, atFade: null, end: null, last: null };
    let was = false;
    const tick = () => {
      const now = performance.now(), fading = !!(__cmwPaneStatus('L') || {}).fading, p = ${PATHS};
      if (fading && P.atFade == null) P.atFade = p;
      if (was && !fading && P.end == null) P.end = now;
      was = was || fading;
      if (P.end != null && now - P.end > ${AFTER_MS} && !p.pending) { P.last = p; P.on = false; }
      if (P.end != null && now - P.end > 60000) P.on = false;
      if (P.on) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    __cmwSteps({ go: 2 });
    return 1; })()`);
  await settled({ max: WAIT_MS, only: true, panes: false, until: '!window.__pr.on' });
  const r = info.rest = await ev('({ atFade: __pr.atFade, last: __pr.last })');
  const a = r.atFade, b = r.last;
  r.landed = b ? b.chosen - a.chosen : null;
  ok('R-a: from the fade\'s first frame on, no paths selection asks for a frame (each that lands is kept quiet)',
    !!a && !!b && b.on && b.asked === a.asked && b.quiet - a.quiet === b.chosen - a.chosen, r);
}
// R-c: the glide back to plane 1 draws its paths from the kept selection (each animation frame in motion read)
{
  await settled({ max: WAIT_MS, until: READY });
  await ev(`(() => {
    const P = window.__pc = { on: true, p0: ${PATHS}, moving: [], end: null, t: performance.now() };
    const tick = () => {
      const s = __cmwSteps();
      if (s.anim) P.moving.push(${PATHS});
      else if (P.moving.length) { P.end = ${PATHS}; P.on = false; return; }
      if (performance.now() - P.t > 60000) { P.on = false; return; }
      requestAnimationFrame(tick);
    };
    __cmwSteps({ go: 1 });
    requestAnimationFrame(tick);
    return 1; })()`);
  await settled({ max: WAIT_MS, only: true, panes: false, until: '!window.__pc.on' });
  const r = info.press = await ev('({ p0: __pc.p0, end: __pc.end, frames: __pc.moving.length, '
    + 'drawn: __pc.moving.filter((p) => p.src && p.ready).length, src: __pc.moving.filter((p) => p.src).length })');
  ok('R-c: the glide back to plane 1 draws its paths from the kept selection (in its frames in motion the source is set and '
    + 'the selection is its; no choice lands from the press to rest)',
  r.frames > 0 && r.src > 0 && r.drawn === r.src && !!r.end && r.end.chosen === r.p0.chosen, r);
  await settled({ max: WAIT_MS, until: READY });
}
// R-a2: parked on a run with no selection kept, placed on plane 0 in the task in which its choice is first pending
{
  await ev(`(() => {
    const P = window.__pa = { on: true, p0: ${PATHS}, at: null, t: performance.now() };
    const tick = () => {
      const p = __cmwSteps().paths;
      if (!P.at && p.pending) { P.at = ${PATHS}; __cmwSteps({ x: 0 }); }
      if (P.at && p.chosen > P.at.chosen && !p.pending) { P.end = ${PATHS}; P.on = false; return; }
      if (performance.now() - P.t > 60000) { P.on = false; return; }
      requestAnimationFrame(tick);
    };
    __cmwSteps({ x: ${PARK_X} });
    requestAnimationFrame(tick);
    return 1; })()`);
  await settled({ max: WAIT_MS, only: true, panes: false, until: '!window.__pa.on' });
  const r = info.placed = await ev('({ p0: __pa.p0, at: __pa.at, end: __pa.end || null })');
  ok(`R-a2: a selection asked for while parked (x ${PARK_X}) that lands once the thread is on plane 0 asks for no frame `
    + '(control: it lands)', !!r.at && !!r.end && r.end.chosen > r.at.chosen && r.end.asked === r.at.asked
    && r.end.quiet - r.at.quiet === r.end.chosen - r.at.chosen, r);
  await settled({ max: WAIT_MS, until: READY });
}
// R-d: parked on that run again, its paths drawn from the selection kept
{
  const p0 = await ev(PATHS);
  await ev(`__cmwSteps({ x: ${PARK_X} }); 1`);
  await settled({ max: WAIT_MS, until: `${AT(PARK_X)} && !__cmwSteps().paths.pending` });
  const p1 = info.kept = Object.assign({ p0 }, await ev(PATHS));
  ok(`R-d: parked on that run again (x ${PARK_X}), the paths are drawn from the selection kept (the source set, the `
    + 'selection its, no choice lands)', p1.src && p1.ready && p1.chosen === p0.chosen, p1);
}
// R-b (control): parked between planes 1 and 2, another run, a selection that lands asks for a frame
{
  const p0 = await ev(PATHS);
  await ev(`__cmwSteps({ x: ${OTHER_X} }); 1`);
  await settled({ max: WAIT_MS,
    until: `${AT(OTHER_X)} && __cmwSteps().paths.chosen > ${p0.chosen} && !__cmwSteps().paths.pending` });
  const p1 = info.parked = Object.assign({ p0 }, await ev(PATHS));
  ok(`R-b (control): parked between planes (x ${OTHER_X}), where the paths are drawn, each selection that lands asks for a `
    + 'frame', p1.chosen > p0.chosen && p1.asked - p0.asked === p1.chosen - p0.chosen && p1.quiet === p0.quiet, p1);
}
return { pass: fails.length === 0, fails, info };
