// A root's sector copy drawn alone covers by its own share (#3512, steps_glide_sector_alone_cmd.js), and so does its band
// (#3565): the edge passes (the band, the coarse mask and the kept walk's distances) draw a member's boundary only as far
// as the copy's share of it, so another sector's member draws no band in the copy's frame.
// The scenes are steps_glide_sector_alone's: z^(1/n) (branch k 0), then a step f, a disc on plane 2, colour from z with the
// bands shown (not bare), paths off, srcView s 240, the thread held at each x of the glide through f; Inside regions draw
// the principal copy alone (Everywhere with SV.glideSheets 1 does too, but its colour fills the pane, so that every band
// has a fill about it and this test cannot tell them apart). A member's coverage is its share of its layer times
// the disc's, so a band the copy draws for its own members lies along its own fill: a pixel in the band's colour with no
// fill within REACH px (only the paper, the grid and the axes about it) is another sector's member's band:
// - the band's colour: its core, within BAND_D of BAND in red and green and bluer than its red by BAND_B (the grid and the
//   paper are lighter, the anti-aliased rim is left out);
// - the fill: a pixel whose channels span more than FILL_SPAN (the colours from z; the grid, the paper and the axes are
//   grey or nearly), not in the band's colour.
// Rows, each frame: the inverse pass drew it; no band pixel away from the fill (at most STRAY_MAX). Control: ∛z then sin
// Inside at x 1.5 with GLR.setSecAll(true) (each copy as one of all, whose band takes no share) has at least FAR_MIN of
// them, so the rows see the defect.
// Everywhere onto plane 2 coloured by its own variable (T 2), each scene at x 1.5: the frame draws every copy of the
// colour (svSecAll), and so its bands are every copy's, the frame with every draw's st.secAll true (GLR.setSecAll(true))
// to the byte (a band drawn by the principal copy alone, by its share, would leave out the other sectors' members, whose
// regions the colour draws: red that way, ∛z then sin and ∛z then exp up to 150 and 144 apart).
// Red before the fix: ∛z then sin at x 1.5 and 1.75 (the two other sectors' circles drawn whole, with no fill: 596 and 513
// px at 1.5 and 1.75) and ∛z then exp (254 px); √z then sin draws none either way (lavapipe).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const REACH = 4, BAND = [93, 127], BAND_D = 40, BAND_B = 50, FILL_SPAN = 70, STRAY_MAX = 0, FAR_MIN = 200, WAIT = 60000;
const S = (type, params = {}) => ({ type, params, on: true });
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
const open = async (sc, scope = 'in', T = 0) => {
  const [, n, f, disc] = sc, shapes = [{ id: 's2', kind: 'disc', c: disc.c, r: disc.r, stage: 2 }];
  await openSteps(PORT, [S('root', { n, cut: 180, k: 0 }), S(f)], { shapes, srcView: { cx: 0, cy: 0, s: 240 } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: '${scope}', T: ${T} }); 1`);
};
// (the kept frame tag: the band pixels with no fill within REACH px, and up to three of them)
const grade = (tag) => ev(`(() => {
  const rec = __cmwSteps().glide, c = document.getElementById('canvasL'), W = c.width, H = c.height, d = window.__heldPx[${JSON.stringify(tag)}];
  const R = Math.round(${REACH} * W / rec.w), N = W * H, band = new Uint8Array(N), fill = new Uint8Array(N), near = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const r = d[4 * i], g = d[4 * i + 1], b = d[4 * i + 2];
    const isBand = Math.abs(r - ${BAND[0]}) < ${BAND_D} && Math.abs(g - ${BAND[1]}) < ${BAND_D} && b - r > ${BAND_B};
    band[i] = isBand ? 1 : 0;
    fill[i] = !isBand && Math.max(r, g, b) - Math.min(r, g, b) > ${FILL_SPAN} ? 1 : 0;
  }
  // (fill dilated by R px: a row pass, then a column pass)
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
    if (!band[i]) continue;
    bands++;
    if (!near[i]) { far++; if (ex.length < 3) ex.push([i % W, Math.floor(i / W)]); }
  }
  return { path: rec.path, u: rec.u, bands, far, ex };
})()`, 600000);
const rows = (name, g) => {
  ok(`${name}: the inverse pass`, g.path === 'inverse', g.path);
  ok(`${name}: no band away from the copy's fill (another sector's member's)`, g.far <= STRAY_MAX, g);
};
await view(1200, 800, false, false);
for (const sc of SCENES) {
  await open(sc);
  for (const x of sc[4]) {
    await hold(x); await grab('in');
    const name = `${sc[0]}, Inside, x ${x}`;
    rows(name, info[name] = await grade('in'));
  }
}
// control: each copy as one of all, its band with no share
await open(SCENES[0]);
await ev('GLR.setSecAll(true), 1');
try {
  await hold(1.5); await grab('inAll');
  const g = info['control: ∛z then sin, Inside, x 1.5, st.secAll true'] = await grade('inAll');
  ok('control: ∛z then sin Inside with every copy as one of all draws other sectors\' bands away from the fill', g.far >= FAR_MIN, g);
} finally { await ev('GLR.setSecAll(null), 1'); }
// Everywhere onto a coloured plane: every copy's bands, as with every draw's st.secAll true
for (const sc of SCENES) {
  await open(sc, 'all', 2);
  await hold(1.5); await grab('every');
  await ev('GLR.setSecAll(true), 1');
  try { await hold(1.75); await hold(1.5); await grab('everyAll'); } finally { await ev('GLR.setSecAll(null), 1'); }
  const name = `${sc[0]}, Everywhere, T 2, x 1.5: its own frame against st.secAll true`, same = info[name] = await compare('every', 'everyAll');
  ok(`${name}: the same to the byte`, same && same.max === 0, same);
}
return { pass: fails.length === 0, fails, info };
