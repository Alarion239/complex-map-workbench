// The steps view's glide of Γ by its series-reversion table (#1937, build plan PR 4b; 03-glide-rev.js):
// - Γ alone, Everywhere, at the view's window: a table is built in the worker (__cmwGlideRev: one in use, its build's
//   time, nothing failed), and the glide's frames at u = 0.25, 0.5 and 0.75 are drawn by the inverse pass with Γ's REV op
//   between its two affine maps (the glide's ops AFF, REV, AFF);
// - each frame matches the CPU reference (test/lib/held_frames.js's GI_REF: at a grid of pixels w the front point z of
//   plane z with H_u(z) = w, by Newton's method from seeds over the window, coloured as plane z's parked frame colours z)
//   away from the colour lines, more than 6 levels off in a channel on at most 0.2 % of the pixels (the exact images'
//   tolerance, steps_glide_inverse_cmd);
// - with REV off (__cmwGlideRev({ off: true })) the same frames are Newton's (NEWT), as before, and the two frames differ
//   by at most that tolerance away from the lines;
// - the parked plane w₁ drawn through the table (its glide's own ops at u = 1) is the parked plane drawn by Newton's
//   method, within the same tolerance;
// - a view zoomed out past the table's guard plans by Newton's method again, and a table for the new view is built.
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
const US = [0.25, 0.5, 0.75], REV_OPS = 'AFF,REV,AFF';

await view(1440, 900, false, false);
const ns = 'grev' + Date.now();
await loadView('steps', ns, { shapes: [], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
await ready();
await ev(HELP);
await ev(`__cmwSteps({ bare: true, scope: 'all' }), 1`);
await park(0); await ev('window.__gi.p0 = __giGrab(), 1');
// (the table: asked for by the glides the view makes ready at rest, built in the worker)
await settled({ max: 120000, until: '__cmwGlideRev().key > 0' });
const tab = info.table = await ev('__cmwGlideRev()');
ok('Γ: a table is built in the worker and taken into use, and no build failed', tab.key > 0 && !!tab.cur && tab.cur.cells > 100 && !tab.failed.length, tab);
for (const u of US) {
  const g = await at(u);
  const r = await ev('(() => { const F = __giGrab(); window.__gi.rev = window.__gi.rev || {}; window.__gi.rev[' + u + '] = F; return __giRef(window.__gi.p0, F, 6, 3); })()', 120000);
  info[`rev u ${u}`] = { g, r };
  ok(`Γ, z → w₁ at u = ${u}: drawn by the inverse pass with Γ's REV op between its affine maps`, !!g && g.path === 'inverse' && (g.ops || []).join(',') === REV_OPS, g);
  ok(`Γ, z → w₁ at u = ${u}: the CPU reference's colours away from the lines (> 6 on <= 0.2 %)`, r.n > 400 && r.over <= 0.002, r);
}
await park(1); await ev('window.__gi.p1rev = __giGrab(), 1');
// (the same frames by Newton's method)
await ev('__cmwGlideRev({ off: true }), 1');
await park(0);
for (const u of US) {
  const g = await at(u);
  const d = await ev(`__giSmooth(window.__gi.rev[${u}], __giGrab())`);
  info[`newt u ${u}`] = { g, d };
  ok(`Γ with REV off, at u = ${u}: drawn by Newton's method (a NEWT op)`, !!g && g.path === 'inverse' && (g.ops || []).includes('NEWT'), g);
  ok(`Γ at u = ${u}: the REV frame is the NEWT frame away from the lines (> 6 on <= 0.2 %)`, d.n > 10000 && d.over <= 0.002, d);
}
await park(1);
{
  const d = info.parked = await ev('__giSmooth(window.__gi.p1rev, __giGrab())');
  ok('Γ parked on w₁: drawn through the table, it is the plane drawn by Newton\'s method away from the lines (> 6 on <= 0.2 %)', d.n > 10000 && d.over <= 0.002, d);
}
await ev('__cmwGlideRev({ off: false }), 1');
// (zoomed out four times: the view leaves the table's guard)
{
  const k0 = (await ev('__cmwGlideRev()')).key;
  await ev(`__cmwSet('srcView', { cx: -0.5, cy: 0, s: 22.5 }), 1`);
  const g = await at(0.5);
  const k1 = await ev('__cmwGlideRev()');
  info.zoomOut = { k0, g, k1 };
  ok('zoomed out past the guard: the glide plans by Newton\'s method again (NEWT), and a table for the new view is asked for', k0 > 0 && !!g && (g.ops || []).includes('NEWT') && (k1.busy || (k1.next && k1.next.id !== k0) || (k1.cur && k1.cur.id !== k0)), info.zoomOut);
}
return { pass: !fails.length, fails, info };
