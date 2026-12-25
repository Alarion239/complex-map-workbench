// The steps view's glide a -> b draws, at a pixel no point of the glide reaches and where plane a has a value, what
// plane b draws there at rest (#1443's ux rule, case b): never blank. The Douady–Hubbard map (its default scene: one
// step, Everywhere, the strokes hidden): the map is onto the outside of the unit disc, so on the glide 0 -> 1 the
// points of plane 0 never reach the inside of the unit disc; parked plane 1 colours every pixel.
//  - At u in PAPER_U the glide frame has no more blank pixels (the plane's paper colour, each channel within PAPER_TOL)
//    than parked plane 1, give or take PAPER_SLACK of the pane: today the place no point reaches is blank.
//  - At u = ARRIVE_U, inside the unit disc (|w| < DISC_IN) and where plane 0 has a value (c = w escapes under
//    z -> z^2 + c within ESCAPE_N steps, so it is outside M and away from its boundary, where case a's hatch is
//    drawn instead), the frame shows parked plane 1's pixel (each channel within MATCH_TOL of one in its 3 x 3
//    neighbourhood) at at least MATCH_MIN of at least MIN_DISC pixels: no pop at the arrival.
//    (Each frame's places w are read from its own camera, and the pixel compared is parked plane 1's at the same w.)
//  - Control: parked plane 0 differs from parked plane 1 there (at most CONTROL_MAX of those pixels match), so the
//    match is plane 1's own picture and not any coloured frame.
// The glide is drawn by the inverse pass (path 'inverse'), the path the Douady–Hubbard glide takes (#1339); the paint is
// under the carried colour, so the carried meshes' path takes it too.
// On the Sphere (#2383), the same glide on the globe: at u in PAPER_U the globe has no more paper pixels than the globe
// at rest on plane 1, give or take PAPER_SLACK of the pane (the arrival plane's colour under the carried globe, as on the
// plane). The camera is the same in all three frames, so the paper around the globe counts alike in each. Control: with
// the rest paint off (SV.restPaint 0) the globe at u = 0.5 has more paper pixels than that, so the row can fail.
// Then the √z -> exp disc (#3197): colour on plane 1, plane 2 has no value in the unit disc, which no point of the glide
// reaches; at rest and mid-glide that disc is paper (the plane's paper colour), neither the no-value hatch nor black,
// while the strip outside it stays coloured (the last section below).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PAPER_U = [0.5, 0.998], ARRIVE_U = 0.998, PAPER_TOL = 2, PAPER_SLACK = 0.005;
const DISC_IN = 0.95, ESCAPE_N = 24, MATCH_TOL = 6, MATCH_MIN = 0.98, MIN_DISC = 2000, CONTROL_MAX = 0.5;
const SETTLE_MS = 60000;
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (the Douady–Hubbard map's scene, one Φ_M step with six rays and three equipotentials, loaded as a tour scene is; standards-ok: it is no gallery example, so there is none to find in the guide)
const DH_SCENE = { shapes: [...['0', '1/3', '2/3', '1/7', '2/7', '1/2'].map((t, i) => ({ kind: 'dhray', theta: t, c: null, ci: i })), ...[1.02, 1.1, 1.5].map((r, i) => ({ kind: 'dheq', r, c: null, ci: 6 + (i % 2) }))], steps: [{ type: 'dh', params: { N: 64 } }], rightMode: 'color', view: { cx: -0.6, cy: 0, s: 150 } };
await view(1200, 800, false, false);
await go(`http://localhost:${PORT}/test.html?ns=svrestpaint${Date.now()}&view=steps`);
await settled({ max: SETTLE_MS, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwScene(${JSON.stringify(DH_SCENE)}); 1`);
await settled({ max: SETTLE_MS, until: '__cmwSteps().ready.ready' });
await ev(`__cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'all', surf: 'plane', bare: false }), 1`);
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// (park the thread at x, wait for the frame to settle, keep it under the tag tag + x)
const park = async (x, tag = 'X') => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: SETTLE_MS, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-12 && GLR.pendingLinks === 0 && !__cmwSteps().hold` });
  return grab(tag + x);
};
// (browser-side helpers, spliced into the scripts below: whether pixel i of frame D is the paper colour P, each
// channel within PAPER_TOL; and the place w = [re, im] of pixel (x, y) by camera cam, on a pane cw x ch at ratio dpr)
const PAPER_AT = `const paperAt = (D, i, P) => Math.abs(D[i] - P[0]) <= ${PAPER_TOL} && Math.abs(D[i + 1] - P[1]) <= ${PAPER_TOL} && Math.abs(D[i + 2] - P[2]) <= ${PAPER_TOL};`;
const W_OF = `const wOf = (cam, x, y, cw, ch, dpr) => [cam.cx + ((x + 0.5) / dpr - cw / 2) / cam.s, cam.cy - ((y + 0.5) / dpr - ch / 2) / cam.s];`;
// (the plane's paper colour of shape id (a JS expression), as [r, g, b])
const readPaper = (idJs) => ev(`(() => { const id = ${idJs}; const h = id ? __cmwLook(id).plane : null; return h ? [0, 2, 4].map((k) => parseInt(h.replace('#', '').slice(k, k + 2), 16)) : null; })()`);
for (const x of [0, ARRIVE_U, 0.5]) ok(`the frame at x = ${x} settles`, await park(x), null);
const rec = await ev('(() => { const g = __cmwSteps().glide; return g && { path: g.path, u: g.u, w: g.w, h: g.h }; })()');
info.glide = rec;
ok('the frame at u = 0.5 is a glide frame', !!rec && Math.abs(rec.u - 0.5) < 1e-9, rec);
ok('the glide is drawn by the inverse pass (path \'inverse\', the Douady–Hubbard glide\'s)', !!rec && rec.path === 'inverse', rec && rec.path);
// (parked plane 1: the glide run to its end; a held x keeps the plane the thread was last let go on)
await ev(`__cmwSteps({ go: 1, now: true }), 1`);
const at1 = await settled({ max: SETTLE_MS, until: '!__cmwSteps().moving && __cmwSteps().x === 1 && __cmwSteps().i === 1 && GLR.pendingLinks === 0' });
ok('the thread parks on plane 1', at1.ok, at1);
ok('parked plane 1 settles', await grab('X1'), null);
const paperRGB = await readPaper('(__cmwP().shapes[0] || {}).id');
info.paper = paperRGB;
ok('the plane\'s paper colour is read', Array.isArray(paperRGB) && paperRGB.every(Number.isFinite), paperRGB);
// the blank pixels of frame tag: the paper colour, each channel within PAPER_TOL
const blank = (tag) => ev(`(() => {
  ${PAPER_AT}
  const D = window.__heldPx[${JSON.stringify(tag)}], P = ${JSON.stringify(paperRGB)};
  let n = 0;
  for (let i = 0; i < D.length; i += 4) if (paperAt(D, i, P)) n++;
  return { n, of: D.length / 4 };
})()`);
const b1 = info.blank1 = await blank('X1');
for (const u of PAPER_U) {
  const q = info[`blank ${u}`] = await blank('X' + u);
  ok(`at u = ${u} the glide frame is not blank where no point arrives: no more paper pixels than parked plane 1, give or take ${PAPER_SLACK * 100} % of the pane`, q.n <= b1.n + PAPER_SLACK * q.of, { glide: q, plane1: b1 });
}
// inside the unit disc, outside M (c = w escaping within ESCAPE_N steps): of frame tag's pixels, at their places w by
// its own camera, how many show frame ref's pixel at the same w by ref's camera (each channel within MATCH_TOL of one
// in its 3 x 3 neighbourhood)
const disc = (tag, ref) => ev(`(() => {
  // (each frame's camera, as grab() kept it: a glide frame's is its record's, the view its colour was drawn with)
  ${W_OF}
  const cam = (k) => { const a = window.__heldAt[k]; return (a.g && a.g.view) || a.v; };
  const ct = cam(${JSON.stringify(tag)}), cr = cam(${JSON.stringify(ref)}), cw = ${rec ? rec.w : 0}, ch = ${rec ? rec.h : 0};
  const D = window.__heldPx[${JSON.stringify(tag)}], R = window.__heldPx[${JSON.stringify(ref)}], c = document.getElementById('canvasL'), W = c.width, H = c.height, dpr = W / cw;
  const esc = (cr, ci) => { let x = 0, y = 0; for (let k = 0; k < ${ESCAPE_N}; k++) { const t = x * x - y * y + cr; y = 2 * x * y + ci; x = t; if (x * x + y * y > 4) return true; } return false; };
  let n = 0, hit = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [re, im] = wOf(ct, x, y, cw, ch, dpr);
    if (Math.hypot(re, im) >= ${DISC_IN} || !esc(re, im)) continue;
    const rx = Math.round(((re - cr.cx) * cr.s + cw / 2) * dpr - 0.5), ry = Math.round((ch / 2 - (im - cr.cy) * cr.s) * dpr - 0.5);
    if (rx < 1 || ry < 1 || rx >= W - 1 || ry >= H - 1) continue;
    n++;
    const i = 4 * (y * W + x);
    let found = false;
    for (let dy = -1; dy <= 1 && !found; dy++) for (let dx = -1; dx <= 1 && !found; dx++) {
      const j = 4 * ((ry + dy) * W + rx + dx);
      if (Math.abs(D[i] - R[j]) <= ${MATCH_TOL} && Math.abs(D[i + 1] - R[j + 1]) <= ${MATCH_TOL} && Math.abs(D[i + 2] - R[j + 2]) <= ${MATCH_TOL}) found = true;
    }
    if (found) hit++;
  }
  return { n, hit, frac: +(hit / Math.max(1, n)).toFixed(4) };
})()`);
const a = info.arrive = await disc('X' + ARRIVE_U, 'X1');
ok(`at u = ${ARRIVE_U}, inside the unit disc where plane 0 has a value, the glide shows parked plane 1 (at least ${MATCH_MIN * 100} % of ${MIN_DISC}+ pixels)`, a.n >= MIN_DISC && a.frac >= MATCH_MIN, a);
const c0 = info.control = await disc('X0', 'X1');
ok(`control: parked plane 0 is not parked plane 1 there (at most ${CONTROL_MAX * 100} % match)`, c0.n >= MIN_DISC && c0.frac <= CONTROL_MAX, c0);
// ---- the Sphere: the same glide on the globe ----
await ev(`__cmwSteps({ go: 0, now: true }), 1`);
await settled({ max: SETTLE_MS, until: '!__cmwSteps().moving && __cmwSteps().x === 0 && GLR.pendingLinks === 0' });
await ev(`__cmwSteps({ surf: 'sphere' }), 1`);
await settled({ max: SETTLE_MS, until: `__cmwSteps().surf === 'sphere' && __cmwSteps().ready.ready` });
for (const u of PAPER_U) ok(`Sphere: the frame at u = ${u} settles`, await park(u, 'S'), null);
await ev(`__cmwSteps({ go: 1, now: true }), 1`);
const at1s = await settled({ max: SETTLE_MS, until: '!__cmwSteps().moving && __cmwSteps().x === 1 && __cmwSteps().i === 1 && GLR.pendingLinks === 0' });
ok('Sphere: the thread parks on plane 1', at1s.ok, at1s);
ok('Sphere: the globe at rest on plane 1 settles', await grab('S1'), null);
const s1 = info.sphereBlank1 = await blank('S1');
ok('Sphere: the globe at rest on plane 1 is drawn (fewer paper pixels than the pane)', s1.n < 0.9 * s1.of, s1);
for (const u of PAPER_U) {
  const q = info[`sphere blank ${u}`] = await blank('S' + u);
  ok(`Sphere: at u = ${u} the globe is not blank where no point arrives: no more paper pixels than the globe at rest on plane 1, give or take ${PAPER_SLACK * 100} % of the pane`, q.n <= s1.n + PAPER_SLACK * q.of, { glide: q, plane1: s1 });
}
// (control: the rest paint off, the globe at u = 0.5 shows the paper where no point arrives)
await ev(`__cmwSteps({ restPaint: 0 }), 1`);
ok('Sphere control: the frame at u = 0.5 with the rest paint off settles', await park(0.5, 'S'), null);
const sc = info.sphereControl = await blank('S0.5');
ok(`Sphere control: with the rest paint off the globe at u = 0.5 has more paper pixels than at rest on plane 1, by over ${PAPER_SLACK * 100} % of the pane`, sc.n > s1.n + PAPER_SLACK * sc.of, { glide: sc, plane1: s1 });
await ev(`__cmwSteps({ restPaint: 1 }), 1`);
// ---- the disc no point reaches, past the colour plane: paper (#3197) ----
// √z (cut 180°) then exp, colour on plane 1 (T 1), the strokes, lines and chrome hidden: the followed sheet of √z is a
// half-plane, exp maps it onto the outside of the unit disc, so no point of it lands in the disc |w2| < 1 and plane 2 has
// no colour there (Only exact mapping). That disc is paper (the plane's paper colour, each channel within PAPER_TOL), not
// the no-value hatch and not black (no pixel in it whose channels lie within GREY_SPREAD of each other at or below
// GREY_HI: the hatch's grey and black):
//  - at rest on plane 2, at least DISC_PAPER_MIN of the pixels with |w2| < DISC_R are paper;
//  - mid-glide on the exp glide (u in EXP_U), where the pixels no point reaches show plane 2's rest picture, the same
//    disc has no such pixel and at least GLIDE_PAPER_MIN of its pixels are paper (the rest are the points
//    that have arrived, coloured); at u = 0.998 as at rest.
// Control: the strip right of Re w = CTRL_RE, outside the disc, is coloured in each frame (at most CTRL_PAPER_MAX paper).
const EXP_U = [0.5, 0.998];
const DISC_R = 0.9;
const DISC_PAPER_MIN = 0.99;
// (GLIDE_PAPER_MIN: the share of the disc still paper at u = 0.5 measures 0.7978, identical in 3 runs on llvmpipe; the
// bar is 0.5, 5/8 of it: the points that have arrived colour less than half the disc, where a disc filled with a
// colour, or with the hatch or black, has a share of about 0)
const GLIDE_PAPER_MIN = 0.5;
const GREY_SPREAD = 3;
const GREY_HI = 130;
const CTRL_RE = 2;
const CTRL_PAPER_MAX = 0.2;
const MIN_PX = 5000;
const ROOT_EXP = {
  shapes: [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }],
  steps: [{ type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }, { type: 'exp', params: {}, on: true }],
  rightMode: 'color',
  view: { cx: 0, cy: 0, s: 120 },
};
await go(`http://localhost:${PORT}/test.html?ns=svrestdisc${Date.now()}&view=steps`);
await settled({ max: SETTLE_MS, until: 'typeof __cmwScene === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwScene(${JSON.stringify(ROOT_EXP)}); 1`);
await settled({ max: SETTLE_MS, until: '__cmwSteps().ready.ready' });
await ev(`__cmwSet('lines', false), __cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'all', surf: 'plane', bare: true, T: 1 }), 1`);
const paperE = await readPaper(`'s1'`);
ok('root-exp: the plane\'s paper colour is read', Array.isArray(paperE) && paperE.every(Number.isFinite), paperE);
const countPaper = (tag, pred) => ev(`(() => {
  ${PAPER_AT}
  ${W_OF}
  const a = window.__heldAt[${JSON.stringify(tag)}], cam = (a.g && a.g.view) || a.v, D = window.__heldPx[${JSON.stringify(tag)}], P = ${JSON.stringify(paperE)};
  const c = document.getElementById('canvasL'), W = c.width, H = c.height, dpr = c.width / (a.g ? a.g.w : c.clientWidth), cw = W / dpr, ch = H / dpr;
  let n = 0, paper = 0, darkNeutral = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [re, im] = wOf(cam, x, y, cw, ch, dpr);
    if (!(${pred})) continue;
    n++;
    const i = 4 * (y * W + x);
    if (paperAt(D, i, P)) paper++;
    else if (Math.max(D[i], D[i + 1], D[i + 2]) - Math.min(D[i], D[i + 1], D[i + 2]) <= ${GREY_SPREAD} && D[i] <= ${GREY_HI}) darkNeutral++;
  }
  return { n, paper, darkNeutral, frac: +(paper / Math.max(1, n)).toFixed(4), view: cam };
})()`);
const inDisc = `Math.hypot(re, im) < ${DISC_R}`, outDisc = `re > ${CTRL_RE}`;
for (const x of [2, ...EXP_U.map((u) => 1 + u)]) {
  const at = x === 2 ? 'at rest on plane 2' : `mid-glide at u = ${x - 1}`;
  ok(`root-exp: the frame ${at} settles`, await park(x, 'E'), null);
  if (x !== 2) { const g = await ev('(() => { const g = __cmwSteps().glide; return g && { u: g.u, b: g.b }; })()'); ok(`root-exp: the frame ${at} is a glide frame`, !!g && Math.abs(g.u - (x - 1)) < 1e-9, g); }
  const d = info[`disc ${x}`] = await countPaper('E' + x, inDisc), o = info[`control ${x}`] = await countPaper('E' + x, outDisc);
  const want = x === 2 || x - 1 > 0.99 ? DISC_PAPER_MIN : GLIDE_PAPER_MIN;
  ok(`root-exp: ${at}, the disc |w2| < ${DISC_R} is paper (at least ${want * 100} % of ${MIN_PX}+ pixels)`, d.n >= MIN_PX && d.frac >= want, d);
  ok(`root-exp: ${at}, the disc has no hatch-grey or black pixel`, d.darkNeutral === 0, d);
  ok(`root-exp: ${at}, control: the strip right of Re w = ${CTRL_RE}, outside the disc, is coloured (at most ${CTRL_PAPER_MAX * 100} % paper)`, o.n >= MIN_PX && o.frac <= CTRL_PAPER_MAX, o);
}
return { pass: fails.length === 0, fails, info };
