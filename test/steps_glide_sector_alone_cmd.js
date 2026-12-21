// A root's sector plan (InvPatterns.sectorSpec) drawn as one copy alone covers by its own share (#3512): a leaf of another
// copy's sector is no layer of it. Every copy walks the same members, each keeping its own sector's share of a layer,
// and the copies add up to the one walk over all sectors only where the frame draws every copy (a glide onto a plane
// coloured by its own variable, with its sheet copies: svCopySheets' svSecAll). Inside regions (the principal sheet's
// image), SV.glideSheets 1 and a plane past the colour plane draw the principal copy alone, where a front leaf of
// another sector, covering by the region alone, took the layers behind it with it and left the paper (drawInverse's
// st.secAll false: uIxSecAlone, the coverage times the share).
// The scenes, z^(1/n) (branch k 0) then a step f, a disc on plane 2, colour from z, the colour alone (bare), paths off,
// srcView s 240, the thread held at each x of the glide through f (t = x - 1):
// - √z then sin: the sector's sides at ±90° are not along sin's real step, so the sector plan is granted (the defect's
//   scene); w = sin(t q) / t on q = √z, its points q = (a + 2 pi k) / t and (pi - a + 2 pi k) / t, a = arcsin(t w);
// - ∛z then sin: a side of the sector (180°) runs along sin's real step, the sector plan #3232 grants (#3312), drawn as the
//   principal copy alone Inside and with SV.glideSheets 1 likewise;
// - ∛z then exp and √z then exp, which stay as they were (the first a sector plan whose front was its own copy's; the
//   second no sector plan, halfCover's): w = (e^(t q) - 1) / t + t, its points q = (L + 2 pi i k) / t, L = log(t (w - t) + 1).
// A point counts with |k| <= K_MAX and q in the root's principal sector, |arg q| < pi / n. The truth is exact, and a
// sample pixel (every STEP px) counts when its points decide it by more than MARGIN px: each point's distance from the
// sector's sides and, Inside, its level in the disc, both through the pixel's footprint (|dw/dq| = |cos t q| for sin,
// |e^(t q)| for exp):
// - Inside regions: a pixel with a point in the disc is not the paper (miss: at most MISS_MAX of them), and one with none
//   is (extra: at most EXTRA_MAX);
// - Everywhere, SV.glideSheets 1: the same with every point (the principal sheet's image of the plane: √z then sin
//   covers the pane); and for √z then sin no pixel of the column at Re w = 0 (the image of the sector's side, where the
//   shares are partial) is lighter than both its neighbours RIDGE_DX px away by more than RIDGE levels (a gap of the
//   anti-aliased shares);
// - Everywhere onto plane 2 coloured by its own variable (T 2, its sheet copies drawn), √z then sin: the frame is the one
//   with every draw's st.secAll true (GLR.setSecAll(true)), to the byte: a frame of every copy is drawn as before;
// - control: √z then sin Inside at x 1.5 with GLR.setSecAll(true) (each copy as one of all) misses more than
//   CONTROL_MISS of the pixels whose points are in the disc, so the rows above see the defect.
// Red before the fix: √z then sin Inside at x 1.25, 1.5 and 1.75, about half the pixels with a point in the disc missed;
// Everywhere with SV.glideSheets 1, half the pane the paper; ∛z then sin, with #3232's sector plan, Inside at x 1.5 and
// 1.75 and with SV.glideSheets 1 (on a chain whose sector plan sectorSpec refuses, its rows are not the inverse pass's).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const G = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'glide_points.js'), 'utf8'));
const STEP = 8, MARGIN = 2, K_MAX = 40, MISS_MAX = 0.005, EXTRA_MAX = 0.005, CONTROL_MISS = 0.2;
const RIDGE = 18, RIDGE_DX = 2, PAPER = 245, WAIT = 60000;
const S = (type, params = {}) => ({ type, params, on: true });
// [name, n, f, the disc on plane 2, the places held Inside, the place held Everywhere]
const SCENES = [
  ['√z then sin', 2, 'sin', { c: [0.5, 0.3], r: 0.4 }, [1.25, 1.5, 1.75], 1.5],
  ['∛z then sin', 3, 'sin', { c: [0.5, 0.3], r: 0.4 }, [1.5, 1.75], 1.5],
  ['∛z then exp', 3, 'exp', { c: [1, 0.5], r: 0.4 }, [1.5], 1.5],
  ['√z then exp', 2, 'exp', { c: [1, 0.5], r: 0.4 }, [1.5], 1.5],
];
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
const open = async (sc, scope, T, sheets) => {
  const [, n, f, disc] = sc, shapes = [{ id: 's2', kind: 'disc', c: disc.c, r: disc.r, stage: 2 }];
  await openSteps(PORT, [S('root', { n, cut: 180, k: 0 }), S(f)], { shapes, srcView: { cx: 0, cy: 0, s: 240 } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: '${scope}', T: ${T}, bare: true, glideSheets: ${sheets} }); 1`);
};
// (the kept frame tag of scene sc against the truth: glide_points.js's grade with this suite's constants)
const grade = (tag, sc, inside, ridge = false) => G.grade(tag, sc, inside, ridge, { STEP, MARGIN, K_MAX, PAPER, RIDGE, RIDGE_DX });
const rows = (name, g) => {
  ok(`${name}: the inverse pass`, g.path === 'inverse', g.path);
  ok(`${name}: every pixel with a point covered`, g.inN > 50 && g.miss <= MISS_MAX * g.inN, g);
  ok(`${name}: no pixel with none covered`, g.extra <= EXTRA_MAX * g.outN, g);
};
await view(1200, 800, false, false);
for (const sc of SCENES) {
  // Inside regions: the principal sheet's image of the disc on plane 2, the copy alone
  await open(sc, 'in', 0, 'undefined');
  for (const x of sc[4]) {
    await hold(x); await grab('in');
    const name = `${sc[0]}, Inside, x ${x}`;
    rows(name, info[name] = await grade('in', sc, true));
  }
  // Everywhere, SV.glideSheets 1: the principal copy alone over the whole plane
  await open(sc, 'all', 0, 1);
  await hold(sc[5]); await grab('one');
  const name = `${sc[0]}, Everywhere, glideSheets 1, x ${sc[5]}`, ridge = sc === SCENES[0];
  const g = info[name] = await grade('one', sc, false, ridge);
  rows(name, g);
  if (ridge) ok(`${name}: no gap where the sector's side lies (Re w = 0)`, g.gaps === 0, g);
}
// control: each copy as one of all
await open(SCENES[0], 'in', 0, 'undefined');
await ev('GLR.setSecAll(true), 1');
try {
  await hold(1.5); await grab('inAll');
  const g = info['control: √z then sin, Inside, x 1.5, st.secAll true'] = await grade('inAll', SCENES[0], true);
  ok('control: √z then sin Inside with every copy as one of all misses the far members', g.miss > CONTROL_MISS * g.inN, g);
} finally { await ev('GLR.setSecAll(null), 1'); }
// Everywhere onto plane 2 coloured by its own variable: every copy drawn, as before
await open(SCENES[0], 'all', 2, 'undefined');
await hold(1.5); await grab('every');
await ev('GLR.setSecAll(true), 1');
try { await hold(1.75); await hold(1.5); await grab('everyAll'); } finally { await ev('GLR.setSecAll(null), 1'); }
const same = await compare('every', 'everyAll');
info['√z then sin, Everywhere, T 2, x 1.5: its own frame against st.secAll true'] = same;
ok('Everywhere onto a coloured plane: a frame of every copy is drawn as before (to the byte)', same && same.max === 0, same);
return { pass: fails.length === 0, fails, info };
