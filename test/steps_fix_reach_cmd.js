// The steps view's fix-up on a glide held still (#3404): fixGen leaves a bad cell as it is, its coarse cell drawn,
// where the cell has a corner without a finite image or its pieces reach across the view (02-gpu-regions.js; a test
// hook turns it off: __cmwSteps({ fixReach: false })). The Plane, Everywhere, colour from z (T 0), 1200 x 800, dpr 1,
// the strokes, paths and lines off, the glide held at u 0.5 and read once the fix-up is in (__cmwSvFixed):
// - frame cost: a recurrence whose iterate is of high degree, the gallery's Mandelbrot (u0 = 0, u^2 + z, N = 12) and the
//   step's default (u0 = z, N = 8), at the source scales SCALES (s 15, zoomed out 4x from s 60; s 60; s 240, zoomed in
//   4x): the median of FRAMES frames (each a redraw, two animation frames) at most FLOOR_MAX x the same frame with no
//   fix-up at all (__cmwSteps({ fix: false }), the floor) plus SLACK_MS. Measured on llvmpipe: 60-915 ms against floors
//   of 55-753; with the rule off, 1.2-9.5 s (the pieces' slivers over the whole view, 126k-141k pieces). The ms from the
//   glide held to its fix-up in (__cmwSvFixed) go in info.
// - no change where the rule finds nothing: Γ at s 15, 60 and 240, and ζ at s 60, the same pixels with the rule on and
//   off (ζ at s 15 loses the slivers its pieces drew across the view, so it is not compared there).
// - control: with the rule off, the Mandelbrot at x1 costs more than FLOOR_MAX x its floor (the row tells the two apart).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const S = (type, params) => ({ type, params: params || {}, on: true });
const MANDEL = [S('recurrence', { u0: '0', g: 'u^2+z', N: 12, cut: 180 })], REC = [S('recurrence')];
const SCALES = [15, 60, 240], FRAMES = 7, FLOOR_MAX = 3, SLACK_MS = 20;
const READY = "typeof __cmwSteps === 'function' && !!window.GLR";
await view(1200, 800, false, false);
// (the frame of steps held at u 0.5 under source scale s: {ms, px}, the fix-up's rule on or off, or no fix-up)
const held = async (steps, s, o) => {
  const ns = 'fixreach' + Date.now();
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, shapes: [], steps, srcView: { cx: 0, cy: 0, s } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: READY });
  const a = steps.length - 1;
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ fixReach: ${o.reach !== false}, fix: ${o.fix !== false} }); __cmwSteps({ go: ${a}, now: true, surf: 'plane', scope: 'all', T: 0 }); 1`);
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving' });
  const t0 = Date.now();
  await ev(`__cmwSteps({ x: ${a + 0.5} }); 1`);
  const done = o.fix === false ? '' : ' && __cmwSvFixed()';
  await settled({ max: 180000, until: `__cmwSteps().ready.ready && !!__cmwSteps().glide && GLR.pendingLinks === 0${done}` });
  const fixMs = Date.now() - t0;
  const path = await ev('__cmwSteps().glide && __cmwSteps().glide.path');
  const ms = await ev(`(async () => { const raf = () => new Promise((r) => requestAnimationFrame(() => r())); const o = [];
    for (let k = 0; k < ${FRAMES}; k++) { await raf(); const t0 = performance.now(); __cmwHideStrokes(true); await raf(); await raf(); o.push(Math.round(performance.now() - t0)); }
    return o.sort((x, y) => x - y)[${FRAMES} >> 1]; })()`, 240000);
  const r = JSON.parse(await ev(`JSON.stringify((() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; })())`));
  return { path, ms, fixMs, px: await img(r) };
};
const same = (A, B) => { let n = 0; for (let i = 0; i < A.data.length; i++) if (A.data[i] !== B.data[i]) n++; return A.w === B.w && A.h === B.h ? n : -1; };
// frame cost against the floor, both recurrences, three scales
for (const [name, steps] of [['Mandelbrot', MANDEL], ['recurrence default', REC]]) {
  for (const s of SCALES) {
    const on = await held(steps, s, {}), floor = await held(steps, s, { fix: false });
    const key = `${name} s ${s}`;
    info[key] = { path: on.path, ms: on.ms, floor: floor.ms, fixMs: on.fixMs };
    ok(`${key}: drawn by the mesh`, on.path === 'mesh', on.path);
    ok(`${key}: held frame within ${FLOOR_MAX}x the floor (+${SLACK_MS} ms)`, on.ms <= FLOOR_MAX * floor.ms + SLACK_MS, info[key]);
  }
}
// control: the rule off brings the slivers back
{
  const off = await held(MANDEL, 60, { reach: false }), floor = await held(MANDEL, 60, { fix: false });
  info['Mandelbrot s 60, rule off'] = { ms: off.ms, floor: floor.ms, fixMs: off.fixMs };
  ok('control: Mandelbrot s 60 with the rule off costs more than the bound', off.ms > FLOOR_MAX * floor.ms + SLACK_MS, info['Mandelbrot s 60, rule off']);
}
// no change where the rule finds nothing
for (const [name, steps, s] of [['Γ', [S('gamma')], 15], ['Γ', [S('gamma')], 60], ['Γ', [S('gamma')], 240], ['ζ', [S('zeta')], 60]]) {
  const on = await held(steps, s, {}), off = await held(steps, s, { reach: false });
  const n = same(on.px, off.px);
  info[`${name} s ${s}`] = { path: on.path, ms: on.ms, msOff: off.ms, differ: n, fixMs: on.fixMs, fixMsOff: off.fixMs };
  ok(`${name} s ${s}: the same pixels with the rule on and off`, n === 0, info[`${name} s ${s}`]);
}
return { pass: !fails.length, fails, info };
