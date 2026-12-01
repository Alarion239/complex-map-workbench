// A glide's bands Everywhere through the homotopy alone (#2889): the regions of the planes the glide reaches or passes
// are drawn as bands by the inverse pass, each candidate tested on the shape's own plane. From the glide's first plane
// a, the candidates the walk finds there (invEdgeAlt: step b's homotopy alone, when the steps before are onto and the
// whole path's band walk has no early stop) test as the whole path's points z do, so the frame is the same picture as by
// the whole path's walk (__cmwForceForward(['__svEdgeAlt'])), with fewer candidates and a shorter chain. The bands and
// outlines shown, colour from z, Paths off (the points' trails are drawn by their own clock). SCENES, each at its scales
// (of its own scale) and frames (at rest on a plane, or a glide held at x), drawn both ways:
//   - the two are the same picture: at most MAX_APART of the pane's pixels more than DIFF_TOL apart (held_frames'
//     compare; 0: rounding alone);
//   - control: a glide's frames are the inverse pass's; where the scene takes the homotopy's path (alt) some band is
//     drawn from its first plane (a draw's carry.s), and with the hook none is; where it does not, none is either way:
//     a step before the glide's whose image is not the plane but at finitely many points (log: a strip), a whole path
//     whose band walk stops by key (an affine step: the affine stop), Inside regions (a glide there draws the regions'
//     own paths).
// The scenes: the pull scene (the perf suite's stages3: z² → +1 → exp, shapes on planes 0-3) and with it a disc on plane
// 3 and a slanted half-plane on plane 2, whose boundaries differ from member to member (the annulus's |w| does not);
// z³ then cos with a disc on plane 2 (many sheets); the guards, each red with its own check in invEdgeAlt taken out:
// log then exp and (0.8 + 0.3i)z + 0.5 then exp, each with a disc on plane 2; and the pull scene Inside regions.
// The draws' ms each way go in info (lavapipe, a quiet machine).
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
// [name, steps, shapes, scope, scale, zooms, frames (null: at rest on the glide's first plane), the glide's first plane, alt]
const SCENES = [
  ['pull', PULL, PULL_SHAPES, 'all', 110, [1, 4], [null, 2.3, 2.7], 2, true],
  ['pull with slanted shapes', PULL, PULL_SHAPES.concat(SKEW), 'all', 110, [1], [2.3, 2.7], 2, true],
  ['z³ then cos', [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'cos', params: {}, on: true }], [{ id: 's1', kind: 'disc', c: [0.3, 0.4], r: 0.7, stage: 2 }], 'all', 110, [1, 4], [1.3, 1.7], 1, true],
  ['log then exp', [{ type: 'log', params: {}, on: true }, { type: 'exp', params: {}, on: true }], [{ id: 's1', kind: 'disc', c: [1.2, 0.5], r: 0.7, stage: 2 }], 'all', 110, [1], [1.5], 1, false],
  ['(0.8+0.3i)z+0.5 then exp', [{ type: 'affine', params: { a: '0.8+0.3i', b: '0.5' }, on: true }, { type: 'exp', params: {}, on: true }], [{ id: 's1', kind: 'disc', c: [1.2, 0.5], r: 0.7, stage: 2 }], 'all', 110, [1], [1.5], 1, false],
  ['pull Inside regions', PULL, PULL_SHAPES, 'in', 110, [1], [2.3], 2, false],
];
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
for (const [name, steps, shapes, scope, scale, zooms, frames, a, alt] of SCENES) for (const k of zooms) {
  await openSteps(PORT, steps, { shapes, srcView: { cx: 0, cy: 0, s: scale * k } });
  await ev(`__cmwSet('morphPaths', false), __cmwSteps({ scope: '${scope}', T: 0 }); 1`);
  await ev(WATCH);
  for (const x of frames) {
    const at = `${name} ×${k} ${x == null ? `at rest on plane ${a}` : `at x ${x}`}`, r = info[at] = {};
    for (const [way, ids] of [['walk', []], ['whole', ['__svEdgeAlt']]]) {
      await ev(`__cmwForceForward(${JSON.stringify(ids)}); 1`);
      if (x == null) {
        await ev(`__cmwSteps({ go: ${a}, now: true }); 1`);
        ok(`${at}, ${way}: at rest and drawn`, (await settled({ max: WAIT, until: `__cmwSteps().stage === ${a} && !__cmwSteps().moving && ${DRAWN}` })).ok, way);
      } else {
        // (drawn under the watch: a nudge of the thread and back)
        await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`);
        ok(`${at}, ${way}: held at x ${x + 1e-4} and drawn`, (await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x + 1e-4}) < 1e-9 && !!__cmwSteps().glide && ${DRAWN}` })).ok, way);
        await ev(`__bw = []; __cmwSteps({ x: ${x} }); 1`);
        ok(`${at}, ${way}: held at x ${x} and drawn`, (await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` })).ok, way);
      }
      ok(`${at}, ${way}: the frame is still`, await grab(at + way), way);
      const rows = await ev('__bw.slice()');
      r[way] = { path: x == null ? null : await ev('(__cmwSteps().glide || {}).path'), fromA: rows.some((q) => q.edge && q.s > 0), bandMs: sum(rows, true), colourMs: sum(rows, false), draws: rows.length };
    }
    r.cmp = await compare(at + 'walk', at + 'whole');
    ok(`${at}: the frame is the same picture both ways (at most ${MAX_APART} pixels apart)`, !!r.cmp && Math.round(r.cmp.frac * r.cmp.px) <= MAX_APART, r);
    if (x != null) {
      ok(`${at}: control: the glide's frame is the inverse pass's`, r.walk.path === 'inverse' && r.whole.path === 'inverse', r);
      if (alt) ok(`${at}: control: some band is drawn from plane ${a}, and with the hook none`, r.walk.fromA && !r.whole.fromA, r);
      else ok(`${at}: control: no band is drawn from plane ${a} (the homotopy's path is not taken)`, !r.walk.fromA && !r.whole.fromA, r);
    }
  }
  await ev(`__cmwForceForward([]); 1`);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
