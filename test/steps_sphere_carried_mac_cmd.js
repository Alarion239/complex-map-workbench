// The Mac row of the carried mesh's sheet copies on the Sphere (#3561, drawCarriedGlobe's st.carriedCopies): what the
// copies cost a frame, and how much of it is the vertex stage's. A benchmark with no verdict (ci/browser_suites.js
// EXCLUDED); run on the Mac, its numbers pick the lever.
// Per scene, on the carried mesh's path (z⁵ − 5z, which has no inverse plan, then a root onto the root's plane w2):
// √ (1 copy) and ∛ (2), on the desk (1440 x 900) at dpr 1 and dpr 2, Everywhere, lines, paths and strokes hidden.
// The left pane's frame ms (__cmwTime(1): renderLeft and a pixel read back, so the GPU's frame is waited for), held
// at each of PLACES of the glide from w1 to w2, ROUNDS rounds, the three modes taken in turn:
// - on: the copies as the page draws them;
// - off: the copies left out (GLR._carriedCopies.off);
// - scissor: the copies drawn in a 1 px scissor (GLR._carriedCopies.scissor), so their vertex stage runs and almost
//   no fragment does.
// The copies are drawn whole in every mode (GLR.copyMask false: the principal sheet's cover, #3585, left out), so the
// split is the copies' own.
// Per row the median and the 95th percentile of each mode; cost, on's median less off's; vertex, scissor's less off's;
// and vertexShare, vertex over cost. drawn checks that each mode drew the copies it says.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, info}: info.rows, info.drawnBy.
const info = { rows: [] };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PLACES = [0.2, 0.35, 0.5, 0.65, 0.8], ROUNDS = 6, MODES = ['on', 'off', 'scissor'];
const QUIET_UNTIL = "window.__cmwSteps && __cmwSteps().ready.ready && !__cmwSteps().anim && !__cmwSteps().play && !(window.__cmwSphere && __cmwSphere().running)";
const quiet = () => settled({ floor: 400, max: 30000, until: QUIET_UNTIL });
const STATE = (n) => ({ v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, shapes: [], steps: [{ type: 'custom', params: { expr: 'z^5-5z', cut: 180 }, on: true }, { type: 'root', params: { n, cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 90 } });
const SCENES = [{ id: '√', n: 2 }, { id: '∛', n: 3 }];
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))].toFixed(2); };
const open = async (sc) => {
  const ns = `macc${Date.now()}`;
  await seed(ns, STATE(sc.n));
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function'` });
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'sphere', go: 1, now: true }); __cmwSteps({ park: 1 }); 1`);
  await quiet();
};
const at = async (u, mode) => {
  await ev(`GLR._carriedCopies = { off: ${mode === 'off'}, scissor: ${mode === 'scissor'}, drawn: 0 }; GLR.copyMask = false; 1`);
  await hold(1 + u); await ev(`__cmwSteps({ x: ${1 + u} }); 1`); await settled({ max: 30000 });
};
for (const dpr of [1, 2]) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: dpr, mobile: false });
  for (const sc of SCENES) {
    await open(sc);
    await at(0.5, 'on');
    const g = await ev('(() => { const g = __cmwSvGlobe(0, 0); return { path: g.path, sheets: g.sheets }; })()');
    const row = { dpr, scene: sc.id, path: g.path, copies: (g.sheets || 1) - 1, drawn: {} };
    const t = { on: [], off: [], scissor: [] };
    for (let r = 0; r < ROUNDS; r++) for (const u of PLACES) for (let k = 0; k < MODES.length; k++) {
      const mode = MODES[(k + r) % MODES.length];
      await at(u, mode);
      await ev('__cmwTime(1)');
      t[mode].push((await ev('__cmwTime(1)')).left);
      row.drawn[mode] = Math.max(row.drawn[mode] || 0, await ev('GLR._carriedCopies.drawn'));
    }
    await ev('GLR._carriedCopies = null; 1');
    for (const m of MODES) row[m] = { median: q(t[m], 0.5), p95: q(t[m], 0.95) };
    row.n = t.on.length;
    row.cost = +(row.on.median - row.off.median).toFixed(2);
    row.vertex = +(row.scissor.median - row.off.median).toFixed(2);
    row.vertexShare = row.cost > 0 ? +(row.vertex / row.cost).toFixed(3) : null;
    info.rows.push(row);
  }
}
info.drawnBy = await ev("(() => { const c = document.createElement('canvas').getContext('webgl2'); const x = c && c.getExtension('WEBGL_debug_renderer_info'); return x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; })()");
return { pass: true, info };
