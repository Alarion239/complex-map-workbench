// A split step keeps the glide of the formula part it came from (#3898, ruling A on #4123). \log(z^z) is read as a chain:
// its formula part z^z, which has a branch cut, then log. Inside the formula that part glides on the straight line (Funcs'
// cutPart); "Split into steps" writes it out as a formula step of its own, marked fromPart, which glides the same way. The
// formula's frame held at u (its thread at x = u) draws the same map as the split chain's at x = 2u: the frame's own map
// spec (__cmwSteps().between) read through its CPU twin agrees at GRID_N² points within MAP_TOL, over the part's span u in
// (0, 1/3) and at the held planes u 0, 1/2 and 1; and so after a reload and through a share link, where the step still
// carries its marker. Controls: a cut-free formula part (e^{z^2+\sin z}: z^2+\sin z, then exp) is written with no marker
// and its split frames draw the formula's maps, on the zoom; and a formula typed whole, z^z with no marker, keeps the zoom:
// its frames in the part's span draw other maps than the split step's, and its planes the same. The frames' pixels
// (outlines hidden, Paths off) against the formula's are in info: two pages never draw the same pixels at a plane (the
// formula's program is not the chain's), so the rows read the maps.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
let pass = 0;
const ok = (name, cond, got) => { if (cond) pass++; else fails.push({ name, got }); };
const LOAD_MS = 60000, HOLD_MS = 120000;
const until = (expr, max = 20000) => settled({ until: expr, max });
const GLIDE_U = [0.1, 0.2, 0.3], HELD_U = [0, 0.5, 1];
// (the points the frames' maps are read at: a grid over the rectangle, off its axes, where the cuts of log and z^z lie)
const GRID_N = 21, MAP_TOL = 1e-9;
const GRID = [];
for (let i = 0; i < GRID_N; i++) for (let j = 0; j < GRID_N; j++) GRID.push([-1.2 + 2.4 * (i + 0.37) / GRID_N, -1.2 + 2.4 * (j + 0.61) / GRID_N]);
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const PANE = `(() => { const r = document.getElementById('plotL').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`;
const CHROME = '#toastHost, .tip, [role=tooltip], .led, #hairL, #hairR, .viewstack';
const chrome = (on) => ev(`(() => { let s = document.getElementById('qaNoChrome');
  if (!s) { s = document.createElement('style'); s.id = 'qaNoChrome'; document.head.append(s); }
  s.textContent = ${on} ? '' : '${CHROME} { visibility: hidden !important }'; return 1; })()`);
const differ = (a, b) => {
  if (a.w !== b.w || a.h !== b.h) return Infinity;
  let n = 0;
  for (let i = 0; i < a.w * a.h * a.ch; i += a.ch) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) n++;
  return n;
};
// (two frames' maps at GRID: the points apart by more than MAP_TOL, relative, one finite where the other is not counted too;
// the largest such distance, and the points that agree bit for bit)
const mapDiff = (a, b) => {
  let n = 0, bits = 0, max = 0;
  a.forEach((p, i) => {
    const q = b[i];
    if (p && q && p[0] === q[0] && p[1] === q[1]) { bits++; return; }
    const d = p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) / (1 + Math.hypot(p[0], p[1])) : (!p && !q ? 0 : Infinity);
    if (d > MAP_TOL) n++;
    max = Math.max(max, d);
  });
  return { n, bits, max };
};
const F = (expr, cut = 180) => ({ type: 'custom', params: { expr, cut }, on: true });
const stateOf = (steps) => ({ v3: true, v4: true, v5: true, v6: true, shapes: [{ id: 'r1', kind: 'rect', a: [-1.2, -1.2], b: [1.2, 1.2] }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, steps });
const ns = 'sgsp' + Date.now();
let opened = 0;
const ready = `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane') && __cmwSteps().planes.length > 1 && ${DRAWN}`;
// (a page on a saved state of its own; nsn: its namespace)
const open = async (steps) => {
  const nsn = `${ns}${++opened}`;
  await nav(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${nsn}', ${JSON.stringify(JSON.stringify(stateOf(steps)))}); 1`);
  await nav(`http://localhost:${PORT}/test.html?ns=${nsn}&lang=en&view=steps`);
  await until(ready, LOAD_MS);
  return nsn;
};
// (Paths turned on or off by its toggle, and the frame drawn)
const pathsTo = async (on) => {
  await ev(`__cmwSteps().paths.on === ${on} || document.querySelector('#svStrip .sv-paths').click(), 1`);
  await until(`__cmwSteps().paths.on === ${on} && ${DRAWN}`, 30000);
};
// (the pane held at x, outlines hidden, Paths off)
const frame = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  const held = await until(`Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}`, HOLD_MS);
  await ev('__cmwHideStrokes(true), 1');
  await until(DRAWN, HOLD_MS);
  await chrome(false);
  const im = await img(await ev(PANE));
  await chrome(true);
  await ev('__cmwHideStrokes(false), 1');
  const map = await ev(`__cmwEval('cpuMap', __cmwSteps().between, ${JSON.stringify(GRID)})`);
  return { im, map, held: held.ok };
};
// (the frames at u over the formula's thread (scale 1) or a chain of n steps that it split into (scale n))
const frames = async (us, scale) => {
  await pathsTo(false);
  const out = {};
  for (const u of us) out[u] = await frame(u * scale);
  return out;
};
const split = async (k, planes) => {
  await clickSel(`#svStrip .sv-step[data-k="${k}"] .sv-fchip`);
  await until("!!document.querySelector('#propsPanel .split-offer .so-btn')");
  await clickSel('#propsPanel .split-offer .so-btn');
  await until(`__cmwSteps().planes.length === ${planes} && ${DRAWN}`, LOAD_MS);
};
// (by u: the maps' difference, and the pixels apart; a frame whose hold did not land, or that has no map, is apart everywhere)
const compare = (A, B, us) => Object.fromEntries(us.map((u) => [u, A[u].held && B[u].held && Array.isArray(A[u].map) && Array.isArray(B[u].map)
  ? Object.assign(mapDiff(A[u].map, B[u].map), { px: differ(A[u].im, B[u].im) }) : { n: Infinity, held: [A[u].held, B[u].held] }]));
const same = (d) => Object.values(d).every((x) => x.n === 0);
const ALL_U = [...GLIDE_U, ...HELD_U];
await view(1200, 800, false, false);

// ---- \log(z^z): the formula, then split (z^z with its cut, then log), then a reload, then a share link ----
const nsA = await open([F('\\log(z^z)')]);
const formula = await frames(ALL_U, 1);
await split(1, 3);
const sSteps = await ev('__cmwP().steps');
info.split = sSteps.map((s) => [s.type, s.params]);
ok('\\log(z^z) splits into a formula step z^z marked as a formula part with a cut, then log',
  sSteps.length === 2 && sSteps[0].type === 'custom' && sSteps[0].params.fromPart === 1 && sSteps[1].type === 'log', info.split);
const splitIm = await frames(ALL_U, 2);
const dSplit = compare(formula, splitIm, ALL_U);
info['split against the formula'] = dSplit;
ok(`\\log(z^z): the split chain's frames in its formula part's glide, u ${GLIDE_U.join(', ')}, draw the formula's maps`, same(compare(formula, splitIm, GLIDE_U)), dSplit);
ok(`\\log(z^z): the split chain's held frames, u ${HELD_U.join(', ')}, draw the formula's maps`, same(compare(formula, splitIm, HELD_U)), dSplit);
// (the reload: the saved state written, the page opened again on it)
await until(`(JSON.parse(localStorage.getItem('complex-map-workbench-v1:${nsA}') || '{}').steps || []).length === 2`, 20000);
await nav(`http://localhost:${PORT}/test.html?ns=${nsA}&lang=en&view=steps`);
await until(ready, LOAD_MS);
const rSteps = await ev('__cmwP().steps');
info.reload = rSteps.map((s) => [s.type, s.params]);
ok('after a reload, the split step still carries its marker', rSteps.length === 2 && rSteps[0].params.fromPart === 1, info.reload);
const reloadIm = await frames(ALL_U, 2);
const dReload = compare(formula, reloadIm, ALL_U);
info['reload against the formula'] = dReload;
ok(`\\log(z^z), after a reload: the split chain's frames, u ${ALL_U.join(', ')}, draw the formula's maps`, same(dReload), dReload);
// (the share link: the figure's state encoded as Copy link encodes it, opened on a page with nothing saved)
await ev('(window.__spLink = null, Params.encodeLink(__cmwFigureState()).then((p) => { window.__spLink = p; }), 1)');
await until('typeof window.__spLink === "string"', 20000);
const payload = await ev('window.__spLink');
await nav(`http://localhost:${PORT}/test.html?ns=${ns}link&lang=en&view=steps#cmw=${payload}`);
await until(ready, LOAD_MS);
const lSteps = await ev('__cmwP().steps');
info.link = lSteps.map((s) => [s.type, s.params]);
ok('through a share link, the split step still carries its marker', lSteps.length === 2 && lSteps[0].params.fromPart === 1, info.link);
const linkIm = await frames(ALL_U, 2);
const dLink = compare(formula, linkIm, ALL_U);
info['link against the formula'] = dLink;
ok(`\\log(z^z), through a share link: the split chain's frames, u ${ALL_U.join(', ')}, draw the formula's maps`, same(dLink), dLink);

// ---- control: z^z typed whole, then log, keeps the zoom in its first glide ----
await open([F('z^{z}'), { type: 'log', params: { cut: 180, k: 0 }, on: true }]);
const typed = await frames(ALL_U, 2);
const dTyped = compare(splitIm, typed, ALL_U);
info['typed z^z against the split step'] = dTyped;
ok(`control: z^z typed whole keeps the zoom: its frames at u ${GLIDE_U.join(', ')} draw other maps than the split step's`, GLIDE_U.every((u) => dTyped[u].n > 0 && Number.isFinite(dTyped[u].n)), dTyped);
ok(`control: z^z typed whole, then log: its held frames, u ${HELD_U.join(', ')}, draw the split chain's maps`, same(compare(splitIm, typed, HELD_U)), dTyped);

// ---- control: a cut-free formula part (e^{z^2+\sin z}) is written with no marker and glides as the formula does ----
await open([F('e^{z^2+\\sin z}')]);
const cf = await frames(ALL_U, 1);
await split(1, 3);
const cSteps = await ev('__cmwP().steps');
info['cut-free split'] = cSteps.map((s) => [s.type, s.params]);
ok('control: e^{z^2+\\sin z} splits into a formula step z^2+\\sin z with no marker, then exp',
  cSteps.length === 2 && cSteps[0].type === 'custom' && !('fromPart' in cSteps[0].params) && cSteps[1].type === 'exp', info['cut-free split']);
const cfSplit = await frames(ALL_U, 2);
const dCf = compare(cf, cfSplit, ALL_U);
info['cut-free split against the formula'] = dCf;
ok(`control: e^{z^2+\\sin z}: the split chain's frames, u ${ALL_U.join(', ')}, draw the formula's maps`, same(dCf), dCf);

const errs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|favicon/.test(x.m || ''));
ok('no errors in the console', errs.length === 0, errs.slice(0, 5));
return { pass: !fails.length, passed: pass, fails, info };
