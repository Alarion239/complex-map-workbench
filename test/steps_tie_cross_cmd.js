// The sheet order's tie band at a key crossing with no fading poles (#3980; rvC 7908927791 (b)). The quarter turn
// z -> iz, then z^5 - 2z + 1: step 2's glide (its step's map has no pole, so none of the glide's points is a fading
// pole of F_1) parked at each case's u, Everywhere, on the plane, colour from z, alpha 1, the view centred on 0 at the
// case's px a unit. The picture is symmetric about the real axis, and the symmetry takes a root z to -conj(z), which
// keeps Im z: where two sheets' keys differ by less than the band, the tie rule (the larger Im z, then the larger Re z)
// puts the same partner in front on both sides of the axis, so the rows next to it swap in a block mirrored about it
// (test/lib/tie_axis_kit.js's count()). (With an exact conjugate pair, as z^5 - 2z + 1 alone, the rule moves the
// boundary a row instead, which the count does not read as a swap.) The pane draws its colour layer alone
// (__cmwSteps({ bare: true })): the grid's real axis would cover the rows next to the axis. At each case:
// - the frame is the inverse pass's, of step 2's glide;
// - at least MIN_COLS columns about the axis are read, and at least one swaps (the control: the float64 rows' sample is
//   not empty);
// - the swaps are bounded: each swapped column swaps one block mirrored about the axis, at most the cap's share of the
//   columns read swap, and at most its count of them swap more than 2 rows each side (llvmpipe's counts: judged
//   there, listed in noCheck elsewhere);
// - in the swapped columns the float64 order (the kit's f64(): Inverse.order of the roots the glide's H gives each
//   row's point) puts the same side in front as the frame in all 11 rows;
// - must-fail: the float64 order with the band at 0 (the key alone) puts another side in front than the frame in some
//   row of the swapped columns, so the frame's swaps are the band's.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info, noCheck }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { count, f64 } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'tie_axis_kit.js'), 'utf8'));
const { DRAWN } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
// (u of step 2's glide, the view's scale (px a unit) and the cap: the share of the columns read that may swap and the
// count that may swap more than 2 rows each side, each max(L + 2 SD, 2 L) of six runs' readings L on llvmpipe (rvC
// 7922171775): u 0.26, 27 of 416 columns swapped, 3 of them more than 2 rows; u 0.3, 46 of 415, 7 of them; the same in
// all six, SD 0. No switch widens the inverse pass's band (IX_ORDER_D is the program's constant): the caps rest on the
// float64 row, which pins each sampled column to the band's own answer. With the band 4 times as wide (both constants,
// a local build) u 0.26 swaps 225 of 415 columns, 15 of them wide (4.2 and 2.5 x the caps); u 0.3 has 31 wide (2.2 x)
// but swaps 31 columns, under its share cap, as the wider band joins the swaps into wider blocks)
const CASES = [[0.26, 360, { share: 0.13, wide: 6 }], [0.3, 360, { share: 0.23, wide: 14 }]];
const MIN_COLS = 100;              // the columns each case must read
const GLIDE_WAIT = 120000;         // ms
const QUARTER = { type: 'mobius', params: { a: 'i', b: '0', c: '0', d: '1' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };

await view(1200, 800, false, false);
const STATE = { alpha: 1, shapes: [], steps: [QUARTER, P5], srcView: { cx: 0, cy: 0, s: CASES[0][1] } };
await loadView('steps', 'tiecross' + Date.now(), STATE, { lang: 'en' });
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
await adopted();
await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSteps({ bare: true }), 1`);
await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
await ev('__cmwSteps({ T: 0 })'); await settled({});
// (the counts are llvmpipe's, the reference renderer's: the caps gate there, and elsewhere their rows are listed in
// noCheck, ci/browser_no_check.js, with the renderer)
const renderer = info.renderer = await ev(`(() => {
  const g = document.createElement('canvas').getContext('webgl2'), d = g && g.getExtension('WEBGL_debug_renderer_info');
  return g ? String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : '';
})()`);
const ref = /llvmpipe/.test(renderer), noCheck = [];
for (const [u, s, cap] of CASES) {
  const at = `u ${u.toFixed(2)}, scale ${s}`;
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }), 1`); await settled({});
  await ev(`__cmwSteps({ span: null, order: 'step', park: ${1 + u} }), 1`);
  await settled({ max: GLIDE_WAIT, until: DRAWN });
  const g = await ev('(() => { const g = __cmwSteps().glide; return g && { path: g.path, b: g.b, u: g.u }; })()');
  ok(`${at}: the frame is the inverse pass's, of step 2's glide`, !!g && g.path === 'inverse' && g.b === 2, g);
  const r = info[at] = await count();
  const tally = { cols: r.cols, skipped: r.skipped, swapped: r.swapped, odd: r.odd, oddCols: r.oddCols, wide: r.wide, maxK: r.maxK };
  ok(`${at}: the columns about the axis are read (at least ${MIN_COLS})`, r.cols >= MIN_COLS, tally);
  ok(`${at}: control: at least one column swaps (the float64 order's sample is not empty)`, r.swapped >= 1 && r.ex.length >= 1, tally);
  ok(`${at}: every swapped column swaps one block mirrored about the axis`, r.odd === 0, tally);
  const capRows = [[`${at}: at most ${cap.share * 100} % of the columns read swap`, r.swapped <= cap.share * r.cols],
    [`${at}: at most ${cap.wide} columns swap more than 2 rows each side`, r.wide <= cap.wide]];
  for (const [name, pass] of capRows) {
    if (ref) ok(name, pass, tally);
    else noCheck.push(`${name} (the counts are llvmpipe's; ${renderer})`);
  }
  r.f64 = await f64(r.ex, r.y0);
  ok(`${at}: in the swapped columns the float64 order puts the same sheets in front as the frame, row by row`,
    r.f64.length > 0 && r.f64.every((q) => q.frame === q.f64), r.f64);
  r.f640 = await f64(r.ex, r.y0, true);
  ok(`${at}: must-fail: with the band at 0 the float64 order puts another sheet in front than the frame in some swapped column`,
    r.f640.length > 0 && r.f640.some((q) => q.frame !== q.f64), r.f640);
}
return { pass: fails.length === 0, fails, info, noCheck };
