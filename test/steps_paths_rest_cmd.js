// The steps view's deformation paths when a glide ends (#3775): the steps view draws paths only in motion or parked
// between two planes (svPathsSource is null on a plane at rest), so a selection that lands once the glide is over asks
// for no frame (06-deformation.js: src.current(), the source a frame drawn now draws, and its key); it is kept, and the
// next glide or park over the same planes draws from it. #3704's
// scene (sin ∘ sin at the desk, its glide 1.95 -> 2 ending in a hand-over fade), Paths on, on a page just opened:
// - R-a: the selections that land from the fade's first frame on (control: at least one, the glide's own, lands then)
//   ask for no frame: __cmwSteps().paths.asked is unchanged and quiet counts each of them;
// - R-c: the glide back to plane 1 (the same run of planes, [1, 2]) draws its paths from the kept selection: no choice
//   lands from the press until its PRESS_FRAMES-th frame drawn in motion, and that frame draws paths (heads > 0);
// - R-d: parked between planes 1 and 2 (x = KEPT_X), the same run, the paths are drawn from the kept selection: no
//   choice lands, and the frame draws paths;
// - R-b (control): parked between planes 0 and 1 (x = PARK_X), another run, where the paths are drawn, a selection that
//   lands asks for one frame (asked up by one per selection, none quiet).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const WAIT_MS = 120000, AFTER_MS = 2000, PRESS_FRAMES = 4, KEPT_X = 1.5, PARK_X = 0.5;
const SIN2 = [{ type: 'sin', params: {}, on: true }, { type: 'sin', params: {}, on: true }];
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
const PROBED = "(p => !p || (p.state !== 'waiting' && p.state !== 'drawing'))(__cmwSteps().aheadProbe)";
const HELD = '__cmwSteps().ready.ready && Math.abs(__cmwSteps().x - 1.95) < 1e-6';
const PATHS = '(({ on, chosen, asked, quiet, pending, heads }) => ({ on, chosen, asked, quiet, pending, heads }))'
  + '(__cmwSteps().paths)';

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
  ok('R-a: the paths selections that land from the fade\'s first frame on ask for no frame, each kept quiet (control: one '
    + 'lands then)',
  !!a && !!b && b.on && b.chosen > a.chosen && b.asked === a.asked && b.quiet - a.quiet === b.chosen - a.chosen, r);
}
// R-c: the glide back to plane 1 draws its paths from the kept selection
{
  await settled({ max: WAIT_MS, until: READY });
  await ev(`(() => {
    const P = window.__pc = { on: true, p0: ${PATHS}, frames: 0, at: null };
    const b = GLR.begin;
    GLR.begin = function () {
      if ((new Error().stack || '').includes('renderLeft') && __cmwSteps().moving) P.frames++;
      return b.apply(this, arguments); };
    const tick = () => {
      if (P.frames >= ${PRESS_FRAMES} && !P.at) { P.at = ${PATHS}; P.on = false; GLR.begin = b; return; }
      if (P.on) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    __cmwSteps({ go: 1 });
    return 1; })()`);
  await settled({ max: WAIT_MS, only: true, panes: false, until: '!window.__pc.on' });
  const r = info.press = await ev('({ p0: __pc.p0, at: __pc.at, frames: __pc.frames })');
  ok(`R-c: the glide back to plane 1 draws its paths from the kept selection (no choice lands from the press to its `
    + `${PRESS_FRAMES}th frame in motion, which draws paths)`, !!r.at && r.at.chosen === r.p0.chosen && r.at.heads > 0, r);
  await settled({ max: WAIT_MS, until: READY });
}
// R-d: parked over the kept selection's run, its paths drawn from it
{
  const p0 = await ev(PATHS);
  await ev(`__cmwSteps({ x: ${KEPT_X} }); 1`);
  await settled({ max: WAIT_MS, until: `${READY} && !__cmwSteps().paths.pending` });
  const p1 = info.kept = Object.assign({ p0 }, await ev(PATHS));
  ok(`R-d: parked over the kept selection's run (x ${KEPT_X}), the paths are drawn from it (no choice lands)`,
    p1.chosen === p0.chosen && p1.heads > 0, p1);
}
// R-b (control): parked between planes 0 and 1, another run, a selection that lands asks for a frame
{
  const p0 = await ev(PATHS);
  await ev(`__cmwSteps({ x: ${PARK_X} }); 1`);
  await settled({ max: WAIT_MS, until: `${READY} && __cmwSteps().paths.chosen > ${p0.chosen} && !__cmwSteps().paths.pending` });
  const p1 = info.parked = Object.assign({ p0 }, await ev(PATHS));
  ok(`R-b (control): parked between planes (x ${PARK_X}), where the paths are drawn, each selection that lands asks for a `
    + 'frame', p1.chosen > p0.chosen && p1.asked - p0.asked === p1.chosen - p0.chosen && p1.quiet === p0.quiet, p1);
}
return { pass: fails.length === 0, fails, info };
