// A glide's first frames, Everywhere, draw the regions' bands and fill as the plane at rest does, by either band walk
// (#2898). An exp step's zoom path has far members v + 2 pi i k / t, which test as v does on the step's own plane
// (exp(v + 2 pi i k / t) = exp(v)), but which at a small t lie some 1 / t away: on the whole path's walk their points
// at plane 0 are there, and the chain to the shape's plane carries them in float32. A band at the step's plane stippled
// where their boundaries fell up to tens of px off the front member's, and where their footprint was under their own
// rounding (its differences 0) their fill was in or out by the rounded level's sign alone, rectangles of tint beside
// the band. The inverse pass leaves out such a candidate's band (ixShapePx's rough candidate) and counts its fill only
// away from its boundary. SCENES, each held at the glide's first plane a at rest, then at x = a + U for U in US, the
// whole path's walk forced (__cmwForceForward(['__svEdgeAlt'])), and where the scene takes the homotopy's walk
// (invEdgeAlt) by that walk too:
//   - each held frame is the frame at rest: at most MAX_APART of the pane's pixels more than DIFF_TOL apart (held_frames'
//     compare);
//   - control: the held frame is the inverse pass's.
// The scenes: the pull scene (z² → +1 → exp, shapes on planes 0-3; the annulus on plane 3 is a strip of plane 2 whose
// lines the far members carried) and (0.8 + 0.3i)z + 0.5 then exp with a disc on plane 2, whose glide has the whole
// path alone (invEdgeAlt needs a step before the glide's). The bands and outlines shown, colour from z, Paths off.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MAX_APART = 0, WAIT = 60000, US = [5e-6, 5e-5];
await view(1440, 900, false, false);
const PULL_SHAPES = [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
  { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 }, { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 }];
const PULL = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }];
// [name, steps, shapes, the glide's first plane, the ways drawn ([name, __cmwForceForward's ids])]
const WALK = ['walk', []], WHOLE = ['whole path', ['__svEdgeAlt']];
const SCENES = [
  ['pull', PULL, PULL_SHAPES, 2, [WALK, WHOLE]],
  ['(0.8+0.3i)z+0.5 then exp', [{ type: 'affine', params: { a: '0.8+0.3i', b: '0.5' }, on: true }, { type: 'exp', params: {}, on: true }], [{ id: 's1', kind: 'disc', c: [1.2, 0.5], r: 0.7, stage: 2 }], 1, [WHOLE]],
];
for (const [name, steps, shapes, a, ways] of SCENES) {
  await openSteps(PORT, steps, { shapes, srcView: { cx: 0, cy: 0, s: 110 } });
  await ev(`__cmwSet('morphPaths', false), __cmwSteps({ scope: 'all', T: 0 }); 1`);
  await ev(`__cmwSteps({ go: ${a}, now: true }); 1`);
  ok(`${name}: at rest on plane ${a} and drawn`, (await settled({ max: WAIT, until: `__cmwSteps().stage === ${a} && !__cmwSteps().moving && ${DRAWN}` })).ok, a);
  ok(`${name}: the frame at rest is still`, await grab(name + 'rest'), null);
  for (const u of US) for (const [way, ids] of ways) {
    const x = a + u, at = `${name} at x ${x}, ${way}`;
    await ev(`__cmwForceForward(${JSON.stringify(ids)}); 1`);
    // (drawn afresh: the thread held past x, then at x)
    await ev(`__cmwSteps({ x: ${x + 1e-3} }); 1`);
    ok(`${at}: held at x ${x + 1e-3} and drawn`, (await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x + 1e-3}) < 1e-9 && ${DRAWN}` })).ok, x + 1e-3);
    await ev(`__cmwSteps({ x: ${x} }); 1`);
    ok(`${at}: held and drawn`, (await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` })).ok, x);
    ok(`${at}: the frame is still`, await grab(at), null);
    const g = await ev('(g => g && { u: g.u, path: g.path })(__cmwSteps().glide)');
    const cmp = await compare(name + 'rest', at);
    const r = info[at] = { g, apart: cmp && Math.round(cmp.frac * cmp.px), max: cmp && cmp.max };
    ok(`${at}: control: the held frame is the inverse pass's`, !!g && g.path === 'inverse', r);
    ok(`${at}: the held frame is the frame at rest (at most ${MAX_APART} pixels apart)`, r.apart != null && r.apart <= MAX_APART, r);
  }
  await ev(`__cmwForceForward([]); 1`);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
