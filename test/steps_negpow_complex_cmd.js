// The steps view's glide of a complex exponent with a negative real part (z^(-1/2 + i/2)) takes the two phases a real negative
// exponent takes: z^(1 + (-a - 1) 2t) for t < 1/2, then the Möbius arc to 1/w on z^-a, so no frame folds the plane onto a ring.
// The one-phase exponent 1 + (a - 1) t has real part 0 at u = 1/(1 - Re a) = 2/3, where its map z^(i y) takes every point
// to the ring e^(-y pi) <= |w| <= e^(y pi): the frame's colour covers that ring alone.
// In the plane and the Landscape, the plane z glides to the step's plane (w1), coloured from z (T = 0). (The sphere is left out:
// the ring from e^(-pi/3) to e^(pi/3) is a broad band of it, so a frame folded onto that ring still colours most of the
// sphere's pixels, and the coverage measure cannot tell it from a whole frame.)
// - at each u of U_ROW (about 2/3) the frame's coloured pixels are at least COVER_MIN of parked w1's;
// - control: with __svCarryProbe set to the powOnePhase preset (the one-phase exponent) the same row has a frame under
//   COVER_MIN, in each view.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, results}.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const COVER_MIN = 0.5;
const U_ROW = [0.6, 0.65, 2 / 3, 0.68, 0.7];
const VIEWS = ['plane', 'land'];
const STEP = { type: 'powa', params: { alpha: '-0.5+0.5i', cut: 180, k: 0 }, on: true };
const quiet = () => settled({ max: 60000, until: '__cmwSteps().ready.ready' });
const { grab, coloured: colouredN } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'frame_compare.js'), 'utf8'));
await view(1200, 800, false, false);
const ns = 'npc' + Date.now();
await seed(ns, { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, rightMode: 'image', shapes: [{ id: 'd1', kind: 'disc', c: [0, 0], r: 0.5, ci: 0, visible: true }], steps: [STEP] });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR` });
R.twoPhase = await ev('Funcs.twoPhaseNeg(CX.C(-0.5, 0.5))');
const park = async (x) => { await ev(`__cmwSteps({ park: ${x} }); 1`); await quiet(); };
// one view's row: parked w1's coloured pixels, then each u's share of them; probe: a __svCarryProbeSettings name or null
const row = async (v, probe) => {
  await ev(`__svCarryProbe = ${probe ? `__svCarryProbeSettings.${probe}` : 'null'}; __cmwSteps({ go: 1, now: true, surf: '${v}', scope: 'all', T: 0 }); 1`); await quiet();
  await grab('p1'); const ref = await colouredN('p1');
  const shares = {}, low = [];
  for (const u of U_ROW) {
    await ev(`__cmwSteps({ go: 0, now: true }); 1`); await quiet();
    await park(u); await grab('u');
    const s = ref > 0 ? (await colouredN('u')) / ref : 0;
    shares[+u.toFixed(4)] = +s.toFixed(3);
    if (!(s >= COVER_MIN)) low.push(+u.toFixed(4));
  }
  return { ref, shares, low };
};
ok('z^(-1/2 + i/2): the step glides in two phases', R.twoPhase === true, R.twoPhase);
for (const v of VIEWS) {
  const c = R[v + ' onePhase'] = await row(v, 'powOnePhase');
  ok(`${v}: control, the one-phase exponent folds a frame near u = 2/3 onto a ring (coloured under ${COVER_MIN} of parked w1's)`, c.ref > 0 && c.low.length > 0, c);
  await ev('__svCarryProbe = null; 1');
  const r = R[v] = await row(v, null);
  ok(`${v}: no frame near u = 2/3 is folded onto a ring (coloured pixels >= ${COVER_MIN} of parked w1's at every u of the row)`, r.ref > 0 && r.low.length === 0, r);
}
await ev('__svCarryProbe = null; 1');
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, results: R };
