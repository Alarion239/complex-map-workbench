// The shards of ζ's glide frames drawn from the carried meshes (#3099): ζ alone, coloured from w1 (T 1), Everywhere, the
// Plane, opacity 1, the default pattern, srcView s 60 times each scale factor of SCALES, 1440 x 900. ζ's glide has no
// inverse pass Everywhere (a Newton inverse with neither seeds nor every root), so its carried-mesh frame is what the
// page shows. Each frame is held at u (__cmwSteps({ x: u })) and read once the idle jobs' parts are done (svReady's
// poles, ring and meshes) and two reads STILL_MS apart are the same picture: the preimage grids, built by the idle job
// after the hold, change the frame.
// The reference is the same held frame with the carried meshes MESH_SCALE times finer (__cmwSteps({ meshScale }): the
// whole plane's mesh, the plain ring's, the polar ring's cells a turn and the preimage grids'). A shard is a cell whose
// image is too coarse for the map there: drawn finer, it lands elsewhere. So the count is of the pixels more than
// APART levels apart (largest channel) between the two frames:
// - at x1 and x4, at each u of US: at most SHARD_MAX[f] pixels. On 15cb5d830 (llvmpipe) x1 reads 88k to 130k, nearly all
//   in the pane's right third (orange and pink shards along the pink region's edge, a spike at u 0.7); x4 reads 91 to
//   765, its frames smooth (the bound keeps them so);
// - at x1/4 the finer frame is no reference: it draws straight-edged wedges of its own, a different one at each factor,
//   in cells a finer base does not refine (the stretched cells past clipWin). Its counts are kept in info, not judged;
// - controls: each frame is drawn from the carried meshes (the glide's record's path 'mesh') and reads still.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { grab, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALES = [1, 4, 0.25], US = [0.6, 0.7, 0.8, 0.875], MESH_SCALE = 4, APART = 40, STILL_MS = 2000;
const SHARD_MAX = { 1: 1500, 4: 1500 };
await view(1440, 900, false, false);
const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], lines: true, unit: true, snap: true, alpha: 1, outline: true, sheets: false, shapes: [],
  srcView: { cx: 0, cy: 0, s: 60 }, steps: [{ type: 'zeta', params: {}, on: true }] };
const ns = `zshard${Date.now()}`;
await go(`http://localhost:${PORT}/gl-helpers.html`);
need(await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`), 'the saved state');
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function"' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
await wordsOff();
const quiet = () => settled({ max: 120000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
need(await ev(`(__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: 1 }), 1)`), 'the steps view');
await quiet();
// (the held frame kept as tag once the idle jobs' parts are done and two reads STILL_MS apart agree; false when it never settles)
const JOBS = "(() => { const p = __cmwSteps().ready.parts; return ['poles', 'ring', 'meshes'].every((k) => !p[k] || p[k].done === p[k].total); })()";
const still = async (tag) => {
  for (let i = 0; i < 20; i++) {
    await settled({ max: 120000, until: JOBS });
    await settled({ max: 30000 });
    if (!(await grab(tag))) return false;
    await ev(`new Promise((r) => setTimeout(() => r(1), ${STILL_MS}))`);
    await settled({ max: 120000, until: JOBS });
    await settled({ max: 30000 });
    if (!(await grab(tag + '#'))) return false;
    if (await ev(`(() => { const a = window.__heldPx[${JSON.stringify(tag)}], b = window.__heldPx[${JSON.stringify(tag + '#')}]; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; })()`)) return true;
  }
  return false;
};
// (the pixels more than APART apart between two kept frames, and how many lie in each third of the pane, left to right)
const apart = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width, thirds = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${APART}) { n++; thirds[Math.min(2, Math.floor(3 * ((i / 4) % W) / W))]++; }
  return { n, thirds }; })()`, 60000);
for (const f of SCALES) {
  need(await ev(`(__cmwSteps({ go: 0, now: true }), __cmwSet('srcView', ${JSON.stringify({ cx: 0, cy: 0, s: 60 * f })}), 1)`), 'the view');
  await quiet();
  for (const u of US) {
    const at = `x${f}, u ${u}`;
    need(await ev(`(__cmwSteps({ x: ${u} }), 1)`), 'the hold');
    await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && g.b === 1 && Math.abs(g.u - ${u}) < 1e-9; })()` });
    const s1 = await still(at), path1 = await ev('__cmwSteps().glide.path');
    need(await ev(`(__cmwSteps({ meshScale: ${MESH_SCALE} }), 1)`), 'the finer meshes');
    const s4 = await still(at + ' fine'), path4 = await ev('__cmwSteps().glide.path');
    need(await ev('(__cmwSteps({ meshScale: 1 }), 1)'), 'the page\'s meshes');
    const r = info[at] = Object.assign({ path: path1 }, s1 && s4 ? await apart(at, at + ' fine') : { n: null });
    ok(`${at}: control: the frame is drawn from the carried meshes, at both sizes`, path1 === 'mesh' && path4 === 'mesh', { path1, path4 });
    ok(`${at}: control: the frame reads still, at both sizes`, s1 && s4, { s1, s4 });
    if (SHARD_MAX[f] != null) ok(`${at}: at most ${SHARD_MAX[f]} pixels more than ${APART} levels from the frame drawn ${MESH_SCALE} times finer`, r.n != null && r.n <= SHARD_MAX[f], r);
  }
}
return { pass: fails.length === 0, fails, info };
