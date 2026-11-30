// The steps view's glide of Γ by its series-reversion table (#1937, build plan PR 4b; 03-glide-rev.js):
// - Γ alone, Everywhere, at a window 9.4 × 8 about −0.5: a table is built in the worker (__cmwGlideRev: one in use,
//   nothing failed), and the glide's frames at u = 0.25, 0.5 and 0.75 are drawn by the inverse pass with Γ's REV op
//   between its two affine maps (the glide's ops AFF, REV, AFF), each matching the CPU reference (test/lib/held_frames.js's
//   GI_REF: at a grid of pixels w the front point z of plane z with H_u(z) = w, by Newton's method from seeds over the
//   window, here from 16 × 12 seeds, as Γ takes a value many times, at pixels every 6 px; coloured as plane z's parked
//   frame colours z) away from the colour lines, more than 6 levels off in a channel on at most 0.2 % of the pixels (the
//   exact images' tolerance, steps_glide_inverse_cmd), over more than 100 pixels (30 at u = 0.25, where most front points
//   lie off plane z's canvas); with REV off
//   (__cmwGlideRev({ off: true })) those frames take the carried mesh, as before (Everywhere under a Newton inverse);
// - Γ with a disc (r 0.9 about 0, steps_glide_inverse_cmd's Γ scene) at u = 0.25 and 0.5: REV's frames match the CPU
//   reference, and with REV off the frames are Newton's (a NEWT op), as before, the same as REV's within that tolerance;
// - zoomed out four times, past the table's guard: the glide plans without the table again, and one for the new view is
//   asked for.
// The thread is set directly (__cmwSteps({ x })). A command file for a CDP daemon (test/cdp_kit README); CI runs it in
// the views shard (ci/browser_shards.js). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { GI_REF } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const ready = () => settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwGlideRev === "function" && !!window.GLR && !!document.querySelector("#svStrip")' });
const HELP = `window.__gi = window.__gi || {};
window.__giGrab = () => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
window.__giSmooth = (A, B) => { const q = __pxDiff(A.d, B.d, { W: A.W, H: A.H, tol: 6, step: 3, edge: [3, 3], away: 12 }); return { n: q.n, over: +q.frac.toFixed(5) }; };
${GI_REF}
1`;
// the frame at thread place x once one was drawn there by the inverse pass, and its record (ops: the kinds inverted)
const at = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(${Math.floor(x)} + g.u - ${x}) < 1e-9 && g.path === 'inverse'; })()` });
  await ev('await new Promise((r) => setTimeout(r, 1500)), 1');
  return ev('(() => { const g = __cmwSteps().glide; return g ? { b: g.b, u: g.u, path: g.path, reason: g.reason, ops: g.ops } : null; })()');
};
const park = async (k) => {
  await ev(`__cmwSteps({ park: ${k} }), 1`);
  await settled({ max: 60000, until: `__cmwSteps().x === ${k}` });
  await ev('await new Promise((r) => setTimeout(r, 2500)), 1');
};
const REV_OPS = 'AFF,REV,AFF';
// (a scene: Γ with shapes, parked on plane z, its table in use)
const scene = async (shapes, tag) => {
  const ns = tag + Date.now();
  await loadView('steps', ns, { shapes, steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(HELP);
  await ev(`__cmwSteps({ bare: true${shapes.length ? '' : ", scope: 'all'"} }), 1`);
  await park(0); await ev('window.__gi.p0 = __giGrab(), window.__gi.rev = {}, 1');
  await settled({ max: 120000, until: '__cmwGlideRev().key > 0' });
  return ev('__cmwGlideRev()');
};
// (the frame at u by REV: its record, and its CPU reference's score; the frame kept for a later comparison)
const revAt = async (u, step) => {
  const g = await at(u);
  const r = await ev(`(() => { const F = __giGrab(); window.__gi.rev[${u}] = F; return __giRef(window.__gi.p0, F, 6, ${step}); })()`, 300000);
  return { g, r };
};

await view(1440, 900, false, false);
// ---- Γ alone, Everywhere ----
{
  const tab = info.allTable = await scene([], 'grevA');
  // (the reference's seeds 16 × 12 over the window, its pixels every 6 px: Γ takes a value many times, and 8 × 6 seeds
  // miss front points the table holds)
  await ev('window.__giSeeds = [16, 12], 1');
  ok('Γ Everywhere: a table is built in the worker and taken into use, and no build failed', tab.key > 0 && !!tab.cur && tab.cur.cells > 100 && !tab.failed.length, tab);
  for (const u of [0.25, 0.5, 0.75]) {
    const { g, r } = info[`all rev u ${u}`] = await revAt(u, 6);
    ok(`Γ Everywhere, z → w₁ at u = ${u}: drawn by the inverse pass with Γ's REV op between its affine maps`, !!g && g.path === 'inverse' && (g.ops || []).join(',') === REV_OPS, g);
    // (at u = 0.25 most pixels' front points lie off plane z's canvas, where the reference cannot show their colour)
    ok(`Γ Everywhere, z → w₁ at u = ${u}: the CPU reference's colours away from the lines (> 6 on <= 0.2 %)`, r.n > (u < 0.3 ? 30 : 100) && r.over <= 0.002, r);
  }
  await ev('window.__giSeeds = null, __cmwGlideRev({ off: true }), 1');
  await ev('__cmwSteps({ x: 0.5 }), 1');
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - 0.5) < 1e-9 && g.path === 'mesh'; })()` });
  const g = info.allOff = await ev('(() => { const g = __cmwSteps().glide; return g ? { path: g.path, reason: g.reason } : null; })()');
  ok('Γ Everywhere with REV off: the glide takes the carried mesh, as before', !!g && g.path === 'mesh', g);
  await ev('__cmwGlideRev({ off: false }), 1');
  // (zoomed out four times: the view leaves the table's guard)
  const k0 = (await ev('__cmwGlideRev()')).key;
  await ev(`__cmwSet('srcView', { cx: -0.5, cy: 0, s: 22.5 }), 1`);
  await ev('__cmwSteps({ x: 0.5 }), 1');
  await ev('await new Promise((r) => setTimeout(r, 3000)), 1');
  const k1 = await ev('__cmwGlideRev()'), g2 = await ev('(() => { const g = __cmwSteps().glide; return g ? { path: g.path, ops: g.ops } : null; })()');
  info.zoomOut = { k0, k1, g2 };
  ok('zoomed out past the guard: the glide plans without the table, and a table for the new view is asked for', k0 > 0 && k1.key !== k0 && !!g2 && !(g2.ops || []).includes('REV') && (k1.busy || !!k1.next || (!!k1.cur && k1.cur.id !== k0)), info.zoomOut);
}
// ---- Γ with a disc: REV and NEWT ----
{
  const tab = info.discTable = await scene([{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], 'grevD');
  ok('Γ with a disc: a table is built and taken into use', tab.key > 0 && !tab.failed.length, tab);
  for (const u of [0.25, 0.5]) {
    const { g, r } = info[`disc rev u ${u}`] = await revAt(u, 3);
    ok(`Γ with a disc at u = ${u}: drawn with Γ's REV op`, !!g && g.path === 'inverse' && (g.ops || []).join(',') === REV_OPS, g);
    ok(`Γ with a disc at u = ${u}: the CPU reference's colours away from the lines (> 6 on <= 0.2 %)`, r.n > 400 && r.over <= 0.002, r);
  }
  await ev('__cmwGlideRev({ off: true }), 1');
  await park(0);
  for (const u of [0.25, 0.5]) {
    const g = await at(u);
    const d = await ev(`__giSmooth(window.__gi.rev[${u}], __giGrab())`);
    info[`disc newt u ${u}`] = { g, d };
    ok(`Γ with a disc and REV off, at u = ${u}: drawn by Newton's method (a NEWT op), as before`, !!g && g.path === 'inverse' && (g.ops || []).includes('NEWT'), g);
    ok(`Γ with a disc at u = ${u}: the REV frame is the NEWT frame away from the lines (> 6 on <= 0.2 %)`, d.n > 10000 && d.over <= 0.002, d);
  }
}
return { pass: !fails.length, fails, info };
