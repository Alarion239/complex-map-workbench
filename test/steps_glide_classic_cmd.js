// The classic core's glide (#3441), the glide scoreboard's classic column: with the test hook's flag on
// (__cmwSteps({ glideCore: 'still' })) a glide frame on a plane the pull-back colours is drawn by the classic core in
// the window of the plane it leaves, coloured through the glide's steps at t = 1 - u and on to the colour plane T.
// z³ then cos, colour from w₂ (the last plane), the view about 0 at s 80, where every plane shows the same window.
// Rows, on the desk (1200 x 800) and the phone (390 x 844, dpr 3):
// - the scene's planes at rest share one window (cx, cy, s): the classic frame keeps the window of the plane it leaves,
//   so its end at the other plane is that plane's rest frame only where the two share a window;
// - the flag on, the thread parked at u = 1/4 from z to w₁: the classic core draws (core 'still'), its map
//   { mode 1, base 0, hi 1, t 3/4, post 2 };
// - its ends: at u = END_U from z and from w₁, the frame is that plane's rest frame, each channel of each of the
//   NX x NY points' pixels within END_LEVELS of it (the rest frames read with the flag off, before it is set);
// - between them (u = 1/4) the frame is neither end's: over half the points off each rest frame (nearest of the 9
//   pixels within 14);
// - All at once (z to w₂, one span): the map is { mode 3, a 0, b 2, t 1 - u, post 2 }, and its ends are z's and w₂'s
//   rest frames as above;
// - control: each of those reads is of a frame the classic core took up, not one held for a link (plane z at rest);
// - the flag off at the same place: the carry core draws (core 'carry') and the classic core drew nothing;
// - a push plane (colour from w₁, the thread between w₁ and w₂) with the flag on: the carry core draws, and the frame
//   is counted under the reason the classic core left it, 'push plane'.
// The page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps, toPlane, lpx, paneOf, grid, tally } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'cos', params: {}, on: true }];
const NX = 16, NY = 12;            // the grid of points read, over the middle 80 % of the pane
const END_U = 1e-6;                // u at an end: above the rest's SV_REST_U (3e-7), so the frame is a glide's
const END_LEVELS = 1;              // a channel's rounding between the classic core's frame at an end and the rest frame
const HOOK = `(() => { const s = __cmwSteps(); return { x: s.x, moving: s.moving, core: s.core, classic: s.classic }; })()`;
// the centre pixels of a read against a rest frame's: the points read and the largest channel difference
const levels = (got, ref) => {
  let n = 0, worst = 0;
  for (let k = 0; k < got.length; k++) {
    if (!got[k] || !ref[k]) continue;
    n++;
    worst = Math.max(worst, ...[0, 1, 2].map((c) => Math.abs(got[k][4][c] - ref[k][4][c])));
  }
  return { n, worst };
};
// the thread parked at x, then the frame drawn there: the hook's record, the grid's pixels and, with the flag on, whether
// a frame the classic core took up came (decided: it drew it or left it to the carry core, svClassic's drawn and fell). A
// frame held for a link (svLinkHold: where links run behind fences, a glide's frame waits for its programs) is plane z's
// frame at rest, which the classic core does not see, so with the flag on the wait is for its counts to pass theirs
// before the move; with it off, for the frame drawn
const CLASSIC_N = `(() => { const c = __cmwSteps().classic; return c.drawn + Object.values(c.fell).reduce((s, n) => s + n, 0); })()`;
const at = async (x, pts, on = true) => {
  const n0 = on ? await ev(CLASSIC_N) : null;
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  const w = await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-12 && ${DRAWN}${on ? ` && ${CLASSIC_N} > ${n0}` : ''}` });
  return { hook: await ev(HOOK), px: (await lpx(pts)).px, decided: on ? w.ok : null };
};
const same = (m, want) => !!m && Object.keys(want).every((k) => Math.abs(m[k] - want[k]) < 1e-9) && Object.keys(m).every((k) => k in want || m[k] == null);
const run = async (label, metrics) => {
  const R = info[label] = {};
  await send('Emulation.setDeviceMetricsOverride', metrics);
  await openSteps(PORT, STEPS);
  await ev(`__cmwSteps({ T: 2 }); 1`);
  const rest = {}, win = {};
  let pts = null;
  for (const i of [2, 1, 0]) {
    await toPlane(i, { fixedMs: 60000 });
    const P = await paneOf();
    win[i] = P.v;
    if (!pts) pts = grid(P, NX, NY);
    rest[i] = (await lpx(pts)).px;
  }
  // (the classic frame stays in the window of the plane it leaves: its end at the other plane is that plane's rest frame
  // where the two share a window, as every plane does in this scene; a plane fitted to its own window would differ)
  R.windows = win;
  const shared = [1, 2].every((i) => ['cx', 'cy', 's'].every((k) => Math.abs(win[i][k] - win[0][k]) < 1e-9));
  ok(`${label}: the scene's planes share one window, where the classic frame's ends are the planes' rest frames`, shared, win);
  await ev(`__cmwSteps({ glideCore: 'still' }); 1`);
  // step by step, z to w₁
  const mid = await at(0.25, pts);
  R.mid = mid.hook;
  ok(`${label}: the flag on, a glide frame on a pull plane is the classic core's, its map z's step at t = 1 - u and on to w₂`,
    mid.hook.core === 'still' && !!mid.hook.classic && same(mid.hook.classic.map, { mode: 1, base: 0, hi: 1, t: 0.75, post: 2 }), mid.hook);
  const off0 = tally(mid.px, rest[0]), off1 = tally(mid.px, rest[1]);
  R.between = { z: off0, w1: off1 };
  ok(`${label}: between the planes (u = 1/4) the classic frame is neither end's: over half the points off each`,
    off0.n > 0 && off0.wrong > off0.n / 2 && off1.wrong > off1.n / 2, R.between);
  const e0 = await at(END_U, pts), e1 = await at(1 - END_U, pts);
  R.ends = { z: Object.assign(levels(e0.px, rest[0]), { core: e0.hook.core }), w1: Object.assign(levels(e1.px, rest[1]), { core: e1.hook.core }) };
  ok(`${label}: next to z and to w₁ (u = ${END_U} from each) the classic frame is that plane's rest frame, within ${END_LEVELS} level a channel`,
    e0.hook.core === 'still' && e1.hook.core === 'still' && R.ends.z.n === NX * NY && R.ends.w1.n === NX * NY &&
    R.ends.z.worst <= END_LEVELS && R.ends.w1.worst <= END_LEVELS, R.ends);
  // All at once, z to w₂
  await ev(`__cmwSteps({ order: 'all', span: [0, 2] }); 1`);
  const s0 = await at(2 * END_U, pts), s2 = await at(2 - 2 * END_U, pts);
  R.all = { map: s0.hook.classic && s0.hook.classic.map, z: Object.assign(levels(s0.px, rest[0]), { core: s0.hook.core }), w2: Object.assign(levels(s2.px, rest[2]), { core: s2.hook.core }) };
  ok(`${label}: All at once, the classic map is the span's steps at t = 1 - u and on to w₂`,
    s0.hook.core === 'still' && !!s0.hook.classic && same(s0.hook.classic.map, { mode: 3, a: 0, b: 2, t: 1 - END_U, base: 0, post: 2 }), R.all);
  ok(`${label}: All at once, next to z and to w₂ the classic frame is that plane's rest frame, within ${END_LEVELS} level a channel`,
    s0.hook.core === 'still' && s2.hook.core === 'still' && R.all.z.n === NX * NY && R.all.w2.n === NX * NY &&
    R.all.z.worst <= END_LEVELS && R.all.w2.worst <= END_LEVELS, R.all);
  ok(`${label}: control: each read with the flag on is of a frame the classic core took up (not one held for a link)`,
    [mid, e0, e1, s0, s2].every((r) => r.decided === true), [mid, e0, e1, s0, s2].map((r) => r.decided));
  await ev(`__cmwSteps({ span: null, order: 'steps' }); 1`);
  // the flag off: the carry core
  await ev(`__cmwSteps({ glideCore: '' }); 1`);
  const back = await at(0.25, pts, false);
  R.off = back.hook;
  ok(`${label}: the flag off, the carry core draws the same place and the classic core draws nothing`,
    back.hook.core === 'carry' && !!back.hook.classic && back.hook.classic.drawn === 0, back.hook);
  // a push plane: colour from w₁, the thread between w₁ and w₂
  // (the colour plane and the place first, the flag once the frame there is drawn: its counts start at the push plane)
  await ev(`__cmwSteps({ T: 1 }); 1`);
  await at(1.5, pts, false);
  await ev(`__cmwSteps({ glideCore: 'still' }); 1`);
  await settled({ max: 60000, until: DRAWN });
  const push = { hook: await ev(HOOK) };
  R.push = push.hook;
  ok(`${label}: a push plane with the flag on: the carry core draws it, counted under 'push plane'`,
    push.hook.core === 'carry' && !!push.hook.classic && push.hook.classic.drawn === 0 && push.hook.classic.fell['push plane'] > 0, push.hook);
};
await view(1200, 800, false, false);
await run('the desk', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
await run('the phone', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
info.drawnBy = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; })()`);
return { pass: fails.length === 0, fails, info };
