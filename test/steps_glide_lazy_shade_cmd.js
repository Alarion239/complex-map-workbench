// A glide's carried colour shades only the candidates its composite reads (#3420): the pass keeps each admitted
// candidate's shading arguments (its point, finiteness and footprints) and shades, after the walk, the entries in front
// of the point where the composite's transmittance falls under 1/255, or all of them where the tail's mean is read
// (IX_LAZY, GLR.setLazyShade). The transmittance is the entries' cover alone, so the picture is the one a pass that shades
// every candidate on admission draws (GLR.setLazyShade(false)). Per case of CASES, at each window of WINDOWS (×1, ×1/4,
// ×4 about the case's centre), at full Opacity and at ALPHA (more entries, and the tail's mean), the glide held at each x
// of the case:
//   - the two are the same picture: at most MAX_APART of the pane's pixels more than DIFF_TOL apart (held_frames'
//     compare);
//   - and the same pixels: the largest channel difference (compare's max) is 0 on a software renderer (llvmpipe,
//     SwiftShader: the renderer string), at most GPU_MAX levels on any other, the renderer named in the row and the
//     difference measured in info (#3623: the lazy variant is an upgrade made at rest, so a key's pictures before and
//     after it are these two);
//   - control: the frames are the inverse pass's, the first drawn by the lazy variant (GLR.lazyDraws grows; its programs
//     made first, GLR.warmLazy, as the app makes them at rest after ready) and the second by the eager one (it does not).
// The cases: the perf suite's pull-back scene (shapes on planes 1-3 of z² -> +1 -> exp), the default example (exp ->
// Möbius), (z² - 1)/(z² + 1), z² then z + 0.2 z̄, √z then exp (the root's sector copies, each at its share), and
// (z² - 1)/(z² + 1) about its pole i, where candidates at infinity (no finite point: the colour of infinity) reach the
// composite.
// The switch relinks: on the last case's page, flipped to eager mid-session, the held frame is the one a fresh page set to
// eager before its glide draws (the two pages' frames compared out of them: held_frames' keep).
// The colour pass's ms each way go in info (lavapipe, a quiet machine).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare, keep, compareKept } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const ALPHA = 0.85, MAX_APART = 0, WINDOWS = [1, 0.25, 4];
const GPU_MAX = 4;   // the largest channel difference, in levels, on a renderer that is not a software one
const RAT = [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 }, on: true }];
const CASES = [
  {
    name: 'pull-back', xs: [0.5, 2.3, 2.7], s: 110, c: [0, 0],
    shapes: [
      { id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 },
      { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
      { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 },
      { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 },
    ],
    steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }],
  },
  {
    name: 'default example', xs: [0.5, 1.5], s: 52, c: [0, 0],
    shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }],
    steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }],
  },
  { name: '(z² - 1)/(z² + 1)', xs: [0.5], s: 110, c: [0, 0], shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.8 }], steps: RAT },
  {
    name: 'z², then z + 0.2 z̄', xs: [0.5], s: 110, c: [0, 0], shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }],
    steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }],
  },
  // (√z then exp: the root's sector copies, IX_SEC, each layer at its copy's share)
  {
    name: '√z then exp', xs: [1.5, 1.75], s: 60, c: [0, 0], shapes: [],
    steps: [{ type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }, { type: 'exp', params: {}, on: true }],
  },
  { name: '(z² - 1)/(z² + 1) about its pole i', xs: [0.5, 0.9], s: 110, c: [0, 1], shapes: [], steps: RAT },
];
await view(1440, 900, false, false);
// (each drawInverse's ms, the GPU's time included: test/lib/inverse_watch.js)
const { WATCH } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'inverse_watch.js'), 'utf8'));
// the frame held at x, drawn again under the watch (a nudge of the thread and back): -> { drawn, lazy: GLR.lazyDraws' growth, ms }
// (lazy: the lazy variants of the programs the first frame drew made before the second, GLR.warmLazy until it is done)
const hold = async (at, x, lazy) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`);
  const a = (await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x + 1e-4}) < 1e-9 && !!__cmwSteps().glide && ${DRAWN}` })).ok;
  if (lazy) {
    await ev(`(async () => {
      let n = 0; while (GLR.warmLazy() > 0 && n++ < 400) await new Promise((r) => setTimeout(r, 50)); return 1;
    })()`);
  }
  const n0 = await ev('GLR.lazyDraws');
  await ev(`__fs = 0; __cmwSteps({ x: ${x} }); 1`);
  const b = (await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` })).ok;
  return { drawn: a && b && await grab(at), path: await ev('(__cmwSteps().glide || {}).path'), lazy: (await ev('GLR.lazyDraws')) - n0, ms: +(await ev('__fs')).toFixed(1) };
};
const open = async (cs, k, alpha) => {
  await openSteps(PORT, cs.steps, { shapes: cs.shapes, srcView: { cx: cs.c[0], cy: cs.c[1], s: cs.s * k }, alpha });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', T: 0 }); 1`);
  await ev(WATCH);
};
// the renderer, read once from a page of the suite's, and whether it is a software one
let RENDERER = null, SOFT = false;
for (const cs of CASES) for (const k of WINDOWS) for (const alpha of [1, ALPHA]) {
  await open(cs, k, alpha);
  if (RENDERER === null) {
    RENDERER = await ev(`(() => { const g = GLR.gl, x = g.getExtension('WEBGL_debug_renderer_info');
      return String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); })()`);
    SOFT = /llvmpipe|swiftshader/i.test(RENDERER); info.renderer = { RENDERER, SOFT };
  }
  for (const x of cs.xs) {
    const at = `${cs.name}, ×${k}, Opacity ${alpha * 100} %, x ${x}`, r = info[at] = {};
    for (const [way, on] of [['lazy', true], ['eager', false]]) {
      await ev(`GLR.setLazyShade(${on}); 1`);
      r[way] = await hold(at + way, x, on);
      ok(`${at}, ${way}: held and drawn, the frame still`, r[way].drawn, r[way]);
    }
    r.cmp = await compare(at + 'lazy', at + 'eager');
    const most = SOFT ? '0' : `at most ${GPU_MAX} levels`;
    ok(`${at}: drawn by ${RENDERER}, the same pixels shaded lazily and on admission (largest channel difference ${most})`,
      !!r.cmp && r.cmp.max <= (SOFT ? 0 : GPU_MAX), r.cmp && { max: r.cmp.max, mean: r.cmp.mean });
    ok(`${at}: the frame is the same picture shaded lazily and on admission (at most ${MAX_APART} pixels apart)`, !!r.cmp && Math.round(r.cmp.frac * r.cmp.px) <= MAX_APART, r);
    ok(`${at}: control: the frames are the inverse pass's, the first drawn by the lazy variant and the second by the eager one`, r.lazy.path === 'inverse' && r.eager.path === 'inverse' && r.lazy.lazy > 0 && r.eager.lazy === 0, r);
  }
  await ev('GLR.setLazyShade(true); 1');
}
// (the relink: the last case at ×1, its last x, flipped to eager on its page, against a fresh page set to eager before its
// glide draws)
{
  const cs = CASES[CASES.length - 1], x = cs.xs[cs.xs.length - 1], at = `relink, ${cs.name}, x ${x}`, r = info[at] = {};
  await open(cs, 1, 1);
  r.lazy = await hold(at + 'lazy', x, true);
  await ev('GLR.setLazyShade(false); 1');
  r.flipped = await hold(at + 'flipped', x);
  r.keptFlipped = await keep(at + 'flipped');
  await open(cs, 1, 1);
  await ev('GLR.setLazyShade(false); 1');
  r.fresh = await hold(at + 'fresh', x);
  r.keptFresh = await keep(at + 'fresh');
  await ev('GLR.setLazyShade(true); 1');
  // (the two frames are of two pages: compared out of them, keep's)
  r.cmp = compareKept(at + 'flipped', at + 'fresh');
  ok(`${at}: flipped to eager mid-session, the frame is the fresh eager page's (at most ${MAX_APART} pixels apart)`, !!r.cmp && r.cmp.apart <= MAX_APART && r.cmp.shown.every(Boolean), r);
  ok(`${at}: control: drawn by the lazy variant before the flip, and by the eager one after it and on the fresh page`, r.lazy.lazy > 0 && r.flipped.lazy === 0 && r.fresh.lazy === 0 && r.flipped.drawn && r.fresh.drawn, r);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
