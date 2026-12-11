// A glide frame's pulled-back region and its stroke share one coarse mask (#3487): at a device pixel ratio of 2, the half frame
// (svHalfColour) draws the band of a region on the plane the glide reaches and keeps its coarse mask, widened for the stroke
// (svBandKeep's e.keepMask, svMaskMargin); the outline pass's stroke of that region over the full frame (svOutlines) reads that
// mask in place of making its own (GLR.drawInverse's st.coarseFrom). The bands and outlines shown, colour from z, Paths off,
// the half resolution forced on, the glide frozen mid-way (the fixed clock: its frames still, the motion under way).
// SCENES, each at its scales, drawn two ways: the mask shared, and each stroke making its own (__cmwSteps({ maskShare: false }):
// the stroke's fallback, as when no mask is kept for it):
//   - the frame is the same picture both ways, byte for byte (held_frames' compare: no channel apart);
//   - controls: the frame is a half frame; shared, masks are kept and read and the frame makes fewer coarse draws; the
//     fallback keeps and reads none.
// The scenes: the pull scene (z² → +1 → exp) with two regions on plane 3 (an annulus and a disc: two masks kept in one frame)
// and a slanted half-plane on plane 2, at ×1 and ×4; two discs on plane 3 tangent to each other (their strokes along each
// other's mask edge), at ×1 and ×8; and z³ then cos with a disc on plane 2. (Inside regions the frame draws the regions'
// mask under the colour and no half frame, svHalfColour's caller: no band of a half frame to share.)
// At dpr 1 the half frame draws no bands (they are drawn at full resolution, SV_HALF_EDGES_DPR): no mask is kept, the frame
// the same both ways. And the masks' life at dpr 2: at most MASK_KEEP held; none once the frame at rest is drawn (a new frame
// drops them); a resize and a lost context drop them, and after each the frame is again the same both ways.
// The edge passes' count and ms each way per frame go in info (a 1-px read of the context before and after each; lavapipe).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 60000, GLIDE_MS = 100, FREEZE = 1e-9, MASK_KEEP = 8;
await view(1440, 900, false, false);
const PULL_SHAPES = [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
  { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 }, { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 }];
const PULL = [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }];
const SKEW = [{ id: 's5', kind: 'disc', c: [1.5, 1], r: 0.8, stage: 3 }, { id: 's6', kind: 'halfplane', a: [0, 0], b: [1, 1], stage: 2 }];
const TANGENT = [{ id: 's7', kind: 'disc', c: [3, 0], r: 1, stage: 3 }, { id: 's8', kind: 'disc', c: [5, 0], r: 1, stage: 3 }];
// [name, steps, shapes, scope, scale, zooms, the plane the glide leaves, x: where it is frozen (at least)]
const SCENES = [
  ['pull with two regions reached', PULL, PULL_SHAPES.concat(SKEW), 'all', 110, [1, 4], 2, 2.3],
  ['pull with tangent discs', PULL, PULL_SHAPES.slice(0, 3).concat(TANGENT), 'all', 110, [1, 8], 2, 2.3],
  ['z³ then cos', [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'cos', params: {}, on: true }], [{ id: 's1', kind: 'disc', c: [0.3, 0.4], r: 0.7, stage: 2 }], 'all', 110, [1], 1, 1.3],
];
// (each edge pass's ms, the GPU's time included: a 1-px read of its context before and after)
const WATCH = `(() => {
  const P = WebGL2RenderingContext.prototype, d = P.drawArrays, px = new Uint8Array(4);
  P.drawArrays = function () { if (!window.__msGL) window.__msGL = this; return d.apply(this, arguments); };
  const sync = () => { const g = window.__msGL; if (g) { const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); } };
  const f = GLR.drawInverse;
  window.__ms = [];
  GLR.drawInverse = function (a) { sync(); const t0 = performance.now(), r = f.apply(this, arguments); sync(); if (a && a.edge) __ms.push(performance.now() - t0); return r; };
  return 1;
})()`;
const half = () => ev('__cmwSteps().half');
const counts = () => ev('({ masks: GLR.coarseMasks, coarse: GLR.inverseCoarseDraws, half: __cmwSteps().half.frames.half })');
// the glide frozen past x on its way from plane `from` (half resolution forced on)
const freeze = async (from, x, what) => {
  await ev(`__cmwSteps({ half: true, clock: 0, go: ${from}, now: true }); 1`);
  await settled({ max: WAIT, until: '!__cmwSteps().moving' });
  // (the clock frozen from the page itself between two frames, once the glide is past x: a frame here takes seconds)
  await ev(`(() => { const iv = setInterval(() => { if (__cmwSteps().x >= ${x}) { __cmwSteps({ clock: ${FREEZE} }); clearInterval(iv); } }, 0);
    __cmwSteps({ clock: ${GLIDE_MS} }); __cmwSteps({ go: ${from + 1} }); return 1; })()`);
  const at = await settled({ max: 120000, until: `__cmwSteps().x >= ${x}`, only: true });
  const xs = await ev('__cmwSteps().x');
  ok(`${what}: the glide frozen past x ${x}, short of plane ${from + 1}`, at.ok && xs < from + 0.9, xs);
};
// the frozen frame drawn each way: -> { share, own } (the frame's counts per half frame drawn, and its edge passes' ms)
const bothWays = async (at) => {
  const r = {};
  for (const [way, on] of [['share', true], ['own', false]]) {
    await ev(`__cmwSteps({ maskShare: ${on} }); 1`);
    const h0 = await half();
    await settled({ max: WAIT, until: `__cmwSteps().half.frames.half > ${h0.frames.half + 2} && ${DRAWN}` });
    ok(`${at}, ${way}: the frozen frame is still`, await grab(at + way), way);
    const c0 = await counts();
    await ev('__ms = [], 1');
    await settled({ max: WAIT, until: `__cmwSteps().half.frames.half > ${c0.half + 2}` });
    const c1 = await counts(), ms = await ev('__ms.slice()'), n = Math.max(1, c1.half - c0.half);
    r[way] = {
      glide: await ev('(g => g && { half: !!g.half, path: g.path, u: g.u })(__cmwSteps().glide)'), frames: n,
      kept: (c1.masks.kept - c0.masks.kept) / n, read: (c1.masks.read - c0.masks.read) / n, held: c1.masks.held,
      coarse: (c1.coarse - c0.coarse) / n, edgePasses: ms.length / n, edgeMs: +(ms.reduce((a, m) => a + m, 0) / n).toFixed(1),
    };
  }
  r.cmp = await compare(at + 'share', at + 'own');
  return r;
};
const setDpr = async (dpr) => {
  // (the window a pixel wider at each ratio: a ratio alone resizes no pane)
  await send('Emulation.setDeviceMetricsOverride', { width: 1440 + dpr, height: 900, deviceScaleFactor: dpr, mobile: false });
  await settled({ max: WAIT });
};
for (const [name, steps, shapes, scope, scale, zooms, from, x] of SCENES) for (const k of zooms) {
  await openSteps(PORT, steps, { shapes, srcView: { cx: 0, cy: 0, s: scale * k } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: '${scope}', T: 0 }); 1`);
  await ev(WATCH);
  await setDpr(2);
  const at = `${name} ×${k}`;
  await freeze(from, x, at);
  const r = info[at] = await bothWays(at);
  ok(`${at}: the frame is the same picture with the mask shared and each stroke making its own (byte for byte)`, !!r.cmp && r.cmp.max === 0, r);
  ok(`${at}: control: the frozen frame is a half frame of the inverse pass, both ways`, ['share', 'own'].every((w) => r[w].glide && r[w].glide.half && r[w].glide.path === 'inverse'), r);
  ok(`${at}: control: shared, masks are kept and read, and the frame makes fewer coarse draws`, r.share.kept > 0 && r.share.read > 0 && r.share.coarse < r.own.coarse, r);
  ok(`${at}: control: each stroke making its own, no mask is kept or read`, r.own.kept === 0 && r.own.read === 0, r);
  ok(`${at}: at most ${MASK_KEEP} masks held`, r.share.held <= MASK_KEEP, r);
  if (name === 'pull with two regions reached') ok(`${at}: control: two masks kept a frame (two regions reached)`, r.share.kept >= 2 && r.share.read >= 2, r);
  await ev('__cmwSteps({ maskShare: true, half: null, clock: 0 }); 1');
  await send('Emulation.clearDeviceMetricsOverride', {});
  await view(1440, 900, false, false);
}
// ---- dpr 1, and the masks' life at dpr 2: the pull scene with two regions reached, ×1 ----
await openSteps(PORT, PULL, { shapes: PULL_SHAPES.concat(SKEW), srcView: { cx: 0, cy: 0, s: 110 } });
await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', T: 0 }); 1`);
await ev(WATCH);
{
  await setDpr(1);
  await freeze(2, 2.3, 'dpr 1');
  const r = info['dpr 1'] = await bothWays('dpr 1');
  ok('dpr 1: the frame is the same picture both ways (byte for byte)', !!r.cmp && r.cmp.max === 0, r);
  ok('dpr 1: no mask is kept or read (the bands drawn at full resolution)', r.share.kept === 0 && r.share.read === 0, r);
  ok('dpr 1: control: the frozen frame is a half frame', !!r.share.glide && r.share.glide.half, r);
}
const life = info.life = {};
await setDpr(2);
await freeze(2, 2.3, 'the masks\' life');
life.frozen = await bothWays('life frozen');
await ev('__cmwSteps({ maskShare: true }); 1');
ok('the masks\' life: frozen, the frame the same both ways and masks held', !!life.frozen.cmp && life.frozen.cmp.max === 0 && life.frozen.share.held > 0, life.frozen);
await ev(`__cmwSteps({ half: null, clock: 0, go: 3, now: true }); 1`);
await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
await settled({ max: WAIT });
life.rest = await ev('GLR.coarseMasks');
ok('the masks\' life: none held once the frame at rest is drawn (a new frame drops them)', life.rest.held === 0, life);
await send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 860, deviceScaleFactor: 2, mobile: false });
await settled({ max: WAIT });
await freeze(2, 2.3, 'after a resize');
life.resized = await bothWays('life resized');
ok('the masks\' life: after a resize, the frame the same both ways, masks kept again at the new size', !!life.resized.cmp && life.resized.cmp.max === 0 && life.resized.share.read > 0, life.resized);
await ev('__cmwSteps({ maskShare: true }); 1');
await ev('(window.__msLose = GLR.gl.getExtension("WEBGL_lose_context"), __msLose.loseContext(), 1)');
ok('the masks\' life: the context lost', (await settled({ max: 10000, only: true, until: '!GLR.ok' })).ok, null);
life.lost = await ev('GLR.coarseMasks');
ok('the masks\' life: a lost context drops them', life.lost.held === 0, life);
await ev('(__msLose.restoreContext(), 1)');
ok('the masks\' life: the context restored and the frame drawn', (await settled({ max: WAIT, only: true, until: `GLR.ok && ${DRAWN}` })).ok, null);
await freeze(2, 2.3, 'after the restore');
life.restored = await bothWays('life restored');
ok('the masks\' life: after the restore, the frame the same both ways, masks kept and read again', !!life.restored.cmp && life.restored.cmp.max === 0 && life.restored.share.read > 0, life.restored);
await ev('__cmwSteps({ maskShare: true, half: null, clock: 0 }); 1');
await send('Emulation.clearDeviceMetricsOverride', {});
await view(1440, 900, false, false);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
