// The steps view's Landscape glide draws its carried grids refined on the move, as at rest (#2985): the default page (z,
// exp, Möbius, opacity 85 %) on the Landscape, Everywhere, at the scene's scale, zoomed in four times and out four times:
// - a glide's frame on the move (its clock held: performance.now, as steps_land_glide_cmd's) at x is refined
//   (__cmwLandRf's grids) and is the frame parked at x at rest, once its refinement has landed, but for a mean of at
//   most MOVE_MAX (held_frames' compare: each pixel's largest channel difference, 0..255, over the pane). Unrefined, the
//   far sheet's copy behind the funnel is an octagon of shards zoomed in (x 0.5), and partway through the Möbius step
//   (x 1.3) most of that copy is missing at the scene's scale and the box's cells about the pole are triangles zoomed
//   out, all of which the frame at rest draws refined;
// - the glide's last frame on the move (u 0.999) is its first frame at rest on w₁ but for at most ARRIVE_MAX;
// - the control: the parked frame drawn unrefined (GLR._lw.noCarryRf) is apart from the refined one by more than
//   MOVE_MAX at some place each, so the measure sees the refinement.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// (unrefined against refined at rest, measured on lavapipe: zoomed in 0.39 at x 0.5 and 0.70 at x 1.3, the arrival 0.59;
// at the scene's scale 2.94 at x 1.3; zoomed out 0.51. Refined on the move: 0 at each)
const MOVE_MAX = 0.05, ARRIVE_MAX = 0.05;
// the views (the scene's scale times f) and the places: x in (0, 1) the glide z -> w₁, in (1, 2) the Möbius step
const VIEWS = [['x4', 4, [0.5, 1.3]], ['x1', 1, [1.3]], ['x1/4', 0.25, [1.3]]];
const WAIT = 120000;                                                 // ms
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const REFINED = `!__cmwLandRf().pending && Object.keys(__cmwLandRf().grids).length > 0`;
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const open = async (f) => {
  await openSteps(PORT, STEPS, { shapes: SHAPES, alpha: 0.85, srcView: { cx: 0, cy: 0, s: 52 * f } });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await wordsOff();
};
// (the glide's clock held from here on; let go: put back)
const hold = () => ev(`(() => { if (!window.__realNow) window.__realNow = performance.now.bind(performance); window.__clk = window.__realNow(); performance.now = () => window.__clk; return 1; })()`);
const letGo = () => ev('(() => { if (window.__realNow) performance.now = window.__realNow; return 1; })()');
const rf = () => ev('(() => { const r = __cmwLandRf(); return { pending: r.pending, grids: Object.keys(r.grids) }; })()');
// the glide from plane b to b + 1 with its clock held where the thread is at b + u (the clock's share bisected: the glide
// eases in and out): { x }
const glideAt = async (b, u) => {
  await ev(`__cmwSteps({ go: ${b}, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await hold();
  await ev(`__cmwSteps({ go: ${b + 1} }); 1`);
  await ev(rAF2);
  const A = await ev('__cmwSteps().anim');
  let lo = 0, hi = 1;
  for (let i = 0; i < 9; i++) {
    const k = (lo + hi) / 2;
    if (await ev(`(async () => { window.__clk = ${A.t0} + ${A.ms} * ${k}; await ${rAF2}; return __cmwSteps().x; })()`) < b + u) lo = k; else hi = k;
  }
  await ev(`window.__clk = ${A.t0} + ${A.ms} * ${(lo + hi) / 2}; 1`);
  // (the clock held, the glide's animation runs on: settled() would wait it out, so the links are waited for frame by frame)
  for (let t = 0; t < WAIT / 100 && !(await ev(`(async () => { await ${rAF2}; return GLR.pendingLinks === 0 && ${DRAWN}; })()`)); t++) await sleep(100);
  await ev(`await ${rAF2}; 1`);
  return { x: await ev('__cmwSteps().x') };
};
// the thread parked at x at rest, its refinement landed (or, unrefined, the frame drawn with GLR._lw.noCarryRf)
const parked = async (x, tag, unrefined = false) => {
  await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: ${unrefined} }); __cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && GLR.pendingLinks === 0 && ${DRAWN}${unrefined ? '' : ' && ' + REFINED}` });
  await grab(tag);
  await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: false }); 1`);
};

for (const [tag, f, xs] of VIEWS) {
  await open(f);
  const control = [];
  for (const x0 of xs) {
    const { x } = await glideAt(Math.floor(x0), x0 - Math.floor(x0));
    await grab('M');
    const onMove = await rf();
    await letGo();
    await ev(`__cmwSteps({ go: 0, now: true }); 1`);
    await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
    await parked(x, 'R');
    await parked(x, 'U', true);
    const d = await compare('M', 'R'), c = await compare('U', 'R');
    info[`${tag} x ${x0}`] = { x, onMove, mean: d && d.mean, frac: d && d.frac, unrefined: c && c.mean };
    control.push(c ? c.mean : 0);
    ok(`${tag}, the glide on the move at x ${x0}: its frame is refined`, onMove.grids.includes('box'), onMove);
    ok(`${tag}, the glide on the move at x ${x0}: its frame is the frame parked there at rest but for a mean of at most ${MOVE_MAX}`, !!d && d.mean <= MOVE_MAX, info[`${tag} x ${x0}`]);
  }
  ok(`${tag} (control): unrefined, the parked frame is apart from the refined one by more than ${MOVE_MAX} at some place`, control.some((m) => m > MOVE_MAX), control);
  if (f === 4) {
    // (the arrival: the glide z -> w₁ played to u 0.999 with its clock held, then let go to its end)
    await ev(`__cmwSteps({ go: 0, now: true }); 1`);
    await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
    await hold();
    await ev(`__cmwSteps({ go: 1 }); 1`);
    await ev(rAF2);
    const A = await ev('__cmwSteps().anim');
    for (const k of [0.6, 0.9, 0.999]) { await ev(`window.__clk = ${A.t0 + A.ms * k}; 1`); await ev(`await ${rAF2}; 1`); }
    await grab('last');
    await letGo();
    await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN} && ${REFINED}` });
    await grab('first');
    const a = info[`${tag} arrival`] = await compare('last', 'first');
    ok(`${tag}: the glide's last frame on the move is its first frame at rest on w₁ but for a mean of at most ${ARRIVE_MAX}`, !!a && a.mean <= ARRIVE_MAX, a);
  }
}

const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
