// The lines' pieces drawn by the template's index (GLR.drawLines, src/gl/04-line-pieces.js) are the same picture as
// the same triangles drawn in vertex order (GLR._lineArrays): on the glide scenes of tools/glide_perf.js (its stateOf
// and RUNS), the default example (Everywhere and Inside regions), z² then z + 0.2 z̄, and (z² − 1)/(z² + 1), each held
// at rest on plane z and at places between planes, the left pane drawn both ways differs in no pixel. Controls: each
// frame settles and draws its outlines (GLR.drawLines calls in it), the index draws them unless _lineArrays is set and
// nothing draws by it when it is, and the frame drawn again by the index is the same frame.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { stateOf, RUNS } = process.mainModule.require(path.join(DIR, '..', '..', 'tools', 'glide_perf.js'));
// a frame drawn and settled: the links in, no frame pending, the paths' selection for this source landed where Paths
// draws any (paths.ready, on a frame between planes: the paths are chosen in the background and drawn once they land;
// at rest there is no source), no reversion table being built for it and no fade under way (the peeled layers' settle,
// a table's frame fading out over the one it replaces)
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const STILL = '((p) => !p.on || !p.src || p.ready)(__cmwSteps().paths) && !GLR.carryLayerState().fading && !__cmwGlideRev().busy'
  + ' && !__cmwGlideRev().fading';
const SCENES = [
  { name: 'the default example, Everywhere', run: 'def', xs: [0, 0.4, 1.3] },
  { name: 'the default example, Inside regions', run: 'defin', xs: [0, 0.4, 1.3] },
  { name: 'z² then z + 0.2 z̄', run: 'poly', xs: [0, 0.4, 1.3] },
  { name: '(z² − 1)/(z² + 1)', run: 'rat', xs: [0, 0.4, 0.8] },
];
await view(1440, 900, false, false);
// (the left pane held at place x (a glide's frame between planes reads as moving), drawn again there until two frames
// in a row are the same picture (what a frame's own jobs refine after it is drawn), at most SETTLE_DRAWS times; the
// lines by the index or not: its GLR.drawLines calls, the instanced draws in them by kind, its draws and pixels, kept
// as key)
const SETTLE_DRAWS = 6;
const frameAt = async (x, arrays, key) => {
  await ev(`GLR._lineArrays = ${arrays}, 1`);
  let draws = 0, same = false;
  while (!same && draws < SETTLE_DRAWS) {
    for (const y of [x + 1e-7, x]) {
      await ev(`__li.n = 0, __li.el = 0, __li.ar = 0, __cmwSteps({ x: ${y} }), 1`);
      await settled({ max: 180000, until: `Math.abs(__cmwSteps().x - ${y}) < 1e-9 && ${DRAWN} && ${STILL}` });
    }
    draws++;
    same = await ev(`(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const p = window.__liPrev, eq = !!p && p.length === d.length && p.every((v, i) => v === d[i]);
      window.__liPrev = d; return eq; })()`);
  }
  return ev(`(() => { window.__liImg = window.__liImg || {}; __liImg[${JSON.stringify(key)}] = __liPrev; window.__liPrev = null; return { n: __li.n, el: __li.el, ar: __li.ar, draws: ${draws}, same: ${same} }; })()`);
};
const diff = (a, b) => ev(`(() => { const A = __liImg[${JSON.stringify(a)}], B = __liImg[${JSON.stringify(b)}]; let n = 0; for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) n++; return { n, of: A.length }; })()`);
for (const sc of SCENES) {
  await loadView('steps', 'lidx' + Date.now(), stateOf(sc.run));
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: '${RUNS[sc.run][2]}' }), 1`);
  // (GLR.drawLines counted, and the instanced draws made inside it: drawElementsInstanced the index's,
  // drawArraysInstanced vertex order's)
  await ev(`(() => { const f = GLR.drawLines, P = WebGL2RenderingContext.prototype, de = P.drawElementsInstanced, da = P.drawArraysInstanced;
    window.__li = { n: 0, el: 0, ar: 0, on: 0 };
    P.drawElementsInstanced = function (...a) { if (__li.on) __li.el++; return de.apply(this, a); };
    P.drawArraysInstanced = function (...a) { if (__li.on) __li.ar++; return da.apply(this, a); };
    GLR.drawLines = function (res, st) { __li.n++; __li.on++; try { return f.call(this, res, st); } finally { __li.on--; } };
    return 1; })()`);
  const rows = info[sc.name] = [];
  for (const x of sc.xs) {
    const byIndex = await frameAt(x, false, 'i' + x), inOrder = await frameAt(x, true, 'a' + x), again = await frameAt(x, false, 'j' + x);
    rows.push({ x, calls: [byIndex, inOrder, again], diff: await diff('i' + x, 'a' + x), self: await diff('i' + x, 'j' + x) });
  }
  await ev('GLR._lineArrays = false, 1');
  ok(`${sc.name}, at ${sc.xs.join(', ')}: control: each frame draws its outlines`, rows.every((r) => r.calls[0].n > 0 && r.calls[1].n > 0), rows);
  ok(`${sc.name}, at ${sc.xs.join(', ')}: control: each frame settles (two draws in a row the same picture)`, rows.every((r) => r.calls.every((c) => c.same)), rows);
  // (drawLines' other instanced draws are in vertex order either way: the control is on the index's)
  ok(`${sc.name}, at ${sc.xs.join(', ')}: control: _lineArrays takes effect: the index draws the lines, and in vertex order nothing does`,
    rows.every((r) => r.calls[0].el > 0 && r.calls[2].el > 0 && r.calls[1].el === 0 && r.calls[1].ar > 0), rows);
  ok(`${sc.name}, at ${sc.xs.join(', ')}: control: the frame drawn again by the index is the same frame`, rows.every((r) => r.self.n === 0), rows);
  ok(`${sc.name}, at ${sc.xs.join(', ')}: the lines drawn by the template's index and in vertex order differ in no pixel`, rows.every((r) => r.diff.n === 0), rows);
}
return { pass: !fails.length, fails, info };
