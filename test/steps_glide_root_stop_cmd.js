// A root, then an additive step, Inside regions (#3443): the second glide of √z → exp and ∛z → sin walks, for a bounded
// shape, the second step's member line through the root's power prefix, and the prefix's stop ends it (Inverse.prepare's
// stopPow, InvPatterns.powStopSet and prefixStopLB: a ROOTPOW of real power > 0, #3209). Each chain of CHAINS (its root's
// cut 180°, branch 0), Inside regions, colour from z, the colour alone (bare), paths off, at its srcView s, the thread held
// at each x of its glide: √z then exp with a disc on plane z and a region on the last plane (the right pane's, pulled back:
// each region drawn with the stop, two a frame), the same with the disc alone, and ∛z then sin with the disc:
// - the walk ends at the power stop, not before it (no copy dropped): the frame drawn with the stop is the full walk's
//   (GLR.setPowStop(false)): no pixel more than DIFF_TOL apart (held_frames' compare; the two walks sum a pixel's members
//   in another order, a level or two apart);
// - at each x of the chain's REF_X, the frame drawn without other sheets' copies (__cmwSteps({ glideSheets: 1 }); Inside
//   regions there are none, the record's sheets 1) is the exact picture (held_frames' GI_REF, as steps_glide_inverse_cmd.js
//   grades it): at each sampled pixel w the roots of H_u(z) = w in the regions, from plane z's parked frame, at most
//   REF_OVER of at least REF_N pixels away from the colour lines more than 6 levels off in a channel. (Past u 0.5 the
//   right pane's region shows its preimages through exp's other periods too, z = (log w + 2 pi i k)^2, far off plane z's
//   canvas, where GI_REF's seeds find no root: there the full walk's frame is the check. ∛z then sin's record has no
//   sheet key, its whole plane's walk refused: sin is one to one on ∛ of the disc, so any key orders a pixel's points
//   alike);
// - controls: both frames are the inverse pass's, the first's pass data built with the power stop (GLR.powStops grows by
//   STOPS, one a region), the second's without it (it does not grow); the regions show (at least INK of the pane is not
//   the paper). Without #3209's ROOTPOW in the power prefix (InvPatterns.powPrefix taking IPOW alone) these controls are
//   red. A disc's member range is bounded and walked within its budget, so the stop ends a side only past a pixel's
//   covering members: a stop made to end every side at once leaves these frames as they are.
// - kept: ∛z then sin with a region on its last plane still draws the carried meshes, refused with inverse.js's reason
//   (the region pulled back through sin and ∛ is no bounded shape of plane z).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { GI_REF, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const REF_N = 300, REF_OVER = 0.002, INK = 0.01, INK_PAPER = 240, WAIT = 60000;
const REASON = 'unbounded shape through a non-affine prefix';
const S = (type, params = {}) => ({ type, params, on: true });
const ROOT = (n) => S('root', { n, cut: 180, k: 0 });
const DISC = { id: 's1', kind: 'disc', c: [2, 1], r: 1.5 }, LAST = { id: 's2', kind: 'disc', c: [2, 1], r: 1.5, stage: 2 };
// [name, steps, shapes (a disc on plane z; a region on plane 2), srcView s, the glide's places, REF_X, the power stops a
// frame]
const CHAINS = [
  ['√z then exp', [ROOT(2), S('exp')], [DISC, LAST], 60, [1.25, 1.5, 1.75], [1.25, 1.5], 2],
  ['√z then exp, the disc alone', [ROOT(2), S('exp')], [DISC], 60, [1.75], [1.75], 1],
  ['∛z then sin', [ROOT(3), S('sin')], [DISC], 240, [1.25, 1.5, 1.75], [1.25, 1.5, 1.75], 1],
];
// (the page's helpers: the left pane's pixels, its share that is not the paper, and GI_REF's exact picture)
const HELP = `window.__rs = window.__rs || {};
window.__giGrab = () => {
  const cv = document.querySelector('#canvasL'), c = document.createElement('canvas');
  c.width = cv.width; c.height = cv.height;
  const g = c.getContext('2d');
  g.drawImage(cv, 0, 0);
  return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
};
window.__rsInk = (F) => {
  let n = 0;
  const P = ${INK_PAPER};
  for (let i = 0; i < F.d.length; i += 4) if (!(F.d[i] > P && F.d[i + 1] > P && F.d[i + 2] > P)) n++;
  return n / (F.d.length / 4);
};
${GI_REF}
1`;
// (the glide's record, and GI_REF's exact picture of the frame shown against plane z's parked frame, with no-key's
// order where the record has no key)
const REC = `(g => g && { b: g.b, u: g.u, path: g.path, reason: g.reason || null, sheets: g.sheets,
  key: !!g.key })(__cmwSteps().glide)`;
const REF = `__giRef(window.__rs.p0, Object.assign(__giGrab(), {
  g: (g => Object.assign({}, g, { key: g.key || (() => 0) }))(__cmwSteps().glide) }), 6, 8)`;
const at = (x, glide) => `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${glide ? '!!__cmwSteps().glide && ' : ''}${DRAWN}`;
await view(1200, 800, false, false);
for (const [name, steps, shapes, sv, xs, REF_X, STOPS] of CHAINS) {
  await openSteps(PORT, steps, { shapes, srcView: { cx: 0, cy: 0, s: sv } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: 0, bare: true }); 1`);
  await ev(HELP);
  // (plane z's parked frame, the exact picture's colours)
  await ev('__cmwSteps({ park: 0 }); 1');
  ok(`${name}: parked on plane z and drawn`, (await settled({ max: WAIT, until: `__cmwSteps().x === 0 && ${DRAWN}` })).ok, null);
  ok(`${name}: plane z's parked frame is still`, await grab(name + ' P0'), null);
  await ev('window.__rs.p0 = __giGrab(), 1');
  for (const x of xs) {
    const here = `${name} at x ${x}`, r = info[here] = {};
    const ref = REF_X.includes(x);
    for (const [way, on, alone] of [['stop', true, 0], ['full', false, 0]].concat(ref ? [['alone', true, 1]] : [])) {
      await ev(`GLR.setPowStop(${on}); __cmwSteps({ glideSheets: ${alone} }); 1`);
      // (drawn again: a nudge of the thread and back)
      await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`);
      ok(`${here}, ${way}: held at x ${x + 1e-4} and drawn`, (await settled({ max: WAIT, until: at(x + 1e-4, true) })).ok, way);
      const n0 = await ev('GLR.powStops');
      await ev(`__cmwSteps({ x: ${x} }); 1`);
      ok(`${here}, ${way}: held at x ${x} and drawn`, (await settled({ max: WAIT, until: at(x, false) })).ok, way);
      ok(`${here}, ${way}: the frame is still`, await grab(here + way), way);
      r[way] = { g: await ev(REC), stops: (await ev('GLR.powStops')) - n0 };
      if (way === 'stop') r.ink = await ev('+__rsInk(__giGrab()).toFixed(4)');
      if (way === 'alone') r.ref = await ev(REF);
    }
    await ev('GLR.setPowStop(true); __cmwSteps({ glideSheets: 0 }); 1');
    r.cmp = await compare(here + 'stop', here + 'full');
    const same = !!r.cmp && Math.round(r.cmp.frac * r.cmp.px) === 0;
    ok(`${here}: the walk ends at the power stop: the frame is the full walk's (no pixel apart)`, same, r);
    const exact = !!r.ref && r.ref.n >= REF_N && r.ref.over <= REF_OVER;
    const tol = `> 6 levels off on at most ${REF_OVER * 100} % of at least ${REF_N} pixels`;
    if (ref) ok(`${here}: the frame is the exact picture (${tol})`, exact, r);
    const inv = ['stop', 'full'].every((w) => r[w].g && r[w].g.b === 2 && r[w].g.path === 'inverse');
    const stops = inv && r.stop.stops === STOPS && r.full.stops === 0;
    ok(`${here}: control: the frames are the inverse pass's, the first with ${STOPS} power stops, the second without`, stops, r);
    ok(`${here}: control: the regions show (at least ${INK * 100} % of the pane is not the paper)`, r.ink >= INK, r);
  }
}
// ---- kept: ∛z then sin with a region on its last plane ----
{
  const last = { id: 's2', kind: 'disc', c: [0.5, 0.3], r: 0.4, stage: 2 }, what = '∛z then sin, a region on plane 2';
  await openSteps(PORT, [ROOT(3), S('sin')], { shapes: [last], srcView: { cx: 0, cy: 0, s: 60 } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: 0, bare: true }); 1`);
  await ev('__cmwSteps({ x: 1.5 }); 1');
  ok(`${what}: held at x 1.5 and drawn`, (await settled({ max: WAIT, until: at(1.5, true) })).ok, null);
  const g = info[what] = await ev(REC);
  const kept = !!g && g.b === 2 && g.path === 'mesh' && g.reason === REASON;
  ok(`${what}: kept: the carried meshes, refused with inverse.js's reason`, kept, g);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
