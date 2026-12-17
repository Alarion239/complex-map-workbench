// The early stops end a side only behind a front that saturates its pixel (#3496): a front member that covers its pixel
// partly, at a region's anti-aliased edge where two of the region's copies meet, leaves the rest of the pixel to the
// member behind it, which the walk must still reach (Inverse.enumerate's DK, the GPU's ixDK: the stop compares with the
// key of the first front entry at which the transmittance prod (1 - alpha cv) falls below half a level). Each scene of
// SCENES, Inside regions, colour from z, the colour alone (bare), paths off, at its srcView s, the thread held at each x of
// its glide, drawn with the stops and with the full walk (GLR.setStopsOff(true): every early stop off, the power prefix's,
// the affine prefix's and the Möbius prefix's alike):
// - the frame with the stop is the full walk's: every pixel within SAME_MAX levels in each channel (held_frames' compare);
// - no seam: no pixel of the frame with the stop is lighter than the full walk's by more than RIDGE levels (the paper
//   showing through where a dropped member should cover it);
// - control: both frames are the inverse pass's, and the regions show (at least INK of the pane is not the paper).
// The scenes: √z then exp with a disc far off the axis and wider than the spacing of its copies through exp's periods,
// z = (log w + 2 pi i k)^2, so that a pixel at one copy's edge has a second copy's member behind it (the power prefix's
// stop); exp alone with a disc wider than exp's period 2 pi (the affine stop); (z - i) / (z + i) then exp with a disc
// whose image spans more than a period (the Möbius stop: a guard of the gate there, never red before #3496's fix: no
// scene of its was found where a partly covering front had a member behind it that the stop dropped).
// Red before the fix: the first scene at x 1.5 and 1.75 (443 and 378 pixels lighter, up to 231 levels), the second at
// x 0.75 (4 pixels, up to 229 levels).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SAME_MAX = 6, RIDGE = 18, INK = 0.01, INK_PAPER = 240, WAIT = 60000;
const S = (type, params = {}) => ({ type, params, on: true });
// [name, steps, shapes, srcView s, the glide's first plane, the glide's places]
const SCENES = [
  ['√z then exp, a wide disc off the axis', [S('root', { n: 2, cut: 180, k: 0 }), S('exp')], [{ id: 's1', kind: 'disc', c: [-400, 420], r: 380 }], 0.5, 1, [1.5, 1.75]],
  ['exp, a disc wider than its period', [S('exp')], [{ id: 's1', kind: 'disc', c: [0.5, 0.5], r: 6 }], 60, 0, [0.5, 0.75]],
  ['(z - i) / (z + i) then exp, a wide disc', [S('mobius', { a: '1', b: '-i', c: '1', d: 'i' }), S('exp')], [{ id: 's1', kind: 'disc', c: [0.2, -0.1], r: 0.9 }], 60, 1, [1.5, 1.75]],
];
// (the share of a kept frame that is not the paper, and the pixels of kept frame a lighter than b's by more than RIDGE)
const INK_OF = (tag) => `(() => {
  const d = window.__heldPx[${JSON.stringify(tag)}], P = ${INK_PAPER};
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (!(d[i] > P && d[i + 1] > P && d[i + 2] > P)) n++;
  return +(n / (d.length / 4)).toFixed(4);
})()`;
const LIGHTER = (a, b) => `(() => {
  const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
  let n = 0;
  for (let i = 0; i < A.length; i += 4) if ((A[i] + A[i + 1] + A[i + 2]) - (B[i] + B[i + 1] + B[i + 2]) > 3 * ${RIDGE}) n++;
  return n;
})()`;
const REC = '(g => g && { b: g.b, u: g.u, path: g.path, reason: g.reason || null })(__cmwSteps().glide)';
const at = (x, glide) => `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${glide ? '!!__cmwSteps().glide && ' : ''}${DRAWN}`;
await view(1200, 800, false, false);
for (const [name, steps, shapes, sv, , xs] of SCENES) {
  await openSteps(PORT, steps, { shapes, srcView: { cx: 0, cy: 0, s: sv } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: 0, bare: true }); 1`);
  for (const x of xs) {
    const here = `${name} at x ${x}`, r = info[here] = {};
    for (const [way, on] of [['stop', true], ['full', false]]) {
      await ev(`GLR.setStopsOff(${!on}); 1`);
      // (drawn again: a nudge of the thread and back)
      await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`);
      ok(`${here}, ${way}: held at x ${x + 1e-4} and drawn`, (await settled({ max: WAIT, until: at(x + 1e-4, true) })).ok, way);
      await ev(`__cmwSteps({ x: ${x} }); 1`);
      ok(`${here}, ${way}: held at x ${x} and drawn`, (await settled({ max: WAIT, until: at(x, false) })).ok, way);
      ok(`${here}, ${way}: the frame is still`, await grab(here + way), way);
      r[way] = { g: await ev(REC) };
    }
    await ev('GLR.setStopsOff(false); 1');
    r.cmp = await compare(here + 'stop', here + 'full');
    r.lighter = await ev(LIGHTER(here + 'stop', here + 'full'));
    r.ink = await ev(INK_OF(here + 'stop'));
    ok(`${here}: the frame with the stop is the full walk's (at most ${SAME_MAX} levels apart)`, !!r.cmp && r.cmp.max <= SAME_MAX, r);
    ok(`${here}: no seam: no pixel lighter than the full walk's by more than ${RIDGE} levels`, r.lighter === 0, r);
    const inv = ['stop', 'full'].every((w) => r[w].g && r[w].g.path === 'inverse');
    ok(`${here}: control: both frames are the inverse pass's`, inv, r);
    ok(`${here}: control: the regions show (at least ${INK * 100} % of the pane is not the paper)`, r.ink >= INK, r);
  }
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
