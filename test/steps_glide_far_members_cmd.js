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
//   - by both walks, the whole path's frame is the walk's: no pixel more than WAY_TOL apart in a channel (the fill's
//     tint differs from the plane's colour by less than DIFF_TOL, and a far member's tint beside a band would pass
//     the first row);
//   - control: the held frame is the inverse pass's.
// And a glide frame whose candidates are all rough keeps its band. The scene is the pull scene with a disc on plane 3,
// |w| < R_DEEP, whose band in the glide's frame at x 2.3 crosses w = 0. It is held there at ×1e5 about 0 (DEEP), where
// the points over w carry some 6 px of rounding at plane 0 (±1.14i) and about 0.8 px at plane 2, and the frame's own is
// under 0.1 px. By the walk (the whole path's candidates there, 6 px off, draw no band, as on the base), in at least
// LINE_MIN of the rows of the pane's middle LINE_ROWS, a pixel within LINE_REACH of the middle column differs from the
// pixels LINE_SIDE px to its left and right by more than LINE_TOL in a channel: a line, where without the band the
// fill's edge is a step; and the line is the band's own width: in at most LINE_WIDE_MAX of those rows are more than
// LINE_WIDE of the pixels within LINE_REACH of the middle column more than LINE_TOL from both pixels LINE_SIDE px from
// it (a footprint widened past the chain's bend drew a band some px wide, with pale ticks beside it). (A frame at rest
// draws no band pass: its later planes' regions are the colour pass's.)
// The scenes: the pull scene (z² → +1 → exp, shapes on planes 0-3; the annulus on plane 3 is a strip of plane 2 whose
// lines the far members carried) at ×1 and ×4, and (0.8 + 0.3i)z + 0.5 then exp with a disc on plane 2, whose glide has the whole
// path alone (invEdgeAlt needs a step before the glide's). The bands and outlines shown, colour from z, Paths off.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MAX_APART = 0, WAIT = 60000, US = [5e-6, 5e-5], WAY_TOL = 16;
const DEEP = 1.1e7, X_DEEP = 2.3, R_DEEP = Math.exp(Math.log(0.91) / 0.3), LINE_ROWS = [0.1, 0.9], LINE_REACH = 6, LINE_SIDE = 10, LINE_TOL = 32, LINE_MIN = 0.9, LINE_WIDE = 2, LINE_WIDE_MAX = 0.1;
await view(1440, 900, false, false);
const PULL_SHAPES = [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
  { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 }, { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 }];
const PULL = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }];
// [name, steps, shapes, the glide's first plane, the ways drawn ([name, __cmwForceForward's ids]), the scale]
const WALK = ['walk', []], WHOLE = ['whole path', ['__svEdgeAlt']];
const SCENES = [
  ['pull', PULL, PULL_SHAPES, 2, [WALK, WHOLE], 110],
  ['pull ×4', PULL, PULL_SHAPES, 2, [WALK, WHOLE], 440],
  ['(0.8+0.3i)z+0.5 then exp', [{ type: 'affine', params: { a: '0.8+0.3i', b: '0.5' }, on: true }, { type: 'exp', params: {}, on: true }], [{ id: 's1', kind: 'disc', c: [1.2, 0.5], r: 0.7, stage: 2 }], 1, [WHOLE], 110],
];
// (the pixels of kept frames a and b with a channel more than WAY_TOL apart)
const apartPx = (a, b) => ev(`(() => {
  const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
  if (!A || !B || A.length !== B.length) return null;
  let n = 0;
  for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) > ${WAY_TOL} || Math.abs(A[i + 1] - B[i + 1]) > ${WAY_TOL} || Math.abs(A[i + 2] - B[i + 2]) > ${WAY_TOL}) n++;
  return n;
})()`);
for (const [name, steps, shapes, a, ways, scale] of SCENES) {
  await openSteps(PORT, steps, { shapes, srcView: { cx: 0, cy: 0, s: scale } });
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
  if (ways.length > 1) for (const u of US) {
    const x = a + u, n = info[`${name} at x ${x}, ${WHOLE[0]}`].ways = await apartPx(`${name} at x ${x}, ${WALK[0]}`, `${name} at x ${x}, ${WHOLE[0]}`);
    ok(`${name} at x ${x}: the whole path's frame is the walk's (no pixel more than ${WAY_TOL} apart)`, n === 0, n);
  }
  await ev(`__cmwForceForward([]); 1`);
}
// (of the rows of the kept frame tag within LINE_ROWS of the pane's height: lines, the share with a line about its
// middle column; wide, the share whose line is wider than LINE_WIDE)
const lineRows = (tag) => ev(`(() => {
  const c = document.getElementById('canvasL'), W = c.width, H = c.height, P = window.__heldPx[${JSON.stringify(tag)}];
  if (!P) return null;
  const at = (x, y, k) => P[4 * (y * W + x) + k], mid = Math.round(W / 2), apart = (x0, x1, y) => [0, 1, 2].some((k) => Math.abs(at(x0, y, k) - at(x1, y, k)) > ${LINE_TOL});
  let n = 0, lines = 0, wide = 0;
  for (let y = Math.round(${LINE_ROWS[0]} * H); y < Math.round(${LINE_ROWS[1]} * H); y++, n++) {
    for (let x = mid - ${LINE_REACH}; x <= mid + ${LINE_REACH}; x++) if (apart(x, x - ${LINE_SIDE}, y) && apart(x, x + ${LINE_SIDE}, y)) { lines++; break; }
    let w = 0;
    for (let x = mid - ${LINE_REACH}; x <= mid + ${LINE_REACH}; x++) if (apart(x, mid - ${LINE_SIDE}, y) && apart(x, mid + ${LINE_SIDE}, y)) w++;
    if (w > ${LINE_WIDE}) wide++;
  }
  return { lines: +(lines / n).toFixed(4), wide: +(wide / n).toFixed(4) };
})()`);
{
  const name = `pull with |w| < ${R_DEEP.toFixed(4)} on plane 3 at ×${DEEP / 110}, held at x ${X_DEEP}`;
  await openSteps(PORT, PULL, { shapes: PULL_SHAPES.concat([{ id: 's5', kind: 'disc', c: [0, 0], r: R_DEEP, stage: 3 }]), srcView: { cx: 0, cy: 0, s: DEEP } });
  await ev(`__cmwSet('morphPaths', false), __cmwSteps({ scope: 'all', T: 0 }); 1`);
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  ok(`${name}: at rest on plane 2 and drawn`, (await settled({ max: WAIT, until: `__cmwSteps().stage === 2 && !__cmwSteps().moving && ${DRAWN}` })).ok, null);
  for (const [way, ids] of [WALK]) {
    const at = `${name}, ${way}`;
    await ev(`__cmwForceForward(${JSON.stringify(ids)}); 1`);
    await ev(`__cmwSteps({ x: ${X_DEEP + 1e-4} }); 1`);
    ok(`${at}: held at x ${X_DEEP + 1e-4} and drawn`, (await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${X_DEEP + 1e-4}) < 1e-9 && ${DRAWN}` })).ok, null);
    await ev(`__cmwSteps({ x: ${X_DEEP} }); 1`);
    ok(`${at}: held and drawn`, (await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${X_DEEP}) < 1e-9 && ${DRAWN}` })).ok, null);
    ok(`${at}: the frame is still`, await grab(at), null);
    const r = info[at] = { g: await ev('(g => g && { u: g.u, path: g.path })(__cmwSteps().glide)'), ...(await lineRows(at)) };
    ok(`${at}: control: the held frame is the inverse pass's`, !!r.g && r.g.path === 'inverse', r);
    ok(`${at}: the disc's band is drawn (a line about the middle column in at least ${LINE_MIN} of the rows)`, r.lines != null && r.lines >= LINE_MIN, r);
    ok(`${at}: the band is its own width (wider than ${LINE_WIDE} px in at most ${LINE_WIDE_MAX} of the rows)`, r.wide != null && r.wide <= LINE_WIDE_MAX, r);
  }
  await ev(`__cmwForceForward([]); 1`);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
