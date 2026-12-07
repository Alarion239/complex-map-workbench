// The lines' pieces drawn by the template's index (GLR.drawLines, src/gl/04-line-pieces.js) are the same picture as
// the same triangles drawn in vertex order (GLR._lineArrays): on the glide scenes of tools/glide_perf.js, the default
// example (Everywhere and Inside regions), z² then z + 0.2 z̄, and (z² − 1)/(z² + 1), each held at rest on plane z and
// at places between planes, the left pane drawn both ways differs in no pixel. Controls: each frame draws its outlines
// (GLR.drawLines calls in it), and the frame drawn again by the index is the same frame.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const DEF = {
  shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }],
  srcView: { cx: 0, cy: 0, s: 52 },
};
const SCENES = [
  { name: 'the default example, Everywhere', st: DEF, scope: 'all', xs: [0, 0.4, 1.3] },
  { name: 'the default example, Inside regions', st: DEF, scope: 'in', xs: [0, 0.4, 1.3] },
  { name: 'z² then z + 0.2 z̄', st: { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } }, scope: 'all', xs: [0, 0.4, 1.3] },
  { name: '(z² − 1)/(z² + 1)', st: { shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.8 }], steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } }, scope: 'all', xs: [0, 0.4, 0.8] },
];
await view(1440, 900, false, false);
// (the left pane held at place x (a glide's frame between planes reads as moving), drawn again there, the lines by the
// index or not: its GLR.drawLines calls and pixels, kept as key)
const frameAt = async (x, arrays, key) => {
  await ev(`GLR._lineArrays = ${arrays}, 1`);
  for (const y of [x + 1e-7, x]) {
    await ev(`__li.n = 0, __cmwSteps({ x: ${y} }), 1`);
    await settled({ max: 180000, until: `Math.abs(__cmwSteps().x - ${y}) < 1e-9 && ${DRAWN}` });
    await sleep(600);
  }
  return ev(`(() => { const c = document.getElementById('canvasL'); window.__liImg = window.__liImg || {}; __liImg[${JSON.stringify(key)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return __li.n; })()`);
};
const diff = (a, b) => ev(`(() => { const A = __liImg[${JSON.stringify(a)}], B = __liImg[${JSON.stringify(b)}]; let n = 0; for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) n++; return { n, of: A.length }; })()`);
for (const sc of SCENES) {
  await loadView('steps', 'lidx' + Date.now(), sc.st);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: '${sc.scope}' }), 1`);
  await ev(`(() => { const f = GLR.drawLines; window.__li = { n: 0 }; GLR.drawLines = function (res, st) { __li.n++; return f.call(this, res, st); }; return 1; })()`);
  const rows = info[sc.name] = [];
  for (const x of sc.xs) {
    const byIndex = await frameAt(x, false, 'i' + x), inOrder = await frameAt(x, true, 'a' + x), again = await frameAt(x, false, 'j' + x);
    rows.push({ x, calls: [byIndex, inOrder, again], diff: await diff('i' + x, 'a' + x), self: await diff('i' + x, 'j' + x) });
  }
  await ev('GLR._lineArrays = false, 1');
  ok(`${sc.name}, at ${sc.xs.join(', ')}: control: each frame draws its outlines`, rows.every((r) => r.calls[0] > 0 && r.calls[1] > 0), rows);
  ok(`${sc.name}, at ${sc.xs.join(', ')}: control: the frame drawn again by the index is the same frame`, rows.every((r) => r.self.n === 0), rows);
  ok(`${sc.name}, at ${sc.xs.join(', ')}: the lines drawn by the template's index and in vertex order differ in no pixel`, rows.every((r) => r.diff.n === 0), rows);
}
return { pass: !fails.length, fails, info };
