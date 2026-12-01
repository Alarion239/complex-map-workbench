// A glide's bands Everywhere through the homotopy alone (#2889): the regions of the planes the glide reaches or passes
// are drawn as bands by the inverse pass, each candidate tested on the shape's own plane. From the glide's first plane
// a, the candidates the walk finds there (invEdgeAlt: step b's homotopy alone, when the steps before are onto) test as
// the whole path's points z do, so the frame is the same picture as by the whole path's walk
// (__cmwForceForward(['__svEdgeAlt'])), with fewer candidates and a shorter chain. The pull scene (the perf suite's
// stages3: z² → +1 → exp, shapes on planes 0-3), Everywhere, colour from z, the bands and outlines shown (Paths off: the
// points' trails are drawn by their own clock), at SCALES
// (×1, ×4 of its own 110): each frame (FRAMES: at rest on plane 2, and the glide of exp held at x 2.3 and 2.7) drawn
// both ways:
//   - the two are the same picture: at most MAX_APART of the pane's pixels more than DIFF_TOL apart (held_frames' compare;
//     0: rounding alone);
//   - control: the glide's frames are the inverse pass's, and drawn so some band is drawn from plane 2 (a draw's
//     carry.s), and with the hook none is.
// The draws' ms each way go in info (lavapipe, a quiet machine).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALE = 110, SCALES = [1, 4], FRAMES = [null, 2.3, 2.7], MAX_APART = 0;
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
  { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 }, { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 }];
const STEPS = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }];
// (each drawInverse's carry.s and ms, the GPU's time included: a 1-px read of its context before and after)
const WATCH = `(() => {
  const P = WebGL2RenderingContext.prototype, d = P.drawArrays, px = new Uint8Array(4);
  P.drawArrays = function () { if (!window.__bwGL) window.__bwGL = this; return d.apply(this, arguments); };
  const sync = () => { const g = window.__bwGL; if (g) { const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); } };
  const f = GLR.drawInverse;
  window.__bw = [];
  GLR.drawInverse = function (a) { sync(); const t0 = performance.now(), r = f.apply(this, arguments); sync(); __bw.push({ edge: !!(a && a.edge), s: a && a.carry ? a.carry.s : -1, ms: performance.now() - t0 }); return r; };
  return 1;
})()`;
const sum = (rows, edge) => +rows.filter((r) => r.edge === edge).reduce((a, r) => a + r.ms, 0).toFixed(1);
for (const k of SCALES) {
  await openSteps(PORT, STEPS, { shapes: SHAPES, srcView: { cx: 0, cy: 0, s: SCALE * k } });
  await ev(`__cmwSet('morphPaths', false), __cmwSteps({ scope: 'all', T: 0 }); 1`);
  await ev(WATCH);
  for (const x of FRAMES) {
    const at = `×${k} ${x == null ? 'at rest on plane 2' : `at x ${x}`}`, r = info[at] = {};
    for (const [way, ids] of [['walk', []], ['whole', ['__svEdgeAlt']]]) {
      await ev(`__cmwForceForward(${JSON.stringify(ids)}); 1`);
      if (x == null) {
        await ev(`__cmwSteps({ go: 2, now: true }); 1`);
        await settled({ max: 60000, until: `__cmwSteps().stage === 2 && !__cmwSteps().moving && ${DRAWN}` });
      } else {
        await ev(`__cmwSteps({ x: ${x} }); 1`);
        await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && !!__cmwSteps().glide && ${DRAWN}` });
      }
      // (a frame drawn again under the watch: a nudge of the thread and back, or at rest a render)
      if (x != null) {
        await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`);
        await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x + 1e-4}) < 1e-9 && ${DRAWN}` });
        await ev(`__bw = []; __cmwSteps({ x: ${x} }); 1`);
        await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
      }
      ok(`${at}, ${way}: the frame is still`, await grab(at + way), way);
      const rows = await ev('__bw.slice()');
      r[way] = { path: x == null ? null : await ev('(__cmwSteps().glide || {}).path'), fromA: rows.some((q) => q.edge && q.s > 0), bandMs: sum(rows, true), colourMs: sum(rows, false), draws: rows.length };
    }
    r.cmp = await compare(at + 'walk', at + 'whole');
    ok(`${at}: the frame is the same picture both ways (at most ${MAX_APART} pixels apart)`, !!r.cmp && Math.round(r.cmp.frac * r.cmp.px) <= MAX_APART, r);
    if (x != null) {
      ok(`${at}: control: the glide's frame is the inverse pass's`, r.walk.path === 'inverse' && r.whole.path === 'inverse', r);
      ok(`${at}: control: some band is drawn from plane 2, and with the hook none`, r.walk.fromA && !r.whole.fromA, r);
    }
  }
  await ev(`__cmwForceForward([]); 1`);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
