// A root's sector copy drawn alone covers by its own share (#3512, steps_glide_sector_alone_cmd.js), and so do its band and
// its fill (#3565): the edge passes (the band and the region's tint, the coarse mask and the kept walk's distances) draw a
// member only where the copy's share of it is more than half, so another sector's member draws nothing in the copy's
// frame.
// The scenes are steps_glide_sector_alone's: z^(1/n) (branch k 0), then a step f, a disc on plane 2, paths off, srcView s
// 240, the thread held at each x of the glide through f. Inside regions, Everywhere with SV.glideSheets 1, and Everywhere
// coloured from z (a plane past the colour plane) draw the principal copy alone. A member's coverage is its share of its
// layer times the disc's, so the band the copy draws for its own members lies along the copy's own regions, the Inside
// frame's colour drawn bare (a pixel whose channels span more than FILL_SPAN):
// - a frame's band: the pixels more than BAND_DIFF apart (largest channel) between the frame and the same frame with the
//   scene's disc hidden (visible false; FAR, a disc whose preimages lie off the pane, keeps an area shape in both), so
//   that the colour, the grid, the axes and the cut cancel;
// - a band pixel with none of the copy's regions within REACH px is another sector's member's (within REACH px of the
//   pane's edge a band's region may lie off the pane: those are left out).
// Rows, each frame: the inverse pass drew it; no band pixel away from the copy's regions (at most STRAY_MAX). Control: ∛z
// then sin Inside at x 1.5 with GLR.setSecAll(true) (each copy as one of all, whose band takes no share) has at least
// FAR_MIN of them, so the rows see the defect.
// Everywhere onto plane 2 coloured by its own variable (T 2), each scene at x 1.5: the frame draws every copy of the
// colour (svSecAll), and so its bands are every copy's, the frame with every draw's st.secAll true (GLR.setSecAll(true))
// to the byte (a band drawn by the principal copy alone, by its share, would leave out the other sectors' members, whose
// regions the colour draws: red that way, ∛z then sin and ∛z then exp up to 150 and 144 apart).
// The band's own look, whatever lies beneath: D, the sum over the channels of the difference between the frame with the
// disc's colour white and with it black (its line and casing change with the colour, the colour from z beneath and the
// grid do not), and a band pixel where D is more than D_ON:
// - its end at a sector side, ∛z then sin Inside at x 1.5, against the frame with st.secAll true (the band drawn on past
//   the side): in the copy's regions on the right half of the pane (Re w > 0, the disc the side's image cuts; on the left
//   half other sectors' bands cross the copy's regions, where its own D is rightly the smaller) D either at most D_TOL
//   or within D_TOL of that frame's (the band whole up to the side, not faded), and more than END_GAP px from them D at
//   most D_TOL (none past it; within END_GAP px of the pane's edge left out). Red with a band times the share (9 px in
//   between, at the side) and before #3565 (2033 px past the side);
// - a frame that draws some copies of the colour but not all, ∛z then sin Everywhere T 2 at x 1.5 with the copies' cap at
//   2 (sheetsMax: sheets 0 and 1 of 3): its band and tint, drawn once, stand for each copy's unshared (the frame's
//   svSecCopies), D the same as the frame's with every draw's st.secAll true, at all but a share PART_MAX (a fraction) of the pixels either
//   marks, and at least PART_MIN pixels more than the principal copy's alone (glideSheets 1). Red with the principal
//   copy's share (the other copies' members' bands left out);
// - the fill, ∛z then sin Inside T 2 at x 1.5 drawn bare (the regions' colour from plane 2, drawn by the edge pass): no
//   pixel more than FILL_D apart from the frame with the disc hidden with none of the copy's regions (T 0's) within REACH
//   px. Red before #3565 (the other sectors' members' fills) and with the fill as min(f, share) (a fringe of a region of
//   another sector along the side).
// - the band's end at a sector side where the staged pass reduces the members (#3745: 02-glsl-inverse-staged.js's ixStPt
//   turns a stencil point past the side to the root's next branch), FORCED's roots, cuts and copies, Inside: in the copy's
//   regions no band pixel with D more than D_TOL that is more than D_TOL off the frame with st.secAll true. Red before the
//   turn (√z cut 170 then exp at x 1.002, 1.01, 1.05: 605, 745, 735 px).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const REACH = 4, BAND_DIFF = 40, FILL_SPAN = 70, STRAY_MAX = 0, FAR_MIN = 200, WAIT = 60000;
const D_ON = 12, D_TOL = 6, END_GAP = 3, PART_MIN = 1000, PART_MAX = 0, FILL_D = 6;
const S = (type, params = {}) => ({ type, params, on: true });
// (a disc on plane 2 whose preimages lie far off the pane, so that the frame keeps an area shape when the scene's own is
// hidden)
const FAR = { id: 's9', kind: 'disc', c: [100, 100], r: 0.01, stage: 2 };
const disc = (sc) => ({ id: 's2', kind: 'disc', c: sc[3].c, r: sc[3].r, stage: 2 });
// [name, n, f, the disc on plane 2, the places held Inside]
const SCENES = [
  ['∛z then sin', 3, 'sin', { c: [0.5, 0.3], r: 0.4 }, [1.5, 1.75]],
  ['√z then sin', 2, 'sin', { c: [0.5, 0.3], r: 0.4 }, [1.5]],
  ['∛z then exp', 3, 'exp', { c: [1, 0.5], r: 0.4 }, [1.5]],
];
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
const open = async (sc, scope = 'in', T = 0, k = 0, cut = 180) => {
  const [, n, f] = sc, shapes = [disc(sc), FAR];
  await openSteps(PORT, [S('root', { n, cut, k }), S(f)], { shapes, srcView: { cx: 0, cy: 0, s: 240 } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: '${scope}', T: ${T} }); 1`);
};
// (the kept frames: x and x0, the same frame with the disc hidden, and F, the copy's regions: the band pixels with none of F's
// within REACH px, and up to three of them)
const grade = (x, x0, F) => ev(`(() => {
  const rec = __cmwSteps().glide, c = document.getElementById('canvasL'), W = c.width, H = c.height, P = window.__heldPx;
  const X = P[${JSON.stringify(x)}], X0 = P[${JSON.stringify(x0)}], Fd = P[${JSON.stringify(F)}];
  const R = Math.round(${REACH} * W / rec.w), N = W * H, band = new Uint8Array(N), fill = new Uint8Array(N), near = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const j = 4 * i;
    band[i] = Math.max(Math.abs(X[j] - X0[j]), Math.abs(X[j + 1] - X0[j + 1]), Math.abs(X[j + 2] - X0[j + 2])) > ${BAND_DIFF} ? 1 : 0;
    fill[i] = Math.max(Fd[j], Fd[j + 1], Fd[j + 2]) - Math.min(Fd[j], Fd[j + 1], Fd[j + 2]) > ${FILL_SPAN} ? 1 : 0;
  }
  // (the regions dilated by R px: a row pass, then a column pass)
  const row = new Uint8Array(N);
  for (let y = 0; y < H; y++) {
    let last = -1e9;
    for (let x = 0; x < W; x++) { if (fill[y * W + x]) last = x; if (x - last <= R) row[y * W + x] = 1; }
    last = 1e9;
    for (let x = W - 1; x >= 0; x--) { if (fill[y * W + x]) last = x; if (last - x <= R) row[y * W + x] = 1; }
  }
  for (let x = 0; x < W; x++) {
    let last = -1e9;
    for (let y = 0; y < H; y++) { if (row[y * W + x]) last = y; if (y - last <= R) near[y * W + x] = 1; }
    last = 1e9;
    for (let y = H - 1; y >= 0; y--) { if (row[y * W + x]) last = y; if (last - y <= R) near[y * W + x] = 1; }
  }
  let bands = 0, far = 0; const ex = [];
  for (let i = 0; i < N; i++) {
    const px = i % W, py = (i - px) / W;
    if (!band[i] || px < R || py < R || px >= W - R || py >= H - R) continue;
    bands++;
    if (!near[i]) { far++; if (ex.length < 3) ex.push([px, py]); }
  }
  return { path: rec.path, u: rec.u, bands, far, ex };
})()`, 600000);
const rows = (name, g) => {
  ok(`${name}: the inverse pass`, g.path === 'inverse', g.path);
  ok(`${name}: no band away from the copy's regions (another sector's member's)`, g.far <= STRAY_MAX, g);
};
// (the frame at x in the current scope, kept as tag)
const at = async (x, o, tag) => { await ev(`__cmwSteps(${JSON.stringify(o)}); 1`); await hold(x); await grab(tag); };
await view(1200, 800, false, false);
for (const sc of SCENES) {
  for (const x of sc[4]) {
    await open(sc);
    await at(x, { bare: true }, 'F');
    await at(x, { bare: false }, 'in');
    const all = x === sc[4][0];
    if (all) { await at(x, { scope: 'all', glideSheets: 1 }, 'one'); await at(x, { glideSheets: 0 }, 'past'); }
    let control = false;
    if (sc === SCENES[0] && all) {
      await ev('GLR.setSecAll(true), 1');
      try { await at(x, { scope: 'in' }, 'inAll'); control = true; } finally { await ev('GLR.setSecAll(null), 1'); }
    }
    await ev(`__cmwSet('shapes', ${JSON.stringify([Object.assign(disc(sc), { visible: false }), FAR])}), 1`);
    await at(x, { scope: 'in' }, 'in0');
    if (all) { await at(x, { scope: 'all', glideSheets: 1 }, 'one0'); await at(x, { glideSheets: 0 }, 'past0'); }
    const frames = [['Inside', 'in', 'in0']].concat(all ? [['Everywhere, glideSheets 1', 'one', 'one0'], ['Everywhere from z (past the colour plane)', 'past', 'past0']] : []);
    for (const [what, t, t0] of frames) {
      const name = `${sc[0]}, ${what}, x ${x}`;
      rows(name, info[name] = await grade(t, t0, 'F'));
    }
    if (control) {
      const g = info[`control: ${sc[0]}, Inside, x ${x}, st.secAll true`] = await grade('inAll', 'in0', 'F');
      ok('control: Inside with every copy as one of all draws other sectors\' bands away from the copy\'s regions', g.far >= FAR_MIN, g);
    }
  }
}
// (a kept frame brought out of the page, as bytes, and the canvas's size)
const pull = async (tag) => Buffer.from(await ev(`(() => { const P = window.__heldPx[${JSON.stringify(tag)}]; let s = ''; for (let i = 0; i < P.length; i += 0x8000) s += String.fromCharCode.apply(null, P.subarray(i, i + 0x8000)); return btoa(s); })()`), 'base64');
const size = async () => ev("(() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })()");
// (the disc's colour, the scene's disc shown, held at x in the current scope: D of its two frames)
const ink = (sc, color) => ev(`__cmwSet('shapes', ${JSON.stringify([Object.assign(disc(sc), { color }), FAR])}), 1`);
const bandD = async (sc, x, o) => {
  await ink(sc, '#ffffff'); await at(x, o, 'dw');
  await ink(sc, '#000000'); await at(x, o, 'dk');
  const A = await pull('dw'), B = await pull('dk'), D = new Uint16Array(A.length / 4);
  for (let i = 0; i < D.length; i++) D[i] = Math.abs(A[4 * i] - B[4 * i]) + Math.abs(A[4 * i + 1] - B[4 * i + 1]) + Math.abs(A[4 * i + 2] - B[4 * i + 2]);
  return D;
};
// (the pixels within r px of a set one, a square's reach)
const dilate = (m, W, H, r) => {
  const row = new Uint8Array(m.length), out = new Uint8Array(m.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let d = -r; d <= r && !v; d++) { const xx = x + d; if (xx >= 0 && xx < W && m[y * W + xx]) v = 1; } row[y * W + x] = v; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let d = -r; d <= r && !v; d++) { const yy = y + d; if (yy >= 0 && yy < H && row[yy * W + x]) v = 1; } out[y * W + x] = v; }
  return out;
};
const regions = (P) => { const m = new Uint8Array(P.length / 4); for (let i = 0; i < m.length; i++) { const j = 4 * i; m[i] = Math.max(P[j], P[j + 1], P[j + 2]) - Math.min(P[j], P[j + 1], P[j + 2]) > FILL_SPAN ? 1 : 0; } return m; };
{
  // the band's end at a sector side: ∛z then sin Inside at x 1.5, against every copy as one of all
  const sc = SCENES[0], x = 1.5, name = `${sc[0]}, Inside, x ${x}: the band's end at a sector side`;
  await open(sc);
  await at(x, { bare: true }, 'F');
  const [W, H] = await size(), F = regions(await pull('F')), reach = dilate(F, W, H, END_GAP);

  const Da = await bandD(sc, x, { bare: false });
  await ev('GLR.setSecAll(true), 1');
  let Ds;
  try { Ds = await bandD(sc, x, { scope: 'in' }); } finally { await ev('GLR.setSecAll(null), 1'); }
  const g = { near: 0, nearBad: 0, past: 0, pastBad: 0, ex: [] };
  for (let i = 0; i < Da.length; i++) {
    const px = i % W, py = (i - px) / W;
    if (Ds[i] <= D_ON || px < END_GAP || py < END_GAP || px >= W - END_GAP || py >= H - END_GAP) continue;
    if (F[i] && px >= W / 2) { g.near++; if (Da[i] > D_TOL && Math.abs(Da[i] - Ds[i]) > D_TOL) { g.nearBad++; if (g.ex.length < 3) g.ex.push(['near', i % W, Math.floor(i / W), Da[i], Ds[i]]); } }
    else if (!reach[i]) { g.past++; if (Da[i] > D_TOL) { g.pastBad++; if (g.ex.length < 6) g.ex.push(['past', i % W, Math.floor(i / W), Da[i], Ds[i]]); } }
  }
  info[name] = g;
  ok(`${name}: whole up to the side or none (in the copy's regions, as every copy's), not faded`, g.near > 0 && g.nearBad === 0, g);
  ok(`${name}: none past it (more than ${END_GAP} px from the copy's regions)`, g.past > 0 && g.pastBad === 0, g);
}
{
  // a frame of some copies: sheets 0 and 1 of ∛z's 3, its band unshared
  const sc = SCENES[0], x = 1.5, name = `${sc[0]}, Everywhere, T 2, x ${x}, sheets 0 and 1 drawn: their band`;
  await open(sc, 'all', 2);
  const D0 = await bandD(sc, x, { glideSheets: 1 });
  // (a page opened with the cap: the copies' chains made for it)
  await open(sc, 'all', 2);
  let Dp, Ds, sheets;
  try {
    await ev('__cmwSteps({ sheetsMax: 2 }); 1');
    Dp = await bandD(sc, x, { glideSheets: 0 }); sheets = await ev('JSON.stringify(__cmwSteps().glide.sheetKs)');
    await ev('GLR.setSecAll(true), 1');
    try { Ds = await bandD(sc, x, {}); } finally { await ev('GLR.setSecAll(null), 1'); }
  } finally { await ev('__cmwSteps({ sheetsMax: 0 }); 1'); }
  const g = { sheets, any: 0, apart: 0, added: 0, ex: [] };
  for (let i = 0; i < Dp.length; i++) {
    if (Math.max(Dp[i], Ds[i]) <= D_ON) continue;
    g.any++;
    if (Math.abs(Dp[i] - Ds[i]) > D_TOL) { g.apart++; if (g.ex.length < 4) g.ex.push([i, Dp[i], Ds[i]]); }
    if (Dp[i] > D_ON && D0[i] <= D_TOL) g.added++;
  }
  info[name] = g;
  ok(`${name}: the copies drawn are sheets 0 and 1`, sheets === '[[0],[1]]', sheets);
  ok(`${name}: the band unshared, as with every draw's st.secAll true, and the other copies' members' bands drawn (at least ${PART_MIN} px past the principal copy's)`, g.apart <= PART_MAX * g.any && g.added >= PART_MIN, g);
}
{
  // the fill: ∛z then sin Inside T 2 at x 1.5, bare, against the copy's regions (T 0's)
  const sc = SCENES[0], x = 1.5, name = `${sc[0]}, Inside, T 2, x ${x}, bare: the fill`;
  await open(sc);
  await at(x, { bare: true }, 'F');
  const [W, H] = await size(), reach = dilate(regions(await pull('F')), W, H, REACH);
  await ev('__cmwSteps({ T: 2 }); 1'); await at(x, { bare: true }, 'T2');
  await ev(`__cmwSet('shapes', ${JSON.stringify([Object.assign(disc(sc), { visible: false }), FAR])}), 1`); await at(x, { bare: true }, 'T20');
  const A = await pull('T2'), B = await pull('T20'), g = { fill: 0, off: 0, ex: [] };
  for (let i = 0; i < A.length / 4; i++) {
    const j = 4 * i, px = i % W, py = (i - px) / W;
    if (px < REACH || py < REACH || px >= W - REACH || py >= H - REACH) continue;
    if (Math.max(Math.abs(A[j] - B[j]), Math.abs(A[j + 1] - B[j + 1]), Math.abs(A[j + 2] - B[j + 2])) <= FILL_D) continue;
    g.fill++;
    if (!reach[i]) { g.off++; if (g.ex.length < 4) g.ex.push([px, py, A[j], A[j + 1], A[j + 2]]); }
  }
  info[name] = g;
  ok(`${name}: drawn, and none away from the copy's regions`, g.fill > 0 && g.off === 0, g);
}
// Everywhere onto a coloured plane: every copy's bands, as with every draw's st.secAll true
for (const sc of SCENES) {
  await open(sc, 'all', 2);
  await hold(1.5); await grab('every');
  await ev('GLR.setSecAll(true), 1');
  try { await hold(1.75); await hold(1.5); await grab('everyAll'); } finally { await ev('GLR.setSecAll(null), 1'); }
  const name = `${sc[0]}, Everywhere, T 2, x 1.5: its own frame against st.secAll true`, same = info[name] = await compare('every', 'everyAll');
  ok(`${name}: the same to the byte`, same && same.max === 0, same);
}
{
  // the band's end at a sector side with the members reduced: [name, n, f, disc, the places, cut, copy]
  const FORCED = [
    ['√z cut 170 then exp', 2, 'exp', { c: [1, 0.5], r: 0.4 }, [1.002, 1.01, 1.05], 170, 0],
    ['∛z cut -170, copy 1, then sin', 3, 'sin', { c: [0.5, 0.3], r: 0.4 }, [1.05, 1.5], -170, 1],
    ['z^(1/5) cut 90, copy 2, then exp', 5, 'exp', { c: [1, 0.5], r: 0.4 }, [1.05, 1.5], 90, 2],
  ];
  for (const sc of FORCED) for (const x of sc[4]) {
    const name = `${sc[0]}, Inside, x ${x}: the band's end at a sector side, the members reduced`;
    await open(sc, 'in', 0, sc[6], sc[5]);
    await at(x, { bare: true }, 'F');
    const [W, H] = await size(), F = regions(await pull('F'));
    const t0 = await ev('GLR.stSkipStats()');
    const Da = await bandD(sc, x, { bare: false });
    const t1 = await ev('GLR.stSkipStats()');
    await ev('GLR.setSecAll(true), 1');
    let Ds;
    try { Ds = await bandD(sc, x, { scope: 'in' }); } finally { await ev('GLR.setSecAll(null), 1'); }
    const g = { near: 0, bad: 0, on: t1.on - t0.on, ex: [] };
    for (let i = 0; i < Da.length; i++) {
      const px = i % W, py = (i - px) / W;
      if (!F[i] || Ds[i] <= D_ON || px < END_GAP || py < END_GAP || px >= W - END_GAP || py >= H - END_GAP) continue;
      g.near++;
      if (Da[i] > D_TOL && Math.abs(Da[i] - Ds[i]) > D_TOL) { g.bad++; if (g.ex.length < 3) g.ex.push([px, py, Da[i], Ds[i]]); }
    }
    info[name] = g;
    ok(`${name}: the staged exclusion drew it, and its band is every copy's there (${g.bad} of ${g.near} off)`, g.on > 0 && g.near > 0 && g.bad === 0, g);
  }
}
return { pass: fails.length === 0, fails, info };
