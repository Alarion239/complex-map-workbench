// The steps view's glide frames read on plane a (svCarrySrc, #2862), Everywhere: z + 0.3 -> 1/z -> e^z -> zeta, the zeta
// glide (plane 3 -> 4) held at x = 3.5, drawn from the carried meshes (zeta has no inverse plan):
// - with the colour plane at plane 4, the glide's end, the frame is read on plane 3, not through e^(1/(z + 0.3)) from
//   plane z, whose essential singularity folds a mesh of plane z into shards;
// - the frame's key on plane 3 has zeta's pole at 1 (the glide's poles on that plane, svPolesSrc, from the pole the step
//   declares even where a zero beside it hides it from the search's grid), and so does its polar ring, about 1, at x1/4,
//   x1 and x4; at x4 the ring is an annulus (its inner radius under its outer: the inner search starts a whole-plane cell
//   from the pole, where a larger circle lands past the small view whatever the pole does); with the view centred at 300,
//   the key still has the pole (the search reaches every pole the step declares: no pole's term comes in with a jump);
// - the key's window on plane 3 is the view's box at the glide's start: panned 0.1 to 0.4 of it mid-glide (past
//   recentreClip's shift), held at x4, the key keeps it; after a rest on plane 3 it takes the panned view's; zoomed 1.2
//   times mid-glide it keeps it, 1.6 times it takes the new view's; a held frame runs no pole search of its own;
// - with the colour plane at plane 3, before the glide's end, the frame is read on plane z: on plane 3 the frame at t = 1
//   would not be plane 4's picture.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
await view(1200, 800, false, false);
const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], pattern: 'checker', lines: true, unit: true, snap: true, alpha: 1, outline: true, sheets: false, shapes: [],
  srcView: { cx: 0, cy: 0, s: 60 }, steps: [{ type: 'add', params: { c: '0.3' }, on: true }, { type: 'recip', params: {}, on: true }, { type: 'exp', params: {}, on: true }, { type: 'zeta', params: {}, on: true }] };
const ns = `gsrc${Date.now()}`;
await go(`http://localhost:${PORT}/gl-helpers.html`);
need(await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`), 'the saved state');
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && typeof __cmwSvKey === "function" && typeof __cmwSvRing === "function"' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
const quiet = async () => { await settled({ max: 120000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' }); };
// the frame held at x (x = 3.5: u = 1/2 of the zeta glide) at the scale f of the page's view: what it was read on, its
// key's singular points on plane 3, its ring
const held = async (x, f) => {
  need(await ev(`(__cmwSteps({ go: 3, now: true }), __cmwSet('srcView', ${JSON.stringify({ cx: 0, cy: 0, s: 60 * f })}), 1)`), 'the view');
  await quiet();
  // (the pole searches a frame runs, counted from the hold: none, the idle job's ring sizes made them under the frame's window)
  need(await ev('(globalThis.__svPathStats = {}, 1)'), 'the counts');
  need(await ev(`(__cmwSteps({ x: ${x} }), 1)`), 'the hold');
  // (held mid-glide the thread is moving and the steps view is never ready: the glide's frame drawn, then no frame pending)
  await settled({ max: 120000, until: '(() => { const g = __cmwSteps().glide; return !!g && g.b === 4 && Math.abs(g.u - 0.5) < 1e-9; })()' });
  await settled({ max: 30000 });
  return need(await ev(`(() => { const s = __cmwSteps(), g = s.glide, k = __cmwSvKey(4, ${x - 3}, false, 3); const ps = globalThis.__svPathStats || {}; globalThis.__svPathStats = null; return { T: s.T, path: g && g.path, b: g && g.b, u: g && g.u, read: k.read, sing: k.sing, ring: __cmwSvRing(), poleSync: ps.poleSync || 0 }; })()`), 'the frame');
};
const near = (p, q) => !!p && Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6;
need(await ev('(__cmwSet("morphPaths", false), __cmwSteps({ scope: "all", surf: "plane", go: 3, now: true }), 1)'), 'the steps view');
await quiet();
// ---- the colour plane at plane 4, the glide's end ----
for (const f of [0.25, 1, 4]) {
  const r = info[`x${f}`] = await held(3.5, f);
  ok(`x${f}: the zeta glide's frame is drawn from the carried meshes, the colour plane at plane 4`, r.path === 'mesh' && r.b === 4 && r.T === 4, r);
  ok(`x${f}: the frame is read on plane 3`, r.read === 3, r);
  ok(`x${f}: the key on plane 3 has zeta's pole at 1`, Array.isArray(r.sing) && r.sing.some((p) => near(p, [1, 0])), r.sing);
  ok(`x${f}: the outer ring is the polar ring about 1`, !!r.ring && typeof r.ring.m === 'string' && r.ring.m.includes('polar') && near(r.ring.c, [1, 0]), r.ring);
  ok(`x${f}: the polar ring is an annulus (inner radius under the outer)`, !!r.ring && r.ring.r1 < r.ring.r2, r.ring);
  ok(`x${f}: the held frame runs no pole search of its own (the idle job's, under the same window)`, r.poleSync === 0, r);
}
// ---- the key's window held for the glide: a pan past recentreClip's shift (0.3 of the window) mid-glide keeps it; a rest takes it anew ----
{
  const r0 = info['x4 pan'] = { before: null, steps: [] };
  need(await ev(`(__cmwSteps({ go: 3, now: true }), __cmwSet('srcView', { cx: 0, cy: 0, s: 240 }), 1)`), 'the x4 view');
  await quiet();
  need(await ev('(__cmwSteps({ x: 3.5 }), 1)'), 'the hold');
  await settled({ max: 120000, until: '(() => { const g = __cmwSteps().glide; return !!g && g.b === 4 && Math.abs(g.u - 0.5) < 1e-9; })()' });
  await settled({ max: 30000 });
  const win = async () => need(await ev('(() => { const k = __cmwSvKey(4, 0.5, false, 3); return { read: k.read, win: k.win, R: k.R }; })()'), 'the key');
  r0.before = await win();
  const w0 = r0.before.win, span = w0.x1 - w0.x0;
  for (const f of [0.1, 0.2, 0.3, 0.4]) {
    need(await ev(`(__cmwSet('srcView', { cx: ${f * span}, cy: 0, s: 240 }), 1)`), 'the pan');
    await settled({ max: 30000 });
    r0.steps.push(Object.assign({ cx: f * span }, await win()));
  }
  ok('x4, held at x 3.5: the frame is read on plane 3', r0.before.read === 3, r0.before);
  ok('x4, held: panned 0.1 to 0.4 of the window mid-glide, the key keeps its window', r0.steps.every((q) => q.read === 3 && JSON.stringify(q.win) === JSON.stringify(w0) && q.R === r0.before.R), r0);
  need(await ev(`(__cmwSteps({ go: 3, now: true }), 1)`), 'the rest');
  await quiet();
  need(await ev('(__cmwSteps({ x: 3.5 }), 1)'), 'the hold again');
  await settled({ max: 120000, until: '(() => { const g = __cmwSteps().glide; return !!g && g.b === 4 && Math.abs(g.u - 0.5) < 1e-9; })()' });
  await settled({ max: 30000 });
  const after = r0.after = await win();
  ok('x4: after a rest on plane 3, the key takes the panned view\'s window', after.read === 3 && after.win.x0 > w0.x0 + 0.3 * span, after);
  // (a zoom mid-glide: within SV_SRC_KEY_ZOOM, 1.35, the window is kept; past it, taken again at the new scale)
  const cx = (after.win.x0 + after.win.x1) / 2;
  need(await ev(`(__cmwSet('srcView', { cx: ${cx}, cy: 0, s: 240 * 1.2 }), 1)`), 'a small zoom');
  await settled({ max: 30000 });
  const z1 = r0.zoom12 = await win();
  need(await ev(`(__cmwSet('srcView', { cx: ${cx}, cy: 0, s: 240 * 1.6 }), 1)`), 'a zoom');
  await settled({ max: 30000 });
  const z2 = r0.zoom16 = await win();
  ok('x4, held: zoomed 1.2 times mid-glide, the key keeps its window', z1.read === 3 && JSON.stringify(z1.win) === JSON.stringify(after.win), r0);
  ok('x4, held: zoomed 1.6 times mid-glide, the key takes the view\'s window at the new scale', z2.read === 3 && Math.abs(z2.R * 1.6 - after.R) < 1e-6 * after.R, r0);
  need(await ev(`(__cmwSteps({ go: 3, now: true }), __cmwSet('srcView', { cx: 0, cy: 0, s: 60 }), 1)`), 'the view back');
  await quiet();
}
// ---- the view far from the pole: the key keeps it (the search reaches every pole the step declares, wherever it is) ----
{
  // (panned on plane z, where clipWin, the grids' window, follows the view: on a later plane it stays)
  need(await ev(`(__cmwSteps({ go: 0, now: true }), __cmwSet('srcView', { cx: 300, cy: 0, s: 60 }), 1)`), 'the far view');
  await quiet();
  need(await ev('(__cmwSteps({ go: 3, now: true }), 1)'), 'plane 3');
  await quiet();
  need(await ev('(__cmwSteps({ x: 3.5 }), 1)'), 'the hold');
  await settled({ max: 120000, until: '(() => { const g = __cmwSteps().glide; return !!g && g.b === 4 && Math.abs(g.u - 0.5) < 1e-9; })()' });
  await settled({ max: 30000 });
  const r = info['far view'] = need(await ev('(() => { const k = __cmwSvKey(4, 0.5, false, 3); return { read: k.read, sing: k.sing, win: k.win }; })()'), 'the far frame');
  ok('the view centred at 300: the grids\' window is about it, far from 1', !!r.win && r.win.x0 > 200, r.win);
  ok('the view centred at 300: the frame is read on plane 3', r.read === 3, r);
  ok('the view centred at 300: the key on plane 3 still has zeta\'s pole at 1, far past the search grids\' box', Array.isArray(r.sing) && r.sing.some((p) => near(p, [1, 0])), r);
  need(await ev(`(__cmwSteps({ go: 0, now: true }), __cmwSet('srcView', { cx: 0, cy: 0, s: 60 }), 1)`), 'the view back');
  await quiet();
}
// ---- the colour plane at plane 3, before the glide's end ----
{
  need(await ev('(__cmwSteps({ T: 3 }), 1)'), 'the colour plane');
  const r = info['T = 3'] = await held(3.5, 1);
  ok('the colour plane at plane 3: the frame is drawn from the carried meshes', r.path === 'mesh' && r.T === 3, r);
  ok('the colour plane at plane 3: the frame is read on plane z', r.read === 0, r);
}
return { pass: fails.length === 0, fails, info };
