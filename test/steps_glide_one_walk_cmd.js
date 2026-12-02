// A glide's band of a region of the plane it reaches, walked once for its two looks (#2889): the pulled-back layer's band
// (svStagedLayer) keeps its walk, each pixel's nearest boundary and deepest fill (GLR.drawInverse's st.dist), and the
// outline pass's stroke of the region (svOutlines) draws from it at its own place in the frame, instead of walking again.
// The bands and outlines shown, colour from z, Paths off. SCENES, each at its scales and frames (a glide held at x), drawn
// three ways: one walk, two (__cmwSteps({ oneWalk: false })), and one walk asked of a renderer whose float target is refused
// (GLR.setBandWalkTarget(false): the fallback, two walks):
//   - one walk is the same picture as two and as the fallback: at most MAX_APART of the pane's pixels more than DIFF_TOL
//     apart (held_frames' compare; 0: rounding alone);
//   - controls: the glide's frames are the inverse pass's; one walk keeps a walk and draws a band from it
//     (GLR.bandWalks: kept and used grow), two walks and the fallback neither; one walk draws fewer band passes.
// The scenes: the pull scene (z² → +1 → exp, shapes on planes 0-3: the annulus on plane 3 is the reached region), at ×¼,
// ×1, ×2.3 and ×4; the same with a disc on plane 3 and a slanted half-plane on plane 2 (two reached regions: the one kept last is
// drawn from, the other walks again); z³ then cos with a disc on plane 2; and the pull scene Inside regions.
// The band passes' count and ms each way go in info, per frame drawn (the animation frames the band passes fell in; lavapipe,
// a quiet machine).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MAX_APART = 0, WAIT = 60000;
await view(1440, 900, false, false);
const PULL_SHAPES = [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
  { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 }, { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 }];
const PULL = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }];
const SKEW = [{ id: 's5', kind: 'disc', c: [1.5, 1], r: 0.8, stage: 3 }, { id: 's6', kind: 'halfplane', a: [0, 0], b: [1, 1], stage: 2 }];
// [name, steps, shapes, scope, scale, zooms, frames]
const SCENES = [
  ['pull', PULL, PULL_SHAPES, 'all', 110, [0.25, 1, 2.3, 4], [2.3, 2.7]],
  ['pull with slanted shapes', PULL, PULL_SHAPES.concat(SKEW), 'all', 110, [1], [2.3]],
  ['z³ then cos', [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'cos', params: {}, on: true }], [{ id: 's1', kind: 'disc', c: [0.3, 0.4], r: 0.7, stage: 2 }], 'all', 110, [1], [1.3, 1.7]],
  ['pull Inside regions', PULL, PULL_SHAPES, 'in', 110, [1], [2.3]],
];
// (each band pass's ms, the GPU's time included: a 1-px read of its context before and after, and its animation frame)
const WATCH = `(() => {
  window.__owT = 0; (function tick() { __owT++; requestAnimationFrame(tick); })();
  const P = WebGL2RenderingContext.prototype, d = P.drawArrays, px = new Uint8Array(4);
  P.drawArrays = function () { if (!window.__owGL) window.__owGL = this; return d.apply(this, arguments); };
  const sync = () => { const g = window.__owGL; if (g) { const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); } };
  const f = GLR.drawInverse;
  window.__ow = [];
  GLR.drawInverse = function (a) { sync(); const t0 = performance.now(), r = f.apply(this, arguments); sync(); if (a && a.edge) __ow.push([performance.now() - t0, __owT]); return r; };
  return 1;
})()`;
for (const [name, steps, shapes, scope, scale, zooms, frames] of SCENES) for (const k of zooms) {
  await openSteps(PORT, steps, { shapes, srcView: { cx: 0, cy: 0, s: scale * k } });
  await ev(`__cmwSet('morphPaths', false), __cmwSteps({ scope: '${scope}', T: 0 }); 1`);
  await ev(WATCH);
  for (const x of frames) {
    const at = `${name} ×${k} at x ${x}`, r = info[at] = {};
    for (const [way, one, target] of [['one', true, true], ['two', false, true], ['fallback', true, false]]) {
      // (drawn under the watch: a nudge of the thread and back)
      await ev(`GLR.setBandWalkTarget(${target}); __cmwSteps({ oneWalk: ${one}, x: ${x + 1e-4} }); 1`);
      ok(`${at}, ${way} walk: held at x ${x + 1e-4} and drawn`, (await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x + 1e-4}) < 1e-9 && !!__cmwSteps().glide && ${DRAWN}` })).ok, way);
      const w0 = await ev('GLR.bandWalks');
      await ev(`__ow = []; __cmwSteps({ x: ${x} }); 1`);
      ok(`${at}, ${way} walk: held at x ${x} and drawn`, (await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` })).ok, way);
      ok(`${at}, ${way} walk: the frame is still`, await grab(at + way), way);
      const w1 = await ev('GLR.bandWalks'), ms = await ev('__ow.slice()');
      const frames = new Set(ms.map((m) => m[1])).size || 1;
      r[way] = { path: await ev('(__cmwSteps().glide || {}).path'), kept: w1.kept - w0.kept, used: w1.used - w0.used, frames, bandPasses: ms.length / frames, bandMs: +(ms.reduce((a, m) => a + m[0], 0) / frames).toFixed(1) };
    }
    r.cmp = await compare(at + 'one', at + 'two');
    r.cmpFallback = await compare(at + 'one', at + 'fallback');
    ok(`${at}: the frame is the same picture one walk and two (at most ${MAX_APART} pixels apart)`, !!r.cmp && Math.round(r.cmp.frac * r.cmp.px) <= MAX_APART, r);
    ok(`${at}: the frame is the same picture one walk and in the fallback (at most ${MAX_APART} pixels apart)`, !!r.cmpFallback && Math.round(r.cmpFallback.frac * r.cmpFallback.px) <= MAX_APART, r);
    ok(`${at}: control: the glide's frame is the inverse pass's`, r.one.path === 'inverse' && r.two.path === 'inverse' && r.fallback.path === 'inverse', r);
    ok(`${at}: control: one walk keeps a walk and draws a band from it, two walks and the fallback neither`, r.one.kept > 0 && r.one.used > 0 && r.two.kept === 0 && r.two.used === 0 && r.fallback.kept === 0 && r.fallback.used === 0, r);
    ok(`${at}: control: one walk draws fewer band passes a frame`, r.one.bandPasses < r.two.bandPasses && r.one.bandPasses < r.fallback.bandPasses, r);
  }
  await ev(`GLR.setBandWalkTarget(true); __cmwSteps({ oneWalk: true }); 1`);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
