// A still carried Landscape frame's refined cells, split (#3146): as the frame's refinement is built between frames, a
// pass sorts each refined grid's cells into those none of whose triangles the refined draw leaves out and the others,
// read back fenced in the build's steps (carryBuildStep, or carrySplitStep's tasks for a split made after); a frame of
// that refinement then draws the first with shared vertices, one instance a cell, and the others one instance a
// triangle, as before. Two scenes on the Landscape, All at once, each frame held at
// u 0.5: z² then z + 0.5 with a disc, and √ then log (a cut and a branch point in view), whose split sends every other
// cell down the per-triangle draw as well (GLR._lw.splitOdd: a refined cell is seldom cut, as the levels pass leaves a
// cell unrefined where a base triangle is, so this frame draws both kinds in their order whatever its cells). Per scene:
// - control: the split is read, with cells in it (and in the second scene, cells drawn one instance a triangle);
// - control: a redraw with the split draws its clean cells by shared vertices (an indexed instanced draw in the refined
//   draw), and with the split off (GLR._lw.noSplit) none does;
// - held, after an orbit (the camera turned while held, the frame refined again) and parked at the same place: the left
//   pane's pixels with the split are those with it off (FNV-1a over canvasL's RGBA);
// in the first scene, around a lost and restored context (WEBGL_lose_context):
// - control: before it, the splits' GL objects (index patterns, vertex array, lists) are held, all of the context;
// - after it, and the frame held at another place, none held is of the lost context (a split drawn with them would leave
//   its cells out), and the pixels with the split are those without it;
// and once, over both scenes: no read of the split waits for the GPU: every fence wait in the build's steps and the
// split's tasks has timeout 0, and each read follows a wait that found its fence signalled.
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const U = 0.5, YAW = 0.35;
const SCENES = [
  { tag: 'z² then z + 0.5', restore: true, shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }],
    steps: [{ on: true, type: 'pown', params: { n: 2 } }, { on: true, type: 'add', params: { c: '0.5' } }], srcView: { cx: 0, cy: 0, s: 52 }, odd: false },
  { tag: '√ then log', shapes: [],
    steps: [{ on: true, type: 'root', params: { n: 2, cut: 180 } }, { on: true, type: 'log', params: { cut: 180, k: 0 } }], srcView: { cx: 0, cy: 0, s: 75 }, odd: true },
];
await view(1200, 800, false, false);
// (in the page: the fence waits and reads inside the build's steps and the split's tasks, and the indexed draws inside
// the refined draw)
const WATCH = `(() => { if (window.__lsp) return 1; const W = window.__lsp = { waits: [], reads: [], shared: 0 }, g = GLR.gl;
  let lastOk = false;
  const inSplit = () => /carrySplitStep|carryBuildStep/.test(new Error().stack || '');
  const cw = g.clientWaitSync.bind(g), gb = g.getBufferSubData.bind(g), de = g.drawElementsInstanced.bind(g);
  g.clientWaitSync = (s, f, t) => { const r = cw(s, f, t); if (inSplit()) { W.waits.push(t); lastOk = r === g.ALREADY_SIGNALED || r === g.CONDITION_SATISFIED; } return r; };
  g.getBufferSubData = (...a) => { if (inSplit()) W.reads.push(lastOk ? 1 : 0); return gb(...a); };
  g.drawElementsInstanced = (...a) => { if (/drawRefined/.test(new Error().stack || '')) W.shared++; return de(...a); };
  return 1; })()`;
const HASH = `(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0; return h.toString(16).padStart(8, '0'); })()`;
const QUIET = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending && !__cmwLandRf().pending';
// (refined and its splits read: quiet, and no split read for 1.5 s)
const splitDone = async () => {
  let last = -1, t = Date.now();
  for (let i = 0; i < 240; i++) {
    await settled({ max: 60000, panes: false, until: QUIET });
    const m = await ev('(__cmwLandRf().split || {}).made');
    if (m === last && Date.now() - t > 1500) return m;
    if (m !== last) { last = m; t = Date.now(); }
    await new Promise((res) => setTimeout(res, 250));
  }
  return last;
};
// (the GL layer's test switches for scene sc, besides noSplit: splitOdd in the second)
const lw = (sc, off) => JSON.stringify(Object.assign({}, sc.odd ? { splitOdd: true } : {}, off ? { noSplit: true } : {}));
// the frame redrawn with the split off, then on, then off again: each one's hash and its indexed refined draws
const redraws = async (sc, redraw) => {
  const r = {};
  for (const [k, off] of [['off', true], ['on', false], ['off2', true]]) {
    await ev(`(GLR._lw = ${lw(sc, off)}, __lsp.shared = 0, 1)`);
    await ev(`new Promise((res) => { ${redraw}; requestAnimationFrame(() => requestAnimationFrame(() => res(1))); })`);
    await settled({ max: 60000, panes: false, until: QUIET });
    r[k] = { h: await ev(HASH), shared: await ev('__lsp.shared') };
  }
  await ev(`(GLR._lw = ${lw(sc, false)}, 1)`);
  return r;
};
const fence = { waits: [], reads: [] };
const same = (tag, r) => ok(`${tag}: the pixels with the split are those without it`, r.on.h === r.off.h && r.off.h === r.off2.h, r);
try {
  for (const sc of SCENES) {
    const ns = 'landsplit' + Date.now();
    await loadView('steps', ns, { shapes: sc.shapes, steps: sc.steps, srcView: sc.srcView });
    await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
    const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!GLR.carryRfStats && typeof __cmwLandRf === "function"' });
    if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
    await ev(WATCH);
    await ev(`(GLR._lw = ${lw(sc, false)}, 1)`);
    await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
    await settled({ max: 120000, panes: false, until: '!!__cmwSteps().ready && __cmwSteps().ready.ready' });
    await ev(`__cmwSteps({ x: ${U - 0.05} }); 1`);
    await settled({ max: 60000, panes: false, until: QUIET });
    await ev(`__cmwSteps({ x: ${U} }); 1`);
    await splitDone();
    const st = info[sc.tag + ': split'] = await ev('__cmwLandRf().split || {}');
    ok(`${sc.tag}: the split is read, with cells in it (control)`, st.made > 0 && st.cells > 0, st);
    if (sc.odd) ok(`${sc.tag}: some of its cells are drawn one instance a triangle, and some by shared vertices (control)`, st.dirty > 0 && st.dirty < st.cells, st);
    const held = info[sc.tag + ': held'] = await redraws(sc, `__cmwSteps({ x: ${U} })`);
    ok(`${sc.tag}: with the split a redraw draws clean cells by shared vertices, and with it off none (control)`, held.on.shared > 0 && held.off.shared === 0 && held.off2.shared === 0, held);
    same(`${sc.tag}, held`, held);
    const cam = await ev(`__cmwCam('L')`);
    await ev(`__cmwCam('L', { yaw: ${cam.yaw} + ${YAW} }), 1`);
    await splitDone();
    same(`${sc.tag}, after an orbit`, info[sc.tag + ': orbit'] = await redraws(sc, `__cmwSteps({ x: ${U} })`));
    await ev(`__cmwCam('L', { yaw: ${cam.yaw} }), 1`);
    await ev(`__cmwSteps({ park: ${U} }); 1`);
    await splitDone();
    same(`${sc.tag}, parked`, info[sc.tag + ': parked'] = await redraws(sc, '__cmwSteps({ x: __cmwSteps().x })'));
    const f = await ev('({ waits: __lsp.waits, reads: __lsp.reads })');
    fence.waits.push(...f.waits); fence.reads.push(...f.reads);
    if (sc.restore) {
      const before = info[sc.tag + ': GL objects before the loss'] = await ev('__cmwLandRf().splitLive');
      ok(`${sc.tag}: before a lost context, the splits' GL objects are held, all of the context (control)`, !!before && before.n > 0 && before.dead === 0, before);
      await ev('(window.__lspLose = GLR.gl.getExtension("WEBGL_lose_context"), __lspLose.loseContext(), 1)');
      await settled({ max: 10000, only: true, until: '!GLR.ok' });
      await ev('(__lspLose.restoreContext(), 1)');
      await settled({ max: 120000, panes: false, until: 'GLR.ok && __cmwSteps().ready.ready === true' });
      await ev(`__cmwSteps({ x: ${U + 0.05} }); 1`);
      await splitDone();
      const again = info[sc.tag + ': restored'] = await redraws(sc, `__cmwSteps({ x: ${U + 0.05} })`);
      again.live = await ev('__cmwLandRf().splitLive');
      ok(`${sc.tag}, after a lost and restored context: no split GL object held is of the lost context`, !!again.live && again.live.dead === 0, again);
      same(`${sc.tag}, after a lost and restored context`, again);
    }
  }
  const w = info.fence = fence;
  ok('no read of the split waits for the GPU: its fence waits have timeout 0, and each read follows a signalled one', w.reads.length > 0 && w.waits.every((t) => t === 0) && w.reads.every((x) => x === 1), w);
} finally {
  await ev('(GLR._lw = null, 1)').catch(() => {});
}
return { pass: fails.length === 0, fails, info };
